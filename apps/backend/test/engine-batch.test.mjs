/* FIX3: the monitoring loop evaluates challenge accounts in batches. The batch
   must decide exactly what the one-by-one path decides. Two identical groups of
   accounts follow the same price path, one with riskBatch 1 (the previous
   one-by-one loop), one with riskBatch 100; every financial outcome must match.
   Also: concurrent closes stay exactly-once and an operator decision running
   beside the loop neither deadlocks nor double-settles. Disposable database. */
import test, { after } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import pg from 'pg'
import { Engine } from '../engine.js'
import { ConductService } from '../conduct.js'
import { PLAN_SEEDS } from '../plan-catalog.js'

if (!/test|_ci/.test(process.env.DATABASE_URL || '')) throw new Error('Use an isolated test DATABASE_URL')
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL })
const loopPool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 3 })
after(async () => { await pool.end(); await loopPool.end() })

class Market {
  constructor() { this.prices = new Map() }
  set(symbol, price) { this.prices.set(symbol, String(price)) }
  marketMeta(symbol) { return { symbol, group: 'crypto', base: symbol.split('/')[0], quote: 'USD', maxLeverage: 100, isOpen: true } }
  mark(symbol) { const p = this.prices.get(symbol); return p == null ? null : { mark: p, at: Date.now() } }
  tradeable(symbol) { const m = this.mark(symbol); return m ? { ok: true, meta: this.marketMeta(symbol), mark: m.mark } : { ok: false, reason: 'stale_price' } }
}
/* a weekday noon (UTC+3) so no weekend or holding rule fires by the calendar */
const conduct = new ConductService(pool, { now: () => { const d = new Date(); d.setUTCHours(9, 0, 0, 0); while ([0, 6].includes(d.getUTCDay())) d.setUTCDate(d.getUTCDate() - 1); return +d } })
const plans = {}
for (const p of PLAN_SEEDS) plans[p.slug] = (await pool.query(`INSERT INTO challenge_plans (slug,name,configuration) VALUES ($1,$2,$3)
  ON CONFLICT (slug) DO UPDATE SET name=EXCLUDED.name RETURNING id`, [p.slug, p.name, JSON.stringify(p.configuration)])).rows[0]
await pool.query(`INSERT INTO economic_calendar_coverage (source, covers_from, covers_to, event_count, actor) VALUES ('Forex Factory (automatic)', now() - interval '30 days', now() + interval '14 days', 0, 'test')`)

/* one account per scenario: model, collateral, sl/tp and which price path */
const SCENARIOS = [
  { model: 'standard', margin: '6000', path: 0 },                 /* daily loss breach on the drop */
  { model: 'standard', margin: '6000', tp: 115, path: 1, days: 3 },      /* take profit, then target pass */
  { model: 'standard', margin: '2000', sl: 96, path: 0 },       /* stop loss */
  { model: 'one-phase', margin: '4000', path: 0 },                /* tighter daily loss */
  { model: 'one-phase', margin: '1000', path: 2 },                /* nothing happens */
  { model: 'instant', margin: '3000', path: 1 },                  /* trailing peak rises */
  { model: 'instant', margin: '3000', path: 0 },                  /* trailing breach */
  { model: 'standard', margin: '500', path: 3 },                  /* market goes stale midway */
]
/* prices ×100 keep every order under the crypto lot ceiling */
const K = 100
const PATHS = [[100, 101, 99, 95, 91, 90, 92], [100, 104, 108, 112, 116, 118, 117], [100, 100.5, 100.2, 100.4, 100.1, 100.3, 100.2], [100, 99, null, null, 98, 97, 96]].map(p => p.map(v => (v == null ? null : v * K)))

