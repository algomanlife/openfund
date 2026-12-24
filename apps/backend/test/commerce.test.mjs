/**
 * Coupons, zero-payment purchases, the explicit order lifecycle and the
 * DePay dynamic-configuration / callback / events endpoints.
 *
 * In-process: the real purchase and coupon-admin routers are mounted on a
 * local Express app against an isolated PostgreSQL test database (migrated
 * and seeded). The chain verifier is a test double, so nothing here is
 * evidence of a real payment — it proves the server logic, signatures,
 * idempotency, state transitions and race safety.
 *
 * Run: DATABASE_URL=postgres://…/openfund_test node --test test/commerce.test.mjs
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import express from 'express'
import pg from 'pg'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { PLAN_SEEDS } from '../plan-catalog.js'
import { purchaseRoutes, recoverPendingPayments, paymentsReady, cfg, DEPAY_SIGNED_PATHS, paymentReadinessReport } from '../purchases.js'
import { couponAdminRoutes, applyCoupon } from '../coupons.js'

import { Engine } from '../engine.js'
import { inWeekend } from '../model-rules.js'
import { ConductService } from '../conduct.js'
import { ChallengeService } from '../evaluation.js'
import { rewardRoutes, rewardAdminRoutes } from '../rewards.js'
import { adminRoutes } from '../admin.js'
import { financialInputs } from '../economy.js'
import { accountLineages } from '../live-funding.js'
import { BUILT_IN_TERMS_VERSION } from '../terms.js'
import { configureRateLimitStore } from '../rate-limit-store.js'

if (!/test|audit|_ci/.test(process.env.DATABASE_URL || '')) throw new Error('Use an isolated test DATABASE_URL')
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 30 })
/* the routes carry their real limiters; widen them as SIM_TEST_MODE does on a test server */
await configureRateLimitStore(pool, { testMode: true })

/* conduct sales gate: news-dependent plans need verified calendar coverage
   (same labelled fixture the SIM_TEST_MODE server writes at start-up) */
await pool.query(`INSERT INTO economic_calendar_coverage (source, covers_from, covers_to, event_count, actor)
  SELECT 'Forex Factory (automatic)', now() - interval '7 days', now() + interval '60 days', 0, 'sim-test-mode'
   WHERE NOT EXISTS (SELECT 1 FROM economic_calendar_coverage WHERE source='Forex Factory (automatic)' AND covers_from <= now() - interval '6 days' AND covers_to > now() + interval '30 days')`)

const RECEIVER = '0x' + 'c1'.repeat(20)
const USDC_ARBITRUM = '0xaf88d065e77c8cc2239327c5edb3a432268e5831' /* USDC on Arbitrum One (public contract) */
const ADMIN = crypto.randomBytes(24).toString('hex') /* per-run test value, never a credential */
Object.assign(process.env, {
  PURCHASE_PAYMENT_RECEIVER: RECEIVER, PURCHASE_PAYMENT_CHAIN: '42161', PURCHASE_PAYMENT_TOKEN: USDC_ARBITRUM,
  PURCHASE_PAYMENT_DECIMALS: '6', ADMIN_API_TOKEN: ADMIN,
})
/* test-only RSA key pairs: "Openfund" (signs configuration) and "DePay" (signs deliveries) */
const pemOf = k => k.export({ type: k.type === 'private' ? 'pkcs8' : 'spki', format: 'pem' }).toString()
const openfundKeys = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 })
const depayKeys = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 })
process.env.DEPAY_CONFIG_PRIVATE_KEY = pemOf(openfundKeys.privateKey)
process.env.DEPAY_VERIFY_PUBLIC_KEY = pemOf(depayKeys.publicKey)
/* these suites exercise the legacy DePay checkout, which is OFF for new
   payments by default since Openfund Pay (ADR 0046): enable it explicitly.
   The disabled default is covered in openfund-pay.test.mjs (P23). */
process.env.PAYMENT_DEPAY_NEW_PAYMENTS = 'true'
const depaySign = (raw, key = depayKeys.privateKey) => crypto.sign('sha256', Buffer.from(raw),
  { key, padding: crypto.constants.RSA_PKCS1_PSS_PADDING, saltLength: 64 }).toString('base64url')

/* ---- chain verifier double: the test decides what "the chain" says ---- */
let chain = { mode: 'ok' }
let lastExpect = null
const verifier = async (txHash, expect) => {
  lastExpect = expect
  if (chain.mode === 'rpc_down') throw Object.assign(new Error('rpc_unavailable'), { retryable: true, status: 503 })
  if (chain.mode === 'wrong_receiver') throw Object.assign(new Error('wrong_receiver'), { status: 409 })
  if (chain.mode === 'insufficient') throw Object.assign(new Error('insufficient_amount'), { status: 409 })
  /* like the real verifiers, report the transaction's actual payer (an
     attested DePay payment may come from any wallet) */
  return { txHash, chainId: expect.chainId, blockNumber: 10, fromAddress: expect.from || expect.attestedSender || '0x' + 'fa'.repeat(20), toAddress: expect.receiver,
    amount: String(Math.round(Number(expect.priceUsd) * 1e6)), tokenAddress: expect.token,
    blockTimestamp: new Date().toISOString(), overpaymentUnits: '0', route: 'direct', confirmations: 20 }
}

/* ---- in-process app: real routers, header-based test authentication ---- */
const app = express()
/* the same signed-path set server.js uses (canonical paths + aliases) */
const DEPAY = DEPAY_SIGNED_PATHS
app.use(express.json({ limit: '32kb', verify: (req, res, buf) => { if (DEPAY.has(req.path)) req.rawBody = buf } }))
const requireAuth = async (req, res, next) => {
  const id = req.headers['x-test-user']
  if (!id) return res.status(401).json({ error: 'unauthenticated' })
  const { rows: [u] } = await pool.query('SELECT id AS user_id, wallet_address FROM openfund_users WHERE id=$1', [id])
  req.user = u; next()
}
app.use(purchaseRoutes({ pool, requireAuth, audit: async () => {}, verifier }))
app.use('/admin/coupons', couponAdminRoutes({ pool }))
const prices = {
  value: '50000',
  marketMeta: () => ({ base: 'BTC', group: 'crypto', maxLeverage: 100 }),
  mark: () => ({ mark: prices.value, at: Date.now() }),
  tradeable: () => ({ ok: true, mark: prices.value, meta: prices.marketMeta() }),
}
const tradingDay = () => {
  const now = new Date()
  now.setUTCHours(12, 0, 0, 0)
  while ([0, 6].includes(now.getUTCDay())) now.setUTCDate(now.getUTCDate() - 1)
  return +now
}
const controlledEngine = new Engine(pool, prices, { conduct: new ConductService(pool, { now: tradingDay }) })
const challengeService = new ChallengeService(pool)
app.use(rewardRoutes({ pool, requireAuth, md: prices }))
app.use('/admin/rewards', rewardAdminRoutes({ pool }))
let payoutVerifierCalls = 0
app.use('/admin', adminRoutes({ pool, audit: async () => {}, verifyPayout: async () => { payoutVerifierCalls++; throw new Error('unexpected_verification') } }))
app.use((err, req, res, next) => res.status(err.status || 500).json({ error: err.status ? err.message : 'internal', ...(err.status ? {} : { detail: err.message }) }))
const server = await new Promise(r => { const s = app.listen(0, '127.0.0.1', () => r(s)) })
const BASE = `http://127.0.0.1:${server.address().port}`
test.after(async () => { server.close(); await pool.end() })

const call = async (method, path, { body, user, admin, raw, headers = {} } = {}) => {
  const res = await fetch(BASE + path, {
    method, body: raw ?? (body ? JSON.stringify(body) : undefined),
    headers: { 'Content-Type': 'application/json', ...(user ? { 'x-test-user': user.id } : {}),
      ...(admin ? { Authorization: `Bearer ${ADMIN}`, 'X-Admin-Actor': 'commerce-test' } : {}), ...headers },
  })
  return { status: res.status, data: await res.json().catch(() => null), headers: res.headers }
}
const rndAddr = () => '0x' + crypto.randomBytes(20).toString('hex')
const rndHash = () => '0x' + crypto.randomBytes(32).toString('hex')
const newUser = async () => {
  const wallet = rndAddr()
  const { rows: [u] } = await pool.query(`INSERT INTO openfund_users (wallet_address, wallet_chain) VALUES ($1, 42161) RETURNING id`, [wallet])
  return { id: u.id, wallet }
}
const PLAN = 'standard', SIZE = 10000, LIST = 80 /* seed-plans.js */
const order = (user, extra = {}) => call('POST', '/purchases/orders', { user, body: { acceptTerms: true, termsVersion: BUILT_IN_TERMS_VERSION, planSlug: PLAN, accountSize: SIZE, ...extra } })
const DIRECTUS_ADMIN = crypto.randomUUID() /* stands in for a directus_users id */
const planIds = async slugs => (await pool.query('SELECT id FROM challenge_plans WHERE slug = ANY($1)', [slugs])).rows.map(r => r.id)
/* Coupons are administered in Directus, which writes these rows of the shared
   database; the fixture writes them the same way (no backend admin API). */
