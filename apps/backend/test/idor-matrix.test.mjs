/**
 * OPS C8 — IDOR / ownership: one test per user endpoint that names an object.
 *
 * Inventory (docs/reviews/v0.9.4/OPS_C8.md): orders, accounts and trading,
 * certificates, notifications, withdrawals, journal, support inbox, rewards,
 * chart workspaces, funded agreements, migration requests, coach links and live
 * trades. User A owns a real object for each; user B, signed in with another
 * wallet, calls the endpoint with A's identifier. B must get a 4xx (or an empty,
 * owner-scoped answer), A's data must not appear, and A's object must be
 * unchanged afterwards.
 *
 * Black-box against a RUNNING test backend (TEST_BACKEND_URL, SIM_TEST_MODE=1)
 * on an isolated test database; synthetic wallets only, no chain or payment.
 */
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import pg from 'pg'
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts'
import { createSiweMessage } from 'viem/siwe'
import { BUILT_IN_TERMS_VERSION } from '../terms.js'

const BASE = process.env.TEST_BACKEND_URL || (process.env.CI ? 'http://localhost:8080' : process.exit(console.error('TEST_BACKEND_URL is required outside CI: point it at a disposable test server, never the official app on :8080') || 2))
if (!/test|audit|_ci/.test(process.env.DATABASE_URL || '')) throw new Error('Use an isolated test DATABASE_URL')
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL })
const ORIGIN = 'http://localhost:5173'

const call = async (method, path, { body, cookie, headers = {} } = {}) => {
  const res = await fetch(BASE + path, { method, redirect: 'manual', signal: AbortSignal.timeout(30000),
    headers: { 'content-type': 'application/json', origin: ORIGIN, ...(cookie ? { cookie } : {}), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body) })
  const text = await res.text()
  let data = null; try { data = JSON.parse(text) } catch {}
  return { status: res.status, data, text, cookie: (res.headers.get('set-cookie') || '').split(';')[0] }
}
async function login(wallet) {
  const { data: n } = await call('POST', '/auth/nonce', { body: { address: wallet.address } })
  const message = createSiweMessage({ domain: 'localhost:5173', address: wallet.address, uri: 'http://localhost:5173/', chainId: 42161, nonce: n.nonce, version: '1' })
  const r = await call('POST', '/auth/verify', { body: { message, signature: await wallet.signMessage({ message }) } })
  assert.equal(r.status, 200, `login failed: ${r.text.slice(0, 120)}`)
  return r.cookie
}
const row = async (sql, args) => (await pool.query(sql, args)).rows[0]
const A = privateKeyToAccount(generatePrivateKey()), B = privateKeyToAccount(generatePrivateKey()), C = privateKeyToAccount(generatePrivateKey())
const a = {}
let cookieA, cookieB

