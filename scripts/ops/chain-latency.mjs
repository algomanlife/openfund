#!/usr/bin/env node
/* OPS QUEUE-1 — read-only Arbitrum Sepolia latency measurement for the
 * chain-records worker. Sends no transaction and uses no key.
 *
 * 1. RPC round trips for the calls one record costs (chain id, nonce, fee
 *    estimate, gas estimate, block number, receipt lookup).
 * 2. Block interval at the head.
 * 3. Real per-record latency from the production operator's own history:
 *    the worker sends one record, waits for its receipt, then sends the next,
 *    so the time between the operator's consecutive transactions inside one
 *    pass is the real send-to-receipt cost of a record. Pass boundaries
 *    (gaps longer than the interval) are reported separately.
 *    Block timestamps have one-second resolution.
 *
 *   node scripts/ops/chain-latency.mjs [--status https://openfi.cloud/chain/status]
 *     [--rpc https://sepolia-rollup.arbitrum.io/rpc] [--samples 20] [--json]
 * Addresses come from the public /chain/status (or --operator/--contracts).
 */
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const requireBackend = createRequire(new URL('../../apps/backend/package.json', import.meta.url))
const { createPublicClient, http, defineChain, encodeFunctionData } = requireBackend('viem')
const { LEDGER_ABI } = await import('../../apps/backend/chain-records.js')

export function parseArgs(argv) {
  const o = { status: 'https://openfi.cloud/chain/status', rpc: 'https://sepolia-rollup.arbitrum.io/rpc', samples: 20, json: false, operator: null, contracts: null, maxBlocks: 3_000_000 }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--json') o.json = true
    else if (a === '--samples') o.samples = Math.max(3, Math.min(200, Number(argv[++i])))
    else if (a === '--max-blocks') o.maxBlocks = Math.max(1000, Number(argv[++i]))
    else if (a === '--contracts') o.contracts = argv[++i].split(',')
    else if (['--status', '--rpc', '--operator'].includes(a)) o[a.slice(2)] = argv[++i]
    else throw new Error(`unknown argument ${a}`)
  }
  for (const k of ['status', 'rpc']) if (new URL(o[k]).protocol !== 'https:') throw new Error(`${k} must be https`)
  return o
}

export const stats = xs => {
  const s = [...xs].sort((a, b) => a - b), q = p => s[Math.min(s.length - 1, Math.floor(p * s.length))]
  return s.length ? { n: s.length, min: s[0], p50: q(0.5), p90: q(0.9), max: s.at(-1), mean: Math.round(s.reduce((a, b) => a + b, 0) / s.length) } : { n: 0 }
}
const time = async fn => { const t = performance.now(); await fn(); return Math.round(performance.now() - t) }

/** Consecutive operator transactions (by nonce) → per-record gaps inside one pass and between passes. */
export function sequenceGaps(txs, intervalMs = 5000) {
  const sorted = [...txs].sort((a, b) => a.nonce - b.nonce)
  const within = [], between = []
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].nonce !== sorted[i - 1].nonce + 1) continue
    const gap = (sorted[i].timestamp - sorted[i - 1].timestamp) * 1000
    ;(gap < intervalMs ? within : between).push(gap)
  }
  return { within, between }
}

/** Records per minute of the sequential worker: batch per pass, latency per record, interval between passes. */
export const throughput = ({ batch, intervalMs, perRecordMs }) => Math.floor(60_000 * batch / (batch * perRecordMs + intervalMs))

