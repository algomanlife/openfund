import { issuedCycleBoundary } from '../issued-cycle.js'
import { randomBytes } from 'node:crypto'
/**
 * Reward lifecycle on real PostgreSQL — owner decisions D1, D2 and D5 on
 * rules snapshot v3, plus the unchanged terms of snapshots sold before it:
 * final pass → manual review → funded-demo account → one-time reward-cycle
 * choice → eligibility per cycle (timing, consistency, profitable-day
 * thresholds, strikes, news and strike deductions) → request → operator
 * review → paid → fee refund on the fourth paid Standard reward (exactly once).
 * The real routers run on an ephemeral Express app; only the session lookup
 * is stubbed (x-test-user header → req.user).
 */
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import pg from 'pg'
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts'
import { rewardRoutes, rewardAdminRoutes, cycleEligibility, legacyEligibility, payoutTerms, isFundedAccount, effectiveCycle, rewardContext } from '../rewards.js'
import { adminRoutes } from '../admin.js'
import { normalizeRules, evaluateRules, ChallengeService } from '../evaluation.js'
import { configurationProblems, planFromConfiguration, planProblems } from '../../../packages/plan-validation/index.mjs'
import { PLAN_SEEDS } from '../plan-catalog.js'
import { Engine } from '../engine.js'
import { Portfolio } from '../portfolio.js'
import { positionNets } from '../conduct.js'
import { tradeIdeas } from '../model-rules.js'

if (!/test|audit|_ci/.test(process.env.DATABASE_URL || '')) throw new Error('Use an isolated test DATABASE_URL')
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL })
const TOKEN = 'rewards-test-token-0123456789'
const DAY = 86_400_000
let server, base
const plans = {}
const seed = slug => PLAN_SEEDS.find(p => p.slug === slug).configuration
/** the Standard terms sold before catalog v3 (snapshot v2) */
const LEGACY_STANDARD = { ...seed('standard'), profitSplitMonthlyPct: 100, firstPayoutDays: 14, referenceLeverageX: 5 }
const legacyRules = () => ({ ...normalizeRules(LEGACY_STANDARD), rulesVersion: 2, rewardCycles: [], conduct: {}, inactivityDays: null, model: null })

const call = async (method, path, { user, body, admin } = {}) => {
  const headers = { 'content-type': 'application/json' }
  if (user) headers['x-test-user'] = user
  if (admin) { headers.authorization = `Bearer ${TOKEN}`; headers['x-admin-actor'] = 'qa reviewer' }
  const r = await fetch(base + path, { method, headers, body: body ? JSON.stringify(body) : undefined })
  return { status: r.status, data: await r.json().catch(() => null) }
}
const requireAuth = (req, res, next) => {
  const id = req.headers['x-test-user']
  if (!id) return res.status(401).json({ error: 'unauthenticated' })
  req.user = { user_id: id, status: 'active' }; next()
}
const newUser = async () => (await pool.query('INSERT INTO openfund_users (wallet_address) VALUES ($1) RETURNING id', [privateKeyToAccount(generatePrivateKey()).address.toLowerCase()])).rows[0].id

/** Paid order → stage 1 passed → final stage passed, as the engine leaves them. */
async function finalPass(userId, slug = 'standard', { size = 10000, price = 80, snapshot = null } = {}) {
  const plan = plans[slug]
  const rules = snapshot ?? normalizeRules(plan.configuration)
  const order = (await pool.query(`INSERT INTO purchase_orders (user_id, challenge_plan_id, account_size_usd, price_usd, status, paid_at, payment_required, payment_method)
    VALUES ($1,$2,$3,$4,'paid',now(),$5,$6) RETURNING id`, [userId, plan.id, size, price, price > 0, price > 0 ? 'crypto' : 'coupon'])).rows[0]
  const s1 = (await pool.query(`INSERT INTO openfund_challenges (user_id, challenge_plan_id, status, account_size_usd, purchase_order_id, rules_snapshot, stage, completed_at)
    VALUES ($1,$2,'passed',$3,$4,$5,1,now()) RETURNING *`, [userId, plan.id, size, order.id, JSON.stringify(rules)])).rows[0]
  if (Number(rules.phases) === 1) return { order, s1, final: s1 }
  const s2 = (await pool.query(`INSERT INTO openfund_challenges (user_id, challenge_plan_id, status, account_size_usd, rules_snapshot, stage, parent_challenge_id, completed_at)
    VALUES ($1,$2,'passed',$3,$4,2,$5,now()) RETURNING *`, [userId, plan.id, size, JSON.stringify(rules), s1.id])).rows[0]
  return { order, s1, s2, final: s2 }
}

/** Synthetic closed trades: [{ daysAgo, net }] — fill, close and ledger rows as the engine writes them. */
async function trade(userId, challengeId, trades) {
  const c = (await pool.query('SELECT * FROM openfund_challenges WHERE id=$1', [challengeId])).rows[0]
  let balance = Number((await pool.query('SELECT balance FROM demo_accounts WHERE id=$1', [c.demo_account_id])).rows[0].balance)
  for (const { daysAgo, net, market = 'BTC/USD' } of trades) {
    const at = new Date(Date.now() - daysAgo * DAY - 120_000)
    const o = (await pool.query(`INSERT INTO trading_orders (account_id, user_id, market, side, order_type, margin, leverage, status) VALUES ($1,$2,$3,'long','market',100,5,'filled') RETURNING id`, [c.demo_account_id, userId, market])).rows[0]
    const p = (await pool.query(`INSERT INTO trading_positions (order_id, account_id, user_id, market, side, quantity, entry_price, margin, leverage, status, opened_at, closed_at, realized_pnl)
      VALUES ($1,$2,$3,$4,'long',0.01,50000,100,5,'closed',$5,$6,$7) RETURNING id`, [o.id, c.demo_account_id, userId, market, at, new Date(at.getTime() + 60_000), net])).rows[0]
    balance += net
    await pool.query(`INSERT INTO trading_ledger (account_id, user_id, event, position_id, amount, balance_after, ts) VALUES ($1,$2,'close',$3,$4,$5,$6)`,
      [c.demo_account_id, userId, p.id, net, balance, new Date(at.getTime() + 60_000)])
  }
  await pool.query('UPDATE demo_accounts SET balance=$2 WHERE id=$1', [c.demo_account_id, balance])
  return balance
}
const hashPrefix = randomBytes(31).toString('hex')
const hash = n => '0x' + hashPrefix + n.toString(16).padStart(2, '0')
const refundHashPrefix = randomBytes(31).toString('hex')
const refundHash = n => '0x' + refundHashPrefix + n.toString(16).padStart(2, '0')
const refundVerificationCalls = []
const verifyRefund = async input => {
  refundVerificationCalls.push(input)
  if (input.hash === refundHash(41)) throw Object.assign(new Error('payout_not_finalized'), { status: 409 })
  return { transactionHash: input.hash, recipient: input.recipient, amount: input.amount, finality: 'finalized', transactionAt: new Date().toISOString() }
}
const recordPaid = (id, n) => call('POST', `/admin/withdrawals/${id}/review`, { admin: true, body: { action: 'paid', payoutRef: hash(n) } })
const seedRequested = async (user, challenge, days = 0) => {
  const { rows: [w] } = await pool.query(`INSERT INTO withdrawal_requests (user_id, challenge_id, amount_usd, kind, requested_at)
    VALUES ($1,$2,100,'reward',now() - make_interval(days => $3)) RETURNING id`, [user, challenge, days])
  assert.equal((await call('POST', `/admin/withdrawals/${w.id}/review`, { admin: true, body: { action: 'approve' } })).status, 200)
  return w
}
const approve = async id => call('POST', `/admin/rewards/reviews/${id}`, { admin: true, body: { decision: 'approve', note: 'clean evaluation' } })