async function group(engine, md, tag) {
  const out = []
  for (const [i, s] of SCENARIOS.entries()) {
    const market = `X${tag}${i}/USD`
    md.set(market, PATHS[s.path][0])
    const { rows: [u] } = await pool.query('INSERT INTO openfund_users (wallet_address) VALUES ($1) RETURNING id', ['0x' + crypto.randomBytes(20).toString('hex')])
    const { rows: [c] } = await pool.query(`INSERT INTO openfund_challenges (user_id, challenge_plan_id, status, account_size_usd, stage)
      VALUES ($1,$2,'created',10000,$3) RETURNING *`, [u.id, plans[s.model].id, s.model === 'instant' ? 0 : 1])
    await engine.challenges.start(u.id, c.id)
    const account = (await pool.query('SELECT demo_account_id FROM openfund_challenges WHERE id=$1', [c.id])).rows[0].demo_account_id
    const r = await engine.submitOrder(u.id, { market, side: 'long', order_type: 'market', margin: s.margin, leverage: 1, sl: s.sl && String(s.sl * K), tp: s.tp && String(s.tp * K) }, 'batch-' + crypto.randomUUID(), account)
    assert.ok(r.ok, JSON.stringify(r).slice(0, 300))
    if (s.days) /* earlier trading days (positions only; the balance is untouched), the same in both groups */
      await pool.query(`INSERT INTO trading_positions (order_id, account_id, user_id, market, side, quantity, entry_price, margin, leverage, open_fee, close_fee, realized_pnl, status, exit_price, exit_reason, opened_at, closed_at)
        SELECT order_id, account_id, user_id, market, side, quantity, entry_price, margin, leverage, 0, 0, 0, 'closed', entry_price, 'manual', now() - g * interval '1 day', now() - g * interval '1 day'
          FROM trading_positions p, generate_series(1, $2::int) g WHERE p.account_id=$1 AND p.status='open'`, [account, s.days])
    out.push({ user: u.id, challenge: c.id, account, market, path: PATHS[s.path] })
  }
  return out
}
async function walk(engine, md, accounts) {
  for (let step = 1; step < PATHS[0].length; step++) {
    for (const a of accounts) { const p = a.path[step]; if (p == null) md.prices.delete(a.market); else md.set(a.market, p) }
    await engine.pass()
    await engine.pass() /* a second pass at the same marks: settles what the first decided */
  }
}
/* everything the engine decides, without ids or times */
async function outcome(accounts) {
  const rows = []
  for (const a of accounts) {
    const chain = (await pool.query(`WITH RECURSIVE ch AS (SELECT * FROM openfund_challenges WHERE id=$1 UNION ALL SELECT c.* FROM openfund_challenges c JOIN ch ON c.parent_challenge_id = ch.id) SELECT id, status, stage FROM ch ORDER BY stage`, [a.challenge])).rows
    const acc = (await pool.query('SELECT balance::text, used_margin::text, realized_pnl::text, status FROM demo_accounts WHERE id=$1', [a.account])).rows[0]
    const positions = (await pool.query(`SELECT status, exit_reason, exit_price::text, realized_pnl::text, close_fee::text FROM trading_positions WHERE account_id=$1 ORDER BY opened_at, quantity`, [a.account])).rows
    const ledger = (await pool.query(`SELECT event, amount::text, balance_after::text FROM trading_ledger WHERE account_id=$1 ORDER BY id`, [a.account])).rows
    const events = (await pool.query(`SELECT kind, detail->'violations' AS v FROM challenge_events WHERE challenge_id = ANY($1) ORDER BY id`, [chain.map(c => c.id)])).rows
      .map(e => [e.kind, (e.v || []).map(x => x.rule)])
    const days = (await pool.query(`SELECT day::text, basis::text, peak_equity::text, last_equity::text FROM challenge_equity_days WHERE challenge_id=$1 ORDER BY day`, [a.challenge])).rows
    const trailing = (await pool.query(`SELECT peak_equity::text, trailing_floor::text, locked_breakeven FROM challenge_trailing WHERE challenge_id=$1`, [a.challenge])).rows
    rows.push({ chain: chain.map(c => [c.status, c.stage]), acc, positions, ledger, events, days, trailing })
  }
  return rows
}

