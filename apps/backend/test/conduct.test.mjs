/**
 * Engine-level conduct enforcement (rules snapshot v3, owner decisions
 * D1–D8) on real PostgreSQL: sales gate (feed health, ADR 0079), single-source calendar, Instant
 * weekend / news / open-risk / trade-idea / profitable-day breaches,
 * inactivity on idle evaluation accounts, strikes, pre-trade refusals, the
 * funded daily auto-close, D6 leverage and immutability of older snapshots.
 * The engine runs with a stubbed market (fixed marks) and a fixed clock for
 * the conduct rules.
 */
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import pg from 'pg'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts'
import { Engine } from '../engine.js'
import { ChallengeService, normalizeRules } from '../evaluation.js'
import * as conductModule from '../conduct.js'
import { RULE_SOURCE } from '../news-coverage.js'
const { ConductService } = conductModule
import { propMaxLeverage, planLeverageCap } from '../prop-leverage.js'
import { PLAN_SEEDS } from '../plan-catalog.js'

if (!/test|audit|_ci/.test(process.env.DATABASE_URL || '')) throw new Error('Use an isolated test DATABASE_URL')
/* This suite backdates idle v3 challenges and evaluates them on a pinned
   clock. CI and the release gates also boot server.js on the same database,
   and its engine loop re-checks every idle v3 challenge each minute on the
   REAL clock, so it could fail an account (inactivity, profitable days)
   before the pinned evaluation ran: an intermittent C6 failure. The suite
   therefore runs in its own disposable database, migrated from scratch and
   dropped afterwards; no other engine can see its accounts. */
const baseUrl = new URL(process.env.DATABASE_URL)
const isolatedDb = `${baseUrl.pathname.slice(1)}_conduct_${process.pid}_${Date.now()}`.replace(/[^a-z0-9_]/gi, '_').toLowerCase()
const admin = new pg.Client({ connectionString: process.env.DATABASE_URL })
await admin.connect()
await admin.query(`CREATE DATABASE "${isolatedDb}"`)
await admin.end()
const isolatedUrl = new URL(baseUrl); isolatedUrl.pathname = `/${isolatedDb}`
execFileSync(process.execPath, [fileURLToPath(new URL('../migrate.js', import.meta.url))], {
  env: { ...process.env, DATABASE_URL: isolatedUrl.href, FOOTPRINT_DATABASE_URL: isolatedUrl.href }, stdio: ['ignore', 'ignore', 'inherit'],
})
const pool = new pg.Pool({ connectionString: isolatedUrl.href })
const T = s => Date.parse(s)
const DAY = 86_400_000
const plans = {}
/* the one rule-calendar source (ADR 0079); this suite has its own database */
const SOURCE = RULE_SOURCE

class FakeMarket {
  constructor() { this.prices = new Map([['EUR/USD', '1.1'], ['BTC/USD', '60000'], ['GBP/JPY', '190']]) }
  marketMeta(symbol) { return { symbol, group: symbol === 'BTC/USD' ? 'crypto' : 'forex', base: symbol.split('/')[0], quote: symbol.split('/')[1], maxLeverage: 100, isOpen: true } }
  mark(symbol) { const p = this.prices.get(symbol); return p == null ? null : { mark: p, at: Date.now(), injected: true } }
  tradeable(symbol) { const m = this.mark(symbol); return m ? { ok: true, meta: this.marketMeta(symbol), mark: m.mark } : { ok: false, reason: 'stale_price' } }
}
const clock = { now: Date.now() }
const conduct = new ConductService(pool, { now: () => clock.now })
const md = new FakeMarket()
const engine = new Engine(pool, md, { conduct })

const newUser = async () => (await pool.query('INSERT INTO openfund_users (wallet_address) VALUES ($1) RETURNING id', [privateKeyToAccount(generatePrivateKey()).address.toLowerCase()])).rows[0].id