before(async () => {
  process.env.ADMIN_API_TOKEN = TOKEN
  for (const s of PLAN_SEEDS) {
    plans[s.slug] = (await pool.query(`INSERT INTO challenge_plans (slug, name, configuration) VALUES ($1,$2,$3) RETURNING *`, [`${s.slug}-rw-${Date.now()}`, s.name, JSON.stringify(s.configuration)])).rows[0]
  }
  /* inactive: a fixture plan must never appear on public pages that later suites render */
  plans.legacy = (await pool.query(`INSERT INTO challenge_plans (slug, name, status, configuration) VALUES ($1,$2,'inactive',$3) RETURNING *`, [`standard-legacy-rw-${Date.now()}`, 'legacy', JSON.stringify(LEGACY_STANDARD)])).rows[0]
  const app = express()
  app.use(express.json())
  app.use(rewardRoutes({ pool, requireAuth }))
  app.use('/admin/rewards', rewardAdminRoutes({ pool, verifyPayout: verifyRefund }))
  app.use('/new-policy/admin/rewards', rewardAdminRoutes({ pool,  }))
  app.use('/admin', adminRoutes({ pool, audit: async () => {}, verifyPayout: async ({ hash, recipient, amount }) => ({ transactionHash: hash, recipient, amount, finality: 'finalized', transactionAt: new Date().toISOString() }) }))
  app.use((err, req, res, next) => res.status(err.status || 500).json({ error: err.status ? err.message : 'internal', detail: err.status ? undefined : String(err.message) }))
  server = app.listen(0); base = `http://127.0.0.1:${server.address().port}`
})
after(async () => { server?.close(); await pool.end() })

/* ---------------- pure cycle rules (v3) ---------------- */
const v3 = slug => normalizeRules(seed(slug))
const ctx = (over = {}) => ({ startingBalance: '10000', balance: '10600', firstFillAt: new Date(Date.now() - 20 * DAY).toISOString(), now: Date.now(), dailyNet: [{ day: 'd', net: '600' }], ...over })
const failed = r => r.checks.filter(c => !c.ok).map(c => c.key)
const sevenDays = (net = '100') => Array.from({ length: 7 }, (_, i) => ({ day: `d${i}`, net }))

test('R1 Standard weekly 60% opens 7 days after the first funded trade, then every 7 days', () => {
  const r = cycleEligibility({ ...ctx({ firstFillAt: new Date(Date.now() - 8 * DAY).toISOString() }), rules: v3('standard'), cycleKey: 'weekly' })
  assert.equal(r.eligible, true, JSON.stringify(r.checks)); assert.equal(r.reward, '360.00'); assert.equal(r.splitPct, 60)
  assert.deepEqual(failed(cycleEligibility({ ...ctx({ firstFillAt: new Date(Date.now() - 6 * DAY).toISOString() }), rules: v3('standard'), cycleKey: 'weekly' })), ['waiting_period'])
  assert.deepEqual(failed(cycleEligibility({ ...ctx({ lastRequestAt: new Date(Date.now() - 6 * DAY).toISOString() }), rules: v3('standard'), cycleKey: 'weekly' })), ['waiting_period'])
})

test('R2 bi-weekly 80% (Standard, One-step) and 95% (Instant, with the 15% consistency score)', () => {
  assert.equal(cycleEligibility({ ...ctx(), rules: v3('standard'), cycleKey: 'biweekly' }).reward, '480.00')
  assert.equal(cycleEligibility({ ...ctx(), rules: v3('one-phase'), cycleKey: 'biweekly' }).reward, '480.00')
  assert.deepEqual(failed(cycleEligibility({ ...ctx({ firstFillAt: new Date(Date.now() - 13 * DAY).toISOString() }), rules: v3('one-phase'), cycleKey: 'biweekly' })), ['waiting_period'])
  const inst = cycleEligibility({ ...ctx({ balance: '10820', tradeNets: [100,100,100,100,100,100,100,120], dailyNet: [...sevenDays(), { day: 'x', net: '120' }] }), rules: v3('instant'), cycleKey: 'biweekly' })
  assert.equal(inst.eligible, true, JSON.stringify(inst.checks)); assert.equal(inst.reward, '494.00')
  assert.deepEqual(failed(cycleEligibility({ ...ctx({ balance: '10900', tradeNets: [100,100,100,100,100,100,100,200], dailyNet: [...sevenDays(), { day: 'x', net: '200' }] }), rules: v3('instant'), cycleKey: 'biweekly' })), ['consistency'])
})

test('R3 on-demand 100%: no waiting period; 35% consistency; 7 profitable days of ≥ 0.5% of the size', () => {
  const od = over => cycleEligibility({ ...ctx({ firstFillAt: new Date(Date.now() - DAY).toISOString(), balance: '10700', dailyNet: sevenDays(), ...over }), rules: v3('standard'), cycleKey: 'on_demand' })
  const ok = od(); assert.equal(ok.eligible, true, JSON.stringify(ok.checks)); assert.equal(ok.reward, '700.00')
  assert.deepEqual(failed(od({ dailyNet: sevenDays('49.99'), balance: '10349.93' })), ['profitable_days'], '$49.99 < 0.5% of $10,000')
  assert.deepEqual(failed(od({ dailyNet: [...sevenDays('60'), { day: 'big', net: '400' }, { day: 'l', net: '-80' }], balance: '10740' })), ['consistency'])
  assert.ok(failed(od({ balance: '10050' })).includes('minimum_request'))
})

