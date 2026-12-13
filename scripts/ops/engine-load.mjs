/* Engine load measurement on a DISPOSABLE database (never production).
 * Creates N free-demo accounts, each with one open position opened through
 * the engine's own submitOrder, then measures:
 *  - monitoring-loop pass duration (Engine#loop over every open account),
 *  - per-account risk-view latency (Engine#state) on a sample of accounts.
 * The engine is used as-is; nothing in engine.js is changed or stubbed except
 * the market-data source (a deterministic in-memory feed, as in the tests).
 *
 *   OPENFUND_ALLOW_ENGINE_LOAD_FIXTURES=1 \
 *     DATABASE_URL=postgres://localhost:5432/<name>_load_test \
 *     node scripts/ops/engine-load.mjs 200 1000 2500 --out load.json
 *
 * --kind trial (default) opens free-demo accounts, --kind challenge opens started
 * Standard, One-phase and funded Instant accounts with their frozen rules.
 * --history N gives every account N earlier closed trades. --exits closes every
 * position by stop-loss after the last size and measures that burst.
 * The engine uses a separate loop pool of 3 connections, as server.js does.
 */
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID, randomBytes } from 'node:crypto';
import os from 'node:os';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
const backend = createRequire(path.join(root, 'apps/backend/package.json'));
const pg = backend('pg');
const { Engine } = await import(path.join(root, 'apps/backend/engine.js'));
const { ConductService } = await import(path.join(root, 'apps/backend/conduct.js'));

const url = new URL(process.env.DATABASE_URL || 'postgres://invalid');
if (!['localhost', '127.0.0.1'].includes(url.hostname) || !/_load_test$/.test(url.pathname)
  || process.env.OPENFUND_ALLOW_ENGINE_LOAD_FIXTURES !== '1') throw Error('Use an explicitly enabled disposable loopback *_load_test database.');
const raw = process.argv.slice(2);
const option = (name, fallback) => { const i = raw.indexOf(name); return i < 0 ? fallback : raw.splice(i, 2)[1] };
const flag = name => { const i = raw.indexOf(name); if (i < 0) return false; raw.splice(i, 1); return true };
const kind = option('--kind', 'trial'), history = Number(option('--history', 0)), burst = flag('--exits');
if (!['trial', 'challenge'].includes(kind) || !Number.isInteger(history) || history < 0 || history > 200) throw Error('Invalid --kind or --history');
const args = raw, outputIndex = args.indexOf('--out');
if (outputIndex >= 0 && (outputIndex !== args.length - 2 || !args[outputIndex + 1] || args[outputIndex + 1].startsWith('--')))
  throw Error('An output path must follow --out as the final argument.');
const output = outputIndex < 0 ? null : args[outputIndex + 1];
const sizes = (outputIndex < 0 ? args : args.slice(0, outputIndex)).map(Number);
if (!sizes.length || sizes.some((n, i) => !Number.isSafeInteger(n) || n < 1 || n > 2500 || (i > 0 && n <= sizes[i - 1])))
  throw Error('Use strictly increasing account counts from 1 through 2500.');

class FakeMarket {
  constructor() { this.prices = new Map(); this.marks = new Map() }
  set(symbol, price) { this.prices.set(symbol, String(price)); this.marks.set(symbol, { mark: String(price), at: Date.now() }) }
  marketMeta(symbol) { return { symbol, group: 'crypto', base: symbol.split('/')[0], quote: 'USD', maxLeverage: 100, isOpen: true } }
  mark(symbol) { const p = this.prices.get(symbol); return p == null ? null : { mark: p, at: Date.now(), injected: true } }
  tradeable(symbol) { const m = this.mark(symbol); return m ? { ok: true, meta: this.marketMeta(symbol), mark: m.mark } : { ok: false, reason: 'stale_price' } }
}

const pool = new pg.Pool({ connectionString: url.href, max: 10 });
const md = new FakeMarket();
const MARKETS = ['XLOADA/USD', 'XLOADB/USD', 'XLOADC/USD', 'XLOADD/USD'];
for (const m of MARKETS) md.set(m, 100);
const loopPool = new pg.Pool({ connectionString: url.href, max: 3 });
// Use the most recent weekday at noon UTC+3 for calendar-based conduct.
// Mark freshness, database timestamps and the latency measurements use real time.
const sessionTime = new Date();
sessionTime.setUTCHours(9, 0, 0, 0);
while ([0, 6].includes(sessionTime.getUTCDay())) sessionTime.setUTCDate(sessionTime.getUTCDate() - 1);
const conduct = new ConductService(pool, { now: () => sessionTime.getTime() });
const engine = new Engine(pool, md, { loopPool, conduct });
const pct = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p / 100 * s.length))] };
const ms = t => Math.round(Number(process.hrtime.bigint() - t) / 1e5) / 10;

