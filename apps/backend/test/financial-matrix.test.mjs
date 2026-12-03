/**
 * OPS B1 — financial test matrix, enforced by the database itself.
 *
 * One section per case the task lists: duplicate record, invalid state
 * transition, idempotency, inconsistent invoice, missing audit, orphan record,
 * concurrency, malformed input, ownership, error recovery and legacy-record
 * compatibility, including the purchase_orders terms CHECK (FIX2) and the
 * nullable tournament e-mail (FIX1). API-level coverage that already exists is
 * named in docs/reviews/v0.9.4/OPS_B1.md, not repeated.
 *
 * Synthetic data on an isolated, migrated test DATABASE_URL only. Each case
 * runs in its own transaction that is rolled back, except the concurrency case,
 * which must commit from two connections and uses rows tagged b1-concurrency.
 */
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID, randomBytes } from 'node:crypto'
import pg from 'pg'

if (!/test|_ci|audit/.test(process.env.DATABASE_URL || '')) throw new Error('Use an isolated test DATABASE_URL')
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 6 })
after(() => pool.end())

const hash = () => '0x' + randomBytes(32).toString('hex')
let plan
before(async () => {
  plan = (await pool.query(`INSERT INTO challenge_plans (slug, name, status) VALUES ($1, 'B1 plan', 'inactive') RETURNING id`, ['b1-' + randomUUID().slice(0, 8)])).rows[0].id
})

/** Run `fn` inside a transaction that is always rolled back. */
async function tx(fn) {
  const c = await pool.connect()
  try { await c.query('BEGIN'); return await fn(c) } finally { await c.query('ROLLBACK').catch(() => {}); c.release() }
}
/** The statement must fail with one of `codes` (and match `message` when given); the transaction continues. */
async function refused(c, sql, params, codes, message) {
  await c.query('SAVEPOINT r')
  try {
    await assert.rejects(c.query(sql, params), e => codes.includes(e.code) && (!message || message.test(e.message)), `${sql.slice(0, 80)} was accepted`)
  } finally { await c.query('ROLLBACK TO SAVEPOINT r') }
}
const user = async c => (await c.query('INSERT INTO openfund_users (wallet_address) VALUES ($1) RETURNING id', ['0x' + randomBytes(20).toString('hex')])).rows[0].id
const order = async (c, u, extra = {}) => {
  const f = { price_usd: 59, idempotency_key: null, terms_version: '2026-12-02', terms_accepted_at: new Date(), ...extra }
  return (await c.query(`INSERT INTO purchase_orders (user_id, challenge_plan_id, account_size_usd, price_usd, idempotency_key, terms_version, terms_accepted_at)
    VALUES ($1,$2,5000,$3,$4,$5,$6) RETURNING *`, [u, plan, f.price_usd, f.idempotency_key, f.terms_version, f.terms_accepted_at])).rows[0]
}
/* a verified on-chain payment, matched to `order` when given (allocations require both) */
const payment = async (c, extra = {}) => (await c.query(`INSERT INTO payment_transactions (chain_id, tx_hash, source, amount_units, usd_micros, status, purchase_order_id, match_status)
  VALUES ($1,$2,'watcher',$3,$4,'verified',$5,$6) RETURNING *`,
  [extra.chain ?? 42161, extra.hash ?? hash(), extra.units ?? 59000000, extra.micros ?? 59000000, extra.order ?? null, extra.order ? 'matched' : 'unmatched'])).rows[0]