const createCoupon = async ({ code = 'T' + crypto.randomBytes(5).toString('hex').toUpperCase(), kind, value, status = 'active',
  maxRedemptions = null, perUserLimit = 1, planSlugs = null, accountSizes = null, products = null, allowedUsers = [], internal = false,
  startsAt = null, expiresAt = null, user = DIRECTUS_ADMIN } = {}) => {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const { rows: [c] } = await client.query(
      `INSERT INTO coupons (code, kind, value, status, max_redemptions, per_user_limit, account_sizes, products, internal, starts_at, expires_at, user_created)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
      [code, kind, value, status, maxRedemptions, perUserLimit, accountSizes && JSON.stringify(accountSizes), products && JSON.stringify(products),
        internal, startsAt, expiresAt, user])
    for (const id of planSlugs ? await planIds(planSlugs) : []) await client.query('INSERT INTO coupon_challenge_plans (coupon_id, challenge_plan_id) VALUES ($1,$2)', [c.id, id])
    for (const u of allowedUsers) await client.query('INSERT INTO coupon_allowed_users (coupon_id, user_id) VALUES ($1,$2)', [c.id, u.id])
    await client.query('COMMIT')
    return c
  } catch (e) { await client.query('ROLLBACK'); throw e } finally { client.release() }
}
const events = async id => (await pool.query('SELECT from_state, to_state FROM purchase_order_events WHERE purchase_order_id=$1 ORDER BY id', [id])).rows
const orderRow = async id => (await pool.query('SELECT * FROM purchase_orders WHERE id=$1', [id])).rows[0]
const settle = () => new Promise(r => setTimeout(r, 250))
/* DePay deliveries verify asynchronously after the 200 response: wait for the outcome */
const until = async (fn, ms = 4000) => { const t = Date.now(); while (!(await fn()) && Date.now() - t < ms) await new Promise(r => setTimeout(r, 100)) }

await pool.query(`SELECT 1 FROM challenge_plans WHERE slug=$1`, [PLAN]).then(r => { if (!r.rowCount) throw new Error('run npm run seed-plans first') })

/* ================= pricing ================= */
test('P1 coupon pricing: percent rounds half-up to cents, fixed is capped at the price, 100% is zero', () => {
  assert.deepEqual(applyCoupon('80.00', { kind: 'percent', value: '12.5' }), { list: '80.00', discount: '10.00', net: '70.00' })
  assert.deepEqual(applyCoupon('44.00', { kind: 'percent', value: '33.33' }), { list: '44.00', discount: '14.67', net: '29.33' })
  assert.deepEqual(applyCoupon('80.00', { kind: 'fixed', value: '25' }), { list: '80.00', discount: '25.00', net: '55.00' })
  assert.deepEqual(applyCoupon('80.00', { kind: 'fixed', value: '500' }), { list: '80.00', discount: '80.00', net: '0.00' })
  assert.deepEqual(applyCoupon('80.00', { kind: 'percent', value: '100' }), { list: '80.00', discount: '80.00', net: '0.00' })
  assert.deepEqual(applyCoupon('80.00', null), { list: '80.00', discount: '0.00', net: '80.00' })
})

test('P2 payment is not tied to the Arbitrum auth chain: every supported, complete chain is usable', () => {
  assert.equal(paymentsReady(), true)
  for (const chainId of [1, 8453, 10, 137, 56, 43114, 100, 480]) assert.equal(paymentsReady({ ...cfg(), chainId }), true, String(chainId))
  for (const chainId of [421614, 999999]) assert.equal(paymentsReady({ ...cfg(), chainId }), false, 'unsupported ' + chainId)
  assert.equal(paymentsReady({ ...cfg(), receiver: null }), false, 'no receiver')
})

test('P3 the quote is computed by the server from the plan of record and the coupon', async () => {
  const u = await newUser()
  const plain = await call('POST', '/purchases/quote', { user: u, body: { planSlug: PLAN, accountSize: SIZE, priceUsd: 1 } })
  assert.equal(plain.status, 200); assert.equal(plain.data.priceUsd, '80.00'); assert.equal(plain.data.paymentRequired, true)
  const c = await createCoupon({ kind: 'percent', value: 25 })
  const q = await call('POST', '/purchases/quote', { user: u, body: { planSlug: PLAN, accountSize: SIZE, couponCode: c.code.toLowerCase() } })
  assert.equal(q.status, 200); assert.deepEqual([q.data.listPriceUsd, q.data.discountUsd, q.data.priceUsd], ['80.00', '20.00', '60.00'])
  assert.equal((await call('POST', '/purchases/quote', { user: u, body: { planSlug: PLAN, accountSize: 12345 } })).data.error, 'invalid_account_size')
  assert.equal((await call('POST', '/purchases/quote', { body: { planSlug: PLAN, accountSize: SIZE } })).status, 401)
})

/* ================= coupon validation ================= */
test('C1 coupon restrictions: unknown, inactive, revoked, not started, expired, product, model, size, customer-restricted', async () => {
  const u = await newUser()
  const q = code => call('POST', '/purchases/quote', { user: u, body: { planSlug: PLAN, accountSize: SIZE, couponCode: code } })
  assert.equal((await q('NOPE-NOPE')).data.error, 'coupon_not_found')
  assert.equal((await q('bad code!')).data.error, 'coupon_invalid')
  assert.equal((await q((await createCoupon({ kind: 'fixed', value: 5, status: 'inactive' })).code)).data.error, 'coupon_disabled')
  assert.equal((await q((await createCoupon({ kind: 'fixed', value: 5, status: 'revoked' })).code)).data.error, 'coupon_revoked')
  assert.equal((await q((await createCoupon({ kind: 'fixed', value: 5, startsAt: new Date(Date.now() + 864e5).toISOString() })).code)).data.error, 'coupon_not_started')
  assert.equal((await q((await createCoupon({ kind: 'fixed', value: 5, expiresAt: new Date(Date.now() - 1000).toISOString() })).code)).data.error, 'coupon_expired')
  assert.equal((await q((await createCoupon({ kind: 'fixed', value: 5, products: ['perpetual'] })).code)).data.error, 'coupon_not_applicable')
  assert.equal((await q((await createCoupon({ kind: 'fixed', value: 5, planSlugs: ['instant'] })).code)).data.error, 'coupon_not_applicable')
  assert.equal((await q((await createCoupon({ kind: 'fixed', value: 5, accountSizes: [5000] })).code)).data.error, 'coupon_not_applicable')
  const mine = await createCoupon({ kind: 'fixed', value: 5, allowedUsers: [await newUser()] })
  assert.equal((await q(mine.code)).data.error, 'coupon_not_found', 'restricted coupons are invisible to other users')
  const ok = await createCoupon({ kind: 'fixed', value: 5, products: ['prop'], planSlugs: [PLAN], accountSizes: [String(SIZE)], allowedUsers: [u] })
  assert.equal((await q(ok.code.toLowerCase())).data.priceUsd, '75.00')
})

test('C2 internal testing coupons: 1–2 named test accounts and a finite limit; nobody else can use them', async () => {
  await assert.rejects(createCoupon({ kind: 'percent', value: 100, internal: true }), /coupons_internal_limited/, 'internal needs a usage limit')
  await assert.rejects(createCoupon({ kind: 'percent', value: 101 }), /coupons_percent_range/)
  const [a, b, c, outsider] = [await newUser(), await newUser(), await newUser(), await newUser()]
  await assert.rejects(createCoupon({ kind: 'percent', value: 100, internal: true, maxRedemptions: 3, allowedUsers: [a, b, c] }), /internal_coupon_max_two_test_accounts/)
  const orphan = await createCoupon({ kind: 'percent', value: 100, internal: true, maxRedemptions: 1 })
  assert.equal((await order(a, { couponCode: orphan.code })).data.error, 'coupon_not_found', 'an internal coupon without test accounts is unusable')
  const cp = await createCoupon({ kind: 'percent', value: 100, internal: true, allowedUsers: [a, b], maxRedemptions: 2 })
  assert.equal((await order(outsider, { couponCode: cp.code })).data.error, 'coupon_not_found')
  const ra = await order(a, { couponCode: cp.code })
  assert.equal(ra.status, 200); assert.deepEqual([ra.data.order.lifecycle_state, ra.data.order.payment_method], ['provisioned', 'internal_coupon'])
  assert.equal((await order(b, { couponCode: cp.code })).status, 200)
  assert.equal((await order(a, { couponCode: cp.code })).data.error, 'coupon_exhausted')
})

test('C3 audit: Directus writes are attributed to the Directus user; deactivate, revoke (final), pricing lock, read API', async () => {
  const editor = crypto.randomUUID()
  const c = await createCoupon({ kind: 'percent', value: 10, maxRedemptions: 5, user: editor })
  await pool.query('UPDATE coupons SET max_redemptions=9, name=$2, user_updated=$3 WHERE id=$1', [c.id, 'Launch', editor])
  await pool.query(`UPDATE coupons SET status='inactive', user_updated=$2 WHERE id=$1`, [c.id, editor])
  await pool.query(`UPDATE coupons SET status='active', user_updated=$2 WHERE id=$1`, [c.id, editor])
  const u = await newUser()
  const o = await order(u, { couponCode: c.code })
  assert.equal(o.status, 200); assert.equal(o.data.order.price_usd, '72.00'); assert.equal(o.data.order.coupon_code, c.code)
  assert.equal((await pool.query('SELECT uses_reserved FROM coupons WHERE id=$1', [c.id])).rows[0].uses_reserved, 1, 'usage counter visible in Directus')
  await assert.rejects(pool.query('UPDATE coupons SET value=50 WHERE id=$1', [c.id]), /coupon_pricing_locked/)
  await pool.query(`UPDATE coupons SET status='revoked', user_updated=$2 WHERE id=$1`, [c.id, editor])
  await assert.rejects(pool.query(`UPDATE coupons SET status='active' WHERE id=$1`, [c.id]), /coupon_revoked_is_final/)
  const audit = (await pool.query('SELECT actor, action FROM coupon_audit WHERE coupon_id=$1 ORDER BY id', [c.id])).rows
  assert.deepEqual(audit.map(a => a.action), ['created', 'updated', 'deactivated', 'activated', 'revoked'])
  assert.ok(audit.every(a => a.actor === `directus:${editor}`), JSON.stringify(audit))
  await assert.rejects(pool.query('UPDATE coupon_audit SET action=$1 WHERE coupon_id=$2', ['x', c.id]), /append_only/)
  /* operator read API (Directus is the editing UI) */
  assert.equal((await call('GET', '/admin/coupons')).status, 403)
  assert.equal((await call('GET', `/admin/coupons/${c.id}/redemptions`, { admin: true })).data.redemptions[0].purchase_order_id, o.data.order.id)
  assert.equal((await call('GET', `/admin/coupons/${c.id}/orders`, { admin: true })).data.orders[0].id, o.data.order.id)
  assert.equal((await call('GET', `/admin/coupons/${c.id}/audit`, { admin: true })).data.audit.length, 5)
  /* an order at another price than the page showed is refused, not created */
  const count = async () => Number((await pool.query('SELECT count(*) AS n FROM purchase_orders WHERE user_id=$1', [u.id])).rows[0].n)
  const before = await count(), stale = await order(u, { expectedPriceUsd: '0.01' })
  assert.deepEqual([stale.status, stale.data.error], [409, 'price_changed'])
  assert.equal((await order(u, { expectedPriceUsd: 'abc' })).status, 409)
  assert.equal(await count(), before)
  /* cancelling the order releases the reservation */
  assert.equal((await call('POST', `/purchases/orders/${o.data.order.id}/cancel`, { user: u, body: {} })).status, 200)
  assert.equal((await pool.query('SELECT status FROM coupon_redemptions WHERE purchase_order_id=$1', [o.data.order.id])).rows[0].status, 'released')
  assert.equal((await pool.query('SELECT uses_reserved FROM coupons WHERE id=$1', [c.id])).rows[0].uses_reserved, 0)
})

test('C4 relation edits (challenge models, allowed customers) are audited; codes are normalized', async () => {
  const tag = crypto.randomBytes(3).toString('hex')
  const c = await createCoupon({ code: `  mixed-Case_${tag} `, kind: 'fixed', value: 1 })
  assert.equal(c.code, `MIXED-CASE_${tag.toUpperCase()}`)
  const u = await newUser()
  await pool.query('INSERT INTO coupon_allowed_users (coupon_id, user_id) VALUES ($1,$2)', [c.id, u.id])
  await pool.query('DELETE FROM coupon_allowed_users WHERE coupon_id=$1', [c.id])
  await pool.query('INSERT INTO coupon_challenge_plans (coupon_id, challenge_plan_id) SELECT $1, id FROM challenge_plans WHERE slug=$2', [c.id, PLAN])
  const actions = (await pool.query('SELECT action FROM coupon_audit WHERE coupon_id=$1 ORDER BY id', [c.id])).rows.map(r => r.action)
  assert.deepEqual(actions, ['created', 'allowed_user_insert', 'allowed_user_delete', 'challenge_model_insert'])
})

test('C5 expiry while an order is open: the coupon cannot start new orders after it expires', async () => {
  const c = await createCoupon({ kind: 'fixed', value: 10, expiresAt: new Date(Date.now() + 1500).toISOString() })
  const u = await newUser()
  assert.equal((await order(u, { couponCode: c.code })).status, 200)
  await new Promise(r => setTimeout(r, 1700))
  assert.equal((await order(await newUser(), { couponCode: c.code })).data.error, 'coupon_expired')
})

/* ================= zero-payment flow ================= */
test('Z1 a 100% coupon provisions through the zero-payment flow: no payment row, challenge + invoice, explicit transitions', async () => {
  const u = await newUser()
  const c = await createCoupon({ kind: 'percent', value: 100, maxRedemptions: 10 })
  const r = await order(u, { couponCode: c.code, idempotencyKey: 'zero-1' })
  assert.equal(r.status, 200, JSON.stringify(r.data))
  const o = r.data.order
  assert.deepEqual([o.status, o.lifecycle_state, o.price_usd, o.payment_required, o.payment_method], ['paid', 'provisioned', '0.00', false, 'coupon'])
  assert.equal(r.data.payment, null, 'no payment instructions for a zero-payment order')
  assert.ok(r.data.result.challengeId); assert.ok(r.data.result.invoiceNumber); assert.equal(r.data.result.paymentId, null)
  assert.equal((await pool.query('SELECT count(*)::int n FROM payments WHERE purchase_order_id=$1', [o.id])).rows[0].n, 0)
  assert.equal((await pool.query('SELECT count(*)::int n FROM openfund_challenges WHERE purchase_order_id=$1', [o.id])).rows[0].n, 1)
  assert.equal((await pool.query('SELECT total_usd FROM invoices WHERE purchase_order_id=$1', [o.id])).rows[0].total_usd, '0.00')
  assert.deepEqual(await events(o.id), [
    { from_state: null, to_state: 'awaiting_payment' }, { from_state: 'awaiting_payment', to_state: 'paid' }, { from_state: 'paid', to_state: 'provisioned' }])
  assert.equal((await pool.query('SELECT status FROM coupon_redemptions WHERE purchase_order_id=$1', [o.id])).rows[0].status, 'consumed')
  /* idempotent replay: same key → same order, still one challenge */
  const again = await order(u, { couponCode: c.code, idempotencyKey: 'zero-1' })
  assert.equal(again.data.order.id, o.id)
  assert.equal((await pool.query('SELECT count(*)::int n FROM openfund_challenges WHERE user_id=$1', [u.id])).rows[0].n, 1)
  /* per-user limit (default 1) */
  assert.equal((await order(u, { couponCode: c.code })).data.error, 'coupon_already_used')
  /* never sent to DePay, never verified on-chain */
  assert.equal((await call('POST', '/purchases/verify', { user: u, body: { orderId: o.id, txHash: rndHash() } })).data.error, 'zero_payment_order')
})

test('Z2 a zero-payment order is atomic: a provisioning failure leaves no order, no reservation, no challenge', async () => {
  const u = await newUser()
  const c = await createCoupon({ kind: 'percent', value: 100, maxRedemptions: 5 })
  await pool.query(`CREATE OR REPLACE FUNCTION commerce_test_fail() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'simulated_db_failure'; END $$`)
  await pool.query(`CREATE TRIGGER commerce_test_fail BEFORE INSERT ON invoices FOR EACH ROW WHEN (NEW.total_usd = 0) EXECUTE FUNCTION commerce_test_fail()`)
  try {
    const r = await order(u, { couponCode: c.code })
    assert.equal(r.status, 500)
  } finally { await pool.query('DROP TRIGGER commerce_test_fail ON invoices') }
  assert.equal((await pool.query('SELECT count(*)::int n FROM purchase_orders WHERE user_id=$1', [u.id])).rows[0].n, 0)
  assert.equal((await pool.query('SELECT count(*)::int n FROM coupon_redemptions WHERE user_id=$1', [u.id])).rows[0].n, 0)
  const retry = await order(u, { couponCode: c.code })
  assert.equal(retry.data.order.lifecycle_state, 'provisioned', 'the user can simply retry after recovery')
})

test('Z3 a 100% coupon order earns no commission, keeps the first-paid-purchase slot and is not revenue', async () => {
  const amb = await newUser(), cust = await newUser()
  const { rows: [app] } = await pool.query(`INSERT INTO partner_applications (user_id, role, status, contact_email, payload, terms_version)
    VALUES ($1,'ambassador','approved','a@example.test','{}','ambassador-2026-11') RETURNING id`, [amb.id])
  const refCode = 'AMB' + crypto.randomBytes(4).toString('hex').toUpperCase()
  await pool.query(`INSERT INTO ambassador_profiles (user_id, application_id, referral_code, approved_by) VALUES ($1,$2,$3,'test')`, [amb.id, app.id, refCode])
  await pool.query(`INSERT INTO ambassador_attributions (referred_user_id, ambassador_user_id, referral_code, source, attributed_at)
    VALUES ($1,$2,$3,'signup', now() - interval '1 minute')`, [cust.id, amb.id, refCode])
  const before = (await pool.query(`SELECT coalesce(sum(price_usd),0) AS g FROM purchase_orders WHERE status='paid' AND payment_required`)).rows[0].g
  const free = await createCoupon({ kind: 'percent', value: 100, internal: true, maxRedemptions: 1, allowedUsers: [cust] })
  const z = await order(cust, { couponCode: free.code })
  assert.equal(z.data.order.payment_method, 'internal_coupon')
  assert.equal((await pool.query('SELECT count(*)::int n FROM referral_commissions WHERE purchase_order_id=$1', [z.data.order.id])).rows[0].n, 0, 'no commission on a free order')
  chain = { mode: 'ok' }
  const paid = (await order(cust)).data.order
  assert.equal((await call('POST', '/purchases/verify', { user: cust, body: { orderId: paid.id, txHash: rndHash() } })).status, 200)
  const earned = (await pool.query(`SELECT amount_usd FROM referral_commissions WHERE purchase_order_id=$1 AND entry_type='earned'`, [paid.id])).rows
  assert.deepEqual(earned.map(r => r.amount_usd), ['8.00'], 'the first PAID purchase still earns 10%')
  const after = (await pool.query(`SELECT coalesce(sum(price_usd),0) AS g FROM purchase_orders WHERE status='paid' AND payment_required`)).rows[0].g
  assert.equal(Number(after) - Number(before), 80, 'only the paid order counts as revenue')
})

/* ================= concurrency ================= */
test('R1 coupon redemption race: 12 users at once on a 3-use 100% coupon → exactly 3 accounts', async () => {
  const c = await createCoupon({ kind: 'percent', value: 100, maxRedemptions: 3 })
  const users = await Promise.all(Array.from({ length: 12 }, newUser))
  const rs = await Promise.all(users.map(u => order(u, { couponCode: c.code })))
  assert.equal(rs.filter(r => r.status === 200).length, 3)
  assert.equal(rs.filter(r => r.data?.error === 'coupon_exhausted').length, 9)
  assert.equal((await pool.query(`SELECT count(*)::int n FROM openfund_challenges ch JOIN purchase_orders o ON o.id=ch.purchase_order_id WHERE o.coupon_id=$1`, [c.id])).rows[0].n, 3)
})

test('R2 one user, 10 parallel requests, per-user limit 1, unlimited total → exactly one redemption', async () => {
  const c = await createCoupon({ kind: 'percent', value: 100 })
  const u = await newUser()
  const rs = await Promise.all(Array.from({ length: 10 }, () => order(u, { couponCode: c.code })))
  assert.equal(rs.filter(r => r.status === 200).length, 1)
  assert.equal(rs.filter(r => r.data?.error === 'coupon_already_used').length, 9)
})

test('R3 simultaneous purchases with one idempotency key → one order', async () => {
  const u = await newUser()
  const rs = await Promise.all(Array.from({ length: 8 }, () => order(u, { idempotencyKey: 'same-key' })))
  assert.ok(rs.every(r => r.status === 200), JSON.stringify(rs.map(r => r.data)))
  assert.equal(new Set(rs.map(r => r.data.order.id)).size, 1)
  assert.equal((await pool.query('SELECT count(*)::int n FROM purchase_orders WHERE user_id=$1', [u.id])).rows[0].n, 1)
})

/* ================= lifecycle ================= */
test('L1 invalid transitions and pricing changes are rejected by the database; refunds are explicit states', async () => {
  const u = await newUser()
  const o = (await order(u)).data.order
  await assert.rejects(pool.query(`UPDATE purchase_orders SET lifecycle_state='provisioned' WHERE id=$1`, [o.id]).then(() =>
    pool.query(`UPDATE purchase_orders SET lifecycle_state='awaiting_payment' WHERE id=$1`, [o.id])), /invalid_order_transition/)
  await assert.rejects(pool.query(`UPDATE purchase_orders SET price_usd=1 WHERE id=$1`, [o.id]), /order_pricing_immutable/)
  await assert.rejects(pool.query(`UPDATE purchase_order_events SET to_state='x' WHERE purchase_order_id=$1`, [o.id]), /append_only/)
  await assert.rejects(pool.query(`DELETE FROM purchase_order_events WHERE purchase_order_id=$1`, [o.id]), /append_only/)
  const u2 = await newUser()
  const paid = (await order(u2)).data.order
  const tx = rndHash()
  assert.equal((await call('POST', '/purchases/verify', { user: u2, body: { orderId: paid.id, txHash: tx } })).status, 200)
  const pay = (await pool.query('SELECT id FROM payments WHERE purchase_order_id=$1', [paid.id])).rows[0]
  await pool.query(`INSERT INTO payment_adjustments (payment_id, purchase_order_id, kind, amount_usd, reference, recorded_by) VALUES ($1,$2,'refund',30,'r1','admin:test')`, [pay.id, paid.id])
  assert.equal((await orderRow(paid.id)).lifecycle_state, 'partially_refunded')
  await pool.query(`INSERT INTO payment_adjustments (payment_id, purchase_order_id, kind, amount_usd, reference, recorded_by) VALUES ($1,$2,'refund',50,'r2','admin:test')`, [pay.id, paid.id])
  const final = await orderRow(paid.id)
  assert.deepEqual([final.lifecycle_state, final.status, final.price_usd], ['refunded', 'paid', '80.00'], 'the purchase record itself is preserved')
  const hist = (await call('GET', `/purchases/orders/${paid.id}/events`, { user: u2 })).data.events.map(e => e.to_state)
  assert.deepEqual(hist, ['awaiting_payment', 'paid', 'provisioned', 'partially_refunded', 'refunded'])
  assert.equal((await call('GET', `/purchases/orders/${paid.id}/events`, { user: u })).data.events.length, 0, 'history is owner-scoped')
})

test('L2 an order with a detected payment cannot be cancelled by its owner', async () => {
  const u = await newUser()
  const o = (await order(u)).data.order
  await pool.query(`UPDATE purchase_orders SET lifecycle_state='payment_detected' WHERE id=$1`, [o.id])
  assert.equal((await call('POST', `/purchases/orders/${o.id}/cancel`, { user: u, body: {} })).data.error, 'order_not_cancellable')
})

/* ================= DePay ================= */
const depayPost = (path, body, sig) => {
  const raw = JSON.stringify(body)
  return call('POST', path, { raw, headers: sig === null ? {} : { 'x-signature': sig ?? depaySign(raw) } })
}
const verifyOurs = (raw, sig) => crypto.verify('sha256', Buffer.from(raw), { key: openfundKeys.publicKey, padding: crypto.constants.RSA_PKCS1_PSS_PADDING, saltLength: 64 }, Buffer.from(sig, 'base64url'))

test('D1 dynamic configuration: DePay-signed request only; signed Arbitrum-only response with the discounted server price', async () => {
  const u = await newUser()
  const c = await createCoupon({ kind: 'fixed', value: 30 })
  const o = (await order(u, { couponCode: c.code })).data.order
  assert.equal((await depayPost('/purchases/depay/configuration', { orderId: o.id }, null)).status, 401, 'unsigned')
  assert.equal((await depayPost('/purchases/depay/configuration', { orderId: o.id }, depaySign('{}'))).status, 401, 'signature over other bytes')
  assert.equal((await depayPost('/purchases/depay/configuration', { orderId: o.id }, depaySign(JSON.stringify({ orderId: o.id }), openfundKeys.privateKey))).status, 401, 'wrong key')
  const raw = JSON.stringify({ orderId: o.id, priceUsd: 1, receiver: rndAddr() })
  const res = await fetch(BASE + '/purchases/depay/configuration', { method: 'POST', body: raw, headers: { 'Content-Type': 'application/json', 'x-signature': depaySign(raw) } })
  assert.equal(res.status, 200)
  const text = await res.text()
  assert.equal(verifyOurs(text, res.headers.get('x-signature')), true, 'response signed with the Openfund key')
  assert.deepEqual(JSON.parse(text), { accept: [{ blockchain: 'arbitrum', amount: 50, token: USDC_ARBITRUM, receiver: RECEIVER }] })
  assert.equal(res.headers.get('cache-control'), 'no-store')
  assert.equal((await depayPost('/purchases/depay/configuration', { orderId: crypto.randomUUID() })).status, 404, 'missing order')
  await pool.query(`UPDATE purchase_orders SET status='expired' WHERE id=$1`, [o.id])
  assert.equal((await depayPost('/purchases/depay/configuration', { orderId: o.id })).data.error, 'order_not_payable', 'expired order')
})

const callbackBody = (u, o, over = {}) => ({ blockchain: 'arbitrum', transaction: rndHash(), sender: u.wallet, receiver: RECEIVER, token: USDC_ARBITRUM,
  amount: String(o.price_usd), payload: { orderId: o.id }, after_block: '1', commitment: 'confirmed', confirmations: 1,
  created_at: new Date().toISOString(), confirmed_at: new Date().toISOString(), ...over })

test('D2 callback: invalid signature rejected; duplicate deliveries and retries provision exactly once', async () => {
  chain = { mode: 'ok' }
  const u = await newUser()
  const o = (await order(u)).data.order
  const body = callbackBody(u, o)
  assert.equal((await depayPost('/purchases/depay/callback', body, depaySign('tampered'))).status, 401)
  const rs = await Promise.all(Array.from({ length: 5 }, () => depayPost('/purchases/depay/callback', body)))
  assert.ok(rs.every(r => r.status === 200))
  await until(async () => (await orderRow(o.id)).lifecycle_state === 'provisioned')
  const row = await orderRow(o.id)
  assert.equal(row.lifecycle_state, 'provisioned')
  for (const [t, n] of [['payments', 1], ['openfund_challenges', 1], ['invoices', 1], ['payment_attempts', 1]])
    assert.equal((await pool.query(`SELECT count(*)::int n FROM ${t} WHERE purchase_order_id=$1`, [o.id])).rows[0].n, n, t)
  assert.equal((await pool.query(`SELECT count(*)::int n FROM depay_events WHERE tx_hash=$1`, [body.transaction])).rows[0].n, 1, 'retries recorded once')
  await assert.rejects(pool.query(`DELETE FROM depay_events WHERE tx_hash=$1`, [body.transaction]), /append_only/)
  await assert.rejects(pool.query(`UPDATE depay_events SET outcome='x' WHERE tx_hash=$1`, [body.transaction]), /append_only/)
  /* a late retry after provisioning is still a 200 and changes nothing */
  assert.equal((await depayPost('/purchases/depay/callback', body)).status, 200)
  await settle()
  assert.equal((await pool.query(`SELECT count(*)::int n FROM openfund_challenges WHERE purchase_order_id=$1`, [o.id])).rows[0].n, 1)
})

test('D3 callback validation: unconfigured chain ignored; wrong receiver / wrong amount go to review, never paid', async () => {
  const u = await newUser()
  const o = (await order(u)).data.order
  const other = callbackBody(u, o, { blockchain: 'ethereum' })
  assert.equal((await depayPost('/purchases/depay/callback', other)).data.recorded, false)
  assert.equal((await pool.query(`SELECT outcome FROM depay_events WHERE tx_hash=$1`, [other.transaction])).rows[0].outcome, 'ignored:unsupported_chain')
  chain = { mode: 'wrong_receiver' }
  const wrong = callbackBody(u, o, { receiver: rndAddr() })
  assert.equal((await depayPost('/purchases/depay/callback', wrong)).data.recorded, true)
  await until(async () => {
    const attempt = (await pool.query('SELECT status FROM payment_attempts WHERE tx_hash=$1', [wrong.transaction])).rows[0]
    return attempt && attempt.status !== 'pending'
  })
  assert.equal((await pool.query(`SELECT outcome FROM depay_events WHERE tx_hash=$1`, [wrong.transaction])).rows[0].outcome, 'hint_registered:wrong_receiver')
  let a = (await pool.query(`SELECT * FROM payment_attempts WHERE tx_hash=$1`, [wrong.transaction])).rows[0]
  assert.deepEqual([a.status, a.classification, a.review_status], ['rejected', 'wrong_receiver', 'open'])
  chain = { mode: 'insufficient' }
  const under = callbackBody(u, o)
  await depayPost('/purchases/depay/callback', under)
  await until(async () => {
    const attempt = (await pool.query('SELECT status FROM payment_attempts WHERE tx_hash=$1', [under.transaction])).rows[0]
    return attempt && attempt.status !== 'pending'
  })
  a = (await pool.query(`SELECT * FROM payment_attempts WHERE tx_hash=$1`, [under.transaction])).rows[0]
  assert.deepEqual([a.status, a.classification, a.review_status], ['rejected', 'underpayment', 'open'])
  assert.equal((await orderRow(o.id)).status, 'pending', 'never paid by a callback alone')
  /* order identity: the signed order id decides whose order is paid — a
     payment for someone else's order credits THAT order, never the payer's */
  const stranger = await newUser()
  const theirs = (await order(stranger)).data.order
  chain = { mode: 'ok' }
  /* OF-2026-11-05: by default a payment signed by another wallet is held for review */
  const held = callbackBody(u, theirs)
  assert.equal((await depayPost('/purchases/depay/callback', held)).data.recorded, true)
  await until(async () => (await pool.query(`SELECT classification FROM payment_attempts WHERE tx_hash=$1`, [held.transaction])).rows[0]?.classification === 'payer_review')
  assert.notEqual((await orderRow(theirs.id)).lifecycle_state, 'provisioned')
  /* the owner's explicit opt-in restores gift payments */
  const gift = callbackBody(u, theirs)
  process.env.DEPAY_ATTESTED_ANY_PAYER = 'true'
  try {
  assert.equal((await depayPost('/purchases/depay/callback', gift)).data.recorded, true)
  /* verification and provisioning finish after the 200: wait for the outcome, not a fixed delay */
  await until(async () => (await orderRow(theirs.id)).lifecycle_state === 'provisioned')
  assert.equal((await orderRow(theirs.id)).lifecycle_state, 'provisioned')
  assert.equal((await pool.query('SELECT user_id FROM openfund_challenges WHERE purchase_order_id=$1', [theirs.id])).rows[0].user_id, stranger.id)
  assert.equal((await orderRow(o.id)).status, 'pending')
  } finally { delete process.env.DEPAY_ATTESTED_ANY_PAYER }
})

test('D4 events: attempt/processing only mark detection, failed is recorded, succeeded verifies; out-of-order safe', async () => {
  chain = { mode: 'ok' }
  const u = await newUser()
  const o = (await order(u)).data.order
  const base = callbackBody(u, o)
  assert.equal((await depayPost('/purchases/depay/events', { ...base, status: 'attempt' }, null)).status, 401)
  assert.equal((await depayPost('/purchases/depay/events', { ...base, status: 'attempt', transaction: null })).status, 200)
  assert.equal((await orderRow(o.id)).lifecycle_state, 'awaiting_payment', 'attempt without a transaction changes nothing')
  /* succeeded arrives BEFORE processing (out of order) */
  chain = { mode: 'rpc_down' }
  assert.equal((await depayPost('/purchases/depay/events', { ...base, status: 'succeeded' })).status, 200)
  await until(async () => (await pool.query('SELECT error_code FROM payment_attempts WHERE tx_hash=$1', [base.transaction])).rows[0]?.error_code === 'rpc_unavailable')
  let row = await orderRow(o.id)
  assert.deepEqual([row.status, row.lifecycle_state], ['pending', 'payment_detected'], 'RPC down: detected, not paid')
  const a = (await pool.query(`SELECT * FROM payment_attempts WHERE tx_hash=$1`, [base.transaction])).rows[0]
  assert.deepEqual([a.status, a.retryable, a.error_code], ['pending', true, 'rpc_unavailable'])
  assert.equal((await depayPost('/purchases/depay/events', { ...base, status: 'processing' })).status, 200)
  assert.equal((await depayPost('/purchases/depay/events', { ...base, status: 'failed' })).status, 200)
  assert.equal((await orderRow(o.id)).status, 'pending', 'a failed event never changes payment state by itself')
  /* backend recovery after the RPC returns */
  chain = { mode: 'ok' }
  await pool.query(`UPDATE payment_attempts SET last_attempt_at = now() - interval '5 minutes' WHERE tx_hash=$1`, [base.transaction])
  const rec = await recoverPendingPayments({ pool, verifier, minAgeSeconds: 1 })
  assert.ok(rec.recovered >= 1)
  row = await orderRow(o.id)
  assert.deepEqual([row.status, row.lifecycle_state], ['paid', 'provisioned'])
  assert.deepEqual((await events(o.id)).map(e => e.to_state), ['awaiting_payment', 'payment_detected', 'paid', 'provisioned'])
  const kinds = (await pool.query(`SELECT status FROM depay_events WHERE tx_hash=$1 ORDER BY id`, [base.transaction])).rows.map(r => r.status)
  assert.deepEqual(kinds, ['succeeded', 'processing', 'failed'])
})

test('D5 database failure during a callback returns 500 so DePay retries; the retry succeeds', async () => {
  chain = { mode: 'ok' }
  const u = await newUser()
  const o = (await order(u)).data.order
  const body = callbackBody(u, o)
  await pool.query(`CREATE OR REPLACE FUNCTION commerce_test_fail() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'simulated_db_failure'; END $$`)
  await pool.query(`CREATE TRIGGER commerce_test_fail BEFORE INSERT ON depay_events FOR EACH ROW EXECUTE FUNCTION commerce_test_fail()`)
  try { assert.equal((await depayPost('/purchases/depay/callback', body)).status, 500) }
  finally { await pool.query('DROP TRIGGER commerce_test_fail ON depay_events') }
  assert.equal((await depayPost('/purchases/depay/callback', body)).status, 200)
  await until(async () => (await orderRow(o.id)).lifecycle_state === 'provisioned')
  assert.equal((await orderRow(o.id)).lifecycle_state, 'provisioned')
})

test('K1 dedicated checkout: customer details on the order, receipt from verified records only, owner-scoped', async () => {
  chain = { mode: 'ok' }
  const u = await newUser()
  assert.equal((await order(u, { customer: { name: 'A', email: 'not-an-email' } })).data.error, 'invalid_email')
  assert.equal((await order(u, { customer: 'x' })).data.error, 'invalid_customer')
  const o = (await order(u, { customer: { name: ' Test Trader ', email: 'Trader@Example.test' }, idempotencyKey: crypto.randomUUID() })).data.order
  assert.deepEqual((await orderRow(o.id)).customer, { name: 'Test Trader', email: 'trader@example.test' })
  let r = await call('GET', `/purchases/orders/${o.id}/receipt`, { user: u })
  assert.equal(r.status, 200)
  assert.deepEqual([r.data.receipt.status, r.data.receipt.payment, r.data.receipt.invoice, r.data.receipt.challenge], ['pending', null, null, null], 'nothing is claimed before verification')
  assert.equal(r.data.receipt.priceUsd, '80.00')
  const stranger = await newUser()
  assert.equal((await call('GET', `/purchases/orders/${o.id}/receipt`, { user: stranger })).status, 404, 'another customer cannot read the receipt')
  const body = { ...callbackBody(u, o), sent_token: '0x' + 'ee'.repeat(20), sent_amount: '0.031' }
  assert.equal((await depayPost('/purchases/depay/callback', body)).status, 200)
  await until(async () => (await orderRow(o.id)).lifecycle_state === 'provisioned')
  r = await call('GET', `/purchases/orders/${o.id}/receipt`, { user: u })
  const rc = r.data.receipt
  assert.deepEqual([rc.status, rc.lifecycleState], ['paid', 'provisioned'])
  assert.equal(rc.payment.txHash, body.transaction)
  assert.equal(rc.payment.blockchain, 'arbitrum')
  assert.deepEqual([rc.payment.settlement.amount, rc.payment.settlement.decimals], ['80', 6], 'settlement amount converted with the verified decimals')
  assert.deepEqual(rc.payment.sent, { token: body.sent_token, amount: '0.031', reported: true }, 'source token is labelled as reported')
  assert.match(rc.invoice.number, /^OF-\d{4}-\d{6}$/)
  assert.ok(rc.challenge.id)
  assert.equal(rc.customer.email, 'trader@example.test')
})

test('T1 FIX2: every new order records the accepted Terms version; a missing or different acceptance is refused', async () => {
  const u = await newUser()
  /* a row from before the column: never given an invented acceptance */
  const { rows: [plan] } = await pool.query(`SELECT id FROM challenge_plans WHERE slug=$1`, [PLAN])
  const { rows: [legacy] } = await pool.query(`INSERT INTO purchase_orders (user_id, challenge_plan_id, account_size_usd, list_price_usd, price_usd)
    VALUES ($1,$2,$3,80,80) RETURNING id, terms_version, terms_accepted_at`, [u.id, plan.id, SIZE])
  assert.deepEqual([legacy.terms_version, legacy.terms_accepted_at], [null, null])
  const before = await orderRow(legacy.id)
  const plans = await call('GET', '/purchases/plans')
  assert.equal(plans.data.termsVersion, BUILT_IN_TERMS_VERSION, 'the catalog names the version to accept')
  const base = { planSlug: PLAN, accountSize: SIZE }
  assert.equal((await call('POST', '/purchases/orders', { user: u, body: base })).data.error, 'terms_not_accepted')
  assert.equal((await call('POST', '/purchases/orders', { user: u, body: { ...base, acceptTerms: false, termsVersion: BUILT_IN_TERMS_VERSION } })).data.error, 'terms_not_accepted')
  const wrong = await call('POST', '/purchases/orders', { user: u, body: { ...base, acceptTerms: true, termsVersion: '2026-11-28' } })
  assert.deepEqual([wrong.status, wrong.data.error], [409, 'terms_version_mismatch'])
  assert.equal((await pool.query('SELECT count(*)::int n FROM purchase_orders WHERE user_id=$1', [u.id])).rows[0].n, 1, 'a refused order writes nothing')
  const ok = await order(u, { idempotencyKey: crypto.randomUUID() })
  assert.equal(ok.status, 200, JSON.stringify(ok.data))
  const row = await orderRow(ok.data.order.id)
  assert.equal(row.terms_version, BUILT_IN_TERMS_VERSION)
  assert.ok(row.terms_accepted_at instanceof Date)
  const receipt = (await call('GET', `/purchases/orders/${row.id}/receipt`, { user: u })).data.receipt
  assert.equal(receipt.terms.version, BUILT_IN_TERMS_VERSION)
  assert.ok(receipt.terms.acceptedAt)
  assert.equal((await call('GET', `/purchases/orders/${legacy.id}/receipt`, { user: u })).data.receipt.terms, null, 'an old order shows no acceptance')
  assert.deepEqual(await orderRow(legacy.id), before, 'the old row is untouched')
  /* the database refuses half an acceptance */
  await assert.rejects(pool.query(`UPDATE purchase_orders SET terms_version='x' WHERE id=$1`, [legacy.id]), /purchase_orders_terms_check/)
  /* a published Terms row without a version names no text: nothing can be accepted */
  await pool.query(`CREATE TABLE IF NOT EXISTS legal_documents (id serial PRIMARY KEY, doc_type text, status text, version text)`)
  const { rows: [doc] } = await pool.query(`INSERT INTO legal_documents (doc_type, status, version) VALUES ('terms','published',NULL) RETURNING id`)
  try {
    assert.equal((await order(u, { idempotencyKey: crypto.randomUUID() })).data.error, 'terms_not_published')
    await pool.query(`UPDATE legal_documents SET version='2026-12-09' WHERE id=$1`, [doc.id])
    assert.equal((await call('GET', '/purchases/plans')).data.termsVersion, '2026-12-09', 'a published row wins over the built-in copy')
    assert.equal((await order(u, { idempotencyKey: crypto.randomUUID() })).data.error, 'terms_version_mismatch')
  } finally { await pool.query('DELETE FROM legal_documents WHERE id=$1', [doc.id]) }
})

test('K2 late attempt/processing events never downgrade a confirmed payment', async () => {
  chain = { mode: 'ok' }
  const u = await newUser()
  const o = (await order(u)).data.order
  const base = callbackBody(u, o)
  await depayPost('/purchases/depay/events', { ...base, status: 'succeeded' })
  await until(async () => (await orderRow(o.id)).lifecycle_state === 'provisioned')
  for (const status of ['attempt', 'processing', 'failed']) assert.equal((await depayPost('/purchases/depay/events', { ...base, status })).status, 200)
  await depayPost('/purchases/depay/callback', base)
  await settle()
  const row = await orderRow(o.id)
  assert.deepEqual([row.status, row.lifecycle_state], ['paid', 'provisioned'])
  assert.equal((await pool.query(`SELECT count(*)::int n FROM openfund_challenges WHERE purchase_order_id=$1`, [o.id])).rows[0].n, 1)
})

test('K3 a verified payment whose provisioning fails stays retryable and is provisioned exactly once by the sweep', async () => {
  chain = { mode: 'ok' }
  const u = await newUser()
  const o = (await order(u)).data.order
  const body = callbackBody(u, o)
  await pool.query(`CREATE OR REPLACE FUNCTION commerce_test_fail() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'simulated_issuance_failure'; END $$`)
  await pool.query(`CREATE TRIGGER commerce_test_issuance BEFORE INSERT ON invoices FOR EACH ROW EXECUTE FUNCTION commerce_test_fail()`)
  try {
    assert.equal((await depayPost('/purchases/depay/callback', body)).status, 200)
    await until(async () => (await pool.query(`SELECT error_code FROM payment_attempts WHERE tx_hash=$1`, [body.transaction])).rows[0]?.error_code === 'provisioning_retry')
  } finally { await pool.query('DROP TRIGGER commerce_test_issuance ON invoices') }
  const a = (await pool.query(`SELECT status, retryable, error_code FROM payment_attempts WHERE tx_hash=$1`, [body.transaction])).rows[0]
  assert.deepEqual([a.status, a.retryable, a.error_code], ['pending', true, 'provisioning_retry'])
  let row = await orderRow(o.id)
  assert.deepEqual([row.status, row.lifecycle_state], ['pending', 'payment_detected'], 'the payment is kept as detected; no second payment is requested')
  await pool.query(`UPDATE payment_attempts SET last_attempt_at = now() - interval '5 minutes' WHERE tx_hash=$1`, [body.transaction])
  await recoverPendingPayments({ pool, verifier, minAgeSeconds: 1 })
  await recoverPendingPayments({ pool, verifier, minAgeSeconds: 0 })
  row = await orderRow(o.id)
  assert.deepEqual([row.status, row.lifecycle_state], ['paid', 'provisioned'])
  for (const t of ['payments', 'openfund_challenges', 'invoices'])
    assert.equal((await pool.query(`SELECT count(*)::int n FROM ${t} WHERE purchase_order_id=$1`, [o.id])).rows[0].n, 1, t)
})

test('D6 without the DePay verify key the DePay routes are closed', async () => {
  const saved = process.env.DEPAY_VERIFY_PUBLIC_KEY
  delete process.env.DEPAY_VERIFY_PUBLIC_KEY
  try {
    for (const p of ['/purchases/depay/configuration', '/purchases/depay/callback', '/purchases/depay/events'])
      assert.equal((await depayPost(p, { orderId: crypto.randomUUID() })).status, 404, p)
  } finally { process.env.DEPAY_VERIFY_PUBLIC_KEY = saved }
})

/* ================= multi-chain DePay ================= */
const SOL_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v' /* USDC mint on Solana (public) */
const SOL_RECEIVER = '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM'
const BASE_USDC = '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913' /* USDC on Base (public) */
const withChains = async (chains, fn) => {
  const saved = process.env.PURCHASE_PAYMENT_CHAINS
  process.env.PURCHASE_PAYMENT_CHAINS = JSON.stringify(chains)
  try { return await fn() } finally { if (saved === undefined) delete process.env.PURCHASE_PAYMENT_CHAINS; else process.env.PURCHASE_PAYMENT_CHAINS = saved }
}
const MULTI = [
  { blockchain: 'arbitrum', token: USDC_ARBITRUM, receiver: RECEIVER, tokenDecimals: 6 },
  { blockchain: 'base', token: BASE_USDC, receiver: RECEIVER, tokenDecimals: 6 },
  { blockchain: 'solana', token: SOL_MINT, receiver: SOL_RECEIVER, tokenDecimals: 6 },
]
const solSig = () => { const A = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'; return Array.from(crypto.randomBytes(88), b => A[b % A.length]).join('') }
const seen = []
const recordingVerifier = async (txId, expect) => { seen.push({ txId, expect }); return verifier(txId, expect) }
/* OF-2026-11-05: DePay-attested payments from a wallet other than the order
   owner's settle only when the owner opted in (DEPAY_ATTESTED_ANY_PAYER) */
const anyPayer = async fn => { const prev = process.env.DEPAY_ATTESTED_ANY_PAYER; process.env.DEPAY_ATTESTED_ANY_PAYER = 'true'
  try { return await fn() } finally { if (prev === undefined) delete process.env.DEPAY_ATTESTED_ANY_PAYER; else process.env.DEPAY_ATTESTED_ANY_PAYER = prev } }

test('M1 dynamic configuration offers every configured settlement chain, each with its own token and receiver', async () => withChains(MULTI, async () => {
  const u = await newUser()
  const o = (await order(u)).data.order
  const raw = JSON.stringify({ orderId: o.id })
  const r = await fetch(BASE + '/purchases/depay/configuration', { method: 'POST', body: raw, headers: { 'Content-Type': 'application/json', 'x-signature': depaySign(raw) } })
  const text = await r.text()
  assert.equal(r.status, 200); assert.equal(verifyOurs(text, r.headers.get('x-signature')), true)
  assert.deepEqual(JSON.parse(text).accept, [
    { blockchain: 'arbitrum', amount: 80, token: USDC_ARBITRUM, receiver: RECEIVER },
    { blockchain: 'base', amount: 80, token: BASE_USDC, receiver: RECEIVER },
    { blockchain: 'solana', amount: 80, token: SOL_MINT, receiver: SOL_RECEIVER },
  ])
  const plans = await call('GET', '/purchases/plans')
  assert.deepEqual(plans.data.payment.chains.map(c => c.blockchain), ['arbitrum', 'base', 'solana'])
}))

test('M2 a Base payment (non-Arbitrum EVM) from ANY wallet, attested by DePay, is verified on Base and settles the order', async () => anyPayer(() => withChains(MULTI, async () => {
  const u = await newUser()
  const o = (await order(u)).data.order
  const otherWallet = rndAddr()
  seen.length = 0
  const body = { ...callbackBody(u, o), blockchain: 'base', sender: otherWallet, receiver: RECEIVER,
    /* DePay: token/amount = what the receiver gets; sent_token/sent_amount = what the payer sent */
    token: BASE_USDC, amount: o.price_usd, sent_token: '0x' + 'ee'.repeat(20), sent_amount: '0.031' }
  const app2 = express()
  app2.use(express.json({ verify: (req, res, buf) => { req.rawBody = buf } }))
  app2.use(purchaseRoutes({ pool, requireAuth, audit: async () => {}, verifier: recordingVerifier }))
  app2.use((err, req, res, next) => res.status(err.status || 500).json({ error: err.message }))
  const srv = await new Promise(r => { const x = app2.listen(0, '127.0.0.1', () => r(x)) })
  try {
    const raw = JSON.stringify(body)
    const res = await fetch(`http://127.0.0.1:${srv.address().port}/purchases/depay/callback`, { method: 'POST', body: raw, headers: { 'Content-Type': 'application/json', 'x-signature': depaySign(raw) } })
    assert.equal(res.status, 200)
    await until(async () => (await orderRow(o.id)).lifecycle_state === 'provisioned')
  } finally { srv.close() }
  const v = seen.find(x => x.txId === body.transaction)
  assert.ok(v, 'verified')
  assert.deepEqual([v.expect.chainId, v.expect.token, v.expect.receiver, v.expect.requireSender], [8453, BASE_USDC, RECEIVER, false])
  const row = await orderRow(o.id)
  assert.equal(row.lifecycle_state, 'provisioned')
  const pay = (await pool.query('SELECT chain_id, blockchain, token_address, source_token, source_amount FROM payments WHERE purchase_order_id=$1', [o.id])).rows[0]
  assert.deepEqual(pay, { chain_id: 8453, blockchain: 'base', token_address: BASE_USDC, source_token: '0x' + 'ee'.repeat(20), source_amount: '0.031' },
    'settlement (verified) and source (reported) are recorded separately')
})))

