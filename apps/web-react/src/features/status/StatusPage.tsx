import { useEffect, useState } from 'react'
import InformationShell, { Hero, useInformationLocale } from '../information/InformationShell'
import { tx } from '../information/content'
import { intlLocale, pickFormat } from '../../i18n/locales'
import { apiFetch } from '../../session/useOpenfundSession'
import { c, components } from './content'
import './status.css'

/* /:locale/status: the public service status (ADR 0085). Every figure comes
   from GET /api/status, which reads the per-minute checks the server stores.
   A component without measurements says so; nothing is assumed to be up. */
type State = 'up' | 'degraded' | 'down' | 'unknown'
type Window = { uptimePct: number | null; coveragePct: number | null; downMinutes: number; degradedMinutes: number }
type Day = { date: string; up: number; degraded: number; down: number }
interface Component {
  id: string; dependsOn?: string[]; monitored: boolean; state: State; reason: string | null; latencyMs: number | null; checkedAt: string | null
  uptime: { h24: Window; d7: Window; d30: Window; d90: Window }; days: Day[]
}
interface Incident { id: string; component: string; state: 'degraded' | 'down'; reason: string | null; startedAt: string; endedAt: string | null; ongoing: boolean; durationMinutes: number }
interface StatusData { generatedAt: string; overall: State; groups: { id: string; components: Component[] }[]; incidents: Incident[] }
type L = { en: string; fa: string }

const REFRESH_MS = 60_000
const STATES: State[] = ['up', 'degraded', 'down', 'unknown']
const valid = (d: unknown): d is StatusData => !!d && typeof d === 'object' && Array.isArray((d as StatusData).groups) && Array.isArray((d as StatusData).incidents)