/* ---------------------------------------------------------- 1. duplicate */
test('B1 duplicate record: a transaction hash, an allocation, an idempotency key, a payout claim and a tournament entry are each unique', () => tx(async c => {
  const u = await user(c), o = await order(c, u, { idempotency_key: 'b1-key' })
  const p = await payment(c, { order: o.id })
  await refused(c, `INSERT INTO payment_transactions (chain_id, tx_hash, source) VALUES ($1,$2,'manual')`, [p.chain_id, p.tx_hash], ['23505'])
  await refused(c, `INSERT INTO purchase_orders (user_id, challenge_plan_id, account_size_usd, price_usd, idempotency_key) VALUES ($1,$2,5000,59,'b1-key')`, [u, plan], ['23505'])
  await c.query(`INSERT INTO payment_allocations (transaction_id, purchase_order_id, kind, usd_micros, amount_units, created_by) VALUES ($1,$2,'order',1000000,1000000,'b1')`, [p.id, o.id])
  await refused(c, `INSERT INTO payment_allocations (transaction_id, purchase_order_id, kind, usd_micros, amount_units, created_by) VALUES ($1,$2,'order',1,1,'b1')`, [p.id, o.id], ['23505'])
  const request = randomUUID(), claim = hash()
  await c.query(`INSERT INTO payout_transaction_claims (tx_hash, request_id, home_region) VALUES ($1,$2,'GLOBAL')`, [claim, request])
  await refused(c, `INSERT INTO payout_transaction_claims (tx_hash, request_id, home_region) VALUES ($1,$2,'GLOBAL')`, [hash(), request], ['23505'])
  const t = (await c.query(`INSERT INTO tournaments (slug, name_fa, name_en, starts_at, ends_at, trading_days) VALUES ($1,'ب','B1',now(),now()+interval '30 days',30) RETURNING id`, ['b1-' + randomUUID().slice(0, 8)])).rows[0].id
  await c.query(`INSERT INTO tournament_registrations (tournament_id, user_id, wallet_address, terms_version) VALUES ($1,$2,'0xb1','v1')`, [t, u])
  await refused(c, `INSERT INTO tournament_registrations (tournament_id, user_id, wallet_address, terms_version) VALUES ($1,$2,'0xb1','v1')`, [t, u], ['23505'])
}))

/* ---------------------------------------------------------- 2. transitions */
test('B1 invalid state transition: a provisioned order cannot go back to awaiting payment, a cancelled one cannot be paid', () => tx(async c => {
  const u = await user(c)
  const o = await order(c, u)
  await c.query(`UPDATE purchase_orders SET lifecycle_state='provisioned' WHERE id=$1`, [o.id])
  await refused(c, `UPDATE purchase_orders SET lifecycle_state='awaiting_payment' WHERE id=$1`, [o.id], ['23514'], /invalid_order_transition/)
  const x = await order(c, u)
  await c.query(`UPDATE purchase_orders SET lifecycle_state='cancelled' WHERE id=$1`, [x.id])
  await refused(c, `UPDATE purchase_orders SET lifecycle_state='paid' WHERE id=$1`, [x.id], ['23514'], /invalid_order_transition/)
  await refused(c, `UPDATE purchase_orders SET lifecycle_state='refunded' WHERE id=$1`, [x.id], ['23514'], /invalid_order_transition/)
}))

/* ---------------------------------------------------------- 3. idempotency */
test('B1 idempotency: the same key from another user is a different order; the same key from the same user is one order', () => tx(async c => {
  const a = await user(c), b = await user(c)
  const oa = await order(c, a, { idempotency_key: 'shared' }), ob = await order(c, b, { idempotency_key: 'shared' })
  assert.notEqual(oa.id, ob.id)
  await refused(c, `INSERT INTO purchase_orders (user_id, challenge_plan_id, account_size_usd, price_usd, idempotency_key) VALUES ($1,$2,5000,59,'shared')`, [a, plan], ['23505'])
  /* re-provisioning an already provisioned order is a no-op, not a second paid event */
  await c.query(`UPDATE purchase_orders SET lifecycle_state='provisioned' WHERE id=$1`, [oa.id])
  await c.query(`UPDATE purchase_orders SET lifecycle_state='provisioned' WHERE id=$1`, [oa.id])
  const paid = (await c.query(`SELECT count(*)::int n FROM purchase_order_events WHERE purchase_order_id=$1 AND to_state='paid'`, [oa.id])).rows[0].n
  assert.equal(paid, 1)
}))

