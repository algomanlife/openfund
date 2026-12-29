# Openfund Economy

This is the evolving canonical reference for Openfund's economic principles and
decisions. It records **only business policies that have been approved**. Anything
discussed but not finalized is labelled **Proposed**, and planning figures are
labelled **Assumption**. Nothing in this file changes any financial execution logic.

**Authority.** Commercial, financial and treasury decisions belong to Openfund
company management. See [Governance authority](#governance-authority) and
[GOVERNANCE.md](GOVERNANCE.md).

## Status legend

| Label | Meaning |
|---|---|
| **Approved** | A policy decided by company management. |
| **Proposed** | Discussed, not final. It must not be implemented or advertised as active. |
| **Assumption** | A planning figure or scenario. It is not company performance. |
| **Definition** | A term as used in this document. |

## Business model

**Approved** (owner decision 2026-11-29, [ADR 0069](docs/decisions/0069-trader-performance-business-model.md)).
Openfund is a **trader-performance firm**, not a prop firm that earns from traders
failing. Its purpose is to measure traders fairly, find consistently profitable
strategies and connect them to larger, real capital through the
[Real Capital Program](#real-capital-program), so that trader and company both
profit. Failed evaluations are not the business. Challenge sales are a main revenue
source ([ADR 0091](docs/decisions/0091-revenue-sources-and-order.md)); the fee pays for
a fair test.

**Definition.** A challenge is a paid, simulated evaluation in which a trader trades
a simulated account under published rules. A trader who passes may enter simulated
funded trading and earn rewards defined by the rules. Rewards are obligations of the
company measured on simulated results. The Free Trial is a free, request-based
evaluation without rewards.

Simulated trader reward obligations and actual realized market profit are different
things and are never added together.

## Execution guarantee

**Approved policy; released in v0.9.4 on simulated accounts** ([ADR 0069](docs/decisions/0069-trader-performance-business-model.md)).
The guarantee covers every account: Free Trial, challenge, simulated funded and real capital.

| Guarantee | Meaning |
|---|---|
| Zero spread | Market orders open and close at the Open Oracle composite price, with no spread on either leg. |
| Zero slippage | A market order fills at the composite price the server holds when it accepts the order. A pending order fills at its target price. |
| Exact stop-loss and take-profit | A position closes at its stop-loss or take-profit level, even when the price gaps through it, including around high-impact news. |

On real-capital accounts the trader is credited at the guaranteed price. Any
difference from the venue's actual fill is an execution cost borne by Openfund and
reported on its own line.

The guarantee covers price only. It does not apply to:

- markets Open Oracle marks closed or blocked, where orders are refused;
- the published trading commission;
- funding or rollover fees;
- plan conduct rules, which decide whether a trade is allowed or counts.

The engine applies the guarantee since v0.9.4 (zero spread on every market,
pending orders and stops filled at their level, also on a gap). Before real capital
is allocated, the execution-cost reporting line must be recorded. Price-provider
outages halt execution instead of settling on a stale price (OPS N2). Feature
state is in [FEATURE_STATUS](docs/product/FEATURE_STATUS.md).

**Approved.** The trading commission is fixed, published in the Rulebook (§16) and
charged when a position opens and again when it closes. It is the only trading
charge. One schedule (`packages/openfund-commission`) drives both what orders are
charged and the published text:

- forex and metals: per lot — $5 on Standard and One-phase, $7 on Instant;
- energies and indices: no commission;
- crypto: 0.04% of notional (lots × contract size × price);
- markets with no FundingPips class, and positions on snapshots issued before
  FundingPips parity: the former percentage (BTC and ETH 0.035%, crypto 0.05%,
  forex 0.012%, other 0.06%).

## Revenue streams

**Owner direction** (2026-12-24, [ADR 0091](docs/decisions/0091-revenue-sources-and-order.md)).
The first two streams are the main ones. No figure, forecast or partner is implied.

| Stream | State |
|---|---|
| Main: challenge sales. The fees fund fair measurement, operations, rewards and reserves | Enabled on GLOBAL. |
| Main: high-volume copying of the best traders and strategies. Openfund's share of realized profit from real-capital trading | Not active. Requires the Real Capital Program. Trader and company profit-share tiers are pending decision. |
| In-app ads on the chart | Planned. Formats and prices are pending decision. |
| Copy trading of selected traders, in the user's own account | Planned. The fee is pending decision. |
| Bot services, as a percentage commission | Planned. Open Bot is a candidate for owner wallets only. The percentage is pending decision. |
| Trading commission | Implemented on simulated accounts. |
| Strategy and data licensing (B2B) | Not implemented. Requires trader consent. Attribution, anonymization and the trader's share of licensing income are pending decision. |

Marketing programs are acquisition costs, not revenue:

- the Openfund Premium League;
- Migration to Openfund;
- the airdrop;
- the Free Trial;
- ambassador commissions.

## Revenue

**Definition.**

| Term | Meaning |
|---|---|
| Gross sales | Price of challenges ordered and paid, before any deduction. |
| Discounts | Reductions granted at purchase through server-validated coupons ([Coupons](docs/payments/COUPONS.md)). The coupon engine is released and deployed (v0.9.4). Internal 100% test coupons are excluded from revenue and reported separately. Ambassador commission is computed on the net amount after discounts. |
| Refunds | Money returned to a customer, including chargebacks. |
| Commissions | Amounts owed to partners such as ambassadors. They are an acquisition cost, recorded as obligations. |
| Net collected revenue | Gross sales minus discounts minus refunds. |

The accounting treatment of these terms is subject to management and accountant
confirmation. Real revenue figures are published only from operational records;
see [docs/product/FEATURE_STATUS.md](docs/product/FEATURE_STATUS.md).

## Ambassador economics

**Approved.**

- Commission rate: **10%**.
- Applies to the referred customer's **first eligible purchase only**. Later purchases earn nothing.
- Commission is **recognized immediately after verified payment**.
- Ambassador approval is controlled by company management.

**Proposed.** A 20% customer referral discount was discussed as a marketing policy.
It is **not approved as a binding commercial rule and is not active.** Checkout logic
and prices are unchanged by this document.

## Coach economics

**Approved.**

- Coach share: **10%**, applied to **distributable realized net profit from eligible live trades**.
- Coach approval is independent of ambassador approval.

Because live trading is not enabled, no coach revenue exists today.

## Trader rewards

**Definition.** Trader rewards are obligations that arise from the published
evaluation and funded-simulation rules. They are measured on simulated account
results. They are not realized market profit, are not paid from market gains, and
must be reported separately from any realized profit of real-capital trading.

## Treasury

**Definition.** Treasury reporting distinguishes these quantities and never merges
them:

| Quantity | Meaning |
|---|---|
| Gross treasury assets | Everything held, before any deduction. |
| Outstanding obligations | Amounts owed, such as trader rewards and partner commissions. |
| Operational reserves | Amounts set aside by management for operations. |
| Risk reserves | Amounts set aside by management against losses. |
| Allocated capital | Capital already committed to real-market allocations. |
| Available allocatable capital | Gross assets minus obligations, reserves and allocated capital. |

Treasury balances are not governance data and are never writable from governance.

## Real Capital Program

**Approved.** The program threshold is **$500,000 of Available Allocatable Company
Capital**.

This is a company-level figure after obligations and reserves. It is not the gross
wallet balance, not gross sales and not a balance a trader must hold. Reaching the
threshold makes allocation possible; each allocation remains a separate management
decision.

## Governance authority

**Approved.** Commercial, financial and treasury decisions remain under Openfund
company management. This includes treasury, financial obligations, challenge pricing,
revenue model, ambassador commissions, coach financial compensation, marketing and
operating budgets, capital allocation, real trading capital, risk limits, trader
payouts, liquidity, financial settlements, commercial partnerships and legal and
security responsibilities.

The Community Council has **advisory influence only** on financial policy and no
unilateral financial authority. Community recommendations on these topics are
labelled "Advisory — Non-Binding". The governance system cannot transfer funds,
create obligations, change prices, rates, balances or risk limits, or execute
transactions. See [GOVERNANCE.md](GOVERNANCE.md) sections 8 and 14.

**Council NFT.** Entry to the council and voting require a Council NFT
([GOVERNANCE.md](GOVERNANCE.md) section 4.1). It carries no profit share and no claim
on the treasury. Its price and the treatment of sale proceeds are not decided, so it
is not part of the revenue model.

## Economic assumptions

Planning assumptions are not company performance. Examples:

- Sales projections, including hypothetical scenarios in the range of **$350K to $400K** of sales. These are scenarios for planning, **not actual or historical revenue**.
- Ambassador productivity.
- Industry payout ratios.
- Operational expenses.
- Marketing conversion scenarios.

No assumption is a forecast, a commitment or a statement of results.

## Decisions pending

| Item | State |
|---|---|
| 20% customer referral discount | Proposed, not active |
| Trader profit-share tiers for real-capital trading | Not approved in this document |
| Strategy and data licensing terms (consent, attribution, anonymization, trader share) | Pending decision ([ADR 0069](docs/decisions/0069-trader-performance-business-model.md)) |
| Execution-cost reporting line for real capital | To be recorded before any real capital is allocated |
| Whether a 100%-coupon order counts as a customer's "first eligible purchase" for ambassador commission | Pending decision; current behavior: any earlier paid order (including a free one) makes later purchases non-first |
| Treasury wallet, operational reserves and risk reserves | Management configuration still required |

## Implementation notes

The commission ledger (`referral_commissions`), treasury snapshots and the
live-funding control plane are merged into `main` (`apps/backend/schema.sql`). The
Growth Partner invite code still carries no commission; the Brand Ambassador program
is the only commission-bearing referral and is not production-active. Live trading
and real capital are not active, so no coach compensation or profit share exists.
This file describes approved policy, not what is deployed. Check the feature status
register for implementation state.

## Change history

Each future economic policy amendment adds a row with every column filled.

| Date recorded | Policy version | Decision owner | Reason | Effective date | Related document |
|---|---|---|---|---|---|
| 2026-11-09 | 0.1 | Openfund company management | Foundational structure; records ambassador commission 10%, first eligible purchase only, recognized after verified payment | Not recorded in source; management to set | [GOVERNANCE.md](GOVERNANCE.md) |
| 2026-11-09 | 0.1 | Openfund company management | Records coach share 10% of distributable realized net profit from eligible live trades | Not recorded in source; management to set | [GOVERNANCE.md](GOVERNANCE.md) |
| 2026-11-09 | 0.1 | Openfund company management | Records Real Capital Program threshold of $500,000 Available Allocatable Company Capital | Not recorded in source; management to set | [GOVERNANCE.md](GOVERNANCE.md) |
| 2026-11-09 | 0.1 | Openfund company management | Records that the 20% referral discount is proposed and not active | Not applicable | [GOVERNANCE.md](GOVERNANCE.md) |
| 2026-11-29 | 0.2 | Owner | Trader-performance business model; execution guarantee (zero spread, zero slippage, exact stop-loss and take-profit, all accounts); fixed commission; revenue streams (real-capital profit share, challenge fees and commission, B2B licensing); marketing programs are acquisition costs | Execution guarantee: when the engine change is released | [ADR 0069](docs/decisions/0069-trader-performance-business-model.md) |
