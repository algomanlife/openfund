import { useEffect, useState } from 'react'
import { loadMarketRows, cachedMarketRows } from '../useMarketRows'
import type { MarketRow } from '../symbols'
import type { PANEL_LABELS } from '../labels'

/* What the side panels share: their labels, the chart document's handles
   (same-origin iframe: the per-wallet document store of
   legacy/chart-workspace.js and the chart API of legacy/open-chart.js),
   live market rows and the economic calendar. */

export type PanelLabels = Record<keyof typeof PANEL_LABELS, string>

type Workspace = { identity: string | null; status: string; ready: Promise<unknown>; getDoc(name: string): unknown; saveDoc(name: string, data: object): boolean }
type ScriptResult = { ok: boolean; error: string | null; title: string | null }
export type ChartDocument = Window & {
  OpenfundChartWorkspace?: Workspace
  __openChart?: { setSymbol(symbol: string): void; runScript(id: string, source: string, title?: string): Promise<ScriptResult>; removeScript(id: string): boolean }
  OpenfundGains?: { stats24h?(symbol: string): Promise<{ high: number; low: number } | null> }
}
export type ChartFrame = () => ChartDocument | null

/** a saved document of this wallet (null for a guest or before the chart document is ready) */
export function readDoc<T>(doc: ChartDocument | null, name: string): T | null {
  const w = doc?.OpenfundChartWorkspace
  if (!w?.identity) return null
  return (w.getDoc(name) as T) ?? null
}
/** save to this wallet's workspace; false for a guest or a rejected document */
export function writeDoc(doc: ChartDocument | null, name: string, data: object): boolean {
  const w = doc?.OpenfundChartWorkspace
  return !!w?.identity && w.saveDoc(name, data)
}

/** market rows refreshed while a panel is open (prices and 24h change) */
export function useLiveRows(everyMs = 15_000): MarketRow[] | null {
  const [rows, setRows] = useState<MarketRow[] | null>(cachedMarketRows)
  useEffect(() => {
    let live = true
    const load = () => loadMarketRows(everyMs - 1_000).then(r => { if (live) setRows(r) }, () => { /* keep the last rows */ })
    load()
    const timer = window.setInterval(load, everyMs)
    return () => { live = false; window.clearInterval(timer) }
  }, [everyMs])
  return rows
}

/* ---------- economic calendar (GET /api/calendar/events, Forex Factory) ---------- */
export type CalendarEvent = {
  id: string; startsAt: string; currency: string; title: string; originalTitle: string
  impact: 'high' | 'medium' | 'low' | 'holiday' | string; actual: string | null; forecast: string | null; previous: string | null
}
const CAL_LOCALES = new Set(['en', 'fa', 'ar', 'ru', 'zh-CN', 'es', 'fr', 'de'])
const calCache = new Map<string, { at: number; events: CalendarEvent[] }>()
const calPending = new Map<string, Promise<CalendarEvent[]>>()

/** the events of the two weeks around now, titles in the page language */
export function loadCalendar(locale: string): Promise<CalendarEvent[]> {
  const lang = CAL_LOCALES.has(locale) ? locale : 'en'
  const hit = calCache.get(lang)
  if (hit && Date.now() - hit.at < 5 * 60_000) return Promise.resolve(hit.events)
  let pending = calPending.get(lang)
  if (!pending) {
    pending = fetch(`/api/calendar/events?locale=${encodeURIComponent(lang)}`, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(12_000) })
      .then(async response => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        const body = await response.json()
        const events = Array.isArray(body?.events) ? body.events as CalendarEvent[] : []
        calCache.set(lang, { at: Date.now(), events })
        return events
      })
      .finally(() => calPending.delete(lang))
    calPending.set(lang, pending)
  }
  return pending
}

export function useCalendar(locale: string): { events: CalendarEvent[] | null; failed: boolean } {
  const [state, setState] = useState<{ events: CalendarEvent[] | null; failed: boolean }>({ events: calCache.get(locale)?.events ?? null, failed: false })
  useEffect(() => {
    let live = true
    loadCalendar(locale).then(events => { if (live) setState({ events, failed: false }) }, () => { if (live) setState(s => ({ events: s.events, failed: !s.events })) })
    return () => { live = false }
  }, [locale])
  return state
}

/** the calendar currencies that move a market: both legs of a currency pair, otherwise its quote currency */
export function marketCurrencies(row: Pick<MarketRow, 'base' | 'quote' | 'group'>): string[] {
  const legs = row.group === 'forex' ? [row.base, row.quote] : [row.quote]
  return [...new Set(legs.map(c => c.toUpperCase()).filter(c => /^[A-Z]{3}$/.test(c)))]
}

export const fmtTime = (iso: string, locale: string) =>
  new Date(iso).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
export const fmtCompact = (v: number | null | undefined) =>
  v == null || !Number.isFinite(v) ? '—' : v.toLocaleString('en-US', { notation: 'compact', maximumFractionDigits: 2 })
