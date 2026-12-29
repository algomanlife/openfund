/* Market Heatmap — a treemap of the Openfund market catalog priced by Open
   Oracle (not a liquidation or order-book heatmap). Tile AREA is the selected
   market metric (24h notional volume or open interest — never market cap);
   tile COLOUR is a separate, selectable real value (24h price change or
   hourly funding) on a symmetric scale. Values a source does not publish stay
   unavailable and are never estimated. Markets too small to label are grouped
   into a "+N more" tile worth exactly their summed metric, which opens them at
   readable size. Area follows the metric on a square-root scale by default
   (one giant like BTC no longer leaves the long tail unreadable, owner report
   2026-12-07); the linear scale stays one click away. At the top level each
   group keeps a minimum share of the map so no group shrinks to a sliver;
   inside a group, areas compare exactly. The squarified
   layout is adapted from drkxbt/charts (MIT); tiles are DOM buttons so the map
   works with keyboard, touch and screen readers. Data: GET /api/oracle/overview. */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTerminal } from '../terminal/TerminalContext'
import { route } from '../terminal/model'
import { usePoll, usd, pct, price, lev, tone, chartLink, clock, overviewMarkets, type RadarMarket, type OracleOverviewRow } from './radarData'
import { Freshness } from './radarParts'
import { squarify, collapseSmall, stableOrder, colourWeight, fitLabel, type Rect } from './treemap'
import './radar.css'
import DirArrow from '../../ui/DirArrow'

type Metric = 'dayVolume' | 'openInterest'
type Grouping = 'leverage' | 'asset' | 'none'
type ColourBy = 'change' | 'funding'
type Scale = 'sqrt' | 'linear'
const HEADER = 24, GAP = 2, MIN_W = 56, MIN_H = 34, ESCAPE_KEY = 'Esc'
const RANGES: Record<ColourBy, number[]> = { change: [0.02, 0.05, 0.1, 0.2], funding: [0.00002, 0.00005, 0.0001, 0.0005] }
const DEFAULT_RANGE: Record<ColourBy, number> = { change: 0.1, funding: 0.0001 }
const OTHERS = '\u0000others'
/* level 0 (a group) may become one "+N" tile; inside a drill-down at least
   one market always stays, so every "+N" level shows something and ends */
const keepAt = (level: number) => (level === 0 ? 0 : 1)

interface Entry { m: RadarMarket | null; key: string; value: number; others?: RadarMarket[] }
interface Laid { group: string; rect: Rect; count: number; tiles: { e: Entry; rect: Rect }[] }

/* three stops per side (flat → deep → bright): a single linear mix put +7 %
   and +11 % within a few shades of each other; the bright stop keeps the
   strongest moves visibly apart from the ordinary ones */
function colour(weight: number | null) {
  if (weight == null) return 'var(--hm-flat)'
  const side = weight >= 0 ? 'up' : 'down', w = Math.abs(weight)
  if (w <= 0.5) return `color-mix(in srgb, var(--hm-${side}-deep) ${Math.round(12 + w * 2 * 88)}%, var(--hm-flat))`
  return `color-mix(in srgb, var(--hm-${side}) ${Math.round((w - 0.5) * 2 * 100)}%, var(--hm-${side}-deep))`
}
/* each group keeps at least this share of the top-level map */
const groupFloor = (groups: number) => (groups > 1 ? Math.min(0.18, 0.6 / groups) : 0)

