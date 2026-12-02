/* OPS QUEUE-1: the read-only latency measurement's arithmetic. No network. */
import test from 'node:test'
import assert from 'node:assert/strict'
import { parseArgs, sequenceGaps, stats, throughput } from '../chain-latency.mjs'

test('consecutive operator nonces split into per-record gaps and pass boundaries', () => {
  const txs = [{ nonce: 3, timestamp: 100 }, { nonce: 1, timestamp: 97 }, { nonce: 2, timestamp: 99 }, { nonce: 4, timestamp: 400 }, { nonce: 6, timestamp: 401 }]
  assert.deepEqual(sequenceGaps(txs), { within: [2000, 1000], between: [300000] })
})

test('throughput of the sequential worker matches the drain measurement', () => {
  /* scripts/ops/chain-drain.mjs at 2 000 ms per record: 24 and 29 records per minute */
  assert.equal(throughput({ batch: 10, intervalMs: 5000, perRecordMs: 2000 }), 24)
  assert.equal(throughput({ batch: 50, intervalMs: 1000, perRecordMs: 2000 }), 29)
  assert.ok(throughput({ batch: 50, intervalMs: 1000, perRecordMs: 2000 }) < 60_000 / 2000, 'bounded by one record at a time')
})

test('stats and arguments', () => {
  assert.deepEqual(stats([3, 1, 2]), { n: 3, min: 1, p50: 2, p90: 3, max: 3, mean: 2 })
  assert.deepEqual(stats([]), { n: 0 })
  assert.throws(() => parseArgs(['--rpc', 'http://example.com']), /https/)
  assert.throws(() => parseArgs(['--key', 'x']), /unknown argument/)
  assert.equal(parseArgs(['--samples', '1000']).samples, 200)
})