before(async () => {
  cookieA = await login(A); cookieB = await login(B); await login(C)
  const id = async w => (await row('SELECT id FROM openfund_users WHERE wallet_address=$1', [w.address.toLowerCase()])).id
  a.user = await id(A); a.coach = await id(C)
  assert.equal((await call('POST', '/internal/inject-price', { body: { symbol: 'BTC/USD', price: '50000', metadata: { base: 'BTC', group: 'crypto', maxLeverage: 100 } },
    headers: process.env.INTERNAL_API_TOKEN ? { 'x-internal-token': process.env.INTERNAL_API_TOKEN } : {} })).status, 200, 'SIM_TEST_MODE=1 required')
  const order = body => call('POST', '/trading/order', { cookie: cookieA, headers: { 'idempotency-key': `c8-${crypto.randomUUID()}` }, body })
  a.position = (await order({ market: 'BTC/USD', side: 'long', order_type: 'market', margin: 100, leverage: 5 })).data?.position
  a.pending = (await order({ market: 'BTC/USD', side: 'long', order_type: 'limit', margin: 100, leverage: 5, target_price: 40000 })).data?.order
  a.account = (await row('SELECT account_id FROM trading_positions WHERE id=$1', [a.position.id])).account_id
  a.order = (await call('POST', '/purchases/orders', { cookie: cookieA, body: { acceptTerms: true, termsVersion: BUILT_IN_TERMS_VERSION, planSlug: 'standard', accountSize: 5000, idempotencyKey: crypto.randomUUID() } })).data?.order
  assert.ok(a.position?.id && a.pending?.id && a.order?.id, 'fixtures: position, pending order and purchase order')
  assert.equal((await row('SELECT status FROM trading_orders WHERE id=$1', [a.pending.id])).status, 'pending', 'fixture: A\'s limit order is pending')
  /* a challenge account with a withdrawal, a funded-agreement candidate and on-chain records */
  const plan = await row("SELECT id FROM challenge_plans WHERE slug='standard'")
  const acct = await row("INSERT INTO demo_accounts (user_id, account_type, currency, balance) VALUES ($1,'challenge','USD',10000) RETURNING id", [a.user])
  a.challenge = (await row(`INSERT INTO openfund_challenges (user_id, challenge_plan_id, demo_account_id, account_size_usd, status) VALUES ($1,$2,$3,10000,'created') RETURNING id`, [a.user, plan.id, acct.id])).id
  a.withdrawal = (await row(`INSERT INTO withdrawal_requests (user_id, challenge_id, amount_usd, kind, recipient_wallet, eligibility)
    VALUES ($1,$2,12.34,'reward',$3,'{"reward":"12.34"}') RETURNING id`, [a.user, a.challenge, A.address.toLowerCase()])).id
  a.ref = 'OF-261202-' + crypto.randomBytes(6).toString('hex').toUpperCase().replace(/[^A-Z2-9]/g, 'Q').slice(0, 6).padEnd(6, 'Q')
  await pool.query(`INSERT INTO support_messages (reference, full_name, email, department, subject, message, locale, user_id, privacy_consent_at)
    VALUES ($1,'C8 Fixture','c8@example.com','support','Private question','A private support question about my account balance.','en',$2,now())`, [a.ref, a.user])
  assert.equal((await call('PUT', '/chart/workspaces/c8/BTC_USD', { cookie: cookieA, body: { data: { secret: 'c8-a-drawing' }, baseRevision: 0 } })).status, 200)
  /* inactive: the fixture firm never appears in the public firm list other suites assert on */
  const firm = await row(`INSERT INTO migration_firms (name, status) VALUES ($1, 'inactive') RETURNING id`, ['C8 firm ' + crypto.randomUUID().slice(0, 8)])
  a.migration = (await row(`INSERT INTO migration_requests (user_id, firm_id, claimed_max_size_usd) VALUES ($1,$2,50000) RETURNING id, status`, [a.user, firm.id])).id
  a.link = (await row(`INSERT INTO trader_coach_links (trader_user_id, coach_user_id) VALUES ($1,$2) RETURNING id`, [a.user, a.coach])).id
})
after(async () => { await pool.end() })

/** B calls; must be refused (or owner-scoped empty) and must not see A's wallet or marker. */
/* `scoped`: a list endpoint that answers 200 with B's own items; A's marker must be absent.
   `gated`: a feature still closed (503 *_opening_soon) refuses everyone before any lookup. */
async function denied(method, path, body, { marker, scoped = false } = {}) {
  const r = await call(method, path, { cookie: cookieB, body, headers: { 'idempotency-key': crypto.randomUUID() } })
  const empty = r.status === 200 && r.data && Object.values(r.data).every(v => v == null || (Array.isArray(v) && v.length === 0) || typeof v !== 'object')
  const gated = r.status === 503 && /_opening_soon$/.test(r.data?.error ?? '')
  assert.ok((r.status >= 400 && r.status < 500) || gated || (method === 'GET' && (empty || (scoped && r.status === 200))), `${method} ${path} as B → ${r.status} ${r.text.slice(0, 120)}`)
  if (scoped) assert.ok(marker, 'a scoped check needs a marker')
  assert.ok(!r.text.toLowerCase().includes(A.address.toLowerCase()), `${method} ${path} leaked A's wallet`)
  if (marker) assert.ok(!r.text.includes(marker), `${method} ${path} leaked ${marker}`)
  return r
}

/* ---- purchase orders and payment intents ---- */
test('C8 GET /purchases/orders/:id', () => denied('GET', `/purchases/orders/${a.order.id}`))
test('C8 GET /purchases/orders/:id/events', () => denied('GET', `/purchases/orders/${a.order.id}/events`))
test('C8 GET /purchases/orders/:id/attempts', () => denied('GET', `/purchases/orders/${a.order.id}/attempts`))
test('C8 GET /purchases/orders/:id/payment-status', () => denied('GET', `/purchases/orders/${a.order.id}/payment-status`))
test('C8 GET /purchases/orders/:id/receipt', () => denied('GET', `/purchases/orders/${a.order.id}/receipt`))
test('C8 GET /invoices/:id', () => denied('GET', `/invoices/${a.order.id}`))
test('C8 POST /purchases/orders/:id/intents', () => denied('POST', `/purchases/orders/${a.order.id}/intents`, { chainId: 421614 }))
test('C8 POST /purchases/intents/:id/submit', async () => {
  const intent = await call('POST', `/purchases/orders/${a.order.id}/intents`, { cookie: cookieA, body: { chainId: 421614 } })
  const id = intent.data?.intent?.id ?? intent.data?.id ?? a.order.id
  await denied('POST', `/purchases/intents/${id}/submit`, { txHash: '0x' + 'cd'.repeat(32) })
})
test('C8 POST /purchases/orders/:id/cancel', async () => {
  await denied('POST', `/purchases/orders/${a.order.id}/cancel`, {})
  assert.equal((await row('SELECT status FROM purchase_orders WHERE id=$1', [a.order.id])).status, 'pending')
})