/** A started challenge with its account (v3 snapshot from the catalog unless `snapshot` given). */
async function challenge(slug, { size = 100000, snapshot = null, funded = false, cycle = null, startedAt = null } = {}) {
  const user = await newUser()
  const plan = plans[slug]
  const order = (await pool.query(`INSERT INTO purchase_orders (user_id, challenge_plan_id, account_size_usd, price_usd, status, paid_at) VALUES ($1,$2,$3,100,'paid',now()) RETURNING id`, [user, plan.id, size])).rows[0]
  const rules = snapshot ?? { ...normalizeRules(plan.configuration), ...(funded ? { funded: true } : {}) }
  const stage = Number(rules.phases) === 0 || funded ? 0 : 1
  const c = (await pool.query(`INSERT INTO openfund_challenges (user_id, challenge_plan_id, status, account_size_usd, purchase_order_id, rules_snapshot, stage, reward_cycle, funded_from_challenge_id)
    VALUES ($1,$2,'created',$3,$4,$5,$6,$7,NULL) RETURNING *`, [user, plan.id, size, funded ? null : order.id, JSON.stringify(rules), stage, cycle])).rows[0]
  if (funded) await pool.query('UPDATE openfund_challenges SET funded_from_challenge_id=$1 WHERE id=$1', [c.id]).catch(() => {})
  const started = await new ChallengeService(pool).start(user, c.id)
  if (startedAt) await pool.query('UPDATE openfund_challenges SET started_at=$2 WHERE id=$1', [c.id, startedAt])
  return { user, id: c.id, accountId: started.demo_account_id, size }
}
/** Insert a root position; `net` sets realized PnL (closed) — open positions are valued from the fake mark. */
async function position(ch, { market = 'EUR/USD', side = 'long', openedAt, closedAt = null, net = '0', entry = null, qty = '10000', leverage = 10 }) {
  const o = (await pool.query(`INSERT INTO trading_orders (account_id, user_id, market, side, order_type, margin, leverage, status) VALUES ($1,$2,$3,$4,'market',1000,$5,'filled') RETURNING id`, [ch.accountId, ch.user, market, side, leverage])).rows[0]
  const p = (await pool.query(`INSERT INTO trading_positions (order_id, account_id, user_id, market, side, quantity, entry_price, margin, leverage, status, opened_at, closed_at, realized_pnl, open_fee)
    VALUES ($1,$2,$3,$4,$5,$6,$7,1000,$8,$9,$10,$11,$12,0) RETURNING *`,
    [o.id, ch.accountId, ch.user, market, side, qty, entry ?? md.prices.get(market), leverage, closedAt ? 'closed' : 'open', openedAt, closedAt, closedAt ? net : '0'])).rows[0]
  if (closedAt) {
    const bal = (await pool.query('UPDATE demo_accounts SET balance = balance + $2 WHERE id=$1 RETURNING balance', [ch.accountId, net])).rows[0].balance
    await pool.query(`INSERT INTO trading_ledger (account_id, user_id, event, position_id, amount, balance_after, ts) VALUES ($1,$2,'close',$3,$4,$5,$6)`, [ch.accountId, ch.user, p.id, net, bal, closedAt])
  } else {
    await pool.query('UPDATE demo_accounts SET used_margin = used_margin + 1000 WHERE id=$1', [ch.accountId])
  }
  return p
}
const status = async ch => (await pool.query('SELECT status FROM openfund_challenges WHERE id=$1', [ch.id])).rows[0].status
const violation = async ch => (await pool.query(`SELECT detail FROM challenge_events WHERE challenge_id=$1 AND kind='violation' ORDER BY id DESC LIMIT 1`, [ch.id])).rows[0]?.detail?.violations?.map(v => v.rule) ?? []
async function coverage(from, to, events = []) {
  await pool.query(`INSERT INTO economic_calendar_coverage (source, covers_from, covers_to, event_count, actor, imported_at) VALUES ($1,$2,$3,$4,'test',$5)`, [SOURCE, new Date(from).toISOString(), new Date(to).toISOString(), events.length, new Date(clock.now).toISOString()])
  for (const e of events) await pool.query(`INSERT INTO economic_events (source, external_id, title, currency, kind, impact, restricted, starts_at, ends_at) VALUES ($1,$2,$3,$4,$5,'high',true,$6,$7)`,
    [SOURCE, `${e.id}-${Math.random()}`, e.title || 'test event', e.currency, e.kind || 'release', e.startsAt, e.endsAt ?? null])
}