test('a batched pass decides exactly what the one-by-one pass decides', async () => {
  const md = new Market()
  const single = new Engine(pool, md, { loopPool, conduct, riskBatch: 1 })
  const batched = new Engine(pool, md, { loopPool, conduct, riskBatch: 100 })
  const a = await group(single, md, 'A'); single.running = true
  await walk(single, md, a); single.running = false
  const reference = await outcome(a)
  /* the first group is settled or stays as it is; the second follows the same path */
  for (const x of a) md.prices.delete(x.market)
  const b = await group(batched, md, 'B'); batched.running = true
  await walk(batched, md, b); batched.running = false
  const result = await outcome(b)
  for (const [i, s] of SCENARIOS.entries()) assert.deepEqual(result[i], reference[i], `${s.model} scenario ${i}`)
  /* the scenarios really exercise the decisions */
  const kinds = reference.flatMap(r => r.events.map(e => e[0]))
  for (const k of ['violation', 'stage_passed']) assert.ok(kinds.includes(k), `scenario covers ${k}`)
  assert.ok(reference.some(r => r.positions.some(p => p.exit_reason === 'sl')) && reference.some(r => r.positions.some(p => p.exit_reason === 'tp')))
  assert.ok(reference.some(r => r.trailing.length), 'trailing state written')
})

test('a stop-loss exit and a manual close at the same time close the position once', async () => {
  const md = new Market()
  const engine = new Engine(pool, md, { loopPool, conduct })
  engine.running = true
  for (let round = 0; round < 10; round++) {
    const [a] = await group(engine, md, 'C' + round)
    const position = (await pool.query(`SELECT id FROM trading_positions WHERE account_id=$1 AND status='open'`, [a.account])).rows[0].id
    await pool.query('UPDATE trading_positions SET sl_price=$2 WHERE id=$1', [position, String(99 * K)])
    md.set(a.market, 98 * K)
    const results = await Promise.allSettled([engine.pass(), engine.closePosition(a.user, position, { fraction: 1 }), engine.pass()])
    assert.ok(results.every(r => r.status === 'fulfilled' || /not_found|position_not_open/.test(r.reason?.message)), JSON.stringify(results.map(r => r.reason?.message)))
    const closes = (await pool.query(`SELECT count(*)::int n FROM trading_ledger WHERE position_id=$1 AND event IN ('close','liquidation')`, [position])).rows[0].n
    assert.equal(closes, 1, `round ${round}: exactly one close`)
    const acc = (await pool.query(`SELECT a.balance, (SELECT sum(amount) FROM trading_ledger l WHERE l.account_id=a.id) AS total FROM demo_accounts a WHERE id=$1`, [a.account])).rows[0]
    assert.equal(Number(acc.balance).toFixed(6), Number(acc.total).toFixed(6), 'balance reconciles with the ledger')
    md.prices.delete(a.market)
  }
  engine.running = false
})

test('an operator decision beside the loop neither deadlocks nor settles twice', async () => {
  const md = new Market()
  const engine = new Engine(pool, md, { loopPool, conduct })
  engine.running = true
  const accounts = await group(engine, md, 'D')
  for (const a of accounts) md.set(a.market, 99.5 * K)
  const decisions = accounts.slice(0, 4).map(a => engine.adminChallengeAction(a.challenge, { action: 'fail', reason: 'operator test', actor: 'admin:test' }).catch(e => e))
  const passes = [engine.pass(), engine.pass(), engine.pass()]
  const done = await Promise.race([Promise.all([...decisions, ...passes]).then(() => 'done'), new Promise(r => setTimeout(() => r('timeout'), 20_000))])
  assert.equal(done, 'done', 'no deadlock')
  for (const a of accounts.slice(0, 4)) {
    const { rows: [c] } = await pool.query('SELECT status FROM openfund_challenges WHERE id=$1', [a.challenge])
    assert.ok(['failed', 'cancelled', 'passed'].includes(c.status) || c.status === 'started', c.status)
    const settled = (await pool.query(`SELECT count(*)::int n FROM trading_events WHERE account_id=$1 AND kind='challenge_settled'`, [a.account])).rows[0].n
    assert.ok(settled <= 1, 'settled at most once')
    const open = (await pool.query(`SELECT count(*)::int n FROM trading_positions WHERE account_id=$1 AND status='open'`, [a.account])).rows[0].n
    if (c.status !== 'started') assert.equal(open, 0)
  }
  engine.running = false
})