const users = [], accounts = [];
const plans = {};
if (kind === 'challenge') {
  /* synthetic verified coverage without events: the news rule is evaluated, never hit.
     The rules read only the automatic feed's coverage (conduct.js RULE_SOURCE, ADR 0079). */
  await pool.query(`INSERT INTO economic_calendar_coverage (source, covers_from, covers_to, event_count, actor) VALUES ('Forex Factory (automatic)', now() - interval '30 days', now() + interval '14 days', 0, 'load')`);
  const { PLAN_SEEDS } = await import(path.join(root, 'apps/backend/plan-catalog.js'));
  for (const p of PLAN_SEEDS) plans[p.slug] = (await pool.query(`INSERT INTO challenge_plans (slug,name,configuration) VALUES ($1,$2,$3)
    ON CONFLICT (slug) DO UPDATE SET name=EXCLUDED.name RETURNING id, configuration`, [p.slug, p.name, JSON.stringify(p.configuration)])).rows[0];
}
const MODELS = ['standard', 'one-phase', 'instant'];
async function openAccount(userId, n) {
  if (kind === 'trial') { await engine.ensureDemoAccount(userId); return null }
  const plan = plans[MODELS[n % 3]];
  const { rows: [c] } = await pool.query(`INSERT INTO openfund_challenges (user_id, challenge_plan_id, status, account_size_usd, stage)
    VALUES ($1,$2,'created',10000,$3) RETURNING *`, [userId, plan.id, MODELS[n % 3] === 'instant' ? 0 : 1]);
  const started = await engine.challenges.start(userId, c.id);
  return (await pool.query('SELECT demo_account_id FROM openfund_challenges WHERE id=$1', [started.id])).rows[0].demo_account_id;
}
async function grow(target) {
  while (users.length < target) {
    const n = users.length, side = n % 2 ? 'short' : 'long', market = MARKETS[n % MARKETS.length];
    const { rows: [u] } = await pool.query('INSERT INTO openfund_users (wallet_address) VALUES ($1) RETURNING id', ['0x' + randomBytes(20).toString('hex')]);
    const account = await openAccount(u.id, n);
    const order = { market, side, order_type: 'market', margin: '100', leverage: kind === 'trial' ? 5 : 1 };
    const r = await engine.submitOrder(u.id, order, 'load-' + randomUUID(), account);
    if (!r.ok) throw Error(`order failed: ${JSON.stringify(r).slice(0, 200)}`);
    if (history) {
      /* earlier closed trades: one real fill and close per trade would dominate the setup time,
         so the closed rows are copied from the real open position (positions only, no balance) */
      await pool.query(`INSERT INTO trading_positions (order_id, account_id, user_id, market, side, quantity, entry_price, margin, leverage, open_fee, close_fee, realized_pnl, status, exit_price, exit_reason, opened_at, closed_at)
        SELECT order_id, account_id, user_id, market, side, quantity, entry_price, margin, leverage, open_fee, 0, (g % 3) - 1, 'closed', entry_price, 'manual', now(), now()
          FROM trading_positions p, generate_series(1, $2::int) g WHERE p.user_id=$1 AND p.status='open'`, [u.id, history]);
    }
    users.push(u.id); accounts.push(account);
  }
}

const results = [];
let burstResult = null;
/* same connection scope as the scheduled loop */
const pass = () => engine.pass ? engine.pass() : engine.loop();
const financialTables = Object.entries(JSON.parse(readFileSync(new URL('../../infra/postgres/cms-privileges.json', import.meta.url), 'utf8')).tables)
  .filter(([, policy]) => policy.domain === 'financial').map(([table]) => table).sort();