before(async () => {
  for (const seed of PLAN_SEEDS) {
    plans[seed.slug] = (await pool.query(`INSERT INTO challenge_plans (slug, name, configuration) VALUES ($1,$2,$3) RETURNING *`, [`${seed.slug}-ct-${Date.now()}`, seed.name, JSON.stringify(seed.configuration)])).rows[0]
  }
})
/* no FORCE: pool.end() resolves before its sessions are gone, and killing one fails the
   file. A plain DROP DATABASE waits for them (up to 5 s). */
after(async () => {
  await pool.end()
  const drop = new pg.Client({ connectionString: process.env.DATABASE_URL })
  await drop.connect()
  try { await drop.query(`DROP DATABASE IF EXISTS "${isolatedDb}"`) } finally { await drop.end() }
})

test('C1 news-dependent plans sell while the automatic retrieval is fresh (ADR 0079), never from an operator row', async () => {
  clock.now = T('2031-03-03T12:00:00Z') /* no automatic retrieval recorded yet */
  for (const slug of ['standard', 'one-phase', 'instant']) assert.deepEqual(await conduct.salesBlockers(plans[slug].configuration), ['news_calendar_unavailable'], slug)
  assert.deepEqual(await conduct.salesBlockers(plans['free-trial'].configuration), [])
  /* a historical operator row is inert: it neither sells nor covers */
  await pool.query(`INSERT INTO economic_calendar_coverage (source, covers_from, covers_to, event_count, actor, imported_at) VALUES ('licensed-feed',$1,$2,0,'operator:qa',$3)`,
    [new Date(clock.now - DAY).toISOString(), new Date(clock.now + 30 * DAY).toISOString(), new Date(clock.now).toISOString()])
  assert.deepEqual(await conduct.salesBlockers(plans.standard.configuration), ['news_calendar_unavailable'], 'operator rows are inert')
  const inst = normalizeRules(plans.instant.configuration)
  assert.equal(await conduct.preTradeBlock(pool, { rules: inst, market: 'EUR/USD', now: clock.now }), 'news_calendar_unavailable', 'operator coverage never enforces')
  /* today's export window only (no 7-day horizon): sellable */
  await coverage(clock.now - 2 * 3_600_000, clock.now + 3 * 3_600_000)
  for (const slug of ['standard', 'one-phase', 'instant']) assert.deepEqual(await conduct.salesBlockers(plans[slug].configuration), [], slug)
  /* the last retrieval ages past the limit (default one day, ADR 0089): sales close */
  clock.now += 1441 * 60_000
  assert.deepEqual(await conduct.salesBlockers(plans.standard.configuration), ['news_calendar_unavailable'], 'stale feed')
  clock.now -= 2 * 60_000
  assert.deepEqual(await conduct.salesBlockers(plans.standard.configuration), [], 'within one day')
  const strict = new ConductService(pool, { now: () => clock.now, env: { NEWS_CALENDAR_MAX_AGE_MINUTES: '30' } })
  assert.deepEqual(await strict.salesBlockers(plans.standard.configuration), ['news_calendar_unavailable'], 'configurable limit')
})

test('C2 the operator calendar import is removed (ADR 0079)', () => {
  /* no import validator, router or limits, and no seven-day horizon remain exported */
  const left = Object.keys(conductModule).filter(name => /calendarimport|calendaradmin|max_import|max_coverage|coverage_ahead/i.test(name))
  assert.deepEqual(left, [])
})

