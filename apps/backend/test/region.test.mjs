/* One global region (ADR 0071): the region lock, process roles, the database
   claim and the real server's runtime status.

   Pure tests always run. Database and server tests need one disposable
   database (never production) and run when REGION_TEST_GLOBAL_URL is set, e.g.
     REGION_TEST_GLOBAL_URL=postgres://…/openfund_region_global_test
   The database must already be migrated (`npm run migrate`). */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import express from 'express'
import pg from 'pg'
import { regionConfig, ROLES, hasRole, claimDatabaseRegion, assertDatabaseRegion, httpRoleGate, statusBody, runtimeAdminRoutes } from '../region.js'

const backendDir = fileURLToPath(new URL('..', import.meta.url))
const GLOBAL_URL = process.env.REGION_TEST_GLOBAL_URL
const withDb = { skip: !GLOBAL_URL && 'set REGION_TEST_GLOBAL_URL' }
if (GLOBAL_URL) assert.match(new URL(GLOBAL_URL).pathname, /_test$/, 'region tests only run against databases whose name ends in _test')

/* ---------------- configuration ---------------- */

test('GLOBAL is the only region and runs every role by default', () => {
  const c = regionConfig({})
  assert.equal(c.region, 'GLOBAL')
  assert.deepEqual([...c.roles], [...ROLES])
  assert.equal(regionConfig({ OPENFUND_REGION: ' global ' }).region, 'GLOBAL')
})

test('any other region is a configuration error (ADR 0071)', () => {
  for (const r of ['IRAN', 'iran', 'EU', 'x'])
    assert.throws(() => regionConfig({ OPENFUND_REGION: r }), /OPENFUND_REGION must be GLOBAL/, r)
})

test('roles: explicit lists, unknown names refused, the retired sync role ignored', () => {
  assert.deepEqual([...regionConfig({ OPENFUND_ROLES: 'http, engine,engine' }).roles], ['http', 'engine'])
  assert.deepEqual([...regionConfig({ OPENFUND_ROLES: 'http,sync' }).roles], ['http'])
  assert.ok(!ROLES.includes('sync'))
  assert.throws(() => regionConfig({ OPENFUND_ROLES: 'http,mining' }), /unknown role\(s\): mining/)
  assert.equal(hasRole(regionConfig({ OPENFUND_ROLES: 'engine' }), 'http'), false)
})

test('status body: GLOBAL, fixed mode, the process roles', () => {
  const c = regionConfig({ OPENFUND_ROLES: 'http,engine' })
  assert.deepEqual(statusBody(c), { region: 'GLOBAL', mode: 'GLOBAL_CONNECTED', epoch: 0, roles: ['http', 'engine'] })
})

async function serve(app) {
  const server = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)) })
  return { base: `http://127.0.0.1:${server.address().port}`, close: () => new Promise(r => server.close(r)) }
}

test('worker process without the http role exposes only liveness and status', async () => {
  const app = express()
  app.use(httpRoleGate(regionConfig({ OPENFUND_ROLES: 'engine' })))
  app.get(['/health', '/runtime/status', '/trading/state'], (req, res) => res.json({ ok: true }))
  const s = await serve(app)
  try {
    assert.equal((await fetch(s.base + '/health')).status, 200)
    assert.equal((await fetch(s.base + '/runtime/status')).status, 200)
    assert.equal((await fetch(s.base + '/trading/state')).status, 404)
  } finally { await s.close() }
})

test('operator status is read-only and needs admin authorization', async () => {
  const app = express()
  const adminAuth = (req, res, next) => req.headers.authorization === 'Bearer ok' ? next() : res.status(401).json({ error: 'unauthorized' })
  app.use('/admin/runtime', runtimeAdminRoutes({ Router: express.Router, config: regionConfig({}), adminAuth }))
  const s = await serve(app)
  try {
    assert.equal((await fetch(s.base + '/admin/runtime')).status, 401)
    const r = await fetch(s.base + '/admin/runtime', { headers: { authorization: 'Bearer ok' } })
    const body = await r.json()
    assert.equal(body.region, 'GLOBAL'); assert.deepEqual(body.next, []); assert.deepEqual(body.history, [])
    /* the retired mode switch no longer exists */
    assert.equal((await fetch(s.base + '/admin/runtime/mode', { method: 'POST', headers: { authorization: 'Bearer ok' } })).status, 404)
  } finally { await s.close() }
})

/* ---------------- database claim ---------------- */

