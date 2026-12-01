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

const url = new URL(process.env.DATABASE_URL || 'postgres://invalid');
if (!['localhost', '127.0.0.1'].includes(url.hostname) || !/_load_test$/.test(url.pathname)
  || process.env.OPENFUND_ALLOW_ENGINE_LOAD_FIXTURES !== '1') throw Error('Use an explicitly enabled disposable loopback *_load_test database.');
const args = process.argv.slice(2), outputIndex = args.indexOf('--out');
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
const engine = new Engine(pool, md);
const pct = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p / 100 * s.length))] };
const ms = t => Math.round(Number(process.hrtime.bigint() - t) / 1e5) / 10;

const users = [];
async function grow(target) {
  while (users.length < target) {
    const { rows: [u] } = await pool.query('INSERT INTO openfund_users (wallet_address) VALUES ($1) RETURNING id', ['0x' + randomBytes(20).toString('hex')]);
    await engine.ensureDemoAccount(u.id);
    const r = await engine.submitOrder(u.id, { market: MARKETS[users.length % MARKETS.length], side: users.length % 2 ? 'short' : 'long', order_type: 'market', margin: '100', leverage: 5 }, 'load-' + randomUUID());
    if (!r.ok) throw Error(`order failed: ${JSON.stringify(r).slice(0, 200)}`);
    users.push(u.id);
  }
}

const results = [];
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
engine.running = true;
for (const size of sizes) {
  const setup = process.hrtime.bigint();
  await grow(size);
  const setupMs = ms(setup);
  const passes = [];
  for (let i = 0; i < 3; i++) {
    for (const m of MARKETS) md.set(m, 100 + (i + 1) * 0.5);
    const t = process.hrtime.bigint(); await engine.loop(); passes.push(ms(t));
  }
  const sample = users.filter((_, i) => i % Math.max(1, Math.floor(users.length / 100)) === 0).slice(0, 100);
  const lat = [];
  for (const uid of sample) { const t = process.hrtime.bigint(); await engine.state(uid); lat.push(ms(t)); }
  const actualPositions = Number((await pool.query("SELECT count(*)::int n FROM trading_positions WHERE status='open'")).rows[0].n);
  assert.equal(actualPositions, size, 'The reported position count must match the database');
  const row = { accounts: size, openPositions: actualPositions, setupSeconds: Math.round(setupMs / 100) / 10,
    loopPassMs: { min: Math.min(...passes), median: pct(passes, 50), max: Math.max(...passes) },
    perAccountLoopMs: Math.round(pct(passes, 50) / size * 100) / 100,
    stateLatencyMs: { p50: pct(lat, 50), p95: pct(lat, 95), max: Math.max(...lat), samples: lat.length } };
  results.push(row);
  console.error(JSON.stringify(row));
}
engine.running = false;
assert.deepEqual(await financialSnapshot(), financialBefore, 'All classified financial table contents must remain unchanged');
const report = { measuredAt: new Date().toISOString(), node: process.version,
  environment: { cpu: os.cpus()[0]?.model, cores: os.cpus().length, platform: os.platform(),
    postgres: (await pool.query('SELECT version() AS v')).rows[0].v, poolMax: 10 },
  scope: 'Disposable simulated accounts and deterministic prices; not simultaneous authenticated users, live-market capacity or a production SLO',
  financialTablesUnchanged: true, checkedFinancialTables: financialTables,
  loopIntervalMs: 1000, loopExecution: 'Three manually awaited passes per size; scheduled cadence is not measured',
  stateSampleMode: 'Sequential reads after the manual passes', markets: MARKETS, results };
const json = JSON.stringify(report, null, 2) + '\n';
// Engine diagnostics remain visible. Write the machine-readable report to its
// own file so existing engine console output cannot corrupt an artifact.
if (output) writeFileSync(output, json, { mode: 0o600 });
else process.stdout.write(json);
} finally { engine.running = false; try { await engine.stop(); } finally { await pool.end(); } }
