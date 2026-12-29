/**
 * Forex Factory retrieval -> trading-rule calendar -> sales gate (ADR 0074,
 * ADR 0079: the retrieval is the only source; sales follow feed health) on
 * its own disposable PostgreSQL database. Events are synthetic; the real purchase
 * router runs with a complete payment configuration.
 */
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import pg from 'pg'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { randomBytes } from 'node:crypto'
import { applyNewsRetrieval, coverageWindow, retrievedWindows, NEWS_SOURCE, RULE_SOURCE } from '../news-coverage.js'
import { forexFactoryCalendar } from '../forexfactory.js'
import { ConductService } from '../conduct.js'
import { purchaseRoutes, paymentsReady } from '../purchases.js'
import { normalizeRules } from '../evaluation.js'
import { PLAN_SEEDS } from '../plan-catalog.js'
import { BUILT_IN_TERMS_VERSION } from '../terms.js'

const baseUrl = process.env.DATABASE_URL || ''
if (!/test|audit|_ci/.test(baseUrl)) throw new Error('Use an isolated test DATABASE_URL')
const USDC_ARBITRUM = '0xaf88d065e77c8cc2239327c5edb3a432268e5831' /* USDC on Arbitrum One (public contract) */
Object.assign(process.env, { PURCHASE_PAYMENT_RECEIVER: '0x' + 'c1'.repeat(20), PURCHASE_PAYMENT_CHAIN: '42161',
  PURCHASE_PAYMENT_TOKEN: USDC_ARBITRUM, PURCHASE_PAYMENT_DECIMALS: '6' })
const DAY = 86_400_000, HOUR = 3_600_000, PAID = ['standard', 'one-phase', 'instant']
const NOW = Math.floor(Date.now() / HOUR) * HOUR, at = ms => new Date(NOW + ms).toISOString()
let pool, db, server, base, user
before(async () => {
  const u = new URL(baseUrl); db = `${u.pathname.slice(1)}_news_${process.pid}_${Date.now()}`.replace(/[^a-z0-9_]/gi, '_').toLowerCase()
  const admin = new pg.Client({ connectionString: baseUrl }); await admin.connect(); await admin.query(`CREATE DATABASE "${db}"`); await admin.end()
  u.pathname = `/${db}`
  const env = { ...process.env, DATABASE_URL: u.href, FOOTPRINT_DATABASE_URL: u.href }
  for (const f of ['migrate.js', 'seed-plans.js']) execFileSync(process.execPath, [fileURLToPath(new URL(`../${f}`, import.meta.url))], { env, stdio: ['ignore', 'ignore', 'inherit'] })
  pool = new pg.Pool({ connectionString: u.href })
  user = (await pool.query('INSERT INTO openfund_users (wallet_address) VALUES ($1) RETURNING id, wallet_address', ['0x' + randomBytes(20).toString('hex')])).rows[0]
  const app = express(); app.use(express.json())
  app.use(purchaseRoutes({ pool, requireAuth: (req, res, next) => { req.user = { user_id: user.id, wallet_address: user.wallet_address }; next() }, audit: async () => {} }))
  app.use((e, req, res, next) => { res.status(e.status || 500).json({ error: e.message, reasons: e.reasons }) })
  server = app.listen(0, '127.0.0.1'); await new Promise(r => server.once('listening', r)); base = `http://127.0.0.1:${server.address().port}`
})
/* no FORCE: pool.end() resolves before its sessions are gone, and killing one fails the
   file. A plain DROP DATABASE waits for them (up to 5 s). */
after(async () => {
  server?.closeAllConnections(); await new Promise(r => server ? server.close(r) : r()); await pool?.end()
  const drop = new pg.Client({ connectionString: baseUrl }); await drop.connect()
  try { await drop.query(`DROP DATABASE IF EXISTS "${db}"`) } finally { await drop.end() }
})

