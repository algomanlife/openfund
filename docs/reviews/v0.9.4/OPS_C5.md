# OPS C5 — CMS boundary, per table

Main inspected before changes: `1baefe20b284d4a10ce19c9cae7c670d2a7d018f`. The
CMS-security job ran `db-roles.mjs verify` (catalog privilege functions) and
named-statement denials for about twenty tables; no test executed a statement
against **every** classified table. That is added here.

## What is proven

`scripts/ops/test/db-roles.test.mjs` (runs in the existing *CMS security* CI job,
which applies the role policy twice and starts Directus 11.17.4 on the
`openfund_directus` role):

1. **Policy guard** — the protected tables Directus may read are a closed,
   reviewed list (10 tables, all SELECT-only). Any new read grant on another
   protected table fails CI. `admin_operator_sessions`, `admin_operators`,
   `certificate_images`, `withdrawal_requests`, `payment_transactions`,
   `auth_sessions` and `siwe_nonces` must be `none`.
2. **Per-table execution as the Directus role** — for all 150 backend tables
   from `infra/postgres/cms-privileges.json`: `SELECT`, `INSERT`, `UPDATE`,
   `DELETE`, `TRUNCATE`, each in a rolled-back transaction. Everything the
   policy does not grant must fail with SQLSTATE `42501`; granted `SELECT`
   must work. Explicit assertions for `admin_operator_sessions` and
   `certificate_images`.
3. **Directus HTTP** — for every backend table, an anonymous `GET /items/<table>`
   is never 200 except `challenge_plans`, the published plan catalog the website
   reads from Directus (not protected, domain `catalog`); an administrator `GET`
   is never 200 for a table classified `none`. The first CI run proved this case:
   it reported exactly that one public read.

## Denied entirely (132 tables, `cms: none`)

| Domain | Count | Tables |
| --- | --- | --- |
| analytics | 1 | `search_query_stats` |
| application | 18 | `airdrop_claims`, `campaign_daily_stats`, `chart_workspaces`, `cms_snapshot`, `coach_profiles`, `guide_daily_stats`, `journal_entries`, `journal_preferences`, `migration_firms`, `migration_requests`, `migration_settings`, `notification_relay_state`, `notifications`, `tournament_registrations`, `trade_notes`, `trader_coach_links`, `user_admin_notes`, `user_admin_tags` |
| catalog | 1 | `plan_catalog_history` |
| commerce | 2 | `granted_entitlements`, `migration_passes` |
| financial | 30 | `capital_allocations`, `capital_reserves`, `controlled_challenge_coupons`, `depay_events`, `fee_refunds`, `financial_audit_log`, `financial_obligations`, `ib_settlement_policies`, `invoices`, `live_funding_approvals`, `payment_adjustments`, `payment_allocations`, `payment_attempts`, `payment_events`, `payment_intents`, `payment_monitor_cursors`, `payment_refund_liabilities`, `payment_settings`, `payment_transactions`, `payments`, `payout_transaction_claims`, `profit_share_allocations`, `revenue_allocation_journal`, `revenue_allocation_policies`, `settlement_records`, `treasury_snapshots`, `treasury_token_movements`, `treasury_transfer_cursors`, `verified_expenses`, `withdrawal_requests` |
| governance | 22 | `gov_audit_events`, `gov_comments`, `gov_conflicts`, `gov_decision_amendments`, `gov_decisions`, `gov_election_candidates`, `gov_election_voters`, `gov_election_votes`, `gov_elections`, `gov_eligibility`, `gov_implementation_log`, `gov_memberships`, `gov_proposal_history`, `gov_proposal_revisions`, `gov_proposals`, `gov_roles`, `gov_seats`, `gov_terms`, `gov_vote_challenges`, `gov_votes`, `gov_voting_sessions`, `tournaments` |
| market-data | 6 | `economic_calendar_coverage`, `economic_events`, `footprint_gaps`, `footprint_minutes`, `informational_calendar_cache`, `market_funding_samples` |
| regional | 13 | `region_discrepancies`, `region_handoff_offers`, `region_inbox`, `region_outbox`, `region_peer_status`, `region_reconciliation_runs`, `region_remote_entries`, `region_remote_rows`, `region_stream_checkpoints`, `region_stream_heads`, `region_sync_nonces`, `region_sync_settings`, `runtime_region` |
| rewards | 9 | `ambassador_attributions`, `ambassador_profiles`, `partner_application_events`, `partner_applications`, `referral_attributions`, `referral_codes`, `referral_commissions`, `referral_visits`, `tournament_awards` |
| security | 8 | `admin_operator_sessions`, `admin_operators`, `auth_nonces`, `auth_sessions`, `migration_events`, `migration_evidence`, `rate_limit_hits`, `tournament_email_codes` |
| trading | 22 | `account_equity_risk`, `account_equity_samples`, `account_ownership`, `account_ownership_events`, `certificate_events`, `certificate_identities`, `certificate_images`, `certificates`, `chain_records`, `challenge_equity_days`, `challenge_events`, `challenge_reviews`, `challenge_strikes`, `challenge_trailing`, `funded_agreements`, `live_trade_events`, `live_trades`, `position_close_requests`, `runtime_mode`, `runtime_mode_events`, `tournament_snapshots`, `tournament_standings` |

