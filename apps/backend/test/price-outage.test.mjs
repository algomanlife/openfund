/* OPS N2: a price-provider outage halts trading and nothing settles on a stale
 * mark; when prices return, exits fill at their levels and pending orders fill
 * only on a fresh price. Drives the real Engine on an isolated test database
 * with a controllable market (the Open Oracle composite's freshness is the
 * `at` of the mark; the composite itself is covered by open-oracle.test.mjs). */
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import pg from 'pg'
import { Engine } from '../engine.js'
import { isUsable, USABLE_MODES } from '../../../packages/open-oracle/src/service.mjs'

if (!/audit|test|_ci/.test(process.env.DATABASE_URL || '')) throw new Error('Use an isolated test DATABASE_URL')
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL })
after(() => pool.end())

/* all providers healthy: `at` = now; outage: the composite stops updating */
const market = () => ({
  price: '50000', at: Date.now(), open: true,
  markets: new Map([['BTC/USD', { base: 'BTC', group: 'crypto', maxLeverage: 100 }]]),
  marketMeta(m) { return this.markets.get(m) },
  mark(m) { return this.marketMeta(m) ? { mark: this.price, at: this.at } : null },
  tradeable(m) { return !this.marketMeta(m) ? { ok: false, reason: 'unknown_market' } : Date.now() - this.at > 5000 ? { ok: false, reason: 'stale_price' } : { ok: true, mark: this.price, meta: this.marketMeta(m) } },
  outage() { this.at = Date.now() - 60_000 },
  recover(price) { this.price = String(price); this.at = Date.now() },
})
async function setup() {
  const id = randomUUID(), md = market(), engine = new Engine(pool, md)
  await pool.query('INSERT INTO openfund_users(id,wallet_address) VALUES ($1,$2)', [id, '0x' + randomUUID().replaceAll('-', '') + '00000000'])
  await engine.ensureDemoAccount(id)
  return { id, md, engine }
}
const pass = async engine => { engine.running = true; await engine.loop(); engine.stop() }
const ledger = async id => (await pool.query('SELECT event, amount::text FROM trading_ledger WHERE user_id=$1 ORDER BY id', [id])).rows
const order = { market: 'BTC/USD', side: 'long', order_type: 'market', margin: 1000, leverage: 10 }

test('N2 during an outage: no order opens, no exit or pending fill executes, nothing is booked', async () => {
  const a = await setup()
  const pos = (await a.engine.submitOrder(a.id, { ...order, sl: 49000, tp: 52000 }, 'n2-open')).position
  const pending = (await a.engine.submitOrder(a.id, { ...order, order_type: 'limit', target_price: 48000 }, 'n2-limit')).order
  const before = await ledger(a.id)
  a.md.outage()
  a.md.price = '40000' /* the last known price crosses SL and the limit, but it is stale */
  await pass(a.engine)
  const during = await a.engine.submitOrder(a.id, order, 'n2-during')
  assert.equal(during.ok, false); assert.equal(during.position ?? null, null)
  assert.equal(during.order.status, 'rejected'); assert.equal(during.order.reject_reason, 'stale_price')
  await assert.rejects(() => a.engine.closePosition(a.id, pos.id), /stale_price/)
  const s = await a.engine.state(a.id)
  assert.equal(s.positions.length, 1, 'SL did not fire on a stale mark')
  assert.equal(s.account.equity, null, 'no equity from a stale mark')
  assert.equal(s.account.valuation_status, 'stale')
  assert.equal((await pool.query('SELECT status FROM trading_orders WHERE id=$1', [pending.id])).rows[0].status, 'pending', 'limit did not fill')
  assert.deepEqual(await ledger(a.id), before, 'nothing booked during the outage')
})

test('N2 on recovery: the stop fills at its level once, and the pending order fills on the fresh price', async () => {
  const a = await setup()
  const pos = (await a.engine.submitOrder(a.id, { ...order, sl: 49000 }, 'n2r-open')).position
  const pending = (await a.engine.submitOrder(a.id, { ...order, order_type: 'limit', target_price: 48000 }, 'n2r-limit')).order
  a.md.outage(); await pass(a.engine)
  a.md.recover(47500) /* the market gapped through the stop and the limit while prices were unavailable */
  await pass(a.engine); await pass(a.engine)
  const closed = (await pool.query('SELECT status, exit_price::text, exit_reason FROM trading_positions WHERE id=$1', [pos.id])).rows[0]
  assert.equal(closed.status, 'closed')
  assert.equal(closed.exit_reason, 'sl')
  assert.equal(Number(closed.exit_price), 49000, 'stop-loss fills at its level (ADR 0069), not at the gapped mark')
  const closes = (await ledger(a.id)).filter(r => r.event === 'realized_pnl' || r.event === 'close')
  assert.ok(closes.length <= 1, 'booked once')
  const o = (await pool.query('SELECT status FROM trading_orders WHERE id=$1', [pending.id])).rows[0]
  assert.equal(o.status, 'filled', 'the pending order fills only after the fresh price')
})

test('N2 Open Oracle: one or two providers down keep a usable composite; all down or diverged halts', () => {
  const now = Date.now()
  const rec = (mode, extra = {}) => ({ price: '50000', mode, stale: false, updatedAt: now - 1000, at: now - 1000, ...extra })
  for (const mode of ['TRIPLE_SOURCE', 'DUAL_SOURCE', 'SINGLE_SOURCE']) assert.ok(USABLE_MODES.has(mode), mode)
  assert.equal(isUsable(rec('DUAL_SOURCE'), now), isUsable(rec('TRIPLE_SOURCE'), now), 'losing one provider does not halt by itself')
  assert.equal(isUsable(rec('TRIPLE_SOURCE', { stale: true }), now), false, 'a stale composite halts')
  assert.equal(isUsable({ ...rec('TRIPLE_SOURCE'), price: null }, now), false, 'no composite halts')
  assert.equal(isUsable(rec('DIVERGENT'), now), false, 'diverged sources halt')
})