const ev = (ms, impact, event, currency = 'USD', source = 'forexfactory-html') => ({ datetime_utc: at(ms), currency, event, impact, source })
const win = (from, to, source = 'forexfactory-html') => ({ source, from: at(from), to: at(to) })
const feed = (windows, events, generated = 0) => ({ version: 1, source: { name: NEWS_SOURCE, url: 'https://www.forexfactory.com/calendar' }, generatedAt: at(generated),
  coverage: { from: at(-40 * DAY), to: at(40 * DAY), complete: false }, windows, events })
/* midweek, so a revised time cannot cross into another week */
const MIDWEEK = (() => { let t = Math.ceil((NOW + HOUR) / DAY) * DAY + 12 * HOUR; while (new Date(t).getUTCDay() !== 3) t += DAY; return t - NOW })()
const FULL = [win(-7 * DAY, 0), win(0, 7 * DAY), win(7 * DAY, 14 * DAY)]
const EVENTS = [ev(2 * HOUR, 'High Impact Expected', 'Non-Farm Employment Change'), ev(3 * HOUR, 'Medium Impact Expected', 'ISM Services PMI'),
  ev(4 * HOUR, 'Low', 'Natural Gas Storage'), ev(5 * HOUR, 'Non-Economic', 'Bank Holiday'), ev(8 * DAY, 'High', 'CPI m/m'), ev(-2 * DAY, 'High', 'GDP q/q', 'GBP')]
const events = async () => (await pool.query('SELECT title, currency, impact, restricted, kind, starts_at, id FROM economic_events ORDER BY starts_at, title')).rows
const coverage = async () => (await pool.query('SELECT source, covers_from, covers_to, event_count FROM economic_calendar_coverage ORDER BY covers_from')).rows
const span = async () => (await coverage()).map(r => [r.covers_from.toISOString(), r.covers_to.toISOString()])
const reset = async () => { await pool.query('DELETE FROM economic_events'); await pool.query('DELETE FROM economic_calendar_coverage'); await pool.query('DELETE FROM informational_calendar_cache') }
const plans = async () => Object.fromEntries((await (await fetch(base + '/purchases/plans')).json()).plans.map(p => [p.slug, p]))
const order = async (planSlug, extra = {}) => {
  const r = await fetch(base + '/purchases/orders', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ acceptTerms: true, termsVersion: BUILT_IN_TERMS_VERSION, planSlug, accountSize: 10000, ...extra }) })
  return { status: r.status, body: await r.json() }
}
const orders = async () => (await pool.query('SELECT count(*)::int AS n FROM purchase_orders')).rows[0].n

test('NW1 only High is restricted; holidays are not rule events', async () => {
  await reset()
  const out = await applyNewsRetrieval(pool, feed(FULL, EVENTS))
  assert.deepEqual([out.events, out.restricted], [5, 3])
  assert.deepEqual((await events()).map(e => [e.title, e.impact, e.restricted]), [['GDP q/q', 'high', true], ['Non-Farm Employment Change', 'high', true],
    ['ISM Services PMI', 'medium', false], ['Natural Gas Storage', 'low', false], ['CPI m/m', 'high', true]])
  assert.equal((await events()).length, 5)
})

test('NW1 a repeated pass, also concurrently, changes nothing', async () => {
  await reset()
  await Promise.all([1, 2, 3, 4].map(() => applyNewsRetrieval(pool, feed(FULL, EVENTS))))
  const before = [await events(), await coverage()]
  for (let i = 1; i < 4; i++) await applyNewsRetrieval(pool, feed(FULL, [...EVENTS].reverse(), i * 60_000))
  assert.deepEqual([await events(), await coverage()], before)
  assert.equal(before[1].length, 1); assert.equal(before[1][0].event_count, 5)
})