## Tables Directus may use (18), as recorded in OF-2026-11-12

| Table | Domain | Protected | Grants |
| --- | --- | --- | --- |
| `audit_log` | security | yes | SELECT |
| `challenge_plans` | catalog | no | SELECT, INSERT, UPDATE (4 columns) |
| `coupon_allowed_users` | commerce | no | SELECT, INSERT, UPDATE, DELETE |
| `coupon_audit` | commerce | no | SELECT, INSERT |
| `coupon_challenge_plans` | commerce | no | SELECT, INSERT, UPDATE, DELETE |
| `coupon_redemptions` | financial | yes | SELECT |
| `coupons` | commerce | no | SELECT, INSERT (18 columns), UPDATE (17 columns) |
| `demo_accounts` | trading | yes | SELECT |
| `openfund_challenges` | trading | yes | SELECT |
| `openfund_users` | identity | no | SELECT |
| `purchase_order_events` | financial | yes | SELECT |
| `purchase_orders` | financial | yes | SELECT |
| `support_message_events` | support | no | SELECT |
| `support_messages` | support | no | SELECT, UPDATE (3 columns) |
| `trading_events` | trading | yes | SELECT |
| `trading_ledger` | trading | yes | SELECT |
| `trading_orders` | trading | yes | SELECT |
| `trading_positions` | trading | yes | SELECT |

## Owner decision needed (not changed here)

The task wording says Directus must not read **any** financial or private
table. The committed policy (OF-2026-11-12) deliberately grants read-only
access to 10 protected tables — `audit_log`, `coupon_redemptions`,
`demo_accounts`, `openfund_challenges`, `purchase_order_events`,
`purchase_orders`, `trading_events`, `trading_ledger`, `trading_orders`,
`trading_positions` — for the Directus Data Studio views
(`register_user_tables.py`, `register_commerce_tables.py`). `openfund_users`
and the support tables are readable and not classified protected. Removing
those reads is a policy change that also removes the Data Studio views; it is
not made here. The guard above freezes the list so it cannot grow unreviewed.

## Verification (local, disposable)

Render-like setup: non-superuser owner `of_owner_ci` with CREATEROLE, database
`openfund_c5_ci`, `migrate`, `seed-plans`, `db-roles.mjs apply`.

- `DB_ROLES_REQUIRE_DATABASE=1 node --test --test-concurrency=1 scripts/ops/test/db-roles.test.mjs`
  → 11 pass, 0 fail, 4 skipped (Directus HTTP tests: no local Directus — the
  image could not be pulled on this machine; CI runs them).
- Leak injection: `GRANT SELECT ON admin_operator_sessions, certificate_images`
  and `GRANT UPDATE (status) ON withdrawal_requests` to the Directus role → the
  per-table test fails; after `REVOKE` it passes.
- `node scripts/ops/db-roles.mjs verify` → no problems.
- The local roles and database were dropped afterwards.

Touches Owner O4: until the production role separation is applied, the
production Directus still connects as the owner and none of this applies there.
