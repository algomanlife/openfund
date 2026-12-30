/**
 * Contact Us support messages — validation, persistence, anti-spam,
 * public/admin isolation and operator workflow on real PostgreSQL.
 * The real routers are mounted on an ephemeral Express app.
 */
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import express from 'express'
import pg from 'pg'
import { supportRoutes, supportInboxRoutes, supportAdminRoutes, validateSubmission, newReference, MIN_FILL_MS, PUBLIC_THREAD_BUDGET, readSupportThread } from '../support.js'
import { configureRateLimitStore } from '../rate-limit-store.js'

if (!/test|audit|_ci/.test(process.env.DATABASE_URL || '')) throw new Error('Use an isolated test DATABASE_URL')
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL })
const TOKEN = 'support-test-token-0123456789'
let server, base
const tag = `t${Date.now()}`

const call = async (method, path, { body, admin, actor = 'qa operator', raw } = {}) => {
  const headers = { 'content-type': 'application/json' }
  if (admin) { headers.authorization = `Bearer ${TOKEN}`; if (actor) headers['x-admin-actor'] = actor }
  const r = await fetch(base + path, { method, headers, body: raw ?? (body ? JSON.stringify(body) : undefined) })
  return { status: r.status, data: await r.json().catch(() => null) }
}
const form = (over = {}) => ({
  fullName: '  Sara   Example ', email: `Sara.${tag}.${Math.random().toString(36).slice(2, 7)}@Example.com`, department: 'support',
  subject: 'Challenge not visible', message: 'I paid for a 10k Standard challenge but it is not in my dashboard yet.',
  orderId: 'a1b2c3', challengeId: '', privacyConsent: true, locale: 'fa', website: '', startedAt: Date.now() - 10_000, ...over,
})

before(async () => {
  process.env.ADMIN_API_TOKEN = TOKEN
  await configureRateLimitStore(pool)
  await pool.query("DELETE FROM rate_limit_hits WHERE key LIKE 'support.public-thread:%'")
  const app = express()
  app.use(express.json({ limit: '32kb' }))
  app.use(supportRoutes({ pool }))
  app.use('/admin/support', supportAdminRoutes({ pool }))
  app.use((err, req, res, next) => res.status(err.status || 500).json({ error: err.status ? err.message : 'internal' }))
  server = app.listen(0); base = `http://127.0.0.1:${server.address().port}`
})
after(async () => { server?.close(); await pool.query(`DELETE FROM support_messages WHERE email LIKE $1`, [`%.${tag}.%`]); await pool.end() })

test('S1 validation normalizes whitespace, email case and control characters', () => {
  const row = validateSubmission(form({ subject: 'Hello‮ world\u0007', email: 'A.B@Example.COM' }))
  assert.equal(row.fullName, 'Sara Example')
  assert.equal(row.email, 'a.b@example.com')
  assert.equal(row.subject, 'Hello world')
  assert.equal(row.orderRef, 'a1b2c3')
  assert.equal(row.challengeRef, null)
})

test('S2 malformed, oversized and incomplete submissions are rejected with the field', () => {
  const bad = [
    [{ email: 'not-an-email' }, 'email'], [{ department: 'sales' }, 'department'], [{ subject: 'x' }, 'subject'],
    [{ message: 'short' }, 'message'], [{ message: 'x'.repeat(5001) }, 'message'], [{ fullName: 'y'.repeat(121) }, 'fullName'],
    [{ orderId: '<script>' }, 'orderId'], [{ privacyConsent: 'yes' }, 'privacyConsent'], [{ privacyConsent: false }, 'privacyConsent'],
    [{ website: 'http://spam.example' }, 'website'], [{ startedAt: Date.now() - MIN_FILL_MS + 500 }, 'startedAt'], [{ startedAt: undefined }, 'startedAt'],
  ]
  for (const [over, field] of bad) assert.throws(() => validateSubmission(form(over)), e => e.status === 400 && e.field === field, JSON.stringify(over))
  assert.throws(() => validateSubmission(null), /invalid_body/)
  assert.throws(() => validateSubmission([]), /invalid_body/)
})

