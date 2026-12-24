/**
 * On-chain records (ADR 0063): encoding of certificates, statuses and
 * trades; the schema.sql outbox triggers on real PostgreSQL; and the worker
 * against fake chain clients (ordering, retry with backoff, idempotent
 * re-send, receipts). Runs in its own disposable database.
 */
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import pg from 'pg'
import express from 'express'
import { configureRateLimitStore } from '../rate-limit-store.js'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts'
import { keccak256, stringToBytes } from 'viem'
import {
  fixedPoint, uuidBytes16, recordId, tokenIdOf, certificateArgs, statusArgs, tradeArgs,
  chainRecordsConfig, ChainRecorder, chainRecordRoutes, CERTIFICATE_KINDS, TRADE_ACTIONS,
  accountArgs, imageArgs, ACCOUNT_EVENTS, CHAIN_RECORDS_DEFAULTS,
  isRpcOutage, requeueFailedRecords,
} from '../chain-records.js'
import { createHash, randomUUID } from 'node:crypto'
import { Engine } from '../engine.js'
import { ChallengeService, normalizeRules } from '../evaluation.js'
import { syncCertificates } from '../certificates.js'
import { PLAN_SEEDS } from '../plan-catalog.js'

/* ---------------------------------------------------------------- pure */

test('R1 fixed point, uuid and ids', () => {
  assert.equal(fixedPoint('60000'), 600000000000000n)
  assert.equal(fixedPoint('1.5'), 15000000000n)
  assert.equal(fixedPoint('-12.3456789012345'), -123456789012n, 'truncated to 10 decimals')
  assert.equal(fixedPoint(null), 0n)
  assert.equal(fixedPoint('25000.00', 2), 2500000n)
  assert.throws(() => fixedPoint('1e5'))
  assert.equal(uuidBytes16('44444444-4444-4444-4444-444444444444'), '0x44444444444444444444444444444444')
  assert.equal(uuidBytes16(null), '0x00000000000000000000000000000000')
  assert.throws(() => uuidBytes16('nope'))
  assert.equal(recordId('trade:open:x'), keccak256(stringToBytes('trade:open:x')))
  assert.equal(tokenIdOf('cert:trial:x'), BigInt(keccak256(stringToBytes('cert:trial:x'))))
})

test('R2 certificate, status and trade arguments', () => {
  const holder = '0xabc0000000000000000000000000000000000001'
  const cert = certificateArgs({ record_key: 'cert:trial:44444444-4444-4444-4444-444444444444',
    payload: { certificateKind: 'trial', holder, challengeId: '44444444-4444-4444-4444-444444444444', amountUsd: '25000.0000000000', eventAt: '2026-11-27T10:00:00Z' } })
  assert.deepEqual(cert, [holder, tokenIdOf('cert:trial:44444444-4444-4444-4444-444444444444'), CERTIFICATE_KINDS.trial,
    '0x44444444444444444444444444444444', 2500000n, BigInt(Date.parse('2026-11-27T10:00:00Z') / 1000)])
  assert.deepEqual(statusArgs({ payload: { certificateKey: 'cert:trial:a', status: 'failed' } }), [tokenIdOf('cert:trial:a'), 2])
  assert.throws(() => statusArgs({ payload: { certificateKey: 'k', status: 'won' } }))
  const [trade] = tradeArgs({ record_key: 'trade:close:66666666-6666-6666-6666-666666666666', payload: {
    action: 'close', challengeId: '44444444-4444-4444-4444-444444444444', positionId: '66666666-6666-6666-6666-666666666666',
    parentPositionId: null, market: 'BTC/USD', side: 'short', leverage: 20, quantity: '0.0300000000', entryPrice: '60000.0000000000',
    exitPrice: '59000.0000000000', stopLoss: null, takeProfit: '58000', realizedPnl: '29.9', exitReason: 'manual', at: '2026-11-27T10:00:00Z' } })
  assert.equal(trade.action, TRADE_ACTIONS.close)
  assert.equal(trade.long, false)
  assert.equal(trade.quantity, 300000000n)
  assert.equal(trade.stopLoss, 0n)
  assert.equal(trade.takeProfit, 580000000000000n)
  assert.equal(trade.realizedPnl, 299000000000n)
  assert.equal(trade.recordId, recordId('trade:close:66666666-6666-6666-6666-666666666666'))
  assert.equal(trade.parentPositionId, '0x00000000000000000000000000000000')
})

