# OPS D5 — audit immutability in the database

Main inspected before changes: `1baefe20b284d4a10ce19c9cae7c670d2a7d018f`. FIX8 (#300) made admin requests carry a
per-operator credential and put `verifiedOperator` into some `audit_log`
details, and `financial_audit_log` already refused UPDATE and DELETE. Not done
on main: TRUNCATE protection anywhere, append-only `audit_log`, and a record of
the verified operator on every financial audit row.

## Inventory before (migrated disposable database, catalog query)

No table refused TRUNCATE (row triggers do not fire on TRUNCATE). Without any
UPDATE/DELETE guard: `audit_log`, `profit_share_allocations`,
`treasury_snapshots`, `settlement_records`, `capital_allocations`,
`account_ownership_events`, `partner_application_events`,
`support_message_events`, `tournament_snapshots`, `airdrop_claims`,
`economic_events`.

## Changed (additive, idempotent; `schema.sql` applied twice)

- `audit_log`, `profit_share_allocations`, `treasury_snapshots`: append-only
  (`reject_mutation()` on UPDATE and DELETE). No code updates or deletes them.
- TRUNCATE refused by a statement trigger on 19 financial evidence tables:
  `financial_audit_log`, `audit_log`, `trading_ledger`, `trading_events`,
  `challenge_events`, `purchase_order_events`, `payment_events`,
  `payment_allocations`, `payout_transaction_claims`, `referral_commissions`,
  `revenue_allocation_journal`, `treasury_token_movements`, `coupon_audit`,
  `depay_events`, `certificate_events`, `live_trade_events`, `migration_events`,
  `profit_share_allocations`, `treasury_snapshots`.
- `financial_audit_log.verified_operator` and `operator_session`: filled for an
  `admin:` row written inside a request whose operator credential was verified
  (`apps/backend/operator-context.js`, set by `adminAuth`). Bootstrap, user and
  system rows and every existing row keep both null.

## Deliberately not changed

- `settlement_records`, `capital_allocations`: stateful records the code
  updates (status, equity); their decisions are already written to
  `financial_audit_log`.
- `partner_application_events`, `support_message_events`: not financial, and
  they cascade from parent deletes that a trigger would break.
- `tournament_snapshots`, `airdrop_claims`, `economic_events`,
  `account_ownership_events`: operational or market data, not financial
  evidence.
- Governance tables keep their own guards; their tests TRUNCATE them, so they
  get no TRUNCATE trigger here.

## Limits

The database owner can still `ALTER TABLE … DISABLE TRIGGER` or drop a trigger:
append-only is enforced against the runtime and Directus roles and against
application code, not against the owner. Until Owner O4 applies the role
separation, production connects as the owner.

## Verification

- `test/audit-immutability.test.mjs` (in `test:all`): 3 pass on this branch,
  3 fail on main's schema. Every listed table has a row guard and a TRUNCATE
  guard; `TRUNCATE … CASCADE` is refused on each; rows in `audit_log`,
  `treasury_snapshots` and `financial_audit_log` cannot be updated or deleted;
  verified/bootstrap/system rows record the operator correctly.
- Upgrade path: main's schema with existing rows, then this schema → exit 0,
  legacy rows kept with null operator columns.
- Full backend suite (CI backend job mirrored locally, disposable database, migrate twice): exit 0, zero failures.
