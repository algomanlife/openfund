# OPS B1 — financial test matrix

Main inspected: `2398736dba6f8385cbc4842b879166c5f7136c76`. `openfund-pay.test.mjs` covers Openfund Pay flows with a
mocked chain; there was no case-by-case matrix. `apps/backend/test/financial-matrix.test.mjs`
(in `test:all`) adds one section per listed case, enforced by the database
itself (constraints, `purchase_order_lifecycle`, `order_transition_allowed`,
`payment_transaction_guard`, `payment_allocation_guard`, append-only triggers),
on a disposable PostgreSQL with synthetic rows; every section but the
concurrency one is rolled back.

| Case | What is proven | Tests |
| --- | --- | --- |
| Duplicate record | Unique tx hash per chain, one allocation per (transaction, kind), one idempotency key per user, one payout claim per request, one tournament entry per user | `financial-matrix` §1; `openfund-pay` (watcher re-sees a transfer) |
| Invalid state transition | `provisioned→awaiting_payment`, `cancelled→paid`, `cancelled→refunded` refused by `order_transition_allowed` | `financial-matrix` §2; `commerce` lifecycle tests |
| Idempotency | Same key, other user = new order; same key, same user refused; re-provisioning records one paid event | `financial-matrix` §3; PT-11 (10× same key opens one position) |
| Inconsistent invoice | Price, payment requirement and owner frozen; discount ≤ list; zero-payment rule; matched payment needs its order; settled amount frozen; allocation cannot exceed the payment or credit another order; unverified payments cannot be allocated | `financial-matrix` §4 |
| Missing audit | Creation and every transition write `purchase_order_events` with the session actor; events and `financial_audit_log` refuse UPDATE/DELETE | `financial-matrix` §5; `audit-immutability` (OPS D5, #313) |
| Orphan record | Allocation without order, to an unknown transaction, event for an unknown order, withdrawal for an unknown user refused | `financial-matrix` §6 |
| Concurrency | Six connections paying one order → one `paid` event, final state `provisioned` | `financial-matrix` §7; PT-12 (close once), PT-13 (one challenge per paid order) |
| Malformed input | Negative size/price, unknown lifecycle, unknown source, bad hash, zero amounts refused | `financial-matrix` §8; PT-07/PT-08 (HTTP fuzzing, no 5xx) |
| Ownership | An order cannot change owner | `financial-matrix` §9; `idor-matrix` (OPS C8, #315), PT-04 |
| Error recovery | A failure inside the settlement transaction leaves neither the transition nor its events; the retry succeeds | `financial-matrix` §10; `openfund-pay` (savepoint per attempt) |
| Legacy-record compatibility | Orders without terms (pre-FIX2) accepted; terms CHECK refuses one field without the other; status-only writers still record explicit transitions; tournament entry with NULL e-mail (FIX1), a present e-mail still validated | `financial-matrix` §11 |

## Results

- 11 pass, twice in a row on the same disposable database (repeatable).
- First run: three sections were written against unverified payments and the
  allocation guard refused them (`allocation_unverified_transaction`), which is
  itself the protection; fixtures now use verified, matched payments and the
  guard is asserted explicitly.
- No defect found.