test('QUEUE-1 pacing: batch 50, 1 s between passes, receipts polled every 500 ms', () => {
  assert.deepEqual({ ...CHAIN_RECORDS_DEFAULTS }, { batch: 50, intervalMs: 1000, receiptPollingMs: 500 })
  assert.equal(chainRecordsConfig({}).batch, 50)
  assert.equal(chainRecordsConfig({ CHAIN_RECORDS_BATCH: '10' }).batch, 10, 'the operator override still applies')
  assert.equal(chainRecordsConfig({ CHAIN_RECORDS_BATCH: '500' }).batch, 50, 'capped at 50')
  const cfg = chainRecordsConfig({ CHAIN_RECORDS_ENABLED: '1', CHAIN_RECORDS_PRIVATE_KEY: generatePrivateKey(),
    CHAIN_RECORDS_CERTIFICATE_ADDRESS: '0x' + '1'.repeat(40), CHAIN_RECORDS_LEDGER_ADDRESS: '0x' + '2'.repeat(40) })
  const recorder = new ChainRecorder({ pool: null, config: cfg, log: { warn() {}, error() {} } })
  assert.equal(recorder.public.pollingInterval, 500, 'viem would otherwise poll receipts every 4 s')
  let delay = null
  const realSetTimeout = globalThis.setTimeout
  globalThis.setTimeout = (fn, ms) => { delay ??= ms; return realSetTimeout(() => {}, 0) }
  const loop = []
  try {
    recorder.tick = async () => { loop.push(Date.now()); return 0 }
    recorder.start()
  } finally { globalThis.setTimeout = realSetTimeout; recorder.stop() }
  assert.equal(delay, 1000, 'first pass after 1 s')
})

test('R3 configuration: disabled by default, refuses an incomplete setup', () => {
  assert.equal(chainRecordsConfig({}).enabled, false)
  const bad = chainRecordsConfig({ CHAIN_RECORDS_ENABLED: '1', CHAIN_RECORDS_PRIVATE_KEY: 'x' })
  assert.equal(bad.enabled, false)
  assert.deepEqual(bad.problems.sort(), ['CHAIN_RECORDS_CERTIFICATE_ADDRESS', 'CHAIN_RECORDS_LEDGER_ADDRESS', 'CHAIN_RECORDS_PRIVATE_KEY'])
  const ok = chainRecordsConfig({ CHAIN_RECORDS_ENABLED: '1', CHAIN_RECORDS_PRIVATE_KEY: generatePrivateKey(),
    CHAIN_RECORDS_CERTIFICATE_ADDRESS: '0x' + '1'.repeat(40), CHAIN_RECORDS_LEDGER_ADDRESS: '0x' + '2'.repeat(40) })
  assert.equal(ok.enabled, true)
  assert.equal(ok.chainId, 421614)
  assert.equal(ok.network, 'Arbitrum Sepolia')
})

/* ---------------------------------------------------------------- database */

const dbUrl = process.env.DATABASE_URL || ''
const runDb = /test|audit|_ci/.test(dbUrl)
let pool, isolatedDb
before(async () => {
  if (!runDb) return
  const baseUrl = new URL(dbUrl)
  isolatedDb = `${baseUrl.pathname.slice(1)}_chain_${process.pid}_${Date.now()}`.replace(/[^a-z0-9_]/gi, '_').toLowerCase()
  const admin = new pg.Client({ connectionString: dbUrl })
  await admin.connect(); await admin.query(`CREATE DATABASE "${isolatedDb}"`); await admin.end()
  const url = new URL(baseUrl); url.pathname = `/${isolatedDb}`
  execFileSync(process.execPath, [fileURLToPath(new URL('../migrate.js', import.meta.url))],
    { env: { ...process.env, DATABASE_URL: url.href, FOOTPRINT_DATABASE_URL: url.href }, stdio: ['ignore', 'ignore', 'inherit'] })
  pool = new pg.Pool({ connectionString: url.href })
})
/* no FORCE: pool.end() resolves before its sessions are gone, and killing one fails the
   file. A plain DROP DATABASE waits for them (up to 5 s). */
after(async () => {
  if (!pool) return
  await pool.end()
  const drop = new pg.Client({ connectionString: dbUrl })
  await drop.connect()
  try { await drop.query(`DROP DATABASE IF EXISTS "${isolatedDb}"`) } finally { await drop.end() }
})

async function fixture({ free = true, controlled = false } = {}) {
  const user = (await pool.query('INSERT INTO openfund_users (wallet_address) VALUES ($1) RETURNING id, wallet_address',
    [privateKeyToAccount(generatePrivateKey()).address.toLowerCase()])).rows[0]
  const plan = (await pool.query(`INSERT INTO challenge_plans (slug, name) VALUES ($1,'chain test') RETURNING id`, [`chain-${Date.now()}-${Math.random()}`])).rows[0]
  const account = (await pool.query(`INSERT INTO demo_accounts (user_id, account_type, balance, currency) VALUES ($1,'challenge',25000,'USD') RETURNING id`, [user.id])).rows[0]
  const snapshot = { free, phases: 2, ...(controlled ? { controlledTest: true } : {}) }
  let order = null
  if (!free) order = (await pool.query(`INSERT INTO purchase_orders (user_id, challenge_plan_id, account_size_usd, price_usd, status, paid_at) VALUES ($1,$2,25000,216,'paid',now()) RETURNING id`, [user.id, plan.id])).rows[0].id
  const challenge = (await pool.query(`INSERT INTO openfund_challenges (user_id, challenge_plan_id, status, account_size_usd, stage, rules_snapshot, demo_account_id, purchase_order_id)
    VALUES ($1,$2,'started',25000,1,$3,$4,$5) RETURNING id`, [user.id, plan.id, JSON.stringify(snapshot), account.id, order])).rows[0]
  const orderRow = (await pool.query(`INSERT INTO trading_orders (account_id, user_id, market, side, order_type, margin, leverage, status) VALUES ($1,$2,'BTC/USD','long','market',100,20,'filled') RETURNING id`, [account.id, user.id])).rows[0]
  return { user, plan, account: account.id, challenge: challenge.id, order, orderId: orderRow.id }
}
const records = async challenge => (await pool.query('SELECT * FROM chain_records WHERE challenge_id=$1 ORDER BY id', [challenge])).rows

