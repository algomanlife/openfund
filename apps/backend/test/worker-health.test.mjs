/* OPS N4: stopped workers and stale queues are detected from what each worker
 * records. Isolated, migrated test DATABASE_URL; every row is synthetic and the
 * suite runs inside one transaction that is rolled back. */
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import pg from 'pg'
import { workerHealth, workerAlerts, WORKER_LIMITS } from '../worker-health.js'

const runDb = /test|_ci|audit/.test(process.env.DATABASE_URL || '')
let client
before(async () => {
  if (!runDb) return
  client = new pg.Client({ connectionString: process.env.DATABASE_URL }); await client.connect()
  await client.query('BEGIN')
  for (const t of ['payment_monitor_cursors', 'notification_relay_state', 'informational_calendar_cache', 'chain_records']) await client.query(`DELETE FROM ${t}`)
})
after(async () => { if (client) { await client.query('ROLLBACK'); await client.end() } })
const skip = !runDb && 'needs an isolated test DATABASE_URL'
const byWorker = rows => Object.fromEntries(rows.map(r => [r.worker, r]))
const ago = m => `now() - interval '${m} minutes'`

test('N4 nothing ever reported: every worker is unknown or idle, and no alert fires for idle', { skip }, async () => {
  const w = byWorker(await workerHealth(client))
  assert.equal(w.payment_watcher.state, 'unknown')
  assert.equal(w.notification_relay.state, 'unknown')
  assert.equal(w.calendar.state, 'unknown')
  assert.equal(w.chain_records.state, 'idle')
  assert.deepEqual(workerAlerts(Object.values(w)), [])
})

test('N4 recent activity everywhere: running', { skip }, async () => {
  await client.query(`INSERT INTO payment_monitor_cursors (chain_id, receiver, token_address, last_success_at) VALUES (421614,'0xr','0xt',${ago(1)})`)
  await client.query(`INSERT INTO notification_relay_state (relay, last_event, updated_at) VALUES ('challenge_events', (SELECT COALESCE(max(id), 0) FROM challenge_events), ${ago(1)})`) /* other suites' events in the shared test DB are not backlog */
  await client.query(`INSERT INTO informational_calendar_cache (provider_key, payload, fetched_at) VALUES ($1, '{}', ${ago(10)})`, ['a'.repeat(64)])
  await client.query(`INSERT INTO chain_records (record_key, kind, payload, created_at) VALUES ('n4-1','trade','{}',${ago(1)})`)
  const w = byWorker(await workerHealth(client))
  for (const name of ['payment_watcher', 'notification_relay', 'calendar', 'chain_records']) assert.equal(w[name].state, 'running', name)
  assert.equal(w.chain_records.due, 1)
})

test('N4 a stopped worker is stale and a queue that does not drain is stalled; each raises its alert', { skip }, async () => {
  await client.query(`UPDATE payment_monitor_cursors SET last_success_at = ${ago(20)}`)
  await client.query(`UPDATE notification_relay_state SET updated_at = ${ago(10)}`)
  await client.query(`UPDATE informational_calendar_cache SET fetched_at = ${ago(60)}`)
  await client.query(`UPDATE chain_records SET created_at = ${ago(30)}`)
  await client.query(`INSERT INTO chain_records (record_key, kind, payload, status, confirmed_at) VALUES ('n4-old','trade','{}','confirmed',${ago(40)})`)
  const rows = await workerHealth(client)
  const w = byWorker(rows)
  assert.equal(w.payment_watcher.state, 'stale')
  assert.equal(w.notification_relay.state, 'stale', 'no backlog: stopped but nothing waiting')
  assert.equal(w.calendar.state, 'stale')
  assert.equal(w.chain_records.state, 'stalled')
  assert.deepEqual(workerAlerts(rows).sort(), ['calendar_stale', 'chain_records_stalled', 'notification_relay_stale', 'payment_watcher_stale'])
})

test('N4 a watcher error newer than its last success is stale even when recent', { skip }, async () => {
  await client.query(`UPDATE payment_monitor_cursors SET last_success_at = ${ago(2)}, last_error_at = ${ago(1)}, last_error = 'rpc'`)
  assert.equal(byWorker(await workerHealth(client)).payment_watcher.state, 'stale')
})

test('N4 records waiting for an unset contract are not due work', { skip }, async () => {
  await client.query(`DELETE FROM chain_records`)
  await client.query(`INSERT INTO chain_records (record_key, kind, payload, created_at) VALUES ('n4-acct','account','{}',${ago(120)})`)
  const r = byWorker(await workerHealth(client, { kinds: ['certificate', 'certificate_status', 'trade'] })).chain_records
  assert.equal(r.state, 'idle'); assert.equal(r.waitingForContract, 1)
})

test('N4 limits are several worker intervals', () => {
  assert.ok(WORKER_LIMITS.paymentWatcherMs >= 30 * 30_000)
  assert.ok(WORKER_LIMITS.notificationRelayMs >= 10 * 30_000)
  assert.ok(WORKER_LIMITS.calendarMs >= 3 * 900_000)
})

test('failed engine passes preserve the last success and prune expired idle timers on recovery', async () => {
  const { Engine } = await import('../engine.js')
  let fail = true
  const engine = new Engine({ query: async () => {
    if (fail) throw new Error('temporary query failure')
    return { rows: [] }
  } }, {})
  engine.running = true
  engine.holdingSweep = async () => {}
  engine.lastPassAt = 123
  await assert.rejects(engine.pass(), /temporary query failure/)
  assert.equal(engine.lastPassAt, 123)
  assert.ok(engine.lastFailedPassAt)
  assert.equal(engine.consecutivePassFailures, 1)
  fail = false
  engine.idleChecked.set('recent', Date.now())
  for (let i = 0; i < 10; i++) {
    engine.idleChecked.set(i, Date.now() - 60_000)
    await engine.pass()
    assert.deepEqual([...engine.idleChecked.keys()], ['recent'])
  }
  assert.ok(engine.lastPassAt > 123)
  assert.equal(engine.consecutivePassFailures, 0)
})

test('configured watcher coverage excludes retired keys and requires every first success', async () => {
  const { paymentWatcherHealth } = await import('../worker-health.js')
  const rows = [{ chain_id: 1, receiver: 'r', token_address: 't', last_success_at: new Date() }]
  const chains = ['r', 'new'].map(receiver => ({ chainId: 1, receiver, token: 't' }))
  const health = () => paymentWatcherHealth({ query: async () => ({ rows }) }, { chains })
  assert.equal((await health()).state, 'stale')
  rows.push({ chain_id: 1, receiver: 'new', token_address: 't', last_error_at: new Date(1) })
  assert.equal((await health()).failing, true)
  chains.pop()
  assert.equal((await health()).state, 'running')
  chains.push({ chainId: 1, receiver: 'new', token: 't' })
  rows[1].last_success_at = new Date()
  assert.equal((await health()).state, 'running')
})

test('a guarded pool survives a lost idle connection', async () => {
  const { EventEmitter } = await import('node:events')
  const { guardPool } = await import('../pool-errors.js')
  const lines = []
  const pool = guardPool(new EventEmitter(), 'api', { error: (...a) => lines.push(a.join(' ')) })
  pool.emit('error', new Error('terminating connection')) /* throws without a listener */
  assert.match(lines[0], /\[pg:api\].*terminating connection/)
})
