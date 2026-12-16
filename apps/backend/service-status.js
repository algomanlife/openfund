/* Public service status (ADR 0085).
 *
 * Every minute the monitor checks each component, writes one row per
 * component for that minute, adds the minute to the component's daily
 * counts and opens or closes its incident. Products are derived from the
 * components they depend on, in the same pass, so their history is stored
 * too. The Backstage service checks the public website from outside this
 * process and keeps its own results; the monitor imports them, so an outage
 * of this process is still recorded once it is back.
 *
 * A minute without a row is "no data". It is shown as such and never counted
 * as up: uptime is up (or degraded) minutes over measured minutes, and the
 * coverage (measured over elapsed minutes) is published beside it.
 *
 * The public view carries states, latencies, bounded reason codes and times
 * only: no host name, address or error text. */
export const SAMPLE_RETENTION_HOURS = 48
export const DAILY_RETENTION_DAYS = 400
export const INCIDENT_DAYS = 30
export const HISTORY_DAYS = 90
const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE
const HOUR = 60 * MINUTE
/** the public view's short history: 24 hourly bars and the last 60 minutes */
export const RECENT_HOURS = 24
export const RECENT_MINUTES = 60
export const SLOW_MS = 3000
export const STATES = Object.freeze(['up', 'degraded', 'down'])
const RANK = { up: 0, degraded: 1, down: 2 }
const REASON = /^[a-z0-9_]{1,40}$/

/** Groups and components, in display order. `deps` marks a product derived
 *  from other components; `source: 'external'` is checked from outside, by
 *  `from`: Backstage (Frankfurt) or the status probe service (Ohio, ADR 0086). */
export const STATUS_GROUPS = Object.freeze([
  { id: 'products', components: [
    { id: 'prop-terminal', deps: ['website', 'api', 'database', 'market-data', 'trading-engine'] },
    { id: 'perpetual-terminal', deps: ['website', 'api', 'market-data'] },
    { id: 'open-chart', deps: ['website', 'api', 'open-oracle'] },
    { id: 'checkout', deps: ['website', 'api', 'database'] },
    { id: 'tools', deps: ['website', 'api'] },
  ] },
  { id: 'platform', components: [
    { id: 'website' }, { id: 'api' }, { id: 'database' }, { id: 'cms' }, { id: 'backstage' },
    { id: 'public-access', source: 'external', from: 'backstage' },
    { id: 'public-access-us', source: 'external', from: 'ohio' },
  ] },
  { id: 'data', components: [
    { id: 'market-data' }, { id: 'open-oracle' }, { id: 'trading-engine' }, { id: 'economic-calendar' },
    { id: 'payment-monitor' }, { id: 'notifications' }, { id: 'chain-records' },
  ] },
])
export const STATUS_COMPONENTS = Object.freeze(STATUS_GROUPS.flatMap(g => g.components.map(c => ({ ...c, group: g.id }))))
const KNOWN = new Set(STATUS_COMPONENTS.map(c => c.id))

export const minuteOf = t => new Date(Math.floor(t / MINUTE) * MINUTE)
const reasonCode = r => (typeof r === 'string' && REASON.test(r) ? r : null)

/** A sample a probe may return: { state, latencyMs?, reason? }; anything else is no data. */
export function normalizeSample(value) {
  if (!value || !STATES.includes(value.state)) return null
  const latency = Number.isFinite(value.latencyMs) && value.latencyMs >= 0 ? Math.round(value.latencyMs) : null
  return { state: value.state, latencyMs: latency, reason: value.state === 'up' ? null : reasonCode(value.reason) }
}

/** A product is the worst of its dependencies. A dependency that is down
 *  decides it even when another has no data; otherwise any missing
 *  dependency leaves the product without data for that minute. */
export function deriveProduct(deps, samples) {
  let worst = null, missing = false
  for (const id of deps) {
    const s = samples[id]
    if (!s) { missing = true; continue }
    if (!worst || RANK[s.state] > RANK[worst.state]) worst = { state: s.state, by: id }
  }
  if (worst?.state === 'down') return { state: 'down', latencyMs: null, reason: `via_${worst.by.replaceAll('-', '_')}` }
  if (missing || !worst) return null
  return { state: worst.state, latencyMs: null, reason: worst.state === 'up' ? null : `via_${worst.by.replaceAll('-', '_')}` }
}

