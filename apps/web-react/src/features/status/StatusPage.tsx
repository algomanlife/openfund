import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import InformationShell, { Hero, useInformationLocale } from '../information/InformationShell'
import { tx } from '../information/content'
import { intlLocale, pickFormat } from '../../i18n/locales'
import { apiFetch } from '../../session/useOpenfundSession'
import OffCanvas from '../navigation/OffCanvas'
import { c, components } from './content'
import './status.css'

/* /:locale/status: the public service status (ADR 0085). Every figure comes
   from GET /api/status (per-minute checks the server stores) and, for the
   Open Oracle panel, from the public /api/oracle/status and /api/oracle/prices.
   A component without measurements says so; nothing is assumed to be up. */
type State = 'up' | 'degraded' | 'down' | 'unknown'
type RangeKey = 'h24' | 'd7' | 'd30' | 'd90'
type Window = { uptimePct: number | null; coveragePct: number | null; downMinutes: number; degradedMinutes: number }
type Day = { date: string; up: number; degraded: number; down: number }
type Hour = { hour: string; up: number; degraded: number; down: number }
interface Component {
  id: string; dependsOn?: string[]; checkedFrom: 'openfund' | 'backstage' | 'ohio'; monitored: boolean; state: State; reason: string | null
  latencyMs: number | null; checkedAt: string | null
  uptime: Record<RangeKey, Window>; days: Day[]; hours?: Hour[]
  recent?: { from: string; states: string; latencyMs: (number | null)[] }
}
type Row = Component & { group: string }
interface Incident { id: string; component: string; state: 'degraded' | 'down'; reason: string | null; startedAt: string; endedAt: string | null; ongoing: boolean; durationMinutes: number }
interface StatusData { generatedAt: string; overall: State; groups: { id: string; components: Component[] }[]; incidents: Incident[] }
interface OracleSource { enabled?: boolean; inventory?: number; catalog?: number; prices?: number; polls?: number; failures?: number; lastPollAt?: number | null }
interface OracleStatus { running?: boolean; lastEvaluation?: number; algorithmVersion?: string; markets?: number; joinedMarkets?: number; modes?: Record<string, number>; sources?: Record<string, OracleSource> }
interface OraclePrice { market: string; price: string; mode: string; confidence: number; stale: boolean; at: number; eligible: number; configured: number }
type L = { en: string; fa: string }
type Mode = keyof typeof c.oracle.mode

const REFRESH_MS = 60_000
const RANGES: RangeKey[] = ['h24', 'd7', 'd30', 'd90']
const RANGE_DAYS: Record<RangeKey, number> = { h24: 1, d7: 7, d30: 30, d90: 90 }
const STATES: State[] = ['up', 'degraded', 'down', 'unknown']
const MODES: Mode[] = ['MULTI_SOURCE', 'TRIPLE_SOURCE', 'DUAL_SOURCE', 'SINGLE_SOURCE', 'DIVERGENT', 'STALE', 'UNAVAILABLE']
const MODE_STATE: Record<string, State> = { MULTI_SOURCE: 'up', TRIPLE_SOURCE: 'up', DUAL_SOURCE: 'up', SINGLE_SOURCE: 'up', DIVERGENT: 'down', STALE: 'degraded', UNAVAILABLE: 'unknown' }
const KEY_MARKETS = ['BTC/USD', 'ETH/USD', 'SOL/USD', 'XAU/USD', 'XAG/USD', 'EUR/USD', 'GBP/USD', 'USD/JPY']
const MINUTE_STATE: Record<string, State> = { u: 'up', d: 'degraded', x: 'down', '-': 'unknown' }
const valid = (d: unknown): d is StatusData => !!d && typeof d === 'object' && Array.isArray((d as StatusData).groups) && Array.isArray((d as StatusData).incidents)
const cellState = (v: { up: number; degraded: number; down: number }): State => (v.down > 0 ? 'down' : v.degraded > 0 ? 'degraded' : v.up > 0 ? 'up' : 'unknown')
const hashId = () => (typeof location !== 'undefined' && location.hash.startsWith('#service-') ? decodeURIComponent(location.hash.slice(9)) : null)
const keep = <T,>(prev: T | null | 'error'): T | 'error' => (prev && prev !== 'error' ? prev : 'error')