test('S3 references are random and well-formed', () => {
  const refs = new Set(Array.from({ length: 500 }, () => newReference()))
  assert.equal(refs.size, 500)
  for (const r of refs) assert.match(r, /^OF-\d{6}-[A-Z2-9]{6}$/)
})

test('S4 a valid submission persists with status new and returns only the public reference', async () => {
  const f = form()
  const r = await call('POST', '/support/messages', { body: f })
  assert.equal(r.status, 201)
  assert.deepEqual(Object.keys(r.data).sort(), ['createdAt', 'reference', 'status'])
  assert.equal(r.data.status, 'new')
  const row = (await pool.query('SELECT * FROM support_messages WHERE reference=$1', [r.data.reference])).rows[0]
  assert.equal(row.full_name, 'Sara Example'); assert.equal(row.email, f.email.trim().toLowerCase())
  assert.equal(row.department, 'support'); assert.equal(row.order_ref, 'a1b2c3'); assert.equal(row.locale, 'fa')
  assert.ok(row.privacy_consent_at && row.created_at)
})

test('S5 duplicate and rapid repeat submissions from one email are refused', async () => {
  const email = `dup.${tag}.x@example.com`
  assert.equal((await call('POST', '/support/messages', { body: form({ email }) })).status, 201)
  assert.equal((await call('POST', '/support/messages', { body: form({ email }) })).status, 409)
  assert.equal((await call('POST', '/support/messages', { body: form({ email, subject: 'Second question' }) })).status, 201)
  assert.equal((await call('POST', '/support/messages', { body: form({ email, subject: 'Third question' }) })).status, 201)
  const fourth = await call('POST', '/support/messages', { body: form({ email, subject: 'Fourth question' }) })
  assert.equal(fourth.status, 429)
})

test('S6 HTTP errors name the field and never echo stored data', async () => {
  const r = await call('POST', '/support/messages', { body: form({ email: 'bad' }) })
  assert.equal(r.status, 400); assert.deepEqual(r.data, { error: 'invalid_email', field: 'email' })
  assert.equal((await call('POST', '/support/messages', { raw: '{bad json' })).status, 400)
})

test('S7 public listing and unscoped message reads remain unavailable', async () => {
  for (const path of ['/support/messages', '/support/messages/OF-000000-AAAAAA']) {
    const r = await call('GET', path)
    assert.ok([404, 405].includes(r.status) || r.status >= 400, path)
    assert.ok(!Array.isArray(r.data?.messages))
  }
  assert.equal((await call('GET', '/admin/support/messages')).status, 403)
  const wrong = await fetch(base + '/admin/support/messages', { headers: { authorization: 'Bearer wrong-token-of-same-length-xx' } })
  assert.equal(wrong.status, 403)
})

test('S8 operators list, assign, annotate and move messages through allowed states; closed is final', async () => {
  const { data: { reference } } = await call('POST', '/support/messages', { body: form({ department: 'technical', subject: 'Chart freezes' }) })
  const list = await call('GET', '/admin/support/messages?department=technical&status=new', { admin: true })
  assert.equal(list.status, 200); assert.ok(list.data.messages.some(m => m.reference === reference))
  assert.equal((await call('POST', `/admin/support/messages/${reference}`, { admin: true, actor: '', body: { status: 'in_progress' } })).status, 400)
  const a = await call('POST', `/admin/support/messages/${reference}`, { admin: true, body: { status: 'in_progress', assignedTo: 'tech.desk', internalNote: 'Reproduced on Safari' } })
  assert.equal(a.status, 200); assert.equal(a.data.message.status, 'in_progress'); assert.equal(a.data.message.assignedTo, 'tech.desk')
  assert.match(a.data.message.internalNotes, /admin:qa operator\] Reproduced on Safari/)
  assert.equal((await call('POST', `/admin/support/messages/${reference}`, { admin: true, body: { status: 'new' } })).status, 409)
  assert.equal((await call('POST', `/admin/support/messages/${reference}`, { admin: true, body: { status: 'closed' } })).status, 200)
  assert.equal((await call('POST', `/admin/support/messages/${reference}`, { admin: true, body: { status: 'in_progress' } })).status, 409)
  assert.equal((await call('POST', `/admin/support/messages/${reference}`, { admin: true, body: { internalNote: 'late note' } })).status, 409)
  const detail = await call('GET', `/admin/support/messages/${reference}`, { admin: true })
  assert.deepEqual(detail.data.events.map(e => [e.from_status, e.to_status]), [['new', 'in_progress'], ['in_progress', 'closed']])
})