/* ---- accounts, challenges, trading and journal ---- */
test('C8 GET /challenges/:id', () => denied('GET', `/challenges/${a.challenge}`))
test('C8 POST /challenges/:id/start', async () => {
  await denied('POST', `/challenges/${a.challenge}/start`, {})
  assert.equal((await row('SELECT status FROM openfund_challenges WHERE id=$1', [a.challenge])).status, 'created')
})
test('C8 GET /trading/state?account=', () => denied('GET', `/trading/state?account=${a.account}`, undefined, { marker: a.position.id }))
test('C8 POST /trading/order into A\'s account', () => denied('POST', '/trading/order', { market: 'BTC/USD', side: 'long', order_type: 'market', margin: 10, leverage: 2, accountId: a.account }))
test('C8 POST /trading/orders/:id/cancel', async () => {
  await denied('POST', `/trading/orders/${a.pending.id}/cancel`, {})
  assert.equal((await row('SELECT status FROM trading_orders WHERE id=$1', [a.pending.id])).status, 'pending')
})
test('C8 POST /trading/positions/:id/close', async () => {
  await denied('POST', `/trading/positions/${a.position.id}/close`, {})
  assert.equal((await row('SELECT status FROM trading_positions WHERE id=$1', [a.position.id])).status, 'open')
})
test('C8 POST /trading/positions/:id/protection', () => denied('POST', `/trading/positions/${a.position.id}/protection`, { stop_loss: 1 }))
test('C8 GET /portfolio/trades/:id', () => denied('GET', `/portfolio/trades/${a.position.id}`))
test('C8 PUT /portfolio/notes (journal)', async () => {
  await denied('PUT', '/portfolio/notes', { positionId: a.position.id, note: 'B was here' })
  const n = await pool.query(`SELECT 1 FROM journal_entries WHERE note ILIKE '%B was here%'`).catch(() => ({ rows: [] }))
  assert.equal(n.rows.length, 0)
})
test('C8 GET /accounts is owner-scoped', () => denied('GET', '/accounts', undefined, { marker: a.account, scoped: true }))

/* ---- certificates and notifications ---- */
test('C8 GET /certificates is owner-scoped', () => denied('GET', '/certificates', undefined, { marker: a.challenge, scoped: true }))
test('C8 notifications: B cannot list or mark A\'s', async () => {
  const { rows: [n] } = await pool.query(`INSERT INTO notifications (user_id, kind, title, body)
    SELECT $1, kind, 'c8 private title', 'c8 private body' FROM (SELECT DISTINCT kind FROM notifications UNION SELECT 'system') k LIMIT 1 RETURNING id`, [a.user]).catch(() => ({ rows: [] }))
  await denied('GET', '/notifications', undefined, { marker: 'c8 private', scoped: true })
  if (n) {
    await denied('POST', '/notifications/read', { ids: [n.id] }).catch(async () => { /* 200 with zero updated rows is acceptable */ })
    assert.equal((await row('SELECT read_at FROM notifications WHERE id=$1', [n.id])).read_at, null, 'A\'s notification stays unread')
  }
})

/* ---- withdrawals, payout threads and rewards ---- */
test('C8 GET /withdrawals is owner-scoped', () => denied('GET', '/withdrawals', undefined, { marker: a.withdrawal, scoped: true }))
test('C8 GET /withdrawals/:id/thread', () => denied('GET', `/withdrawals/${a.withdrawal}/thread`))
test('C8 POST /withdrawals/:id/thread', () => denied('POST', `/withdrawals/${a.withdrawal}/thread`, { action: 'reply', message: 'B intrudes on this thread.' }))
test('C8 POST /withdrawals/:id/cancel', async () => {
  await denied('POST', `/withdrawals/${a.withdrawal}/cancel`, {})
  assert.equal((await row('SELECT status FROM withdrawal_requests WHERE id=$1', [a.withdrawal])).status, 'requested')
})
test('C8 POST /rewards/accounts/:id/cycle', () => denied('POST', `/rewards/accounts/${a.challenge}/cycle`, { cycle: 'weekly' }))