assert.ok(financialTables.length > 0 && financialTables.every(table => /^[a-z][a-z0-9_]*$/.test(table)));
const financialSnapshot = async () => {
  const entries = [];
  for (const table of financialTables) {
    const { rows: [row] } = await pool.query(`SELECT count(*)::int AS rows,
      md5(coalesce(string_agg(to_jsonb(t)::text, '|' ORDER BY to_jsonb(t)::text), '')) AS fingerprint FROM "${table}" t`);
    entries.push([table, row]);
  }
  return Object.fromEntries(entries);
};
try {
const { rows: [empty] } = await pool.query(`SELECT
  (SELECT count(*) FROM openfund_users)::int AS users,
  (SELECT count(*) FROM demo_accounts)::int AS accounts`);
assert.deepEqual(empty, { users: 0, accounts: 0 }, 'Refuse a database with existing user/account records');
const financialBefore = await financialSnapshot();
const seededConfiguration = new Set(['capital_reserves', 'ib_settlement_policies', 'payment_settings', 'revenue_allocation_policies']);
assert.ok(Object.entries(financialBefore).every(([table, row]) => seededConfiguration.has(table) || row.rows === 0), 'Refuse pre-existing financial records');
if (kind === 'challenge') assert.ok(MODELS.every(m => plans[m]), 'Every paid model must be seeded');
engine.running = true;
for (const size of sizes) {
  const setup = process.hrtime.bigint();
  for (const market of MARKETS) md.set(market, 100);
  await grow(size);
  const setupMs = ms(setup);
  const passes = [];
  for (let i = 0; i < 3; i++) {
    for (const m of MARKETS) md.set(m, 100 + (i + 1) * 0.5);
    const t = process.hrtime.bigint(); await pass(); passes.push(ms(t));
  }
  const sample = users.filter((_, i) => i % Math.max(1, Math.floor(users.length / 100)) === 0).slice(0, 100);
  const lat = [];
  for (const uid of sample) { const t = process.hrtime.bigint(); await engine.state(uid, accounts[users.indexOf(uid)]); lat.push(ms(t)); }
  const actualPositions = Number((await pool.query("SELECT count(*)::int n FROM trading_positions WHERE status='open'")).rows[0].n);
  assert.equal(actualPositions, size, 'The reported position count must match the database');
  const row = { accounts: size, openPositions: actualPositions, setupSeconds: Math.round(setupMs / 100) / 10,
    loopPassMs: { min: Math.min(...passes), median: pct(passes, 50), max: Math.max(...passes) },
    perAccountLoopMs: Math.round(pct(passes, 50) / size * 100) / 100,
    stateLatencyMs: { p50: pct(lat, 50), p95: pct(lat, 95), max: Math.max(...lat), samples: lat.length } };
  results.push(row);
  console.error(JSON.stringify(row));
}
if (burst) {
  const positionIds = (await pool.query("SELECT id FROM trading_positions WHERE status='open'")).rows.map(p => p.id);
  await pool.query(`UPDATE trading_positions SET sl_price = CASE WHEN side='long' THEN entry_price*0.99 ELSE entry_price*1.01 END WHERE status='open'`);
  MARKETS.forEach((market, i) => md.set(market, i % 2 ? 102 : 98));
  const t = process.hrtime.bigint(); await pass(); const elapsed = ms(t);
  const left = Number((await pool.query("SELECT count(*)::int n FROM trading_positions WHERE status='open'")).rows[0].n);
  assert.equal(left, 0, 'Every simultaneous stop must close');
  const verify = async () => {
    const { rows: [r] } = await pool.query(`SELECT
      (SELECT count(*)::int FROM trading_positions WHERE id=ANY($1::uuid[]) AND status='closed' AND exit_price=sl_price) AS exact_stops,
      (SELECT count(*)::int FROM trading_ledger WHERE position_id=ANY($1::uuid[]) AND event='close') AS closes,
      (SELECT count(*)::int FROM (SELECT position_id FROM trading_ledger WHERE position_id=ANY($1::uuid[]) AND event='close' GROUP BY position_id HAVING count(*)<>1) x) AS duplicates,
      (SELECT count(*)::int FROM demo_accounts a WHERE a.user_id=ANY($2::uuid[]) AND
        (a.used_margin<>0 OR a.balance<>(SELECT coalesce(sum(l.amount),0) FROM trading_ledger l WHERE l.account_id=a.id))) AS unreconciled`, [positionIds, users]);
    assert.equal(r.exact_stops, positionIds.length, 'Every exit fills at its exact stop');
    assert.equal(r.closes, positionIds.length, 'One close ledger row per position');
    assert.equal(r.duplicates, 0, 'Exactly once');
    assert.equal(r.unreconciled, 0, 'Balances and margin reconcile with the ledger');
    return r;
  };
  const checked = await verify();
  await pass();
  assert.deepEqual(await verify(), checked, 'A repeated monitoring pass cannot close twice');
  burstResult = { positions: users.length, closedInOnePassMs: elapsed, leftOpen: left,
    scenario: 'One open position per account; long stop 99 / short stop 101 from entry 100; fresh marks gap to 98 / 102 together; one manually awaited pass',
    exactStops: checked.exact_stops, exactlyOnceCloses: checked.closes, unreconciledAccounts: checked.unreconciled, replayUnchanged: true };
  console.error(JSON.stringify(burstResult));
}
engine.running = false;
assert.deepEqual(await financialSnapshot(), financialBefore, 'All classified financial table contents must remain unchanged');
const report = { measuredAt: new Date().toISOString(), node: process.version,
  environment: { cpu: os.cpus()[0]?.model, cores: os.cpus().length, platform: os.platform(),
    postgres: (await pool.query('SELECT version() AS v')).rows[0].v, poolMax: 10, loopPoolMax: 3 }, kind, historyPerAccount: history, burst: burstResult,
  scope: 'Disposable simulated accounts and deterministic prices; not simultaneous authenticated users, live-market capacity or a production SLO',
  financialTablesUnchanged: true, checkedFinancialTables: financialTables,
  loopIntervalMs: 1000, loopExecution: 'Three manually awaited passes per size; scheduled cadence is not measured',
  stateSampleMode: 'Sequential reads after the manual passes', markets: MARKETS, results };
const json = JSON.stringify(report, null, 2) + '\n';
// Engine diagnostics remain visible. Write the machine-readable report to its
// own file so existing engine console output cannot corrupt an artifact.
if (output) writeFileSync(output, json, { mode: 0o600 });
else process.stdout.write(json);
} finally { engine.running = false; try { await engine.stop(); } finally { await pool.end(); await loopPool.end(); } }