test('R4 strikes reduce the on-demand split (2 → half, 3 → 20%, 4 → none) and struck/news profit is not paid', () => {
  const od = over => cycleEligibility({ ...ctx({ balance: '10700', dailyNet: sevenDays(), ...over }), rules: v3('standard'), cycleKey: 'on_demand' })
  assert.equal(od({ strikes: 1 }).reward, '700.00')
  assert.equal(od({ strikes: 2 }).reward, '350.00')
  assert.equal(od({ strikes: 3 }).reward, '140.00')
  assert.ok(failed(od({ strikes: 4 })).includes('strikes'))
  const d = od({ deductions: [{ kind: 'news', amount: '150.00' }, { kind: 'strike', amount: '50.00' }] })
  assert.equal(d.deducted, '200.00'); assert.equal(d.reward, '500.00')
})

test('R5 a funded news rule needs verified calendar coverage before a reward can be computed', () => {
  const funded = { ...v3('standard'), funded: true }
  assert.deepEqual(failed(cycleEligibility({ ...ctx(), rules: funded, cycleKey: 'biweekly', newsVerified: false })), ['news_calendar_verified'])
  assert.equal(cycleEligibility({ ...ctx(), rules: funded, cycleKey: 'biweekly', newsVerified: true }).eligible, true)
})

test('R6 an unselected or unknown cycle is never paid; no monthly cycle exists in v3', () => {
  assert.ok(failed(cycleEligibility({ ...ctx(), rules: v3('standard'), cycleKey: null })).includes('reward_cycle_selected'))
  assert.ok(failed(cycleEligibility({ ...ctx(), rules: v3('standard'), cycleKey: 'monthly' })).includes('reward_cycle_selected'))
  assert.ok(failed(cycleEligibility({ ...ctx(), rules: v3('instant'), cycleKey: 'on_demand' })).includes('reward_cycle_selected'))
  assert.equal(effectiveCycle({ reward_cycle: null, rules_snapshot: v3('instant') }), 'biweekly', 'a single-cycle model uses it')
  assert.equal(effectiveCycle({ reward_cycle: null, rules_snapshot: v3('standard') }), null)
})

test('R7 snapshots sold before v3 keep their terms (bi-weekly 80% or monthly 100% per request)', () => {
  const terms = payoutTerms(legacyRules(), LEGACY_STANDARD)
  assert.equal(legacyEligibility({ ...ctx(), terms, cycle: 'biweekly' }).reward, '480.00')
  const monthly = legacyEligibility({ ...ctx({ firstFillAt: new Date(Date.now() - 31 * DAY).toISOString(), balance: '10700', dailyNet: sevenDays() }), terms, cycle: 'monthly' })
  assert.equal(monthly.eligible, true, JSON.stringify(monthly.checks)); assert.equal(monthly.reward, '700.00')
})

test('R8 a funded (stage 0) account is never "passed" again by the evaluation engine', () => {
  const rules = { ...v3('standard'), funded: true }
  assert.equal(evaluateRules({ rules, stage: 0, startingBalance: '10000', balance: '12000', equity: '12000', dayBasis: '12000', tradingDays: 10 }).status, 'none')
})