test('M3 a manual hash submission still requires the customer wallet; unsupported chains are refused; Solana manual entry is bound by the order memo', async () => withChains(MULTI, async () => {
  const u = await newUser()
  const o = (await order(u)).data.order
  seen.length = 0
  const r = await call('POST', '/purchases/verify', { user: u, body: { orderId: o.id, txHash: rndHash(), chainId: 8453 } })
  assert.equal(r.status, 200)
  assert.equal((await pool.query('SELECT chain_id FROM payments WHERE purchase_order_id=$1', [o.id])).rows[0].chain_id, 8453)
  const o2 = (await order(u)).data.order
  assert.equal((await call('POST', '/purchases/verify', { user: u, body: { orderId: o2.id, txHash: rndHash(), chainId: 137 } })).data.error, 'unsupported_chain', 'Polygon is not configured')
  /* Solana manual payment (ADR 0028): accepted for on-chain verification on Solana; the
     binding to the order is the order id in an SPL Memo (test/manual-payments.test.mjs N1, M2) */
  const solR = await call('POST', '/purchases/verify', { user: u, body: { orderId: o2.id, txHash: solSig(), chainId: 501 } })
  assert.equal(solR.status, 200, JSON.stringify(solR.data))
  assert.equal((await pool.query('SELECT chain_id FROM payments WHERE purchase_order_id=$1', [o2.id])).rows[0].chain_id, 501)
  const o3 = (await order(u)).data.order
  assert.equal((await depayPost('/purchases/depay/callback', { ...callbackBody(u, o3), blockchain: 'polygon' })).data.recorded, false)
}))

