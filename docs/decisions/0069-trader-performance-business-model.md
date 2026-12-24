# ADR 0069 — Business model: a trader-performance firm with guaranteed execution

- Status: Accepted (owner decision, 2026-11-29). Execution guarantee:
  implemented in the trading engine (step 2 of *Delivery*, 2026-11-29); public
  copy changes to active with the next official release.
- Amended by: [ADR 0091](0091-revenue-sources-and-order.md) (2026-12-24), the
  revenue sources and their order.
- Supersedes: the business-model framing in [ECONOMY.md](../../ECONOMY.md) and
  [Business model](../economy/BUSINESS_MODEL.md) that named challenge sales as
  the primary revenue.

## Context

A conventional prop firm earns mainly from evaluation fees and benefits when
traders fail. Openfund does not want that incentive. The owner set out
the intended model on 2026-11-29:

- Openfund exists to find the best traders and strategies and to connect them
  to larger, real capital, so that the trader and the company both profit.
- Challenge sales and failed evaluations are not the business. A challenge is
  the entry to a fair measurement, not a product designed to be lost.
- Traders get better tools and execution: no spread, no slippage, and stops
  and targets that work as set. This also holds during news. Better execution means
  smaller avoidable losses, so the evaluation measures skill, not friction.
- Open Oracle, Openfund's price aggregation ([ADR 0059](0059-open-oracle-pricing-service.md)),
  is the price authority for this, and the terminal shows it.

At the time of this decision, the engine still applies a fixed spread on
entry and exit. For example, it is 0.005% for BTC and ETH, 0.02% for
commodities and 0.01% by default (`apps/backend/trading-math.js`
`spreadPct`). It closes stop-loss and take-profit at the mark observed when
the level is crossed, not at the level itself, so a price gap moves the fill.

## Decision

### 1. What Openfund is

Openfund is a **trader-performance firm**. Its core activity is to measure
traders fairly, identify consistently profitable strategies and allocate real
capital to them through [Live Market Access](../economy/LIVE_MARKET_ACCESS.md).
The trader and the company share the profit. Challenges, the Free Trial,
the terminal and the tools all serve that path.

### 2. Execution guarantee (all accounts)

The guarantee applies to every Openfund account:

- Free Trial;
- challenge (evaluation);
- simulated funded;
- accounts trading real capital through Live Market Access.

| Guarantee | Meaning |
| --- | --- |
| Zero spread | Market orders open and close at the Open Oracle composite price. No spread is added on entry or exit. |
| Zero slippage | A market order fills at the composite price the server holds when it accepts the order. A pending order fills at its target price. |
| Exact stop-loss and take-profit | When the price reaches a stop-loss or take-profit level, the position closes **at that level**. This also holds when the price gaps through it, including around high-impact news. |
| Same price everywhere | The fill price, the chart marker and the account ledger show the same number, from Open Oracle. |

On real-capital accounts the trader is credited at the guaranteed price. Any
difference between that price and the venue's actual fill is an **execution
cost borne by Openfund**. It is recorded on its own line and never charged to the
trader.

The guarantee covers price only. It does not cover:

- a market that Open Oracle marks as closed or blocked, because its sources
  diverge or it is outside trading hours. Orders are refused there, as today;
- the published trading commission (section 3);
- funding or rollover fees where a market has them;
- plan rules such as news-trading conduct rules. Those decide whether a
  trade is allowed or counts. They never move its fill price.

### 3. Commission

The trading commission stays. It is fixed, published per market group and
shown on every fill:

- BTC and ETH: 0.035% of notional;
- crypto: 0.05%;
- forex: 0.012%;
- other markets: 0.06%.

It is charged on open and on close, as today. The commission is the only
trading charge.

### 4. Revenue streams

| Stream | Status | Notes |
| --- | --- | --- |
| Openfund share of realized profit from real-capital trading | Approved direction; **not active** | The core business. Requires Live Market Access: verified capital above the $500,000 threshold, a real execution adapter, risk limits and management activation. The trader and company profit-share tiers are pending decision. |
| Challenge fees and trading commission | Challenge fees **enabled on GLOBAL**; commission implemented on simulated accounts | Fund the measurement: infrastructure, operations, trader rewards and reserves. Priced for fair execution, not for failure. |
| Strategy and data licensing (B2B) | Approved direction; **not implemented** | Licensing verified strategy performance, signals or aggregate data to firms and institutions. Terms are pending decision: trader consent, attribution, anonymization and the trader's share of licensing income. Nothing is licensed without the trader's consent. |

No revenue figure, forecast or partner is implied. Figures appear only from
operational records on the Transparency page.

### 5. Marketing programs (costs, not revenue)

These programs exist to acquire and qualify traders. Their cost is an
acquisition cost:

- [Openfund Premium League](0050-openfund-premium-league.md): a 30-day competition;
- Migration: funded elsewhere, start at the funded stage ([ADR 0051](0051-migration-to-openfund.md));
- the [airdrop](0067-airdrop-achievements.md): cash rewards for certificate achievements;
- the request-based [Free Trial](0062-request-based-free-trial.md);
- ambassador (IB) commissions ([PARTNER_PROGRAMS](../economy/PARTNER_PROGRAMS.md)).

### 6. What stays true

These existing rules are unchanged:

- Simulated accounts are simulated. Rewards on simulated funded accounts are
  company obligations under the plan rules.
- Gains transaction execution stays disabled until its gates pass.
- No token, no deposits, no promised returns.

## Delivery

1. **Documentation (this ADR's pull request).** Update these to the model and
   the policy:
   - ECONOMY, Business model and Live Market Access;
   - Mission and Strategy;
   - the whitepaper edition 1.1;
   - the Revenue Model, Live Market Access and Transparency pages;
   - the feature register.

   The guarantee is marked *approved policy, implementation planned* until
   step 2 ships.
2. **Engine (next pull request).** Make the guarantee code:
   - zero spread in `trading-math.js`;
   - stop-loss and take-profit closed at their levels in `engine.js`;
   - fills at the Open Oracle composite;
   - chart markers and the order ticket showing the guaranteed price;
   - tests for gaps and for news-time fills.

   The feature register moves to Completed only with that evidence. Accounts
   whose rule version was frozen at purchase keep their evaluation rules. The
   price-only change applies to all accounts once released, because it can
   only reduce what a trader pays.

   Implemented: `spreadPct` returns zero on every market; limit and stop
   orders fill at their target; stop-loss and take-profit close at their
   level, including gaps. Liquidation and plan-rule breaches still close at
   the mark, because they are risk events rather than trader-set levels. There
   is no news-specific path in the engine, so news-time gaps follow the same
   tested gap rule.
3. **Live Market Access.** Record the execution-cost line before any real
   capital is allocated.

## Consequences

- Public copy may say "zero spread, zero slippage, exact stop-loss and
  take-profit" only once step 2 is released. Until then it says *planned*.
- Execution cost on real capital becomes a reported company cost line on the
  Transparency page.
- Openfund takes on gap and news execution risk on real capital. Live Market
  Access risk limits must account for it before activation.