/* ---------------- lifecycle over HTTP + PostgreSQL ---------------- */
test('R9 v3: review → funded account waits for a one-time cycle choice → request → reject/re-credit → approve → paid', async () => {
  const user = await newUser(), other = await newUser()
  const { s2, s1 } = await finalPass(user)
  assert.equal((await call('GET', '/rewards/status', { user })).data.reviews.find(r => r.id === s2.id)?.review, 'under_review')
  assert.equal((await call('POST', `/admin/rewards/reviews/${s1.id}`, { admin: true, body: { decision: 'approve' } })).status, 409)
  assert.equal((await call('POST', `/admin/rewards/reviews/${s2.id}`, { admin: true, body: { decision: 'reject' } })).status, 400, 'rejection needs a reason')
  const [a, b] = await Promise.all([approve(s2.id), approve(s2.id)])
  assert.deepEqual([a.status, b.status].sort(), [200, 409], 'concurrent approvals: exactly one wins')
  const fundedId = (a.status === 200 ? a : b).data.fundedChallengeId
  let funded = (await pool.query('SELECT c.*, d.balance FROM openfund_challenges c JOIN demo_accounts d ON d.id=c.demo_account_id WHERE c.id=$1', [fundedId])).rows[0]
  assert.equal(funded.status, 'created', 'the account waits for the cycle choice'); assert.equal(Number(funded.balance), 10000)
  assert.equal(funded.rules_snapshot.funded, true); assert.equal(funded.rules_snapshot.rulesVersion, 4)
  const status = await call('GET', '/rewards/status', { user })
  assert.deepEqual(status.data.awaitingCycle.find(x => x.id === fundedId).cycles.map(c => c.key), ['weekly', 'biweekly', 'on_demand'])

  assert.equal((await call('POST', `/rewards/accounts/${fundedId}/cycle`, { user: other, body: { cycle: 'biweekly' } })).status, 404)
  assert.equal((await call('POST', `/rewards/accounts/${fundedId}/cycle`, { user, body: { cycle: 'monthly' } })).status, 400)
  const pick = await call('POST', `/rewards/accounts/${fundedId}/cycle`, { user, body: { cycle: 'biweekly' } })
  assert.equal(pick.status, 200, JSON.stringify(pick.data)); assert.equal(pick.data.status, 'started')
  assert.equal((await call('POST', `/rewards/accounts/${fundedId}/cycle`, { user, body: { cycle: 'on_demand' } })).status, 409)
  await assert.rejects(pool.query(`UPDATE openfund_challenges SET reward_cycle='on_demand' WHERE id=$1`, [fundedId]), /reward_cycle_immutable/)
  funded = (await pool.query('SELECT * FROM openfund_challenges WHERE id=$1', [fundedId])).rows[0]
  assert.ok(isFundedAccount(funded))

  // The engine locks the account before inspecting the challenge. A reward
  // request waiting on that account must leave the challenge unlocked.
  const engine = await pool.connect()
  let earlyRequest
  try {
    await engine.query('BEGIN')
    await engine.query('SELECT id FROM demo_accounts WHERE id=$1 FOR UPDATE', [funded.demo_account_id])
    const { rows: [{ pid }] } = await engine.query('SELECT pg_backend_pid() AS pid')
    earlyRequest = call('POST', '/withdrawals', { user, body: { challengeId: fundedId } })
    const deadline = Date.now() + 2000
    let waiting = false
    while (!waiting && Date.now() < deadline) {
      const { rows: [state] } = await pool.query(
        `SELECT EXISTS (SELECT 1 FROM pg_stat_activity WHERE $1 = ANY(pg_blocking_pids(pid))
          AND query LIKE '%demo_accounts%FOR UPDATE%') AS waiting`, [pid])
      waiting = state.waiting
      if (!waiting) await new Promise(resolve => setTimeout(resolve, 10))
    }
    assert.ok(waiting, 'the reward request waits for the account lock')
    await engine.query('SELECT id FROM openfund_challenges WHERE id=$1 FOR UPDATE NOWAIT', [fundedId])
  } finally {
    await engine.query('ROLLBACK')
    engine.release()
  }
  const early = await earlyRequest
  assert.equal(early.data.error, 'not_eligible', JSON.stringify(early.data))
  /* no restricted news in the calendar for this period: verified coverage, no events */
  await pool.query(`INSERT INTO economic_calendar_coverage (source, covers_from, covers_to, event_count, actor) VALUES ('Forex Factory (automatic)', now() - interval '40 days', now() + interval '1 day', 0, 'test')`)
  await trade(user, fundedId, [{ daysAgo: 20, net: 300 }, { daysAgo: 10, net: 200 }, { daysAgo: 2, net: 100 }])
  const req1 = await call('POST', '/withdrawals', { user, body: { challengeId: fundedId, cycle: 'on_demand', amountUsd: 999999 } })
  assert.equal(req1.status, 200, JSON.stringify(req1.data)); assert.equal(req1.data.cycle, 'biweekly', 'the stored cycle wins'); assert.equal(req1.data.amountUsd, '480.00')
  const bal = async () => Number((await pool.query('SELECT balance FROM demo_accounts WHERE id=$1', [funded.demo_account_id])).rows[0].balance)
  assert.equal(await bal(), 10000)
  assert.equal((await call('POST', '/withdrawals', { user, body: { challengeId: fundedId } })).status, 409, 'one open request per account')
  assert.equal((await call('POST', `/admin/withdrawals/${req1.data.id}/review`, { admin: true, body: { action: 'reject', note: 'needs review' } })).status, 200)
  assert.equal(await bal(), 10600, 'rejection re-credits the profit')
  /* ADR 0073: both balance changes are queued for the account ledger */
  const states = (await pool.query(`SELECT payload FROM chain_records WHERE kind='account' AND payload->>'accountId'=$1 ORDER BY id`, [funded.demo_account_id])).rows.map(r => r.payload)
  assert.deepEqual(states.slice(-2).map(p => [p.event, p.amount, p.balanceAfter, p.usedMargin, p.equity]), [
    ['reward_withdrawal', '-600.0000000000', '10000.0000000000', '0.0000000000', '10000.0000000000'],
    ['reward_reversal', '600.0000000000', '10600.0000000000', '0.0000000000', '10600.0000000000'],
  ])
  assert.ok(!states.some(p => p.event === 'adjustment'), 'every change had its own ledger event')
  const threadPath = `/withdrawals/${req1.data.id}/thread`
  assert.equal((await call('GET', threadPath, { user: other })).status, 404)
  assert.equal((await call('GET', threadPath, { user })).data.rejectionReason, 'needs review')
  const appeal = await call('POST', threadPath, { user, body: { action: 'appeal', message: 'Please review the trade history again.' } })
  assert.equal(appeal.data.appealPending, true)
  assert.equal(appeal.data.status, 'rejected')
  assert.equal((await call('GET', `/admin${threadPath}`, { admin: true })).data.unread, 1)
  const reply = await call('POST', `/admin${threadPath}`, { admin: true, body: { action: 'resolve_appeal', message: 'Original review upheld.' } })
  assert.equal(reply.data.appealPending, false)
  assert.equal(reply.data.status, 'rejected')
  assert.equal((await call('GET', threadPath, { user })).data.unread, 1)
  assert.equal((await call('POST', threadPath, { user, body: { action: 'read', through: reply.data.total } })).data.unread, 0)

  const req2 = await call('POST', '/withdrawals', { user, body: { challengeId: fundedId } })
  assert.equal(req2.status, 200)
  assert.equal((await call('POST', `/admin/withdrawals/${req2.data.id}/review`, { admin: true, body: { action: 'approve', note: 'ok' } })).status, 200)
  assert.equal((await call('POST', `/admin/withdrawals/${req2.data.id}/review`, { admin: true, body: { action: 'paid', payoutRef: 'manual-usdt-0001' } })).status, 400)
  const rewardPath = `/admin/withdrawals/${req2.data.id}/reward`
  const settlementPath = `/admin/withdrawals/${req2.data.id}/settle-reward`
  const settlement = { action: 'paid', payoutRef: hash(1) }
  assert.equal((await call('GET', rewardPath)).status, 403)
  assert.equal((await call('POST', settlementPath, { body: settlement })).status, 403)
  const detail = (await call('GET', rewardPath, { admin: true })).data
  assert.equal(detail.record.amount_usd, '480.00')
  assert.equal(detail.record.demo_account_id, funded.demo_account_id)
  assert.equal(detail.record.writable, true)
  assert.equal(detail.chain.id, 42161)
  await pool.query("UPDATE account_ownership SET state='fenced' WHERE account_id=$1", [funded.demo_account_id])
  try {
    assert.equal((await call('GET', rewardPath, { admin: true })).data.record.writable, false)
    assert.equal((await call('POST', settlementPath, { admin: true, body: settlement })).status, 409)
  } finally {
    await pool.query("UPDATE account_ownership SET state='active' WHERE account_id=$1", [funded.demo_account_id])
  }
  assert.equal((await call('POST', settlementPath, { admin: true, body: { ...settlement, payoutRef: 'invalid' } })).status, 400)
  assert.equal((await call('POST', settlementPath, { admin: true, body: settlement })).status, 200)
  assert.equal((await call('POST', settlementPath, { admin: true, body: settlement })).data.duplicate, true)
  assert.equal((await call('POST', settlementPath, { admin: true, body: { ...settlement, payoutRef: hash(2) } })).status, 409)
  const row = (await pool.query('SELECT * FROM withdrawal_requests WHERE id=$1', [req2.data.id])).rows[0]
  assert.deepEqual([row.kind, row.status, row.payout_ref, row.amount_usd, row.gross_profit_usd, Number(row.split_pct), row.reward_cycle], ['reward', 'paid', hash(1), '480.00', '600.00', 80, 'biweekly'])
  await trade(user, fundedId, [{ daysAgo: 0, net: 300 }])
  const next = await call('POST', '/withdrawals', { user, body: { challengeId: fundedId } })
  assert.equal(next.status, 409); assert.ok(next.data.checks.some(c => c.key === 'waiting_period'))
})