test('M4 Solana: signatures stay case-sensitive, verification is non-EVM, and the same id on two chains never collides', async () => anyPayer(() => withChains(MULTI, async () => {
  const u = await newUser()
  const o = (await order(u)).data.order
  const sig = solSig()
  const body = { ...callbackBody(u, o), blockchain: 'solana', transaction: sig, sender: SOL_RECEIVER.split('').reverse().join(''), receiver: SOL_RECEIVER, token: SOL_MINT }
  assert.equal((await depayPost('/purchases/depay/callback', body)).data.recorded, true)
  await until(async () => (await orderRow(o.id)).lifecycle_state === 'provisioned')
  const pay = (await pool.query('SELECT chain_id, tx_hash, blockchain FROM payments WHERE purchase_order_id=$1', [o.id])).rows[0]
  assert.deepEqual(pay, { chain_id: 501, tx_hash: sig, blockchain: 'solana' })
  /* invalid Solana signature format */
  const o2 = (await order(u)).data.order
  assert.equal((await depayPost('/purchases/depay/callback', { ...body, payload: { orderId: o2.id }, transaction: '0x' + 'ab'.repeat(32) })).data.recorded, false)
})))

test('M5 Solana verifier: settlement mint delta to the receiver, failures and wrong mint/receiver are classified', async () => {
  const { analyzeSolanaPayment, createSolanaVerifier } = await import('../solana-verification.js')
  const tx = (delta, { err = null, mint = SOL_MINT, owner = SOL_RECEIVER } = {}) => ({ slot: 5, blockTime: Math.floor(Date.now() / 1000),
    transaction: { message: { accountKeys: [{ pubkey: 'PayerPubkey1111111111111111111111111111111' }, { pubkey: 'DePayR1gQfDmViCPKctnZXNtUgqRwnEqMax8LX9ho1Zg' }] } },
    meta: { err, preTokenBalances: [{ owner, mint, uiTokenAmount: { amount: '1000000' } }], postTokenBalances: [{ owner, mint, uiTokenAmount: { amount: String(1000000 + delta) } }] } })
  const expect = { receiver: SOL_RECEIVER, token: SOL_MINT, minAmountUnits: '80000000', requireSender: false, signature: 'sig' }
  const okv = analyzeSolanaPayment(tx(80000000), expect)
  assert.deepEqual([okv.chainId, okv.amount, okv.route], [501, '80000000', 'depay_solana'])
  assert.throws(() => analyzeSolanaPayment(tx(79999999), expect), e => e.message === 'insufficient_amount')
  assert.throws(() => analyzeSolanaPayment(tx(80000000, { err: { InstructionError: [0, 'Custom'] } }), expect), e => e.message === 'tx_not_successful')
  assert.throws(() => analyzeSolanaPayment(tx(80000000, { mint: 'OtherMint1111111111111111111111111111111111' }), expect), e => e.message === 'wrong_token')
  assert.throws(() => analyzeSolanaPayment(tx(80000000, { owner: 'Someone1111111111111111111111111111111111' }), expect), e => e.message === 'wrong_receiver')
  /* RPC: not yet finalized → retryable; RPC error → retryable rpc_unavailable */
  const pending = createSolanaVerifier({ rpc: async m => (m === 'getTokenSupply' ? { value: { decimals: 6 } } : null) })
  await assert.rejects(pending('sig', { ...expect, priceUsd: '80', notBefore: 0, minConfirmations: 1 }), e => e.message === 'tx_not_final' && e.retryable)
  const down = createSolanaVerifier({ rpcUrl: 'http://127.0.0.1:9' })
  await assert.rejects(down('sig', { ...expect, priceUsd: '80', tokenDecimals: 6, notBefore: 0 }), e => e.message === 'rpc_unavailable' && e.retryable)
})