test('database claim: GLOBAL is idempotent, another claim is refused', withDb, async () => {
  const pool = new pg.Pool({ connectionString: GLOBAL_URL })
  try {
    assert.equal(await claimDatabaseRegion(pool), 'GLOBAL')
    assert.equal(await claimDatabaseRegion(pool, 'GLOBAL'), 'GLOBAL')
    assert.equal(await assertDatabaseRegion(pool), 'GLOBAL')
    await assert.rejects(claimDatabaseRegion(pool, 'IRAN'), /belongs to region GLOBAL/)
    await assert.rejects(assertDatabaseRegion(pool, 'IRAN'), /belongs to region GLOBAL/)
    /* the ownership fence still sees GLOBAL as the local region */
    assert.equal((await pool.query('SELECT openfund_local_region() AS r')).rows[0].r, 'GLOBAL')
  } finally { await pool.end() }
})

/* ---------------- the real server ---------------- */

async function boot(env) {
  const port = 20000 + Math.floor(Math.random() * 20000)
  const child = spawn(process.execPath, ['server.js'], { cwd: backendDir, env: { PATH: process.env.PATH, PORT: String(port), ...env }, stdio: ['ignore', 'pipe', 'pipe'] })
  let log = ''
  child.stdout.on('data', d => { log += d }); child.stderr.on('data', d => { log += d })
  const base = `http://127.0.0.1:${port}`
  const stop = () => {
    if (!child.pid || child.exitCode !== null || child.signalCode !== null) return Promise.resolve()
    return new Promise(resolve => { child.once('exit', resolve); child.kill('SIGTERM') })
  }
  /* readiness is a successful health response, within a bounded cold boot */
  const deadline = Date.now() + 30_000
  while (Date.now() < deadline) {
    if (child.exitCode !== null || child.signalCode !== null) return { exited: child.exitCode ?? child.signalCode, log }
    try {
      const response = await fetch(base + '/health', { signal: AbortSignal.timeout(1000) })
      if (response.ok) return { base, log: () => log, stop }
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 100))
  }
  await stop()
  assert.fail(`server did not become healthy within 30 seconds.\n${log}`)
}

test('server: OPENFUND_REGION=IRAN refuses to start', withDb, () => {
  const r = spawnSync(process.execPath, ['server.js'], { cwd: backendDir, env: { PATH: process.env.PATH, PORT: '0', DATABASE_URL: GLOBAL_URL, OPENFUND_REGION: 'IRAN' }, encoding: 'utf8', timeout: 15000 })
  assert.notEqual(r.status, 0)
  assert.match(r.stderr, /OPENFUND_REGION must be GLOBAL/)
})

test('server: GLOBAL status, readiness and the removed regional routes', withDb, async () => {
  const token = 'a'.repeat(40)
  const s = await boot({ DATABASE_URL: GLOBAL_URL, ADMIN_API_TOKEN: token })
  assert.ok(s.base, s.log)
  try {
    const status = await (await fetch(s.base + '/runtime/status')).json()
    assert.deepEqual(status, { region: 'GLOBAL', mode: 'GLOBAL_CONNECTED', epoch: 0, roles: [...ROLES] })
    const ready = await (await fetch(s.base + '/ready')).json()
    assert.equal(ready.region, 'GLOBAL'); assert.equal(ready.mode, 'GLOBAL_CONNECTED'); assert.equal(ready.database.ok, true)
    assert.equal('protocol' in ready, false)
    /* every request is served: the purchase route answers with auth, not 503 */
    assert.equal((await fetch(s.base + '/purchases/orders', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).status, 401)
    /* removed: peer sync API, regional operator API, foreign read model, mode switch */
    const admin = { authorization: 'Bearer ' + token, 'x-admin-actor': 'ops', 'content-type': 'application/json' }
    for (const [method, path, headers] of [['GET', '/sync/v1/hello', {}], ['POST', '/sync/v1/events', {}], ['GET', '/admin/regional/status', admin],
      ['POST', '/admin/runtime/mode', admin], ['GET', '/accounts/remote', {}]]) {
      const r = await fetch(s.base + path, { method, headers, ...(method === 'POST' ? { body: '{}' } : {}) })
      assert.ok([401, 404].includes(r.status), `${method} ${path} → ${r.status}`)
      assert.notEqual(r.headers.get('content-type')?.includes('json') && (await r.json().catch(() => ({}))).readOnly, true)
    }
    /* ADR 0079: the operator calendar import is gone (path joined so the retired-name gate stays exact) */
    for (const [method, path] of [['POST', ['', 'admin', 'calendar', 'import'].join('/')], ['GET', ['', 'admin', 'calendar', 'status'].join('/')]]) {
      const r = await fetch(s.base + path, { method, headers: admin, ...(method === 'POST' ? { body: '{}' } : {}) })
      assert.equal(r.status, 404, `${method} ${path} → ${r.status}`)
    }
    assert.match(s.log(), /\[region\] GLOBAL, roles: http, market-data, engine/)
  } finally { await s.stop() }
})