test('R10 D5: the Standard fee refund is created exactly once, when the fourth reward is PAID', async () => {
  const user = await newUser()
  const { s2, order } = await finalPass(user, 'standard', { price: 80 })
  const fundedId = (await approve(s2.id)).data.fundedChallengeId
  await call('POST', `/rewards/accounts/${fundedId}/cycle`, { user, body: { cycle: 'weekly' } })
  const ids = []
  for (let i = 0; i < 4; i++) {
    const w = await seedRequested(user, fundedId, 40 - i * 7)
    ids.push(w.id)
    const r = await call('POST', `/admin/withdrawals/${w.id}/review`, { admin: true, body: { action: 'paid', payoutRef: hash(10 + i) } })
    assert.equal(r.status, 200)
    assert.equal(!!r.data.feeRefund, i === 3, `refund only with the 4th paid reward (got ${JSON.stringify(r.data)})`)
  }
  const duplicatePayment = await seedRequested(user, fundedId)
  assert.equal((await recordPaid(duplicatePayment.id, 13)).status, 409)
  const refunds = (await pool.query('SELECT * FROM fee_refunds WHERE purchase_order_id=$1', [order.id])).rows
  assert.equal(refunds.length, 1); assert.equal(refunds[0].amount_usd, '80.00'); assert.equal(refunds[0].status, 'pending')
  assert.equal(refunds[0].withdrawal_id, ids[3])
  const again = await call('POST', `/admin/withdrawals/${ids[3]}/review`, { admin: true, body: { action: 'paid', payoutRef: hash(13) } })
  assert.equal(again.data.duplicate, true)
  assert.equal((await pool.query('SELECT count(*)::int n FROM fee_refunds WHERE purchase_order_id=$1', [order.id])).rows[0].n, 1)
  assert.equal((await call('POST', `/admin/rewards/fee-refunds/${refunds[0].id}/paid`, { admin: true, body: {} })).status, 400)
  const refundPath = `/admin/rewards/fee-refunds/${refunds[0].id}/paid`
  assert.equal((await call('POST', refundPath, { admin: true, body: { payoutRef: 'refund-0001' } })).status, 400)
  assert.equal((await call('POST', refundPath, { admin: true, body: { payoutRef: hash(13) } })).status, 409, 'a paid reward cannot also pay its fee refund')
  assert.equal((await call('POST', refundPath, { admin: true, body: { payoutRef: refundHash(41) } })).status, 409, 'unfinalized evidence cannot settle')
  assert.equal((await pool.query('SELECT status FROM fee_refunds WHERE id=$1', [refunds[0].id])).rows[0].status, 'pending')
  assert.equal((await pool.query('SELECT count(*)::int n FROM payout_transaction_claims WHERE tx_hash=$1', [refundHash(41)])).rows[0].n, 0)
  assert.equal((await call('POST', refundPath, { admin: true, body: { payoutRef: refundHash(40) } })).data.status, 'paid')
  const recorded = (await pool.query('SELECT * FROM fee_refunds WHERE id=$1', [refunds[0].id])).rows[0]
  assert.equal(recorded.payment_evidence.finality, 'finalized')
  assert.equal(recorded.payment_evidence.amount, '80.00')
  const verification = refundVerificationCalls.at(-1)
  assert.equal(verification.amount, '80.00')
  assert.equal(verification.recipient, (await pool.query('SELECT wallet_address FROM openfund_users WHERE id=$1', [user])).rows[0].wallet_address)
  assert.equal(new Date(verification.approvedAt).getTime(), new Date(refunds[0].created_at).getTime())
  assert.equal((await pool.query('SELECT request_id FROM payout_transaction_claims WHERE tx_hash=$1', [refundHash(40)])).rows[0].request_id, refunds[0].id)
  const attempts = refundVerificationCalls.length
  assert.equal((await call('POST', refundPath, { admin: true, body: { payoutRef: refundHash(40) } })).data.duplicate, true)
  const refundStates = (await pool.query('SELECT payload FROM chain_records WHERE record_key=$1', [`account:fee_refund:${refunds[0].id}`])).rows
  assert.equal(refundStates.length, 1, 'the refund is queued once, also after a repeated request')
  assert.equal(refundStates[0].payload.event, 'fee_refund'); assert.equal(refundStates[0].payload.amount, '80.00')
  assert.equal(refundVerificationCalls.length, attempts, 'identical retry does not reverify')
  assert.equal((await call('POST', refundPath, { admin: true, body: { payoutRef: refundHash(42) } })).status, 409)
  assert.equal((await call('POST', `/admin/withdrawals/${duplicatePayment.id}/review`, { admin: true, body: { action: 'paid', payoutRef: refundHash(40) } })).status, 409, 'a fee-refund hash cannot also pay a reward')
  assert.equal((await pool.query("SELECT count(*)::int n FROM financial_audit_log WHERE entity='fee_refund' AND entity_id=$1 AND action='fee_refund_paid'", [refunds[0].id])).rows[0].n, 1)
  const view = await call('GET', '/rewards/status', { user })
  assert.equal(view.data.funded.find(f => f.id === fundedId).feeRefund.status, 'paid')
})

test('one finalized transaction cannot settle concurrent independent fee refund obligations', async () => {
  const refunds = []
  for (let i = 0; i < 2; i++) {
    const user = await newUser()
    const { order, final } = await finalPass(user, 'standard', { price: 80 })
    // Pre-existing synthetic obligations isolate settlement concurrency. The
    // preceding lifecycle case separately proves fourth-reward entitlement.
    const withdrawal = (await pool.query(`INSERT INTO withdrawal_requests (user_id, challenge_id, amount_usd, kind)
      VALUES ($1,$2,100,'reward') RETURNING id`, [user, final.id])).rows[0]
    const refund = (await pool.query(`INSERT INTO fee_refunds (purchase_order_id, challenge_id, user_id, withdrawal_id, amount_usd)
      VALUES ($1,$2,$3,$4,80) RETURNING id`, [order.id, final.id, user, withdrawal.id])).rows[0]
    refunds.push(refund.id)
  }
  const results = await Promise.all(refunds.map(id => call('POST', `/admin/rewards/fee-refunds/${id}/paid`, { admin: true, body: { payoutRef: refundHash(43) } })))
  assert.deepEqual(results.map(r => r.status).sort(), [200, 409])
  const rows = (await pool.query('SELECT * FROM fee_refunds WHERE id=ANY($1::uuid[])', [refunds])).rows
  assert.equal(rows.filter(r => r.status === 'paid' && r.payment_evidence?.finality === 'finalized').length, 1)
  const pending = rows.find(r => r.status === 'pending')
  assert.ok(pending)
  assert.equal(pending.payment_evidence, null)
  assert.equal(pending.payout_ref, null)
  const claims = (await pool.query('SELECT * FROM payout_transaction_claims WHERE tx_hash=$1', [refundHash(43)])).rows
  assert.equal(claims.length, 1)
  assert.equal(claims[0].request_id, rows.find(r => r.status === 'paid').id)
})