test('a guaranteed stop settles before a price gap can fail the challenge', async () => {
  const md = new Market()
  const engine = new Engine(pool, md, { loopPool, conduct })
  const [a] = await group(engine, md, 'ProtectionGap')
  await pool.query("UPDATE trading_positions SET sl_price=9900 WHERE account_id=$1 AND status='open'", [a.account])
  md.set(a.market, 8000)
  engine.running = true
  try { await engine.pass() } finally { engine.running = false }
  const [result] = await outcome([a])
  assert.equal(result.chain[0][0], 'started')
  assert.equal(result.positions[0].exit_reason, 'sl')
  assert.equal(Number(result.positions[0].exit_price), 9900)
})

test('market orders recheck margin and protection against the fill quote', async () => {
  const md = new Market()
  const engine = new Engine(pool, md, { loopPool, conduct })
  const { rows: [user] } = await pool.query('INSERT INTO openfund_users (wallet_address) VALUES ($1) RETURNING id',
    ['0x' + crypto.randomBytes(20).toString('hex')])
  const account = await engine.ensureDemoAccount(user.id)
  await pool.query('UPDATE demo_accounts SET balance=100 WHERE id=$1', [account.id])
  md.set('SOL/USD', 100)
  const tradeable = md.tradeable.bind(md)
  const quoteMove = next => {
    let reads = 0
    md.tradeable = market => {
      if (++reads === 2) md.set(market, next)
      return tradeable(market)
    }
  }
  quoteMove(200)
  const margin = await engine.submitOrder(user.id, { market: 'SOL/USD', side: 'long', quantity: '9.9', leverage: 10 },
    'margin-' + crypto.randomUUID())
  assert.equal(margin.reason, 'insufficient_margin')
  md.set('SOL/USD', 100)
  quoteMove(98)
  const stop = await engine.submitOrder(user.id, { market: 'SOL/USD', side: 'long', margin: '10', leverage: 2, sl: '99' },
    'stop-' + crypto.randomUUID())
  assert.equal(stop.reason, 'sl_above_mark')
  const { rows: [saved] } = await pool.query(
    'SELECT balance, used_margin FROM demo_accounts WHERE id=$1', [account.id])
  assert.deepEqual([Number(saved.balance), Number(saved.used_margin)], [100, 0])
  const { rows: [positions] } = await pool.query('SELECT count(*)::int AS n FROM trading_positions WHERE account_id=$1', [account.id])
  assert.equal(positions.n, 0)
})

async function trial(engine) {
  const { rows: [user] } = await pool.query('INSERT INTO openfund_users (wallet_address) VALUES ($1) RETURNING id',
    ['0x' + crypto.randomBytes(20).toString('hex')])
  const account = await engine.ensureDemoAccount(user.id)
  await pool.query('UPDATE demo_accounts SET balance=1000 WHERE id=$1', [account.id])
  return { user: user.id, account: account.id }
}

