# ADR 0091 — Revenue sources and their order

- Status: Requested by the owner (2026-12-24: the Revenue Model page must say
  clearly where income comes from). It is accepted when the owner merges it.
- Amends: section 4 (*Revenue streams*) of
  [ADR 0069](0069-trader-performance-business-model.md) and its statement that
  challenge sales are not the business. Everything else in ADR 0069 stands: the
  execution guarantee, the published commission, and no reliance on traders
  failing.

## Context

ADR 0069 named the share of real-capital profit as the core business and
described challenge fees as funding for the measurement. The owner now names
five sources and puts two of them first: challenge sales, and copying the
trades of the best traders and strategies at high volume.

## Decision

| Order | Source | How Openfund earns | State on 2026-12-24 |
| --- | --- | --- | --- |
| Main 1 | Challenge sales | The challenge fee, minus discounts and refunds | Live on GLOBAL |
| Main 2 | High-volume copying of the best traders and strategies | A share of the realized profit from copied trades on Openfund capital | Planned. This is the real-capital profit share of ADR 0069 under a clearer name. It needs [Live Market Access](../economy/LIVE_MARKET_ACCESS.md) and its gates. The split is pending |
| Supporting | In-app ads on the chart | Advertisers pay for a place on the chart | Planned. No code; formats and prices are pending |
| Supporting | Copy trading of selected traders | Users copy a selected trader in their own account; Openfund earns from the service | Planned. No code; the fee is pending |
| Supporting | Bot services | A commission, as a percentage | Planned. Open Bot is a candidate for owner wallets only and charges nothing; the percentage is pending |

The two copying sources are different. High-volume copying uses Openfund
capital. Copy trading uses the user's own capital.

The trading commission (Rulebook §16) and strategy and data licensing keep the
state recorded in [ECONOMY.md](../../ECONOMY.md#revenue-streams). They are not
headline sources on the page.

## Rules for public copy

- A source is shown as live only when the
  [feature register](../product/FEATURE_STATUS.md) records it as live.
- No rate, split, amount or forecast is published before it is decided.
- High-volume copying always says that copied trades can lose money and that no
  profit is promised.
- The challenge fee is described as payment for a fair test, never as income
  from failure.

## Consequences

- The Revenue Model page shows the five sources, their order and their state.
- The whitepaper keeps the wording of its published edition. Aligning it is a
  separate editorial revision.
- Chart ads, copy trading for users and a bot commission each need their own
  design, legal review and register entry before any work or advertising starts.