test('R11 no fee refund for One-step, nor when the originating order cannot be traced', async () => {
  const user = await newUser()
  const { final } = await finalPass(user, 'one-phase', { price: 111 })
  const fundedId = (await approve(final.id)).data.fundedChallengeId
  await call('POST', `/rewards/accounts/${fundedId}/cycle`, { user, body: { cycle: 'biweekly' } })
  for (let i = 0; i < 4; i++) {
    const w = await seedRequested(user, fundedId)
    assert.equal((await call('POST', `/admin/withdrawals/${w.id}/review`, { admin: true, body: { action: 'paid', payoutRef: hash(20 + i) } })).data.feeRefund, undefined)
  }
  const u2 = await newUser()
  const untraced = await finalPass(u2, 'standard', { price: 80 })
  /* a stage-2 row created before lineage links existed */
  await pool.query('UPDATE openfund_challenges SET parent_challenge_id=NULL WHERE id=$1', [untraced.s2.id])
  const f2 = (await approve(untraced.s2.id)).data.fundedChallengeId
  await call('POST', `/rewards/accounts/${f2}/cycle`, { user: u2, body: { cycle: 'biweekly' } })
  for (let i = 0; i < 4; i++) {
    const w = await seedRequested(u2, f2)
    await call('POST', `/admin/withdrawals/${w.id}/review`, { admin: true, body: { action: 'paid', payoutRef: hash(30 + i) } })
  }
  assert.equal((await pool.query('SELECT count(*)::int n FROM fee_refunds WHERE challenge_id=$1', [f2])).rows[0].n, 0)
  const ev = (await pool.query(`SELECT detail FROM challenge_events WHERE challenge_id=$1 AND kind='fee_refund_not_applicable'`, [f2])).rows[0]
  assert.equal(ev?.detail?.reason, 'origin_order_unknown', 'recorded for the operator')
})

test('R12 Instant needs no cycle choice; an evaluation in progress is not a reward account', async () => {
  const user = await newUser()
  const plan = plans.instant
  const order = (await pool.query(`INSERT INTO purchase_orders (user_id, challenge_plan_id, account_size_usd, price_usd, status, paid_at) VALUES ($1,$2,10000,88,'paid',now()) RETURNING id`, [user, plan.id])).rows[0]
  const c = (await pool.query(`INSERT INTO openfund_challenges (user_id, challenge_plan_id, status, account_size_usd, purchase_order_id, rules_snapshot, stage) VALUES ($1,$2,'created',10000,$3,$4,0) RETURNING *`,
    [user, plan.id, order.id, JSON.stringify(normalizeRules(plan.configuration))])).rows[0]
  await new ChallengeService(pool).start(user, c.id)
  const status = await call('GET', '/rewards/status', { user })
  const inst = status.data.funded.find(f => f.id === c.id)
  assert.equal(inst.rewardCycle, 'biweekly'); assert.equal(inst.eligibility[0].splitPct, 95)
  const std = await finalPass(user)
  assert.ok(!isFundedAccount(std.s1) && !isFundedAccount(std.s2))
})

test('R13 a v2 (pre-v3) final pass is approved under its own terms: starts at once, per-request cycle', async () => {
  const user = await newUser()
  const { s2 } = await finalPass(user, 'legacy', { snapshot: legacyRules() })
  const r = await approve(s2.id)
  const funded = (await pool.query('SELECT * FROM openfund_challenges WHERE id=$1', [r.data.fundedChallengeId])).rows[0]
  assert.equal(funded.status, 'started'); assert.equal(funded.rules_snapshot.rulesVersion, 2)
  assert.equal(funded.rules_snapshot.referenceLeverageX, 5, 'the sold leverage cap is kept')
  await trade(user, funded.id, [{ daysAgo: 20, net: 600 }])
  const w = await call('POST', '/withdrawals', { user, body: { challengeId: funded.id, cycle: 'biweekly' } })
  assert.equal(w.status, 200, JSON.stringify(w.data)); assert.equal(w.data.amountUsd, '480.00')
  const view = (await call('GET', '/rewards/status', { user })).data.funded.find(f => f.id === funded.id)
  assert.equal(view.legacyTerms, true)
})

test('calendar anniversaries clamp short months and return to the original UTC day', () => {
  const monthly = { key: 'monthly', intervalDays: null }
  const activation = '2028-01-31T13:18:00.000Z'
  assert.equal(issuedCycleBoundary(activation, monthly).toISOString(), '2028-02-29T13:18:00.000Z')
  assert.equal(issuedCycleBoundary(activation, monthly, '2028-02-29T13:18:00.000Z').toISOString(), '2028-03-31T13:18:00.000Z')
})

test('a new purchase preserves model reward cycles and locks the selected cycle', async () => {
  const user = await newUser()
  const { final } = await finalPass(user, 'one-phase')
  const review = await call('POST', `/new-policy/admin/rewards/reviews/${final.id}`, { admin: true, body: { decision: 'approve' } })
  assert.equal(review.status, 200)
  const funded = review.data.fundedChallengeId
  const view = await call('GET', '/rewards/status', { user })
  assert.deepEqual(view.data.awaitingCycle[0].cycles.map(({key, splitPct}) => [key, splitPct]),
    [['biweekly', 80], ['on_demand', 100]])
  const select = cycle => call('POST', `/rewards/accounts/${funded}/cycle`, { user, body: { cycle } })
  assert.equal((await select('biweekly')).status, 200)
  assert.equal((await select('monthly')).status, 409)
  const active = (await call('GET', '/rewards/status', { user })).data.funded[0]
  assert.equal(active.rewardCycle, 'biweekly')
  assert.equal(active.eligibility[0].checks.find(check => check.key === 'waiting_period').from, 'first_funded_trade')
  assert.deepEqual((await pool.query('SELECT rules_snapshot FROM openfund_challenges WHERE id=$1', [funded])).rows[0].rules_snapshot.rewardCycles, seed('one-phase').rewardCycles)
  await pool.query(`UPDATE openfund_challenges SET started_at=now() - interval '22 days' WHERE id=$1`, [funded])
  await trade(user, funded, [{ daysAgo: 16, net: 600 }])
  const request = await call('POST', '/withdrawals', { user, body: { challengeId: funded } })
  assert.equal(request.status, 200, JSON.stringify(request.data))
  const snapshot = (await pool.query('SELECT eligibility FROM withdrawal_requests WHERE id=$1', [request.data.id])).rows[0].eligibility
  assert.deepEqual(snapshot.distribution, {
    policy: 'fundingpips-parity-v1', distributable: '600.00', trader: '480.00', ib: '0.00', retained: '120.00', ibEvidence: null,
  })
  const account = (await call('GET', '/rewards/status', { user })).data.funded[0]
  assert.equal(account.requestedPayoutUsd, '480.00')
  assert.equal(account.equity, '10000.00')
})