test('R4 triggers queue every certificate and position event once', { skip: !runDb && 'needs an isolated test DATABASE_URL' }, async () => {
  const f = await fixture()
  const pos = (await pool.query(`INSERT INTO trading_positions (order_id, account_id, user_id, market, side, quantity, entry_price, margin, leverage)
    VALUES ($1,$2,$3,'BTC/USD','long',0.03,60000,100,20) RETURNING id`, [f.orderId, f.account, f.user.id])).rows[0].id
  await pool.query('UPDATE trading_positions SET sl_price=59000 WHERE id=$1', [pos])
  await pool.query('UPDATE trading_positions SET tp_price=62000 WHERE id=$1', [pos])
  await pool.query('UPDATE trading_positions SET quantity=0.02 WHERE id=$1', [pos])
  const slice = (await pool.query(`INSERT INTO trading_positions (order_id, account_id, user_id, market, side, quantity, entry_price, margin, leverage, parent_position_id)
    VALUES ($1,$2,$3,'BTC/USD','long',0.01,60000,33,20,$4) RETURNING id`, [f.orderId, f.account, f.user.id, pos])).rows[0].id
  await pool.query(`UPDATE trading_positions SET status='closed', exit_price=61000, realized_pnl=10, exit_reason='partial', closed_at=now() WHERE id=$1`, [slice])
  await pool.query(`UPDATE trading_positions SET status='closed', exit_price=61500, realized_pnl=30, exit_reason='tp', closed_at=now() WHERE id=$1`, [pos])
  await pool.query(`INSERT INTO challenge_events (challenge_id, kind, detail) VALUES ($1,'stage_passed','{}'),($1,'passed','{}'),($1,'passed','{}')`, [f.challenge])
  const rows = await records(f.challenge)
  assert.deepEqual(rows.map(r => r.kind === 'trade' ? r.payload.action : r.kind === 'certificate' ? r.payload.certificateKind : `status:${r.payload.status}`),
    ['trial', 'open', 'modify', 'modify', 'partial_close', 'close', 'stage_pass', 'trial_pass', 'status:passed'])
  const trial = rows[0]
  assert.equal(trial.record_key, `cert:trial:${f.challenge}`)
  assert.equal(trial.payload.holder, f.user.wallet_address)
  const close = rows.find(r => r.payload.action === 'close')
  assert.deepEqual([close.payload.stopLoss, close.payload.takeProfit, close.payload.exitReason], ['59000.0000000000', '62000.0000000000', 'tp'])
  assert.equal(rows.find(r => r.payload.action === 'partial_close').payload.parentPositionId, pos)
  assert.ok(rows.every(r => r.status === 'pending'))
})

test('R5 purchase certificates are keyed by the order; failures record the outcome', { skip: !runDb && 'needs an isolated test DATABASE_URL' }, async () => {
  const f = await fixture({ free: false })
  await pool.query(`INSERT INTO challenge_events (challenge_id, kind, detail) VALUES ($1,'violation','{}')`, [f.challenge])
  const rows = await records(f.challenge)
  assert.equal(rows[0].record_key, `cert:purchase:${f.order}`)
  assert.deepEqual(rows[1].payload, { certificateKey: `cert:purchase:${f.order}`, status: 'failed', challengeId: f.challenge })
})

test('R6 controlled acceptance challenges are never recorded', { skip: !runDb && 'needs an isolated test DATABASE_URL' }, async () => {
  const f = await fixture({ controlled: true })
  await pool.query(`INSERT INTO trading_positions (order_id, account_id, user_id, market, side, quantity, entry_price, margin, leverage)
    VALUES ($1,$2,$3,'BTC/USD','long',0.03,60000,100,20)`, [f.orderId, f.account, f.user.id])
  assert.equal((await records(f.challenge)).length, 0)
})

const DB = { skip: !runDb && 'needs an isolated test DATABASE_URL' }

function fakeChain({ failFirst = 0 } = {}) {
  const sent = []
  let failures = failFirst, n = 0
  return {
    sent,
    clients: {
      operator: '0x' + '9'.repeat(40),
      wallet: { writeContract: async call => { if (failures > 0) { failures--; throw new Error('rpc unavailable') } sent.push(call); return '0x' + (++n).toString(16).padStart(64, '0') } },
      public: { waitForTransactionReceipt: async ({ hash }) => ({ status: 'success', blockNumber: 1234n, transactionHash: hash }), getBalance: async () => 10n ** 17n },
    },
  }
}
const cfg = chainRecordsConfig({ CHAIN_RECORDS_ENABLED: '1', CHAIN_RECORDS_PRIVATE_KEY: generatePrivateKey(),
  CHAIN_RECORDS_CERTIFICATE_ADDRESS: '0x' + '1'.repeat(40), CHAIN_RECORDS_LEDGER_ADDRESS: '0x' + '2'.repeat(40), CHAIN_RECORDS_BATCH: '50' })