/* ---- support inbox ---- */
test('C8 GET /support/inbox/:ref/thread', () => denied('GET', `/support/inbox/${a.ref}/thread`, undefined, { marker: 'private support question' }))
test('C8 POST /support/inbox/:ref/thread', async () => {
  await denied('POST', `/support/inbox/${a.ref}/thread`, { action: 'reply', message: 'B posts into A\'s support thread.' })
  assert.equal((await pool.query(`SELECT 1 FROM support_message_events WHERE message_id=(SELECT id FROM support_messages WHERE reference=$1) AND payload::text ILIKE '%B posts%'`, [a.ref]).catch(() => ({ rows: [] }))).rows.length, 0)
})
test('C8 GET /support/inbox is owner-scoped', () => denied('GET', '/support/inbox', undefined, { marker: a.ref, scoped: true }))

/* ---- chart workspaces ---- */
test('C8 GET /chart/workspaces/:workspace is owner-scoped', () => denied('GET', '/chart/workspaces/c8', undefined, { marker: 'c8-a-drawing', scoped: true }))
test('C8 chart workspaces: B claiming A\'s identity is refused', async () => {
  const r = await call('GET', '/chart/workspaces/c8', { cookie: cookieB, headers: { 'x-openfund-chart-user': a.user } })
  assert.equal(r.status, 409); assert.doesNotMatch(r.text, /c8-a-drawing/)
})
test('C8 PUT /chart/workspaces/:workspace/:scope never writes A\'s entry', async () => {
  await call('PUT', '/chart/workspaces/c8/BTC_USD', { cookie: cookieB, body: { data: { secret: 'b-overwrite' }, baseRevision: 0 } })
  const r = await call('GET', '/chart/workspaces/c8', { cookie: cookieA })
  assert.match(r.text, /c8-a-drawing/); assert.doesNotMatch(r.text, /b-overwrite/)
})

/* ---- funded agreements, migration, coach links, live trades ---- */
test('C8 POST /funded/agreements/:id', () => denied('POST', `/funded/agreements/${a.challenge}`, { message: 'x', signature: '0x' + 'ab'.repeat(65) }))
test('C8 POST /funded/agreements/:id/message', () => denied('POST', `/funded/agreements/${a.challenge}/message`, {}))
test('C8 POST /migration/requests/:id/evidence', () => denied('POST', `/migration/requests/${a.migration}/evidence`, { kind: 'statement', name: 'x.pdf', size: 10, contentType: 'application/pdf' }))
test('C8 POST /migration/requests/:id/evidence/upload', () => denied('POST', `/migration/requests/${a.migration}/evidence/upload`, {}))
test('C8 DELETE /migration/requests/:id/evidence/:evidenceId', () => denied('DELETE', `/migration/requests/${a.migration}/evidence/${crypto.randomUUID()}`))
test('C8 POST /migration/requests/:id/submit', async () => {
  const before = (await row('SELECT status FROM migration_requests WHERE id=$1', [a.migration])).status
  await denied('POST', `/migration/requests/${a.migration}/submit`, {})
  assert.equal((await row('SELECT status FROM migration_requests WHERE id=$1', [a.migration])).status, before)
})
test('C8 POST /migration/requests/:id/withdraw', async () => {
  const before = (await row('SELECT status FROM migration_requests WHERE id=$1', [a.migration])).status
  await denied('POST', `/migration/requests/${a.migration}/withdraw`, {})
  assert.equal((await row('SELECT status FROM migration_requests WHERE id=$1', [a.migration])).status, before)
})
test('C8 POST /coach/link/:id/end', async () => {
  await denied('POST', `/coach/link/${a.link}/end`, {})
  assert.notEqual((await row('SELECT status FROM trader_coach_links WHERE id=$1', [a.link])).status, 'ended')
})
test('C8 POST /coach/links/:id/respond', () => denied('POST', `/coach/links/${a.link}/respond`, { accept: true }))
test('C8 POST /coach/links/:id/qualification', () => denied('POST', `/coach/links/${a.link}/qualification`, { decision: 'qualified' }))
test('C8 POST /live/trades/:id/close (no live allocation exists: unknown id only)', () => denied('POST', `/live/trades/${crypto.randomUUID()}/close`, {}))