test('NW1 a revised time or impact updates the same row; a withdrawn event stops restricting', async () => {
  await reset()
  const weekly = [ev(MIDWEEK, 'High', 'Non-Farm Employment Change'), ev(MIDWEEK + HOUR, 'Medium', 'ISM Services PMI'), ev(MIDWEEK + 4 * HOUR, 'High', 'CPI m/m'), EVENTS[2], EVENTS[5]]
  await applyNewsRetrieval(pool, feed(FULL, weekly))
  const id = t => events().then(r => r.find(e => e.title === t).id)
  const nfp = await id('Non-Farm Employment Change')
  await applyNewsRetrieval(pool, feed(FULL, [ev(MIDWEEK + 1_800_000, 'High', 'Non-Farm Employment Change'), ev(MIDWEEK + HOUR, 'High', 'ISM Services PMI'), ev(-2 * DAY, 'High', 'GDP q/q', 'GBP')], 60_000))
  const rows = await events(), row = t => rows.find(e => e.title === t)
  assert.equal(row('Non-Farm Employment Change').id, nfp)
  assert.equal(row('Non-Farm Employment Change').starts_at.toISOString(), at(MIDWEEK + 1_800_000))
  assert.deepEqual([row('ISM Services PMI').impact, row('ISM Services PMI').restricted], ['high', true])
  assert.equal(row('CPI m/m').restricted, false, 'the source no longer schedules it')
  assert.equal(rows.length, 5, 'the record is kept')
  const speech = feed(FULL, [ev(MIDWEEK, 'High', 'Fed Chair Speaks'), ev(MIDWEEK + 30 * HOUR, 'High', 'Fed Chair Speaks')], 120_000)
  await applyNewsRetrieval(pool, speech)
  assert.equal((await events()).filter(e => e.title === 'Fed Chair Speaks' && e.kind === 'speech' && e.restricted).length, 2, 'the same title twice in a week stays two events')
})

test('NW1 an older retrieval never overwrites a newer one', async () => {
  await reset()
  await applyNewsRetrieval(pool, feed(FULL, EVENTS, 60_000))
  assert.equal(await applyNewsRetrieval(pool, feed([FULL[0], FULL[1]], [EVENTS[0]], 0)), null)
  assert.deepEqual(await span(), [[at(-7 * DAY), at(14 * DAY)]])
})

test('NW2 coverage is exactly the retrieved run; a failed second week ends it at the first boundary', async () => {
  await reset()
  await applyNewsRetrieval(pool, feed([win(-7 * DAY, 0), win(0, 6 * DAY)], EVENTS))
  assert.deepEqual(await span(), [[at(-7 * DAY), at(6 * DAY)]])
  assert.ok(!(await events()).some(e => e.title === 'CPI m/m'), 'no event outside the proven window')
  await applyNewsRetrieval(pool, feed([win(-7 * DAY, 0), win(0, 6 * DAY), win(6 * DAY, 13 * DAY)], EVENTS, 60_000))
  assert.deepEqual(await span(), [[at(-7 * DAY), at(13 * DAY)]])
  await applyNewsRetrieval(pool, feed([win(-7 * DAY, 0), win(0, 6 * DAY)], EVENTS, 120_000))
  assert.deepEqual(await span(), [[at(-7 * DAY), at(6 * DAY)]], 'a later failure withdraws the claim')
})

test('NW2 a skipped week, a run without the present, no window and no event prove nothing', async () => {
  await reset()
  await applyNewsRetrieval(pool, feed([win(-7 * DAY, 2 * DAY), win(4 * DAY, 14 * DAY)], EVENTS))
  assert.deepEqual(await span(), [[at(-7 * DAY), at(2 * DAY)]], 'the gap is not bridged')
  await reset()
  for (const bad of [feed([], EVENTS), feed([win(-14 * DAY, -7 * DAY)], EVENTS), feed([win(DAY, 8 * DAY)], EVENTS), feed(FULL, []), feed(FULL, [EVENTS[3]]),
    { ...feed(FULL, EVENTS), windows: undefined }, { ...feed(FULL, EVENTS), source: { name: 'Other', url: 'https://example.test/' } }])
    assert.equal(await applyNewsRetrieval(pool, bad), null)
  await assert.rejects(applyNewsRetrieval(pool, { ...feed(FULL, EVENTS), windows: [{ source: 'forexfactory-html', from: '2035-03-01', to: '2035-03-08' }] }), /calendar_invalid_time/)
  assert.deepEqual([await events(), await coverage()], [[], []])
  assert.equal(coverageWindow(retrievedWindows(feed([win(0, DAY), win(DAY, 2 * DAY)], [])), NOW + 2 * DAY), null, 'the end is exclusive')
})

