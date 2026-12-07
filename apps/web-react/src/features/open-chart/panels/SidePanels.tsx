import { useEffect, useState, type ReactNode } from 'react'
import WatchlistPanel from './WatchlistPanel'
import CalendarPanel from './CalendarPanel'
import PinePanel from './PinePanel'
import type { ChartFrame, PanelLabels } from './shared'

/* The right-hand icon rail of Open Chart (end side; left in RTL pages) and
   the panel it opens beside the chart: Watchlist, Economic calendar, Pine
   Editor. The open panel is remembered for the next visit. */

export type PanelId = 'watchlist' | 'calendar' | 'pine'
const KEY = 'oc-side-panel'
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

  return <>
    {open && <aside className={`oc-panel is-${open}`} aria-label={title[open]}>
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
