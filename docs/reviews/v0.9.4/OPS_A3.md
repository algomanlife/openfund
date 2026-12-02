# OPS A3: read-only launch check

Inspected main `e397b35b5377b2075b31bee2984e41a08c205381` before starting.
FIX9 already supplies news coverage; no launch:check command exists there.
The existing payment diagnostics still flag absent DePay keys with new DePay
payments disabled. Both remaining changes are scoped to A3.

## Command and safety boundary

Run `npm run launch:check -- --url <public-origin>` with the intended read-only
runtime environment. It reports presence, never secret values. Receiver and token
addresses are public payment instructions. RPC URLs, private keys, database
connection strings and exception messages are never serialized. RPC calls are
limited to eth_chainId, eth_call for decimals, getHealth and getAccountInfo.
Database queries use a repeatable-read READ ONLY transaction and ROLLBACK.

The FIX9 command is invoked as `npm run --silent ops:news-coverage -- --db`
when DATABASE_URL exists, otherwise with --url. Its proven windows and required
COVERAGE_AHEAD_DAYS are reported without reimplementing the coverage calculation.
Payment sellability combines those plan blockers, settlement readiness and
the effective payment_settings methods. Terms identify a versioned published
Directus row, an unversioned published row, or the built-in fallback; an
unpublished Terms row is explicitly named. A missing DB never proves these.

Migration assertions enumerate every backend/footprint table and check FIX1's
nullable tournament email and FIX2's paired Terms columns and validated CHECK.
They are explicitly a bounded check, not proof of a complete schema diff.

Worker diagnostics distinguish running ticks from absent or stale evidence.
All four recording addresses are checked, including image and account. A single
queue snapshot does not prove draining and is labelled unverified; stopped
queue detection across time belongs to N4. No historical deployment state is
inferred from a manifest.

## Local verification

`node --test scripts/ops/test/launch-check.test.mjs`: 7 passed, exit 0, no skips.
Covers error redaction, read-only transaction/rollback, RPC method allowlist,
chain and decimal mismatch, Terms sources, migration omissions, missing cursors,
missing recording addresses and preservation of existing DePay-on diagnostics.
The same suite is added to the fast Web CI job.

Local production-like PostgreSQL verification is blocked by the execution
sandbox (initdb shared memory and loopback psql both return Operation not
permitted). No production database was read or changed. Real RPC reachability,
production migration state and worker health require executing the command
in the intended environment; unit fixtures are not that acceptance.

## Owner handoff

Touches Owner O1 (image/account and existing recording configuration), O3
(versioned Terms), O4 (database role verification), and O11 (read-only
sellability evidence). No owner operation is performed here. Run the command
again after the owner procedures; exit 0 means the reported checks passed,
exit 2 means missing/unready evidence, and exit 1 means a diagnostic error.
It neither approves sales nor substitutes for the real-money scenarios.

Rollback: revert this PR; no schema change or configuration mutation.

## CI finding and correction

Semgrep rule ajinabraham.njsscan.generic.hardcoded_secrets.node_secret flagged
the redaction test's fixed synthetic sentinel (run 46855869060). The fixture now
generates that sentinel with randomUUID at runtime; every non-disclosure
assertion remains. No scanner rule, severity, baseline or exclusion changes.
CI logs now report finding rule/file/line without source values.
