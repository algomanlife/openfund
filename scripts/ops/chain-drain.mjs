/* On-chain queue drain measurement on a DISPOSABLE database (never production).
 *
 * Opens and closes N trades on challenge accounts through the real engine, so
 * the real triggers queue the real records (certificate, trade, account), then
 * runs the real ChainRecorder with its committed batch and interval against a
 * fake chain client that waits `--latency` ms per transaction (send plus
 * receipt). Reports records queued per round trip and records cleared per
 * minute. Real Arbitrum Sepolia latency is not measured here.
 *
 *   OPENFUND_ALLOW_ENGINE_LOAD_FIXTURES=1 \
 *     DATABASE_URL=postgres://localhost:5432/<name>_load_test \
 *     node scripts/ops/chain-drain.mjs --trades 100 --latency 0 --seconds 30
 *
 * The committed values are CHAIN_RECORDS_DEFAULTS in apps/backend/chain-records.js
 * (batch 50, 1 s interval since OPS QUEUE-1); --batch and --interval only
 * measure a proposal. Real latency: scripts/ops/chain-latency.mjs.
 */
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomBytes, randomUUID } from 'node:crypto'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..')
const pg = createRequire(path.join(root, 'apps/backend/package.json'))('pg')
const { Engine } = await import(path.join(root, 'apps/backend/engine.js'))
const { ChainRecorder, chainRecordsConfig, CHAIN_RECORDS_DEFAULTS } = await import(path.join(root, 'apps/backend/chain-records.js'))
const { PLAN_SEEDS } = await import(path.join(root, 'apps/backend/plan-catalog.js'))

const url = new URL(process.env.DATABASE_URL || 'postgres://invalid')
if (!['localhost', '127.0.0.1'].includes(url.hostname) || !/_load_test$/.test(url.pathname) || process.env.OPENFUND_ALLOW_ENGINE_LOAD_FIXTURES !== '1')
  throw Error('Use an explicitly enabled disposable loopback *_load_test database.')
const arg = (name, fallback) => { const i = process.argv.indexOf(name); return i < 0 ? fallback : Number(process.argv[i + 1]) }
const trades = arg('--trades', 100), latency = arg('--latency', 0), seconds = arg('--seconds', 30)
/* defaults are the committed values; other values only measure a proposal */
const INTERVAL = arg('--interval', CHAIN_RECORDS_DEFAULTS.intervalMs), BATCH = arg('--batch', CHAIN_RECORDS_DEFAULTS.batch)

