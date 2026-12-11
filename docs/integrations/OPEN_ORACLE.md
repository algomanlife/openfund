# Open Oracle integration contract

## Scope and acceptance state

Open Oracle is Openfund's independently developed multi-source market-data
aggregation and composite reference-price discovery protocol. It calculates
normalized, quality-adjusted reference prices, native candlesticks and audit
history from eligible provider observations. Since [ADR 0059](../decisions/0059-open-oracle-pricing-service.md) it is
also the **Openfund pricing service**: the backend `market-data` role runs it,
the demo engine executes on its usable composites and the public
`/api/oracle/*` API serves them (see [Pricing service](#pricing-service)).
The research protocol below keeps its own defaults and acceptance limits.
Remote CI has verified public inventory, nonempty reference observations and
provider history for Gains, Hyperliquid and GMX, and a live service acceptance window.
dYdX and Lighter joined the pricing service in [ADR 0080](../decisions/0080-dydx-and-lighter-price-sources.md);
their public endpoints and joins were checked locally, not yet in a remote acceptance window.

The Hyperliquid footprint analytics path and the separate dormant Solidity
`openfund-protocol` package are unchanged.

## Provider interfaces and semantics

| Adapter | Discovery | Price | History | Timestamp and acceptance limits |
| --- | --- | --- | --- | --- |
| Gains | `GET https://api.gains.trade/v1/arbitrum/markets` | `GET /prices`, `index` only; preserve `mark` separately | `/markets/{dashed-symbol}/candles?interval=...&from=...&to=...` | `updatedAt`; public discovery, reference observations and provider history verified in the linked capture |
| Hyperliquid | `POST https://api.hyperliquid.xyz/info`: `perpDexs`, `metaAndAssetCtxs` for every discovered dex, `spotMeta` | `metaAndAssetCtxs.oraclePx`; preserve `markPx`, `midPx`, funding, OI and source notional volume | `candleSnapshot`; trade OHLC stays provider-reference | Context snapshots have no documented per-price timestamp; receipt time is labelled and default-ineligible |
| dYdX | `GET https://indexer.dydx.trade/v4/perpetualMarkets` (v4 indexer) | `oraclePrice` of `ACTIVE` `BASE-USD` perpetuals; preserve 24 h volume, open interest and next funding rate | `/v4/candles/perpetualMarkets/{ticker}?resolution=...&fromISO=...&toISO=...` | No per-market event time; receipt time is labelled and accepted for this source only |
| Lighter | `GET https://mainnet.zklighter.elliot.ai/api/v1/orderBookDetails` | `index_price` of `active`, not frozen `perp` books; preserve mark, last trade, 24 h USDC volume and open interest | None (no public history adapter) | No per-market event time; receipt time is labelled and accepted for this source only |
| GMX | `GET https://{arbitrum,avalanche}-api.gmxinfra.io/tokens` and `/markets` | `GET https://{arbitrum,avalanche}.gmxapi.io/v1/prices/tickers`; midpoint of `minPrice` and `maxPrice`, divided by `10^30` per whole token | Oracle API `/prices/candles?tokenSymbol=...&period=...&limit=...` | `originTs` is the oldest snapshot price timestamp, used conservatively; public catalog/ticker/history payloads verified; conservative oldest-price timing retained |

GMX's whole-token API price encoding is distinct from its Oracle keeper's
per-unit contract encoding. The adapter deliberately does not interchange them.
Bounds are taken from the same response, token identity and timestamp. Reversed,
zero or malformed intervals are excluded and recorded diagnostically.
Gains missing reference indices never fall back to marks or last trades.

Initial transport is sequential, rate-bounded REST polling. Provider WebSocket
formats were inspected where available, but upstream WS conformance is not
claimed. The package's local subscription API uses SSE. Polling avoids invented
stream timestamp semantics, but does not establish production latency guarantees.

## Registry and source selection

The registry takes the union of every successfully discovered provider inventory,
including spot and synthetic entries that are not eligible reference inputs.
Discovery failures mark completeness false; unknown counts remain unknown.
All observed raw metadata is retained. Stablecoin quotes, wrapped assets,
contracts, synthetic units, sessions and builder dex identities stay separate
until an evidence-bearing equivalence rule establishes comparability.

An equivalence rule names `canonicalId`, `quoteAsset`, `unit`, `evidence` and
explicit `{source, sourceMarketId}` members. Both the quote and unit must match
source metadata. A member may declare an evidenced `sourceUnit` and positive
`priceMultiplier` to normalize contract/multiplier units into the canonical unit;
raw and normalized prices remain separately visible. No multiplier is inferred
from a ticker. A separate quote-conversion utility requires an independently
verified, event-time-valid conversion rate; no USD/stablecoin peg is assumed.
Default discovery does not invent cross-source equivalence based on ticker text.

| Eligible providers | Output |
| --- | --- |
| Gains only | `SINGLE_SOURCE`, Gains price and provenance |
| Hyperliquid only | `SINGLE_SOURCE`, Hyperliquid price and provenance |
| GMX only | `SINGLE_SOURCE`, GMX price and provenance |
| Gains + Hyperliquid | `DUAL_SOURCE`, renormalized quality weights, or `DIVERGENT` |
| Gains + GMX | `DUAL_SOURCE`, renormalized quality weights, or `DIVERGENT` |
| Hyperliquid + GMX | `DUAL_SOURCE`, renormalized quality weights, or `DIVERGENT` |
| All three | `TRIPLE_SOURCE`, robust independently calculated composite |
| Four or five (with dYdX and/or Lighter) | `MULTI_SOURCE` (GAACP-v2), the same robust median/MAD step over every eligible source |
| Three or more, one or two beyond 5 % (service, GAACP-v3) | The outliers are excluded as `quorum_outlier` when at least three other sources, a strict majority, agree within 2 %; otherwise `DIVERGENT` |
| Three or more that split by more than 5 % (service, GAACP-v3) | `DIVERGENT`; a market is never priced at a midpoint no source quotes |
| None | `UNAVAILABLE`, or last reference explicitly `STALE` |

Closed sessions produce `MARKET_CLOSED`. Two-source disagreement never proves
which provider is wrong. Any carried last reference has zero confidence and its
original reference timestamp. The baseline preference is not a correctness claim.

## Local API

| Route | Response |
| --- | --- |
| `GET /v1/markets` | Full registry, mappings and ambiguity |
| `GET /v1/markets/:id` | One canonical instrument |
| `GET /v1/prices` | Current evaluations and stale/unavailable states |
| `GET /v1/prices/:id` | One reference with every quality factor and weight |
| `GET /v1/candles/:id?timeframe=1m` | Native/reconstructed candle metadata and gaps |
| `GET /v1/sources` | Capabilities, inventory health and bounded error history |
| `GET /v1/health` | Local protocol health, last evaluation and input counters |
| `GET /v1/methodology` | Versioned experimental configuration |
| `GET /v1/stream` | SSE `price` and `candle` events |

Encode instrument IDs as URL components. The server accepts GET only, binds to
loopback, rejects foreign browser origins/hosts and disconnects slow SSE clients.
It exposes no signing, order, payment, account or admin operations.

## Pricing service

`OpenOracleService` (`src/service.mjs`) is the production form. The backend
(`apps/backend/open-oracle.js`, `market-data.js`) wires it as follows.

| Input | Transport | Price used | Age policy |
| --- | --- | --- | --- |
| Gains | The backend's existing Gains price socket (REST snapshot every 60 s) | `mark` | `updatedAt`; 30 s bound, 8 s half-life (last-change time) |
| Hyperliquid | `metaAndAssetCtxs`, main perp dex and the `xyz` builder dex (forex and metal aliases only, ADR 0087), every 3 s | `oraclePx` (thousand-unit `k` coins × 0.001) | request time, accepted for this source only; 9 s bound |
| GMX | Arbitrum `/v1/prices/tickers`, every 2 s | min/max midpoint, 30-decimal whole-token encoding | `originTs` (oldest price, conservative); 15 s bound |
| dYdX | v4 indexer `perpetualMarkets`, every 3 s (about 10 KB gzipped) | `oraclePrice` | request time, accepted for this source only; 9 s bound, 3 s half-life |
| Lighter | `orderBookDetails`, every 6 s (about 430 KB uncompressed per poll) | `index_price` (`1000`-prefixed tickers × 0.001) | request time, accepted for this source only; 15 s bound, 5 s half-life |

"Request time": a snapshot without a provider event time is dated when its
request was sent, not when the answer arrived, so a slow answer ages by its
own latency and loses weight instead of looking fresh (ADR 0083). The
observation still records its receipt time. Requests time out after 5 s
(Hyperliquid, GMX, dYdX) or 8 s (Lighter, the large catalog) with one retry;
a failing source backs off exponentially up to 60 s and never delays the
other sources, which poll in their own loops.

- **Market universe.** One composite per Gains market; Gains stays the
  catalog for symbols, sessions and specifications.
- **Equivalence.** `buildEquivalences` joins a Gains crypto/USD market with
  one Hyperliquid main-dex perp, one GMX Arbitrum token, one active dYdX
  `BASE-USD` perpetual and one active Lighter perp, each with a unique
  symbol (a duplicate symbol is rejected as `ambiguous_unit`), only when the member's normalized price is within 10 % (log
  distance) of the Gains price at build time. Forex and metal markets join
  only through the reviewed alias table `SYMBOL_ALIASES`
  ([ADR 0087](../decisions/0087-open-oracle-forex-and-metal-symbol-aliases.md)):
  for example `XAU/USD` with Lighter `XAU` and Hyperliquid `xyz:GOLD`, each
  member within 3 % of the Gains price. Tokenized gold (`PAXG`), energy
  futures, stocks, indices and stablecoins are never joined. Rules are rebuilt every
  10 minutes; the last composite survives a rebuild as the stale fallback.
- **Policy** (`SERVICE_CONFIG`, `openfund-service-3`, `GAACP-v3`,
  [ADR 0083](../decisions/0083-open-oracle-quorum-outliers-and-load-review.md)): weights
  Gains 0.4, Hyperliquid 0.3, GMX 0.3, dYdX 0.3, Lighter 0.3; alignment
  window 12 s; two-source tolerance 2 %; hard deviation 5 % for three or more
  sources.
  - **Aggregation.** Each source's weight is its base weight × freshness
    (half-life per source) × reliability (5-minute poll health) ×
    deviation. With three or more sources the deviation factor is a Huber
    weight on the log distance from the median, scaled by the median
    absolute deviation, so a source a little away from the others loses
    weight smoothly. The published price is the weighted mean of the
    remaining sources: it follows every source that agrees, and the median
    only decides which sources count.
  - **Outliers.** A source more than 5 % from the median is excluded as
    `quorum_outlier` when at least three other sources, a strict majority
    of those eligible, agree with one another within 2 %. It is also
    excluded when every other source carries independent evidence and
    agrees within 2 % (`independently_confirmed_outlier`, GAACP-v2).
    Otherwise the market is `DIVERGENT`.
  - **Agreement bound.** The sources a composite uses may not differ from
    one another by more than 5 %; a market split by more is `DIVERGENT`.
  - **Two sources** more than 2 % apart are `DIVERGENT`: two sources never
    prove which one is wrong.
  - **Three sources** that agree within 5 % give exactly the GAACP-v1 result,
    and one outlier among three still halts the market.
- **Evaluation schedule.** Every second (freshness and staleness advance
  with time) and also as soon as a provider snapshot arrives, at most once
  per 200 ms, so a new Hyperliquid, GMX, dYdX or Lighter price reaches the
  engine without waiting for the next periodic evaluation. Gains quotes
  arrive continuously and wait for the next evaluation.
- **Execution gate** (`isUsable`): `MULTI_SOURCE`, `TRIPLE_SOURCE`, `DUAL_SOURCE` or
  `SINGLE_SOURCE`, not stale, evaluated within 5 s. `DIVERGENT` and
  `MARKET_CLOSED` composites are kept for valuation but never executed,
  liquidated on or settled on; `STALE` and `UNAVAILABLE` age out.
- **Fallback.** `MARKET_PRICE_SOURCE=gains` restores Gains-only marks.

### Public API

Read-only, same origin, `Cache-Control: no-store`, rate limited. Records carry
composites and per-source contributions, never provider payloads.

| Route | Response |
| --- | --- |
| `GET /api/oracle/prices` | `{source, at, status, data: [{market, price, mode, confidence, stale, at, eligible, configured}]}` |
| `GET /api/oracle/prices/:market` | One composite with each source's normalized and raw price, age, eligibility, exclusion reason and weight (`BTC-USD` or `BTC%2FUSD`) |
| `GET /api/oracle/status` | Service health: modes, joined markets, members per source, poll and failure counts |
| `GET /api/oracle/stream` | SSE: one `snapshot` event, then `prices` events, at most one per second, with the latest composite of every market that changed since the previous event; 15 s heartbeat. A client whose connection falls behind skips events and receives a full `snapshot` once it catches up; a client blocked for 30 s is closed and reconnects |
| `GET /api/oracle/overview` | `{source, updated, stale, data: [{symbol, base, quote, group, isOpen, price, prevDay, change, dayVolume, openInterest, funding, maxLeverage}]}`: one row per catalog market; `price` is the composite (null while stale), `prevDay` and `dayVolume` (24 h USD notional) come from the joined sources' observations (`marketStats()`), open interest, funding and leverage caps from the Gains catalog. Cached 15 s; the Market Heatmap reads only this route |

Without a running service the routes answer `503 {"error":"oracle_unavailable"}`.
The price list is serialized once per evaluation and the stream once per
event, whatever the number of readers.

Market data (catalog, candles and the virtual order book). Rate limited, short
public caches, the upstream venue envelope `{data: …}` so the browser
adapters read it unchanged:

| Route | Response |
| --- | --- |
| `GET /api/oracle/markets` | The market catalog the service prices (symbol, group, leverage limits, fees, open state) |
| `GET /api/oracle/markets/:market/candles?interval=1m\|5m\|15m\|30m\|1h\|4h\|1d&from=&to=` | OHLC history (`BTC-USD`); the open candle closes at the current composite. Ranges up to 400 days; cached 15 s |
| `GET /api/oracle/markets/:market/book?levels=1..50` | The vault-based virtual order book; cached 1 s |
| `GET /api/oracle/markets/:market/trades?limit=1..100` | Executed trades; cached 2 s |

The server reads candles, book and trades from the venue feeds behind the
service (`oracleMarketData` in `apps/backend/open-oracle.js`). Concurrent
requests for the same key share one upstream request, and a failed upstream
read is remembered for 2 s, so an outage costs one venue request per key and
interval instead of one per visitor; at most 2,000 keys are cached. Only catalog
symbols and the listed intervals are accepted, so a request cannot reach any
other upstream path. A mirror region forwards these routes to
`OPEN_ORACLE_UPSTREAM`. Browsers never call a venue directly.

### Browser consumers

The shared adapter (`packages/openfund-gains-adapter`, mirrored to
`public/legacy/gains-adapter.js`), the website markets table
(`public/legacy/market.js`) and the terminal depth panel
(`public/legacy/market-depth.js`) read everything from the same origin:
prices from `/api/oracle/prices` and `/api/oracle/stream`, the catalog and
candles from `/api/oracle/markets…`, and the book and trades by polling
`/api/oracle/markets/:market/book|trades`. They read the venue API directly
only where the origin serves no Open Oracle (404), and report which source
is live (`priceSource()`; the Markets page shows it). Stale composites are
shown flagged and never print a chart bar. The chart provider is
`openoracle`; its legend, the depth panel and the terminal status bar show
the Open Oracle mark (a green "O") instead of venue logos.

Published Directus copy that still equals a retired default (the old
"prices from Gains" texts) is shown as the current default
(`apps/web-react/src/cms/retiredCopy.ts`); edited copy is never replaced.
A process without the market-data role can mirror another region with
`OPEN_ORACLE_UPSTREAM` (it follows that region's stream).

### Load test

`apps/backend/scripts/oracle-load/` measures the service and its routes
without the network: `providers.mjs` answers every provider endpoint the
adapters read with catalogs of live size and a known "true" price per
market, and can make one source slow, failing, frozen, lagging or wrong.

- `node --expose-gc scripts/oracle-load/service.mjs` runs the production
  service (`createOpenOracle`) in process and reports evaluation time,
  event-loop delay, error against the true price in basis points,
  availability, publish latency, requests per source and memory, for a
  healthy run and each degraded source.
- `DATABASE_URL=… node scripts/oracle-load/http.mjs` starts `server.js`
  (roles `http` and `market-data`) on an isolated test database (the name
  must contain `test`, `audit` or `ci`) and loads every `/api/oracle/*`
  route, 500 SSE clients and bursts of identical venue reads.

`ORACLE_ROOT=<another checkout>` measures another revision with the same
harness. The measurements behind ADR 0083 are in
[OPEN_ORACLE_LOAD_TEST.md](../research/OPEN_ORACLE_LOAD_TEST.md).

## History and future integration

`backfill` retains provider OHLC with source timestamps as `PROVIDER_REFERENCE`.
`replay` uses received-time order and as-of source selection.
`replayHistory` consumes recorded RAW/HEALTH/composite evaluation boundaries.
All output identifies algorithm, configuration and confidence versions.

The pricing service keeps no durable composite history yet (no history store
is attached in the backend). Chart history therefore remains provider
reference history; native composite candles are later work, as are session
calendars and per-category policies.

## Primary source references

- [Gains Trading API](https://docs.gains.trade/developer/trading-api/overview)
  and [existing repository integration](GAINS.md).
- [Hyperliquid perpetual info endpoints](https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/info-endpoint/perpetuals),
  [info endpoint](https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/info-endpoint),
  [rate limits](https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/rate-limits-and-user-limits).
- [GMX markets](https://docs.gmx.io/docs/api/rest-api/markets/),
  [GMX prices/history](https://docs.gmx.io/docs/api/rest-api/oracle-prices/),
  [whole-token ticker encoding](https://docs.gmx.io/docs/api/gmx-api/get-tickers/).

Documentation inspection is evidence of interface intent, not a successful
live request. Provider usage and redistribution rights remain unverified;
external publication is disabled, and the package is private.