test('NW2 where the page was read, the export cannot add a clock time to an untimed entry', async () => {
  await reset()
  const invented = ev(6 * HOUR, 'High', 'BOJ Policy Rate', 'JPY', 'forexfactory-export')
  await applyNewsRetrieval(pool, feed([...FULL, win(-DAY, 4 * DAY, 'forexfactory-export')], [...EVENTS, invented]))
  assert.ok(!(await events()).some(e => e.title === 'BOJ Policy Rate'))
  await reset()
  await applyNewsRetrieval(pool, feed([win(-DAY, 4 * DAY, 'forexfactory-export')], [invented]))
  assert.ok((await events()).find(e => e.title === 'BOJ Policy Rate').restricted, 'the export alone is used when the page failed')
  assert.deepEqual(await span(), [[at(-DAY), at(4 * DAY)]])
})

test('NW2 proven history accumulates over passes; a gap starts a separate row', async () => {
  await reset()
  await applyNewsRetrieval(pool, feed([win(-30 * DAY, 14 * DAY)], EVENTS))
  await applyNewsRetrieval(pool, feed([win(-7 * DAY, 14 * DAY)], EVENTS, 60_000))
  assert.deepEqual(await span(), [[at(-30 * DAY), at(14 * DAY)]])
  await reset()
  await applyNewsRetrieval(pool, feed([win(-30 * DAY, -20 * DAY)], [ev(-25 * DAY, 'High', 'Old')], -25 * DAY))
  await applyNewsRetrieval(pool, feed(FULL, EVENTS))
  assert.deepEqual(await span(), [[at(-30 * DAY), at(-20 * DAY)], [at(-7 * DAY), at(14 * DAY)]])
  await applyNewsRetrieval(pool, feed([win(-40 * DAY, 14 * DAY)], [...EVENTS, ev(-25 * DAY, 'High', 'Old')], 60_000))
  assert.deepEqual(await span(), [[at(-40 * DAY), at(14 * DAY)]])
})

test('operator imports are never touched', async () => {
  await reset()
  await pool.query(`INSERT INTO economic_calendar_coverage (source, covers_from, covers_to, event_count, actor) VALUES ('${NEWS_SOURCE}', $1, $2, 1, 'operator:test'), ('${RULE_SOURCE}', $1, $2, 1, 'operator:test')`, [at(-DAY), at(20 * DAY)])
  await pool.query(`INSERT INTO economic_events (source, external_id, title, currency, kind, impact, restricted, starts_at) VALUES ('${NEWS_SOURCE}','1','Manual','USD','release','high',true,$1)`, [at(HOUR)])
  await applyNewsRetrieval(pool, feed(FULL, EVENTS))
  assert.equal((await coverage()).length, 3)
  assert.ok((await events()).find(e => e.title === 'Manual').restricted)
})

test('the scheduled refresh feeds the rules, and a rules failure never breaks the calendar', async () => {
  await reset()
  const errors = [], run = p => forexFactoryCalendar({ pool: p, now: () => NOW, log: { error: (...a) => errors.push(a.join(' ')) }, execute: async () => ({ stdout: JSON.stringify(feed(FULL, EVENTS)) }) })
  const calendar = run(pool)
  assert.equal((await calendar.events()).state, 'ready')
  assert.equal((await events()).filter(e => e.restricted).length, 3); assert.equal((await coverage()).length, 1)
  calendar.stop(); await reset()
  let connections = 0
  const failing = run({ query: (...a) => pool.query(...a), connect: () => { if (++connections > 1) throw new Error('rules database down'); return pool.connect() } })
  assert.equal((await failing.events()).state, 'ready'); failing.stop()
  assert.match(errors.join(), /\[news-coverage\] rules database down/)
  assert.deepEqual(await coverage(), [], 'nothing is claimed')
})

