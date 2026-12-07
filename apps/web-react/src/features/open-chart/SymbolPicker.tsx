import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import SymbolIcon from './SymbolIcon'
import { GROUPS, describe, displayTicker, search, type MarketRow, type SymbolGroup } from './symbols'
import { cachedMarketRows, loadMarketRows } from './useMarketRows'
import './symbol-picker.css'

/* Open Chart symbol search: one dialog over the chart with a search field,
   category tabs, the market list and a detail pane for the highlighted
   market. Markets and prices come from Open Oracle (/api/oracle/overview);
   nothing here trades or changes an account. */

export type PickerLabels = Record<'search' | 'all' | SymbolGroup | 'navigate' | 'open' | 'switch' | 'close' | 'open247' | 'marketOpen'
  | 'marketClosed' | 'maxLeverage' | 'category' | 'source' | 'none' | 'loading' | 'failed' | 'details' | 'title', string>

const fmtPrice = (v: number | null) => v == null ? '—' : v.toLocaleString('en-US', { maximumFractionDigits: v >= 1000 ? 2 : v >= 1 ? 4 : 8 })
const fmtChange = (v: number | null) => v == null ? '' : `${v >= 0 ? '+' : ''}${(v * 100).toFixed(2)}%`

export default function SymbolPicker({ labels, current, initialQuery = '', dir = 'ltr', onSelect, onClose }: {
  labels: PickerLabels
  /* the page direction: the dialog mirrors in Persian and Arabic; tickers,
     English names and figures stay left to right (bdi) */
  dir?: 'ltr' | 'rtl'
  current?: string
  initialQuery?: string
  onSelect: (symbol: string) => void
  onClose: () => void
}) {
  const [rows, setRows] = useState<MarketRow[] | null>(cachedMarketRows)
  const [failed, setFailed] = useState(false)
  const [query, setQuery] = useState(initialQuery)
  const [group, setGroup] = useState<SymbolGroup | 'all'>('all')
  const [index, setIndex] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const dialog = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let live = true
    loadMarketRows().then(r => { if (live) setRows(r) }, () => { if (live) setFailed(true) })
    input.current?.focus()
    const previous = document.activeElement as HTMLElement | null
    return () => { live = false; previous?.focus?.() }
  }, [])

  const results = useMemo(() => rows ? search(rows, query, group) : [], [rows, query, group])
  /* open on the current market when nothing is typed */
  useEffect(() => {
    if (query || !current) { setIndex(0); return }
    const at = results.findIndex(r => r.symbol === current)
    setIndex(at > 0 ? at : 0)
  }, [results, query, current])
  useEffect(() => { list.current?.querySelector<HTMLElement>(`[data-index="${index}"]`)?.scrollIntoView({ block: 'nearest' }) }, [index])

  const tabs: (SymbolGroup | 'all')[] = ['all', ...GROUPS]
  const active = results[index]
  const choose = (row?: MarketRow) => { if (row) onSelect(row.symbol) }
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); onClose() }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setIndex(i => Math.min(results.length - 1, i + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setIndex(i => Math.max(0, i - 1)) }
    else if (e.key === 'Enter') { e.preventDefault(); choose(active) }
    else if (e.key === 'Tab') {
      /* Tab switches the category (focus stays in the search field) */
      e.preventDefault()
      const at = tabs.indexOf(group)
      setGroup(tabs[(at + (e.shiftKey ? tabs.length - 1 : 1)) % tabs.length])
      input.current?.focus()
    }
  }
  const status = (row: MarketRow) => row.group === 'crypto' ? labels.open247 : row.isOpen ? labels.marketOpen : labels.marketClosed

  return <div className="oc-picker-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
    <div ref={dialog} className="oc-picker" role="dialog" aria-modal="true" aria-label={labels.title} onKeyDown={onKey} dir={dir}>
      <div className="oc-picker-search">
        <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.7" /><path d="M13 13l4 4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
        <input ref={input} type="search" value={query} placeholder={labels.search} aria-label={labels.search} autoComplete="off" spellCheck={false} dir="auto"
          role="combobox" aria-expanded="true" aria-controls="oc-picker-list" aria-activedescendant={active ? `oc-pick-${index}` : undefined}
          onChange={e => setQuery(e.target.value)} />
        <button type="button" className="oc-picker-x" onClick={onClose} aria-label={labels.close}>
          <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
        </button>
      </div>
      <div className="oc-picker-tabs" role="tablist" aria-label={labels.category}>
        {tabs.map(id => <button key={id} type="button" role="tab" aria-selected={group === id} tabIndex={-1}
          onClick={() => { setGroup(id); input.current?.focus() }}>{labels[id]}</button>)}
        <span className="oc-picker-source"><i aria-hidden="true" />{labels.source}</span>
      </div>
      <div className="oc-picker-body">
        <ul ref={list} id="oc-picker-list" className="oc-picker-list" role="listbox" aria-label={labels.title}>
          {!rows && !failed && <li className="oc-picker-note">{labels.loading}</li>}
          {failed && !rows && <li className="oc-picker-note">{labels.failed}</li>}
          {rows && !results.length && <li className="oc-picker-note">{labels.none}</li>}
          {results.map((row, i) => <li key={row.symbol} id={`oc-pick-${i}`} data-index={i} role="option" aria-selected={i === index}
            className={`oc-pick${i === index ? ' is-active' : ''}${row.symbol === current ? ' is-current' : ''}`}
            onMouseMove={() => { if (i !== index) setIndex(i) }} onClick={() => choose(row)}>
            <SymbolIcon row={row} size={32} />
            <span className="oc-pick-name"><b><bdi dir="ltr">{displayTicker(row)}</bdi></b><small><bdi dir="ltr">{describe(row)}</bdi></small></span>
            <span className="oc-pick-meta"><span>Open Oracle</span><small>{labels[row.group]}{!row.isOpen && row.group !== 'crypto' ? ` · ${labels.marketClosed}` : ''}</small></span>
          </li>)}
        </ul>
        <aside className="oc-picker-detail" aria-live="polite">
          {active && <>
            <div className="oc-detail-head"><SymbolIcon row={active} size={44} /><span><b><bdi dir="ltr">{displayTicker(active)}</bdi></b><small><bdi dir="ltr">{describe(active)}</bdi></small></span></div>
            <div className="oc-detail-price"><b><bdi dir="ltr">{fmtPrice(active.price)}</bdi></b>
              {active.change != null && <span className={active.change >= 0 ? 'up' : 'down'}><bdi dir="ltr">{fmtChange(active.change)}</bdi></span>}</div>
            <p className={`oc-detail-status${active.isOpen || active.group === 'crypto' ? ' is-open' : ''}`}><i aria-hidden="true" />{status(active)}</p>
            <h3>{labels.details}</h3>
            <dl>
              <div><dt>{labels.category}</dt><dd>{labels[active.group]}</dd></div>
              {active.maxLeverage != null && <div><dt>{labels.maxLeverage}</dt><dd><bdi dir="ltr">{active.maxLeverage}×</bdi></dd></div>}
              <div><dt>{labels.source}</dt><dd><bdi dir="ltr">{active.symbol}</bdi></dd></div>
            </dl>
          </>}
        </aside>
      </div>
      <footer className="oc-picker-foot" aria-hidden="true">
        <span><kbd><svg viewBox="0 0 10 10" width="9" height="9" aria-hidden="true"><path d="M5 8V2M2.5 4.5 5 2l2.5 2.5" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" /></svg></kbd><kbd><svg viewBox="0 0 10 10" width="9" height="9" aria-hidden="true"><path d="M5 2v6M2.5 5.5 5 8l2.5-2.5" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" /></svg></kbd>{labels.navigate}</span>
        <span><kbd><svg viewBox="0 0 10 10" width="9" height="9" aria-hidden="true"><path d="M8 2v3.5H2.5M4.5 3.5l-2 2 2 2" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" /></svg></kbd>{labels.open}</span>
        <span><kbd>Tab</kbd>{labels.switch}</span>
        <span><kbd>Esc</kbd>{labels.close}</span>
      </footer>
    </div>
  </div>
}
