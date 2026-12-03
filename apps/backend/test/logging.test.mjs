/* OPS N5: structured, redacted logs; request ids; pool saturation; one database
 * check shared by /health and /ready. No database or network needed. */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import express from 'express'
import { redact, log, errorFields, requestContext, poolHealth, checkDatabase } from '../logger.js'
import { metricsSnapshot } from '../observability.js'

test('N5 secrets never reach a log line: by field name and by value shape', () => {
  const lines = []
  log('error', 'probe', {
    password: 'hunter2', apiKey: 'k', authorization: 'Bearer abc', nested: { privateKey: '0x' + '1'.repeat(64), cookie: 'sid=1' },
    message: 'connect postgres://app:S3cret@db.internal:5432/openfund failed; Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.c2lnbmF0dXJlc2ln and 0x' + 'ab'.repeat(32),
    wallet: '0x' + 'a'.repeat(40), count: 3,
  }, l => lines.push(l))
  const out = JSON.parse(lines[0])
  for (const k of ['password', 'apiKey', 'authorization']) assert.equal(out[k], '[redacted]', k)
  assert.equal(out.nested.privateKey, '[redacted]'); assert.equal(out.nested.cookie, '[redacted]')
  for (const leak of ['hunter2', 'S3cret', 'eyJhbGciOiJIUzI1NiJ9', 'ab'.repeat(32)]) assert.ok(!lines[0].includes(leak), leak)
  assert.equal(out.wallet, '0x' + 'a'.repeat(40), 'a public address is not a secret')
  assert.equal(out.count, 3); assert.equal(out.level, 'error'); assert.equal(out.event, 'probe'); assert.ok(Date.parse(out.ts))
  assert.equal(redact('x'.repeat(5000)).length, 2000, 'bounded')
})

test('N5 an error is logged by code, constraint and status, never by its query values', () => {
  const pgError = Object.assign(new Error('duplicate key value violates unique constraint'), { code: '23505', constraint: 'users_wallet_key', detail: 'Key (wallet)=(0xabc) already exists.' })
  const f = errorFields(pgError)
  assert.deepEqual(Object.keys(f).sort(), ['constraint', 'error', 'message'])
  assert.ok(!JSON.stringify(f).includes('0xabc'))
})

test('N5 request ids: a well-formed incoming id is kept, anything else is replaced; 5xx and slow requests are logged without the query', async () => {
  const lines = []
  const app = express()
  app.use(requestContext({ slowMs: 50, write: l => lines.push(l) }))
  app.get('/ok', (req, res) => res.json({ id: req.id }))
  app.get('/boom', (req, res) => res.status(500).json({ id: req.id }))
  app.get('/slow', (req, res) => setTimeout(() => res.json({ id: req.id }), 80))
  const server = app.listen(0); await new Promise(r => server.once('listening', r))
  const base = `http://127.0.0.1:${server.address().port}`
  try {
    const kept = await fetch(base + '/ok', { headers: { 'x-request-id': 'trace-12345678' } })
    assert.equal(kept.headers.get('x-request-id'), 'trace-12345678'); assert.equal((await kept.json()).id, 'trace-12345678')
    const replaced = await fetch(base + '/ok', { headers: { 'x-request-id': 'bad id <script>' } })
    assert.match(replaced.headers.get('x-request-id'), /^[0-9a-f-]{36}$/)
    assert.equal(lines.length, 0, 'a fast 200 writes nothing')
    const boom = await fetch(base + '/boom?wallet=0xprivate&token=t')
    await fetch(base + '/slow')
    await new Promise(r => setTimeout(r, 20))
    const [err, slow] = lines.map(l => JSON.parse(l))
    assert.deepEqual([err.event, err.status, err.path, err.requestId], ['http_server_error', 500, '/boom', boom.headers.get('x-request-id')])
    assert.ok(!lines[0].includes('0xprivate') && !lines[0].includes('token=t'), 'no query string')
    assert.equal(slow.event, 'http_slow_request'); assert.ok(slow.ms >= 50)
  } finally { server.close() }
})

test('N5 pool saturation: requests waiting with every connection in use raise db_pool_saturated', () => {
  const healthy = poolHealth({ totalCount: 4, idleCount: 2, waitingCount: 0, options: { max: 10 } })
  assert.deepEqual(healthy, { max: 10, total: 4, idle: 2, inUse: 2, waiting: 0, saturated: false })
  const full = poolHealth({ totalCount: 10, idleCount: 0, waitingCount: 7, options: { max: 10 } })
  assert.equal(full.saturated, true)
  assert.ok(!metricsSnapshot({ pools: { api: healthy } }).alerts.includes('db_pool_saturated'))
  const m = metricsSnapshot({ pools: { api: full, loop: healthy } })
  assert.ok(m.alerts.includes('db_pool_saturated')); assert.equal(m.pools.api.waiting, 7)
})

test('N5 the database check is bounded in time', async () => {
  assert.deepEqual(await checkDatabase({ query: async () => ({}) }), { ok: true })
  assert.deepEqual(await checkDatabase({ query: () => new Promise(() => {}) }, 30), { ok: false, reason: 'database_timeout' })
  assert.deepEqual(await checkDatabase({ query: async () => { throw new Error('ECONNREFUSED') } }), { ok: false, reason: 'database_unreachable' })
})

test('N5 /health and /ready share one database check; /live is process-only', () => {
  const src = readFileSync(new URL('../server.js', import.meta.url), 'utf8')
  const health = src.slice(src.indexOf("app.get('/health'"), src.indexOf("app.get('/live'"))
  assert.match(health, /checkDatabase\(pool\)/)
  const ready = src.slice(src.indexOf('async function readiness()'), src.indexOf("app.get('/ready'"))
  assert.match(ready, /checkDatabase\(pool\)/); assert.match(ready, /poolHealth\(pool\)/)
  assert.match(src, /app\.get\('\/live', \(req, res\) => res\.set\('Cache-Control', 'no-store'\)\.json\(\{ ok: true/)
  assert.doesNotMatch(src.slice(src.indexOf('app.use((err, req, res, next)')), /console\.error\(err\)/, 'errors are logged structured, not dumped')
})
