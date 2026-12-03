# OPS A8 — in-app operational alerts

Main inspected: `2398736dba6f8385cbc4842b879166c5f7136c76`. Requested alerts and where each now comes from
(Backstage → Payments summary, `GET /admin/payments/overview`; in-app only, no email):

| Alert | Code | State on main | This PR |
| --- | --- | --- | --- |
| Stuck payment | `payments_pending_over_20m` | raised, but rendered as "Unavailable" | labelled |
| Underpayment | `underpaid_orders` | counted (`partially_paid`), no alert | **added** |
| Unattributed payment | `unattributed_deposits` | raised, rendered as "Unavailable" | labelled |
| Challenge not activated after payment | `paid_without_challenge` (15 min after `paid_at`, no challenge for the order) and `provisioning_failed_after_settlement` | only the retry counter | **added**, labelled; also a metric tile |
| Watcher stopped | `payment_watcher_behind` (here) and `payment_watcher_stale` (OPS N4) | raised, unlabelled | labelled |
| Chain-records worker stopped or queue not draining | `chain_records_stalled` | none | OPS N4 (#316) |

Every payment alert code had no Backstage label, so `badge(code)` fell back to
"Unavailable"; a test now requires an en/fa label for each `alerts.push` code.

## Verification

- `test/payment-alerts.test.mjs` (in `test:all`): 3 pass — paid order without its
  challenge after 15 minutes (fresh one ignored, cleared once the challenge
  exists), partially paid order, label coverage.
- `openfund-pay.test.mjs` 36 pass · Backstage 29 pass · backend lint 0.
