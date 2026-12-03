# Owner runbook — v0.9.4 launch actions (O1–O13)

Prepared for Task OPS on 2026-12-02. **Nothing here has been performed by an
agent.** Each action is the Owner's: it lists the exact steps, then read-only
checks that prove it is done. Production facts quoted are the read-only
observations recorded in the OPS review documents
([`docs/reviews/v0.9.4/`](../reviews/v0.9.4/)); re-read them before acting.

Order that unblocks the most: **O10 (release) after O1–O3 and O4**, then O11.
`npm run ops:identity` (OPS I1) and `npm run launch:check` (OPS A3, N4) are the
read-only checks used throughout; neither prints a secret or changes anything.

---

## O1 — Deploy the image and account contracts, set their addresses

Today `/chain/status` reports `contracts.image` and `contracts.account` as
`null`, so certificate images and account balance/margin records wait
(`waitingForContract` in the N4 worker report).

1. On a trusted machine with Foundry, from `packages/openfund-chain-records/`:
   `OWNER=0x… RECORDER=<operator from /chain/status> CERTIFICATE=<contracts.certificate> ./deploy-account-and-image.sh`
   (plan only: checks the chain is 421614, the certificate has code and the
   recorder is already allowed).
2. Run again with `--broadcast`. The owner key is asked for interactively or
   via `SIGNER="--account <keystore>"`; never on the command line or in a file.
3. In Render → `openfund` → Environment, set `CHAIN_RECORDS_IMAGE_ADDRESS` and
   `CHAIN_RECORDS_ACCOUNT_ADDRESS` to the two printed addresses. Confirm
   `CHAIN_RECORDS_PRIVATE_KEY`, `CHAIN_RECORDS_CERTIFICATE_ADDRESS` and
   `CHAIN_RECORDS_LEDGER_ADDRESS` are still set and `CHAIN_RECORDS_ENABLED=1`.

**Verify (read-only):**

- `curl -s https://openfi.cloud/chain/status` → `enabled: true`, all four
  `contracts` non-null, `lastTickAt` within a minute, `queue.failed` 0.
- `npm run launch:check -- --url https://openfi.cloud` → no
  `CHAIN_RECORDS_*_ADDRESS_unset` issue.
- On `https://sepolia.arbiscan.io/address/<recorder>`: new transactions to both
  new contracts appear within minutes.

## O2 — Refresh the stale Directus rows

Production still serves retired text (§04 "100,000 virtual DAI", §04/§21
"80% · 100% monthly", §18 "trial activates with commercial launch"). The list
and the exact replacement source are in
[`CT_DIRECTUS_ROWS.md`](../reviews/v0.9.4/CT_DIRECTUS_ROWS.md). §16 commission
text no longer depends on the row once OPS NEW2 is released; the configurations
row is ignored by the page once OPS NEW1 is released.

1. Take a database backup (O5 drill command, or a Render snapshot).
2. Edit each listed row in Directus Studio (per row is safer than
   `seed_production_content.mjs --refresh`, which overwrites every editor
   change in its collections).
3. Do not create a second `configurations` section key; do not delete rows.

**Verify:** `curl -s 'https://cms.openfi.cloud/items/trading_rules?fields=section_key,translations.paragraphs&filter[status][_eq]=published' | grep -c "100,000 virtual DAI"` → `0`; same for "commercial launch" and "100% monthly". Open `/en/rulebook`: one "Challenge configurations" section.

## O3 — Publish the tournament terms; confirm the Terms of Use version

Registration stays closed (`registration.open:false`, `termsPublished:false`).

1. In Directus → `legal_documents`, create the tournament terms: `doc_type`
   `tournament-terms`, `status` `published`, a non-empty `version`
   (for example `2026-12-02`), en and fa translations.
2. Check the `terms` row is `published` with a non-empty `version`; otherwise
   orders record the built-in fallback `2026-12-02`.

**Verify:** `curl -s https://openfi.cloud/tournaments/premium-league-2027 | jq '.registration'` → `open: true`. `curl -s https://openfi.cloud/purchases/plans | jq .termsVersion` equals the Directus row's version. `npm run launch:check` → no `unpublished_terms_row` / `published_terms_version_unset`.

## O4 — Apply the database role separation

Until applied, a Directus administrator connects as the database owner (it can
PATCH a challenge status). OPS C5 proves the policy per table in CI.

1. GitHub → Actions → **Production database roles (OF-2026-11-12)** → Run
   workflow, `step: plan`. Read the planned statements.
2. Run again with `step: apply` and confirmation text exactly
   `switch openfund-cms to openfund_directus`. It creates the roles, rotates
   the Directus password, switches `openfund-cms` and verifies.
3. Run `step: verify` (read-only drift check).

**Verify:** the verify run reports no problems; Directus Studio still edits
content; in Studio, PATCH an `openfund_challenges` item → refused. Runbook
detail: [`docs/security/DATABASE_ROLES.md`](../security/DATABASE_ROLES.md).

## O5 — Backup and restore drill

`node scripts/ops/backup-drill.mjs --source "<read-only production URL>" --scratch postgres://localhost:5432/openfund_restore_drill_<date> --out ./drill`
on a machine with enough disk (the dump plus a restored copy). It dumps
read-only, restores into a new local scratch database and compares row counts
and schema. **Verify:** exit code 0 and `matches: true` in the JSON report.
Keep the report and the dump's SHA-256 with the release record; delete the
local dump afterwards.

## O6 — Reconcile the 2026-11-18 DePay order and the ~$10 manual transfer

