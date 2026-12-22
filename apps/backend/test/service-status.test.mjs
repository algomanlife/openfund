/**
 * Public service status (service-status.js, ADR 0085) on real PostgreSQL:
 * a minute counts once, products follow their dependencies, incidents open
 * and close with the samples, minutes without data never count as up,
 * Backstage results fill a gap after an outage, and the public view carries
 * no host names or error text.
 */
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import express from 'express'
import pg from 'pg'
import { recordSample, readStatus, createStatusMonitor, deriveProduct, normalizeSample, httpProbe, serviceStatusRoutes,
  backstageResults, ohioProbeResults, statusOrigin, closeSilentIncidents, pruneStatus, STATUS_COMPONENTS, minuteOf } from '../service-status.js'

if (!/test|audit|_ci/.test(process.env.DATABASE_URL || '')) throw new Error('Use an isolated test DATABASE_URL')
/* CI boots server.js on the same database, and its status monitor writes real
   rows every minute: a write between the prune and its assertion failed the
   retention test. The suite therefore runs in its own disposable database, like
   conduct.test.mjs; no monitor can reach its rows. */
const baseUrl = new URL(process.env.DATABASE_URL)
const isolatedDb = `${baseUrl.pathname.slice(1)}_status_${process.pid}_${Date.now()}`.replace(/[^a-z0-9_]/gi, '_').toLowerCase()
const isolatedUrl = new URL(baseUrl); isolatedUrl.pathname = `/${isolatedDb}`
const withAdmin = async sql => {
  const admin = new pg.Client({ connectionString: process.env.DATABASE_URL })
  await admin.connect()
  try { await admin.query(sql) } finally { await admin.end() }
}
await withAdmin(`CREATE DATABASE "${isolatedDb}"`)
execFileSync(process.execPath, [fileURLToPath(new URL('../migrate.js', import.meta.url))], {
  env: { ...process.env, DATABASE_URL: isolatedUrl.href, FOOTPRINT_DATABASE_URL: isolatedUrl.href }, stdio: ['ignore', 'ignore', 'inherit'],
})
const pool = new pg.Pool({ connectionString: isolatedUrl.href, max: 10 })
const MIN = 60_000, DAY = 86_400_000
/* a fixed day far from today */
const BASE = Date.UTC(2031, 0, 15, 12, 0, 0)
const clean = () => Promise.all([
  pool.query('DELETE FROM service_status_samples'), pool.query('DELETE FROM service_status_daily'), pool.query('DELETE FROM service_status_incidents')])

before(clean)
/* no FORCE: pool.end() resolves before its sessions are gone, and killing one fails the
   file. A plain DROP DATABASE waits for them (up to 5 s). */
after(async () => { await pool.end(); await withAdmin(`DROP DATABASE IF EXISTS "${isolatedDb}"`) })

test('a sample is validated: unknown states are no data, reasons are bounded codes', () => {
  assert.equal(normalizeSample(null), null)
  assert.equal(normalizeSample({ state: 'unknown' }), null)
  assert.deepEqual(normalizeSample({ state: 'up', latencyMs: 12.6, reason: 'ignored' }), { state: 'up', latencyMs: 13, reason: null })
  assert.deepEqual(normalizeSample({ state: 'down', reason: 'connect ECONNREFUSED 10.0.0.1:5432' }), { state: 'down', latencyMs: null, reason: null })
  assert.deepEqual(normalizeSample({ state: 'down', reason: 'http_503' }), { state: 'down', latencyMs: null, reason: 'http_503' })
})