/** GET with a deadline: 2xx is up (degraded when slower than SLOW_MS), anything else down. */
export async function httpProbe(url, { timeoutMs = 8000, fetchImpl = fetch, headers, now = Date.now } = {}) {
  const started = now()
  try {
    const res = await fetchImpl(url, { redirect: 'manual', signal: AbortSignal.timeout(timeoutMs), headers })
    await res.body?.cancel?.().catch?.(() => {})
    const latencyMs = now() - started
    if (res.status < 200 || res.status > 299) return { state: 'down', latencyMs, reason: `http_${res.status}` }
    return latencyMs > SLOW_MS ? { state: 'degraded', latencyMs, reason: 'slow' } : { state: 'up', latencyMs }
  } catch (e) {
    return { state: 'down', latencyMs: null, reason: e?.name === 'TimeoutError' || e?.name === 'AbortError' ? 'timeout' : 'unreachable' }
  }
}

/** Writes one component's minute once. Only a newly written minute is added
 *  to the daily counts and moves the incident, so a repeated pass, a second
 *  instance during a deploy or a re-imported external result counts once. */
export async function recordSample(pool, component, minute, sample, { source = 'internal' } = {}) {
  if (!KNOWN.has(component)) throw new Error(`unknown status component ${component}`)
  const s = normalizeSample(sample)
  if (!s) return false
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const { rowCount } = await client.query(`INSERT INTO service_status_samples (component, minute, state, latency_ms, reason, source)
      VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (component, minute) DO NOTHING`, [component, minute, s.state, s.latencyMs, s.reason, source])
    if (!rowCount) { await client.query('ROLLBACK'); return false }
    await client.query(`INSERT INTO service_status_daily (component, day, up_minutes, degraded_minutes, down_minutes)
      VALUES ($1, ($2::timestamptz AT TIME ZONE 'UTC')::date, $3, $4, $5)
      ON CONFLICT (component, day) DO UPDATE SET up_minutes = service_status_daily.up_minutes + EXCLUDED.up_minutes,
        degraded_minutes = service_status_daily.degraded_minutes + EXCLUDED.degraded_minutes,
        down_minutes = service_status_daily.down_minutes + EXCLUDED.down_minutes`,
      [component, minute, +(s.state === 'up'), +(s.state === 'degraded'), +(s.state === 'down')])
    let open = (await client.query(`SELECT id, state, started_at, last_seen_at FROM service_status_incidents
      WHERE component = $1 AND ended_at IS NULL FOR UPDATE`, [component])).rows[0]
    const end = new Date(minute.getTime() + MINUTE)
    if (open && minute - open.last_seen_at > 30 * MINUTE) {
      await client.query('UPDATE service_status_incidents SET ended_at = last_seen_at WHERE id = $1', [open.id])
      open = null
    }
    if (s.state === 'up') {
      /* an imported minute older than the incident does not end it */
      if (open && minute >= open.started_at) await client.query(
        'UPDATE service_status_incidents SET ended_at = GREATEST($2::timestamptz, last_seen_at) WHERE id = $1', [open.id, minute])
    } else if (open) {
      await client.query(`UPDATE service_status_incidents SET last_seen_at = GREATEST(last_seen_at, $2), started_at = LEAST(started_at, $3),
        state = CASE WHEN $4 = 'down' THEN 'down' ELSE state END, reason = COALESCE($5, reason) WHERE id = $1`, [open.id, end, minute, s.state, s.reason])
    } else {
      await client.query(`INSERT INTO service_status_incidents (component, state, reason, started_at, last_seen_at) VALUES ($1,$2,$3,$4,$5)`,
        [component, s.state, s.reason, minute, end])
    }
    await client.query('COMMIT')
    return true
  } catch (e) { await client.query('ROLLBACK').catch(() => {}); throw e } finally { client.release() }
}

/** An incident whose component has reported nothing for 30 minutes ends at
 *  its last observed minute: a later problem opens a new incident instead of
 *  stretching this one across the gap. */
export const closeSilentIncidents = (pool, { now = Date.now() } = {}) =>
  pool.query('UPDATE service_status_incidents SET ended_at = last_seen_at WHERE ended_at IS NULL AND last_seen_at < $1', [new Date(now - 30 * MINUTE)])