test('R7 the worker sends in order, stores hashes and token ids, and retries with backoff', { skip: !runDb && 'needs an isolated test DATABASE_URL' }, async () => {
  await pool.query(`UPDATE chain_records SET status='confirmed' WHERE status <> 'confirmed'`)
  const f = await fixture()
  await pool.query(`INSERT INTO trading_positions (order_id, account_id, user_id, market, side, quantity, entry_price, margin, leverage)
    VALUES ($1,$2,$3,'ETH/USD','short',1,3000,150,20)`, [f.orderId, f.account, f.user.id])
  const failing = fakeChain({ failFirst: 1 })
  const recorder = new ChainRecorder({ pool, config: cfg, clients: failing.clients, log: { warn() {}, error() {} } })
  assert.equal(await recorder.tick(), 0, 'the first send fails and stops the pass')
  let rows = await records(f.challenge)
  assert.deepEqual(rows.map(r => r.status), ['pending', 'pending'])
  assert.match(rows[0].last_error, /rpc unavailable/)
  assert.ok(new Date(rows[0].next_attempt_at) > new Date(), 'backoff')
  await pool.query('UPDATE chain_records SET next_attempt_at=now() WHERE challenge_id=$1', [f.challenge])
  assert.equal(await recorder.tick(), 2)
  rows = await records(f.challenge)
  assert.deepEqual(rows.map(r => r.status), ['confirmed', 'confirmed'])
  assert.ok(rows.every(r => /^0x[0-9a-f]{64}$/.test(r.tx_hash) && Number(r.block_number) === 1234 && r.chain_id === 421614))
  assert.equal(rows[0].token_id, tokenIdOf(`cert:trial:${f.challenge}`).toString())
  assert.deepEqual(failing.sent.map(c => c.functionName), ['issue', 'record'], 'certificate first, then the trade')
  assert.equal(failing.sent[0].address, cfg.certificateAddress)
  assert.equal(failing.sent[1].address, cfg.ledgerAddress)
  assert.equal(await recorder.tick(), 0, 'nothing left')
  const status = await recorder.status()
  assert.equal(status.enabled, true)
  assert.equal(status.lowBalance, false)
})

test('R8 a stale sending row is re-sent (idempotent on chain) and a hopeless one is marked failed', { skip: !runDb && 'needs an isolated test DATABASE_URL' }, async () => {
  await pool.query(`UPDATE chain_records SET status='confirmed' WHERE status <> 'confirmed'`)
  const f = await fixture()
  await pool.query(`UPDATE chain_records SET status='sending', sent_at=now() - interval '11 minutes' WHERE challenge_id=$1`, [f.challenge])
  const chain = fakeChain()
  const recorder = new ChainRecorder({ pool, config: cfg, clients: chain.clients, log: { warn() {}, error() {} } })
  assert.equal(await recorder.tick(), 1)
  assert.equal((await records(f.challenge))[0].status, 'confirmed')
  const g = await fixture()
  await pool.query(`UPDATE chain_records SET payload = payload || '{"certificateKind":"unknown"}', attempts=$2 WHERE challenge_id=$1`, [g.challenge, cfg.maxAttempts])
  assert.equal(await recorder.tick(), 0)
  assert.equal((await records(g.challenge))[0].status, 'failed')
})

test('R8b a claim costs no attempt, an RPC outage charges no record and pauses the worker', DB, async () => {
  await pool.query(`UPDATE chain_records SET status='confirmed' WHERE status <> 'confirmed'`)
  const f = await fixture()
  await pool.query(`INSERT INTO trading_positions (order_id, account_id, user_id, market, side, quantity, entry_price, margin, leverage) VALUES ($1,$2,$3,'ETH/USD','short',1,3000,150,20)`, [f.orderId, f.account, f.user.id])
  const chain = fakeChain()
  let error = new Error('execution reverted')
  const send = chain.clients.wallet.writeContract
  chain.clients.wallet.writeContract = async call => { if (error) throw error; return send(call) }
  const recorder = new ChainRecorder({ pool, config: cfg, clients: chain.clients, log: { warn() {}, error() {} } })
  await recorder.tick()
  assert.deepEqual((await records(f.challenge)).map(r => r.attempts), [1, 0], 'only the row that was sent is charged')
  /* outage: many passes, no attempt is used */
  await pool.query('UPDATE chain_records SET next_attempt_at=now() WHERE challenge_id=$1', [f.challenge])
  error = new Error('request failed', { cause: Object.assign(new Error('connect'), { code: 'ECONNREFUSED' }) })
  for (let i = 0; i < 12; i++) { await recorder.tick(); assert.ok(recorder.pausedUntil > Date.now()); assert.equal(await recorder.tick(), 0); recorder.pausedUntil = 0 }
  assert.deepEqual((await records(f.challenge)).map(r => [r.status, r.attempts]), [['pending', 1], ['pending', 0]])
  error = null
  assert.equal(await recorder.tick(), 2, 'the queue continues after the outage')
  assert.deepEqual([isRpcOutage(new Error('execution reverted')), isRpcOutage(new TypeError('fetch failed'))], [false, true])
})

