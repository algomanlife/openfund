import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer, request } from 'node:http'
import { randomBytes } from 'node:crypto'
import { createSiteProbe, PROBE_HISTORY } from '../../../packages/status-probe/index.mjs'
import { createProbeServer, configFromEnv, probeTarget, COMPONENT } from '../server.js'

const open = server => new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${server.address().port}`)))
const get = (url, auth) => new Promise((resolve, reject) => request(url, { headers: auth ? { Authorization: auth } : {} }, async res => {
  const parts = []; for await (const p of res) parts.push(p)
  resolve({ status: res.statusCode, headers: res.headers, body: JSON.parse(Buffer.concat(parts).toString() || '{}') })
}).on('error', reject).end())

test('the configuration needs a bare https target and a long service token', () => {
  assert.equal(probeTarget('https://openfi.cloud'), 'https://openfi.cloud')
  assert.equal(probeTarget('http://127.0.0.1:8080'), 'http://127.0.0.1:8080')
  for (const bad of ['http://openfi.cloud', 'https://openfi.cloud/health', 'https://user:pass@openfi.cloud', 'https://openfi.cloud/?a=1'])
    assert.throws(() => probeTarget(bad), /bare https origin/, bad)
  assert.throws(() => configFromEnv({ STATUS_PROBE_TARGET: 'https://openfi.cloud', STATUS_PROBE_TOKEN: 'short' }), /at least 32/)
  assert.throws(() => configFromEnv({ STATUS_PROBE_TOKEN: 'x'.repeat(32) }), /STATUS_PROBE_TARGET is required/)
  assert.deepEqual(configFromEnv({ STATUS_PROBE_TARGET: 'https://openfi.cloud/', STATUS_PROBE_TOKEN: 'x'.repeat(32), PORT: '9000' }),
    { target: 'https://openfi.cloud', token: 'x'.repeat(32), port: 9000 })
})

test('the probe measures the site from outside: operational, slow, down, unreachable', async t => {
  let status = 200, clock = Date.UTC(2031, 0, 1), delay = 0
  const site = createServer((req, res) => { clock += delay; res.writeHead(req.url === '/health' ? status : 404).end('{}') })
  const target = await open(site)
  t.after(() => site.close())
  const probe = createSiteProbe({ target, component: COMPONENT, now: () => clock })
  assert.deepEqual(await probe.check(), { state: 'up', latencyMs: 0 })
  delay = 3500
  assert.deepEqual(await probe.check(), { state: 'degraded', latencyMs: 3500, reason: 'slow' })
  delay = 0; status = 502
  assert.deepEqual(await probe.check(), { state: 'down', latencyMs: 0, reason: 'http_502' })
  assert.equal(probe.results().length, 1, 'one result per minute: the last check of a minute wins')
  const gone = createSiteProbe({ target: 'http://127.0.0.1:9', component: COMPONENT, now: () => clock })
  assert.deepEqual(await gone.check(), { state: 'down', latencyMs: null, reason: 'unreachable' })
  for (let i = 0; i < PROBE_HISTORY + 5; i++) { clock += 60_000; await probe.check() }
  assert.equal(probe.results().length, PROBE_HISTORY, 'the last 24 hours are kept')
  assert.ok(probe.results().every(r => r.component === COMPONENT && /^\d{4}-\d\d-\d\dT\d\d:\d\d:00\.000Z$/.test(r.minute)))
})

test('results are served only with the service token; nothing else is exposed', async t => {
  const site = createServer((req, res) => res.writeHead(200).end('{}'))
  const target = await open(site)
  t.after(() => site.close())
  const token = randomBytes(32).toString('hex')
  const probe = createSiteProbe({ target, component: COMPONENT })
  await probe.check()
  const server = createProbeServer({ token }, { probe })
  const local = await open(server)
  t.after(() => server.close())
  const health = await get(local + '/health')
  assert.equal(health.status, 200)
  assert.deepEqual(health.body, { ok: true })
  assert.equal(health.headers['cache-control'], 'no-store')
  assert.equal((await get(local + '/probes')).status, 404)
  assert.equal((await get(local + '/probes', 'Bearer ' + 'x'.repeat(64))).status, 404)
  assert.equal((await get(local + '/', 'Bearer ' + token)).status, 404)
  const ok = await get(local + '/probes', 'Bearer ' + token)
  assert.equal(ok.status, 200)
  assert.equal(ok.body.probes.length, 1)
  assert.equal(ok.body.probes[0].component, COMPONENT)
  assert.doesNotMatch(JSON.stringify(ok.body), /127\.0\.0\.1|http:/, 'the target address is never returned')
})
