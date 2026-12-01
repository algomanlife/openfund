# Purchase order lifecycle

Status: **IMPLEMENTED — LIVE VERIFICATION PENDING** (branch
`codex/production-readiness`). The database is the authority: a trigger on
`purchase_orders` validates every transition with `order_transition_allowed()`
and appends it to `purchase_order_events`. That table is append-only: no
UPDATE, and no DELETE while the order exists. The coarse `status` column
(`pending | paid | cancelled | expired`) remains for compatibility and is
derived from `lifecycle_state`.

## States

```mermaid
stateDiagram-v2
  [*] --> awaiting_payment: order created (server price + coupon snapshot)
  awaiting_payment --> payment_detected: signed DePay callback/event or tx hash submitted
  awaiting_payment --> paid: verified payment / zero-payment coupon
  awaiting_payment --> manual_review
  awaiting_payment --> cancelled: owner cancels
  awaiting_payment --> expired: expiry sweep
  payment_detected --> paid: on-chain verifier confirms
  payment_detected --> awaiting_payment
  payment_detected --> manual_review
  payment_detected --> expired
  awaiting_payment --> partially_paid: verified amount below total (Openfund Pay)
  payment_detected --> partially_paid
  expired --> partially_paid: late partial payment inside grace
  manual_review --> partially_paid
  partially_paid --> paid: allocations reach the total
  partially_paid --> manual_review: balance deadline passed
  manual_review --> paid
  manual_review --> awaiting_payment
  manual_review --> cancelled
  manual_review --> expired
  expired --> payment_detected
  expired --> manual_review
  expired --> paid: verified late payment inside the grace window
  paid --> provisioned: same transaction (challenge + invoice + commission)
  provisioned --> partially_refunded: refund/chargeback recorded
  provisioned --> refunded
  partially_refunded --> refunded
```

| State | Meaning | `status` |
| --- | --- | --- |
| `awaiting_payment` | Order exists; price frozen; nothing received | `pending` |
| `payment_detected` | A transaction was reported; **not paid** until verified | `pending` (`expired` if it was) |
| `partially_paid` | Verified allocations below the frozen total (Openfund Pay, ADR 0046). Never expires; after `PAYMENT_PARTIAL_BALANCE_HOURS` moves to `manual_review`. The customer completes the remaining balance with further transactions | `pending` |
| `manual_review` | Needs an operator; still payable by a correct transaction | `pending` |
| `paid` | Verified payment (or zero-payment coupon); transient inside the provisioning transaction | `paid` |
| `provisioned` | Challenge account, ownership, invoice, coupon consumption and commission decision committed | `paid` |
| `cancelled` | Owner cancelled before any payment was detected | `cancelled` |
| `expired` | Unpaid past `expires_at` (late verified payments are still accepted within the grace window) | `expired` |
| `partially_refunded`, `refunded` | Set by a recorded `payment_adjustments` row; payment, invoice and challenge rows are never edited | `paid` |

## The lifecycle steps of the brief, mapped to code

| # | Step | Where |
| --- | --- | --- |
| 1–2 | Select a challenge, authenticate | Website plans → `CheckoutPanel`; SIWE session (`server.js /auth/*`), Arbitrum only |
| 3 | Wallet association validated | `requireAuth` session → `openfund_users.wallet_address`; the verifier requires the transaction sender to be that wallet |
| 4–6 | Plan, authoritative price, coupon | `POST /purchases/quote`, `planPrice()`, `evaluateCoupon()` |
| 7 | Order created | `POST /purchases/orders` (idempotency key, coupon lock) |
| 8 | Payment only if amount > 0 | `payment_required`; zero-payment flow otherwise |
| 9 | Payment verified | `verifyAndConfirm()` → `payment-verification.js` (EVM chains) or `solana-verification.js` (Solana), on the payment's own chain |
| 10–13 | Paid, provisioned, ownership, receipt | `confirmPurchaseTx()`: one transaction |
| 14 | Dashboard updated | Checkout polling, `/purchases/history`, `/auth/me` challenges |
| 15 | Commission events | `recognizeCommissionTx()` inside the same transaction (savepoint) |
| 16 | Audit records | `purchase_order_events`, `audit_log`, `financial_audit_log`, `depay_events`, `coupon_audit` |

## Safe retry and recovery

- Retried order creation: the same `idempotencyKey` returns the same order.
- Retried verification, duplicate callbacks and events: unique keys plus an
  order row lock give exactly one payment, one challenge and one commission.
- Interrupted browser: the checkout resumes the open order and re-checks a
  saved transaction hash. DePay callbacks do not need the browser.
- RPC or chain not ready: the attempt stays retryable and the sweep retries
  it.
- Provisioning error: the transaction rolls back completely and is retried.
- Customers cannot cancel once a payment is detected, so money in flight is
  never dropped.
- Refunds and administrative corrections are appended (`payment_adjustments`,
  `payment_attempts.review_*`, `financial_audit_log`). Historical purchase
  records are never rewritten. Pricing columns are immutable (trigger).


## Verified payment with changed provisioning eligibility — R3

A transfer can be proven while its migration pass or internal entitlement has
become ineligible. The ledger now retains the verified transfer and opens a
review instead of discarding its evidence. A savepoint rolls back this attempt's
allocation, payment and provisioning writes before the review is appended. It
does not mutate historical committed ledger rows or relax eligibility.

The exact migration-pass reservation unique constraint also produces review;
other database errors still roll back the whole operation and remain retryable.
The attempt is rejected with its precise business code and an open review, not
reported paid. Synthetic tests assert no challenge, invoice, credited payment
or allocation remains, while the verified value and review audit survive.
No production transaction was reconciled or balance changed to test this path.