test('a product is the worst of its dependencies; a down dependency decides even with missing data', () => {
  const up = { state: 'up' }
  assert.deepEqual(deriveProduct(['website', 'api'], { website: up, api: up }), { state: 'up', latencyMs: null, reason: null })
  assert.deepEqual(deriveProduct(['website', 'api'], { website: up, api: { state: 'degraded' } }), { state: 'degraded', latencyMs: null, reason: 'via_api' })
  assert.deepEqual(deriveProduct(['website', 'market-data'], { website: { state: 'degraded' }, 'market-data': { state: 'down' } }),
    { state: 'down', latencyMs: null, reason: 'via_market_data' })
  assert.equal(deriveProduct(['website', 'api'], { website: up }), null)
  assert.equal(deriveProduct(['website', 'api'], { website: up, api: null }), null)
  assert.deepEqual(deriveProduct(['website', 'api'], { api: { state: 'down' } }).state, 'down')
  for (const c of STATUS_COMPONENTS.filter(c => c.deps)) for (const d of c.deps)
    assert.ok(STATUS_COMPONENTS.some(x => x.id === d && !x.deps), `${c.id} depends on a checked component (${d})`)
})

test('a minute counts once, even when written twice', async () => {
  await clean()
  const minute = new Date(BASE)
  assert.equal(await recordSample(pool, 'api', minute, { state: 'up', latencyMs: 5 }), true)
  assert.equal(await recordSample(pool, 'api', minute, { state: 'down', reason: 'timeout' }), false)
  const { rows: [d] } = await pool.query(`SELECT up_minutes, down_minutes FROM service_status_daily WHERE component='api'`)
  assert.deepEqual(d, { up_minutes: 1, down_minutes: 0 })
  await assert.rejects(recordSample(pool, 'not-a-component', minute, { state: 'up' }))
})

test('incidents open on the first bad minute, keep the worst state and close on the next good one', async () => {
  await clean()
  const at = i => new Date(BASE + i * MIN)
  await recordSample(pool, 'cms', at(0), { state: 'up' })
  await recordSample(pool, 'cms', at(1), { state: 'degraded', reason: 'slow' })
  await recordSample(pool, 'cms', at(2), { state: 'down', reason: 'http_502' })
  await recordSample(pool, 'cms', at(3), { state: 'degraded', reason: 'slow' })
  let { rows } = await pool.query(`SELECT state, started_at, last_seen_at, ended_at FROM service_status_incidents WHERE component='cms'`)
  assert.equal(rows.length, 1)
  assert.equal(rows[0].state, 'down')
  assert.equal(rows[0].started_at.getTime(), at(1).getTime())
  assert.equal(rows[0].last_seen_at.getTime(), at(4).getTime())
  assert.equal(rows[0].ended_at, null)
  await recordSample(pool, 'cms', at(4), { state: 'up' })
  ;({ rows } = await pool.query(`SELECT ended_at FROM service_status_incidents WHERE component='cms'`))
  assert.equal(rows[0].ended_at.getTime(), at(4).getTime())
  /* a new problem is a new incident */
  await recordSample(pool, 'cms', at(10), { state: 'down', reason: 'timeout' })
  assert.equal((await pool.query(`SELECT count(*)::int AS n FROM service_status_incidents WHERE component='cms'`)).rows[0].n, 2)
})

test('an incident whose component goes silent ends at its last observed minute', async () => {
  await clean()
  await recordSample(pool, 'backstage', new Date(BASE), { state: 'down', reason: 'timeout' })
  await closeSilentIncidents(pool, { now: BASE + 10 * MIN })
  assert.equal((await pool.query(`SELECT ended_at FROM service_status_incidents`)).rows[0].ended_at, null)
  await closeSilentIncidents(pool, { now: BASE + 40 * MIN })
  assert.equal((await pool.query(`SELECT ended_at FROM service_status_incidents`)).rows[0].ended_at.getTime(), BASE + MIN)
})

