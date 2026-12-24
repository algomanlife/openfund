/* Trade Radar bubbles: the heaviest open positions of Hyperliquid and Gains in
   one field. Every bubble is one real position and a button that opens its
   details. Motion is presentation only: it can be paused, it stops for
   prefers-reduced-motion, and position on the field carries no price data. */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useTerminal } from '../terminal/TerminalContext'
import { usePoll, usd, signedUsd, pct, price, lev, tone, shortWallet, type Whale, type WhaleFeed, type Venue, type Window } from './radarData'
import { Freshness, Empty, WalletButton } from './radarParts'
import { place, radii, settle, step, type Box, type Bubble } from './bubbles'
import './bubbles.css'

const VENUES: Record<Venue, { name: string; mark: string }> = {
  hyperliquid: { name: 'Hyperliquid', mark: 'assets/hyperliquid-mark.svg' },
  gains: { name: 'Gains', mark: 'assets/gains-logo.svg' },
}
const EXPLORER: Record<string, { name: string; url: string }> = {
  arbitrum: { name: 'Arbitrum', url: 'https://arbiscan.io/address/' },
  base: { name: 'Base', url: 'https://basescan.org/address/' },
}
export const VenueMark = ({ venue, label }: { venue: Venue; label?: boolean }) =>
  <img className="of-venue-mark" data-venue={venue} src={`${import.meta.env.BASE_URL}${VENUES[venue].mark}`} width="18" height="18" alt={label ? VENUES[venue].name : ''} />

/** The data source, shown as the two venue logos only. */
export function SourceLogos() {
  const { t } = useTerminal(), base = import.meta.env.BASE_URL
  return <div className="of-radar-sources" role="group" aria-label={t('منبع داده', 'Data source')}>
    <a href="https://hyperliquid.xyz" target="_blank" rel="noopener noreferrer"><img className="is-dark" src={`${base}assets/hyperliquid-logo-on-dark.svg`} height="22" alt="Hyperliquid" /><img className="is-light" src={`${base}assets/hyperliquid-logo-on-light.svg`} height="22" alt="Hyperliquid" /></a>
    <a href="https://gains.trade" target="_blank" rel="noopener noreferrer"><img src={`${base}assets/gains-logo.svg`} height="28" alt="Gains Network" /></a>
  </div>
}

export const useWhales = (window: Window) => usePoll<WhaleFeed>(`/whales?window=${window}`, 20_000)

/** One line per venue that did not answer, so a missing half is never mistaken for an empty one. */
export function SourceNotice({ feed }: { feed: WhaleFeed | null }) {
  const { t } = useTerminal()
  const lines = (feed?.sources || []).flatMap(s => {
    const name = VENUES[s.venue].name
    if (s.state === 'loading') return [`${name}: ${t('در حال دریافت…', 'Loading…')}`]
    if (s.state === 'down') return [`${name}: ${t('داده در دسترس نیست', 'Data unavailable')}`]
    if (s.state === 'partial') return [`${name}: ${t('بخشی از داده در دسترس نیست', 'Some data is unavailable')}`]
    return []
  })
  return lines.length ? <span className="of-radar-note of-bubble-notice" role="status">{lines.join(' · ')}</span> : null
}

