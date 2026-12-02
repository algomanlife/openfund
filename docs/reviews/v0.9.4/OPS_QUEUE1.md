# OPS QUEUE-1 — chain-records pacing from a real latency measurement

Main inspected before changes: `1baefe20b284d4a10ce19c9cae7c670d2a7d018f`. #300 measured the drain only against a
fake chain (batch 10 / 5 s: 120 records/min at 0 ms, 60 at 500 ms, 30 at
1 500 ms) and proposed batch 50 / 1 s without applying it. Not applied on main.

## Real measurement (read-only, 2026-12-02T11:07:37.390Z)

`npm run ops:chain-latency` — no transaction, no key. Addresses from the public
`https://openfi.cloud/chain/status`; RPC `sepolia-rollup.arbitrum.io`.

**Per-record cost in production.** The worker sends one record, waits for its
receipt, then sends the next. The gap between the production operator's
consecutive transactions inside one pass is therefore the real send-to-receipt
cost, measured from Render Frankfurt. 29 operator
transactions on the certificate and ledger contracts
(2026-11-29T18:49:42.000Z → 2026-12-01T20:24:31.000Z), block timestamps at one-second
resolution:

| | n | min | p50 | p90 | max | mean |
| --- | --- | --- | --- | --- | --- | --- |
| per record inside a pass (ms) | 17 | 1000 | 2000 | 2000 | 2000 | 1529 |

No sample reached 4 s, so receipts were found by viem's first poll; the 4 s
default polling interval (viem's fallback for a chain without a block time —
the worker's `defineChain` sets none) only governs the tail.

**Round trips** from this workstation (20 samples each; Frankfurt is closer to the RPC):

| call | p50 ms | p90 ms |
| --- | --- | --- |
| chainId | 180 | 185 |
| nonce | 180 | 184 |
| fees | 185 | 207 |
| estimateGas | 191 | 197 |
| blockNumber | 0 | 176 |
| receipt | 180 | 195 |

**Block interval** at the head: 315 ms (1 000 blocks).

## Applied

| Setting | Before | After | Why |
| --- | --- | --- | --- |
| records per pass (`CHAIN_RECORDS_BATCH` default) | 10 | **50** | fewer pauses per record |
| pause between passes (`ChainRecorder#start`) | 5 s | **1 s** | the pause, not the chain, dominated at batch 10 |
| receipt polling | 4 s (viem default) | **500 ms** | measured block interval 315 ms; bounds the tail when the first poll misses |

`CHAIN_RECORDS_BATCH` still overrides the batch (capped at 50). Values live in
`CHAIN_RECORDS_DEFAULTS` (`apps/backend/chain-records.js`).

## Resulting rate

Real `ChainRecorder` on a disposable database, 100 round-trip trades (4 records
each: open trade, close trade, two account states), fake chain with the measured
2 000 ms per record, 120 s (`scripts/ops/chain-drain.mjs`):

| batch / pause | records per minute |
| --- | --- |
| 10 / 5 s (before) | **24** |
| 50 / 1 s (after) | **29** |

Model `60 000 × batch / (batch × cost + pause)`: at the measured mean 1 529 ms
the new pacing gives ~39/min (before: 30). **Ceiling:** records are sent one at a
time, so no batch or pause exceeds `60 000 / cost` ≈ 30–40 records/min ≈ **7–10
closed trades per minute**. With no sales cap, sustained activity above that
grows the queue; raising it needs pipelined sends with explicit nonce management
(not in this item).

## Verification

- `node --test scripts/ops/test/chain-latency.test.mjs` → 3 pass.
- `node --test --test-name-pattern="QUEUE-1|R3" apps/backend/test/chain-records.test.mjs` → 2 pass.
- Full backend suite (CI job mirrored locally): exit 0 on the second run; the first run had 8 `support.test.mjs` failures from its in-process server closing sockets under load (the file passes 14/14 alone, three times).

Owner: no action required; takes effect with the next deploy. O1 (image and
account contracts) adds `certificate_image` and `account` records to the same queue.