test('the sales gate follows the retrieval: every paid plan before, after and after a failed week', async () => {
  await reset()
  assert.equal(paymentsReady(), true, 'the payment configuration is complete')
  let p = await plans()
  for (const s of PAID) assert.deepEqual([p[s].available, p[s].unavailableReasons], [false, ['news_calendar_unavailable']], s)
  await applyNewsRetrieval(pool, feed(FULL, EVENTS))
  p = await plans()
  for (const s of PAID) assert.deepEqual([p[s].available, p[s].unavailableReasons], [true, []], s)
  /* no 7-day horizon (ADR 0079): a shorter proven window keeps selling */
  await applyNewsRetrieval(pool, feed([win(-7 * DAY, 3 * HOUR)], EVENTS, 60_000))
  p = await plans()
  for (const s of PAID) assert.equal(p[s].available, true, s)
  /* the feed stops: an outage of hours keeps selling (the week is already known), one longer than a day closes sales (ADR 0089) */
  await pool.query(`UPDATE economic_calendar_coverage SET imported_at = now() - interval '23 hours'`)
  p = await plans()
  for (const s of PAID) assert.deepEqual([p[s].available, p[s].unavailableReasons], [true, []], s)
  await pool.query(`UPDATE economic_calendar_coverage SET imported_at = now() - interval '25 hours'`)
  p = await plans()
  for (const s of PAID) assert.deepEqual([p[s].available, p[s].unavailableReasons], [false, ['news_calendar_unavailable']], s)
})

/* the export's own window, and its events (the HTML week pages were refused) */
const EXPORT_ONLY = (generated = 0) => feed([win(-2 * DAY, 3 * DAY, 'forexfactory-export')],
  [ev(2 * HOUR, 'High', 'Non-Farm Employment Change', 'USD', 'forexfactory-export'), ev(4 * HOUR, 'Medium', 'ISM Services PMI', 'USD', 'forexfactory-export'),
    ev(-DAY, 'High', 'GDP q/q', 'GBP', 'forexfactory-export')], generated)

test('NW5 an export-only retrieval (HTML refused) proves coverage and the three paid plans sell', async () => {
  await reset()
  const out = await applyNewsRetrieval(pool, EXPORT_ONLY())
  assert.deepEqual([out.from, out.to, out.restricted], [at(-2 * DAY), at(3 * DAY), 2])
  assert.deepEqual(await span(), [[at(-2 * DAY), at(3 * DAY)]])
  assert.deepEqual((await events()).filter(e => e.restricted).map(e => e.currency), ['GBP', 'USD'])
  const p = await plans()
  for (const s of PAID) assert.deepEqual([p[s].available, p[s].unavailableReasons], [true, []], s)
  const ok = await order('instant', { idempotencyKey: 'nw5-instant' })
  assert.equal(ok.status, 200, JSON.stringify(ok.body))
  /* the same idempotency key returns the same order, nothing doubles */
  const again = await order('instant', { idempotencyKey: 'nw5-instant' })
  assert.equal(again.body.id ?? again.body.order?.id, ok.body.id ?? ok.body.order?.id)
})

