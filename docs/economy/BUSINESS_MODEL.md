# Business model and operations overview

This page is the startup-level summary of how Openfund works as a business and
a product. It consolidates facts maintained elsewhere and keeps four categories
apart:

- **Implemented**: present in the source code. Live only when `/version` and
  the [feature register](../product/FEATURE_STATUS.md) say so.
- **Approved policy**: decided by company management ([ECONOMY.md](../../ECONOMY.md)).
- **Proposed**: future functionality, not available.
- **Pending decision**: a business or governance decision has not been taken.

Pricing tables, the purchase and funded-account lifecycles, reward splits,
treasury allocation and partner programs are in
[business model in detail](BUSINESS_DETAIL.md).

It contains no revenue figures, market share, forecasts or legal-entity
details. None have been published, and none may be invented.

## What Openfund is

Openfund is a **trader-performance firm** ([ADR 0069](../decisions/0069-trader-performance-business-model.md)).
It measures traders fairly, finds consistently profitable strategies and connects
them to larger, real capital, so that trader and company share the profit. It is not
a prop firm that earns from traders failing. Challenges, the Free Trial, the terminal
and the tools all lead to that path, and execution is built so that a trader loses
nothing to friction:

- zero spread;
- zero slippage;
- stop-loss and take-profit filled exactly at their levels, including around news;
- Open Oracle as the single price authority.