test('S9 submitted content is immutable at the database level', async () => {
  const { data: { reference } } = await call('POST', '/support/messages', { body: form({ subject: 'Immutable check' }) })
  await assert.rejects(pool.query(`UPDATE support_messages SET message='tampered message body text' WHERE reference=$1`, [reference]), /support_message_content_immutable/)
  await pool.query(`UPDATE support_messages SET status='in_progress' WHERE reference=$1`, [reference])
})

test('SP anonymous submission receives an operator reply through its public reference, including after closure', async () => {
  const f = form({ subject: 'Public reference acceptance', challengeId: 'private-challenge' })
  const submitted = await call('POST', '/support/messages', { body: f })
  assert.equal(submitted.status, 201)
  const { reference } = submitted.data
  assert.equal((await pool.query('SELECT user_id FROM support_messages WHERE reference=$1', [reference])).rows[0].user_id, null)
  assert.equal((await call('POST', `/admin/support/messages/${reference}`, {
    admin: true, body: { assignedTo: 'private.assignee', internalNote: 'Private internal annotation' },
  })).status, 200)
  const reply = await call('POST', `/admin/support/messages/${reference}/thread`, {
    admin: true, actor: 'private operator name', body: { message: 'Your request has been answered here.' },
  })
  assert.equal(reply.status, 200)
  const response = await fetch(`${base}/support/threads/${reference}`)
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.equal(response.headers.get('referrer-policy'), 'no-referrer')
  const data = await response.json()
  assert.deepEqual(Object.keys(data).sort(), ['createdAt', 'department', 'messages', 'status', 'subject'])
  assert.equal(data.subject, f.subject)
  assert.equal(data.department, f.department)
  assert.equal(data.createdAt, submitted.data.createdAt)
  assert.equal(data.status, 'new')
  assert.deepEqual(data.messages.map(m => [m.role, m.message]), [['trader', f.message], ['operator', 'Your request has been answered here.']])
  const row = (await pool.query('SELECT * FROM support_messages WHERE reference=$1', [reference])).rows[0]
  const projected = readSupportThread(row, false).messages[0]
  assert.deepEqual(data.messages[1], { role: projected.role, message: projected.message, at: projected.at })
  const forbidden = ['email', 'fullName', 'internalNotes', 'assignedTo', 'actor', 'userId', 'orderRef', 'challengeRef',
    'full_name', 'internal_notes', 'assigned_to', 'user_id', 'order_ref', 'challenge_ref', 'id', 'locale', 'reference',
    'sequence', 'unread', 'nextBefore', 'total', 'updatedAt', 'updated_at', 'privacy_consent_at', 'thread_events']
  const assertSafe = value => {
    if (!value || typeof value !== 'object') return
    for (const key of forbidden) assert.equal(Object.hasOwn(value, key), false, `forbidden field: ${key}`)
    for (const child of Object.values(value)) assertSafe(child)
  }
  assertSafe(data)
  for (const m of data.messages) {
    assert.deepEqual(Object.keys(m).sort(), ['at', 'message', 'role'])
    assert.ok(Number.isFinite(Date.parse(m.at)))
  }
  for (const secret of [f.email.toLowerCase(), 'Sara Example', f.orderId, f.challengeId, 'private.assignee', 'Private internal annotation', 'private operator name'])
    assert.equal(JSON.stringify(data).includes(secret), false, `private value leaked: ${secret}`)
  assert.equal((await call('POST', `/admin/support/messages/${reference}`, { admin: true, body: { status: 'closed' } })).status, 200)
  const closed = await call('GET', `/support/threads/${reference}`)
  assert.equal(closed.status, 200)
  assert.deepEqual(closed.data, { ...data, status: 'closed' })
  assert.equal((await call('POST', `/support/threads/${reference}`, { body: { message: 'No anonymous writes' } })).status, 404)
})