/* ---------------------------------------------------------- 4. invoice */
test('B1 inconsistent invoice: price, discount, coupon and payment requirement cannot change or contradict', () => tx(async c => {
  const u = await user(c), o = await order(c, u)
  await refused(c, `UPDATE purchase_orders SET price_usd = 1 WHERE id=$1`, [o.id], ['23514'], /order_pricing_immutable/)
  await refused(c, `UPDATE purchase_orders SET payment_required = NOT payment_required WHERE id=$1`, [o.id], ['23514'])
  await refused(c, `INSERT INTO purchase_orders (user_id, challenge_plan_id, account_size_usd, price_usd, list_price_usd, discount_usd) VALUES ($1,$2,5000,10,59,60)`, [u, plan], ['23514'])
  await refused(c, `INSERT INTO purchase_orders (user_id, challenge_plan_id, account_size_usd, price_usd, payment_required) VALUES ($1,$2,5000,0,true)`, [u, plan], ['23514'])
  /* a matched payment must name its order; a settled payment's amount is frozen */
  await refused(c, `INSERT INTO payment_transactions (chain_id, tx_hash, source, match_status) VALUES (42161,$1,'watcher','matched')`, [hash()], ['23514'])
  const p = await payment(c, { order: o.id })
  /* an allocation cannot exceed its payment or credit another order */
  await refused(c, `INSERT INTO payment_allocations (transaction_id, purchase_order_id, kind, usd_micros, amount_units, created_by) VALUES ($1,$2,'order',59000001,59000000,'b1')`, [p.id, o.id], ['23514'], /exceeds/)
  await refused(c, `INSERT INTO payment_allocations (transaction_id, purchase_order_id, kind, usd_micros, amount_units, created_by) VALUES ($1,$2,'order',1,1,'b1')`, [p.id, (await order(c, u)).id], ['23514'], /mismatch/)
  /* an unverified payment cannot be allocated */
  const pending = (await c.query(`INSERT INTO payment_transactions (chain_id, tx_hash, source, amount_units, usd_micros, status) VALUES (42161,$1,'watcher',1,1,'pending') RETURNING id`, [hash()])).rows[0]
  await refused(c, `INSERT INTO payment_allocations (transaction_id, kind, usd_micros, amount_units, created_by) VALUES ($1,'refund',1,1,'b1')`, [pending.id], ['23514'], /unverified/)
  await c.query(`INSERT INTO payment_allocations (transaction_id, purchase_order_id, kind, usd_micros, amount_units, created_by) VALUES ($1,$2,'order',59000000,59000000,'b1')`, [p.id, o.id])
  await refused(c, `UPDATE payment_transactions SET usd_micros = 1 WHERE id=$1`, [p.id], ['23514'], /settled_immutable/)
  await refused(c, `UPDATE payment_transactions SET purchase_order_id = NULL, match_status='unmatched' WHERE id=$1`, [p.id], ['23514'], /order_immutable/)
}))

/* ---------------------------------------------------------- 5. audit */
test('B1 missing audit: every order creation and transition leaves an event with its actor, and events cannot be removed', () => tx(async c => {
  await c.query(`SELECT set_config('openfund.actor','admin:b1',true), set_config('openfund.reason','b1 test',true)`)
  const u = await user(c), o = await order(c, u)
  await c.query(`UPDATE purchase_orders SET lifecycle_state='provisioned' WHERE id=$1`, [o.id])
  const ev = (await c.query(`SELECT from_state, to_state, actor FROM purchase_order_events WHERE purchase_order_id=$1 ORDER BY id`, [o.id])).rows
  assert.deepEqual(ev.map(e => `${e.from_state ?? ''}>${e.to_state}`), ['>awaiting_payment', 'awaiting_payment>paid', 'paid>provisioned'])
  assert.ok(ev.every(e => e.actor === 'admin:b1'))
  await refused(c, `UPDATE purchase_order_events SET actor='forged' WHERE purchase_order_id=$1`, [o.id], ['23514'])
  await refused(c, `DELETE FROM purchase_order_events WHERE purchase_order_id=$1`, [o.id], ['23514'])
  await c.query(`INSERT INTO financial_audit_log (actor, action, entity) VALUES ('admin:b1','b1','probe')`)
  await refused(c, `DELETE FROM financial_audit_log WHERE action='b1'`, [], ['23514'])
}))