State, from [`INCIDENT_2026-11-18.md`](../payments/INCIDENT_2026-11-18.md):
Test A (DePay) is recorded; for Test B (~$10 manual transfer) no matching
inbound stablecoin transfer was found on Arbitrum, Base, Optimism, Polygon or
BNB Chain, the Solana treasury has no SPL token account, and Ethereum mainnet
was not scanned.

1. Find the **transaction hash, or the sending wallet and network**, in your
   own wallet history. That is the one fact needed to close it.
2. Look it up read-only on that network's explorer: receiver, token, amount, time.
3. If it reached the treasury, Openfund Pay's watcher records it once a cursor
   covers 2026-11-18 (`watchFromBlock`); if it cannot be attributed
   automatically it appears in Backstage → Deposits to review, where the
   association review records `financial_audit_log`.

**Verify:** the order shows `paid` with one allocation, or the transfer is a
reviewed refund liability; no open `unattributed_deposits` alert (OPS A8).

## O7 — Make security scans required checks

At `d98d42e` every workflow was green while CodeQL reported a High separately.
GitHub → Settings → Branches → `main` protection → Required status checks, add
the CodeQL checks **Analyze (javascript-typescript)**, **Analyze (python)** and **Analyze (actions)**, **Semgrep (first-party source)**,
**Trivy (shipping dependencies and infrastructure configuration)** and
**Dependency review**. Keep the six existing required checks.
**Verify:** `gh api repos/algomanlife/openfund/branches/main/protection --jq '.required_status_checks.contexts'` lists all thirteen.

## O8 — Set `CMS_PUBLIC_URL`

Render → `openfund` → `CMS_PUBLIC_URL=https://cms.openfi.cloud`.
**Verify:** `curl -sI https://openfi.cloud/en/home | grep -i content-security-policy` contains `frame-ancestors 'self' https://cms.openfi.cloud` and no `X-Frame-Options`; Directus visual editing opens the site in its frame.

## O9 — Treasury configuration and reserves

Render → `openfund`: `TREASURY_WALLET_ADDRESS`, `TREASURY_CHAIN_ID`,
`TREASURY_RPC_URL` (optional), `TREASURY_ASSETS` (JSON, see
[`ENVIRONMENT.md`](ENVIRONMENT.md)). Then Backstage → Capital reserves: set the
operational and risk reserves.
**Verify:** `/en/transparency` no longer shows allocatable capital "Unknown";
Backstage → Financial position shows a treasury snapshot younger than
`TREASURY_REFRESH_MINUTES`.

## O10 — Official v0.9.4 release and deploy

1. Merge the reviewed OPS PRs.
2. GitHub → Actions → **Release** → Run workflow on `main` with `publish: true`
   (follow [`RELEASES.md`](RELEASES.md)); the chained deploy builds the exact tag
   commit for `openfund` and `openfund-backstage`.

**Verify (read-only):** `npm run ops:identity -- --commit <v0.9.4 sha>` →
`verified yes`, which requires: `/version` official and matched, manifest not
stale, web = API = Backstage commit. Today Backstage runs `2d511a8a` (v0.9.3)
while web/API runs the FIX merge — this step fixes that. `launch:check` →
`chain_worker_running`, all four addresses set, plans available.

## O11 — Real-money test and the sales kill switch

Plans are already `available: true` in production. Kill switch, fastest first:

1. **Backstage → Payments → Payment settings**: disable each method
   (`wallet`, `depay`, …) with a reason. Takes effect at once, recorded in
   `financial_audit_log`, reversible the same way.
2. Render → `openfund`: clear `PURCHASE_PAYMENT_CHAINS` (and the legacy
   `PURCHASE_PAYMENT_*`). The service restarts; plans report
   `settlement_not_ready`.

**Verify:** `curl -s https://openfi.cloud/purchases/plans | jq '[.plans[].available]'` → all `false`; `npm run launch:check` → `all_payment_methods_disabled` or `settlement_not_ready`.
Then run the ten Openfund Pay real-money scenarios with small amounts (the
list is in the task brief; record each with its transaction hash) and decide
on sales.

## O12 — MetaMask SDK licence decision (analysis only)

Where it comes from: `@metamask/sdk` 0.33.1 is a dependency of
`@wagmi/connectors` 6.2.0. It runs only when WalletConnect is configured
(`VITE_WALLETCONNECT_PROJECT_ID` set): then `src/wallet/config.ts` uses
RainbowKit `getDefaultConfig`, whose MetaMask entry uses the SDK for mobile
and QR connection. Without WalletConnect the app uses `injected()` only and
the SDK is not called.

Option if the licence (non-commercial, ≤10,000 MAU) is not acceptable: replace
`getDefaultConfig` with `connectorsForWallets` listing `injectedWallet` (EIP-6963
discovers MetaMask, Rabby and others), `walletConnectWallet` and the other
wanted wallets, without `metaMaskWallet`. Regression surface for the C6
review: desktop MetaMask extension (unchanged, via EIP-6963), MetaMask mobile
(moves from the SDK deep link to WalletConnect QR/deep link), sign-in
(SIWE) and reconnect after refresh, Openfund Pay signing. The SDK package
stays in `node_modules` as a transitive dependency but is not bundled when
nothing imports it — confirm with the bundle report (P1). Not removed.

## O13 — Native review of AI-written translations

Every string to review is listed in
[`TRANSLATION_REVIEW.md`](../reviews/v0.9.4/TRANSLATION_REVIEW.md), including
the OPS NEW2 and S1 additions. Translations in ar, ru, zh-CN, es, fr and de are
AI-written and **not reviewed**. A reviewer edits them in Directus (a published
row overrides the dictionary) or in `apps/web-react/src/i18n/content/<locale>.json`
by pull request. **Verify:** each reviewed row is marked in the document with
reviewer and date; nothing may be claimed reviewed before that.