test('the monitor checks components, derives products and imports Backstage results for missed minutes', async () => {
  await clean()
  let clock = BASE + 30_000
  const probes = {
    website: async () => ({ state: 'up', latencyMs: 20 }), api: async () => ({ state: 'up', latencyMs: 2 }),
    database: async () => ({ state: 'up', latencyMs: 1 }), 'market-data': async () => ({ state: 'down', reason: 'no_fresh_prices' }),
    'open-oracle': async () => { throw new Error('boom 10.1.2.3') },
  }
  /* Backstage saw the public site down for the two minutes before this pass;
     each outside checker may only report its own component */
  const backstage = async () => [
    { component: 'public-access', minute: new Date(BASE - 2 * MIN).toISOString(), state: 'down', reason: 'http_502' },
    { component: 'public-access', minute: new Date(BASE - MIN).toISOString(), state: 'down', reason: 'http_502' },
    { component: 'public-access', minute: new Date(BASE).toISOString(), state: 'up', latencyMs: 80 },
    { component: 'website', minute: new Date(BASE).toISOString(), state: 'down' }, /* not an external component: ignored */
    { component: 'public-access', minute: 'yesterday', state: 'down' },
    { component: 'public-access-us', minute: new Date(BASE).toISOString(), state: 'down' }, /* Ohio's component: ignored from Backstage */
  ]
  /* the Ohio probe saw the whole outage too, and a failing checker does not stop the others */
  const ohio = async () => [
    { component: 'public-access-us', minute: new Date(BASE - MIN).toISOString(), state: 'down', reason: 'timeout' },
    { component: 'public-access-us', minute: new Date(BASE).toISOString(), state: 'up', latencyMs: 140 },
    { component: 'public-access', minute: new Date(BASE - 3 * MIN).toISOString(), state: 'down' }, /* Backstage's component: ignored from Ohio */
  ]
  const external = { broken: async () => { throw new Error('nope') }, backstage, ohio }
  const monitor = createStatusMonitor({ pool, probes, external, now: () => clock, log: { warn() {}, error() {} } })
  const samples = await monitor.pass()
  assert.equal(samples['open-oracle'].state, 'down')
  assert.equal(samples['open-oracle'].reason, 'check_failed')
  assert.equal(samples['prop-terminal'].state, 'down')
  assert.equal(samples['prop-terminal'].reason, 'via_market_data')
  assert.equal(samples.tools.state, 'up')
  assert.equal(samples.notifications, undefined, 'a component this process does not check has no sample')
  assert.equal(samples.checkout.state, 'up')
  assert.equal(samples['perpetual-terminal'].state, 'down')
  const rows = (await pool.query(`SELECT component, state, source FROM service_status_samples ORDER BY component, minute`)).rows
  assert.deepEqual(rows.filter(r => r.component === 'public-access').map(r => r.state), ['down', 'down', 'up'])
  assert.ok(rows.filter(r => r.component === 'public-access').every(r => r.source === 'external'))
  assert.deepEqual(rows.filter(r => r.component === 'public-access-us').map(r => r.state), ['down', 'up'])
  assert.ok(rows.filter(r => r.component === 'public-access-us').every(r => r.source === 'external'))
  assert.equal(rows.find(r => r.component === 'website').source, 'internal')
  const incident = (await pool.query(`SELECT started_at, ended_at FROM service_status_incidents WHERE component='public-access'`)).rows[0]
  assert.equal(incident.started_at.getTime(), BASE - 2 * MIN)
  assert.equal(incident.ended_at.getTime(), BASE)
  /* the same external results on the next pass change nothing */
  clock += MIN
  await monitor.pass()
  assert.equal((await pool.query(`SELECT count(*)::int AS n FROM service_status_samples WHERE component='public-access'`)).rows[0].n, 3)
})

