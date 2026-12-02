# Backstage operations architecture

## Repository findings

The initial integration base was `a439f24`. Merged PR #124 introduced visual CMS
editing and changes editorial assets under `apps/backstage`. PR #125 merged
at `4bf95f7` and owns controlled coupons, frozen test lineage rules and
simulated payout completion. Backstage uses that existing contract. Its
operations files are separate from the independent editorial PR.

The current backend owns trader SIWE identity, challenge checkout and
DePay evidence, immutable catalog snapshots, the evaluation engine and
funded account provisioning. Its admin routes already query traders,
challenges, payment attempts, withdrawals, coupon reports, support
submissions, partner applications and the financial position. Final
evaluation reviews use the named operator workflow. Payments and real
withdrawals preserve on-chain verification. The public support form
writes structured submissions. It has no authenticated trader chat
protocol or protected attachment store. Regional synchronization
retains historical ownership metadata and fences account mutations to the global database.

## Initial integration

Run an independent, same-origin Backstage service. It authenticates one
explicitly provisioned owner with a password verifier and uses a server-held
credential for a fixed list of operations on the GLOBAL backend. The
application holds only temporary sessions and login throttles. Business
records stay with the existing backend. Source and
destination are configured by the operator. Browser-supplied URLs and
credentials never reach the backend integration.

The first slice covers login, operational directories, linked trader
records, read-only challenge snapshots, observed equity, positions and
password-confirmed final-pass and payout decisions. It uses
the backend's existing status vocabulary and carries an operation
correlation ID in the Backstage log. Use the existing backend operator
decision records as the authoritative business audit trail.

Future stages need specialized risk review and investigation workflows,
coupon writes, typed notifications, contact follow-up and authenticated
support threads. Record those capabilities independently as they ship.
Directus remains the editor and requires its own login when opened from
Backstage.

## Reward settlement

Backstage reads the reward record, correspondence and financial audit through
fixed owner routes. The settlement action is disabled by default and requires
an active owner session, same-origin CSRF protection and password confirmation.
The dedicated backend route accepts only reward settlement, locks the request
and verifies that the account is writable in GLOBAL before calling the existing
finalized-transfer verifier and claim flow. Controlled test requests continue
to use their dedicated simulation action. This change adds no schema migration.

## Single runtime (ADR 0071)

The system view queries only the configured GLOBAL backend. An old
`BACKSTAGE_IRAN_ORIGIN` setting is ignored and no peer request is made.
The `regions` response array contains one row for older client compatibility.
Marketing and guide forms have no infrastructure selector; new content uses
GLOBAL, and updates preserve existing region metadata without activating
retired-only content. No historical CMS record is deleted or rewritten.

## Support reference reads (Task SP)

Support stays internal: operators answer in the existing queue. Signed-in submissions belong to that wallet and remain available through its authenticated inbox, including replies. Any holder of a reference can also read the original submission and all replies through the unauthenticated `GET /support/threads/:reference`, including anonymous submissions and closed conversations. There is no email delivery or anonymous posting.

The public envelope allowlists `subject`, `department`, `status`, `createdAt` and `messages` (`role`, `message`, `at`). Every message passes through `readSupportThread(..., false)`; pagination metadata and sequences are removed. The public route does not mutate read cursors. It uses the shared PostgreSQL limiter: 30 reads per 60 seconds per client IP across all references. Malformed and unknown references take the same indexed query path and return `404 {"error":"message_not_found"}`. Responses are uncached; failures never forward sensitive database errors into request logs. [ADR 0075](../decisions/0075-public-support-reference.md).