export default function HeatmapPage() {
  const { t, locale, product } = useTerminal(), navigate = useNavigate()
  const feed = usePoll<{ data: OracleOverviewRow[]; updated: number; stale: boolean }>('/api/oracle/overview', 30_000)
  const data = useMemo(() => ({ ...feed, data: feed.data ? { markets: overviewMarkets(feed.data.data || []), updated: feed.data.updated, stale: feed.data.stale } : null }), [feed])
  const [metric, setMetric] = useState<Metric>('dayVolume')
  const [grouping, setGrouping] = useState<Grouping>('leverage')
  const [colourBy, setColourBy] = useState<ColourBy>('change')
  const [range, setRange] = useState(DEFAULT_RANGE.change)
  const [scale, setScale] = useState<Scale>('sqrt')
  /* drill-down path: [] → all groups; [g] → group g; [g, OTHERS, …] → its grouped small markets */
  const [path, setPath] = useState<string[]>([])
  const [selected, setSelected] = useState<string | null>(null)
  const [hover, setHover] = useState<{ coin: string; x: number; y: number } | null>(null)
  const [query, setQuery] = useState('')
  const [notFound, setNotFound] = useState(false)
  const [box, setBox] = useState<HTMLDivElement | null>(null), [size, setSize] = useState({ w: 0, h: 0 })
  const order = useRef(new Map<string, string[]>())
  const narrow = useMedia('(max-width: 720px)')

  const measure = useCallback(() => {
    if (!box) return
    const r = box.getBoundingClientRect(), w = Math.floor(r.width), h = Math.floor(r.height)
    setSize(prev => (prev.w === w && prev.h === h ? prev : { w, h }))
  }, [box])
  useLayoutEffect(() => {
    if (!box) return
    measure()
    const ro = new ResizeObserver(measure); ro.observe(box)
    return () => ro.disconnect()
  }, [box, measure])
  useEffect(measure, [data.fetchedAt, measure])

  const groupOf = useCallback((m: RadarMarket) => grouping === 'none' ? t('همهٔ بازارها', 'All markets')
    : grouping === 'asset' ? assetLabel(m.openfund?.group ?? null, t)
    : (m.maxLeverage ?? 0) >= 100 ? t('اهرم بالا (۱۰۰× و بیشتر)', 'High leverage (100×+)') : (m.maxLeverage ?? 0) >= 25 ? t('اهرم متوسط (۲۵–۹۹×)', 'Mid leverage (25–99×)') : t('اهرم پایین (زیر ۲۵×)', 'Low leverage (under 25×)'), [grouping, t])
  const markets = useMemo(() => (data.data?.markets || []).filter(m => (m[metric] ?? 0) > 0), [data.data, metric])
  const valueOf = useCallback((m: RadarMarket) => m[metric] || 0, [metric])
  /* the value tiles are sized by; labels and the details always show valueOf */
  const areaOf = useCallback((m: RadarMarket) => (scale === 'sqrt' ? Math.sqrt(valueOf(m)) : valueOf(m)), [scale, valueOf])
  const colourValue = (m: RadarMarket) => (colourBy === 'change' ? m.change : m.funding)

  /* the market list of the current level and where each market lives */
  const levels = useMemo(() => {
    const groups = new Map<string, RadarMarket[]>()
    for (const m of markets) { const g = groupOf(m); groups.set(g, [...(groups.get(g) || []), m]) }
    return groups
  }, [markets, groupOf])

  const scopeOf = useCallback((group: string, level: number) => `t:${grouping}:${metric}:${scale}:${group}:${level}`, [grouping, metric, scale])
  const ordered = useCallback(<T,>(scope: string, items: T[], key: (x: T) => string, value: (x: T) => number) => {
    const next = stableOrder(items, key, value, order.current.get(scope) ?? null)
    order.current.set(scope, next.map(key))
    return next
  }, [])

  /* one level of a group: labelled markets plus a "+N" entry. Markets whose
     tile would come out too thin or too short to carry even a compact label
     move into "+N" and the level is laid out again (at most three passes).
     Layout, drill-down and search all use this, so "+N" means the same set
     everywhere. Reads the stored tile order without changing it. */
  const split = useCallback((items: RadarMarket[], inner: Rect, level: number, scope: string) => {
    const pool = items.map(m => ({ m, value: areaOf(m) }))
    let { kept, others } = collapseSmall(pool, inner, MIN_W * MIN_H, keepAt(level))
    for (let pass = 0; ; pass++) {
      const entries: Entry[] = stableOrder(kept.map(x => ({ m: x.m, key: x.m.coin, value: x.value })), e => e.key, e => e.value, order.current.get(scope) ?? null)
      if (others.length) entries.push({ m: null, key: OTHERS, value: others.reduce((a, x) => a + x.value, 0), others: others.map(x => x.m) })
      const tiles = squarify(entries, inner, true)
      const thin = new Set(tiles.filter(t => t.item.m && (t.rect.w - GAP < 40 || t.rect.h - GAP < 22)).map(t => t.item.key))
      if (!thin.size || pass >= 2 || kept.length - thin.size < keepAt(level)) return { entries, tiles, others: others.map(x => x.m) }
      others = [...others, ...kept.filter(x => thin.has(x.m.coin))]
      kept = kept.filter(x => !thin.has(x.m.coin))
    }
  }, [areaOf])

  const layout = useMemo((): Laid[] => {
    if (!size.w || !size.h) return []
    const full = { x: 0, y: 0, w: size.w, h: size.h }
    const groupEntries = [...levels].map(([name, items]) => ({ name, items, value: items.reduce((s, m) => s + areaOf(m), 0) }))
    const visible = path.length ? groupEntries.filter(g => g.name === path[0]) : groupEntries
    /* a small group gets at least its floor share, so its header and tiles stay readable */
    const total = visible.reduce((s, g) => s + g.value, 0), floor = total * groupFloor(visible.length)
    const sized = visible.map(g => ({ ...g, value: Math.max(g.value, floor) }))
    const blocks = squarify(ordered(`g:${grouping}:${metric}:${scale}`, sized, g => g.name, g => g.value), full, true)
    return blocks.map(({ item: g, rect }) => {
      const inner = { x: rect.x + GAP / 2, y: rect.y + HEADER, w: Math.max(0, rect.w - GAP), h: Math.max(0, rect.h - HEADER - GAP / 2) }
      /* descend into grouped small markets along the path */
      let items = g.items, level = 0
      for (const step of path.slice(1)) if (step === OTHERS) { items = split(items, inner, level, scopeOf(g.name, level)).others; level++ }
      const scope = scopeOf(g.name, level), { entries, tiles } = split(items, inner, level, scope)
      order.current.set(scope, entries.filter(e => e.m).map(e => e.key))
      return { group: g.name, rect, count: items.length, tiles: tiles.map(({ item, rect }) => ({ e: item, rect })) }
    })
  }, [levels, path, size, metric, grouping, scale, areaOf, split, ordered, scopeOf])

  /* Escape steps back one level, then closes the details */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (selected) { e.preventDefault(); setSelected(null) } else if (path.length) { e.preventDefault(); setPath(p => p.slice(0, -1)) }
    }
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey)
  }, [selected, path])

  const sel = markets.find(m => m.coin === selected) || null
  const hovered = hover ? markets.find(m => m.coin === hover.coin) : null
  const metricLabel = metric === 'dayVolume' ? t('حجم معاملات ۲۴ ساعته', '24h notional volume') : t('موقعیت‌های باز (USD)', 'Open interest (USD)')
  const colourLabel = colourBy === 'change' ? t('تغییر ۲۴ ساعته', '24h change') : t('فاندینگ ساعتی', 'Hourly funding')
  const fmtColour = (v: number | null) => (colourBy === 'change' ? pct(v) : pct(v, 4))
  const openChart = (symbol: string) => { chartLink(symbol); navigate(route(locale, product, 'openchart')) }

  /* symbol search: select the market, then walk the DISPLAYED layout until
     its tile is visible: open its group, then the "+N" tile holding it, one
     level per render. From a deeper "+N" level it first goes back, once, to
     the top of the group. Following what is on screen (not a prediction) stays
     correct when opening the details narrows the map and re-lays it out. */
  const [seek, setSeek] = useState<string | null>(null)
  const rewound = useRef(false)
  useEffect(() => {
    if (!seek || !size.w || !layout.length) return
    if (layout.some(g => g.tiles.some(t => t.e.m?.coin === seek))) {
      setSeek(null)
      requestAnimationFrame(() => document.querySelector<HTMLButtonElement>(`.of-hm-tile[data-coin="${CSS.escape(seek)}"]`)?.focus())
      return
    }
    const m = markets.find(x => x.coin === seek)
    if (!m) { setSeek(null); return }
    const g = groupOf(m)
    if (path[0] !== g) { setPath([g]); return }
    const holder = layout.find(l => l.group === g)?.tiles.some(t => !t.e.m && t.e.others?.some(x => x.coin === seek))
    if (holder) setPath(p => [...p, OTHERS])
    else if (path.length > 1 && !rewound.current) { rewound.current = true; setPath([g]) }
    else setSeek(null)
  }, [seek, size, layout, markets, path, groupOf])
  const find = (raw: string) => {
    const coin = raw.trim().toUpperCase()
    const m = markets.find(x => x.coin.toUpperCase() === coin)
    if (!m) { setNotFound(Boolean(coin)); return }
    setNotFound(false)
    setSelected(m.coin)
    rewound.current = false
    setSeek(m.coin)
  }

  const crumbs = path.map(step => step === OTHERS ? t('بازارهای کوچک‌تر', 'Smaller markets') : step).map((label, i) => ({ label, depth: i + 1 }))
  return <div className="of-radar of-heatmap">
    <header className="of-radar-head">
      <p>{t('هر کاشی یک بازار اوپن‌فاند با قیمت Open Oracle است؛ اندازه بر اساس شاخص انتخاب‌شده (به‌طور پیش‌فرض با مقیاس فشرده تا بازارهای کوچک هم دیده شوند) و رنگ بر اساس شاخص رنگ. این نقشه ارزش بازار یا لیکوییدیشن را نشان نمی‌دهد.',
        'Each tile is an Openfund market priced by Open Oracle: area follows the size metric (on a compressed scale by default, so smaller markets stay visible), colour the colour metric. It does not show market capitalisation or liquidations.')}</p>
    </header>

    <div className="of-hm-toolbar">
      <details className="of-hm-controls" open={!narrow}>
        <summary>{t('فیلترها', 'Filters')}</summary>
        <div className="of-radar-filters">
          <label><span>{t('گروه‌بندی', 'Grouping')}</span>
            <select className="uk-select" aria-label={t('گروه‌بندی', 'Grouping')} value={grouping} onChange={e => { setGrouping(e.target.value as Grouping); setPath([]) }}>
              <option value="leverage">{t('سقف اهرم', 'Maximum leverage')}</option><option value="asset">{t('نوع دارایی', 'Asset class')}</option>
              <option value="none">{t('همهٔ بازارها', 'All markets')}</option></select></label>
          <label><span>{t('اندازهٔ کاشی', 'Tile size')}</span>
            <select className="uk-select" aria-label={t('اندازهٔ کاشی', 'Tile size')} value={metric} onChange={e => { setMetric(e.target.value as Metric); setPath([]) }}>
              <option value="dayVolume">{t('حجم معاملات ۲۴ ساعته', '24h notional volume')}</option><option value="openInterest">{t('موقعیت‌های باز (USD)', 'Open interest (USD)')}</option></select></label>
          <label><span>{t('مقیاس اندازه', 'Size scale')}</span>
            <select className="uk-select" aria-label={t('مقیاس اندازه', 'Size scale')} value={scale} onChange={e => { setScale(e.target.value as Scale); setPath([]) }}>
              <option value="sqrt">{t('فشرده (جذر)', 'Compressed (√)')}</option><option value="linear">{t('خطی', 'Linear')}</option></select></label>
          <label><span>{t('رنگ', 'Colour')}</span>
            <select className="uk-select" aria-label={t('رنگ', 'Colour')} value={colourBy} onChange={e => { const c = e.target.value as ColourBy; setColourBy(c); setRange(DEFAULT_RANGE[c]) }}>
              <option value="change">{t('تغییر ۲۴ ساعته', '24h change')}</option><option value="funding">{t('فاندینگ ساعتی', 'Hourly funding')}</option></select></label>
          <label><span>{t('بازهٔ رنگ', 'Colour range')}</span>
            <select className="uk-select" aria-label={t('بازهٔ رنگ', 'Colour range')} value={range} onChange={e => setRange(Number(e.target.value))}>
              {RANGES[colourBy].map(r => <option key={r} value={r}>±{colourBy === 'change' ? `${r * 100}%` : `${(r * 100).toFixed(3)}%`}</option>)}</select></label>
          <form className="of-hm-search" role="search" onSubmit={e => { e.preventDefault(); find(query) }}>
            <label><span>{t('جست‌وجوی نماد', 'Search symbol')}</span>
              <input className="uk-input" dir="ltr" list="of-hm-coins" value={query} placeholder="BTC" autoComplete="off" spellCheck={false}
                onChange={e => { setQuery(e.target.value); setNotFound(false); if (markets.some(m => m.coin.toUpperCase() === e.target.value.trim().toUpperCase())) find(e.target.value) }} /></label>
            <datalist id="of-hm-coins">{markets.map(m => <option key={m.coin} value={m.coin} />)}</datalist>
            {notFound && <span className="of-hm-notfound" role="status">{t('موردی پیدا نشد', 'No match')}</span>}
          </form>
        </div>
      </details>
      <div className="of-hm-status">
        <Freshness fetchedAt={data.fetchedAt} updated={data.data?.updated} stale={data.data?.stale} error={data.error} />
        {data.data?.updated ? <span className="of-radar-note"><bdi dir="ltr">{clock(data.data.updated)}</bdi></span> : null}
        <span className="of-hm-legend" aria-label={`${colourLabel}: ±${fmtColour(range).replace('+', '')}`}>
          <bdi dir="ltr">−{fmtColour(range).replace('+', '')}</bdi><i className="of-hm-scale" aria-hidden="true" /><bdi dir="ltr">{fmtColour(range)}</bdi>
        </span>
      </div>
    </div>

    {path.length > 0 && <nav className="of-hm-crumbs" aria-label={t('مسیر', 'Path')}>
      <button className="uk-button uk-button-text" type="button" onClick={() => setPath([])}>{t('همهٔ گروه‌ها', 'All groups')}</button>
      {crumbs.map(c => <span key={c.depth}><DirArrow kind="forward" />{c.depth < path.length
        ? <button className="uk-button uk-button-text" type="button" onClick={() => setPath(p => p.slice(0, c.depth))}>{c.label}</button> : <b aria-current="page">{c.label}</b>}</span>)}
      <kbd>{ESCAPE_KEY}</kbd>
    </nav>}

    <div className={`of-hm-wrap${sel ? ' has-detail' : ''}`}>
      <div className="of-hm" ref={setBox} role="group" aria-label={`${t('نقشه حرارتی بازار', 'Market Heatmap')} — ${metricLabel} · ${colourLabel}`} onMouseLeave={() => setHover(null)}>
        {!markets.length && <p className="of-radar-empty" role={data.error ? 'alert' : 'status'}>{data.error ? t('دادهٔ بازار در دسترس نیست.', 'Market data is unavailable.') : t('در حال دریافت…', 'Loading…')}</p>}
        {layout.map(g => <div key={g.group} className="of-hm-group" style={{ left: g.rect.x, top: g.rect.y, width: g.rect.w, height: g.rect.h }}>
          <button type="button" className="of-hm-ghead" disabled={path.length > 0} onClick={() => setPath([g.group])} >
            <span dir="auto">{g.group}</span><span className="of-hm-sr"> · </span><small dir="ltr">{g.count}</small><span className="of-hm-sr"> — {t('بزرگ‌نمایی', 'zoom in')}</span></button>
          {g.tiles.map(({ e, rect }) => {
            const style = { left: rect.x - g.rect.x, top: rect.y - g.rect.y, width: Math.max(0, rect.w - GAP), height: Math.max(0, rect.h - GAP) }
            if (!e.m) {
              const n = e.others!.length, sum = e.others!.reduce((a, x) => a + valueOf(x), 0)
              return <button key={e.key} type="button" className="of-hm-tile of-hm-more" style={style}
                onClick={() => setPath(path.length ? [...path, OTHERS] : [g.group])}
>
                {rect.w >= 46 && rect.h >= 26 && <b dir="ltr" aria-hidden="true">+{n}</b>}
                <span className="of-hm-sr">{t('${count} بازار کوچک‌تر', '${count} smaller markets').replace('${count}', String(n))} — {metricLabel} </span>
                {rect.w >= 46 && rect.h >= 40 ? <span dir="ltr">{usd(sum)}</span> : <span className="of-hm-sr">{usd(sum)}</span>}
              </button>
            }
            const m = e.m, cv = colourValue(m), large = rect.w >= 92 && rect.h >= 58, roomy = rect.w >= MIN_W - 1 && rect.h >= MIN_H - 1, fit = fitLabel(m.coin, rect.w, roomy ? 16 : 11), labelled = roomy && fit !== null, compact = !labelled && fit !== null && rect.w >= 40 && rect.h >= 22
            return <button key={e.key} type="button" data-coin={m.coin} className={`of-hm-tile${selected === m.coin ? ' is-selected' : ''}${labelled ? '' : compact ? ' is-compact' : ' is-small'}`}
              aria-pressed={selected === m.coin}
              style={{ ...style, background: colour(colourWeight(cv, range)) }}
              onClick={() => setSelected(s => (s === m.coin ? null : m.coin))}
              onMouseEnter={() => setHover({ coin: m.coin, x: style.left + g.rect.x, y: style.top + g.rect.y })} onFocus={() => setHover({ coin: m.coin, x: style.left + g.rect.x, y: style.top + g.rect.y })} onBlur={() => setHover(null)}>
              {/* the name comes from the content (visible text plus hidden labels),
                  so what is read out always contains what is shown */}
              {labelled || compact ? <b style={{ '--hm-fit': `${fit}px` } as CSSProperties}>{m.coin}</b> : <span className="of-hm-sr">{m.coin}</span>}
              <span className="of-hm-sr">, {colourLabel} </span>
              {labelled && fitLabel(fmtColour(cv), rect.w, 11.52, 11.52, 0.6) !== null ? <span dir="ltr">{fmtColour(cv)}</span> : <span className="of-hm-sr">{fmtColour(cv)}</span>}
              <span className="of-hm-sr">, {metricLabel} </span>
              {labelled && large ? <small dir="ltr">{usd(valueOf(m))}</small> : <span className="of-hm-sr">{usd(valueOf(m))}</span>}
            </button>
          })}
        </div>)}
        {hovered && hover && !narrow && <div className="of-hm-tip" role="tooltip" style={{ left: Math.min(hover.x + 8, Math.max(0, size.w - 220)), top: Math.min(hover.y + 8, Math.max(0, size.h - 120)) }}>
          <b>{hovered.coin}</b>
          <span>{colourLabel} <bdi dir="ltr" className={tone(cv(hovered))}>{fmtColour(cv(hovered))}</bdi></span>
          <span>{metricLabel} <bdi dir="ltr">{usd(valueOf(hovered))}</bdi></span>
          <span>{t('قیمت Open Oracle', 'Open Oracle price')} <bdi dir="ltr">{price(hovered.mark)}</bdi></span>
        </div>}
      </div>
      {sel && <>
        {narrow && <div className="of-hm-sheet-backdrop" onClick={() => setSelected(null)} aria-hidden="true" />}
        <aside className={`of-hm-detail${narrow ? ' is-sheet' : ''}`} aria-live="polite" aria-label={sel.coin} role={narrow ? 'dialog' : undefined} aria-modal={narrow ? true : undefined}>
          <div className="of-hm-detail-head">
            <h2>{sel.coin} <span className={`of-radar-chg ${tone(sel.change)}`} dir="ltr">{pct(sel.change)}</span></h2>
            <button type="button" className="uk-close of-radar-close" onClick={() => setSelected(null)} aria-label={t('بستن', 'Close')}>×</button>
          </div>
          <dl>
            <div><dt>{t('قیمت Open Oracle', 'Open Oracle price')}</dt><dd dir="ltr">{price(sel.mark)}</dd></div>
            <div><dt>{t('حجم معاملات ۲۴ ساعته', '24h notional volume')}</dt><dd dir="ltr">{usd(sel.dayVolume)}</dd></div>
            <div><dt>{t('موقعیت‌های باز (USD)', 'Open interest (USD)')}</dt><dd dir="ltr">{usd(sel.openInterest)}</dd></div>
            <div><dt>{t('فاندینگ ساعتی', 'Hourly funding')}</dt><dd dir="ltr">{pct(sel.funding, 4)}</dd></div>
            <div><dt>{t('سقف اهرم', 'Maximum leverage')}</dt><dd dir="ltr">{lev(sel.maxLeverage)}</dd></div>
          </dl>
          {sel.openfund ? <button type="button" className="uk-button uk-button-primary button of-hm-chart" onClick={() => openChart(sel.openfund!.symbol)}>{t('باز کردن چارت در اوپن‌فاند', 'Open chart in Openfund')} · <bdi dir="ltr">{sel.openfund.symbol}</bdi></button>
            : <p className="of-radar-note">{t('این بازار در اوپن‌فاند قابل معامله نیست.', 'This market is not tradable on Openfund.')}</p>}
        </aside>
      </>}
    </div>
    <p className="of-radar-source">{t('منبع: Open Oracle اوپن‌فاند؛ تغییر و حجم ۲۴ ساعته از منابع قیمت همان بازار، و موقعیت‌های باز، فاندینگ و سقف اهرم از فهرست بازارهای اوپن‌فاند.', 'Source: Openfund Open Oracle; 24h change and volume from the price sources joined to each market, and open interest, funding and leverage caps from the Openfund market catalog.')}</p>
  </div>

  function cv(m: RadarMarket) { return colourValue(m) }
}

function assetLabel(group: string | null, t: (fa: string, en: string) => string) {
  switch (group) {
    case 'crypto': return t('رمزارز', 'Crypto')
    case 'forex': return t('فارکس', 'Forex')
    case 'stocks': return t('سهام', 'Stocks')
    case 'indices': return t('شاخص‌ها', 'Indices')
    case 'commodities': return t('کالاها', 'Commodities')
    default: return t('سایر', 'Other')
  }
}

function useMedia(query: string) {
  const [match, setMatch] = useState(() => typeof matchMedia === 'function' && matchMedia(query).matches)
  useEffect(() => {
    const mq = matchMedia(query), on = () => setMatch(mq.matches)
    on(); mq.addEventListener('change', on); return () => mq.removeEventListener('change', on)
  }, [query])
  return match
}