export default function StatusPage() {
  const locale = useInformationLocale()
  const t = (v: L) => tx(locale, v)
  const f = (v: L, values: Record<string, string | number>) => pickFormat(locale, v.fa, v.en, values)
  const nf = (n: number, digits = 0) => new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(n)
  const time = (iso: string) => new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso))
  const day = (date: string) => new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(date + 'T00:00:00Z'))
  const [data, setData] = useState<StatusData | null | 'error'>(null)

  useEffect(() => {
    let alive = true
    const load = () => apiFetch('/api/status').then(r => { if (alive) setData(r.ok && valid(r.data) ? r.data : prev => (prev && prev !== 'error' ? prev : 'error')) })
      .catch(() => { if (alive) setData(prev => (prev && prev !== 'error' ? prev : 'error')) })
    void load()
    const timer = setInterval(() => { if (document.visibilityState === 'visible') void load() }, REFRESH_MS)
    return () => { alive = false; clearInterval(timer) }
  }, [])

  const status = data && data !== 'error' ? data : null
  const name = (id: string) => (components[id] ? t(components[id].name) : id)
  const stateLabel = (s: State, monitored = true) => (!monitored ? t(c.notMonitored) : t(c[s]))
  const pct = (w: Window) => (w.uptimePct === null ? '—' : `${nf(w.uptimePct, w.uptimePct === 100 ? 0 : 2)}%`)
  const reason = (code: string | null) => {
    if (!code) return null
    if (code.startsWith('via_')) return f(c.reasons.via, { name: name(code.slice(4).replaceAll('_', '-')) })
    if (code.startsWith('http_')) return `${t(c.reasons.http)} (${code.slice(5)})`
    const known = (c.reasons as Record<string, L>)[code]
    return known ? t(known) : t(c.reasons.other)
  }
  const dayState = (d: Day) => (d.down > 0 ? 'down' : d.degraded > 0 ? 'degraded' : d.up > 0 ? 'up' : 'unknown')
  const overall = status ? ({ up: c.overallUp, degraded: c.overallDegraded, down: c.overallDown, unknown: c.overallUnknown } as const)[status.overall] : null

  return <InformationShell page="status" description={t(c.description)} title={`${t(c.title)} | Openfund`}>
    <Hero locale={locale} page="status" title={t(c.title)} accent={t(c.accent)} intro={t(c.intro)}>
      {status && overall && <p className="of-status-overall" data-state={status.overall} role="status">
        <span className="of-status-dot" aria-hidden="true" /><b>{t(overall)}</b>
        <span className="of-status-updated">{f(c.updated, { t: time(status.generatedAt) })}</span>
      </p>}
    </Hero>

    <div className="container of-status">
      {data === null && <p className="of-status-note" role="status">{t(c.loading)}</p>}
      {data === 'error' && <p className="of-status-note" role="alert">{t(c.error)}</p>}
      {status && <ul className="of-status-legend" aria-label={t(c.method)}>
        {STATES.map(s => <li key={s} data-state={s}><span aria-hidden="true" />{t(c[s])}</li>)}
      </ul>}

      {status?.groups.map(group => <section key={group.id} className="of-status-group" aria-labelledby={`of-status-${group.id}`}>
        <h2 id={`of-status-${group.id}`}>{group.id in c.groups ? t(c.groups[group.id as keyof typeof c.groups]) : group.id}</h2>
        <ul className="of-status-list">{group.components.map(item => {
          const label = stateLabel(item.state, item.monitored)
          const why = item.state !== 'up' ? reason(item.reason) : null
          return <li key={item.id} className="uk-card uk-card-default of-status-item" data-component={item.id} data-state={item.monitored ? item.state : 'unmonitored'}>
            <div className="of-status-head">
              <div className="of-status-name">
                <h3>{name(item.id)}</h3>
                <p>{components[item.id] ? t(components[item.id].body) : null}
                  {item.dependsOn && <span className="of-status-deps">{f(c.dependsOn, { list: item.dependsOn.map(name).join(locale === 'fa' || locale === 'ar' ? '، ' : ', ') })}</span>}</p>
              </div>
              <div className="of-status-state">
                <span className="uk-label of-status-pill" data-state={item.monitored ? item.state : 'unmonitored'}><span className="of-status-dot" aria-hidden="true" />{label}</span>
                {why && <small>{why}</small>}
                {item.state === 'up' && item.latencyMs !== null && <small dir="auto">{f(c.latency, { ms: nf(item.latencyMs) })}</small>}
              </div>
            </div>
            {item.monitored && <><div className="of-status-bars" role="img" aria-label={`${name(item.id)} · ${t(c.d90)} · ${t(c.uptime)} ${pct(item.uptime.d90)}`}>
              {item.days.map(d => <span key={d.date} data-state={dayState(d)}
                title={dayState(d) === 'unknown' ? f(c.dayNoData, { date: day(d.date) }) : f(c.dayTitle, { date: day(d.date), up: nf(d.up), degraded: nf(d.degraded), down: nf(d.down) })} />)}
            </div>
            <div className="of-status-scale" aria-hidden="true"><span>{t(c.daysAgo)}</span><span>{t(c.today)}</span></div>
            <dl className="of-status-figures">{(['h24', 'd7', 'd30', 'd90'] as const).map(k => <div key={k}>
              <dt>{t(c.uptime)} · {t(c[k])}</dt>
              <dd><b dir="ltr">{pct(item.uptime[k])}</b>
                <small>{f(c.measured, { p: item.uptime[k].coveragePct === null ? '—' : `${nf(item.uptime[k].coveragePct!, 1)}%` })}</small></dd>
            </div>)}</dl></>}
          </li>
        })}</ul>
      </section>)}

      {status && <section className="of-status-group" aria-labelledby="of-status-incidents">
        <h2 id="of-status-incidents">{t(c.incidents)}</h2>
        {!status.incidents.length && <p className="of-status-note">{t(c.noIncidents)}</p>}
        {status.incidents.length > 0 && <ol className="of-status-incidents">{status.incidents.map(i => <li key={i.id} data-state={i.state}>
          <span className="uk-label of-status-pill" data-state={i.state}><span className="of-status-dot" aria-hidden="true" />{t(c[i.state])}</span>
          <b>{name(i.component)}</b>
          {reason(i.reason) && <span>{reason(i.reason)}</span>}
          <span>{f(c.started, { t: time(i.startedAt) })}</span>
          <span>{f(c.duration, { n: nf(i.durationMinutes) })}</span>
          <span className="of-status-outcome">{i.ongoing ? t(c.ongoing) : t(c.resolved)}</span>
        </li>)}</ol>}
      </section>}

      <section className="of-status-group of-status-method" aria-labelledby="of-status-method">
        <h2 id="of-status-method">{t(c.method)}</h2>
        <p>{t(c.method1)}</p>
        <p>{t(c.method2)}</p>
        <p>{t(c.method3)}</p>
      </section>
    </div>
  </InformationShell>
}
