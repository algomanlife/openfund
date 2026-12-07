import { useMemo, useState } from 'react'
import { fmtTime, useCalendar, type PanelLabels } from './shared'

/* Economic calendar: the Openfund news calendar (Forex Factory retrieval,
   /api/calendar/events) with titles in the page language. A strip of days
   around today, and each day's events with impact, Actual, Forecast and
   Prior as published. */

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`

export default function CalendarPanel({ L, locale }: { L: PanelLabels; locale: string }) {
  const { events, failed } = useCalendar(locale)
  const days = useMemo(() => {
    const start = new Date(); start.setHours(0, 0, 0, 0)
    return Array.from({ length: 10 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i - 3); return d })
  }, [])
  const [day, setDay] = useState(() => dayKey(new Date()))
  const [highOnly, setHighOnly] = useState(false)
  const counts = useMemo(() => {
    const m = new Map<string, number>()
    for (const e of events || []) { const k = dayKey(new Date(e.startsAt)); m.set(k, (m.get(k) || 0) + 1) }
    return m
  }, [events])
  const list = (events || []).filter(e => dayKey(new Date(e.startsAt)) === day && (!highOnly || e.impact === 'high'))
  const today = dayKey(new Date())
  const impactLabel = (impact: string) => impact === 'high' ? L.impactHigh : impact === 'medium' ? L.impactMedium : impact === 'holiday' ? L.impactHoliday : L.impactLow

  return <div className="oc-cal">
    <div className="oc-chips" role="tablist" aria-label={L.calendar}>
      <button type="button" role="tab" aria-selected="true" className="oc-chip is-on">{L.economic}</button>
    </div>
    <div className="oc-days" role="radiogroup" aria-label={L.calendar}>
      {days.map(d => {
        const k = dayKey(d)
        return <button key={k} type="button" role="radio" aria-checked={k === day} className={`oc-day${k === day ? ' is-on' : ''}${k === today ? ' is-today' : ''}`} onClick={() => setDay(k)}>
          <small>{k === today ? L.today : d.toLocaleDateString(locale, { weekday: 'short' })}</small>
          <b>{d.toLocaleDateString(locale, { day: 'numeric' })}</b>
          <i aria-hidden="true">{counts.get(k) ? '•' : ''}</i>
        </button>
      })}
    </div>
    <label className="oc-toggle"><input type="checkbox" checked={highOnly} onChange={e => setHighOnly(e.target.checked)} /><span>{L.highImpact}</span></label>
    {!events ? <p className="oc-panel-empty">{failed ? L.unavailable : L.loading}</p>
      : !list.length ? <p className="oc-panel-empty">{L.noDayEvents}</p>
      : <ul className="oc-cal-list">
        {list.map(e => <li key={e.id} className={Date.parse(e.startsAt) < Date.now() ? 'is-past' : ''}>
          <div className="oc-cal-top">
            <time dir="ltr" dateTime={e.startsAt}>{fmtTime(e.startsAt, locale)}</time>
            <span className="oc-cur" dir="ltr">{e.currency}</span>
            <span className={`oc-impact is-${e.impact}`} title={impactLabel(e.impact)} aria-label={impactLabel(e.impact)} />
          </div>
          <b className="oc-cal-title" title={e.originalTitle}>{e.title}</b>
          <dl className="oc-cal-values">
            <div><dt>{L.actual}</dt><dd dir="ltr" className={e.actual ? 'is-set' : ''}>{e.actual || '—'}</dd></div>
            <div><dt>{L.forecast}</dt><dd dir="ltr">{e.forecast || '—'}</dd></div>
            <div><dt>{L.prior}</dt><dd dir="ltr">{e.previous || '—'}</dd></div>
          </dl>
        </li>)}
      </ul>}
    <p className="oc-panel-source">{L.calendarSource}</p>
  </div>
}