This guarantee is approved policy and has applied in the simulated engine since
v0.9.4; the execution-cost line for real capital is still to be recorded (see
[ECONOMY.md](../../ECONOMY.md#execution-guarantee)).

## Company and product

Openfund is an early-stage trading-technology project. It offers a bilingual
website, a shared trading terminal, server-side simulated Prop trading with
challenge evaluation, and read-only Perpetual account review on Gains Network
(Arbitrum One). See [Product overview](../product/OVERVIEW.md) and the
[architecture](../architecture/ARCHITECTURE.md).

## Revenue streams

The first two are the main sources; the order is the owner's
([ADR 0091](../decisions/0091-revenue-sources-and-order.md)).

| Stream | Category | Notes |
| --- | --- | --- |
| Prop challenge sales (evaluation fees, **main source 1**) | Implemented; **enabled on GLOBAL** (verified 2026-11-18), not offered in IRAN; no genuine production purchase recorded yet | Funds fair measurement, operations, rewards and reserves; not designed to profit from failure. Server-priced orders, coupons, multi-chain DePay checkout with on-chain verification ([lifecycle](../payments/ORDER_LIFECYCLE.md)). GLOBAL reports `paymentsEnabled: true` with DePay on seven chains and manual transfer ([status](../status/README.md)) |
| High-volume copying of the best traders and strategies: Openfund share of distributable live-trading profit (**main source 2**) | Implemented control plane, **not active** | Real capital allocated to the strongest traders and strategies. Requires Live Market Access, verified capital above the $500,000 threshold and a real execution adapter (none enabled). Profit-share tiers are pending decision |
| In-app ads on the chart | Planned; **not implemented** | Formats and prices are pending decision |
| Copy trading of selected traders | Planned; **not implemented** | Users copy a selected trader in their own account; the fee is pending decision |
| Bot services | Planned | A percentage commission. Open Bot is a candidate for owner wallets only and charges nothing; the percentage is pending decision |
| Trading commission | Implemented on simulated accounts | Rulebook §16, charged on open and close: per lot on forex and metals ($5 Standard and One-phase, $7 Instant), none on energies and indices, 0.04% on crypto; the only trading charge |
| Strategy and data licensing (B2B) | Approved direction; **not implemented** | Verified strategies, signals or aggregate data for firms and institutions. Only with the trader's consent. Attribution, anonymization and the trader's share are pending decision |
| Subscriptions, protocol fees | Not planned | Not implemented |

## Marketing programs (acquisition costs)

| Program | Purpose | State |
| --- | --- | --- |
| Openfund Premium League | 30-day competition in analysis and risk | [ADR 0050](../decisions/0050-openfund-premium-league.md) |
| Migration to Openfund | Funded elsewhere: start at the funded stage | [ADR 0051](../decisions/0051-migration-to-openfund.md) |
| Airdrop | Cash rewards for certificate achievements, for challenge buyers | [ADR 0067](../decisions/0067-airdrop-achievements.md) |
| Free Trial | Free request-based evaluation, no rewards | Released ([ADR 0062](../decisions/0062-request-based-free-trial.md)) |
| Ambassador (IB) commissions | 10% of a referred first purchase | Approved ([partner programs](PARTNER_PROGRAMS.md)) |

Their cost is an acquisition cost. None is revenue.

## Costs and obligations

| Category | Category of record | Source |
| --- | --- | --- |
| Ambassador commissions | Approved: 10% of the referred customer's first eligible confirmed purchase | `referral_commissions` ledger, recognized at payment, reversed on refund |
| Coach compensation | Approved: 10% of distributable realized net profit from eligible live trades, after trading fees and execution costs; never unrealized or simulated PnL | `profit_share_allocations` (`economy-math.js distributeProfit`) |
| Trader rewards on simulated funded accounts | Per published plan rules | Withdrawal requests are records only; no automatic payout |
| Trader/firm profit-sharing tiers for real capital | **Pending decision** | Code holds placeholder tiers that are not approved policy ([ECONOMY.md](../../ECONOMY.md#decisions-pending)) |
| Execution cost on real capital | Approved policy, not active | The difference between the guaranteed price and the venue's actual fill, borne by Openfund ([ADR 0069](../decisions/0069-trader-performance-business-model.md)) |
| Refunds and chargebacks | Implemented recording | `payment_adjustments` (append-only); order moves to `partially_refunded`/`refunded` |
| Infrastructure (Render, PostgreSQL, Directus, RPC providers) | Operational expense | Recorded as `verified_expenses` by operators; no figures published |
| Discounts (coupons) | Implemented engine, **no coupon active** | [Coupons](../payments/COUPONS.md) |

## Payment processing

Wallet sign-in is Arbitrum One only; payment is not. DePay offers every
settlement chain the owner configures (EVM networks and Solana), each with an
approved USD stablecoin and receiver, and converts the payer's token where
DePay supports it. Amounts are server-calculated, the dynamic configuration is
signed by Openfund, DePay deliveries are verified by signature, and on-chain
verification on the payment's own chain is the only payment authority. See
[DePay](../payments/DEPAY.md) and [Verification](../payments/VERIFICATION.md).

## Security practices and risk management

- Security architecture and release gates: [docs/security/SECURITY.md](../security/SECURITY.md).
- Financial risk controls in code: idempotent provisioning, unique transaction
  use, finality depth, late-payment grace policy, review queue for under- and
  overpayments, append-only financial audit tables, immutable order pricing.
- Operational risk: a single API instance hosts the simulation loop (no
  horizontal scaling yet), RPC dependency for payment verification, manual
  payout processes.
- Market risk: no real-capital exposure until Live Market Access is approved
  and funded. Gains execution is disabled by default.

## Operational reporting

Transparency figures (`/economy/*`, the Transparency page) are computed from
operational records only. They show "Not configured" or "Unknown" instead of
estimates. See [Treasury and data sources](TREASURY.md) and
[Operations](../operations/README.md).

## Planned expansion

Desktop and mobile apps, rewards, operational Protocol routing and further
networks are proposals ([Roadmap](../../ROADMAP.md)). None is a current
capability. On-chain or token governance is **not** implemented. Governance is
off-chain ([GOVERNANCE.md](../../GOVERNANCE.md)).

## Pending business decisions (register)

| Decision | Owner |
| --- | --- |
| Real-capital trader/firm profit-sharing tiers | Company management |
| 20% customer referral discount (proposed, not active) | Company management |
| Payment chains, tokens, receiving addresses, DePay integration and keys | Company management (operator) |
| Repository license for first-party code ([Licensing](../legal/LICENSING.md)) | Owner |
| Treasury wallet, operational and risk reserves | Company management |