test('SP public read traverses every trader-projected page without changing read cursors', async () => {
  const { data: { reference } } = await call('POST', '/support/messages', { body: form({ subject: 'Long public thread' }) })
  const events = Array.from({ length: 65 }, (_, i) => ({ role: i % 2 ? 'trader' : 'operator', message: `Message ${i}`, at: new Date().toISOString(), actor: 'private actor' }))
  await pool.query('UPDATE support_messages SET thread_events=$2, trader_read_count=3, operator_read_count=4 WHERE reference=$1', [reference, JSON.stringify(events)])
  const r = await call('GET', `/support/threads/${reference}`)
  assert.equal(r.status, 200)
  assert.equal(r.data.messages.length, 66)
  assert.deepEqual(r.data.messages.slice(1), events.map(({ role, message, at }) => ({ role, message, at })))
  const row = (await pool.query('SELECT trader_read_count, operator_read_count FROM support_messages WHERE reference=$1', [reference])).rows[0]
  assert.deepEqual(row, { trader_read_count: 3, operator_read_count: 4 })
})

test('a trader reply returns the message to the operators queue (#647)', async () => {
  const { rows: [u] } = await pool.query('INSERT INTO openfund_users (wallet_address) VALUES ($1) RETURNING id', ['0x' + crypto.randomBytes(20).toString('hex')])
  const app = express()
  app.use(express.json())
  app.use(supportInboxRoutes({ pool, requireAuth: (req, _res, next) => { req.user = { user_id: u.id }; next() } }))
  const inbox = app.listen(0)
  try {
    const { data: { reference } } = await call('POST', '/support/messages', { body: form({ subject: 'Queue signal' }) })
    await pool.query('UPDATE support_messages SET user_id=$2 WHERE reference=$1', [reference, u.id])
    const queued = async () => {
      const { data } = await call('GET', '/admin/support/messages?awaiting=operator&limit=200', { admin: true })
      return data.messages.find(m => m.reference === reference)?.awaitingOperator ?? false
    }
    const move = status => call('POST', `/admin/support/messages/${reference}`, { admin: true, body: { status } })
    const answer = () => call('POST', `/admin/support/messages/${reference}/thread`, { admin: true, body: { message: 'Please send the hash.' } })
    const reply = async () => (await fetch(`http://127.0.0.1:${inbox.address().port}/support/inbox/${reference}/thread`, { method: 'POST',
      headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: 'Here it is.' }) })).json()
    assert.equal(await queued(), true, 'new')
    for (const status of ['waiting_customer', 'resolved']) {
      await answer(); await move(status)
      assert.equal(await queued(), false, `answered: ${status}`)
      assert.equal((await reply()).status, 'in_progress')
      assert.equal(await queued(), true, `the trader replied after ${status}`)
    }
    await answer()
    assert.equal(await queued(), false, 'the answer clears the signal')
    const { data } = await call('GET', `/admin/support/messages/${reference}`, { admin: true })
    assert.ok(data.events.some(e => e.from_status === 'resolved' && e.to_status === 'in_progress' && e.actor === `user:${u.id}`))
    assert.equal((await call('GET', '/admin/support/messages?awaiting=nobody', { admin: true })).status, 400)
  } finally { await new Promise(resolve => inbox.close(resolve)) }
})

test('SP unknown and malformed references have identical 404 bodies and database lookup shape', async () => {
  const queries = []
  const app = express()
  app.use(supportRoutes({ pool: { query: async (...args) => { queries.push(args); return pool.query(...args) } } }))
  const probe = app.listen(0)
  try {
    for (const reference of ['OF-000000-ZZZZZZ', 'bad', 'OF-000000-aaaaaa', 'x'.repeat(200), 'ایمیل@example.test', "' OR 1=1--"]) {
      const r = await fetch(`http://127.0.0.1:${probe.address().port}/support/threads/${encodeURIComponent(reference)}`)
      assert.equal(r.status, 404)
      assert.deepEqual(await r.json(), { error: 'message_not_found' })
    }
    for (const suffix of ['%', '%E0%A4%A', '']) {
      const r = await fetch(`http://127.0.0.1:${probe.address().port}/support/threads/${suffix}`)
      assert.equal(r.status, 404)
      assert.deepEqual(await r.json(), { error: 'message_not_found' })
    }
    assert.equal(queries.length, 9)
    assert.ok(queries.every(([sql]) => sql === queries[0][0]), 'same indexed lookup for both cases')
    assert.deepEqual(queries.slice(1).map(q => q[1]), Array(8).fill(['']))
  } finally { await new Promise(resolve => probe.close(resolve)) }
})