test('NW6 a weekend or quiet day past the export proves no coverage, keeps sales open and enforcement conservative', async () => {
  await reset()
  await applyNewsRetrieval(pool, EXPORT_ONLY())
  await pool.query(`UPDATE economic_calendar_coverage SET imported_at = now() - interval '25 hours'`)
  /* a later pass whose own time lies past the export's last event (Saturday) */
  assert.equal(await applyNewsRetrieval(pool, feed([win(-6 * DAY, -DAY, 'forexfactory-export')], [ev(-2 * DAY, 'High', 'CPI', 'USD', 'forexfactory-export')])), null)
  assert.deepEqual(await span(), [[at(-2 * DAY), at(3 * DAY)]], 'coverage is never extended')
  const p = await plans()
  for (const s of PAID) assert.equal(p[s].available, true, `${s}: the retrieval time was recorded`)
  /* an empty answer records nothing */
  await pool.query(`UPDATE economic_calendar_coverage SET imported_at = now() - interval '25 hours'`)
  assert.equal(await applyNewsRetrieval(pool, feed([win(-DAY, DAY, 'forexfactory-export')], [])), null)
  for (const s of PAID) assert.equal((await plans())[s].available, false, `${s}: an empty calendar is never proof`)
  /* outside coverage the rules stay conservative */
  const conduct = new ConductService(pool), rules = normalizeRules(PLAN_SEEDS.find(x => x.slug === 'instant').configuration)
  let t = NOW + 4 * DAY; while (![2, 3, 4].includes(new Date(t).getUTCDay())) t += DAY
  assert.equal(await conduct.preTradeBlock(pool, { rules, market: 'EUR/USD', now: t }), 'news_calendar_unavailable')
})

test('NW3 without coverage POST /purchases/orders is refused although payments are enabled, also with a 100% coupon', async () => {
  await reset()
  const configured = await (await fetch(base + '/purchases/plans')).json()
  assert.equal(configured.paymentsEnabled, true)
  await pool.query(`INSERT INTO coupons (code, kind, value, status, per_user_limit) VALUES ('NEWS100','percent',100,'active',10)`)
  const before = await orders()
  for (const s of PAID) for (const extra of [{}, { couponCode: 'NEWS100' }, { idempotencyKey: `nw3-${s}` }]) {
    const r = await order(s, extra)
    assert.deepEqual([r.status, r.body.error, r.body.reasons], [409, 'plan_unavailable', ['news_calendar_unavailable']], `${s} ${JSON.stringify(extra)}`)
  }
  assert.equal(await orders(), before, 'nothing was written')
  assert.equal((await pool.query('SELECT count(*)::int AS n FROM openfund_challenges')).rows[0].n, 0)
  await applyNewsRetrieval(pool, feed(FULL, EVENTS))
  const ok = await order('standard', { idempotencyKey: 'nw3-standard' })
  assert.equal(ok.status, 200, JSON.stringify(ok.body)); assert.equal(await orders(), before + 1)
})

test('NW3 the gate is read on the order transaction itself', async () => {
  await reset(); await applyNewsRetrieval(pool, feed(FULL, EVENTS))
  const seen = []
  const conduct = new ConductService(pool), original = conduct.salesBlockers.bind(conduct)
  conduct.salesBlockers = async (c, q) => { seen.push((await q.query('SELECT pg_current_xact_id_if_assigned() IS NOT NULL OR now() <> statement_timestamp() AS tx')).rows[0].tx, q === pool); return original(c, q) }
  const app = express(); app.use(express.json())
  app.use(purchaseRoutes({ pool, requireAuth: (req, res, next) => { req.user = { user_id: user.id, wallet_address: user.wallet_address }; next() }, audit: async () => {}, conduct }))
  const s = app.listen(0, '127.0.0.1'); await new Promise(r => s.once('listening', r))
  try {
    const r = await fetch(`http://127.0.0.1:${s.address().port}/purchases/orders`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ acceptTerms: true, termsVersion: BUILT_IN_TERMS_VERSION, planSlug: 'standard', accountSize: 10000 }) })
    assert.equal(r.status, 200); assert.deepEqual(seen, [true, false])
  } finally { s.closeAllConnections(); await new Promise(r => s.close(r)) }
})