test('M6 wallet authentication stays Arbitrum-only while payments are multi-chain', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../server.js', import.meta.url), 'utf8')
  assert.match(src, /const AUTH_CHAINS = \[arbitrum\]/)
  assert.doesNotMatch(src, /AUTH_CHAINS = \[[^\]]*(base|mainnet|polygon)/)
})

test('A1 the /api/payments/depay/* URLs configured at DePay run the same signed handlers (production 404 regression)', async () => anyPayer(async () => {
  chain = { mode: 'ok' }
  const u = await newUser()
  const o = (await order(u)).data.order
  /* configuration: unsigned refused, signed answered and signed by Openfund */
  assert.equal((await depayPost('/api/payments/depay/config', { orderId: o.id }, null)).status, 401, 'unsigned alias request')
  for (const path of ['/api/payments/depay/config', '/api/payments/depay/configuration']) {
    const raw = JSON.stringify({ orderId: o.id })
    const res = await fetch(BASE + path, { method: 'POST', body: raw, headers: { 'Content-Type': 'application/json', 'x-signature': depaySign(raw) } })
    assert.equal(res.status, 200, path)
    const text = await res.text()
    assert.equal(verifyOurs(text, res.headers.get('x-signature')), true, path + ' response signed')
    assert.deepEqual(JSON.parse(text), { accept: [{ blockchain: 'arbitrum', amount: LIST, token: USDC_ARBITRUM, receiver: RECEIVER }] })
  }
  /* events + callback through the aliases; a smart-contract wallet payer is passed to the verifier as the attested sender */
  const payer = rndAddr()
  const body = callbackBody(u, o, { sender: payer.toUpperCase().replace('0X', '0x') })
  assert.equal((await depayPost('/api/payments/depay/events', { ...body, status: 'attempt', transaction: null })).status, 200)
  assert.equal((await depayPost('/api/payments/depay/callback', body, depaySign('tampered'))).status, 401)
  const rs = await Promise.all(Array.from({ length: 3 }, () => depayPost('/api/payments/depay/callback', body)))
  assert.ok(rs.every(r => r.status === 200))
  await until(async () => (await orderRow(o.id)).lifecycle_state === 'provisioned')
  assert.equal((await orderRow(o.id)).lifecycle_state, 'provisioned')
  assert.equal(lastExpect.requireSender, false)
  assert.equal(lastExpect.attestedSender, payer.toLowerCase())
  for (const [t, n] of [['payments', 1], ['openfund_challenges', 1], ['invoices', 1]])
    assert.equal((await pool.query(`SELECT count(*)::int n FROM ${t} WHERE purchase_order_id=$1`, [o.id])).rows[0].n, n, t)
}))