test('the public view: uptime over measured minutes, coverage beside it, 90 days of bars, no details', async () => {
  await clean()
  const day = Date.UTC(2031, 0, 15)
  const now = day + 2 * 60 * MIN /* 02:00 UTC: 120 minutes elapsed today */
  for (let i = 0; i < 3; i++) await recordSample(pool, 'website', new Date(day - DAY + i * MIN), { state: 'degraded', reason: 'slow' })
  for (let i = 0; i < 100; i++) await recordSample(pool, 'website', new Date(day + i * MIN), { state: i < 90 ? 'up' : 'down', reason: 'http_503' })
  const view = await readStatus(pool, { now, monitored: new Set(['website', 'api']) })
  const website = view.groups.flatMap(g => g.components).find(c => c.id === 'website')
  const api = view.groups.flatMap(g => g.components).find(c => c.id === 'api')
  assert.equal(website.monitored, true)
  assert.equal(view.groups.flatMap(g => g.components).find(c => c.id === 'cms').monitored, false)
  assert.equal(website.state, 'unknown', 'the last row is older than ten minutes')
  /* the last 24 hours end before yesterday's three degraded minutes */
  assert.equal(website.uptime.h24.uptimePct, 90)
  assert.equal(website.uptime.h24.downMinutes, 10)
  assert.equal(website.uptime.h24.coveragePct, Math.round(100 / 1440 * 100_000) / 1000)
  assert.equal(website.uptime.d7.uptimePct, 90.291) /* (90 up + 3 degraded) / 103 measured */
  assert.equal(website.uptime.d7.coveragePct, Math.round(103 / (120 + 6 * 1440) * 100_000) / 1000)
  assert.equal(website.days.length, 90)
  assert.deepEqual(website.days.at(-1), { date: '2031-01-15', up: 90, degraded: 0, down: 10 })
  assert.deepEqual(website.days.at(-2), { date: '2031-01-14', up: 0, degraded: 3, down: 0 })
  assert.equal(api.uptime.d90.uptimePct, null, 'no measured minute: no uptime figure, not 100 %')
  assert.equal(api.uptime.d90.coveragePct, 0)
  assert.equal(view.incidents.length, 2)
  assert.ok(view.incidents.every(i => i.component === 'website'))
  assert.equal(view.incidents[0].durationMinutes, 10)
  assert.equal(view.incidents[0].ongoing, true)
  assert.equal(view.incidents[1].durationMinutes, 3, 'a day without data ends the incident at its last observed minute')
  const live = await readStatus(pool, { now: day + 100 * MIN })
  assert.equal(live.groups.flatMap(g => g.components).find(c => c.id === 'website').state, 'down')
  assert.equal(live.overall, 'down')
  assert.doesNotMatch(JSON.stringify(view), /127\.0\.0\.1|https?:\/\/|ECONN|Error/)
})

test('the public view: 24 hourly bars and the last 60 minutes with response times', async () => {
  await clean()
  const now = Date.UTC(2031, 0, 15, 12, 30, 20) /* 12:30:20 UTC */
  const at = m => new Date(Date.UTC(2031, 0, 15, 12, 30) - m * MIN)
  await recordSample(pool, 'api', at(0), { state: 'up', latencyMs: 40 })
  await recordSample(pool, 'api', at(1), { state: 'degraded', latencyMs: 3500, reason: 'slow' })
  await recordSample(pool, 'api', at(2), { state: 'down', reason: 'timeout' })
  await recordSample(pool, 'api', at(59), { state: 'up', latencyMs: 12 })
  await recordSample(pool, 'api', at(60), { state: 'up', latencyMs: 99 }) /* 61 minutes ago: outside the hour */
  await recordSample(pool, 'api', new Date(Date.UTC(2031, 0, 14, 13, 5)), { state: 'down', reason: 'timeout' }) /* first hourly bar */
  await recordSample(pool, 'api', new Date(Date.UTC(2031, 0, 14, 12, 59)), { state: 'down', reason: 'timeout' }) /* 24 h + 1 min ago */
  const api = (await readStatus(pool, { now })).groups.flatMap(g => g.components).find(c => c.id === 'api')
  assert.equal(api.hours.length, 24)
  assert.equal(api.hours[0].hour, '2031-01-14T13:00:00.000Z')
  assert.deepEqual(api.hours[0], { hour: '2031-01-14T13:00:00.000Z', up: 0, degraded: 0, down: 1 })
  assert.deepEqual(api.hours[23], { hour: '2031-01-15T12:00:00.000Z', up: 1, degraded: 1, down: 1 })
  assert.equal(api.hours[22].up, 2, 'the 11:30 and 11:31 minutes are in the 11:00 bar')
  assert.equal(api.recent.from, '2031-01-15T11:31:00.000Z')
  assert.equal(api.recent.states.length, 60)
  assert.equal(api.recent.states, 'u' + '-'.repeat(56) + 'xdu')
  assert.equal(api.recent.latencyMs.length, 60)
  assert.deepEqual(api.recent.latencyMs.slice(-3), [null, 3500, 40])
  assert.equal(api.recent.latencyMs[0], 12)
  const cms = (await readStatus(pool, { now })).groups.flatMap(g => g.components).find(c => c.id === 'cms')
  assert.equal(cms.recent.states, '-'.repeat(60))
  assert.ok(cms.hours.every(h => h.up + h.degraded + h.down === 0))
})