test('C3 Instant: holding a position into the weekend is a hard breach', async () => {
  clock.now = T('2026-07-11T10:00:00Z') /* Saturday */
  const ch = await challenge('instant', { startedAt: '2026-07-06T09:00:00Z' })
  await position(ch, { openedAt: '2026-07-10T15:00:00Z' })
  assert.equal(await engine.enforceChallengeRisk(ch.accountId), 'failed')
  assert.ok((await violation(ch)).includes('weekend_holding_breach'))
})

test('C4 Instant: combined floating loss of 1% of the size is a hard breach (winners do not offset)', async () => {
  clock.now = T('2026-07-08T10:00:00Z')
  await coverage(clock.now - 10 * DAY, clock.now + DAY)
  const ch = await challenge('instant', { startedAt: '2026-07-06T09:00:00Z' })
  /* qty 10,000 EUR/USD long from 1.15 at mark 1.1 → −500; BTC short winner +1,000 */
  await position(ch, { openedAt: '2026-07-08T08:00:00Z', entry: '1.15' })
  await position(ch, { market: 'GBP/JPY', openedAt: '2026-07-08T08:05:00Z', entry: '190.05', qty: '10000', side: 'long' })
  await position(ch, { market: 'BTC/USD', side: 'short', openedAt: '2026-07-08T08:06:00Z', entry: '60100', qty: '10' })
  const r = await engine.enforceChallengeRisk(ch.accountId)
  assert.equal(r, 'failed'); assert.ok((await violation(ch)).includes('open_risk_breach'))
})

test('C5 Instant: a trade idea losing 2% of a $100K account (re-entry within 10 minutes) is a hard breach', async () => {
  clock.now = T('2026-07-08T12:00:00Z')
  const ch = await challenge('instant', { startedAt: '2026-07-06T09:00:00Z' })
  await position(ch, { openedAt: '2026-07-08T09:00:00Z', closedAt: '2026-07-08T09:30:00Z', net: '-1200' })
  await position(ch, { openedAt: '2026-07-08T09:35:00Z', closedAt: '2026-07-08T09:50:00Z', net: '-800' })
  assert.equal(await engine.enforceChallengeRisk(ch.accountId), 'failed')
  assert.ok((await violation(ch)).includes('trade_idea_breach'))
  const ok = await challenge('instant', { startedAt: '2026-07-06T09:00:00Z' })
  await position(ok, { openedAt: '2026-07-08T09:00:00Z', closedAt: '2026-07-08T09:30:00Z', net: '-1200' })
  await position(ok, { openedAt: '2026-07-08T09:45:00Z', closedAt: '2026-07-08T09:50:00Z', net: '-800' }) /* 15 min later: new idea */
  assert.equal(await engine.enforceChallengeRisk(ok.accountId), null)
})

test('C6 Instant: fewer than 7 profitable days (≥ 0.25%) in a completed 30-day period is a hard breach', async () => {
  clock.now = T('2026-08-08T12:00:00Z')
  const ch = await challenge('instant', { size: 10000, startedAt: '2026-07-01T09:00:00Z' })
  for (let d = 2; d <= 7; d++) await position(ch, { openedAt: `2026-07-0${d}T09:00:00Z`, closedAt: `2026-07-0${d}T10:00:00Z`, net: '30', qty: '1' })
  await position(ch, { openedAt: '2026-07-20T09:00:00Z', closedAt: '2026-07-20T10:00:00Z', net: '20', qty: '1' }) /* below $25 */
  await position(ch, { openedAt: '2026-08-07T09:00:00Z', closedAt: '2026-08-07T10:00:00Z', net: '1', qty: '1' })   /* keeps it active */
  assert.equal(await engine.enforceChallengeRisk(ch.accountId), 'failed')
  assert.ok((await violation(ch)).includes('profitable_days_breach'))
})

