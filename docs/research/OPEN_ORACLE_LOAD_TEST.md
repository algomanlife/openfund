# Open Oracle load test (2026-12-10)

Before/after measurements for [ADR 0083](../decisions/0083-open-oracle-quorum-outliers-and-load-review.md).
"Before" is `main` at `e7fefa2a`; "after" is `agent/claude/open-oracle-optimization`.
Both runs used the same harness, machine and settings, back to back. The numbers
are from fake providers on one laptop. They compare the two versions; they are
not production capacity figures.

## Method

- **Environment.** Apple M4 (darwin arm64, macOS 27.2.1), Node v26.13.0,
  PostgreSQL 18.7 (a disposable local cluster with a database named
  `oracle_load_test`, migrated with `node migrate.js`). No production or
  personal database was used.
- **Fake providers** (`apps/backend/scripts/oracle-load/providers.mjs`). They
  serve catalogs of live size: 490 Gains markets, 250 of them crypto, and 235
  joined to at least one other source. Each market follows a seeded random
  walk, so the true price is known. Each provider can be made slow, failing,
  frozen, lagging or biased.
- **Service harness** (`scripts/oracle-load/service.mjs`). Runs the production
  `OpenOracleService` in process. Each scenario runs for 20 s and records:
  - evaluation time (one `tick`);
  - event-loop delay;
  - the composite's error against the true price, in basis points;
  - availability of usable prices;
  - publish lag, from a provider snapshot to the composite that uses it;
  - heap, and fan-out to each source.
- **HTTP harness** (`scripts/oracle-load/http.mjs`). Starts `server.js` with
  `OPENFUND_ROLES=http,market-data`, with all provider traffic redirected to
  the fake providers.
  - Each route is loaded for 8 s by 32 concurrent clients. Every request
    carries a distinct `X-Forwarded-For` value, so the persistent rate limiter
    (unchanged) does not throttle the test.
  - A 500-client SSE test runs, plus bursts of 200 concurrent identical venue
    reads.

Reproduce from `apps/backend`:

```bash
node --expose-gc scripts/oracle-load/service.mjs --seconds 20 --out service.json
```

```bash
DATABASE_URL=postgresql://USER@127.0.0.1:PORT/oracle_load_test node scripts/oracle-load/http.mjs --seconds 8 --out http.json
```

Set `ORACLE_ROOT=/path/to/other/checkout` to run another checkout's code with
the same harness. The HTTP harness refuses a database whose name does not
contain `test`, `audit` or `ci`.

## Service: evaluation, accuracy and freshness

Tick and error are p50 / p99. Lag is p50.

| Scenario | Tick ms before | Tick ms after | Error bps before | Error bps after | Available before | Available after | Lag ms before | Lag ms after | Heap MB before | Heap MB after |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| normal | 64.0 / 68.3 | 18.0 / 22.6 | 1.94 / 6.52 | 1.70 / 5.59 | 100 % | 100 % | 767 | 178 | 28.9 | 21.5 |
| Lighter answers after 8 s | 65.9 / 67.9 | 17.8 / 32.1 | 1.93 / 6.53 | 1.73 / 5.95 | 100 % | 100 % | 716 | 157 | 39.1 | 22.1 |
| Hyperliquid failing | 38.7 / 66.8 | 16.5 / 21.0 | 1.82 / 6.04 | 1.46 / 4.99 | 100 % | 100 % | 633 | 19 | 48.6 | 21.8 |
| dYdX 8 % off on 40 markets | 67.7 / 71.5 | 17.7 / 19.8 | 1.78 / 5.98 | 1.50 / 5.13 | 84.4 % | 96.4 % | 629 | 22 | 58.8 | 22.2 |
| Lighter frozen | 71.8 / 75.1 | 16.6 / 20.1 | 1.93 / 6.71 | 1.59 / 5.62 | 100 % | 100 % | 613 | 107 | 62.2 | 22.3 |
| dYdX lagging 15 s | 78.7 / 82.5 | 17.1 / 20.4 | 1.91 / 7.05 | 1.84 / 7.04 | 100 % | 100 % | 584 | 110 | 65.9 | 21.6 |
| normal again | 81.9 / 88.9 | 16.2 / 20.8 | 1.57 / 5.88 | 1.46 / 5.47 | 100 % | 100 % | 550 | 98 | 68.3 | 21.9 |

- **Evaluation.** The pass is ~4× faster. Before, it slowed from 64 to 82 ms
  as the heap grew from 29 to 68 MB (engine queues held provider payloads).
  After, it stays at 16–18 ms with a flat heap of ~22 MB.