/* ---------------------------------------------------------- 6. orphan */
test('B1 orphan record: allocations, events and claims cannot point at nothing', () => tx(async c => {
  const p = await payment(c)
  await refused(c, `INSERT INTO payment_allocations (transaction_id, kind, usd_micros, amount_units, created_by) VALUES ($1,'order',1,1,'b1')`, [p.id], ['23514'])
  await refused(c, `INSERT INTO payment_allocations (transaction_id, purchase_order_id, kind, usd_micros, amount_units, created_by) VALUES ($1,$2,'order',1,1,'b1')`, [randomUUID(), randomUUID()], ['23503', '23514'])
  await refused(c, `INSERT INTO purchase_order_events (purchase_order_id, from_state, to_state, actor) VALUES ($1,'awaiting_payment','paid','b1')`, [randomUUID()], ['23503'])
  await refused(c, `INSERT INTO withdrawal_requests (user_id, amount_usd, kind) VALUES ($1, 10, 'reward')`, [randomUUID()], ['23503', '23502'])
}))

/* ---------------------------------------------------------- 7. concurrency */
test('B1 concurrency: two connections paying the same order record one paid transition', async () => {
  const u = (await pool.query('INSERT INTO openfund_users (wallet_address) VALUES ($1) RETURNING id', ['0x' + randomBytes(20).toString('hex')])).rows[0].id
  const o = (await pool.query(`INSERT INTO purchase_orders (user_id, challenge_plan_id, account_size_usd, price_usd, idempotency_key) VALUES ($1,$2,5000,59,'b1-concurrency') RETURNING id`, [u, plan])).rows[0].id
  const pay = async () => {
    const c = await pool.connect()
    try {
      await c.query('BEGIN')
      const { rows: [r] } = await c.query(`SELECT lifecycle_state FROM purchase_orders WHERE id=$1 FOR UPDATE`, [o])
      if (r.lifecycle_state === 'awaiting_payment') await c.query(`UPDATE purchase_orders SET lifecycle_state='provisioned' WHERE id=$1`, [o])
      await c.query('COMMIT')
    } catch (e) { await c.query('ROLLBACK'); throw e } finally { c.release() }
  }
  await Promise.all(Array.from({ length: 6 }, pay))
  const n = (await pool.query(`SELECT count(*)::int n FROM purchase_order_events WHERE purchase_order_id=$1 AND to_state='paid'`, [o])).rows[0].n
  assert.equal(n, 1)
  assert.equal((await pool.query('SELECT lifecycle_state FROM purchase_orders WHERE id=$1', [o])).rows[0].lifecycle_state, 'provisioned')
})

/* ---------------------------------------------------------- 8. malformed */
test('B1 malformed input: negative, zero, out-of-set and badly formatted values are refused', () => tx(async c => {
  const u = await user(c)
  await refused(c, `INSERT INTO purchase_orders (user_id, challenge_plan_id, account_size_usd, price_usd) VALUES ($1,$2,-5000,59)`, [u, plan], ['23514'])
  await refused(c, `INSERT INTO purchase_orders (user_id, challenge_plan_id, account_size_usd, price_usd) VALUES ($1,$2,5000,-1)`, [u, plan], ['23514'])
  await refused(c, `INSERT INTO purchase_orders (user_id, challenge_plan_id, account_size_usd, price_usd, lifecycle_state) VALUES ($1,$2,5000,59,'free_money')`, [u, plan], ['23514'])
  await refused(c, `INSERT INTO payment_transactions (chain_id, tx_hash, source) VALUES (42161,$1,'friend')`, [hash()], ['23514'])
  await refused(c, `INSERT INTO payout_transaction_claims (tx_hash, request_id, home_region) VALUES ('0xnot-a-hash',$1,'GLOBAL')`, [randomUUID()], ['23514'])
  await refused(c, `INSERT INTO withdrawal_requests (user_id, amount_usd, kind) VALUES ($1, 0, 'reward')`, [u], ['23514'])
  const p = await payment(c)
  await refused(c, `INSERT INTO payment_allocations (transaction_id, kind, usd_micros, amount_units, created_by) VALUES ($1,'refund',0,1,'b1')`, [p.id], ['23514'])
}))

