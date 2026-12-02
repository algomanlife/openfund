# Task FIX — remaining launch blockers (2026-12-02)

Source only. Nothing here was deployed, released, tagged or run against
production. Every measurement is local, on disposable PostgreSQL databases with
synthetic accounts and prices. Decision record: [ADR 0076](../../decisions/0076-operator-credentials-and-batched-monitoring.md).

## FIX3 — monitoring pass at up to 2,000 open positions

Machine: Apple M4 (10 cores), PostgreSQL 17.11 local, Node 26, main pool 10 and
loop pool 3 connections (as `server.js`). Median of three passes, each after a
price move on every market (`scripts/ops/engine-load.mjs`). Raw reports:
[engine-load/](engine-load/).

| Open positions | Free trial, before | Free trial, after | Challenge, before | Challenge, after | Challenge + 20 closed trades each, after |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 50 | 40.4 ms | 4.6 ms | 55.2 ms | 10.8 ms | 11.5 ms |
| 200 | 151.3 ms | 12.5 ms | 260.4 ms | 39.6 ms | 30.8 ms |
| 1,000 | 722.9 ms | 37.2 ms | 1,180.1 ms | 99.6 ms | 113.6 ms |
| 2,000 | 1,474.4 ms | 71.2 ms | 3,540.3 ms | 183.8 ms | 222.3 ms |

- "Challenge" is Standard, One-phase and funded Instant accounts in turn, each with
  frozen rules and verified news coverage, one open position each.
- Before, with 20 closed trades per account, the run did not finish the 2,000 step
  within 10 minutes: partial-close slices were looked up by a full scan of
  `trading_positions` per root position (no index on `parent_position_id`).
- PR #287 measured the free-trial scenario on another machine (135.8 / 479.9 /
  2,376.4 / 4,845.1 ms). This machine is about 3× faster, so only the before/after
  columns above compare.
- Six repeated runs of the last column at 2,000 gave medians of 228 to 256 ms. Earlier
  versions of the change were bistable (290 ms or 1,250 ms) because two loop
  statements depended on table statistics; both were replaced.
- **Not within one second:** when every one of 2,000 positions hits its stop in the
  same pass, closing them takes 0.82 s (free trial), 1.93 s (challenge) and
  2.14 s (challenge with history), against 3.70 s and 12.32 s before. Closes run
  three accounts at a time, the width of the loop pool. Detection itself stays
  inside the pass above.
- State reads for the trader stayed at p50 0.5–1.3 ms.

Safety, `apps/backend/test/engine-batch.test.mjs` (disposable database):
the batched and one-by-one passes give identical balances, positions, ledger,
challenge events, equity days and trailing state over one price path with a
daily-loss breach, a take-profit and phase pass, a stop-loss, a trailing breach and
a market that goes stale. Two seeded mistakes in the batch each fail it. A stop-loss
exit and a manual close at once close exactly once in ten rounds, and the
balance reconciles with the ledger. Operator decisions running beside three
passes finish without a deadlock and settle at most once.

## FIX4 — on-chain queue

Claim order is now certificate and certificate status, then trade, then account and
image, by id within each. Test R16: a certificate queued behind 60 account records
is sent first. It fails with the previous ordering. A failure now releases exactly
the unsent rest of the batch; the previous release used `id >`, which priority order
would break.

Drain rate, `scripts/ops/chain-drain.mjs`, 100 round-trip trades through the real
engine and triggers (4 records per round trip: trade and account on open and on
close), the real `ChainRecorder` against a fake chain that waits a fixed time per
transaction:

| Setting | 0 ms per transaction | 500 ms | 1,500 ms |
| --- | ---: | ---: | ---: |
| Committed: batch 10, interval 5 s | 120 records/min | 60 | 30 |
| Measured proposal: batch 50, interval 1 s | — | 112 | 39 |

Records are sent one after another, so no batch or interval goes above
60,000 ms ÷ (time per transaction). With 2,000 accounts each making five round
trips a day the queue gets about 28 records a minute, within the committed rate
at 0.5 s per transaction and near it at 1.5 s. A burst of 2,000 closes queues
about 4,000 records, about 67 minutes at 60 records a minute. Real Arbitrum
Sepolia latency was not measured. **Proposal, not applied:** batch 50 and a 1 s
interval, after measuring real transaction latency on Arbitrum Sepolia; beyond
that, sending in parallel needs nonce management, a separate change.

## FIX7 — desktop workflow on `main`

Run 348 (`1969054`) failed in **Desktop UI acceptance**, while run 347, on the
same tree, passed 18 minutes earlier. At that commit `tests/desktop.mjs` loaded
chart data from the live production backend (`OPEN_TRADE_BACKEND=https://openfi.cloud`).
At 07:57 UTC production answered 502, the chart never loaded and
`page.waitForFunction` timed out at `tests/desktop.mjs:73`. The cross-spawn update
was unrelated. `69c8a525` (already on `main`) moved the test to a recorded local
fixture. The other main-only failure, in **Package internal unsigned build** on
macOS (`hdiutil: couldn't eject "disk2" - Resource busy`, run 46715280149), is
retried once by `scripts/package.mjs` on macOS for that error only; any other
failure still fails. No check was disabled.

