import { useEffect, useMemo, useState } from 'react'
import SymbolIcon from '../SymbolIcon'
import { describe, displayTicker, type MarketRow } from '../symbols'
import { fmtChange, fmtPrice } from '../TabPreview'
import { fmtCompact, fmtTime, marketCurrencies, readDoc, useCalendar, useLiveRows, writeDoc, type ChartFrame, type PanelLabels } from './shared'

/* Watchlist: lists of markets with last price and 24h change (Open Oracle
   overview), All / Gainers / Losers, and the active symbol's details — 24h
   range, open, high, low, traded volume, and its upcoming economic events
   from the Openfund calendar. Lists are saved to the connected wallet
   (document 'watchlist'); a guest's lists last for the visit. */

type List = { id: string; name: string; symbols: string[] }
type Saved = { lists: List[]; active: string }
const MAX_LISTS = 10, MAX_SYMBOLS = 100
const STARTER = ['BTC/USD', 'ETH/USD', 'SOL/USD', 'XRP/USD', 'EUR/USD', 'GBP/USD', 'USD/JPY', 'XAU/USD']
let guestLists: Saved | null = null
const signed = (v: number | null) => v == null ? '—' : `${v >= 0 ? '+' : '-'}${fmtPrice(Math.abs(v))}`

function sanitize(value: unknown, fallbackName: string): Saved | null {
  const v = value as Saved | null
  if (!v || !Array.isArray(v.lists)) return null
  const lists = v.lists.filter(l => l && typeof l.id === 'string' && Array.isArray(l.symbols)).slice(0, MAX_LISTS)
    .map(l => ({ id: l.id.slice(0, 24), name: String(l.name || fallbackName).slice(0, 40), symbols: [...new Set(l.symbols.filter(s => typeof s === 'string'))].slice(0, MAX_SYMBOLS) }))
  if (!lists.length) return null
  return { lists, active: lists.some(l => l.id === v.active) ? v.active : lists[0].id }
}