export async function measure(o, fetchImpl = fetch) {
  const status = await (await fetchImpl(o.status, { headers: { accept: 'application/json' } })).json()
  const operator = o.operator || status.operator
  const contracts = o.contracts || Object.values(status.contracts || {}).filter(Boolean)
  const chain = defineChain({ id: 421614, name: 'Arbitrum Sepolia', nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: { default: { http: [o.rpc] } } })
  const client = createPublicClient({ chain, transport: http(o.rpc, { retryCount: 2 }) })
  const ledger = status.contracts?.ledger
  /* a representative trade record (never sent): only its gas is estimated */
  const z16 = '0x' + '0'.repeat(32), probe = { recordId: '0x' + 'f'.repeat(64), challengeId: z16, positionId: z16, parentPositionId: z16, action: 0, long: true,
    leverage: 1, at: 0n, market: 'EUR/USD', quantity: 0n, entryPrice: 0n, exitPrice: 0n, stopLoss: 0n, takeProfit: 0n, realizedPnl: 0n, exitReason: '' }
  /* 1. round trips */
  const rt = { chainId: [], nonce: [], fees: [], estimateGas: [], blockNumber: [], receipt: [] }
  const latest = await client.getBlockNumber()
  const sampleTx = (await client.getBlock({ blockNumber: latest, includeTransactions: false })).transactions[0]
  for (let i = 0; i < o.samples; i++) {
    rt.chainId.push(await time(() => client.getChainId()))
    rt.nonce.push(await time(() => client.getTransactionCount({ address: operator, blockTag: 'pending' })))
    rt.fees.push(await time(() => client.estimateFeesPerGas()))
    rt.estimateGas.push(await time(() => client.estimateGas({ account: operator, to: ledger || operator, data: ledger ? encodeFunctionData({ abi: LEDGER_ABI, functionName: 'record', args: [probe] }) : '0x' }).catch(() => null)))
    rt.blockNumber.push(await time(() => client.getBlockNumber()))
    if (sampleTx) rt.receipt.push(await time(() => client.getTransactionReceipt({ hash: sampleTx }).catch(() => null)))
  }
  /* 2. block interval */
  const head = await client.getBlock({ blockNumber: latest }), back = await client.getBlock({ blockNumber: latest - 1000n })
  const blockIntervalMs = Math.round(Number(head.timestamp - back.timestamp) * 1000 / 1000)
  /* 3. operator history from the contracts' logs, newest chunks first */
  const txs = new Map()
  let to = latest, chunk = 500_000n, scanned = 0n
  while (scanned < BigInt(o.maxBlocks) && to > 0n) {
    const from = to > chunk ? to - chunk + 1n : 0n
    let logs
    try { logs = await client.getLogs({ address: contracts, fromBlock: from, toBlock: to }) }
    catch { if (chunk > 10_000n) { chunk /= 2n; continue } throw new Error('getLogs refused') }
    for (const l of logs) txs.set(l.transactionHash, l.blockNumber)
    scanned += to - from + 1n; to = from - 1n
  }
  const detailed = []
  for (const [hash, blockNumber] of txs) {
    const tx = await client.getTransaction({ hash })
    if (operator && tx.from.toLowerCase() !== operator.toLowerCase()) continue
    const block = await client.getBlock({ blockNumber })
    detailed.push({ hash, nonce: tx.nonce, timestamp: Number(block.timestamp), blockNumber: Number(blockNumber) })
  }
  const gaps = sequenceGaps(detailed)
  return {
    at: new Date().toISOString(), rpc: new URL(o.rpc).host, operator, contracts, samples: o.samples,
    roundTripsMs: Object.fromEntries(Object.entries(rt).map(([k, v]) => [k, stats(v.filter(x => x != null))])),
    blockIntervalMs, scannedBlocks: Number(scanned), operatorTransactions: detailed.length,
    firstRecordAt: detailed.length ? new Date(Math.min(...detailed.map(d => d.timestamp)) * 1000).toISOString() : null,
    lastRecordAt: detailed.length ? new Date(Math.max(...detailed.map(d => d.timestamp)) * 1000).toISOString() : null,
    perRecordWithinPassMs: stats(gaps.within), betweenPassesMs: stats(gaps.between),
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const o = parseArgs(process.argv.slice(2))
  measure(o).then(r => console.log(JSON.stringify(r, null, 2))).catch(e => { console.error(`chain-latency: ${e.message}`); process.exitCode = 1 })
}