const pool = new pg.Pool({ connectionString: url.href, max: 10 })
class Market {
  constructor() { this.prices = new Map() }
  set(s, p) { this.prices.set(s, String(p)) }
  marketMeta(s) { return { symbol: s, group: 'crypto', base: s.split('/')[0], quote: 'USD', maxLeverage: 100, isOpen: true } }
  mark(s) { const p = this.prices.get(s); return p == null ? null : { mark: p, at: Date.now() } }
  tradeable(s) { const m = this.mark(s); return m ? { ok: true, meta: this.marketMeta(s), mark: m.mark } : { ok: false, reason: 'stale_price' } }
}
const md = new Market(), engine = new Engine(pool, md)
try {
  const { rows: [{ n }] } = await pool.query('SELECT count(*)::int n FROM chain_records')
  if (n !== 0) throw Error('Refuse a database that already holds chain records')
  await pool.query(`INSERT INTO economic_calendar_coverage (source, covers_from, covers_to, event_count, actor) VALUES ('Forex Factory (automatic)', now() - interval '30 days', now() + interval '14 days', 0, 'load')`)
  const plan = (await pool.query(`INSERT INTO challenge_plans (slug,name,configuration) VALUES ('standard',$1,$2) ON CONFLICT (slug) DO UPDATE SET name=EXCLUDED.name RETURNING id`,
    [PLAN_SEEDS[0].name, JSON.stringify(PLAN_SEEDS.find(p => p.slug === 'standard').configuration)])).rows[0]
  /* ten accounts, `trades` round trips spread over them */
  const accounts = []
  for (let i = 0; i < 10; i++) {
    const { rows: [u] } = await pool.query('INSERT INTO openfund_users (wallet_address) VALUES ($1) RETURNING id', ['0x' + randomBytes(20).toString('hex')])
    const { rows: [c] } = await pool.query(`INSERT INTO openfund_challenges (user_id, challenge_plan_id, status, account_size_usd, stage) VALUES ($1,$2,'created',10000,1) RETURNING *`, [u.id, plan.id])
    await engine.challenges.start(u.id, c.id)
    accounts.push({ user: u.id, account: (await pool.query('SELECT demo_account_id FROM openfund_challenges WHERE id=$1', [c.id])).rows[0].demo_account_id, market: `XDRAIN${i}/USD` })
  }
  for (const a of accounts) md.set(a.market, 10000)
  const before = (await pool.query('SELECT count(*)::int n FROM chain_records')).rows[0].n
  for (let t = 0; t < trades; t++) {
    const a = accounts[t % accounts.length]
    const r = await engine.submitOrder(a.user, { market: a.market, side: 'long', order_type: 'market', margin: '50', leverage: 1 }, 'drain-' + randomUUID(), a.account)
    if (!r.ok) throw Error(JSON.stringify(r).slice(0, 200))
    await engine.closePosition(a.user, r.position.id, { fraction: 1 })
  }
  const kinds = Object.fromEntries((await pool.query(`SELECT kind, count(*)::int n FROM chain_records GROUP BY 1`)).rows.map(r => [r.kind, r.n]))
  const queued = Object.values(kinds).reduce((a, b) => a + b, 0)
  const config = { ...chainRecordsConfig({ CHAIN_RECORDS_ENABLED: '1', CHAIN_RECORDS_PRIVATE_KEY: '0x' + '1'.repeat(64),
    CHAIN_RECORDS_CERTIFICATE_ADDRESS: '0x' + '2'.repeat(40), CHAIN_RECORDS_LEDGER_ADDRESS: '0x' + '3'.repeat(40),
    CHAIN_RECORDS_IMAGE_ADDRESS: '0x' + '4'.repeat(40), CHAIN_RECORDS_ACCOUNT_ADDRESS: '0x' + '5'.repeat(40), CHAIN_RECORDS_BATCH: String(BATCH) }) }
  const wait = () => new Promise(r => setTimeout(r, latency / 2))
  let sent = 0
  const clients = { operator: '0x' + '9'.repeat(40),
    wallet: { writeContract: async () => { await wait(); return '0x' + (++sent).toString(16).padStart(64, '0') } },
    public: { waitForTransactionReceipt: async () => { await wait(); return { status: 'success', blockNumber: 1n } }, getBalance: async () => 10n ** 18n } }
  const recorder = new ChainRecorder({ pool, config, clients, log: { warn() {}, error() {} } })
  const start = Date.now()
  recorder.start(INTERVAL)
  await new Promise(r => setTimeout(r, seconds * 1000))
  recorder.stop()
  const elapsed = (Date.now() - start) / 60_000
  const confirmed = (await pool.query(`SELECT count(*)::int n FROM chain_records WHERE status='confirmed'`)).rows[0].n
  const perMinute = confirmed / elapsed
  console.log(JSON.stringify({ measuredAt: new Date().toISOString(), roundTrips: trades, queuedBeforeTrades: before, queued, byKind: kinds,
    recordsPerRoundTrip: Number(((queued - before) / trades).toFixed(2)), batch: config.batch, intervalMs: INTERVAL, latencyMsPerTx: latency,
    seconds, confirmed, recordsPerMinute: Math.round(perMinute),
    scope: 'Fake chain client with a fixed latency per transaction; real Arbitrum Sepolia RPC and block times are not measured' }))
} finally { await pool.end() }