test('GET /api/status serves the view and caches it for 30 seconds', async t => {
  await clean()
  let clock = Date.now()
  await recordSample(pool, 'api', minuteOf(clock), { state: 'up', latencyMs: 3 })
  const app = express()
  app.use(serviceStatusRoutes({ Router: express.Router, pool, limit: () => (req, res, next) => next(), monitored: () => new Set(['api']), now: () => clock }))
  const server = await new Promise(r => { const s = app.listen(0, '127.0.0.1', () => r(s)) })
  t.after(() => server.close())
  const url = `http://127.0.0.1:${server.address().port}/api/status`
  const first = await fetch(url)
  assert.equal(first.status, 200)
  assert.equal(first.headers.get('cache-control'), 'public, max-age=30')
  const body = await first.json()
  assert.equal(body.overall, 'up')
  assert.equal(body.groups.map(g => g.id).join(), 'products,platform,data')
  await recordSample(pool, 'website', minuteOf(clock), { state: 'down', reason: 'timeout' })
  assert.equal((await (await fetch(url)).json()).overall, 'up', 'cached')
  clock += 31_000
  assert.equal((await (await fetch(url)).json()).overall, 'down')
})

test('retention removes old minute rows and old daily counts', async () => {
  await clean()
  const now = BASE
  await recordSample(pool, 'api', new Date(now - 49 * 3600_000), { state: 'up' })
  await recordSample(pool, 'api', new Date(now - 47 * 3600_000), { state: 'up' })
  await pool.query(`INSERT INTO service_status_daily (component, day, up_minutes) VALUES ('api', '2029-01-01', 5)`)
  await pruneStatus(pool, { now })
  assert.equal((await pool.query(`SELECT count(*)::int AS n FROM service_status_samples`)).rows[0].n, 1)
  assert.equal((await pool.query(`SELECT count(*)::int AS n FROM service_status_daily WHERE day < '2030-01-01'`)).rows[0].n, 0)
})

test('probes: 2xx is up, slow is degraded, other statuses and failures are down with a code', async t => {
  let delay = 0, status = 200
  const server = createServer((req, res) => setTimeout(() => res.writeHead(status).end('x'), delay))
  await new Promise(r => server.listen(0, '127.0.0.1', r))
  t.after(() => server.close())
  const url = `http://127.0.0.1:${server.address().port}/health`
  assert.equal((await httpProbe(url)).state, 'up')
  status = 503
  assert.deepEqual({ ...(await httpProbe(url)), latencyMs: 0 }, { state: 'down', latencyMs: 0, reason: 'http_503' })
  status = 301
  assert.equal((await httpProbe(url)).reason, 'http_301', 'a redirect is not followed')
  status = 200; delay = 300
  assert.equal((await httpProbe(url, { timeoutMs: 100 })).reason, 'timeout')
  let clock = 0
  const slow = await httpProbe(url, { now: () => (clock += 4000) })
  assert.equal(slow.state, 'degraded')
  assert.equal((await httpProbe('http://127.0.0.1:9/health')).reason, 'unreachable')
})