test('SP PostgreSQL IP budget spans references and router instances and blocks thread database work', async () => {
  await pool.query("DELETE FROM rate_limit_hits WHERE key LIKE 'support.public-thread:%'")
  let reads = 0
  const app = express()
  const db = { query: (...args) => { reads++; return pool.query(...args) } }
  app.use('/one', supportRoutes({ pool: db }))
  app.use('/two', supportRoutes({ pool: db }))
  const probe = app.listen(0)
  try {
    for (let i = 0; i <= PUBLIC_THREAD_BUDGET; i++) {
      const r = await fetch(`http://127.0.0.1:${probe.address().port}/${i % 2 ? 'one' : 'two'}/support/threads/${i % 3 ? 'bad-' + i : 'OF-000000-ZZZZZZ'}`,
        { headers: { 'cf-connecting-ip': `198.51.100.${i + 1}` } })
      assert.equal(r.status, i < PUBLIC_THREAD_BUDGET ? 404 : 429)
      assert.deepEqual(await r.json(), { error: i < PUBLIC_THREAD_BUDGET ? 'message_not_found' : 'rate_limited' })
    }
    assert.equal(reads, PUBLIC_THREAD_BUDGET, '429 must never query support_messages')
    const { rows } = await pool.query("SELECT hits FROM rate_limit_hits WHERE key LIKE 'support.public-thread:%'")
    assert.equal(rows.length, 1, 'one client IP budget, not reference or spoofed header budgets')
    assert.equal(rows[0].hits, PUBLIC_THREAD_BUDGET + 1)
  } finally {
    await new Promise(resolve => probe.close(resolve))
    await pool.query("DELETE FROM rate_limit_hits WHERE key LIKE 'support.public-thread:%'")
  }
})

test('SP database failures produce static errors without logging or forwarding sensitive exceptions', async () => {
  const app = express()
  let forwarded = false
  const logs = []
  const oldError = console.error
  console.error = (...args) => logs.push(args)
  app.use(supportRoutes({ pool: { query: async () => { throw new Error('private name private@example.test OF-000000-AAAAAA') } } }))
  app.use((err, req, res, next) => { forwarded = true; res.status(500).json({ error: err.message }) })
  const probe = app.listen(0)
  try {
    const r = await fetch(`http://127.0.0.1:${probe.address().port}/support/threads/OF-000000-AAAAAA`)
    assert.equal(r.status, 503)
    assert.deepEqual(await r.json(), { error: 'support_unavailable' })
    assert.equal(forwarded, false)
    assert.deepEqual(logs, [])
  } finally { console.error = oldError; await new Promise(resolve => probe.close(resolve)) }
})

test('operator cursor survives equal timestamps and a newer insertion', async () => {
  const add = async suffix => {
    const reference = 'OF-991231-AAAAA' + suffix
    await pool.query(`INSERT INTO support_messages
      (reference,full_name,email,department,subject,message,locale,privacy_consent_at,created_at)
      VALUES ($1,'Test',$2,'technical','Example','Test message for operators','en',now(),'2099-12-31')`,
    [reference, form().email])
    return reference
  }
  const expected = []
  for (const suffix of 'ABCDE') expected.unshift(await add(suffix))
  const page = async before => (await call('GET', '/admin/support/messages?limit=2' + (before ? '&before=' + before : ''), { admin: true })).data
  const first = await page()
  await add('F')
  const second = await page(first.nextBefore)
  const third = await page(second.nextBefore)
  assert.deepEqual([first, second, third].flatMap(p => p.messages.map(m => m.reference)).slice(0, 5), expected)
})