/** Removes minute rows and daily counts past their retention. */
export async function pruneStatus(pool, { now = Date.now() } = {}) {
  await pool.query('DELETE FROM service_status_samples WHERE minute < $1', [new Date(now - SAMPLE_RETENTION_HOURS * 3600_000)])
  await pool.query(`DELETE FROM service_status_daily WHERE day < ($1::timestamptz AT TIME ZONE 'UTC')::date`, [new Date(now - DAILY_RETENTION_DAYS * DAY)])
}

/** The monitor: `probes` maps a component id to an async function returning a
 *  sample, or null when the component is not monitored by this process.
 *  `external` maps an outside checker (`backstage`, `ohio`) to a function that
 *  returns its results [{ component, minute, state, latencyMs, reason }]; a
 *  checker may only report the components it owns. */
export function createStatusMonitor({ pool, probes, external = null, now = Date.now, intervalMs = MINUTE, log = console }) {
  let timer = null, startup = null, running = null, lastPassAt = null, lastPruneAt = 0
  async function pass() {
    const t = now(), minute = minuteOf(t)
    const samples = {}
    await closeSilentIncidents(pool, { now: t })
    await Promise.all(STATUS_COMPONENTS.filter(c => !c.deps && c.source !== 'external').map(async c => {
      const probe = probes[c.id]
      if (!probe) return
      try { samples[c.id] = normalizeSample(await probe()) } catch { samples[c.id] = { state: 'down', latencyMs: null, reason: 'check_failed' } }
    }))
    for (const c of STATUS_COMPONENTS.filter(c => c.deps)) samples[c.id] = deriveProduct(c.deps, samples)
    for (const [id, s] of Object.entries(samples)) if (s) await recordSample(pool, id, minute, s)
    for (const [from, read] of Object.entries(external ?? {})) {
      if (typeof read !== 'function') continue
      try {
        const records = ((await read()) ?? []).map(r => ({ r, at: Date.parse(r?.minute) }))
          .filter(({ at }) => Number.isFinite(at) && at <= t + MINUTE && at >= t - SAMPLE_RETENTION_HOURS * HOUR)
          .sort((a, b) => a.at - b.at)
        for (const { r, at } of records) {
          const def = KNOWN.has(r?.component) ? STATUS_COMPONENTS.find(c => c.id === r.component) : null
          if (def?.source !== 'external' || def.from !== from) continue
          await recordSample(pool, r.component, minuteOf(at), r, { source: 'external' })
        }
      } catch (e) { log.warn?.(`[status] ${from} results not imported`, e?.message) }
    }
    if (t - lastPruneAt > 3600_000) { lastPruneAt = t; await pruneStatus(pool, { now: t }) }
    lastPassAt = t
    return samples
  }
  const runPass = () => (running ??= pass().catch(e => { log.error?.('[status] pass failed', e?.message) }).finally(() => { running = null }))
  return {
    pass: runPass,
    start() {
      if (timer) return
      /* first pass shortly after start, then on each minute boundary */
      const align = () => { timer = setTimeout(() => { void runPass(); align() }, intervalMs - (now() % intervalMs) + 2000); timer.unref?.() }
      startup = setTimeout(() => void runPass(), 5000)
      startup.unref?.()
      align()
    },
    stop() { clearTimeout(startup); clearTimeout(timer); timer = null; return running ?? Promise.resolve() },
    get lastPassAt() { return lastPassAt },
  }
}

const pct = (good, measured) => (measured > 0 ? Math.round((good / measured) * 100_000) / 1000 : null)