export default function StatusPage() {
  const locale = useInformationLocale()
  const dir = locale === 'fa' || locale === 'ar' ? 'rtl' : 'ltr'
  const t = (v: L) => tx(locale, v)
  const f = (v: L, values: Record<string, string | number>) => pickFormat(locale, v.fa, v.en, values)
  const nf = (n: number, digits = 0) => new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(n)
  const time = (at: string | number) => new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(at))
  const clock = (at: string | number) => `${new Intl.DateTimeFormat(intlLocale(locale), { hour: '2-digit', minute: '2-digit', timeZone: 'UTC', hourCycle: 'h23' }).format(new Date(at))} UTC`
  const day = (date: string) => new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(date + 'T00:00:00Z'))
  const rel = useMemo(() => new Intl.RelativeTimeFormat(intlLocale(locale), { numeric: 'auto' }), [locale])

  const [data, setData] = useState<StatusData | null | 'error'>(null)
  const [oracle, setOracle] = useState<{ status: OracleStatus; prices: OraclePrice[] } | null | 'error'>(null)
  const [range, setRange] = useState<RangeKey>('d90')
  const [group, setGroup] = useState('all')
  const [query, setQuery] = useState('')
  const [problems, setProblems] = useState(false)
  const statusRequest = useRef(0)
  const [oracleFailed, setOracleFailed] = useState(false)
  const [oracleAt, setOracleAt] = useState(0)
  const [refreshFailed, setRefreshFailed] = useState(false)
  const [auto, setAuto] = useState(true)
  const [now, setNow] = useState(() => Date.now())
  const [open, setOpen] = useState<string | null>(hashId)
  const [openIncident, setOpenIncident] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const ago = (at: string | number) => {
    const s = Math.min(0, Math.round((new Date(at).getTime() - now) / 1000))
    return s > -60 ? rel.format(s, 'second') : s > -3600 ? rel.format(Math.round(s / 60), 'minute') : rel.format(Math.round(s / 3600), 'hour')
  }

  const load = useCallback(() => {
    const request = ++statusRequest.current
    void apiFetch('/api/status', { signal: AbortSignal.timeout(20000) }).then(r => {
      if (request !== statusRequest.current) return
      if (!r.ok || !valid(r.data)) throw new Error('status_unavailable')
      setData(r.data)
      setRefreshFailed(false)
    }).catch(() => {
      if (request !== statusRequest.current) return
      setRefreshFailed(true)
      setData(prev => keep(prev))
    })
    const signal = AbortSignal.timeout(20000)
    void Promise.all([apiFetch('/api/oracle/status', { signal }), apiFetch('/api/oracle/prices', { signal })]).then(([s, p]) => {
      if (request !== statusRequest.current) return
      const prices = (p.data as { data?: OraclePrice[] } | null)?.data
      if (!s.ok || !p.ok || !s.data || !Array.isArray(prices)) throw new Error('oracle_unavailable')
      setOracle({ status: s.data as OracleStatus, prices: prices.filter(x => KEY_MARKETS.includes(x.market)) })
      setOracleAt(Date.now())
      setOracleFailed(false)
    }).catch(() => {
      if (request !== statusRequest.current) return
      setOracleFailed(true)
      setOracle(prev => keep(prev))
    })
  }, [])
  useEffect(() => { load() }, [load])
  useEffect(() => {
    if (!auto) return
    const timer = setInterval(() => { if (document.visibilityState === 'visible') load() }, REFRESH_MS)
    return () => clearInterval(timer)
  }, [auto, load])
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 5000); return () => clearInterval(timer) }, [])
  useEffect(() => {
    const sync = () => setOpen(hashId())
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])

  const status = data && data !== 'error' ? data : null
  const all: Row[] = useMemo(() => status?.groups.flatMap(g => g.components.map(x => ({ ...x, group: g.id }))) ?? [], [status])
  const name = (id: string) => (components[id] ? t(components[id].name) : id)
  const stateLabel = (s: State, monitored = true) => (!monitored ? t(c.notMonitored) : t(c[s]))
  const pct = (v: number | null) => (v === null ? '—' : `${nf(v, v === 100 ? 0 : 2)}%`)
  const reason = (code: string | null) => {
    if (!code) return null
    if (code.startsWith('via_')) return f(c.reasons.via, { name: name(code.slice(4).replaceAll('_', '-')) })
    if (code.startsWith('http_')) return `${t(c.reasons.http)} (${code.slice(5)})`
    const known = (c.reasons as Record<string, L>)[code]
    return known ? t(known) : t(c.reasons.other)
  }
  const overall = status ? ({ up: c.overallUp, degraded: c.overallDegraded, down: c.overallDown, unknown: c.overallUnknown } as const)[status.overall] : null

  const showOpen = (id: string | null) => {
    setOpen(id); setCopied(false)
    history.replaceState(history.state, '', id ? `#service-${encodeURIComponent(id)}` : location.pathname + location.search)
  }

  /* summary: uptime weighted by measured minutes across the checked (non-product) services */
  const summary = useMemo(() => {
    let good = 0, measured = 0
    for (const x of all.filter(y => y.monitored && !y.dependsOn)) {
      const w = x.uptime[range]
      if (w.uptimePct !== null && w.coveragePct) { good += w.uptimePct * w.coveragePct; measured += w.coveragePct }
    }
    const monitored = all.filter(x => x.monitored)
    const lastCheck = monitored.map(x => x.checkedAt).filter((v): v is string => !!v).sort().at(-1) ?? null
    return { uptime: measured ? Math.round((good / measured) * 1000) / 1000 : null, up: monitored.filter(x => x.state === 'up').length, total: monitored.length, lastCheck }
  }, [all, range])
  /* "all services" only when each one was measured and is up */
  const headline = status?.overall === 'up' && summary.up < summary.total ? c.overallMeasured : overall

  const match = (x: Row) => {
    if (group !== 'all' && x.group !== group) return false
    if (problems && (!x.monitored || x.state === 'up')) return false
    const q = query.trim().toLowerCase()
    return !q || [x.id, name(x.id), components[x.id] ? t(components[x.id].body) : ''].join(' ').toLowerCase().includes(q)
  }

  const cells = (x: Component) => {
    if (range === 'h24' && x.hours?.length) return x.hours.map(h => ({ key: h.hour, state: cellState(h),
      title: f(c.hourTitle, { t: clock(h.hour), up: nf(h.up), degraded: nf(h.degraded), down: nf(h.down) }) }))
    return x.days.slice(-RANGE_DAYS[range]).map(d => ({ key: d.date, state: cellState(d),
      title: cellState(d) === 'unknown' ? f(c.dayNoData, { date: day(d.date) }) : f(c.dayTitle, { date: day(d.date), up: nf(d.up), degraded: nf(d.degraded), down: nf(d.down) }) }))
  }
  const scale = range === 'h24' ? [t(c.hoursAgo), t(c.now)] : range === 'd90' ? [t(c.daysAgo), t(c.today)] : [f(c.nDaysAgo, { n: nf(RANGE_DAYS[range]) }), t(c.today)]

  const bars = (x: Component, label: string) => {
    const list = cells(x)
    return <>
      <div className="of-status-bars" role="img" aria-label={label} style={{ gridTemplateColumns: `repeat(${list.length}, minmax(0, 1fr))` }}>
        {list.map(cell => <span key={cell.key} data-state={cell.state} title={cell.title} />)}
      </div>
      <div className="of-status-scale" aria-hidden="true"><span>{scale[0]}</span><span>{scale[1]}</span></div>
    </>
  }

  const spark = (x: Component, large = false) => {
    const values = x.recent?.latencyMs ?? []
    const known = values.filter((v): v is number => v !== null)
    if (!known.length) return null
    const w = 300, h = large ? 120 : 36, max = Math.max(...known), min = Math.min(...known), span = max - min || 1
    const px = (i: number) => (i / Math.max(1, values.length - 1)) * w
    const py = (v: number) => h - 4 - ((v - min) / span) * (h - 10)
    const parts: string[] = []
    let run = ''
    values.forEach((v, i) => {
      if (v === null) { if (run) parts.push(run); run = ''; return }
      run += `${run ? 'L' : 'M'}${px(i).toFixed(1)} ${py(v).toFixed(1)}`
    })
    if (run) parts.push(run)
    return <svg className={`of-status-spark${large ? ' is-large' : ''}`} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
      {parts.map((d, i) => d.includes('L') ? <path key={i} d={d} /> : <circle key={i} cx={d.slice(1).split(' ')[0]} cy={d.split(' ')[1]} r="2" />)}
    </svg>
  }

  const minutes = (x: Component) => {
    if (!x.recent) return null
    const from = new Date(x.recent.from).getTime()
    return <div className="of-status-minutes" role="img" aria-label={t(c.lastHour)}>
      {[...x.recent.states].map((s, i) => {
        const st = MINUTE_STATE[s] ?? 'unknown'
        return <span key={i} data-state={st} title={f(c.minuteTitle, { t: clock(from + i * 60_000), state: t(c[st]) })} />
      })}
    </div>
  }

  const latencyStats = (x: Component) => {
    const v = (x.recent?.latencyMs ?? []).filter((n): n is number => n !== null).sort((a, b) => a - b)
    if (!v.length) return null
    return { avg: v.reduce((a, b) => a + b, 0) / v.length, p95: v[Math.min(v.length - 1, Math.floor(v.length * 0.95))], min: v[0], max: v[v.length - 1] }
  }

  const ongoing = status?.incidents.filter(i => i.ongoing) ?? []
  const selected = open ? all.find(x => x.id === open) ?? null : null
  const groupIds = status?.groups.map(g => g.id) ?? []
  const groupName = (g: string) => (g in c.groups ? t(c.groups[g as keyof typeof c.groups]) : g)

  const detail = (x: Row) => {
    const stats = latencyStats(x)
    const mine = status?.incidents.filter(i => i.component === x.id) ?? []
    const from = x.dependsOn ? c.fromProducts : x.checkedFrom === 'backstage' ? c.fromBackstage : x.checkedFrom === 'ohio' ? c.fromOhio : c.fromOpenfund
    const st = x.monitored ? x.state : 'unmonitored'
    return <div className="of-status-detail">
      <p className="of-status-lead">{components[x.id] ? t(components[x.id].body) : null}</p>
      <dl className="of-status-facts">
        <div><dt>{t(c.currentState)}</dt><dd><span className="uk-label of-status-label" data-state={st}>{stateLabel(x.state, x.monitored)}</span>
          {x.state !== 'up' && reason(x.reason) ? <small> {reason(x.reason)}</small> : null}</dd></div>
        <div><dt>{t(c.checkedFrom)}</dt><dd>{t(from)}</dd></div>
        <div><dt>{t(c.summaryChecked)}</dt><dd>{x.checkedAt ? `${ago(x.checkedAt)} · ${clock(x.checkedAt)}` : t(c.neverChecked)}</dd></div>
      </dl>
      {x.dependsOn && <><h3>{t(c.dependsOnTitle)}</h3>
        <div className="of-status-dep-list">{x.dependsOn.map(d => {
          const dep = all.find(y => y.id === d)
          return <button key={d} type="button" className="uk-button uk-button-default uk-button-small" onClick={() => showOpen(d)}>
            <span className="of-status-dot" data-state={dep?.monitored ? dep.state : 'unmonitored'} aria-hidden="true" />{name(d)}</button>
        })}</div></>}
      {x.monitored && <>
        <h3>{t(c.lastHour)}</h3>
        {minutes(x)}
        <h3>{t(c.responseTime)}</h3>
        {stats ? <>
          <div className="of-status-stats">
            <div className="of-stat"><span>{t(c.avg)}</span><strong className="of-num">{f(c.ms, { n: nf(Math.round(stats.avg)) })}</strong></div>
            <div className="of-stat"><span>{t(c.p95)}</span><strong className="of-num">{f(c.ms, { n: nf(stats.p95) })}</strong></div>
            <div className="of-stat"><span>{t(c.fastest)}</span><strong className="of-num">{f(c.ms, { n: nf(stats.min) })}</strong></div>
            <div className="of-stat"><span>{t(c.slowest)}</span><strong className="of-num">{f(c.ms, { n: nf(stats.max) })}</strong></div>
          </div>
          {spark(x, true)}
          <div className="of-status-scale" aria-hidden="true"><span>{x.recent ? clock(x.recent.from) : ''}</span><span>{t(c.now)}</span></div>
        </> : <p className="uk-text-meta">{t(c.noLatency)}</p>}
        <h3>{t(c.uptimeByPeriod)}</h3>
        <div className="uk-overflow-auto"><table className="uk-table uk-table-divider uk-table-small">
          <thead><tr><th>{t(c.period)}</th><th>{t(c.uptime)}</th><th>{t(c.measuredCol)}</th><th>{t(c.degradedCol)}</th><th>{t(c.downCol)}</th></tr></thead>
          <tbody>{RANGES.map(r => {
            const w = x.uptime[r]
            return <tr key={r}><td>{t(c[r])}</td><td className="of-num">{pct(w.uptimePct)}</td>
              <td className="of-num">{w.coveragePct === null ? '—' : `${nf(w.coveragePct, 1)}%`}</td>
              <td className="of-num">{f(c.minutes, { n: nf(w.degradedMinutes) })}</td><td className="of-num">{f(c.minutes, { n: nf(w.downMinutes) })}</td></tr>
          })}</tbody>
        </table></div>
        <h3>{t(c.uptime)} · {t(c[range])}</h3>
        {bars(x, `${name(x.id)} · ${t(c[range])}`)}
      </>}
      <h3>{t(c.serviceIncidents)}</h3>
      {!mine.length ? <p className="uk-text-meta">{t(c.noServiceIncidents)}</p> : <ul className="of-status-mini">{mine.map(i => <li key={i.id}>
        <span className="uk-label of-status-label" data-state={i.state}>{t(c[i.state])}</span>
        <span>{time(i.startedAt)} · {f(c.duration, { n: nf(i.durationMinutes) })}{i.ongoing ? ` · ${t(c.ongoing)}` : i.endedAt ? ` · ${f(c.ended, { t: time(i.endedAt) })}` : ''}</span>
      </li>)}</ul>}
      <button type="button" className="uk-button uk-button-default uk-button-small of-status-copy" onClick={() => {
        void navigator.clipboard?.writeText(`${location.origin}${location.pathname}#service-${encodeURIComponent(x.id)}`).then(() => setCopied(true)).catch(() => undefined)
      }}>{copied ? t(c.copied) : t(c.copyLink)}</button>
    </div>
  }

  const oraclePanel = () => {
    if (!oracle || oracle === 'error') return null
    const s = oracle.status
    const stale = oracleFailed || now - oracleAt >= 2 * REFRESH_MS ||
      (s.lastEvaluation != null && now - s.lastEvaluation >= 2 * REFRESH_MS)
    const modes = s.modes ?? {}
    const total = MODES.reduce((a, m) => a + (modes[m] ?? 0), 0) || 1
    const sourceState = (v: OracleSource): { state: State; label: L } => {
      if (stale) return { state: 'unknown', label: c.outdated }
      if (v.enabled === false) return { state: 'unknown', label: c.oracle.sourceOff }
      const fresh = v.lastPollAt === undefined ? (v.prices ?? 0) > 0 : !!v.lastPollAt && now - v.lastPollAt < 60_000
      return fresh ? { state: 'up', label: c.oracle.sourceOk } : { state: 'degraded', label: c.oracle.sourceLate }
    }
    const price = (p: OraclePrice) => { const n = Number(p.price); return Number.isFinite(n) ? nf(n, n >= 1000 ? 2 : n >= 1 ? 4 : 6) : '—' }
    const modeLabel = (m: string) => (m in c.oracle.mode ? t(c.oracle.mode[m as Mode]) : m)
    return <div className="of-status-oracle">
      {stale && <p role="status">{t(oracleFailed ? c.cached : c.outdated)}</p>}
      <div className="uk-card uk-card-default uk-card-body of-status-summary">
        <div className="of-stat"><span>{t(c.oracle.markets)}</span><strong className="of-num">{nf(s.markets ?? 0)}</strong>
          <small className="uk-text-meta">{t(c.oracle.joined)}: {nf(s.joinedMarkets ?? 0)}</small></div>
        <div className="of-stat"><span>{t(c.oracle.evaluated)}</span><strong>{s.lastEvaluation ? ago(s.lastEvaluation) : '—'}</strong>
          <small className="uk-text-meta">{s.lastEvaluation ? clock(s.lastEvaluation) : ''}</small></div>
        <div className="of-stat"><span>{t(c.oracle.algorithm)}</span><strong dir="ltr">{s.algorithmVersion ?? '—'}</strong>
          <small className="uk-text-meta"><span className={`of-status-dot${auto && !stale && s.running ? ' is-live' : ''}`} data-state={stale ? 'unknown' : s.running ? 'up' : 'down'} aria-hidden="true" /> {stale ? t(c.outdated) : s.running ? t(c.up) : t(c.down)}</small></div>
      </div>
      <div className="uk-card uk-card-default uk-card-body">
        <h3>{t(c.oracle.modes)}</h3>
        <div className="of-status-stack" role="img" aria-label={MODES.map(m => `${modeLabel(m)} ${nf(modes[m] ?? 0)}`).join(', ')}>
          {MODES.filter(m => modes[m]).map(m => <span key={m} data-mode={m} data-state={MODE_STATE[m]} style={{ flexGrow: modes[m] }} title={`${modeLabel(m)}: ${nf(modes[m] ?? 0)}`} />)}
        </div>
        <ul className="of-status-modes">{MODES.map(m => <li key={m} data-mode={m} data-state={MODE_STATE[m]}>
          <span aria-hidden="true" />{modeLabel(m)} <b className="of-num">{nf(modes[m] ?? 0)}</b>
          <small className="uk-text-meta">{nf(((modes[m] ?? 0) / total) * 100, 1)}%</small></li>)}</ul>
      </div>
      <div className="of-status-oracle-grid">
        <div className="uk-card uk-card-default uk-card-body">
          <h3>{t(c.oracle.sources)}</h3>
          <div className="uk-overflow-auto"><table className="uk-table uk-table-divider uk-table-small">
            <thead><tr><th>{t(c.oracle.source)}</th><th>{t(c.oracle.prices)}</th><th>{t(c.oracle.failures)}</th><th>{t(c.oracle.lastPoll)}</th><th>{t(c.currentState)}</th></tr></thead>
            <tbody>{Object.entries(s.sources ?? {}).map(([id, v]) => {
              const st = sourceState(v), of = v.inventory ?? v.catalog
              return <tr key={id}>
                <td><b className="of-status-source" dir="ltr">{id}</b>{v.polls === undefined && <small className="uk-text-meta"> · {t(c.oracle.reference)}</small>}</td>
                <td className="of-num">{nf(v.prices ?? 0)}{of ? ` / ${nf(of)}` : ''}</td>
                <td className="of-num">{v.polls ? `${nf(v.failures ?? 0)} / ${nf(v.polls)}` : '—'}</td>
                <td>{v.lastPollAt ? ago(v.lastPollAt) : '—'}</td>
                <td><span className="uk-label of-status-label" data-state={st.state}>{t(st.label)}</span></td>
              </tr>
            })}</tbody>
          </table></div>
        </div>
        <div className="uk-card uk-card-default uk-card-body">
          <h3>{t(c.oracle.keyMarkets)}</h3>
          <div className="uk-overflow-auto"><table className="uk-table uk-table-divider uk-table-small">
            <thead><tr><th>{t(c.oracle.market)}</th><th>{t(c.oracle.price)}</th><th>{t(c.oracle.quality)}</th><th>{t(c.oracle.agreeing)}</th><th>{t(c.oracle.age)}</th></tr></thead>
            <tbody>{KEY_MARKETS.map(m => oracle.prices.find(p => p.market === m)).filter((p): p is OraclePrice => !!p).map(p => <tr key={p.market}>
              <td dir="ltr"><b>{p.market}</b></td>
              <td className="of-num">{price(p)}</td>
              <td><span className="uk-label of-status-label" data-state={stale || p.stale ? 'degraded' : MODE_STATE[p.mode] ?? 'unknown'}>{stale || p.stale ? t(c.outdated) : modeLabel(p.mode)}</span></td>
              <td className="of-num">{nf(p.eligible)} / {nf(p.configured)} · {nf(p.confidence, 0)}%</td>
              <td>{ago(p.at)}</td>
            </tr>)}</tbody>
          </table></div>
        </div>
      </div>
    </div>
  }

  const notice = refreshFailed ? c.cached : !auto ? null
    : status && !(now - Date.parse(status.generatedAt) < 2 * REFRESH_MS) ? c.outdated : null
  return <InformationShell page="status" description={t(c.description)}>
    <Hero locale={locale} page="status" title={t(c.title)} accent={t(c.accent)} intro={t(c.intro)}>
      {status && headline && <p className="of-status-overall" data-state={status.overall} role="status">
        {auto && !notice && <span className="of-status-dot is-live" aria-hidden="true" />}<b>{t(headline)}</b>
        {notice && <span>{t(notice)}</span>}
        <span className="of-status-updated">{f(c.updated, { t: time(status.generatedAt) })}</span>
      </p>}
    </Hero>

    <div className="container of-status">
      {data === null && <p className="of-status-note" role="status">{t(c.loading)}</p>}
      {data === 'error' && <div className="uk-alert uk-alert-danger" role="alert">{t(c.error)}</div>}

      {status && <section className="uk-card uk-card-default uk-card-body of-status-summary" aria-label={t(c.title)}>
        <div className="of-stat">
          <span>{f(c.summaryUptime, { range: t(c[range]) })}</span>
          <strong className="of-num">{pct(summary.uptime)}</strong>
          <small className="uk-text-meta">{t(c.summaryUptimeNote)}</small>
        </div>
        <div className="of-stat">
          <span>{t(c.summaryOperational)}</span>
          <strong className="of-num">{f(c.summaryOf, { a: nf(summary.up), b: nf(summary.total) })}</strong>
          <small className="uk-text-meta">{t(c.summaryCheckedNote)}</small>
        </div>
        <div className="of-stat" data-state={ongoing.length ? 'down' : 'up'}>
          <span>{t(c.summaryIncidents)}</span>
          <strong className="of-num">{nf(ongoing.length)}</strong>
          <small className="uk-text-meta">{f(c.summaryIncidentsNote, { n: nf(status.incidents.length) })}</small>
        </div>
        <div className="of-stat">
          <span>{t(c.summaryChecked)}</span>
          <strong>{summary.lastCheck ? ago(summary.lastCheck) : '—'}</strong>
          <small className="uk-text-meta">{summary.lastCheck ? clock(summary.lastCheck) : t(c.neverChecked)}</small>
        </div>
      </section>}

      {status && <div className="of-status-toolbar" role="toolbar" aria-label={t(c.toolbar)}>
        <div className="of-tabs of-tabs-segmented of-tabs-small" role="radiogroup" aria-label={t(c.period)}>
          {RANGES.map(r => <button key={r} type="button" role="radio" aria-checked={range === r} onClick={() => setRange(r)}>{t(c[r])}</button>)}
        </div>
        <div className="of-tabs of-tabs-small" role="radiogroup" aria-label={t(c.show)}>
          {['all', ...groupIds].map(g => <button key={g} type="button" role="radio" aria-checked={group === g} onClick={() => setGroup(g)}>
            {g === 'all' ? t(c.all) : groupName(g)}</button>)}
        </div>
        <input className="uk-input uk-form-small of-status-search" type="search" value={query} onChange={e => setQuery(e.target.value)}
          placeholder={t(c.search)} aria-label={t(c.search)} />
        <label className="of-status-check"><input className="uk-checkbox" type="checkbox" checked={problems} onChange={e => setProblems(e.target.checked)} />{t(c.onlyProblems)}</label>
        <span className="of-status-spacer" />
        <button type="button" className="uk-button uk-button-default uk-button-small" aria-pressed={auto} onClick={() => setAuto(v => !v)}>
          <span className={`of-status-dot${auto && !notice ? ' is-live' : ''}`} data-state={auto && !notice ? 'up' : 'unknown'} aria-hidden="true" />{t(c.autoRefresh)}</button>
        <button type="button" className="uk-button uk-button-default uk-button-small" onClick={() => { load(); setNow(Date.now()) }}>{t(c.refreshNow)}</button>
        <a className="uk-button uk-button-text" href="/api/status" target="_blank" rel="noopener" dir="ltr">{t(c.json)}</a>
      </div>}

      {ongoing.length > 0 && <section className="of-status-group" aria-labelledby="of-status-active">
        <h2 id="of-status-active">{t(c.activeIncidents)}</h2>
        {ongoing.map(i => <div key={i.id} className={`uk-alert ${i.state === 'down' ? 'uk-alert-danger' : 'uk-alert-warning'} of-status-active`} role="status">
          <span><b>{name(i.component)}</b> · {t(c[i.state])}{reason(i.reason) ? ` · ${reason(i.reason)}` : ''}</span>
          <span className="uk-text-meta">{f(c.started, { t: time(i.startedAt) })} · {f(c.duration, { n: nf(i.durationMinutes) })}</span>
          <button type="button" className="uk-button uk-button-text" onClick={() => showOpen(i.component)}>{t(c.showService)}</button>
        </div>)}
      </section>}

      {status && <ul className="of-status-legend" aria-label={t(c.method)}>
        {STATES.map(s => <li key={s} data-state={s}><span aria-hidden="true" />{t(c[s])}</li>)}
      </ul>}

      {status?.groups.map(g => {
        const list = all.filter(x => x.group === g.id && match(x))
        if (!list.length) return null
        return <section key={g.id} className="of-status-group" aria-labelledby={`of-status-${g.id}`}>
          <h2 id={`of-status-${g.id}`}>{groupName(g.id)}</h2>
          <ul className="of-status-list">{list.map(x => {
            const why = x.state !== 'up' ? reason(x.reason) : null
            const w = x.uptime[range]
            const st = x.monitored ? x.state : 'unmonitored'
            return <li key={x.id} className="uk-card uk-card-default of-status-item" data-component={x.id} data-state={st}
              onClick={e => { if (!(e.target as HTMLElement).closest('button, a, [role="img"]')) showOpen(x.id) }}>
              <div className="of-status-head">
                <div className="of-status-name">
                  <h3><span className={`of-status-dot${auto && !notice && st === 'up' ? ' is-live' : ''}`} aria-hidden="true" />{name(x.id)}</h3>
                  <p>{components[x.id] ? t(components[x.id].body) : null}</p>
                </div>
                <div className="of-status-state">
                  <span className="uk-label of-status-label" data-state={st}>{stateLabel(x.state, x.monitored)}</span>
                  {why && <small>{why}</small>}
                </div>
              </div>
              {x.monitored && <>
                <div className="of-status-live">
                  <div className="of-status-figure">
                    <b className="of-num">{pct(w.uptimePct)}</b>
                    <small>{t(c.uptime)} · {t(c[range])}</small>
                    <small>{f(c.measured, { p: w.coveragePct === null ? '—' : `${nf(w.coveragePct, 1)}%` })}</small>
                  </div>
                  {x.latencyMs !== null && x.state !== 'unknown' && <div className="of-status-figure">
                    <b className="of-num">{f(c.ms, { n: nf(x.latencyMs) })}</b>
                    <small>{t(c.responseTime)}</small>
                  </div>}
                  {spark(x)}
                </div>
                {bars(x, `${name(x.id)} · ${t(c[range])} · ${t(c.uptime)} ${pct(w.uptimePct)}`)}
              </>}
              <div className="of-status-foot">
                <small>{x.monitored ? (x.checkedAt ? f(c.checkedAgo, { t: ago(x.checkedAt) }) : t(c.neverChecked)) : t(c.notMonitored)}</small>
                <button type="button" className="uk-button uk-button-text" onClick={() => showOpen(x.id)} aria-haspopup="dialog">{t(c.details)}</button>
              </div>
            </li>
          })}</ul>
        </section>
      })}
      {status && !all.some(match) && <p className="of-status-note">{t(c.noMatch)}</p>}

      {status && <section className="of-status-group" aria-labelledby="of-status-oracle">
        <h2 id="of-status-oracle">{t(c.oracle.title)}</h2>
        <p className="of-status-lead">{t(c.oracle.intro)}</p>
        {oracle === 'error' && <div className="uk-alert uk-alert-warning">{t(c.oracle.unavailable)}</div>}
        {oraclePanel()}
      </section>}

      {status && <section className="of-status-group" aria-labelledby="of-status-incidents">
        <h2 id="of-status-incidents">{t(c.incidents)}</h2>
        {!status.incidents.length && <p className="of-status-note">{t(c.noIncidents)}</p>}
        {status.incidents.length > 0 && <ul className="uk-accordion of-status-incidents">{status.incidents.map(i => {
          const isOpen = openIncident === i.id
          return <li key={i.id} className={isOpen ? 'uk-open' : undefined} data-state={i.state}>
            <button type="button" className="uk-accordion-title" aria-expanded={isOpen} onClick={() => setOpenIncident(isOpen ? null : i.id)}>
              <span className="uk-label of-status-label" data-state={i.state}>{t(c[i.state])}</span>
              <b>{name(i.component)}</b>
              <span className="uk-text-meta">{time(i.startedAt)} · {f(c.duration, { n: nf(i.durationMinutes) })}</span>
              <span className="uk-label of-status-label of-status-outcome" data-state={i.ongoing ? i.state : 'up'}>{i.ongoing ? t(c.ongoing) : t(c.resolved)}</span>
            </button>
            {isOpen && <div className="uk-accordion-content">
              <dl className="of-status-facts">
                {reason(i.reason) && <div><dt>{t(c.causeLabel)}</dt><dd>{reason(i.reason)}</dd></div>}
                <div><dt>{t(c.startedLabel)}</dt><dd>{time(i.startedAt)}</dd></div>
                <div><dt>{t(c.endedLabel)}</dt><dd>{i.endedAt ? time(i.endedAt) : t(c.ongoing)}</dd></div>
                <div><dt>{t(c.durationLabel)}</dt><dd>{f(c.minutes, { n: nf(i.durationMinutes) })}</dd></div>
              </dl>
              <button type="button" className="uk-button uk-button-default uk-button-small" onClick={() => showOpen(i.component)}>{t(c.showService)}</button>
            </div>}
          </li>
        })}</ul>}
      </section>}

      <section className="of-status-group of-status-method" aria-labelledby="of-status-method">
        <h2 id="of-status-method">{t(c.method)}</h2>
        <p>{t(c.method1)}</p>
        <p>{t(c.method2)}</p>
        <p>{t(c.method3)}</p>
      </section>
    </div>

    <OffCanvas open={!!selected} onClose={() => showOpen(null)} dir={dir} label={selected ? name(selected.id) : ''} closeLabel={t(c.close)}
      className="of-status-drawer" header={selected ? <b className="of-status-drawer-title" data-state={selected.monitored ? selected.state : 'unmonitored'}>
        <span className="of-status-dot" aria-hidden="true" />{name(selected.id)}</b> : null}>
      {selected && detail(selected)}
    </OffCanvas>
  </InformationShell>
}