test('trial protection precedes zero equity and competing full or partial close requests', async () => {
  for (const [riskBatch, manualFirst, side, level] of [
    [1, false, 'long', 'sl'], [100, false, 'short', 'sl'],
    [100, true, 'long', 'sl'], [1, true, 'short', 'tp'],
  ]) {
    const md = new Market()
    const engine = new Engine(pool, md, { loopPool, riskBatch })
    const { user, account } = await trial(engine)
    const market = 'SOL/USD'
    md.set(market, 100)
    const up = (level === 'tp') === (side === 'long')
    const target = up ? 105 : 95
    const opened = await engine.submitOrder(user, { market, side, margin: '500', leverage: 10, [level]: String(target) }, crypto.randomUUID())
    assert.ok(opened.ok, opened.reason)
    const id = opened.position.id
    const request = { fraction: riskBatch === 100 ? 0.5 : 1, idempotencyKey: crypto.randomUUID() }
    md.set(market, up ? 125 : 75)
    if (manualFirst) await engine.closePosition(user, id, request)
    engine.running = true
    try { await engine.pass() } finally { engine.running = false }
    assert.ok((await engine.closePosition(user, id, request)).duplicate)
    const { rows } = await pool.query('SELECT exit_reason,exit_price FROM trading_positions WHERE account_id=$1', [account])
    assert.equal(rows.length, 1)
    assert.equal(rows[0].exit_reason, level)
    assert.equal(Number(rows[0].exit_price), target)
    const saved = (await pool.query('SELECT status,used_margin FROM demo_accounts WHERE id=$1', [account])).rows[0]
    assert.equal(saved.status, 'active')
    assert.equal(Number(saved.used_margin), 0)
    assert.equal((await pool.query("SELECT id FROM trading_ledger WHERE position_id=$1 AND event='close'", [id])).rowCount, 1)
  }
})

test('stale portfolio valuation defers a pending order and rechecks the trigger on recovery', async () => {
  const md = new Market()
  const engine = new Engine(pool, md, { loopPool })
  const { user } = await trial(engine)
  // The integration server shares this database. Only the fixture may price these markets.
  const heldMarket = 'XBATCHHELD/USD', pendingMarket = 'XBATCHLIMIT/USD'
  md.set(heldMarket, 100)
  md.set(pendingMarket, 100)
  assert.ok((await engine.submitOrder(user, { market: heldMarket, side: 'long', margin: '100', leverage: 2 }, crypto.randomUUID())).ok)
  const pending = await engine.submitOrder(user, { market: pendingMarket, side: 'long', margin: '50', leverage: 2,
    order_type: 'limit', target_price: '95' }, crypto.randomUUID())
  assert.equal(pending.pending, true)
  const status = async () => (await pool.query('SELECT status FROM trading_orders WHERE id=$1', [pending.order.id])).rows[0].status
  engine.running = true
  try {
    md.prices.delete(heldMarket)
    md.set(pendingMarket, 90)
    await engine.pass()
    assert.equal(await status(), 'pending')
    md.set(heldMarket, 100)
    md.set(pendingMarket, 100)
    await engine.pass()
    assert.equal(await status(), 'pending')
    md.set(pendingMarket, 94)
    await engine.pass()
    assert.equal(await status(), 'filled')
  } finally { engine.running = false }
})

test('a challenge fill uses the balance and collateral released by a concurrent protection trigger', async () => {
  const md = new Market()
  const engine = new Engine(pool, md, { loopPool, conduct })
  const accounts = await group(engine, md, 'Reentry')
  for (const [a, price] of [[accounts[0], 9800], [accounts[1], 10200]]) {
    await pool.query("UPDATE trading_positions SET sl_price=9900, tp_price=10100 WHERE account_id=$1 AND status='open'", [a.account])
    md.set(a.market, price)
    const fill = await engine.submitOrder(a.user, { market: a.market, side: 'long', order_type: 'market', margin: '5000', leverage: 1 }, crypto.randomUUID(), a.account)
    assert.ok(fill.ok, JSON.stringify(fill))
    const { rows: [row] } = await pool.query(
      `SELECT used_margin = (SELECT margin FROM trading_positions WHERE account_id=$1 AND status='open') AS margin_matches,
       balance = 10000 + (SELECT sum(amount) FROM trading_ledger
       WHERE account_id=$1 AND event IN ('close','open_fee')) AS balanced FROM demo_accounts WHERE id=$1`, [a.account])
    assert.equal(row.margin_matches, true)
    assert.equal(row.balanced, true)
  }
})