test('R8c an operator puts failed records back in the queue, on the audit record', DB, async () => {
  const f = await fixture()
  await pool.query(`UPDATE chain_records SET status='failed', attempts=8 WHERE challenge_id=$1`, [f.challenge])
  const [row] = await records(f.challenge)
  assert.equal(await requeueFailedRecords(pool, { ids: [Number(row.id)], actor: 'admin:test' }), 1)
  const [again] = await records(f.challenge)
  assert.deepEqual([again.status, again.attempts], ['pending', 0])
  assert.equal(await requeueFailedRecords(pool, { ids: [Number(row.id)], actor: 'admin:test' }), 0)
})

test('R9 public chain reads share a rate limit before database work', async () => {
  let hits = 0, reads = 0
  const ratePool = { query: async () => ({ rows: [{ hits: ++hits, reset_at: new Date(Date.now() + 60_000) }] }) }
  await configureRateLimitStore(ratePool)
  const app = express()
  app.use(chainRecordRoutes({
    pool: { query: async () => { reads++; return { rows: [] } } },
    recorder: { cfg: chainRecordsConfig({}), status: async () => { reads++; return { enabled: false } } },
  }))
  const server = app.listen(0, '127.0.0.1')
  try {
    await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject) })
    const base = `http://127.0.0.1:${server.address().port}`
    for (let i = 0; i < 60; i++) {
      const response = await fetch(base + '/chain/status')
      assert.equal(response.status, 200)
      await response.json()
    }
    assert.equal(reads, 60)
    for (const path of ['/chain/status', '/chain/challenges/44444444-4444-4444-4444-444444444444/records', '/chain/certificates/0x' + '1'.repeat(64)]) {
      const response = await fetch(base + path)
      assert.equal(response.status, 429)
      assert.deepEqual(await response.json(), { error: 'rate_limited' })
    }
    assert.equal(reads, 60, 'blocked requests never reach the record queries')
  } finally {
    server.closeAllConnections()
    await new Promise(resolve => server.close(resolve))
    await configureRateLimitStore(null)
  }
})

/* ------------------------------------------------ account state and images (ADR 0073) */


test('R10 account and image arguments', () => {
  const id = '44444444-4444-4444-4444-444444444444'
  const row = { record_key: 'account:ledger:7', payload: { event: 'partial_close', challengeId: id, accountId: id, positionId: null,
    amount: '-3.5000000000', balanceAfter: '24996.5000000000', usedMargin: '100.0000000001', equity: '-1.2500000000', at: '2026-12-01T10:00:00Z' } }
  const [state] = accountArgs(row)
  assert.deepEqual(state, { recordId: recordId('account:ledger:7'), challengeId: uuidBytes16(id), accountId: uuidBytes16(id), positionId: uuidBytes16(null),
    eventType: 3, equityKnown: true, at: BigInt(Date.parse('2026-12-01T10:00:00Z') / 1000),
    amount: -35000000000n, balanceAfter: 249965000000000n, usedMargin: 1000000000001n, equity: -12500000000n })
  const [unknown] = accountArgs({ ...row, payload: { ...row.payload, equity: null } })
  assert.deepEqual([unknown.equityKnown, unknown.equity], [false, 0n], 'an unknown equity is never recorded as a value')
  assert.throws(() => accountArgs({ ...row, payload: { ...row.payload, event: 'other' } }))
  assert.throws(() => accountArgs({ ...row, payload: { ...row.payload, usedMargin: null } }))
  assert.deepEqual(imageArgs({ payload: { certificateKey: 'cert:trial:a' } }, '0x12'), [tokenIdOf('cert:trial:a'), '0x12'])
  assert.deepEqual(Object.values(ACCOUNT_EVENTS), [1, 2, 3, 4, 5, 6, 7, 8, 9])
  assert.deepEqual(chainRecordsConfig({ CHAIN_RECORDS_ENABLED: '1', CHAIN_RECORDS_IMAGE_ADDRESS: 'x', CHAIN_RECORDS_ACCOUNT_ADDRESS: 'y' }).problems.filter(p => /IMAGE|ACCOUNT/.test(p)),
    ['CHAIN_RECORDS_IMAGE_ADDRESS', 'CHAIN_RECORDS_ACCOUNT_ADDRESS'])
})

