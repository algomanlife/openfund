import { useEffect, useRef, useState, type ReactNode } from 'react'
import WatchlistPanel from './WatchlistPanel'
import CalendarPanel from './CalendarPanel'
import PinePanel from './PinePanel'
import type { ChartFrame, PanelLabels } from './shared'

/* The right-hand icon rail of Open Chart (always on the right, in every
   locale) and the panel it opens beside the chart: Watchlist, Economic
   calendar, Pine Editor. The open panel and each panel's width (drag its
   left edge, or arrow keys on the edge) are remembered for the next visit. */

export type PanelId = 'watchlist' | 'calendar' | 'pine'
const KEY = 'oc-side-panel'
const WIDTH_KEY = 'oc-side-panel-width'
const DEFAULT_WIDTH: Record<PanelId, number> = { watchlist: 330, calendar: 330, pine: 460 }
const MIN_WIDTH = 260
const maxWidth = () => Math.max(MIN_WIDTH, Math.min(960, window.innerWidth - 420))
const clampWidth = (w: number) => Math.round(Math.min(maxWidth(), Math.max(MIN_WIDTH, w)))
const ICONS: Record<PanelId, ReactNode> = {
  watchlist: <svg viewBox="0 0 20 20" width="19" height="19" aria-hidden="true"><path d="M4 5.5h12M4 10h12M4 14.5h7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /><path d="m14.6 12.6.7 1.5 1.6.2-1.2 1.1.3 1.6-1.4-.8-1.4.8.3-1.6-1.2-1.1 1.6-.2z" fill="currentColor" /></svg>,
  calendar: <svg viewBox="0 0 20 20" width="19" height="19" aria-hidden="true"><rect x="3.5" y="4.5" width="13" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="1.4" /><path d="M3.5 8.5h13M7 2.8v3.4M13 2.8v3.4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /><circle cx="7.5" cy="12" r="1" fill="currentColor" /><circle cx="10" cy="12" r="1" fill="currentColor" /><circle cx="12.5" cy="12" r="1" fill="currentColor" /></svg>,
  pine: <svg viewBox="0 0 20 20" width="19" height="19" aria-hidden="true"><path d="M7 6 3 10l4 4M13 6l4 4-4 4M11.2 4.5l-2.4 11" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>,
}

export default function SidePanels({ L, locale, chart, activeSymbol, saveable, onWatchAdd, pendingAdd }: {
  L: PanelLabels; locale: string; chart: ChartFrame; activeSymbol?: string; saveable: boolean
  onWatchAdd: () => void; pendingAdd: { symbol: string; at: number } | null
}) {
  const [open, setOpen] = useState<PanelId | null>(() => {
    try { const v = localStorage.getItem(KEY); return v === 'watchlist' || v === 'calendar' || v === 'pine' ? v : null } catch { return null }
  })
  useEffect(() => { try { if (open) localStorage.setItem(KEY, open); else localStorage.removeItem(KEY) } catch { /* private mode */ } }, [open])
  const title: Record<PanelId, string> = { watchlist: L.watchlist, calendar: L.calendar, pine: L.pine }
  const [widths, setWidths] = useState<Partial<Record<PanelId, number>>>(() => {
    try { const v = JSON.parse(localStorage.getItem(WIDTH_KEY) || '{}'); return v && typeof v === 'object' ? v : {} } catch { return {} }
  })
  useEffect(() => { try { localStorage.setItem(WIDTH_KEY, JSON.stringify(widths)) } catch { /* private mode */ } }, [widths])
  const width = open ? clampWidth(widths[open] ?? DEFAULT_WIDTH[open]) : 0
  const setWidth = (w: number) => { if (open) setWidths(prev => ({ ...prev, [open]: clampWidth(w) })) }
  const resizing = useRef<null | { x: number; w: number }>(null)

  return <>
    {open && <aside className={`oc-panel is-${open}`} aria-label={title[open]} style={{ inlineSize: width }}>
      {/* resize: drag the panel's left edge (the pointer is captured, so it keeps
         working over the chart frame); arrow keys when the edge has focus */}
      <div className="oc-panel-resize" role="separator" aria-orientation="vertical" aria-label={L.resize} tabIndex={0}
        aria-valuemin={MIN_WIDTH} aria-valuemax={maxWidth()} aria-valuenow={width}
        onPointerDown={e => { if (e.button !== 0) return; e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); resizing.current = { x: e.clientX, w: width }; document.body.classList.add('oc-resizing') }}
        onPointerMove={e => { const r = resizing.current; if (r) setWidth(r.w - (e.clientX - r.x)) }}
        onPointerUp={() => { resizing.current = null; document.body.classList.remove('oc-resizing') }}
        onPointerCancel={() => { resizing.current = null; document.body.classList.remove('oc-resizing') }}
        onDoubleClick={() => open && setWidth(DEFAULT_WIDTH[open])}
        onKeyDown={e => {
          const step = e.shiftKey ? 64 : 16
          if (e.key === 'ArrowLeft') { e.preventDefault(); setWidth(width + step) }
          else if (e.key === 'ArrowRight') { e.preventDefault(); setWidth(width - step) }
        }} />
      <header className="oc-panel-head">
        <h2>{title[open]}</h2>
        <button type="button" className="oc-icon-btn" aria-label={L.closePanel} title={L.closePanel} onClick={() => setOpen(null)}>
          <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
        </button>
      </header>
      <div className="oc-panel-body">
        {open === 'watchlist' && <WatchlistPanel L={L} locale={locale} chart={chart} activeSymbol={activeSymbol} saveable={saveable} onAdd={onWatchAdd} pendingAdd={pendingAdd} />}
        {open === 'calendar' && <CalendarPanel L={L} locale={locale} />}
        {open === 'pine' && <PinePanel L={L} chart={chart} saveable={saveable} />}
      </div>
    </aside>}
    <nav className="oc-rail" aria-label={L.rail}>
      {(['watchlist', 'calendar', 'pine'] as const).map(id => <button key={id} type="button" className={`oc-rail-btn${open === id ? ' is-on' : ''}`}
        aria-pressed={open === id} aria-label={title[id]} title={title[id]} onClick={() => setOpen(open === id ? null : id)}>{ICONS[id]}</button>)}
    </nav>
  </>
}