test('crossed protection wins a removal or replacement under the account lock', async () => {
  for (const side of ['long', 'short']) for (const level of ['sl', 'tp']) {
    const md = new Market()
    const engine = new Engine(pool, md, { loopPool })
    const { user, account } = await trial(engine)
    const market = 'SOL/USD'
    md.set(market, 100)
    const up = (side === 'long') === (level === 'tp')
    const target = up ? 105 : 95
    const { position } = await engine.submitOrder(user, { market, side, margin: '500', leverage: 2 }, crypto.randomUUID())
    await engine.updateProtection(user, position.id, { [level]: target }, account)
    md.set(market, up ? 110 : 90)
    const result = await engine.updateProtection(user, position.id, side === 'long' ? {} : { sl: 120 }, account)
    assert.equal(result.protectionTriggered, level)
    assert.equal(Number(result.position.exit_price), target)
    assert.equal((await engine.closePosition(user, position.id)).duplicate, true)
    assert.equal((await pool.query("SELECT id FROM trading_ledger WHERE position_id=$1 AND event='close'", [position.id])).rowCount, 1)
    assert.equal(Number((await pool.query('SELECT used_margin FROM demo_accounts WHERE id=$1', [account])).rows[0].used_margin), 0)
  }
})

test('one user cannot replay or mutate a demo trade in a challenge context', async () => {
  const md = new Market()
  const engine = new Engine(pool, md, { loopPool, conduct })
  const [challenge] = await group(engine, md, 'Scope')
  const { user, account: other } = challenge
  const demo = await engine.ensureDemoAccount(user)
  md.set('SOL/USD', 100)
  const req = { market: 'SOL/USD', side: 'long', margin: '100', leverage: 2 }
  const key = crypto.randomUUID()
  const { position } = await engine.submitOrder(user, req, key)
  assert.ok((await engine.submitOrder(user, req, key)).duplicate)
  await assert.rejects(engine.submitOrder(user, req, key, other), /idempotency_conflict/)
  await assert.rejects(engine.closePosition(user, position.id, { expectedAccount: other }), /not_found/)
  await assert.rejects(engine.updateProtection(user, position.id, { sl: 91 }, other), /not_found/)
  const pending = await engine.submitOrder(user, { ...req, order_type: 'limit', target_price: '95' }, crypto.randomUUID())
  await assert.rejects(engine.cancelOrder(user, pending.order.id, other), /not_found/)
  const state = await engine.state(user)
  assert.equal(state.positions[0].id, position.id)
  assert.equal(state.positions[0].sl_price, null)
  assert.equal(state.orders[0].id, pending.order.id)
  assert.ok((await engine.cancelOrder(user, pending.order.id, demo.id)).ok)
})

test('a trade committed between trial valuation and sampling forces fresh equity', async () => {
  for (const fraction of [0, 0.5, 1]) {
    const md = new Market(), market = 'XBATCHSAMPLE/USD'
    md.set(market, 100)
    let intercepted = false
    const barrier = Object.create(loopPool)
    barrier.connect = loopPool.connect.bind(loopPool)
    barrier.query = async (sql, args) => {
      const result = await loopPool.query(sql, args)
      if (!intercepted && sql.includes('AS acc_balance') && args[0].includes(account)) {
        intercepted = true
        md.set(market, 90)
        if (fraction) await writer.closePosition(user, position.id, { fraction, idempotencyKey: crypto.randomUUID() })
        else await writer.submitOrder(user, order, crypto.randomUUID())
      }
      return result
    }
    const writer = new Engine(pool, md)
    const engine = new Engine(pool, md, { loopPool: barrier, riskBatch: 100 })
    const { user, account } = await trial(writer)
    const order = { market, side: 'long', margin: '100', leverage: 2 }
    const { position } = await writer.submitOrder(user, order, crypto.randomUUID())
    md.set(market, 110)
    engine.running = true
    try { await engine.pass() } finally { engine.running = false }
    assert.ok(intercepted)
    const { rows: [sample] } = await pool.query('SELECT s.balance,s.equity,r.last_equity FROM account_equity_samples s JOIN account_equity_risk r USING(account_id) WHERE s.account_id=$1 ORDER BY sampled_at DESC LIMIT 1', [account])
    const current = (await writer.state(user)).account
    assert.equal(Number(sample.balance), Number(current.balance))
    assert.equal(Number(sample.equity), Number(current.equity))
    assert.equal(Number(sample.last_equity), Number(current.equity))
  }
})