test('Backstage results are read with the service token; origins must be bare https', async t => {
  const seen = []
  const server = createServer((req, res) => { seen.push(req.headers.authorization); res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ probes: [{ component: 'public-access' }] })) })
  await new Promise(r => server.listen(0, '127.0.0.1', r))
  t.after(() => server.close())
  const read = backstageResults({ origin: `http://127.0.0.1:${server.address().port}`, token: 't'.repeat(32) })
  assert.deepEqual(await read(), [{ component: 'public-access' }])
  assert.deepEqual(seen, [`Bearer ${'t'.repeat(32)}`])
  assert.equal(backstageResults({ origin: null, token: 'x' }), null)
  assert.equal(backstageResults({ origin: 'https://b.example', token: null }), null)
  assert.equal(statusOrigin('https://backstage.example.com', 'X'), 'https://backstage.example.com')
  assert.equal(statusOrigin('', 'X'), null)
  for (const bad of ['http://backstage.example.com', 'https://u:p@b.example.com', 'https://b.example.com/path'])
    assert.throws(() => statusOrigin(bad, 'X'))
})

test('the Ohio probe is read over https from its Render host name with its own token', async () => {
  const seen = []
  const fetchImpl = async (url, init) => { seen.push([String(url), init.headers.Authorization, init.redirect]); return new Response(JSON.stringify({ probes: [{ component: 'public-access-us' }] })) }
  const read = ohioProbeResults({ host: 'openfund-status-probe.onrender.com', token: 'p'.repeat(48), fetchImpl })
  assert.deepEqual(await read(), [{ component: 'public-access-us' }])
  assert.deepEqual(seen, [['https://openfund-status-probe.onrender.com/probes', `Bearer ${'p'.repeat(48)}`, 'error']])
  const failing = ohioProbeResults({ host: 'probe.example.com', token: 'p'.repeat(48), fetchImpl: async () => new Response('', { status: 503 }) })
  await assert.rejects(failing(), /ohio_probe_503/)
  assert.equal(ohioProbeResults({ host: null, token: 'x' }), null)
  assert.equal(ohioProbeResults({ host: 'probe.example.com', token: null }), null)
  for (const bad of ['https://probe.example.com', 'probe.example.com/path', 'user@probe.example.com', 'localhost'])
    assert.throws(() => ohioProbeResults({ host: bad, token: 'x' }), /host name/, bad)
})

test('the public view names where each outside check runs', async () => {
  await clean()
  const view = await readStatus(pool, { now: BASE })
  const all = view.groups.flatMap(g => g.components)
  assert.equal(all.find(c => c.id === 'public-access').checkedFrom, 'backstage')
  assert.equal(all.find(c => c.id === 'public-access-us').checkedFrom, 'ohio')
  assert.equal(all.find(c => c.id === 'website').checkedFrom, 'openfund')
})

test('external replay splits silent intervals and remains idempotent', async () => {
  await clean()
  const monitor = createStatusMonitor({ pool, probes: {}, now: () => BASE, external: {
    backstage: async () => [0, 60].map(age => ({
      component: 'public-access', state: 'down', minute: new Date(BASE - age * MIN).toISOString(),
    })),
  } })
  await monitor.pass()
  await monitor.pass()
  const { rows } = await pool.query('SELECT started_at, ended_at FROM service_status_incidents ORDER BY started_at')
  assert.deepEqual(rows, [
    { started_at: new Date(BASE - 60 * MIN), ended_at: new Date(BASE - 59 * MIN) },
    { started_at: new Date(BASE), ended_at: null },
  ])
})

test('stop cancels startup and aligned probes, including across a restart', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let passes = 0
  const monitor = createStatusMonitor({ pool, probes: {}, now: () => { passes++; return BASE } })
  monitor.start()
  await monitor.stop()
  t.mock.timers.tick(65000)
  assert.equal(passes, 1) // only the initial alignment read the clock
  monitor.start()
  t.mock.timers.tick(5000)
  await monitor.stop()
  assert.equal(passes, 3)
})
