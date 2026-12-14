/* OPS A8: in-app payment alerts for underpayment and for a paid order whose
 * challenge was not created. Isolated, migrated test DATABASE_URL; one
 * rolled-back transaction, synthetic rows only. */
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import pg from 'pg'
import { paymentMetrics } from '../payment-watcher.js'

const runDb = /test|_ci|audit/.test(process.env.DATABASE_URL || '')
const skip = !runDb && 'needs an isolated test DATABASE_URL'
let c, user, plan
before(async () => {
  if (!runDb) return
  c = new pg.Client({ connectionString: process.env.DATABASE_URL }); await c.connect(); await c.query('BEGIN')
  user = (await c.query(`INSERT INTO openfund_users (wallet_address) VALUES ($1) RETURNING id`, ['0x' + 'a8'.repeat(20)])).rows[0].id
  plan = (await c.query(`INSERT INTO challenge_plans (slug, name, status) VALUES ('a8-plan','A8 plan','inactive') RETURNING id`)).rows[0].id
})
after(async () => { if (c) { await c.query('ROLLBACK'); await c.end() } })
const order = (status, lifecycle, paidAgo) => c.query(`INSERT INTO purchase_orders (user_id, challenge_plan_id, account_size_usd, price_usd, status, lifecycle_state, paid_at)
  VALUES ($1,$2,5000,59,$3,$4, ${paidAgo == null ? 'NULL' : `now() - interval '${paidAgo} minutes'`}) RETURNING id`, [user, plan, status, lifecycle]).then(r => r.rows[0].id)

test('A8 a paid order without its challenge after 15 minutes raises paid_without_challenge; a fresh one does not', { skip }, async () => {
  const before = await paymentMetrics(c)
  const fresh = await order('paid', 'paid', 2)
  assert.equal((await paymentMetrics(c)).orders.paid_without_challenge, before.orders.paid_without_challenge, 'within 15 minutes')
  const stuck = await order('paid', 'paid', 30)
  const m = await paymentMetrics(c)
  assert.equal(m.orders.paid_without_challenge, before.orders.paid_without_challenge + 1)
  assert.ok(m.alerts.includes('paid_without_challenge'))
  /* creating the challenge clears it */
  const acct = (await c.query(`INSERT INTO demo_accounts (user_id, account_type, currency, balance) VALUES ($1,'challenge','USD',5000) RETURNING id`, [user])).rows[0].id
  await c.query(`INSERT INTO openfund_challenges (user_id, challenge_plan_id, demo_account_id, account_size_usd, purchase_order_id) VALUES ($1,$2,$3,5000,$4)`, [user, plan, acct, stuck])
  assert.equal((await paymentMetrics(c)).orders.paid_without_challenge, before.orders.paid_without_challenge)
  void fresh
})

test('A8 a partially paid order raises underpaid_orders', { skip }, async () => {
  await order('pending', 'partially_paid', null)
  assert.ok((await paymentMetrics(c)).alerts.includes('underpaid_orders'))
})

test('A8 every payment alert code has a Backstage label', async () => {
  const { readFileSync } = await import('node:fs')
  const src = readFileSync(new URL('../payment-watcher.js', import.meta.url), 'utf8')
  const codes = [...src.matchAll(/alerts\.push\('([a-z0-9_]+)'\)/g)].map(m => m[1])
  assert.ok(codes.length >= 8)
  const { labels } = await import('../../backstage/operations/public/strings.js')
  for (const code of codes) assert.ok(labels[code]?.[0] && labels[code]?.[1], `${code} has no en/fa label (it would render as "Unavailable")`)
})

test('Solana backlog age survives retries and clears on drain', { skip }, async () => {
  await c.query("INSERT INTO payment_monitor_cursors (chain_id,receiver,token_address,last_success_at) VALUES (501,'testqueue','mint',now())")
  await c.query(`INSERT INTO payment_solana_scan_queue (chain_id,receiver,token_address,signature,slot)
    VALUES (501,'testqueue','mint','synthetic1',1),(501,'testqueue','mint','synthetic2',2)`)
  const snapshot = async () => (await paymentMetrics(c)).watcher.find(w => Number(w.chainId) === 501)
  assert.equal((await snapshot()).queueDepth, 2)
  assert.equal((await paymentMetrics(c)).alerts.includes('payment_solana_backlog'), false)
  await c.query("UPDATE payment_solana_scan_queue SET enqueued_at=now()-interval '16 minutes', retry_at=now()+interval '30 seconds' WHERE receiver='testqueue' AND signature='synthetic1'")
  assert.equal((await snapshot()).oldestPendingSeconds, 960)
  assert.ok((await paymentMetrics(c)).alerts.includes('payment_solana_backlog'))
  await c.query("DELETE FROM payment_solana_scan_queue WHERE receiver='testqueue'")
  assert.equal((await snapshot()).queueDepth, 0)
  assert.equal((await snapshot()).oldestPendingSeconds, null)
  assert.equal((await paymentMetrics(c)).alerts.includes('payment_solana_backlog'), false)
})