/* the real engine on synthetic marks */
function simulation() {
  const meta = symbol => ({ symbol, base: symbol.split('/')[0], quote: 'USD', group: 'forex', maxLeverage: 100, sizePrecision: 8 })
  const metas = new Map(['EUR/USD', 'GBP/USD'].map(m => [m, meta(m)])), marks = new Map([['EUR/USD', 1.1], ['GBP/USD', 1.3]]), stale = new Set()
  const md = { markets: metas, marketMeta: m => metas.get(m), mark: m => ({ mark: String(marks.get(m)), at: Date.now() - (stale.has(m) ? 60_000 : 0) }),
    tradeable: m => stale.has(m) ? { ok: false, reason: 'stale_price' } : { ok: true, mark: String(marks.get(m)), meta: metas.get(m) } }
  return { engine: new Engine(pool, md), marks, stale }
}
async function provision({ free = false } = {}) {
  const user = (await pool.query('INSERT INTO openfund_users (wallet_address) VALUES ($1) RETURNING id', [privateKeyToAccount(generatePrivateKey()).address.toLowerCase()])).rows[0].id
  const configuration = PLAN_SEEDS.find(p => p.slug === 'standard').configuration
  const plan = (await pool.query('INSERT INTO challenge_plans (slug, name, configuration) VALUES ($1,$2,$3) RETURNING id', [`acct-${randomUUID()}`, 'account test', configuration])).rows[0].id
  const order = free ? null : (await pool.query(`INSERT INTO purchase_orders (user_id, challenge_plan_id, account_size_usd, price_usd, status, paid_at) VALUES ($1,$2,25000,216,'paid',now()) RETURNING id`, [user, plan])).rows[0].id
  const rules = { ...normalizeRules(configuration), conduct: {}, free }
  const c = (await pool.query(`INSERT INTO openfund_challenges (user_id, challenge_plan_id, status, account_size_usd, stage, rules_snapshot, purchase_order_id)
    VALUES ($1,$2,'created',25000,1,$3,$4) RETURNING *`, [user, plan, JSON.stringify(rules), order])).rows[0]
  const db = await pool.connect()
  try { await db.query('BEGIN'); await new ChallengeService(pool).startTx(db, c); await db.query('COMMIT') } finally { db.release() }
  return { user, challenge: c.id, order, account: (await pool.query('SELECT demo_account_id FROM openfund_challenges WHERE id=$1', [c.id])).rows[0].demo_account_id }
}
const states = async account => (await pool.query(`SELECT * FROM chain_records WHERE kind='account' AND payload->>'accountId'=$1 ORDER BY id`, [account])).rows
const accountRow = async id => (await pool.query('SELECT balance, used_margin FROM demo_accounts WHERE id=$1', [id])).rows[0]

test('R11 provisioning, open, partial close, close and liquidation each queue the exact account state', DB, async () => {
  for (const free of [false, true]) {
    const f = await provision({ free }), sim = simulation()
    const first = (await states(f.account))[0]
    assert.deepEqual([first.challenge_id, first.payload.event, first.payload.amount, first.payload.balanceAfter, first.payload.usedMargin, first.payload.equity],
      [f.challenge, 'provision', '25000.0000000000', '25000.0000000000', '0.0000000000', '25000.0000000000'])
    const order = { market: 'EUR/USD', side: 'long', order_type: 'market', margin: 100, leverage: 50 }
    const check = async (event, count, unrealized) => {
      const rows = await states(f.account), p = rows.at(-1).payload, acc = await accountRow(f.account)
      assert.equal(rows.length, count); assert.equal(p.event, event)
      assert.equal(p.balanceAfter, acc.balance); assert.equal(p.usedMargin, acc.used_margin)
      if (unrealized != null) assert.ok(Math.abs(Number(p.equity) - Number(acc.balance) - unrealized) < 1e-6, `${event} equity ${p.equity}`)
      return p
    }
    const open = await sim.engine.submitOrder(f.user, order, randomUUID(), f.account)
    assert.equal(open.ok, true, open.reason)
    assert.equal((await check('open', 2, 0)).positionId, open.position.id)
    sim.marks.set('EUR/USD', 1.102)
    await sim.engine.closePosition(f.user, open.position.id, { fraction: '0.5', idempotencyKey: randomUUID() })
    const left = Number((await pool.query('SELECT quantity FROM trading_positions WHERE id=$1', [open.position.id])).rows[0].quantity)
    await check('partial_close', 3, left * 0.002)
    await sim.engine.closePosition(f.user, open.position.id, { idempotencyKey: randomUUID() })
    await check('close', 4, 0)
    const risky = await sim.engine.submitOrder(f.user, order, randomUUID(), f.account)
    assert.equal(risky.ok, true, risky.reason)
    sim.marks.set('EUR/USD', 1.08)
    sim.engine.running = true; await sim.engine.loop(); sim.engine.running = false; await sim.engine.stop()
    assert.equal((await pool.query('SELECT status FROM trading_positions WHERE id=$1', [risky.position.id])).rows[0].status, 'liquidated')
    await check('liquidation', 6, 0)
    assert.equal(new Set((await states(f.account)).map(r => r.record_key)).size, 6)
  }
})

test('R12 equity is recorded as unknown when an open position has no fresh mark', DB, async () => {
  const f = await provision(), sim = simulation()
  const order = market => ({ market, side: 'long', order_type: 'market', margin: 100, leverage: 10 })
  const a = await sim.engine.submitOrder(f.user, order('EUR/USD'), randomUUID(), f.account)
  await sim.engine.submitOrder(f.user, order('GBP/USD'), randomUUID(), f.account)
  sim.stale.add('GBP/USD')
  await sim.engine.closePosition(f.user, a.position.id, { idempotencyKey: randomUUID() })
  const last = (await states(f.account)).at(-1)
  assert.equal(last.payload.event, 'close'); assert.equal(last.payload.equity, null)
  assert.equal(accountArgs(last)[0].equityKnown, false)
  await sim.engine.stop()
})