const useMedia = (query: string) => {
  const [on, setOn] = useState(() => matchMedia(query).matches)
  useEffect(() => { const m = matchMedia(query), f = () => setOn(m.matches); f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [query])
  return on
}

export default function BubbleField({ window: period, coin, side, venue, wallet, onWallet, onChart, sideLabel }: { window: Window; coin: string; side: string; venue: string; wallet: string; onWallet: (w: string) => void; onChart: (symbol: string) => void; sideLabel: (s: string) => string }) {
  const { t, locale } = useTerminal(), rtl = locale === 'fa' || locale === 'ar'
  const data = useWhales(period), feed = data.data
  const reduced = useMedia('(prefers-reduced-motion: reduce)'), sheet = useMedia('(max-width: 720px)')
  const [paused, setPaused] = useState(false), [selected, setSelected] = useState<string | null>(null)
  const [box, setBox] = useState<Box>({ w: 0, h: 0 })
  const field = useRef<HTMLDivElement>(null), bubbles = useRef(new Map<string, Bubble>()), nodes = useRef(new Map<string, HTMLElement>())
  const perVenue = box.w && box.w < 640 ? 16 : 40

  const rows = useMemo(() => {
    const left: Record<Venue, number> = { hyperliquid: perVenue, gains: perVenue }
    return (feed?.positions || []).filter(p => (!coin || p.coin === coin) && (!side || p.side === side) && (!venue || p.venue === venue) && (!wallet || p.wallet.includes(wallet)) && left[p.venue]-- > 0)
  }, [feed, coin, side, venue, wallet, perVenue])
  const sizes = useMemo(() => { const r = radii(rows.map(p => p.value), box); return new Map(rows.map((p, i) => [p.id, r[i]])) }, [rows, box])
  const totals = rows.reduce((s, p) => { s[p.side] += p.value; return s }, { long: 0, short: 0 }), sum = totals.long + totals.short
  const chosen = rows.find(p => p.id === selected) || null

  const measured = rows.length > 0
  useLayoutEffect(() => {
    const el = field.current; if (!el) return
    const read = () => setBox(b => (Math.abs(b.w - el.clientWidth) < 1 && Math.abs(b.h - el.clientHeight) < 1 ? b : { w: el.clientWidth, h: el.clientHeight }))
    read()
    const watch = new ResizeObserver(read); watch.observe(el)
    return () => watch.disconnect()
  }, [measured])

  const paint = useCallback(() => {
    for (const b of bubbles.current.values()) { const el = nodes.current.get(b.id); if (el) el.style.transform = `translate3d(${(b.x - b.r).toFixed(1)}px, ${(b.y - b.r).toFixed(1)}px, 0)` }
  }, [])
  const still = paused || reduced
  /* keep each position's place through a refresh; new ones enter at their own spot */
  useLayoutEffect(() => {
    if (!box.w || !box.h) return
    const next = new Map<string, Bubble>(), first = !bubbles.current.size
    for (const p of rows) {
      const r = sizes.get(p.id)!, old = bubbles.current.get(p.id)
      next.set(p.id, old ? Object.assign(old, { r, long: p.side === 'long' }) : place(p.id, p.side === 'long', r, box, rtl))
    }
    bubbles.current = next
    if (first || still) settle([...next.values()], box, rtl)
    paint()
  }, [rows, sizes, box, rtl, still, paint])
  useEffect(() => {
    if (still || !box.w) return
    let frame = 0, visible = true, start = 0
    const tick = (now: number) => {
      start ||= now
      step([...bubbles.current.values()], box, (now - start) / 1000 + 0.001, rtl); paint()
      frame = visible ? requestAnimationFrame(tick) : 0
    }
    /* no work while the field is scrolled out of view */
    const watch = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !frame) frame = requestAnimationFrame(tick) })
    if (field.current) watch.observe(field.current)
    frame = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(frame); watch.disconnect() }
  }, [still, box, rtl, paint])

  /* a bubble under the pointer, focused or open stays where it is */
  const hold = (id: string, on: boolean) => { const b = bubbles.current.get(id); if (b) b.held = on || id === selected }
  useEffect(() => { for (const b of bubbles.current.values()) b.held = b.id === selected }, [selected])
  const close = useCallback(() => { const id = selected; setSelected(null); if (id) nodes.current.get(id)?.focus() }, [selected])
  useEffect(() => {
    if (!selected) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) close() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [selected, close])

  return <>
    <div className="of-radar-bar">
      <Freshness fetchedAt={data.fetchedAt} updated={feed?.updated} stale={feed?.stale} error={data.error} />
      <SourceNotice feed={feed} />
      {rows.length > 0 && !reduced && <button type="button" className="uk-button uk-button-default uk-button-small of-radar-toggle" aria-pressed={paused} onClick={() => setPaused(x => !x)}>{paused ? t('پخش حرکت', 'Play motion') : t('توقف حرکت', 'Pause motion')}</button>}
    </div>
    {!rows.length ? <Empty loading={data.loading} error={data.error} /> : <>
      <div className="of-bubble-balance">
        <span className="is-up"><b>{t('خرید', 'Long')}</b> <bdi dir="ltr">{usd(totals.long)}</bdi></span>
        <span className="of-bubble-scale" role="img" aria-label={`${t('خرید', 'Long')} ${Math.round(totals.long / sum * 100)}% · ${t('فروش', 'Short')} ${Math.round(totals.short / sum * 100)}%`}><i style={{ inlineSize: `${totals.long / sum * 100}%` }} /></span>
        <span className="is-down"><bdi dir="ltr">{usd(totals.short)}</bdi> <b>{t('فروش', 'Short')}</b></span>
      </div>
      <div className={`of-bubble-wrap${chosen && !sheet ? ' has-detail' : ''}`}>
        <div className="of-bubble-space" ref={field} role="group" aria-label={t('پوزیشن‌های سنگین باز', 'Heaviest open positions')} data-paused={still || undefined}>
          <div className="of-bubble-scope" aria-hidden="true"><i /><i /><i /><b /></div>
          {box.w > 0 && rows.map((p, i) => { const r = sizes.get(p.id) || 0
            return <button key={p.id} type="button" ref={el => { if (el) nodes.current.set(p.id, el); else nodes.current.delete(p.id) }} className="of-bubble" data-side={p.side} data-venue={p.venue} aria-pressed={p.id === selected}
              aria-label={`${p.coin} · ${sideLabel(p.side)} · ${usd(p.value)} · ${VENUES[p.venue].name}`} title={`${p.coin} · ${sideLabel(p.side)} · ${usd(p.value)}`}
              style={{ inlineSize: r * 2, blockSize: r * 2, '--r': `${r}px`, '--i': i } as CSSProperties}
              onClick={() => setSelected(x => (x === p.id ? null : p.id))} onPointerEnter={() => hold(p.id, true)} onPointerLeave={() => hold(p.id, false)} onFocus={() => hold(p.id, true)} onBlur={() => hold(p.id, false)}>
              <span className="of-bubble-skin">
                {r >= 26 && <VenueMark venue={p.venue} />}
                {r >= 19 && <b dir="ltr" style={{ fontSize: Math.max(10, Math.min(22, r * 1.45 / Math.max(3, p.coin.length))) }}>{p.coin}</b>}
                {r >= 32 && <span dir="ltr">{usd(p.value)}</span>}
                {r >= 48 && p.upnl != null && <small dir="ltr">{signedUsd(p.upnl)}</small>}
                {r < 19 && <VenueMark venue={p.venue} />}
              </span>
            </button> })}
        </div>
        {chosen && sheet && <div className="of-hm-sheet-backdrop" onClick={close} />}
        {chosen && <Detail p={chosen} sheet={sheet} onClose={close} onWallet={onWallet} onChart={onChart} sideLabel={sideLabel} />}
      </div>
      <p className="of-radar-note">{t('هر حباب یک پوزیشن باز است. حباب بزرگ‌تر یعنی ارزش بیشتر؛ مقیاس فشرده است و مساحت‌ها متناسب با ارزش نیستند.', 'Each bubble is one open position. A larger bubble means a larger value; the scale is compressed, so areas are not proportional.')}</p>
    </>}
  </>
}