export default function WatchlistPanel({ L, locale, chart, activeSymbol, saveable, onAdd, pendingAdd }: {
  L: PanelLabels; locale: string; chart: ChartFrame; activeSymbol?: string; saveable: boolean
  /** opens the symbol search; the picked symbol comes back as pendingAdd */
  onAdd: () => void; pendingAdd: { symbol: string; at: number } | null
}) {
  const rows = useLiveRows()
  const bySymbol = useMemo(() => new Map((rows || []).map(r => [r.symbol, r])), [rows])
  const [saved, setSaved] = useState<Saved>(() => sanitize(readDoc(chart(), 'watchlist'), L.defaultList) || guestLists || { lists: [{ id: 'main', name: L.defaultList, symbols: STARTER }], active: 'main' })
  const [filter, setFilter] = useState<'all' | 'gainers' | 'losers'>('all')
  /* the wallet's lists arrive after the chart document has loaded them */
  useEffect(() => {
    const doc = chart()
    let live = true
    void doc?.OpenfundChartWorkspace?.ready.then(() => { const s = sanitize(readDoc(doc, 'watchlist'), L.defaultList); if (live && s) setSaved(s) })
    return () => { live = false }
  }, [chart, saveable, L.defaultList])

  const commit = (next: Saved) => {
    setSaved(next)
    if (!writeDoc(chart(), 'watchlist', next)) guestLists = next
  }
  const list = saved.lists.find(l => l.id === saved.active) || saved.lists[0]
  const update = (symbols: string[]) => commit({ ...saved, lists: saved.lists.map(l => l.id === list.id ? { ...l, symbols } : l) })

  useEffect(() => {
    if (pendingAdd && !list.symbols.includes(pendingAdd.symbol)) update([...list.symbols, pendingAdd.symbol].slice(0, MAX_SYMBOLS))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingAdd?.at])

  const shown = list.symbols.map(s => bySymbol.get(s) || null).map((row, i) => ({ symbol: list.symbols[i], row }))
    .filter(({ row }) => filter === 'all' || (row?.change != null && (filter === 'gainers' ? row.change > 0 : row.change < 0)))
  if (filter !== 'all') shown.sort((a, b) => filter === 'gainers' ? (b.row!.change! - a.row!.change!) : (a.row!.change! - b.row!.change!))

  const newList = () => {
    if (saved.lists.length >= MAX_LISTS) return
    const name = window.prompt(L.listName, `${L.defaultList} ${saved.lists.length + 1}`)?.trim()
    if (!name) return
    const id = Math.random().toString(36).slice(2, 10)
    commit({ lists: [...saved.lists, { id, name: name.slice(0, 40), symbols: [] }], active: id })
  }
  const deleteList = () => {
    if (saved.lists.length < 2) return
    const lists = saved.lists.filter(l => l.id !== list.id)
    commit({ lists, active: lists[0].id })
  }

  const detail = activeSymbol ? bySymbol.get(activeSymbol) : undefined
  return <div className="oc-wl">
    <div className="oc-panel-tools">
      <select className="oc-select" aria-label={L.watchlist} value={list.id} onChange={e => commit({ ...saved, active: e.target.value })}>
        {saved.lists.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
      </select>
      <button type="button" className="oc-icon-btn" title={L.addSymbol} aria-label={L.addSymbol} onClick={onAdd} disabled={list.symbols.length >= MAX_SYMBOLS}>
        <svg viewBox="0 0 14 14" width="13" height="13" aria-hidden="true"><path d="M7 2v10M2 7h10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
      </button>
      <button type="button" className="oc-icon-btn" title={L.newList} aria-label={L.newList} onClick={newList} disabled={saved.lists.length >= MAX_LISTS}>
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M2 4h8M2 8h8M2 12h5M12 9v6M9 12h6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>
      </button>
      {saved.lists.length > 1 && <button type="button" className="oc-icon-btn" title={L.deleteList} aria-label={L.deleteList} onClick={deleteList}>
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" /></svg>
      </button>}
    </div>
    <div className="oc-chips" role="radiogroup" aria-label={L.watchlist}>
      {(['all', 'gainers', 'losers'] as const).map(f => <button key={f} type="button" role="radio" aria-checked={filter === f} className={`oc-chip${filter === f ? ' is-on' : ''}`} onClick={() => setFilter(f)}>{L[f]}</button>)}
    </div>
    {!saveable && <p className="oc-panel-note">{L.notSavedHint}</p>}
    <div className="oc-wl-head" dir="ltr"><span /><span>{L.symbol}</span><span>{L.last}</span><span>{L.chg}</span><span>{L.chgPct}</span></div>
    <ul className="oc-wl-rows" dir="ltr">
      {shown.map(({ symbol, row }) => {
        const chg = row?.price != null && row.prevDay ? row.price - row.prevDay : null
        const tone = row?.change == null ? '' : row.change >= 0 ? ' up' : ' down'
        return <li key={symbol} className={`oc-wl-row${symbol === activeSymbol ? ' is-active' : ''}`}>
          <button type="button" className="oc-wl-open" onClick={() => chart()?.__openChart?.setSymbol(symbol)} title={row ? describe(row) : symbol}>
            {row ? <SymbolIcon row={row} size={18} /> : <span className="oc-tab-dot" aria-hidden="true" />}
            <b>{row ? displayTicker(row) : symbol.replace('/', '')}</b>
            <span className="num">{fmtPrice(row?.price ?? null)}</span>
            <span className={`num${tone}`}>{signed(chg)}</span>
            <span className={`num${tone}`}>{row?.change == null ? '—' : fmtChange(row.change)}</span>
          </button>
          <button type="button" className="oc-wl-remove" aria-label={`${L.remove}: ${symbol}`} title={L.remove} onClick={() => update(list.symbols.filter(s => s !== symbol))}>
            <svg viewBox="0 0 12 12" width="9" height="9" aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
          </button>
        </li>
      })}
      {!shown.length && <li className="oc-panel-empty">{list.symbols.length ? '—' : L.empty}</li>}
    </ul>
    {detail && <SymbolDetail L={L} locale={locale} row={detail} chart={chart} />}
  </div>
}

function SymbolDetail({ L, locale, row, chart }: { L: PanelLabels; locale: string; row: MarketRow; chart: ChartFrame }) {
  const [range, setRange] = useState<{ symbol: string; high: number; low: number } | null>(null)
  useEffect(() => {
    let live = true
    chart()?.OpenfundGains?.stats24h?.(row.symbol).then(s => { if (live && s) setRange({ symbol: row.symbol, high: s.high, low: s.low }) }, () => {})
    return () => { live = false }
  }, [row.symbol, chart])
  const { events } = useCalendar(locale)
  const currencies = marketCurrencies(row)
  const upcoming = (events || []).filter(e => currencies.includes(e.currency) && Date.parse(e.startsAt) >= Date.now() && (e.impact === 'high' || e.impact === 'medium')).slice(0, 4)
  const r = range?.symbol === row.symbol ? range : null
  const pos = r && row.price != null && r.high > r.low ? Math.min(1, Math.max(0, (row.price - r.low) / (r.high - r.low))) : null
  const chg = row.price != null && row.prevDay ? row.price - row.prevDay : null
  return <section className="oc-detail" aria-label={displayTicker(row)}>
    <div className="oc-detail-head" dir="ltr">
      <SymbolIcon row={row} size={28} />
      <div><b>{displayTicker(row)}</b><small>{describe(row)}</small></div>
    </div>
    <div className="oc-detail-price" dir="ltr">
      <b>{fmtPrice(row.price)}</b><small>{row.quote}</small>
      {row.change != null && <span className={row.change >= 0 ? 'up' : 'down'}>{chg != null ? `${signed(chg)} ` : ''}{fmtChange(row.change)}</span>}
    </div>
    <p className={`oc-detail-state${row.isOpen ? ' is-open' : ''}`}><i />{row.isOpen ? L.marketOpen : L.marketClosed}</p>
    {r && <div className="oc-range">
      <div className="oc-range-label"><span>{L.dayRange}</span></div>
      <div className="oc-range-bar" dir="ltr"><i style={{ insetInlineStart: `${(pos ?? 0) * 100}%` }} /></div>
      <div className="oc-range-ends" dir="ltr"><span>{fmtPrice(r.low)}</span><span>{fmtPrice(r.high)}</span></div>
    </div>}
    <h4>{L.stats24h}</h4>
    <dl className="oc-stats">
      <div><dt>{L.open}</dt><dd dir="ltr">{fmtPrice(row.prevDay ?? null)}</dd></div>
      <div><dt>{L.high}</dt><dd dir="ltr">{fmtPrice(r?.high ?? null)}</dd></div>
      <div><dt>{L.low}</dt><dd dir="ltr">{fmtPrice(r?.low ?? null)}</dd></div>
      <div><dt>{L.volume}</dt><dd dir="ltr">{row.dayVolume ? `$${fmtCompact(row.dayVolume)}` : '—'}</dd></div>
    </dl>
    <h4>{L.events}</h4>
    {upcoming.length ? <ul className="oc-events">
      {upcoming.map(e => <li key={e.id}>
        <span className={`oc-impact is-${e.impact}`} aria-hidden="true" />
        <div><b>{e.title}</b><small dir="ltr">{new Date(e.startsAt).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' })} · {fmtTime(e.startsAt, locale)} · {e.currency}</small></div>
      </li>)}
    </ul> : <p className="oc-panel-empty">{events ? L.noEvents : L.loading}</p>}
  </section>
}