test('R13 the record commits or rolls back with its cause, and no balance change escapes', DB, async () => {
  const f = await provision(), before = (await states(f.account)).length
  const db = await pool.connect()
  try {
    await db.query('BEGIN')
    await db.query('UPDATE demo_accounts SET balance=balance-1 WHERE id=$1', [f.account])
    await db.query(`INSERT INTO trading_ledger (account_id,user_id,event,amount,balance_after) VALUES ($1,$2,'reward_withdrawal',-1,24999)`, [f.account, f.user])
    await db.query('ROLLBACK')
    assert.equal((await states(f.account)).length, before, 'a rolled-back change leaves no record')
    await db.query('BEGIN')
    await db.query('UPDATE demo_accounts SET balance=balance-10 WHERE id=$1', [f.account])
    await db.query('UPDATE demo_accounts SET balance=balance+3, used_margin=5 WHERE id=$1', [f.account])
    await db.query('COMMIT')
  } finally { db.release() }
  const rows = await states(f.account)
  assert.equal(rows.length, before + 1, 'one adjustment for the transaction, with its final state')
  assert.deepEqual([rows.at(-1).payload.event, rows.at(-1).payload.balanceAfter, rows.at(-1).payload.usedMargin], ['adjustment', '24993.0000000000', '5.0000000000'])
  await pool.query('UPDATE demo_accounts SET updated_at=now() WHERE id=$1', [f.account])
  assert.equal((await states(f.account)).length, before + 1)
  const g = await fixture({ controlled: true })
  await pool.query('UPDATE demo_accounts SET balance=balance-1 WHERE id=$1', [g.account])
  await pool.query(`INSERT INTO trading_ledger (account_id,user_id,event,amount,balance_after) VALUES ($1,$2,'close',-1,24999)`, [g.account, g.user.id])
  assert.equal((await states(g.account)).length, 0, 'controlled acceptance accounts are never recorded')
})

const full = { ...cfg, imageAddress: '0x' + '3'.repeat(40), accountAddress: '0x' + '4'.repeat(40) }
/* the write-once semantics of the contracts: a repeated id or token is a no-op */
function contractChain() {
  const ids = new Set(), sent = []
  let n = 0
  return { sent, count: () => ids.size, clients: { operator: '0x' + '9'.repeat(40),
    wallet: { writeContract: async call => { sent.push(call); ids.add(`${call.address}:${call.functionName === 'record' ? call.args[0].recordId : call.args[call.functionName === 'issue' ? 1 : 0]}`); return '0x' + (++n).toString(16).padStart(64, '0') } },
    public: { waitForTransactionReceipt: async () => ({ status: 'success', blockNumber: 1n }), getBalance: async () => 10n ** 17n } } }
}

test('R14 account and image rows wait for their address without delaying others; a retry duplicates nothing', DB, async () => {
  await pool.query(`UPDATE chain_records SET status='confirmed' WHERE status <> 'confirmed'`)
  const f = await provision(), chain = contractChain()
  await new ChainRecorder({ pool, config: cfg, clients: chain.clients, log: { warn() {}, error() {} } }).tick()
  assert.deepEqual((await records(f.challenge)).map(r => [r.kind, r.status]).sort(), [['account', 'pending'], ['certificate', 'confirmed']])
  const recorder = new ChainRecorder({ pool, config: full, clients: chain.clients, log: { warn() {}, error() {} } })
  assert.equal(await recorder.tick(), 1)
  assert.equal(chain.sent.at(-1).address, full.accountAddress)
  const count = chain.count()
  await pool.query(`UPDATE chain_records SET status='pending', next_attempt_at=now() WHERE challenge_id=$1`, [f.challenge])
  assert.equal(await recorder.tick(), 2, 'every record was sent again')
  assert.equal(chain.count(), count, 'recordCount unchanged')
  assert.equal((await recorder.status()).contracts.account, full.accountAddress)
})

