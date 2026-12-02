# ADR 0076 — Operator credentials and the batched monitoring pass

- Status: Accepted by the owner (task FIX, FIX3 and FIX8, 2026-12-02); source only, not deployed.
- Extends: [ADR 0027](0027-trading-stream-fan-out-and-engine-loop-isolation.md) (loop pool) and the named operators of the 2026-11-27 assessment (OF-2026-11-22).

## Context

**Operators.** `ADMIN_API_TOKEN` authenticates the Backstage service. The person was
named in `X-Admin-Actor`, so whoever held the token could act as any active
operator; the password and role checks were a user-interface layer.

**Monitoring.** There is no sales cap. The engine loop evaluated every account
one by one, about ten statements each, and a pass at 2,000 open challenge
accounts took 3.5 s on the measuring machine (4.8 s in PR #287). Ticks are skipped
while a pass runs, so stop-loss, take-profit, liquidation and daily-loss
detection waited that long.

## Decision

**Operator credentials.** The backend issues a credential only to an operator
whose own password it has just checked (`POST /admin/operators/authenticate`). It is
32 random bytes; only its SHA-256 is stored (`admin_operator_sessions`). It stops
after 30 idle minutes or 8 hours, on sign-out (`POST /admin/operators/session/end`)
and when the operator's role, status or password changes. Every admin request
outside the single-owner bootstrap must carry it in `X-Admin-Operator-Token`; an
`X-Admin-Actor` that names someone else is refused, and the audit log records the
operator the credential proved. Backstage keeps the credential in that operator's
server-side session and never sends it to the browser. While no operator exists,
the previous single-owner bootstrap stays as it was.

**Batched monitoring.** Accounts whose state needs no decision are handled in
batches of 100 with one statement per table: the account rows are locked first,
then the challenge rows (`FOR UPDATE SKIP LOCKED`, the order of every engine path),
the equity observation is written and the same rules are evaluated from the same
data. Any account that needs a decision (breach, pass, expiry, strike, note), is
busy, or is in a failed batch goes through the existing one-account transaction,
which re-reads everything under its own lock. Pending triggers and exits run per
account, several accounts at once, never two at once for one account. Facts about
closed trades are reused only while the account row is unchanged (`xmin`) and for
at most 60 s. Region-fence filtering is read once per pass. A missing index on
`trading_positions.parent_position_id` is added.

## Consequences

- A stolen service token alone no longer acts as any operator. The token plus a
  stolen credential still does, until the credential expires or is revoked.
- Backstage sign-in needs the backend; the owner signs in with the local verifier
  only while the backend reports the bootstrap.
- `riskBatch: 1` keeps the one-by-one path; a test runs both on one price path and
  requires identical outcomes.
- Measurements and limits: [FINAL_FIXES.md](../reviews/v0.9.4/FINAL_FIXES.md).