function Detail({ p, sheet, onClose, onWallet, onChart, sideLabel }: { p: Whale; sheet: boolean; onClose: () => void; onWallet: (w: string) => void; onChart: (s: string) => void; sideLabel: (s: string) => string }) {
  const { t } = useTerminal(), ref = useRef<HTMLElement>(null)
  useEffect(() => { ref.current?.focus({ preventScroll: true }) }, [p.id])
  const explorer = p.chain ? EXPLORER[p.chain] : null
  const rows: [string, string, string?][] = [
    [t('ارزش', 'Value'), usd(p.value)], [t('وثیقه', 'Margin'), `${usd(p.margin)}${p.collateral ? ` · ${p.collateral}` : ''}`], [t('اهرم', 'Leverage'), lev(p.leverage)],
    [t('نقطه ورود', 'Entry'), price(p.entry)], [t('قیمت فعلی', 'Current price'), price(p.mark)],
    ...(p.liquidation != null ? [[t('قیمت لیکوییدیشن', 'Liq. price'), price(p.liquidation)] as [string, string]] : []),
    ...(p.tp != null ? [[t('حد سود', 'Take profit'), price(p.tp)] as [string, string]] : []), ...(p.sl != null ? [[t('حد ضرر', 'Stop loss'), price(p.sl)] as [string, string]] : []),
  ]
  return <aside ref={ref} tabIndex={-1} className={`of-hm-detail of-bubble-detail${sheet ? ' is-sheet' : ''}`} data-side={p.side} role={sheet ? 'dialog' : 'region'} aria-modal={sheet || undefined} aria-label={`${p.coin} · ${sideLabel(p.side)}`}>
    <div className="of-hm-detail-head"><div className="of-bubble-title"><VenueMark venue={p.venue} label /><h2 dir="ltr">{p.coin}</h2><span className={`of-radar-side ${p.side === 'long' ? 'is-up' : 'is-down'}`}>{sideLabel(p.side)}</span></div>
      <button type="button" className="uk-close of-radar-close" onClick={onClose} aria-label={t('بستن', 'Close')}>×</button></div>
    <p className="of-radar-note">{VENUES[p.venue].name}{explorer ? ` · ${explorer.name}` : ''}</p>
    <div className="of-bubble-pnl"><span>{t('سود باز', 'Unrealized PnL')}</span><b dir="ltr" className={tone(p.upnl)}>{signedUsd(p.upnl)}</b>{p.roe != null && <small dir="ltr" className={tone(p.roe)}>{pct(p.roe, 1)}</small>}
      {p.venue === 'gains' && p.upnl != null && <em>{t('برآورد از حرکت قیمت، پیش از کارمزدها', 'Estimated from the price move, before fees')}</em>}</div>
    <PriceTrack p={p} />
    <dl>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd dir="ltr">{v}</dd></div>)}
      <div><dt>{t('کیف پول', 'Wallet')}</dt><dd>{p.venue === 'hyperliquid' ? <WalletButton wallet={p.wallet} name={p.name} onWallet={onWallet} /> : explorer ? <a href={explorer.url + p.wallet} target="_blank" rel="noopener noreferrer"><bdi dir="ltr">{shortWallet(p.wallet)}</bdi></a> : <bdi dir="ltr">{shortWallet(p.wallet)}</bdi>}</dd></div></dl>
    {p.openfund && <button type="button" className="uk-button uk-button-primary of-hm-chart" onClick={() => onChart(p.openfund!.symbol)}>{t('چارت', 'Chart')}</button>}
  </aside>
}

