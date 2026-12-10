# ADR 0083 — Open Oracle: quorum outlier exclusion (GAACP-v3) and the load-test review

- Status: Requested by the owner (2026-12-10: review, load-test and optimize
  Open Oracle and its pricing). Implemented on
  `agent/claude/open-oracle-optimization`. Not merged, released or deployed;
  the pricing rule change needs the owner's review before merge.
- Amends: [ADR 0059](0059-open-oracle-pricing-service.md) (service evaluation
  and public stream) and [ADR 0080](0080-dydx-and-lighter-price-sources.md)
  (GAACP-v2 outlier rule, which named this decision as open).

## Context

The owner asked for a full review of Open Oracle: map it, load-test it,
reduce technical debt, and make the price more accurate and robust while it
stays explainable and tested. A load test was built for this review
(`apps/backend/scripts/oracle-load/`). It runs the production service against
fake providers with catalogs of live size and a known true price, and runs
`server.js` on an isolated PostgreSQL 18 test database. It found the following
(numbers are in [the load-test report](../research/OPEN_ORACLE_LOAD_TEST.md)):

1. **One wrong source halts the market.** Under GAACP-v2, a source more than
   5 % from the median is excluded only when every other source carries
   independent evidence. No adapter supplies that evidence, so one source 8 %
   off made each of its markets `DIVERGENT` (not executable). ADR 0080
   recorded this risk and left the fix to a separate owner decision.
2. **A split market is priced at a midpoint.** With four sources, two at 100
   and two at 109, every source is within 5 % of the median (104.5), so
   GAACP-v2 published about 104.5 as `MULTI_SOURCE`. No source quoted that
   price, while two sources 2 % apart are `DIVERGENT`.
3. **The SSE stream closed every client.** `/api/oracle/stream` destroyed a
   connection whenever `res.write()` returned `false`. Node returns `false`
   whenever a write exceeds the 16 KB socket buffer, and a full update is
   about 70 KB. Every client was therefore disconnected at its first update,
   and browsers reconnected every ~3 s to download the full snapshot again.
   In the load test, 500 of 500 streams were closed by the server.
4. **Evaluation blocked the API event loop for 64–82 ms every second.**
   `calculatePrice` recomputed the same logarithms many times (O(n³) per
   market for the pairwise peer check) and re-parsed every weight factor
   from its string form. The engine also re-scored source reliability for
   every market and re-sorted its queues on every input.
5. **Prices waited for the next evaluation.** A provider snapshot was
   published at the next 1 s tick (median 0.55–0.77 s later).
6. **Bursts and outages reached the venue once per visitor.** Concurrent
   identical candle, book or trade requests each called the venue (200 cold
   requests → about 50 venue requests). While the venue failed, every request
   called it again (about 8,000 venue requests/s in the test, one per
   request).
7. **Engine queues retained provider payloads.** Up to 256 inputs per market
   and source, each with its raw payload (about 3 KB per Lighter market).

## Decision

1. **GAACP-v3** (service configuration `openfund-service-3`; the research
   defaults keep GAACP-v2). Two rules, both configuration:
   - `outlierQuorum: 3` — among three or more eligible sources, the sources
     more than the hard deviation (5 %) from the median are excluded as
     `quorum_outlier` when the remaining sources:
     - are at least three;
     - are a strict majority of those eligible;
     - agree with one another within the two-source tolerance (2 %).

     Otherwise the market stays `DIVERGENT`. A lone outlier among three
     sources still halts the market: two sources never outvote a third.
   - `maxSpread: '0.05'` — the sources a composite uses may not differ from
     one another by more than 5 % (log distance), otherwise `DIVERGENT`.

   Everything else is unchanged: base weights, freshness half-lives, the
   Huber-weighted mean (the median only selects and down-weights sources),
   the two-source rule, the execution gate and the stale fallback.
2. **Source weighting stays as configured.** The base weights (Gains 0.4,
   every other source 0.3) are kept: no live accuracy data supports other
   values, and the calibration experiment
   ([calibration](../../packages/open-oracle/benchmarks/calibration.md)) says
   to keep the research defaults. Weights already adapt per evaluation through
   freshness, poll reliability and the Huber deviation factor.
3. **Median versus weighted mean.** The service keeps the robust weighted
   mean. With three or more sources, the median and the median absolute
   deviation decide each source's weight, and the mean of the agreeing
   sources is the price. A plain median ignores fresher or more reliable
   sources, and its value jumps from one source to another as their order
   changes.
4. **Freshness of receipt-time sources.** Hyperliquid, dYdX and Lighter
   publish no event time. Their snapshots are now dated when the request was
   sent, not when the answer arrived, so a slow answer ages by its own
   latency. Request timeouts follow each source's freshness bound: 5 s, and
   8 s for Lighter's ~430 KB catalog (it was 10 s for every source).
5. **Evaluation.** The service evaluates every second and also as soon as a
   provider snapshot arrives, at most once per 200 ms. The engine queues at
   most 8 lean inputs (no provider payload) per market and source. The latest
   payload stays in the source state for day statistics.
6. **Faster, identical arithmetic.** Logarithms are computed once per input
   and memoized with exponentials and parsed decimals in bounded tables. Weight
   factors stay exact integers. Frozen configurations are validated and
   parsed once. Reliability is scored once per source per evaluation. Queues
   use ordered insertion, the registry caches its sorted list and indexes its
   rules, and GMX prices are found through an address index. A golden test
   (`pricing-golden.test.mjs`, 160 seeded cases) proves every GAACP-v2 output
   is byte-identical to `main` before the change.
7. **Public stream.** One hub serves every `/api/oracle/stream` client:
   - each update is serialized once, and `prices` events go out at most once
     per second with the latest record of each changed market (the engine
     reads the service directly and is not throttled);
   - a client whose buffer is full skips events and receives one full
     `snapshot` after it drains;
   - a client blocked for 30 s, or buffering more than 4 MB, is closed.

   `GET /api/oracle/prices` is serialized once per evaluation.
8. **Venue reads.** Concurrent identical candle, book and trade reads share
   one upstream request, and a failed read is remembered for 2 s. The cache
   stays bounded at 2,000 keys.

## Consequences

- One wrong source among four or five no longer halts a market. In the load
  test, availability with one source 8 % off on 40 markets rose from 84 % to
  96 %. The rest are markets with three sources, which stay `DIVERGENT` by
  design.
- A split market is `DIVERGENT` instead of priced at a midpoint. This is
  stricter than GAACP-v2: a market whose sources sit up to 10 % apart, each
  within 5 % of the median, is no longer priced.
- Evaluation takes 16–18 ms instead of 64–82 ms per pass on the test machine,
  and the heap stays at ~22 MB instead of growing from 29 to 68 MB. With
  event-driven evaluation, the time from a provider snapshot to the composite
  is 19–178 ms (median) instead of 0.55–0.77 s.
- A failing venue receives about one request every two seconds instead of one
  per visitor request (0.6/s instead of ~8,000/s in the test).
- Browsers keep one stream instead of reconnecting every few seconds. Each
  open stream carries about one event per second, about 78 KB/s with the
  test's 490 changing markets. Compressing or thinning the stream is a
  follow-up.
- Rollback:
  - Set `outlierQuorum: 0` and drop `maxSpread` in `SERVICE_CONFIG` to return
    to GAACP-v2 pricing.
  - Pass `minEvaluateGapMs: Infinity` to disable event-driven evaluation.
  - Nothing else changes a price.
- Not verified: live provider behaviour under the new rules. The load test
  uses fake providers; a live acceptance window after release should record
  how often `quorum_outlier` and the spread bound fire.
