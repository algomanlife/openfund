# OPS N2 — price-provider outage

Main inspected: `2398736dba6f8385cbc4842b879166c5f7136c76`. The behaviour below was already implemented; this item
proves it end to end and records it. No engine change was needed.

## Rules (as implemented)

| Layer | Rule | Where |
| --- | --- | --- |
| Open Oracle composite | Gains, Hyperliquid and GMX each have their own age limit (9–30 s); the composite is executable only in `TRIPLE_SOURCE`, `DUAL_SOURCE` or `SINGLE_SOURCE` mode, not `stale`, with a price, and at most 5 s old. Diverging sources keep a valuation-only composite that is never executable. | `packages/open-oracle/src/service.mjs` `isUsable` |
| Engine | A mark is used only when fresh (≤ 5 s, not blocked, positive, not in the future) **and** the market is tradeable. | `trading-math.js` `freshMark`, `market-data.js` `tradeable` |
| Halt | New orders are rejected with `stale_price` (recorded, no position); manual close returns `409 stale_price`; SL/TP, liquidation, pending fills, holding-window closes and challenge settlement skip the position and retry on the next pass; equity, free margin and PnL read `null` with `valuation_status: stale`. Nothing is booked. | `engine.js` |
| Recovery | On the first fresh price, due exits run: stop-loss and take-profit fill **at their level** even when the market gapped through it (ADR 0069), liquidation and rule closes at the mark; pending orders fill only on the fresh price; each close is booked once. | `engine.js` `#autoExit`, `#fill` |
| Operator signal | `GET /admin/operations/metrics` reports `market_feed_stale` when no fresh mark for 60 s and `engine_loop_lag` when a pass is late. | `observability.js` |

One or two providers down therefore do **not** halt trading by themselves; all
providers down, a stale composite or diverging sources do.

## Verification

- `test/price-outage.test.mjs` (in `test:all`): 3 pass — outage (order rejected,
  close refused, SL and limit not executed although the last price crossed them,
  equity null, ledger unchanged); recovery after a gap (stop fills at 49 000 while
  the mark is 47 500, booked once, the limit order fills); composite modes.
- Existing: `audit.test.mjs` (stale marks never fabricate equity), `engine-rules`
  (fresh-mark policy), `open-oracle.test.mjs` (divergence, ageing out).