test('A2 readiness report names what blocks payments without exposing secret values', () => {
  const r = paymentReadinessReport()
  assert.equal(r.paymentsEnabled, true); assert.equal(r.depayConfiguration, true)
  assert.ok(r.chains.some(c => c.blockchain === 'arbitrum' && c.ready))
  const text = JSON.stringify(r)
  assert.doesNotMatch(text, /PRIVATE KEY|PUBLIC KEY/)
  const saved = { ...process.env }
  try {
    for (const k of ['PURCHASE_PAYMENT_RECEIVER', 'PURCHASE_PAYMENT_TOKEN', 'DEPAY_CONFIG_PRIVATE_KEY']) delete process.env[k]
    process.env.PURCHASE_PAYMENT_DECIMALS = '18'
    const off = paymentReadinessReport()
    assert.equal(off.paymentsEnabled, false)
    assert.deepEqual(off.chains[0].missing, ['receiver'])
    assert.ok(off.problems.some(p => /no settlement chain is complete/.test(p)))
    assert.ok(off.problems.some(p => /DEPAY_CONFIG_PRIVATE_KEY missing/.test(p)))
    process.env.PURCHASE_PAYMENT_CHAINS = JSON.stringify([{ blockchain: 'base', token: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913', receiver: RECEIVER }]) // gitleaks:allow (public USDC contract on Base)
    process.env.PURCHASE_PAYMENT_TOKEN = USDC_ARBITRUM
    const multi = paymentReadinessReport()
    assert.ok(multi.problems.some(p => /legacy .* ignored/.test(p)))
    assert.ok(multi.chains[0].warnings.some(w => /no DePay router/.test(w)))
    process.env.PURCHASE_PAYMENT_CHAINS = '{not json'
    assert.ok(paymentReadinessReport().problems.some(p => /not a JSON array/.test(p)))
  } finally {
    for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k]
    Object.assign(process.env, saved)
  }
})

test('controlled checkout and both Prop lineages use the real evaluation, review and payout engines', async () => {
  /* each profile can be issued once per database (UNIQUE profile): a database
     reused from an earlier run or suite already holds them, so start clean */
  await pool.query(`DELETE FROM controlled_challenge_coupons WHERE profile IN ('instant', 'standard')`)
  const instantOwner = await newUser(), standardOwner = await newUser(), stranger = await newUser()
  const setup = (profile, user, admin = true) => call('POST', '/admin/coupons/controlled', {
    admin, body: { profile, walletAddress: user.wallet },
  })
  const operator = (route, body) => call('POST', '/admin' + route, { admin: true, body })
  const review = (id, action, extra = {}) => operator(`/withdrawals/${id}/review`, { action, ...extra })
  const fetchRow = async (sql, args) => (await pool.query(sql, args)).rows[0]
  const challenge = id => fetchRow('SELECT * FROM openfund_challenges WHERE id=$1', [id])
  const balance = async id => Number((await fetchRow('SELECT balance FROM demo_accounts WHERE id=$1', [id])).balance)
  const request = (user, challengeId) => call('POST', '/withdrawals', {
    user, body: { challengeId, cycle: 'weekly', test_mode: false },
  })
  assert.equal((await setup('instant', instantOwner, false)).status, 403)
  const issuing = await Promise.all([setup('instant', instantOwner), setup('instant', instantOwner)])
  assert.deepEqual(issuing.map(x => x.status).sort(), [201, 409])
  const instantCoupon = issuing.find(x => x.status === 201).data
  const standardIssue = await setup('standard', standardOwner)
  assert.equal(standardIssue.status, 201, JSON.stringify(standardIssue.data))
  const standardCoupon = standardIssue.data
  const quote = (user, planSlug, couponCode) => call('POST', '/purchases/quote', {
    user, body: { planSlug, accountSize: SIZE, couponCode },
  })
  assert.equal((await quote(stranger, 'instant', instantCoupon.code)).status, 404)
  assert.equal((await order(stranger, { planSlug: 'instant', couponCode: instantCoupon.code })).status, 404)
  assert.equal((await quote(instantOwner, 'standard', instantCoupon.code)).status, 409)
  assert.equal((await quote(instantOwner, 'instant', instantCoupon.code)).data.priceUsd, '0.00')

  const checkout = (user, coupon, key = crypto.randomUUID()) => order(user, {
    planSlug: coupon.profile, couponCode: coupon.code, idempotencyKey: key, controlledTest: false,
  })
  const responses = await Promise.all(Array.from({ length: 8 }, () => checkout(instantOwner, instantCoupon)))
  assert.equal(responses.filter(r => r.status === 200).length, 1, JSON.stringify(responses.map(r => [r.status, r.data?.error, r.data?.detail])))
  assert.equal(responses.filter(r => r.status === 409 && r.data.error === 'coupon_exhausted').length, 7)
  const instantPurchase = responses.find(r => r.status === 200).data
  const requestKey = crypto.randomUUID()
  const [a, b] = await Promise.all([checkout(standardOwner, standardCoupon, requestKey), checkout(standardOwner, standardCoupon, requestKey)])
  assert.equal(a.status, 200, JSON.stringify(a.data)); assert.equal(b.status, 200, JSON.stringify(b.data))
  assert.equal(a.data.order.id, b.data.order.id)
  for (const { order: o } of [instantPurchase, a.data]) {
    assert.equal(o.payment_required, false)
    assert.equal((await depayPost('/purchases/depay/configuration', { orderId: o.id })).data.error, 'order_not_payable')
  }
  const instant = await challenge(instantPurchase.result.challengeId)
  assert.equal(instant.status, 'started')
  assert.equal(instant.stage, 0)
  assert.equal(instant.expires_at, null)
  assert.equal(instant.rules_snapshot.conduct.profitableDayRule, null)
  assert.equal(instant.rules_snapshot.rewardCycles[0].consistencyPct, 15)
  assert.equal(instant.rules_snapshot.dailyLossPct, 3)
  await assert.rejects(pool.query(`UPDATE openfund_challenges SET rules_snapshot='{}' WHERE id=$1`, [instant.id]), /controlled_challenge_snapshot_immutable/)
  const s1 = await challenge(a.data.result.challengeId)
  assert.equal(s1.status, 'created')
  assert.equal(s1.rules_snapshot.phase1TargetPct, 1)
  assert.equal(s1.rules_snapshot.phase2TargetPct, 1)
  assert.equal(s1.rules_snapshot.minTradingDays, 0)
  const requestedEarly = await request(instantOwner, instant.id)
  assert.equal(requestedEarly.status, 409)

  // Constant market-day fixture for the real engine; generated marks never reach a venue.
  const trade = async (user, c, exit, { margin = 500, leverage = 10, sl } = {}) => {
    const allowedLeverage = c.rules_snapshot.model === 'standard' && c.stage === 0 ? 1 : 2
    margin = margin * leverage / allowedLeverage
    leverage = allowedLeverage
    prices.value = '50000'
    const opened = await controlledEngine.submitOrder(user.id, {
      market: 'BTC/USD', side: 'long', order_type: 'market', margin, leverage, ...(sl ? { sl } : {}),
    }, crypto.randomUUID(), c.demo_account_id)
    assert.ok(opened.position, JSON.stringify(opened))
    prices.value = String(exit)
    const closed = await controlledEngine.closePosition(user.id, opened.position.id)
    assert.equal(closed.position.status, 'closed')
    return opened.position.id
  }

  await challengeService.start(standardOwner.id, s1.id)
  await trade(standardOwner, s1, 50600)
  assert.equal((await challenge(s1.id)).status, 'started', 'less than 1% is insufficient')
  await trade(standardOwner, s1, 50600)
  assert.equal((await challenge(s1.id)).status, 'passed')
  const s2 = await fetchRow('SELECT * FROM openfund_challenges WHERE parent_challenge_id=$1', [s1.id])
  assert.equal(s2.stage, 2)
  assert.equal(s2.expires_at, null)
  assert.deepEqual(s2.rules_snapshot, s1.rules_snapshot)
  await trade(standardOwner, s2, 51100)
  assert.equal((await challenge(s2.id)).status, 'passed')
  assert.equal((await request(standardOwner, s2.id)).status, 409)
  assert.equal((await call('GET', '/admin/rewards/reviews', { admin: true })).data.reviews.find(r => r.id === s2.id).test_mode, true)
  const approval = await operator(`/rewards/reviews/${s2.id}`, { decision: 'approve', note: 'Controlled test pass' })
  assert.equal(approval.status, 200, JSON.stringify(approval.data))
  const funded = await challenge(approval.data.fundedChallengeId)
  assert.equal(funded.status, 'created')
  assert.equal(funded.rules_snapshot.fundedIb, null)
  assert.deepEqual(funded.rules_snapshot.controlledTest, s1.rules_snapshot.controlledTest)
  assert.equal((await call('POST', `/rewards/accounts/${funded.id}/cycle`, { user: standardOwner, body: { cycle: 'weekly' } })).status, 200)
  await trade(standardOwner, funded, 51200)
  assert.equal((await request(stranger, funded.id)).status, 404)
  const beforeRequest = await balance(funded.demo_account_id)
  assert.ok(beforeRequest > SIZE + 100)
  const pending = await request(standardOwner, funded.id)
  assert.equal(pending.status, 200, JSON.stringify(pending.data))
  assert.equal((await review(pending.data.id, 'simulate')).status, 409)
  assert.equal((await review(pending.data.id, 'reject', { note: 'Review fixture' })).status, 200)
  assert.ok(Math.abs(await balance(funded.demo_account_id) - beforeRequest) < 0.011)
  assert.equal((await call('POST', `/withdrawals/${pending.data.id}/thread`, {
    user: standardOwner, body: { action: 'appeal', message: 'Please reconsider' },
  })).status, 200)
  assert.equal((await operator(`/withdrawals/${pending.data.id}/thread`, { action: 'reply', message: 'Reviewed the test trades' })).status, 200)
  assert.equal((await operator(`/withdrawals/${pending.data.id}/thread`, { action: 'resolve_appeal', message: 'Submit a new test request' })).status, 200)
  const retry = await request(standardOwner, funded.id)
  assert.equal(retry.status, 200, JSON.stringify(retry.data))
  const w = retry.data.id
  assert.equal((await review(w, 'approve')).status, 200)
  const obligations = await financialInputs(pool)
  const commercialApproved = await fetchRow("SELECT coalesce(sum(amount_usd),0) AS n FROM withdrawal_requests WHERE status='approved' AND NOT test_mode")
  assert.equal(obligations.obligations.traderRewardsApprovedUnpaid, commercialApproved.n)
  assert.equal((await review(w, 'paid', { payoutRef: rndHash() })).data.error, 'test_payout_requires_simulation')
  assert.equal(payoutVerifierCalls, 0)
  const reservedBalance = await balance(funded.demo_account_id)
  const completed = await Promise.all([review(w, 'simulate'), review(w, 'simulate')])
  assert.deepEqual(completed.map(r => r.data.status), ['simulated_settled', 'simulated_settled'])
  assert.equal(completed.filter(r => r.data.duplicate).length, 1)
  assert.equal(await balance(funded.demo_account_id), reservedBalance)
  const simulated = await fetchRow('SELECT * FROM withdrawal_requests WHERE id=$1', [w])
  assert.equal(simulated.test_mode, true)
  assert.equal(simulated.payout_ref, null)
  assert.equal(simulated.payment_evidence, null)
  assert.equal(simulated.eligibility.distribution, undefined)
  assert.equal((await call('GET', '/admin/withdrawals?scope=test&status=simulated_settled', { admin: true })).data.withdrawals.find(r => r.id === w).test_mode, true)
  assert.ok(!(await call('GET', '/admin/withdrawals?scope=real', { admin: true })).data.withdrawals.some(row => row.id === w))
  assert.deepEqual(await accountLineages(pool, standardOwner.id), [])
  assert.deepEqual(await accountLineages(pool, instantOwner.id), [])

  // Replay seven independently timestamped days of Instant profits. On
  // weekends the separate suite server enforces its real calendar, so record
  // already-closed positions (order, position and ledger rows) with no live
  // position for that worker to sweep. Instant payouts hold back 3% of the
  // account and need a winning closed trade (FundingPips parity), so the
  // history must clear 300 + the 100 minimum with real positions.
  const weekendNet = 80
  for (let daysAgo = 0; daysAgo < 7; daysAgo++) {
    if (process.env.TEST_BACKEND_URL && inWeekend(Date.now())) {
      const { rows: [order] } = await pool.query(`INSERT INTO trading_orders
        (account_id,user_id,market,side,order_type,margin,leverage,status,filled_price,created_at,updated_at)
        VALUES ($1,$2,'BTC/USD','long','market',1250,2,'filled',50000,now()-make_interval(days => $3)-interval '1 hour',now()-make_interval(days => $3))
        RETURNING id`, [instant.demo_account_id, instantOwner.id, daysAgo])
      const { rows: [position] } = await pool.query(`INSERT INTO trading_positions
        (order_id,account_id,user_id,market,side,quantity,entry_price,margin,leverage,status,exit_price,exit_reason,realized_pnl,opened_at,closed_at)
        VALUES ($1,$2,$3,'BTC/USD','long',0.05,50000,1250,2,'closed',51600,'manual',$4,now()-make_interval(days => $5)-interval '1 hour',now()-make_interval(days => $5))
        RETURNING id`, [order.id, instant.demo_account_id, instantOwner.id, weekendNet, daysAgo])
      await pool.query('UPDATE trading_orders SET position_id=$2 WHERE id=$1', [order.id, position.id])
      await pool.query(`INSERT INTO trading_ledger (account_id,user_id,position_id,event,amount,balance_after,ts)
        VALUES ($1,$2,$3,'close',$4,$5,now()-make_interval(days => $6))`,
      [instant.demo_account_id, instantOwner.id, position.id, weekendNet, SIZE + (daysAgo + 1) * weekendNet, daysAgo])
    } else {
      const positionId = await trade(instantOwner, instant, 51400, { margin: 500, leverage: 5, sl: 49000 })
      await pool.query(`UPDATE trading_ledger SET ts=ts-make_interval(days => $2) WHERE position_id=$1`, [positionId, daysAgo])
    }
  }
  if (process.env.TEST_BACKEND_URL && inWeekend(Date.now()))
    await pool.query('UPDATE demo_accounts SET balance=$2, realized_pnl=$3 WHERE id=$1', [instant.demo_account_id, SIZE + 7 * weekendNet, 7 * weekendNet])
  const fastPayout = await request(instantOwner, instant.id)
  assert.equal(fastPayout.status, 200, JSON.stringify(fastPayout.data))
  assert.equal((await review(fastPayout.data.id, 'approve')).status, 200)
  assert.equal((await review(fastPayout.data.id, 'simulate')).data.status, 'simulated_settled')
  const finance = await fetchRow(`SELECT
    (SELECT count(*) FROM payments WHERE purchase_order_id=ANY($1::uuid[])) AS payments,
    (SELECT count(*) FROM revenue_allocation_journal WHERE purchase_order_id=ANY($1::uuid[])) AS allocations,
    (SELECT count(*) FROM referral_commissions WHERE purchase_order_id=ANY($1::uuid[])) AS commissions,
    (SELECT count(*) FROM fee_refunds WHERE purchase_order_id=ANY($1::uuid[])) AS refunds`, [[instantPurchase.order.id, a.data.order.id]])
  assert.deepEqual(finance, { payments: '0', allocations: '0', commissions: '0', refunds: '0' })
  const ordinaryCoupon = await createCoupon({ kind: 'percent', value: 100 })
  const ordinary = await order(stranger, { couponCode: ordinaryCoupon.code, controlledTest: true })
  assert.equal(ordinary.status, 200)
  const ordinaryChallenge = await challenge(ordinary.data.result.challengeId)
  assert.equal(ordinaryChallenge.rules_snapshot.controlledTest, undefined)
  assert.equal(ordinaryChallenge.rules_snapshot.phase1TargetPct, 8)
  const ordinaryRequest = await fetchRow(`INSERT INTO withdrawal_requests (user_id,challenge_id,amount_usd,kind)
    VALUES ($1,$2,1,'reward') RETURNING id`, [stranger.id, ordinaryChallenge.id])
  assert.equal((await review(ordinaryRequest.id, 'approve')).status, 200)
  assert.equal((await review(ordinaryRequest.id, 'simulate')).data.error, 'real_payout_requires_verification')
  assert.equal((await review(ordinaryRequest.id, 'paid', { payoutRef: rndHash() })).status, 500)
  assert.equal(payoutVerifierCalls, 1)
  await assert.rejects(pool.query(`UPDATE withdrawal_requests SET status='paid' WHERE id=$1`, [w]), /withdrawal_test_classification_immutable/)
  const report = await call('GET', '/admin/coupons/controlled', { admin: true })
  assert.equal(report.data.controlledTests.length, 2)
  assert.ok(report.data.controlledTests.every(t => t.uses_consumed === 1 && t.simulated_payouts.some(p => p.status === 'simulated_settled')))
  assert.equal((await operator('/coupons/controlled/instant/revoke', {})).data.status, 'revoked')
})

/* ================= seed-plans (ADR 0061) =================
   A row still at an older catalog version (production kept the retired 5×
   referenceLeverageX at v3) is replaced by the catalog; an owner edit
   published at a higher version is left alone. */
const seedPlans = () => execFileSync(process.execPath, [fileURLToPath(new URL('../seed-plans.js', import.meta.url))], { env: process.env, encoding: 'utf8' })
const stored = async slug => (await pool.query(`SELECT configuration FROM challenge_plans WHERE slug=$1`, [slug])).rows[0].configuration
const store = (slug, configuration) => pool.query(`UPDATE challenge_plans SET configuration=$2 WHERE slug=$1`, [slug, JSON.stringify(configuration)])

test('every catalog plan is at catalog v5 with the model matrix', () => {
  for (const { slug, configuration } of PLAN_SEEDS) {
    assert.equal(configuration.catalogVersion, 5, slug)
    assert.deepEqual(configuration.referenceLeverageX, slug === 'free-trial' ? null : {forex:slug === 'instant' ? 50 : 100,metals:slug === 'instant' ? 10 : 30,energies:10,indices:slug === 'instant' ? 10 : 20,crypto:2}, slug)
  }
})

test('a row still holding the retired 5× at v3 is replaced; a newer owner edit is kept', async () => {
  seedPlans()
  const catalog = PLAN_SEEDS.find(p => p.slug === 'standard').configuration
  try {
    await store('standard', { ...catalog, catalogVersion: 3, referenceLeverageX: 5 })
    seedPlans()
    const replaced = await stored('standard')
    assert.deepEqual(replaced.referenceLeverageX, {forex:100,metals:30,energies:10,indices:20,crypto:2})
    assert.equal(replaced.catalogVersion, 5)

    await store('standard', { ...catalog, catalogVersion: 6, referenceLeverageX: 10 })
    seedPlans()
    const kept = await stored('standard')
    assert.equal(kept.referenceLeverageX, 10, 'an owner edit at a higher version stays')
    assert.equal(kept.catalogVersion, 6)
  } finally {
    await store('standard', { ...catalog, catalogVersion: 3 }); seedPlans()
  }
  assert.deepEqual(await stored('standard'), catalog)
})
