# OPS D3 — re-authentication for sensitive Backstage actions

Main inspected: `2398736dba6f8385cbc4842b879166c5f7136c76`. Backstage already asked for the operator's password
before every change (`confirmOwner` in `apps/backstage/operations/server.js`),
but the backend accepted money-moving calls with the operator credential
alone. This adds the step-up at the backend ([ADR 0077](../../decisions/0077-step-up-for-money-moving-admin-actions.md)).

## Covered actions

Payout approval, rejection and recording (`/admin/withdrawals/:id/review`), reward
settlement, IB settlement; payment association and refund case; refund review,
approve, reject, sent, failed and confirm; payment settings; fee-refund paid;
payment adjustments; operator create, role and status change.

## Verification

- `test/admin-step-up.test.mjs` (in `test:all`): every listed route carries the
  middleware (source check); and in a private schema: bootstrap unaffected;
  credential alone → `403 step_up_required`; wrong password, another operator's
  password and a revoked session open nothing; the holder's own re-check opens
  only the holder's session and issues no credential; the window expires; a role
  change needs it.
- `admin-operators.test.mjs` 2 pass · Backstage 29 pass · backend lint 0.
- Full backend suite (CI backend job mirrored locally): exit 0, zero failures.
