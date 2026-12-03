# OPS C8 — IDOR and ownership, one test per user endpoint

Main inspected: `ba964d2dc9c60b539f635705edc129d2e98aad65`. Existing coverage: `security-pentest.test.mjs` PT-04
(eight reads and six writes on orders, positions and trading). Not covered on
main: notifications, withdrawals and payout threads, rewards, the support inbox,
chart workspaces, the journal, certificates, funded agreements, migration and
coach links. Added as `apps/backend/test/idor-matrix.test.mjs` (43 tests, in
`test:all`, run against the booted CI backend).

## Endpoint inventory

Every non-admin route that takes an object identifier or returns per-user data
(`git grep` of `apps/backend/*.js` route literals with a parameter, admin,
internal and sync routes excluded):

| Area | Endpoints | A's object |
| --- | --- | --- |
| Purchase orders | GET /purchases/orders/:id, …/events, …/attempts, …/payment-status, …/receipt; GET /invoices/:id; POST …/intents, …/cancel; POST /purchases/intents/:id/submit | A's pending order (API) |
| Accounts and trading | GET /challenges/:id; POST /challenges/:id/start; GET /trading/state?account=; POST /trading/order (A's accountId); POST /trading/orders/:id/cancel; POST /trading/positions/:id/close and …/protection; GET /portfolio/trades/:id; GET /accounts | A's open position, pending limit order, challenge (API and DB) |
| Journal | PUT /portfolio/notes | A's position |
| Certificates | GET /certificates | owner-scoped list |
| Notifications | GET /notifications; POST /notifications/read | A's notification stays unread |
| Withdrawals and rewards | GET /withdrawals; GET and POST /withdrawals/:id/thread; POST /withdrawals/:id/cancel; POST /rewards/accounts/:id/cycle | A's requested withdrawal stays requested |
| Support inbox | GET /support/inbox; GET and POST /support/inbox/:ref/thread | A's message by reference |
| Chart workspaces | GET /chart/workspaces/:workspace; PUT …/:workspace/:scope; a forged X-Openfund-Chart-User | A's drawing survives B's write |
| Funded agreements | POST /funded/agreements/:id and …/message | A's challenge |
| Migration | POST /migration/requests/:id/evidence, …/upload, …/submit, …/withdraw; DELETE …/evidence/:evidenceId | A's request status unchanged |
| Coach links | POST /coach/link/:id/end; POST /coach/links/:id/respond and …/qualification | A's link not ended |
| Live trades | POST /live/trades/:id/close | unknown id only: no live allocation can be created without an approved live funding |

Public by design and not ownership-scoped: `/chain/*` (on-chain records and
certificate verification), `/support/threads/:reference` (Task SP: the reference
is the read credential), `/tournaments/:slug` standings, `/radar/wallet/:wallet`
(public chain analytics), Open Oracle market data. `/tournaments/:slug/me` reads
only the caller.

## Rule asserted for each

User B (another SIWE wallet) calls with A's identifier and must get a 4xx — or, for
an owner-scoped list, 200 without A's marker; a still-closed feature may answer
`503 *_opening_soon` to everyone. A's wallet never appears in the body, and A's
object is unchanged afterwards (order, position, withdrawal, challenge,
migration request, coach link, notification, chart entry).

## Results

- Local backend, disposable database: **43 pass**.
- First run exposed a fixture bug shared with PT-04: limit orders were sent with
  `limit_price`, the engine field is `target_price`, so the "pending" order was
  rejected at creation and PT-04's pending-order cancel check never ran. Both
  fixtures now use `target_price` and assert the order is pending; PT-04 passes.
- No ownership defect was found.