## FIX9 — news coverage check

`npm run ops:news-coverage -- --db` (one READ ONLY transaction) or
`-- --url https://openfi.cloud` (public reads only). Local run with the retrieval of
2026-11-30 reproduced (export 200, next week's HTML page 403) and coverage to
three days ahead:

```text
ok: false, reachesAhead: false, htmlRefused: true, exit 2
plans: instant, one-phase, standard — available: false, news_calendar_unavailable
REFUSED: https://www.forexfactory.com/calendar?week=dec7.2026 answered 403. Not retried, no challenge solved, no cookies sent.
Coverage ends 2026-12-05T05:17Z; it must reach 2026-12-09T05:17Z for news-rule plans to be sold.
```

With coverage to nine days ahead it exits 0. The coverage table was unchanged
after both runs. Production was not checked: that is an owner action (O1).

## Owner actions — prepared, not performed

**O1 — one release identity.** Today `/version` reports 0.9.3 `3311f488`,
`official: false`, `not_deployed`; the tag v0.9.3 and Backstage are `2d511a8`.

1. After this pull request and any other accepted work merge, dispatch the main
   batch release workflow with `publish=true` ([RELEASES.md](../../deployment/RELEASES.md)).
2. Let its deploy job deploy the published tag to `openfund`, `openfund-backstage`
   and `openfund-cms` together.
3. Smoke checks, all must pass: `GET https://openfi.cloud/version` → `official: true`,
   `status: matched`, `commit` = the tag's commit; `GET <backstage>/health` →
   `commit` equal to that commit; `GET /purchases/plans` → `available: true` for
   standard, one-phase and instant; `npm run ops:news-coverage -- --url https://openfi.cloud`
   exits 0; `GET /chain/status` → `enabled: true`, `lastTickAt` under a minute old.
4. Rollback: dispatch **Deploy or roll back official** with the previous tag
   (v0.9.3); the additive migrations stay.

**O2 — required checks.** At `d98d42e` every required workflow passed while CodeQL
separately reported a High finding in the pinned scraper's `http.py`. Add these to
the `main` branch protection required status checks, by these exact names:
`CodeQL`, `Semgrep (first-party source)`,
`Trivy (shipping dependencies and infrastructure configuration)`, `Dependency review`.
Keep the current six. Command (owner token):
`gh api -X POST repos/algomanlife/openfund/branches/main/protection/required_status_checks/contexts --input contexts.json`
with the four names as a JSON array. Then confirm that an open pull request lists
them as required.

**O3 — treasury and reserves.** Set `TREASURY_WALLET_ADDRESS` (public address, Render
`openfund`). Record the operational and risk reserves in Backstage (Economy →
Reserves; rows in `capital_reserves` kinds `operational` and `risk`). Verify:
`SELECT DISTINCT ON (kind) kind, amount_usd, set_by, created_at FROM capital_reserves ORDER BY kind, id DESC;`
returns both kinds, and the Transparency page no longer shows "not configured" or
an Unknown allocatable capital.

**O4 — CMS origin.** Change `CMS_PUBLIC_URL` on `openfund` from
`https://openfund-cms.onrender.com` to `https://cms.openfi.cloud`. Afterwards,
`/react/runtime-config.js` names the new origin. The page CSP `connect-src` and
`frame-ancestors` include `https://cms.openfi.cloud`, and nothing else is added.
The Directus visual editor opens the site in its frame. Public pages still load
content when Directus is stopped (the `/cms` snapshot).

**O5 — MetaMask SDK.** Neither application connects through the MetaMask SDK. The
website uses wagmi `injected()` (EIP-6963 discovery) and, when a project id is set,
WalletConnect. Open Trade has no `@metamask/sdk` in its lockfile. The website
lockfile carries `@metamask/sdk` 0.33.1 only as a dependency of
`@wagmi/connectors`. Removing it needs an override or a connector package without
it. Regression surface for that change: sign-in in MetaMask desktop, Rabby,
mobile through WalletConnect, account and network switching, sign-out, and the
Labs/airdrop/certificate pages that read the session. Decision is the owner's; not
changed here.

**O6 — native review.** [TRANSLATION_REVIEW.md](TRANSLATION_REVIEW.md) lists all
110 dictionary strings whose ar, ru, zh-CN, es, fr or de text an AI agent wrote in
pull requests 294, 295, 298 and this one. Also AI-written: the ru, es, fr and de plan
names in `apps/web-react/src/data/planNames.ts` and the ru and es certificate
text. None has had a native review.

## Not verified, and why

- Production: nothing was read or changed (O1–O5 are the owner's).
- Real Arbitrum Sepolia transaction latency (FIX4 uses a fixed fake latency).
- Mass exits within one second (2.1 s measured, above).
- Directus `legal_documents`: the built-in Terms version is now `2026-12-02`; a
  published `terms` row wins and must carry a version, or orders are refused
  (`terms_not_published`).
- The tournament terms are still a draft row; registration opens only after the
  owner publishes them.
- `/:locale/operations/payouts` asks for the service token in a browser. With
  operators enabled it no longer works without an operator credential. Backstage
  is the supported console.
- The guide video frames still show the earlier wording; they were not re-recorded.
EOF
true