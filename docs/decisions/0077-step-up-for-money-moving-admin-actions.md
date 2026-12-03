# ADR 0077 — Step-up confirmation for money-moving admin actions

- Status: Proposed (task OPS, item D3, 2026-12-02); source only, not deployed.
- Extends: [ADR 0076](0076-operator-credentials-and-batched-monitoring.md) (operator credentials).

## Context

Since FIX8 every admin request carries an operator credential, valid for a
working session. Backstage asks for the operator's password again before each
change (`confirmOwner`), but the backend did not know whether that happened: a
valid credential alone could approve or settle a payout, move a refund, change
payment settings or change an operator's role.

## Decision

- A successful password re-check (`POST /admin/operators/authenticate` with
  `issue: false`) made by the holder of a valid credential **for the same
  operator** sets `admin_operator_sessions.step_up_until` to two minutes ahead
  (never past the credential's expiry). Another operator's password, a wrong
  password or a revoked session opens nothing.
- `requireStepUp` (admin-auth.js) refuses `403 step_up_required` unless the
  acting session's window is open, on: payout review, reward settlement and IB
  settlement; payment association, refund case and every refund transition;
  payment settings; fee-refund paid; payment adjustments; operator create or
  role/status change.
- The window allows several calls, because one confirmed Backstage action may
  make more than one backend call; it is short and bound to the session.
- The single-owner bootstrap (no operator yet) keeps the FIX8 behaviour.

## Consequences

- Backstage needs no change: its existing confirmation sends the credential and
  opens the window. A direct API client must re-check the password first.
- Additive schema change: one nullable column.
- The window is not single-use; a captured credential plus a fresh password
  re-check is still required, so the password remains the second factor.