test('funded IB entitlement becomes independently payable after verified trader payment', async () => {
  const user = await newUser(), ambassador = await newUser()
  const { final, order } = await finalPass(user, 'one-phase')
  const { rows: [application] } = await pool.query(`INSERT INTO partner_applications (user_id,role,status,payload,contact_email,terms_version)
    VALUES ($1,'ambassador','approved','{}','ib-test@example.test','test') RETURNING id`, [ambassador])
  await pool.query(`INSERT INTO ambassador_profiles (user_id,application_id,referral_code,approved_by)
    VALUES ($1,$2,$3,'test')`, [ambassador, application.id, ambassador])
  const { rows: [payment] } = await pool.query(`INSERT INTO payments
    (purchase_order_id,user_id,chain_id,tx_hash,from_address,to_address,amount) VALUES ($1,$2,42161,$3,$4,$5,80) RETURNING id`,
  [order.id, user, hash(41), '0x' + '12'.repeat(20), '0x' + '34'.repeat(20)])
  await pool.query(`INSERT INTO referral_commissions (ambassador_user_id,referred_user_id,entry_type,purchase_order_id,payment_id,amount_usd)
    VALUES ($1,$2,'earned',$3,$4,8)`, [ambassador, user, order.id, payment.id])
  const review = await call('POST', `/new-policy/admin/rewards/reviews/${final.id}`, { admin: true, body: { decision: 'approve' } })
  assert.equal(review.status, 200)
  const funded = review.data.fundedChallengeId
  assert.equal((await call('POST', `/rewards/accounts/${funded}/cycle`, { user, body: { cycle: 'biweekly' } })).status, 200)
  await pool.query(`UPDATE openfund_challenges SET started_at=now() - interval '8 days' WHERE id=$1`, [funded])
  await trade(user, funded, [{ daysAgo: 16, net: 600 }])
  const requested = await call('POST', '/withdrawals', { user, body: { challengeId: funded } })
  assert.equal(requested.status, 200, JSON.stringify(requested.data))
  const w = requested.data.id
  const policyVersion = `test-${w}`
  const settle = (action, payoutRef) => call('POST', `/admin/withdrawals/${w}/ib-settlement`, { admin: true, body: { action, policyVersion, payoutRef } })
  assert.equal((await settle('approve')).data.error, 'ib_settlement_not_eligible')
  assert.equal((await call('POST', `/admin/withdrawals/${w}/review`, { admin: true, body: { action: 'approve' } })).status, 200)
  assert.equal((await settle('approve')).data.error, 'ib_settlement_not_eligible')
  assert.equal((await recordPaid(w, 42)).status, 200)
  assert.equal((await settle('approve')).data.error, 'ib_policy_unavailable')
  await pool.query(`INSERT INTO ib_settlement_policies (version,chain_id,token_address,waiting_days,approval_reference,approved_by,effective_at)
    VALUES ($1,42161,'0xda10009cbd5d07dd0cecc66161fc93d7c9000da1',0,'test approval','test',now())`, [policyVersion])
  const approved = await settle('approve')
  assert.equal(approved.status, 200)
  assert.equal(approved.data.settlement.amount, '120.00')
  assert.equal(approved.data.settlement.status, 'approved')
  assert.equal((await settle('paid', hash(42))).status, 409)
  const paid = await settle('paid', hash(43))
  assert.equal(paid.status, 200, JSON.stringify(paid.data))
  assert.equal(paid.data.settlement.status, 'paid')
  assert.equal((await settle('paid', hash(43))).data.settlement.status, 'paid')
})

test('published and saved timed cycles reject invalid waits without rewriting terms', () => {
  for (const field of ['everyDays', 'firstAfterDays']) {
    for (const value of [null, undefined, 0, -1, 1.5, Number.MAX_SAFE_INTEGER]) {
      const rules = structuredClone(seed('instant'))
      const cycle = rules.rewardCycles[0]
      if (value === undefined) delete cycle[field]
      else cycle[field] = value
      assert.ok(planProblems(planFromConfiguration('instant', 'Instant', rules)).includes('plan instant: biweekly timing mismatch'))
      assert.ok(configurationProblems('instant', rules).includes('plan instant: biweekly timing mismatch'))
      const result = cycleEligibility({ rules, cycleKey: cycle.key, startingBalance: 1000, balance: 1200, lastRequestAt: '2025-01-01' })
      assert.equal(result.eligible, false)
      assert.equal(result.checks.find(c => c.key === 'waiting_period').reason, 'invalid_cycle_timing')
      assert.equal(cycle[field], value)
    }
  }
  const rules = structuredClone(seed('standard'))
  rules.rewardCycles.find(c => c.key === 'on_demand').everyDays = 7
  assert.ok(planProblems(planFromConfiguration('standard', 'Standard', rules)).includes('plan standard: on_demand timing mismatch'))
})

/** A started one-phase funded account with one closed trade of `net`. */
async function fundedWithProfit(net = 600) {
  const user = await newUser()
  const { final } = await finalPass(user, 'one-phase')
  const id = (await approve(final.id)).data.fundedChallengeId
  assert.equal((await call('POST', `/rewards/accounts/${id}/cycle`, { user, body: { cycle: 'biweekly' } })).status, 200)
  await pool.query(`UPDATE openfund_challenges SET started_at=now() - interval '22 days' WHERE id=$1`, [id])
  await trade(user, id, [{ daysAgo: 16, net }])
  const { rows: [c] } = await pool.query('SELECT * FROM openfund_challenges WHERE id=$1', [id])
  return { user, id, account: c.demo_account_id, challenge: c }
}

test('#550 a reward taken before the first pass of the day is not read as a daily loss', async () => {
  const { user, id, account } = await fundedWithProfit()
  await pool.query('DELETE FROM challenge_equity_days WHERE challenge_id=$1', [id])
  await pool.query(`INSERT INTO challenge_equity_days (challenge_id, day, day_start_balance, day_start_equity, basis, peak_equity, last_equity)
    VALUES ($1, ((now() AT TIME ZONE 'UTC') + interval '3 hours')::date - 1, 10600, 10600, 10600, 10600, 10600)`, [id])
  const w = await call('POST', '/withdrawals', { user, body: { challengeId: id } })
  assert.equal(w.status, 200, JSON.stringify(w.data))
  const today = async () => (await pool.query(`SELECT * FROM challenge_equity_days WHERE challenge_id=$1 AND day=((now() AT TIME ZONE 'UTC') + interval '3 hours')::date`, [id])).rows[0]
  assert.equal(Number((await today()).basis), 10000)
  /* the next engine pass observes the lower balance and keeps the basis */
  const { rows: [c] } = await pool.query('SELECT * FROM openfund_challenges WHERE id=$1', [id])
  const day = await new ChallengeService(pool).observeEquityTx(pool, c, '10000', '10000')
  assert.equal(Number(day.basis), 10000)
  const at = basis => evaluateRules({ rules: { ...c.rules_snapshot, dailyLossPct: 5 }, stage: 0, startingBalance: '10000', balance: '10000', equity: '10000', dayBasis: basis, tradingDays: 5 }).status
  assert.notEqual(at(day.basis), 'failed')
  assert.equal((await call('POST', `/withdrawals/${w.data.id}/cancel`, { user })).status, 200)
  assert.equal(Number((await today()).basis), 10600)
  assert.equal(Number((await pool.query('SELECT balance FROM demo_accounts WHERE id=$1', [account])).rows[0].balance), 10600)
})

