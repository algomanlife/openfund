# ADR 0087 — Open Oracle: reviewed symbol aliases for forex and metals

- Status: Requested by the owner (2026-12-11: forex and metals such as gold
  have one source; Lighter and Hyperliquid list gold under other symbols, so
  match the symbols). Implemented on `agent/claude/oracle-symbol-aliases`.
  Not merged, released or deployed.
- Amends: [ADR 0080](0080-dydx-and-lighter-price-sources.md) (forex and
  commodities were never joined) and the equivalence rules of
  [ADR 0059](0059-open-oracle-pricing-service.md). Pricing rules
  ([ADR 0083](0083-open-oracle-quorum-outliers-and-load-review.md), GAACP-v3)
  are unchanged.

## Context

`buildEquivalences` joins a Gains market to another venue only through a
structural identity: the same crypto base ticker on a venue's USD perp,
confirmed by price. Forex, stocks, indices and commodities were never joined,
because a ticker match proves nothing there. Every Gains forex and metal
market (gold `XAU/USD`, `EUR/USD`, …) was therefore priced from Gains alone
(`SINGLE_SOURCE`) and could never reach the two-source tolerance or the
GAACP-v3 quorum.

Both venues do list these markets, under other names:

- Lighter lists active perps `XAU`, `XAG`, `XPT`, `XPD`, `XCU` and the pairs
  `EURUSD`, `GBPUSD`, `USDJPY`, `USDCHF`, `USDCAD`, `AUDUSD`, `NZDUSD`,
  `USDKRW` (`orderBookDetails`).
- Hyperliquid lists gold, silver, platinum, palladium, copper, EUR, GBP and JPY
  only on the `xyz` builder dex (`xyz:GOLD`, `xyz:SILVER`, `xyz:PLATINUM`,
  `xyz:PALLADIUM`, `xyz:COPPER`, `xyz:EUR`, `xyz:GBP`, `xyz:JPY`). The main
  dex has only `PAXG`. The service polled the main dex only. The other builder
  dexes (`flx`, `km`, `cash`, `mkts`, `hyna`, `io`, `vntl`) list these
  markets only as delisted.
- dYdX lists only `PAXG-USD`.

## Decision

1. **A reviewed alias table, not ticker matching.** `SYMBOL_ALIASES` in
   `packages/open-oracle/src/equivalence.mjs` names, per Gains market, the one
   Lighter symbol and the one Hyperliquid builder-dex coin that track the same
   spot underlying in the same orientation:

   | Gains | Lighter | Hyperliquid |
   | --- | --- | --- |
   | `XAU/USD` | `XAU` | `xyz:GOLD` |
   | `XAG/USD` | `XAG` | `xyz:SILVER` |
   | `XPT/USD` | `XPT` | `xyz:PLATINUM` |
   | `XPD/USD` | `XPD` | `xyz:PALLADIUM` |
   | `HG/USD` | `XCU` | `xyz:COPPER` |
   | `EUR/USD` | `EURUSD` | `xyz:EUR` |
   | `GBP/USD` | `GBPUSD` | `xyz:GBP` |
   | `USD/JPY` | `USDJPY` | `xyz:JPY` (yen per dollar) |
   | `USD/CHF` | `USDCHF` | — |
   | `USD/CAD` | `USDCAD` | — |
   | `AUD/USD` | `AUDUSD` | — |
   | `NZD/USD` | `NZDUSD` | — |
   | `USD/KRW` | `USDKRW` | — |

   The table is the identity claim; a change to it is a reviewed code change.
2. **Every alias is still confirmed.** A member joins only when it is listed
   (Lighter: active, not frozen, verified perp; Hyperliquid: not delisted on
   the named dex), its symbol is unique on its venue (`ambiguous_unit`
   otherwise), and its price is within **3 %** (log distance) of the Gains
   price at build time (`price_unconfirmed` otherwise). The crypto joins keep
   their 10 % bound. A missing alias is reported as `alias_not_listed`.
   A member keeps its own unit and quote labels in the rule (`sourceUnit`,
   `sourceQuote`), and the registry accepts it only under those labels.
3. **Excluded.** Tokenized or wrapped gold (`PAXG`, `XAUT`) carries its own
   premium and issuer risk and is not the spot price. Energy futures
   (`NATGAS`, `WTI`, `BRENT`) are not aliased: venues track different
   contract months (Lighter and Hyperliquid natural gas were 12 % from Gains
   on 2026-12-11). Stocks and indices stay unjoined.
4. **One more Hyperliquid request.** The adapter takes `builderDexs`, a list
   of builder dexes to poll. The backend passes `aliasBuilderDexs()` (only
   `xyz`). This is one more `metaAndAssetCtxs` request per 3 s poll: about 800
   request weight per minute instead of 400, under Hyperliquid's documented
   1,200 per minute per IP. A failing builder dex is recorded as an adapter
   error and never costs the main-dex snapshot.

## Consequences

- Live check (2026-12-11, public endpoints, no database): with the real
  adapters, `XAU/USD`, `XAG/USD`, `XPT/USD`, `XPD/USD`, `HG/USD`, `EUR/USD`,
  `GBP/USD` and `USD/JPY` were `TRIPLE_SOURCE` (Gains, Hyperliquid, Lighter);
  `USD/CHF`, `USD/CAD`, `AUD/USD`, `NZD/USD` and `USD/KRW` were
  `DUAL_SOURCE`. No alias was rejected. `/api/oracle/status` keeps its shape;
  `joinedMarkets`, `members` and `modes` count the new joins.
- Gains closes forex and metals outside its market hours while Lighter and
  Hyperliquid trade around the clock. The market session still comes from
  Gains. A weekend gap larger than 3 % at a rebuild leaves that member out
  until the next rebuild (every 10 minutes).
- Copper is a futures-referenced market on every venue; all three agreed
  within 0.1 % on 2026-12-11. A contract roll that moves one venue more than
  5 % from the others makes the market `DIVERGENT` (GAACP-v3), never a
  midpoint price.
- Rollback: pass `aliases: {}` to `buildEquivalences` (or empty
  `SYMBOL_ALIASES`) and drop `builderDexs` from the backend adapter. No other
  price changes.
- Not verified: behaviour over a weekend close and a live acceptance window
  after release.