test('C7 inactivity: an idle evaluation account breaches after 30 days without a completed trade', async () => {
  const ch = await challenge('standard', { startedAt: '2026-06-01T09:00:00Z' })
  clock.now = T('2026-07-01T08:59:00Z')
  assert.equal(await engine.enforceChallengeRisk(ch.accountId), null)
  clock.now = T('2026-07-01T09:00:00Z')
  assert.equal(await engine.enforceChallengeRisk(ch.accountId), 'failed')
  assert.ok((await violation(ch)).includes('inactivity_breach'))
  const open = await challenge('standard', { startedAt: '2026-06-01T09:00:00Z' })
  await position(open, { openedAt: '2026-06-02T09:00:00Z' }) /* an open position does not reset the clock */
  assert.equal(await engine.enforceChallengeRisk(open.accountId), 'failed')
})

test('C8 Instant news: holding through a restricted window on the affected currency is a hard breach', async () => {
  clock.now = T('2026-07-08T12:35:00Z')
  await coverage(T('2026-07-01T00:00:00Z'), T('2026-07-15T00:00:00Z'), [{ id: 'cpi', currency: 'USD', startsAt: '2026-07-08T12:30:00Z' }])
  const ch = await challenge('instant', { startedAt: '2026-07-06T09:00:00Z' })
  await position(ch, { openedAt: '2026-07-08T11:00:00Z' })
  assert.equal(await engine.enforceChallengeRisk(ch.accountId), 'failed')
  assert.ok((await violation(ch)).includes('news_breach'))
  const jpy = await challenge('instant', { startedAt: '2026-07-06T09:00:00Z' })
  await position(jpy, { market: 'GBP/JPY', openedAt: '2026-07-08T11:00:00Z' })
  assert.equal(await engine.enforceChallengeRisk(jpy.accountId), null, 'unaffected currencies are not restricted')
})

/** place a resting EUR/USD order, run `between`, then one engine pass */
async function pendingThenLoop(ch, between) {
  const placed = await engine.submitOrder(ch.user, { market: 'EUR/USD', side: 'long', order_type: 'limit', margin: '500', leverage: 10, target_price: '1.05' }, crypto.randomUUID(), ch.accountId)
  assert.equal(placed.ok, true, placed.reason)
  await between()
  engine.running = true
  try { await engine.loop() } finally { engine.running = false }
  return (await pool.query('SELECT status, reject_reason FROM trading_orders WHERE id=$1', [placed.order.id])).rows[0]
}

test('C9 a resting order that would fill in a blocked window is rejected, not filled into a breach', async () => {
  clock.now = T('2026-07-08T15:00:00Z') /* Wednesday, no event near */
  const ch = await challenge('instant', { startedAt: '2026-07-06T09:00:00Z' })
  try {
    const order = await pendingThenLoop(ch, () => { clock.now = T('2026-07-11T10:00:00Z'); md.prices.set('EUR/USD', '1.04') })
    assert.deepEqual(order, { status: 'rejected', reject_reason: 'weekend_trading_prohibited' })
    assert.equal((await pool.query('SELECT status FROM openfund_challenges WHERE id=$1', [ch.id])).rows[0].status, 'started')
  } finally { md.prices.set('EUR/USD', '1.1') }
})

test('C9 a resting order whose contract terms no longer apply is rejected and does not fail the engine pass', async () => {
  clock.now = T('2026-07-08T15:00:00Z')
  const ch = await challenge('instant', { startedAt: '2026-07-06T09:00:00Z' })
  const meta = md.marketMeta
  try {
    const order = await pendingThenLoop(ch, () => {
      md.prices.set('EUR/USD', '1.04')
      md.marketMeta = symbol => ({ ...meta.call(md, symbol), ...(symbol === 'EUR/USD' ? { quote: 'XXX' } : {}) })
    })
    assert.deepEqual(order, { status: 'rejected', reject_reason: 'fp_instrument_unavailable' })
    assert.equal(engine.consecutivePassFailures, 0)
  } finally { md.marketMeta = meta; md.prices.set('EUR/USD', '1.1') }
})