- **Outlier.** With dYdX 8 % off on 40 markets, before: all 40 markets were
  `DIVERGENT`. After: they are priced from the agreeing sources. The
  remaining 3.6 % are markets with only three sources, which stay
  `DIVERGENT` by design.
- **Error.** The error against the true price is slightly lower in every
  scenario. GAACP-v2 outputs are unchanged (golden test). The difference
  comes from fresher inputs (event-driven evaluation) and from excluding the
  biased source.
- **Lag.** A snapshot reaches the composite in 19–178 ms (median) instead of
  550–767 ms.
- **Fan-out.** Requests to each source are unchanged: Hyperliquid 21, GMX 30,
  dYdX 21 and Lighter 12 requests per minute. Polling was not changed.
- **Variance.** An earlier pair of runs on the same machine measured a
  ~90 ms tick before and ~18 ms after. Compare the pairs, not runs across
  sessions.

## HTTP: public routes

8 s per route, 32 concurrent clients. Latency is p50 / p99.

| Route | Before req/s | After req/s | Before ms | After ms |
| --- | --- | --- | --- | --- |
| `/version` (control) | 13,839 | 18,452 | 1.5 / 9.3 | 1.5 / 4.7 |
| `/api/oracle/prices` (all 490 markets) | 3,586 | 8,754 | 7.9 / 40.3 | 3.2 / 7.9 |
| `/api/oracle/prices/BTC-USD` | 14,815 | 16,188 | 1.7 / 5.3 | 1.7 / 4.8 |
| `/api/oracle/status` | 13,055 | 12,820 | 2.1 / 4.7 | 2.3 / 5.4 |
| `/api/oracle/overview` | 5,363 | 5,078 | 5.4 / 10.9 | 5.8 / 12.4 |
| candles, warm | 16,501 | 16,330 | 1.3 / 3.8 | 1.7 / 5.0 |
| book, warm | 17,257 | 17,015 | 1.5 / 4.3 | 1.7 / 4.6 |
| prices, Lighter slow and Hyperliquid failing | 4,064 | 8,600 | 7.1 / 18.6 | 3.2 / 8.9 |

- **Price list.** `/api/oracle/prices` is now serialized once per
  evaluation, which gives 2.4× the throughput and one fifth of the p99
  latency.
- **Other routes.** The rest are within run-to-run noise. The control route
  `/version` also moved, by 33 %, which shows how much the machine varied
  between runs. An earlier pair of runs measured 4,346 → 10,322 req/s for
  `/api/oracle/prices`.

## HTTP: stream and venue reads

| Test | Before | After |
| --- | --- | --- |
| 500 SSE clients | 500 closed by the server at the first update; 0 events delivered | 0 closed; 1 `prices` event per second per client, 77.7 KB/s per client; delivery lag p50 614 ms, p99 774 ms |
| 200 concurrent identical cold candle reads | 50 venue requests, 4,038 ms | 1 venue request, 36 ms |
| 200 concurrent reads while the venue hangs 12 s | 200 venue requests | 1 venue request |
| Venue failing (503), 8 s load | 7,991 req/s, **7,991 venue requests/s**, server RSS 554 MB | 15,145 req/s, **0.6 venue requests/s**, server RSS 287 MB |
| Warm book reads | 20.1 venue requests/s | 1 venue request/s |

- **Stream delivery lag.** The lag is the time from the server's evaluation
  to the client receiving the event. Most of it is the one-second coalescing
  window.
- **Stream volume.** 77.7 KB/s per client is the cost of 490 markets whose
  price changes every second. Compressing or thinning the stream is a
  follow-up.
- **Market modes.** `/api/oracle/status` reports the same modes before and
  after at start and again 15 s after the providers recover: 140 multi, 70
  triple, 25 dual and 255 single source. They differ only while the providers
  are degraded:
  - Before: an 8 s-late Lighter answer was dated when it arrived. It still
    counted as fresh (40 multi, 110 triple, 85 dual).
  - After: the answer is dated when the request was sent. It is 8 s old and
    drops out (80 triple, 140 dual, 270 single source).

  This is the intended effect of request-time dating (ADR 0083, decision 4).

## Not measured

- **Live providers.** Their latency, rate limits and real disagreement were
  not used. A live acceptance window after release should record how often
  `quorum_outlier` and the spread bound fire.
- **Multi-process deployments.** The test ran one process with both roles.
- **Long runs.** Each scenario lasts 20 s (service) or 8 s (HTTP).