test('the unchanged trade-time rule uses the retrieved events', async () => {
  await reset()
  const conduct = new ConductService(pool), rules = normalizeRules(PLAN_SEEDS.find(p => p.slug === 'instant').configuration)
  /* a weekday, so that only the news rule can refuse */
  let t = NOW; while (![2, 3, 4].includes(new Date(t).getUTCDay())) t += DAY
  t = Math.floor(t / DAY) * DAY + 12 * HOUR
  const block = (now, market = 'EUR/USD') => conduct.preTradeBlock(pool, { rules, market, now })
  assert.equal(await block(t), 'news_calendar_unavailable')
  const shift = t - NOW
  await applyNewsRetrieval(pool, feed([win(-7 * DAY, 14 * DAY)], [ev(shift, 'High', 'Red'), ev(shift + 3 * HOUR, 'Medium', 'Orange')]))
  assert.equal(await block(t), 'news_window_prohibited')
  assert.equal(await block(t + 3 * HOUR), null, 'medium impact never restricts')
  assert.equal(await block(t, 'GBP/JPY'), null, 'another currency is not affected')
  /* Instant prohibits ±10 minutes at every stage */
  assert.equal(await block(t - 10 * 60_000), 'news_window_prohibited')
  assert.equal(await block(t + 10 * 60_000), 'news_window_prohibited')
  assert.equal(await block(t + 11 * 60_000), null)
  /* the same window proven by the export alone */
  await reset()
  await applyNewsRetrieval(pool, feed([win(-DAY, 14 * DAY, 'forexfactory-export')], [ev(shift, 'High', 'Red', 'USD', 'forexfactory-export')]))
  assert.equal(await block(t), 'news_window_prohibited')
})

/* #628: the source has no event id; a past event must stay where it happened */
const speeches = async () => (await events()).filter(e => e.title === 'Fed Chair Speaks').map(e => [e.starts_at.toISOString(), e.restricted])
test('NW7 the same title in a later retrieval never moves a past event out of history', async () => {
  await reset()
  const speech = ms => ev(ms, 'High', 'Fed Chair Speaks', 'USD', 'forexfactory-export')
  await applyNewsRetrieval(pool, feed([win(-2 * DAY, 3 * DAY, 'forexfactory-export')], [speech(-DAY)]))
  /* the next export starts later and holds another event with the same title */
  await applyNewsRetrieval(pool, feed([win(2 * DAY, 8 * DAY, 'forexfactory-export')], [speech(4 * DAY)], 3 * DAY))
  assert.deepEqual(await speeches(), [[at(-DAY), true], [at(4 * DAY), true]])
})

test('NW7 a window that starts between two events of one title keeps both', async () => {
  await reset()
  const first = ev(-3 * DAY, 'High', 'Fed Chair Speaks'), second = ev(2 * HOUR, 'High', 'Fed Chair Speaks')
  await applyNewsRetrieval(pool, feed([win(-7 * DAY, 7 * DAY)], [first, second]))
  await applyNewsRetrieval(pool, feed([win(-DAY, 7 * DAY)], [second], 60_000))
  assert.deepEqual(await speeches(), [[at(-3 * DAY), true], [at(2 * HOUR), true]])
  /* a real revision still moves its own row, and a second pass changes nothing */
  const revised = feed([win(-DAY, 7 * DAY)], [ev(5 * HOUR, 'High', 'Fed Chair Speaks')], 120_000)
  await applyNewsRetrieval(pool, revised); await applyNewsRetrieval(pool, { ...revised, generatedAt: at(180_000) })
  assert.deepEqual(await speeches(), [[at(-3 * DAY), true], [at(5 * HOUR), true]])
})

test('NW7 a weekly release is a new event, not last week\'s row', async () => {
  await reset()
  await applyNewsRetrieval(pool, feed([win(-2 * DAY, DAY)], [ev(-DAY, 'High', 'Unemployment Claims')]))
  await applyNewsRetrieval(pool, feed([win(-2 * DAY, 7 * DAY)], [ev(6 * DAY, 'High', 'Unemployment Claims')], 60_000))
  assert.equal((await events()).length, 2)
})
