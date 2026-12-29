import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useSession, backendUrl } from '../../session/useOpenfundSession'
import { versioned } from '../../config/legacyAssets'
import { dirOf, type AppLocale } from '../../i18n/locales'
import { tx } from '../information/content'
import SymbolIcon from './SymbolIcon'
import SymbolPicker from './SymbolPicker'
import TabPreview, { tfLabel, type Thumb } from './TabPreview'
import { useMarketRows } from './useMarketRows'
import { useLiveQuoteTitle } from '../../titles/documentTitle'
import { OC_LABELS, PANEL_LABELS, PICKER_LABELS } from './labels'
import SidePanels from './panels/SidePanels'
import type { ChartDocument, PanelLabels } from './panels/shared'
import logos from './symbol-logos.json'
import './open-chart.css'

/* Open Chart workspace: one app bar (TradingView-style: compact, one row)
   with the symbol tabs, the symbol search and the save status, over the
   chart document. Used by the Open Chart page (/:locale/openchart, with the
   logo and account controls in `lead` / `trail`) and by the terminal's
   Open Chart view (inside the terminal header, no extra controls).

   The chart runs in a same-origin document (legacy/open-chart.js) that owns
   the tab model and per-wallet saving (workspace 'openchart'); this bar
   draws its snapshot and calls window.__openChart in that document. */

type Tab = { id: number; symbol: string; timeframe: string }
type Snapshot = { tabs: Tab[]; active: number; max: number; status: string; thumbs?: Record<number, Thumb> }
type ChartApi = { add(symbol?: string): void; close(id: number): void; move(id: number, toIndex: number): void; activate(id: number): void; setSymbol(symbol: string): void; refresh(): void }

const SCRIPTS = ['legacy/open-chart-boot.js', 'legacy/gains-adapter.js', 'legacy/chart-workspace.js', 'assets/vela-workspace.global.min.js', 'legacy/vela-bridge.js', 'legacy/timeframe-menu.js', 'legacy/open-chart.js']

/** the chart document (same-origin srcdoc; all data through a JSON island) */
export function openChartDocument({ base, locale, theme }: { base: string; locale: string; theme: string }) {
  const safe = (x: unknown) => JSON.stringify(x).replaceAll('<', '\\u003c')
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')
  return `<!doctype html><html lang="en" dir="ltr" data-locale="${esc(locale)}" data-theme="${theme === 'light' ? 'light' : 'dark'}"><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark light"><base href="${esc(base)}"><link rel="stylesheet" href="${versioned('legacy/open-chart.css')}"><link rel="stylesheet" href="${versioned('legacy/chart-shared.css')}"></head><body>`
    /* the market logos (symbol-logos.json) feed the chart legend's symbol avatar */
    + `<script type="application/json" id="oc-boot-data">${safe({ locale, logos })}</script>`
    + `<div id="oc-chart" class="oc-chart" dir="ltr"></div>`
    /* the terminal's Openfund chart mark (terminal-body.html); vela-bridge.js
       moves it into the plot's bottom-left corner */
    + `<div class="chart-brand" id="chart-brand" dir="ltr" lang="en"><span class="brand-o">O</span><span class="brand-rest">penfund</span><small>Chart by Openfund Data</small></div>`
    + SCRIPTS.map(src => `<script src="${versioned(src)}"></script>`).join('')
    + `</body></html>`
}