test('C9 pre-trade refusals protect the trader from an immediate breach', async () => {
  const inst = normalizeRules(plans.instant.configuration)
  assert.equal(await conduct.preTradeBlock(pool, { rules: inst, market: 'EUR/USD', now: T('2026-07-11T10:00:00Z') }), 'weekend_trading_prohibited')
  assert.equal(await conduct.preTradeBlock(pool, { rules: inst, market: 'EUR/USD', now: T('2026-07-08T12:25:00Z') }), 'news_window_prohibited')
  assert.equal(await conduct.preTradeBlock(pool, { rules: inst, market: 'EUR/USD', now: T('2026-07-08T12:45:00Z') }), null)
  assert.equal(await conduct.preTradeBlock(pool, { rules: inst, market: 'EUR/USD', now: T('2033-03-03T12:00:00Z') }), 'news_calendar_unavailable')
  const fundedStd = { ...normalizeRules(plans.standard.configuration), funded: true }
  assert.equal(await conduct.preTradeBlock(pool, { rules: fundedStd, market: 'EUR/USD', now: T('2026-07-08T20:50:00Z') }), 'holding_window_closing')
  const evalStd = normalizeRules(plans.standard.configuration)
  assert.equal(await conduct.preTradeBlock(pool, { rules: evalStd, market: 'EUR/USD', now: T('2026-07-08T20:50:00Z') }), null, 'evaluations may hold overnight')
  assert.equal(await conduct.preTradeBlock(pool, { rules: { ...evalStd, rulesVersion: 2 }, market: 'EUR/USD', now: T('2026-07-11T10:00:00Z') }), null)
})

test('C10 on-demand strike system: one strike per 1% trade idea; the fourth is a breach', async () => {
  // Keep these fixtures recent when the integration server shares the test DB.
  // Either risk engine may record the fourth strike first.
  const day = Math.floor(Date.now() / DAY) * DAY - DAY
  const at = (hours, minutes = 0) => new Date(day + (hours * 60 + minutes) * 60_000).toISOString()
  clock.now = T(at(18))
  const ch = await challenge('standard', { funded: true, cycle: 'on_demand', startedAt: at(8) })
  for (const hour of [9, 11, 13]) await position(ch, { openedAt: at(hour), closedAt: at(hour, 30), net: '-1000' })
  assert.equal(await engine.enforceChallengeRisk(ch.accountId), null)
  const strikes = async () => (await pool.query('SELECT count(*)::int n FROM challenge_strikes WHERE challenge_id=$1', [ch.id])).rows[0].n
  assert.equal(await strikes(), 3)
  assert.equal(await engine.enforceChallengeRisk(ch.accountId), null, 'strikes are recorded once per idea')
  assert.equal(await status(ch), 'started', 'three strikes do not breach the account')
  await position(ch, { openedAt: at(15), closedAt: at(15, 30), net: '-1000' })
  await engine.enforceChallengeRisk(ch.accountId)
  assert.equal(await status(ch), 'failed')
  assert.equal(await strikes(), 4)
  assert.deepEqual(await violation(ch), ['strike_breach'])
  const biweekly = await challenge('standard', { funded: true, cycle: 'biweekly', startedAt: at(8) })
  await position(biweekly, { openedAt: at(9), closedAt: at(9, 30), net: '-1500' })
  await engine.enforceChallengeRisk(biweekly.accountId)
  assert.equal((await pool.query('SELECT count(*)::int n FROM challenge_strikes WHERE challenge_id=$1', [biweekly.id])).rows[0].n, 0, 'no strikes outside the on-demand cycle')
})