test('#553 a reward withdrawal does not lower realized PnL in the engine state or the portfolio', async () => {
  const { user, id, account } = await fundedWithProfit()
  const md = { markets: new Map(), marketMeta: () => null, mark: () => null, tradeable: () => ({ ok: false, reason: 'unknown_market' }) }
  const engine = new Engine(pool, md), portfolio = new Portfolio(pool, md)
  const read = async () => { const s = (await engine.state(user, account)).account; return [Number(s.balance), Number(s.realized_pnl), (await portfolio.overview(user, {}, account)).account.realizedPnl] }
  assert.deepEqual(await read(), [10600, 600, 600])
  const w = await call('POST', '/withdrawals', { user, body: { challengeId: id } })
  assert.equal(w.status, 200, JSON.stringify(w.data))
  assert.deepEqual(await read(), [10000, 600, 600])
  assert.equal((await call('POST', `/withdrawals/${w.data.id}/cancel`, { user })).status, 200)
  assert.deepEqual(await read(), [10600, 600, 600], 'a cancelled request is not counted twice')
})

test('#551 news and strike deductions take what the trade added to the balance, after the opening fee', async () => {
  const { user, id, account } = await fundedWithProfit(200)
  const { rows: [root] } = await pool.query('UPDATE trading_positions SET open_fee=3 WHERE account_id=$1 RETURNING *', [account])
  await pool.query(`INSERT INTO trading_positions (order_id, account_id, user_id, market, side, quantity, entry_price, margin, leverage, status, opened_at, closed_at, realized_pnl, open_fee, parent_position_id)
    SELECT order_id, account_id, user_id, market, side, quantity, entry_price, margin, leverage, status, opened_at, closed_at, 50, 1, id FROM trading_positions WHERE id=$1`, [root.id])
  const [p] = await positionNets(pool, account, null, null, { closedOnly: true })
  assert.equal(Number(p.net), 250, 'the rule basis of trade ideas is unchanged')
  assert.equal(Number(p.balanceNet), 246)
  await pool.query(`INSERT INTO economic_calendar_coverage (source, covers_from, covers_to, event_count, actor) VALUES ('Forex Factory (automatic)', now() - interval '40 days', now() + interval '1 day', 0, 'test')`)
  const { rows: [event] } = await pool.query(`INSERT INTO economic_events (source, external_id, title, currency, impact, kind, starts_at, restricted) VALUES ('Forex Factory (automatic)', $1, 'Test event', 'USD', 'high', 'release', $2, true) RETURNING id`, [`t-${id}`, root.opened_at])
  try {
    const status = (await call('GET', '/rewards/status', { user })).data.funded.find(f => f.id === id)
    assert.equal(status.eligibility[0].deducted, '246.00', JSON.stringify(status.eligibility[0]))
  } finally { await pool.query('DELETE FROM economic_events WHERE id=$1', [event.id]) }
})

test('#552 a trade note is saved for the challenge account that made the trade, and only for it', async () => {
  const a = await fundedWithProfit(), b = await fundedWithProfit()
  const portfolio = new Portfolio(pool, { marketMeta: () => null })
  const { rows: [p] } = await pool.query('SELECT id FROM trading_positions WHERE account_id=$1', [a.account])
  const { trade: t } = await portfolio.details(a.user, p.id, a.account)
  /* a disabled Free Trial of the same person does not lock the notes of another account */
  await pool.query(`INSERT INTO demo_accounts (user_id, account_type, balance, status, disabled_at, disable_reason) VALUES ($1,'free_demo',0,'permanently_disabled',now(),'test')`, [a.user])
  assert.deepEqual(await portfolio.upsertNote(a.user, t.key, 'first', ['plan'], a.account), { ok: true })
  assert.deepEqual((await portfolio.details(a.user, p.id, a.account)).note, { notes: 'first', tags: ['plan'] })
  await assert.rejects(portfolio.upsertNote(b.user, t.key, 'x', [], b.account), e => e.status === 404)
  await assert.rejects(portfolio.upsertNote(b.user, t.key, 'x', [], a.account), e => e.status === 404)
})

test('#570 a trade under both a news event and a strike is deducted once, with both reasons', async () => {
  const user = await newUser()
  const { final } = await finalPass(user, 'one-phase')
  const id = (await approve(final.id)).data.fundedChallengeId
  assert.equal((await call('POST', `/rewards/accounts/${id}/cycle`, { user, body: { cycle: 'on_demand' } })).status, 200)
  await pool.query(`UPDATE openfund_challenges SET started_at=now() - interval '22 days' WHERE id=$1`, [id])
  await trade(user, id, [{ daysAgo: 16, net: 200 }, { daysAgo: 12, net: 300 }])
  const { rows: [c] } = await pool.query('SELECT * FROM openfund_challenges WHERE id=$1', [id])
  const { rows: [struck] } = await pool.query('SELECT * FROM trading_positions WHERE account_id=$1 ORDER BY opened_at LIMIT 1', [c.demo_account_id])
  const [idea] = tradeIdeas(await positionNets(pool, c.demo_account_id, null, null, { closedOnly: true })).filter(i => i.members.includes(struck.id))
  await pool.query(`INSERT INTO challenge_strikes (challenge_id, idea_key, strike_no, loss_usd) VALUES ($1,$2,1,150)`, [id, idea.key])
  await pool.query(`INSERT INTO economic_calendar_coverage (source, covers_from, covers_to, event_count, actor) VALUES ('Forex Factory (automatic)', now() - interval '40 days', now() + interval '1 day', 0, 'test')`)
  const { rows: [event] } = await pool.query(`INSERT INTO economic_events (source, external_id, title, currency, impact, kind, starts_at, restricted) VALUES ('Forex Factory (automatic)', $1, 'Test event', 'USD', 'high', 'release', $2, true) RETURNING id`, [`b-${id}`, struck.opened_at])
  try {
    const both = await rewardContext(pool, c, null)
    assert.deepEqual(both.deductions.map(d => [d.kind, Number(d.amount), d.strikeIdea]), [['news', 200, idea.key]])
  } finally { await pool.query('DELETE FROM economic_events WHERE id=$1', [event.id]) }
  const strikeOnly = await rewardContext(pool, c, null)
  assert.deepEqual(strikeOnly.deductions.map(d => [d.kind, Number(d.amount)]), [['strike', 200]])
})