export default function OpenChartWorkspace({ locale, lead, trail, className = '', panels = false }: { locale: AppLocale; lead?: ReactNode; trail?: ReactNode; className?: string; panels?: boolean }) {
  const L = useMemo(() => Object.fromEntries(Object.entries(OC_LABELS).map(([k, v]) => [k, tx(locale, v)])) as Record<keyof typeof OC_LABELS, string>, [locale])
  /* the chart side (toolbars, panels, rail) is English and left to right in
     every locale, like Vela's own UI; only the app bar follows the language
     (owner request 2026-12-07) */
  const PL = useMemo(() => Object.fromEntries(Object.entries(PANEL_LABELS).map(([k, v]) => [k, tx('en', v)])) as PanelLabels, [])
  const P = useMemo(() => Object.fromEntries(Object.entries(PICKER_LABELS).map(([k, v]) => [k, tx(locale, v)])) as never, [locale])
  const session = useSession()
  /* the active tab's market and its live price lead the browser-tab title */
  useLiveQuoteTitle()
  const frame = useRef<HTMLIFrameElement>(null)
  const strip = useRef<HTMLDivElement>(null)
  const [snap, setSnap] = useState<Snapshot | null>(null)
  const [picker, setPicker] = useState<null | 'change' | 'add' | 'watch'>(null)
  /* a symbol picked for the watchlist (the panel adds it to its open list) */
  const [watchAdd, setWatchAdd] = useState<null | { symbol: string; at: number }>(null)
  const [initialQuery, setInitialQuery] = useState('')
  /* hover card of another tab (several tabs open) */
  const [hover, setHover] = useState<null | { id: number; rect: DOMRect }>(null)
  const hoverTimer = useRef(0)
  /* drag a tab to another place in the bar (pointer drag; Alt+arrows from the keyboard) */
  /* the dragged tab follows the pointer; the tabs it passes slide aside */
  const [drag, setDrag] = useState<null | { id: number; over: number; dx: number }>(null)
  const dragFrom = useRef<null | { id: number; x: number; moved: boolean; from: number; rects: DOMRect[] }>(null)
  const justDragged = useRef(false)
  const rows = useMarketRows()
  const bySymbol = useMemo(() => new Map((rows || []).map(r => [r.symbol, r])), [rows])

  /* the chart identity is fixed per document: sign-in, sign-out and a
     wallet switch remount the iframe (its key) with that wallet's charts */
  const chartUser = session.status === 'authenticated' && session.user?.id ? session.user.id : null
  const runtime = window as Window & { __ofChartIdentity?: { user: string | null }; __ofBackendUrl?: string; __ofOpenChartHost?: (s: Snapshot) => void }
  runtime.__ofChartIdentity = { user: chartUser }
  runtime.__ofBackendUrl = backendUrl()
  runtime.__ofOpenChartHost = setSnap
  /* the chart document hands Vela's symbol search over to this picker */
  ;(runtime as typeof runtime & { __ofOpenChartPicker?: (q: string) => void }).__ofOpenChartPicker = (q: string) => { setInitialQuery(q || ''); setPicker('change') }
  useEffect(() => () => {
    const r = runtime as typeof runtime & { __ofOpenChartPicker?: unknown }
    if (r.__ofOpenChartHost === setSnap) { delete r.__ofOpenChartHost; delete r.__ofOpenChartPicker }
  }, [runtime])

  /* built once per language: theme changes travel by message */
  const source = useMemo(() => openChartDocument({ base: `${location.origin}${import.meta.env.BASE_URL}`, locale, theme: document.documentElement.dataset.theme || 'dark' }), [locale])
  useEffect(() => {
    const sync = () => frame.current?.contentWindow?.postMessage({ type: 'openfund-display', locale, theme: document.documentElement.dataset.theme }, location.origin)
    const observer = new MutationObserver(sync)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => observer.disconnect()
  }, [locale])

  const chartDoc = useMemo(() => () => (frame.current?.contentWindow as ChartDocument | null | undefined) || null, [])
  const api = () => (frame.current?.contentWindow as (Window & { __openChart?: ChartApi }) | null | undefined)?.__openChart
  const tabs = snap?.tabs || []
  const active = tabs.find(t => t.id === snap?.active)
  const full = !!snap && tabs.length >= snap.max
  const status = snap?.status || 'guest'
  const statusText = status === 'guest' ? L.guestShort : L[status as keyof typeof L] || L.synced

  const focusTab = (id: number) => requestAnimationFrame(() => strip.current?.querySelector<HTMLElement>(`[data-tab="${id}"]`)?.focus())
  const onTabKey = (e: React.KeyboardEvent, index: number, tab: Tab) => {
    const rtl = getComputedStyle(e.currentTarget).direction === 'rtl'
    const step = e.key === 'ArrowRight' ? (rtl ? -1 : 1) : e.key === 'ArrowLeft' ? (rtl ? 1 : -1) : 0
    if (step && e.altKey) {
      e.preventDefault()
      const to = index + step
      if (to >= 0 && to < tabs.length) { api()?.move(tab.id, to); focusTab(tab.id) }
    } else if (step) {
      e.preventDefault()
      const next = tabs[(index + step + tabs.length) % tabs.length]
      api()?.activate(next.id); focusTab(next.id)
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && tabs.length > 1) { e.preventDefault(); api()?.close(tab.id) }
    else if (e.key === 'Enter' && tab.id === snap?.active) { e.preventDefault(); setPicker('change') }
  }
  /* typing on the bar (or "/") opens the search, as in desktop chart apps */
  useEffect(() => {
    const open = (e: KeyboardEvent) => {
      if (picker || e.ctrlKey || e.metaKey || e.altKey) return
      const target = e.target as HTMLElement | null
      if (target && (target.closest('input, textarea, select, [contenteditable=true]'))) return
      if (e.key === '/') { e.preventDefault(); setInitialQuery(''); setPicker('change') }
    }
    window.addEventListener('keydown', open)
    return () => window.removeEventListener('keydown', open)
  }, [picker])

  return <div className={`oc-workspace ${className}`} dir={dirOf(locale)}>
    {/* follows the locale like the site and terminal headers (right to left
       in Persian and Arabic); tickers and figures stay left to right */}
    <div className="oc-appbar">
      {lead}
      {/* symbol search, always visible (as in desktop chart apps): changes the
         active tab's market; "/" opens it too */}
      <button type="button" className="oc-search" aria-haspopup="dialog" title={`${(P as Record<string, string>).title} (/)`} disabled={!snap} onClick={() => setPicker('change')}>
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><circle cx="7" cy="7" r="4.6" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M10.4 10.4 14 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
        <span className="oc-search-text">{(P as Record<string, string>).search}</span>
        <kbd aria-hidden="true">/</kbd>
      </button>
      <div ref={strip} className="oc-tabs" role="tablist" aria-label={L.tabs}>
        {tabs.map((tab, index) => {
          const row = bySymbol.get(tab.symbol)
          const selected = tab.id === snap?.active
          let shift: React.CSSProperties | undefined
          const df = dragFrom.current
          if (drag && df?.moved) {
            if (drag.id === tab.id) shift = { transform: `translateX(${drag.dx}px)` }
            else {
              const lo = Math.min(df.from, drag.over), hi = Math.max(df.from, drag.over)
              if (index >= lo && index <= hi && index !== df.from) {
                const own = df.rects[df.from], here = df.rects[index]
                const gap = 2, step = own.width + gap
                shift = { transform: `translateX(${here.left < own.left ? step : -step}px)` }
              }
            }
          }
          return <div key={tab.id} data-index={index} style={shift} className={`oc-tab${selected ? ' is-active' : ''}${drag?.id === tab.id ? ' is-dragging' : ''}${drag ? ' is-sorting' : ''}`}
            onPointerDown={e => {
              if (e.button !== 0 || tabs.length < 2 || (e.target as HTMLElement).closest('.oc-tab-close')) return
              const rects = [...(strip.current?.querySelectorAll<HTMLElement>(':scope > .oc-tab') || [])].map(el => el.getBoundingClientRect())
              dragFrom.current = { id: tab.id, x: e.clientX, moved: false, from: index, rects }
            }}
            onPointerMove={e => {
              const from = dragFrom.current
              if (!from || (e.buttons & 1) === 0) return
              const dx = e.clientX - from.x
              if (!from.moved && Math.abs(dx) < 5) return
              if (!from.moved) { from.moved = true; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); window.clearTimeout(hoverTimer.current); setHover(null) }
              /* the slot whose centre is nearest to the dragged tab's centre */
              const r = from.rects[from.from]
              const centre = r.left + r.width / 2 + dx
              let over = from.from, best = Infinity
              from.rects.forEach((q, i) => { const d = Math.abs(q.left + q.width / 2 - centre); if (d < best) { best = d; over = i } })
              setDrag({ id: from.id, over, dx })
            }}
            onPointerUp={() => {
              const from = dragFrom.current
              dragFrom.current = null
              if (from?.moved) { justDragged.current = true; window.setTimeout(() => { justDragged.current = false }, 0) }
              if (from?.moved && drag && drag.over !== from.from) api()?.move(from.id, drag.over)
              setDrag(null)
            }}
            onPointerCancel={() => { dragFrom.current = null; setDrag(null) }}
            onClickCapture={e => { if (justDragged.current) { e.stopPropagation(); e.preventDefault() } }}
            onMouseEnter={e => {
              window.clearTimeout(hoverTimer.current)
              if (selected || tabs.length < 2) return
              const rect = e.currentTarget.getBoundingClientRect()
              hoverTimer.current = window.setTimeout(() => setHover({ id: tab.id, rect }), 250)
            }}
            onMouseLeave={() => { window.clearTimeout(hoverTimer.current); setHover(null) }}>
            <button type="button" role="tab" className="oc-tab-main" data-tab={tab.id} aria-selected={selected} tabIndex={selected ? 0 : -1} dir="ltr"
              title={selected ? L.change : undefined}
              onClick={() => selected ? setPicker('change') : api()?.activate(tab.id)}
              onAuxClick={e => { if (e.button === 1 && tabs.length > 1) { e.preventDefault(); api()?.close(tab.id) } }}
              onKeyDown={e => onTabKey(e, index, tab)}>
              {row ? <SymbolIcon row={row} size={16} /> : <span className="oc-tab-dot" aria-hidden="true" />}
              <b>{tab.symbol.replace('/', '')}</b><small>{tfLabel(tab.timeframe)}</small>
              {selected && <svg className="oc-tab-caret" viewBox="0 0 12 12" width="9" height="9" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>}
            </button>
            {tabs.length > 1 && <button type="button" className="oc-tab-close" aria-label={`${L.close}: ${tab.symbol}`} title={L.close}
              onClick={() => api()?.close(tab.id)}>
              <svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
            </button>}
          </div>
        })}
      </div>
      <button type="button" className="oc-add" aria-label={L.add} title={full ? L.limit : L.add} disabled={!snap || full} onClick={() => setPicker('add')}>
        <svg viewBox="0 0 14 14" width="13" height="13" aria-hidden="true"><path d="M7 2v10M2 7h10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
      </button>
      <span className="oc-status" data-status={status} role="status" title={status === 'guest' ? L.guest : statusText}>
        <svg viewBox="0 0 20 14" width="17" height="12" aria-hidden="true"><path d="M5.5 12.5h9a3.5 3.5 0 0 0 .4-7A5 5 0 0 0 5.2 6.1 3.2 3.2 0 0 0 5.5 12.5z" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
          {status === 'synced' && <path d="M7.6 9.2l1.8 1.7 3.3-3.6" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />}
          {status === 'guest' && <path d="M7.5 7.5l5 4M12.5 7.5l-5 4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />}</svg>
        <span className="oc-status-text">{statusText}</span>
      </span>
      {trail}
    </div>
    {hover && (() => {
      const tab = tabs.find(t => t.id === hover.id)
      if (!tab || tab.id === snap?.active) return null
      const doc = frame.current?.contentWindow as (Window & { OpenfundGains?: { fetchCandles?: never } }) | null | undefined
      return <TabPreview tab={tab} row={bySymbol.get(tab.symbol)} thumb={snap?.thumbs?.[tab.id]} anchor={hover.rect} locale={locale}
        seenLabel={L.seen} fetchCandles={doc?.OpenfundGains?.fetchCandles} />
    })()}
    <div className="oc-body" dir="ltr" lang="en">
      <iframe key={`${locale}:${chartUser || 'guest'}`} ref={frame} className="oc-frame" title={L.frame} srcDoc={source}
        onLoad={() => frame.current?.contentWindow?.postMessage({ type: 'openfund-display', locale, theme: document.documentElement.dataset.theme || 'dark' }, location.origin)} />
      {/* the panel rail (Open Chart page): watchlist, economic calendar, Pine Editor;
         remounted with the chart document so a wallet switch reads that wallet's lists */}
      {panels && snap && <SidePanels key={`panels:${chartUser || 'guest'}`} L={PL} locale="en" chart={chartDoc} activeSymbol={active?.symbol}
        saveable={!!chartUser && status !== 'guest'} onWatchAdd={() => setPicker('watch')} pendingAdd={watchAdd} />}
    </div>
    {picker && <SymbolPicker labels={P} dir={dirOf(locale)} current={picker === 'change' ? active?.symbol : undefined} initialQuery={initialQuery}
      onClose={() => { setPicker(null); setInitialQuery(''); if (active) focusTab(active.id) }}
      onSelect={symbol => {
        if (picker === 'add') api()?.add(symbol)
        else if (picker === 'watch') setWatchAdd({ symbol, at: Date.now() })
        else api()?.setSymbol(symbol)
        setPicker(null); setInitialQuery('')
      }} />}
  </div>
}