test('R16 a certificate queued after many account rows is sent first; within a priority the order is kept', DB, async () => {
  await pool.query(`UPDATE chain_records SET status='confirmed' WHERE status <> 'confirmed'`)
  const first = await provision()
  const [template] = await states(first.account)
  /* a backlog of account records, as many trades leave behind */
  await pool.query(`INSERT INTO chain_records (record_key, kind, challenge_id, payload)
    SELECT 'backlog:' || g || ':' || $2, 'account', challenge_id, payload FROM chain_records, generate_series(1, 60) g WHERE id = $1`, [template.id, randomUUID()])
  const later = await provision()
  const queued = (await pool.query(`SELECT kind, id FROM chain_records WHERE status='pending' ORDER BY id`)).rows
  const certificates = queued.filter(r => r.kind === 'certificate').map(r => Number(r.id))
  assert.equal(certificates.length, 2)
  assert.ok(certificates[1] > Math.max(...queued.filter(r => r.kind === 'account').slice(0, -1).map(r => Number(r.id))), 'the later certificate is queued behind the backlog')
  const chain = contractChain()
  const recorder = new ChainRecorder({ pool, config: { ...full, batch: 10 }, clients: chain.clients, log: { warn() {}, error() {} } })
  assert.equal(await recorder.tick(), 10)
  assert.deepEqual(chain.sent.slice(0, 2).map(c => c.functionName), ['issue', 'issue'], 'both certificates go first, the later one included')
  const sentCertificates = (await pool.query(`SELECT challenge_id FROM chain_records WHERE kind='certificate' AND status='confirmed' AND challenge_id = ANY($1)`, [[first.challenge, later.challenge]])).rows
  assert.equal(sentCertificates.length, 2)
  const accounts = (await pool.query(`SELECT id FROM chain_records WHERE kind='account' AND status='confirmed' AND id >= $1 ORDER BY confirmed_at, id`, [queued[0].id])).rows.map(r => Number(r.id))
  assert.deepEqual(accounts, [...accounts].sort((x, y) => x - y), 'account records in id order')
  /* a failure releases exactly the unsent rest of the batch */
  let calls = 0
  const flaky = { ...chain.clients, wallet: { writeContract: async c => { if (++calls === 3) throw new Error('rpc unavailable'); return chain.clients.wallet.writeContract(c) } } }
  const r2 = new ChainRecorder({ pool, config: { ...full, batch: 10 }, clients: flaky, log: { warn() {}, error() {} } })
  assert.equal(await r2.tick(), 2)
  assert.equal((await pool.query(`SELECT count(*)::int n FROM chain_records WHERE status='sending'`)).rows[0].n, 0, 'nothing is left sending')
})

test('R15 the certificate image is stored at issuance, its hash is recorded, and tokenURI serves both', DB, async () => {
  const f = await provision(), origin = process.env.PUBLIC_ORIGIN
  process.env.PUBLIC_ORIGIN = 'https://openfi.cloud'
  await pool.query('INSERT INTO certificate_identities (user_id, display_name) VALUES ($1,$2)', [f.user, 'Synthetic Trader'])
  await Promise.all([syncCertificates(pool, f.user), syncCertificates(pool, f.user)])
  const cert = (await pool.query('SELECT * FROM certificates WHERE user_id=$1', [f.user])).rows
  assert.equal(cert.length, 1)
  const stored = (await pool.query('SELECT * FROM certificate_images WHERE serial=$1', [cert[0].serial])).rows
  assert.equal(stored.length, 1)
  const key = `cert:purchase:${f.order}`, hash = '0x' + createHash('sha256').update(stored[0].bytes).digest('hex')
  assert.equal(stored[0].sha256, hash)
  await assert.rejects(pool.query(`UPDATE certificate_images SET bytes='x' WHERE serial=$1`, [cert[0].serial]), 'the image of record is append-only')
  await syncCertificates(pool, f.user)
  assert.equal((await pool.query('SELECT 1 FROM chain_records WHERE record_key=$1', [`image:${key}`])).rowCount, 1)
  await pool.query(`UPDATE chain_records SET status='confirmed' WHERE challenge_id IS DISTINCT FROM $1`, [f.challenge])
  const chain = contractChain(), recorder = new ChainRecorder({ pool, config: full, clients: chain.clients, log: { warn() {}, error() {} } })
  await recorder.tick()
  const sent = chain.sent.find(c => c.functionName === 'recordImage')
  assert.deepEqual([sent.address, ...sent.args], [full.imageAddress, tokenIdOf(key), hash], 'the hash sent on chain is the hash of the stored bytes')
  const app = express(); app.use(chainRecordRoutes({ pool, recorder }))
  const server = app.listen(0, '127.0.0.1'); await new Promise(resolve => server.once('listening', resolve))
  try {
    const base = `http://127.0.0.1:${server.address().port}`, hex = '0x' + tokenIdOf(key).toString(16).padStart(64, '0')
    const metadata = await (await fetch(`${base}/chain/certificates/${hex}`)).json()
    assert.equal(metadata.image, `https://openfi.cloud/chain/certificates/${hex}/image.png`)
    assert.equal(metadata.image_data_hash, hash)
    const image = await fetch(base + new URL(metadata.image).pathname)
    assert.equal(image.headers.get('content-type'), 'image/png')
    assert.equal('0x' + createHash('sha256').update(Buffer.from(await image.arrayBuffer())).digest('hex'), metadata.image_data_hash)
    assert.equal((await fetch(`${base}/chain/certificates/0x${'0'.repeat(64)}/image.png`)).status, 404)
    await pool.query(`UPDATE certificates SET status='revoked', revoked_at=now() WHERE serial=$1`, [cert[0].serial])
    const revoked = await (await fetch(`${base}/chain/certificates/${hex}`)).json()
    assert.equal(revoked.image, undefined); assert.equal(revoked.image_data_hash, hash)
    assert.equal((await fetch(`${base}/chain/certificates/${hex}/image.png`)).status, 410, 'a revoked certificate no longer discloses its holder')
  } finally {
    server.closeAllConnections(); await new Promise(resolve => server.close(resolve))
    if (origin === undefined) delete process.env.PUBLIC_ORIGIN; else process.env.PUBLIC_ORIGIN = origin
  }
})
