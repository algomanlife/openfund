# ADR 0080 — dYdX and Lighter as Open Oracle price sources (GAACP-v2)

- Status: Requested by the owner (2026-12-04); implemented, not yet released or deployed.
- Amends: [ADR 0059](0059-open-oracle-pricing-service.md) (three price inputs become five).

## Context

Open Oracle (ADR 0059) composed crypto prices from Gains, Hyperliquid and GMX.
The owner asked for two more public price sources: dYdX and Lighter. Both
publish an unauthenticated market list with a reference price for every
perpetual market:

- **dYdX v4 indexer:** `GET https://indexer.dydx.trade/v4/perpetualMarkets`.
  The response has an `oraclePrice` and a status per `BASE-USD` ticker (about
  10 KB gzipped). Candles are available at `/v4/candles/perpetualMarkets/{ticker}`.
- **Lighter:** `GET https://mainnet.zklighter.elliot.ai/api/v1/orderBookDetails`.
  The response has an `index_price`, a `mark_price` and a status per perp book.
  It is about 430 KB uncompressed. Lighter also lists stocks and FX, has
  duplicate symbols, and uses `1000`-prefixed tickers.

Neither source reports a per-market event time.

## Decision

1. **Adapters.** `DydxAdapter` and `LighterAdapter` in `packages/open-oracle`:
   - They read only those public endpoints.
   - They mark inactive, settled or frozen markets as unverified and never price them.
   - dYdX uses `oraclePrice`. Lighter uses `index_price`, never `mark_price`
     or `last_trade_price`; those stay as microstructure.
   - Lighter volume is labelled `24h_USDC_NOTIONAL`, so it is never added to USD volume.
2. **Joins.** `buildEquivalences` adds at most one active dYdX `BASE-USD`
   perpetual and one active Lighter perp to a Gains crypto/USD market. The same
   10 % price-confirmation rule applies. A duplicate symbol is rejected as
   `ambiguous_unit`, and `1000X` tickers use the multiplier 0.001. Forex,
   stocks, indices, commodities and stablecoins are still never joined
   (amended by [ADR 0087](0087-open-oracle-forex-and-metal-symbol-aliases.md):
   forex and metals join through a reviewed alias table).
3. **Timing.** Both sources use receipt timestamps, accepted for these sources only:
   - dYdX: polled every 3 s, 9 s bound, 3 s half-life;
   - Lighter: polled every 6 s, 15 s bound, 5 s half-life.

   Lighter's 6 s interval keeps inbound traffic to about 6 GB/day. Its
   WebSocket stream would carry about 70 KB/s.
4. **GAACP-v2.**
   - **Weights:** 0.3 each for dYdX and Lighter.
   - **Robust step:** the median/MAD step now runs for three or more eligible
     sources, and four or more publish `MULTI_SOURCE`, which `isUsable` accepts.
   - **Outliers:** a source more than 5 % from the median is excluded only
     when every other source carries independent evidence and agrees within
     the two-source tolerance. Otherwise the market is `DIVERGENT`, as in v1.
   - **Three sources** produce exactly the GAACP-v1 result (covered by a test).
   - **Versions:** the algorithm is `GAACP-v2` and the service configuration
     is `openfund-service-2`.
5. **Presentation.** dYdX and Lighter are named as Open Oracle price sources
   wherever the source list appears:
   - copy in all locales, with retired defaults registered;
   - the platform orbs;
   - Lighter is also listed in the footer.

   This does not indicate a commercial agreement, an endorsement, or any
   trading, routing or liquidity integration.

## Consequences

- More crypto markets reach four or five agreeing sources, so composites are
  harder to move with one feed.
- **Risk:** without independent evidence, any one of five sources that is
  more than 5 % away halts the market as `DIVERGENT`. With more sources this
  happens more often. A rule that excludes a lone outlier when four sources
  agree would need a separate owner decision.
- Lighter adds about 430 KB of inbound traffic per poll.
- If either endpoint fails, it only reduces the number of members; the
  remaining sources still price the market.
- Rollback: remove the two adapters from `apps/backend/open-oracle.js`.
  Composites then fall back to the original three sources with identical results.