/** The public view. `now` and the configured set are parameters so tests can pin them. */
export async function readStatus(pool, { now = Date.now(), monitored = null } = {}) {
  const today = new Date(Math.floor(now / DAY) * DAY)
  const firstDay = new Date(today.getTime() - (HISTORY_DAYS - 1) * DAY)
  const nowMinute = minuteOf(now).getTime()
  const firstHour = Math.floor(now / HOUR) * HOUR - (RECENT_HOURS - 1) * HOUR
  const firstMinute = nowMinute - (RECENT_MINUTES - 1) * MINUTE
  const [latest, recent, daily, incidents, hourly, minutes] = await Promise.all([
    pool.query(`SELECT DISTINCT ON (component) component, minute, state, latency_ms, reason FROM service_status_samples
      WHERE minute >= $1 ORDER BY component, minute DESC`, [new Date(now - 10 * MINUTE)]),
    pool.query(`SELECT component, count(*) FILTER (WHERE state = 'up')::int AS up, count(*) FILTER (WHERE state = 'degraded')::int AS degraded,
      count(*) FILTER (WHERE state = 'down')::int AS down FROM service_status_samples WHERE minute >= $1 AND minute < $2 GROUP BY component`,
      [new Date(minuteOf(now).getTime() - DAY), minuteOf(now)]),
    pool.query(`SELECT component, to_char(day, 'YYYY-MM-DD') AS day, up_minutes, degraded_minutes, down_minutes FROM service_status_daily
      WHERE day >= $1::date ORDER BY day`, [firstDay.toISOString().slice(0, 10)]),
    pool.query(`SELECT id, component, state, reason, started_at, last_seen_at, ended_at FROM service_status_incidents
      WHERE started_at >= $1 OR ended_at IS NULL ORDER BY started_at DESC LIMIT 50`, [new Date(now - INCIDENT_DAYS * DAY)]),
    pool.query(`SELECT component, date_trunc('hour', minute) AS hour, count(*) FILTER (WHERE state = 'up')::int AS up,
      count(*) FILTER (WHERE state = 'degraded')::int AS degraded, count(*) FILTER (WHERE state = 'down')::int AS down
      FROM service_status_samples WHERE minute >= $1 GROUP BY component, hour`, [new Date(firstHour)]),
    pool.query(`SELECT component, minute, state, latency_ms FROM service_status_samples WHERE minute >= $1 AND minute <= $2`,
      [new Date(firstMinute), new Date(nowMinute)]),
  ])
  const hoursBy = new Map(), minutesBy = new Map()
  for (const r of hourly.rows) {
    if (!hoursBy.has(r.component)) hoursBy.set(r.component, new Map())
    hoursBy.get(r.component).set(r.hour.getTime(), r)
  }
  for (const r of minutes.rows) {
    if (!minutesBy.has(r.component)) minutesBy.set(r.component, new Map())
    minutesBy.get(r.component).set(r.minute.getTime(), r)
  }
  const STATE_CODE = { up: 'u', degraded: 'd', down: 'x' }
  const byComponent = new Map(STATUS_COMPONENTS.map(c => [c.id, { days: new Map() }]))
  for (const r of daily.rows) byComponent.get(r.component)?.days.set(r.day, { up: r.up_minutes, degraded: r.degraded_minutes, down: r.down_minutes })
  /* the current UTC day counts only the minutes elapsed so far */
  const elapsedToday = Math.max(1, Math.floor((now - today.getTime()) / MINUTE))
  const window = (days, c) => {
    let up = 0, degraded = 0, down = 0, span = 0
    for (let i = 0; i < days; i++) {
      const d = new Date(today.getTime() - i * DAY).toISOString().slice(0, 10)
      const v = c.days.get(d)
      span += i === 0 ? elapsedToday : 1440
      if (v) { up += v.up; degraded += v.degraded; down += v.down }
    }
    const measured = up + degraded + down
    return { uptimePct: pct(up + degraded, measured), coveragePct: pct(measured, span), downMinutes: down, degradedMinutes: degraded }
  }
  const latestBy = new Map(latest.rows.map(r => [r.component, r]))
  const recentBy = new Map(recent.rows.map(r => [r.component, r]))
  const groups = STATUS_GROUPS.map(g => ({ id: g.id, components: g.components.map(def => {
    const c = byComponent.get(def.id), last = latestBy.get(def.id), r = recentBy.get(def.id)
    const measured24 = r ? r.up + r.degraded + r.down : 0
    const days = []
    for (let i = HISTORY_DAYS - 1; i >= 0; i--) {
      const date = new Date(today.getTime() - i * DAY).toISOString().slice(0, 10)
      const v = c.days.get(date)
      days.push(v ? { date, up: v.up, degraded: v.degraded, down: v.down } : { date, up: 0, degraded: 0, down: 0 })
    }
    const isMonitored = monitored ? monitored.has(def.id) : true
    return {
      id: def.id, ...(def.deps ? { dependsOn: def.deps } : {}), checkedFrom: def.source === 'external' ? def.from : 'openfund',
      monitored: isMonitored,
      state: last ? last.state : 'unknown', reason: last?.reason ?? null, latencyMs: last?.latency_ms ?? null,
      checkedAt: last ? last.minute.toISOString() : null,
      uptime: {
        h24: { uptimePct: r ? pct(r.up + r.degraded, measured24) : null, coveragePct: pct(measured24, 1440), downMinutes: r?.down ?? 0, degradedMinutes: r?.degraded ?? 0 },
        d7: window(7, c), d30: window(30, c), d90: window(90, c),
      },
      days,
      /* 24 UTC hours, oldest first, the current hour so far last */
      hours: Array.from({ length: RECENT_HOURS }, (_, i) => {
        const at = firstHour + i * HOUR, v = hoursBy.get(def.id)?.get(at)
        return { hour: new Date(at).toISOString(), up: v?.up ?? 0, degraded: v?.degraded ?? 0, down: v?.down ?? 0 }
      }),
      /* the last 60 minutes, oldest first: one state letter per minute
         (u operational, d degraded, x down, - no data) and its response time */
      recent: (() => {
        const m = minutesBy.get(def.id), states = [], latency = []
        for (let i = 0; i < RECENT_MINUTES; i++) {
          const v = m?.get(firstMinute + i * MINUTE)
          states.push(v ? STATE_CODE[v.state] : '-'); latency.push(v?.latency_ms ?? null)
        }
        return { from: new Date(firstMinute).toISOString(), states: states.join(''), latencyMs: latency }
      })(),
    }
  }) }))
  const all = groups.flatMap(g => g.components)
  const known = all.filter(c => c.state !== 'unknown')
  const overall = !known.length ? 'unknown' : known.some(c => c.state === 'down') ? 'down' : known.some(c => c.state === 'degraded') ? 'degraded' : 'up'
  return {
    generatedAt: new Date(now).toISOString(), overall, intervalSeconds: 60, historyDays: HISTORY_DAYS,
    groups,
    incidents: incidents.rows.map(r => ({
      id: String(r.id), component: r.component, state: r.state, reason: r.reason, startedAt: r.started_at.toISOString(),
      endedAt: r.ended_at ? r.ended_at.toISOString() : null, ongoing: r.ended_at === null,
      durationMinutes: Math.max(1, Math.round(((r.ended_at ?? r.last_seen_at).getTime() - r.started_at.getTime()) / MINUTE)),
    })),
  }
}