/* ---------------------------------------------------------- 9. ownership */
test('B1 ownership: an order cannot be moved to another user', () => tx(async c => {
  const a = await user(c), b = await user(c), o = await order(c, a)
  await refused(c, `UPDATE purchase_orders SET user_id=$2 WHERE id=$1`, [o.id, b], ['23514'], /order_pricing_immutable/)
  /* every user endpoint's ownership is tested over HTTP in idor-matrix.test.mjs (OPS C8) */
}))

/* ---------------------------------------------------------- 10. recovery */
test('B1 error recovery: a failure inside the settlement transaction leaves neither the transition nor its evidence', async () => {
  const c = await pool.connect()
  let id
  try {
    await c.query('BEGIN')
    const u = await user(c); id = (await order(c, u)).id
    await c.query('COMMIT')
    await c.query('BEGIN')
    await c.query(`UPDATE purchase_orders SET lifecycle_state='provisioned' WHERE id=$1`, [id])
    await assert.rejects(c.query(`INSERT INTO payment_allocations (transaction_id, purchase_order_id, kind, usd_micros, amount_units, created_by) VALUES ($1,$2,'order',1,1,'b1')`, [randomUUID(), id]))  /* no verified payment: refused */
    await c.query('ROLLBACK')
  } finally { c.release() }
  assert.equal((await pool.query('SELECT lifecycle_state FROM purchase_orders WHERE id=$1', [id])).rows[0].lifecycle_state, 'awaiting_payment')
  assert.equal((await pool.query(`SELECT count(*)::int n FROM purchase_order_events WHERE purchase_order_id=$1 AND to_state <> 'awaiting_payment'`, [id])).rows[0].n, 0)
  /* the retry succeeds once the cause is gone */
  await pool.query(`UPDATE purchase_orders SET lifecycle_state='provisioned' WHERE id=$1`, [id])
  assert.equal((await pool.query('SELECT lifecycle_state FROM purchase_orders WHERE id=$1', [id])).rows[0].lifecycle_state, 'provisioned')
})

/* ---------------------------------------------------------- 11. legacy */
test('B1 legacy compatibility: pre-FIX2 orders without terms, the terms CHECK, status-only writers and e-mail-less tournament entries', () => tx(async c => {
  const u = await user(c)
  /* legacy row: neither terms field — accepted */
  const legacy = await order(c, u, { terms_version: null, terms_accepted_at: null })
  assert.equal(legacy.terms_version, null)
  /* the FIX2 CHECK: both or neither */
  await refused(c, `INSERT INTO purchase_orders (user_id, challenge_plan_id, account_size_usd, price_usd, terms_version) VALUES ($1,$2,5000,59,'2026-12-02')`, [u, plan], ['23514'], /terms/)
  await refused(c, `INSERT INTO purchase_orders (user_id, challenge_plan_id, account_size_usd, price_usd, terms_accepted_at) VALUES ($1,$2,5000,59,now())`, [u, plan], ['23514'], /terms/)
  /* a legacy writer that changes only `status` still records the explicit transitions */
  await c.query(`UPDATE purchase_orders SET status='paid' WHERE id=$1`, [legacy.id])
  const ev = (await c.query(`SELECT to_state FROM purchase_order_events WHERE purchase_order_id=$1 ORDER BY id`, [legacy.id])).rows.map(r => r.to_state)
  assert.deepEqual(ev, ['awaiting_payment', 'paid', 'provisioned'])
  /* FIX1: a tournament entry by wallet only (e-mail NULL); a present e-mail is still validated */
  const t = (await c.query(`INSERT INTO tournaments (slug, name_fa, name_en, starts_at, ends_at, trading_days) VALUES ($1,'ب','B1',now(),now()+interval '30 days',30) RETURNING id`, ['b1l-' + randomUUID().slice(0, 8)])).rows[0].id
  const r = (await c.query(`INSERT INTO tournament_registrations (tournament_id, user_id, wallet_address, terms_version) VALUES ($1,$2,'0xb1','v1') RETURNING email`, [t, u])).rows[0]
  assert.equal(r.email, null)
  await refused(c, `INSERT INTO tournament_registrations (tournament_id, user_id, wallet_address, terms_version, email) VALUES ($1,$2,'0xb1','v1','a@b')`, [t, await user(c)], ['23514'])
}))