test('C11 funded Standard: open positions are closed in the daily holding window (not a breach)', async () => {
  const ch = await challenge('standard', { funded: true, cycle: 'biweekly', startedAt: '2026-07-06T09:00:00Z' })
  await position(ch, { openedAt: new Date(Date.now() - 3_600_000).toISOString() })
  clock.now = T('2026-07-08T20:50:00Z')
  await engine.holdingSweep()
  const open = (await pool.query(`SELECT count(*)::int n FROM trading_positions WHERE account_id=$1 AND status='open'`, [ch.accountId])).rows[0].n
  assert.equal(open, 0)
  assert.equal((await pool.query(`SELECT exit_reason FROM trading_positions WHERE account_id=$1`, [ch.accountId])).rows[0].exit_reason, 'holding_auto_close')
  assert.equal(await status(ch), 'started')
})

test('C12 D6/ADR 0061 leverage: every challenge uses the Openfund ceilings; the retired 5× snapshot cap is released', () => {
  const meta = s => md.marketMeta(s)
  const v3 = normalizeRules(plans.standard.configuration)
  assert.deepEqual(v3.referenceLeverageX, {forex:100,metals:30,energies:10,indices:20,crypto:2})
  assert.equal(propMaxLeverage(meta('BTC/USD'), 'BTC/USD', v3.referenceLeverageX ?? 100), 20)
  assert.equal(propMaxLeverage(meta('EUR/USD'), 'EUR/USD', v3.referenceLeverageX ?? 100), 50)
  assert.equal(propMaxLeverage({ ...meta('BTC/USD'), symbol: 'SOL/USD', base: 'SOL' }, 'SOL/USD', 100), 15)
  assert.equal(propMaxLeverage(meta('BTC/USD'), 'BTC/USD', null, v3), 2)
  assert.equal(propMaxLeverage(meta('EUR/USD'), 'EUR/USD', null, v3), 100)
  const legacy = { ...v3, rulesVersion: 2, fpParityVersion: undefined, referenceLeverageX: 5 }
  assert.equal(planLeverageCap(legacy), null, 'a v1/v2 snapshot no longer carries its retired 5× cap')
  assert.equal(propMaxLeverage(meta('EUR/USD'), 'EUR/USD', planLeverageCap(legacy) ?? 100), 50)
})

test('C13 snapshots before v3 are never given new conduct obligations', async () => {
  clock.now = T('2026-07-11T10:00:00Z')
  const v2 = { ...normalizeRules(plans.instant.configuration), rulesVersion: 2, conduct: undefined, inactivityDays: undefined }
  const ch = await challenge('instant', { snapshot: v2, startedAt: '2026-05-01T09:00:00Z' })
  await position(ch, { openedAt: '2026-07-10T15:00:00Z' })
  assert.equal(await engine.enforceChallengeRisk(ch.accountId), null)
})

test('C14 regression: a challenge created without a snapshot is provisioned from its own plan, not defaults', async () => {
  const user = await newUser()
  const cfg = { accountSizesUsd: [5000], priceUsd: { 5000: 44 }, phases: 1, phase1TargetPct: 12, dailyLossPct: 4, maxTotalLossPct: 9, drawdownMode: 'static', minTradingDays: 0, referenceLeverageX: 5 }
  const plan = (await pool.query(`INSERT INTO challenge_plans (slug, name, status, configuration) VALUES ($1,'regression','inactive',$2) RETURNING id`, [`snap-reg-${Date.now()}`, JSON.stringify(cfg)])).rows[0]
  const c = (await pool.query(`INSERT INTO openfund_challenges (user_id, challenge_plan_id, status, account_size_usd) VALUES ($1,$2,'created',5000) RETURNING id`, [user, plan.id])).rows[0]
  await new ChallengeService(pool).start(user, c.id)
  const snap = (await pool.query('SELECT rules_snapshot FROM openfund_challenges WHERE id=$1', [c.id])).rows[0].rules_snapshot
  assert.deepEqual([snap.referenceLeverageX, snap.dailyLossPct, snap.maxTotalLossPct, snap.evaluationCapable], [5, 4, 9, true])
})