/** GET /api/status: one shared computation at most every 30 seconds.
 *  `monitored` returns the set of components this deployment checks. */
export function serviceStatusRoutes({ Router, pool, limit, monitored = () => null, now = Date.now }) {
  const router = Router()
  let cache = null
  router.get('/api/status', limit(120), async (req, res, next) => {
    try {
      const t = now()
      if (!cache || t - cache.at > 30_000) cache = { at: t, body: readStatus(pool, { now: t, monitored: monitored() }).then(JSON.stringify) }
      let body
      try { body = await cache.body } catch (e) { cache = null; throw e }
      res.set('Cache-Control', 'public, max-age=30').type('application/json').send(body)
    } catch (e) { next(e) }
  })
  return router
}

/** An outside checker's results, read with its service token. */
export function probeResults({ origin, path, token, name, fetchImpl = fetch }) {
  if (!origin || !token) return null
  return async () => {
    const res = await fetchImpl(new URL(path, origin), { redirect: 'error', signal: AbortSignal.timeout(8000),
      headers: { Authorization: `Bearer ${token}` } })
    if (!res.ok) { await res.body?.cancel?.(); throw new Error(`${name}_${res.status}`) }
    const body = await res.json()
    return Array.isArray(body?.probes) ? body.probes.slice(0, 3000) : []
  }
}

/** Backstage's own results, read with the service token both sides already share. */
export const backstageResults = ({ origin, token, fetchImpl }) => probeResults({ origin, path: '/status/probes', token, name: 'backstage', fetchImpl })

/** The status probe service in Ohio (ADR 0086). Render gives its public host name. */
export function ohioProbeResults({ host, token, fetchImpl }) {
  if (!host || !token) return null
  if (!/^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/i.test(host)) throw new Error('STATUS_PROBE_HOST must be a host name')
  return probeResults({ origin: `https://${host}`, path: '/probes', token, name: 'ohio_probe', fetchImpl })
}

/** A credential-free https origin (http only for a local host), or null when unset. */
export function statusOrigin(value, name) {
  if (!value) return null
  const url = new URL(value)
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  if (url.href !== url.origin + '/' || url.username || url.password || (url.protocol !== 'https:' && !(local && url.protocol === 'http:')))
    throw new Error(`${name} must be a bare https origin`)
  return url.origin
}