/** Entry, current, liquidation and exit prices on one line, to scale. */
function PriceTrack({ p }: { p: Whale }) {
  const { t } = useTerminal()
  const points = ([['liq', p.liquidation, t('لیکوییدیشن', 'Liquidation')], ['sl', p.sl, t('حد ضرر', 'Stop loss')], ['entry', p.entry, t('ورود', 'Entry')], ['mark', p.mark, t('فعلی', 'Now')], ['tp', p.tp, t('حد سود', 'Take profit')]] as [string, number | null, string][]).filter((x): x is [string, number, string] => x[1] != null && x[1] > 0)
  if (points.length < 2) return null
  const lo = Math.min(...points.map(x => x[1])), hi = Math.max(...points.map(x => x[1])), at = (v: number) => (hi === lo ? 50 : 4 + (v - lo) / (hi - lo) * 92)
  const mark = p.mark != null && p.entry != null ? [at(p.entry), at(p.mark)] : null
  return <figure className="of-bubble-track" dir="ltr">
    <div className="of-bubble-line">{mark && <i className={tone(p.upnl)} style={{ left: `${Math.min(...mark)}%`, width: `${Math.abs(mark[1] - mark[0])}%` }} />}{points.map(([k, v]) => <b key={k} data-point={k} style={{ left: `${at(v)}%` }} />)}</div>
    <figcaption>{points.map(([k, , label]) => <span key={k} data-point={k}>{label}</span>)}</figcaption>
  </figure>
}
