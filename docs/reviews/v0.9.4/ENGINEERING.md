# v0.9.4 engineering execution record

Started: 2026-11-30. Updated: 2026-12-01. Classification: Engineering, Stability, Security & Architecture Consolidation.

## Baseline and boundaries

- Initial repository commit: `3311f488c9fe5afdb1d77c09e4b8f5a34c05f338` (latest `main` observed at discovery).
- Initial tree: `0ee950c2d650167d412bdc803fb5b2ddc239ed5c`.
- Branch: `agent/codex/v0.9.4-single-region`.
- Final candidate commit: not allocated. This is an incremental work branch.
- Latest official release remains v0.9.3; v0.9.4 is a target, not an official release.
- No release, deployment, production migration, cloud-resource mutation,
  financial-record mutation, payment, payout or settlement was performed.
- Source baseline and every restored file were verified against Git object
  hashes. The direct clone was blocked by DNS; the existing local repository
  supplied known objects and authenticated GitHub reads supplied missing ones.
  The resulting checkout has the exact initial commit and tree, with a shallow
  boundary at that commit. No other checkout was changed.
- Reviewed AGENTS.md, CONTRIBUTING.md, SECURITY.md, documentation index,
  architecture contracts, Feature Status, milestones and ADR 0071.
- No open pull request was returned by the repository query at discovery.
- Port 8080 was unoccupied. Existing local services and databases were left alone.

## Evidence-based execution checklist

The vocabulary below describes this task only. A source change or green test
is not independent acceptance. All remaining work must preserve frozen account
rules, historical financial records, localization and disabled execution gates.
This checklist is current; subsequent increment logs retain their original
observations, including environment restrictions that were later resolved.

| Workstream | Status | Evidence and next action |
| --- | --- | --- |
| 01 Single-region architecture | IMPLEMENTED | Canonical routing, CMS/Backstage/desktop retirement and regression suites implemented. External DNS and deployment acceptance are owner operations. |
| 02 Calendar and terminal news | TESTED | Actual retrieval verified 614 events, historical and upcoming; local run had 316 Actual and subsequent Actions run had 317. Real PostgreSQL restart and terminal DOM acceptance passed across eight locales. Untimed releases remain explicitly outside instant coverage. |
| 03 Rulebook/catalog consistency | IMPLEMENTED | Seven primary-source reference models and generated comparison recorded. Paid base prices unavailable (403) remain null; active commercial catalog and frozen rules unchanged. |
| 04 Backend/database security | IN PROGRESS | Published OF04/09/11/12 assessments reviewed. Compatible dependency fixes only; wallet major migration and Directus entitlement/permission acceptance remain open. |
| 05 Payment/ledger integrity | TESTED | R3 known provisioning failures retain verified evidence with savepoint rollback. PostgreSQL regression and added liability assertions passed on the merged stabilization head. |
| 06 Payout/treasury/accounting | IN PROGRESS | Conservative refund/unallocated liabilities and finalized R9 refund verification, shared unique hash claims, atomic audit and concurrent reuse regressions passed PostgreSQL CI. No settlement performed. The published low-priority RPC/row-lock performance concern remains open. |
| 07 Backstage security/quality | IN PROGRESS | Single backend and named role isolation tested in Actions. Full security acceptance remains open; no production credential changes performed. |
| 08 Open Oracle | TESTED | 64 pure cases passed; synthetic benchmark and calibration reports recorded with workload/environment. No production latency or concurrent-user capacity inferred. |
| 09 Indicators/chart quality | IN PROGRESS | Twenty Pine/indicator cases and merged Web CI passed; provenance, unavailable volume handling and worker bounds reviewed. Independent native reference-platform conformance remains unverified. |
| 10 Open Trade desktop | IN PROGRESS | Canonical global origin and saved-session migration implemented; installer Actions passed on the merged stabilization head. Signing and device acceptance remain unverified. |
| 11 Notifications | IMPLEMENTED | Composite owned cursors and cross-user isolation passed Actions; email malformed-success/acceptance semantics have four passing local tests. No external delivery claimed. |
| 12 Reliability/recovery | TESTED | PostgreSQL 17 exported-snapshot backup/restore drill passed with concurrent writes. Isolated actual-engine profiling passed at 50/200/1000/2000 simulated accounts with unchanged financial fingerprints. At 2000 positions the loop median was 4845.1 ms; this does not establish a one-second loop SLO or concurrent-user capacity. |
| 13 Localization/accessibility | IN PROGRESS | All 91 distinct observed event titles translated across eight locales; RTL/theme/responsive calendar tests passed baseline Actions. Native editorial and full accessibility acceptance remain open. |
| 14 Technical debt | IN PROGRESS | Strict TypeScript leaf modules added alongside full project check; state-based async payment assertions retained. Broader TypeScript/monolith debt is not declared resolved. |
| 15 Tests/CI | TESTED | All 52 stabilization-head and 42 engine-profile-head check runs completed without failures, including separate CodeQL results. Expected publication/deployment jobs skipped. Required checks were preserved. Future changes require their own exact-head CI. |
| 16 Licensing/dependencies | IN PROGRESS | Pinned GPL scraper provenance, source hashes and reversible HTML parser patch recorded. No unsupported dependency overrides or licence conclusions; known major-migration requirements remain. |
| 17 Dormant/future capabilities | TESTED | Five dormancy guards passed; dormant protocol remains outside install/build/test/deploy paths. Financial execution gates remain disabled. |
| 18 Final documentation | IN PROGRESS | English contracts, bilingual developer fallback, research, measurements, recovery, environment and generated README updated. All 18 README sections and 173 images retained. |
| 19 Release readiness | NOT READY | Owner authorized merging green reviewed PRs on December 1. No release or deployment authorized. Upstream access, outstanding assessment and acceptance gaps prevent declaring the entire 19-workstream task complete. |

## First increment — single-origin routing

Status: TESTED within offline policy scope; implementation is not released or deployed.

- Removed geographic redirect generation and the region-choice cookie writer.
- Declared former regional website aliases as canonical Render redirects.
- Preserved document/page allowlists: API reads/writes, auth, payment callbacks,
  streams, upgrades, probes and assets stay in place.
- Kept country-derived language defaults independent of infrastructure.
- Drift detection rejects retained geographic rules, even when disabled,
  and old DNS destinations. It performs no external mutation.
- Fixed a probe false-positive: network failures cannot pass a no-redirect
  assertion, and TLS failures count as failed acceptance checks.
- Public acceptance probes now expose an explicit retired-alias mode targeting
  the canonical global site. They have not been run against production.
- Historical service and feature observations retain their original evidence
  and timestamps; presentation marks them as historical and excludes them
  from the active owner-acceptance queue.
- Database schema, migrations, ownership fences, account snapshots, commercial
  pricing, leverage, treasury and execution gates are unchanged.

## Historical first-increment validation

Executed with Node.js 26.13.0. Results are scoped to this work branch.

| Command | Result | Notes |
| --- | --- | --- |
| `node --test apps/backend/test/regional-routing.test.mjs scripts/cloudflare/test/*.test.mjs` | TESTED — exit 0, 20 passed, 0 failed, 0 skipped | Offline policy, actual backend route inventory, eight locales, middleware and DNS drift fixtures. |
| `npm ci --offline --ignore-scripts --no-audit --no-fund` | BLOCKED — exit 1 | Required markdownlint-cli2 0.24.2 tarball absent from cache; direct npm network unavailable. |
| `npm ci --offline --ignore-scripts --no-audit --no-fund --prefix apps/backend` | BLOCKED — exit 1 | Required viem 2.58.8 tarball absent from cache. |
| `npm ci --offline --ignore-scripts --no-audit --no-fund --prefix apps/web-react` | BLOCKED — exit 1 | React registry metadata absent from cache; peer-resolution warnings emitted. |

| `node --test apps/backend/test/regional-routing.test.mjs scripts/cloudflare/test/*.test.mjs scripts/docs/test/status.test.mjs scripts/docs/test/gates.test.mjs` | TESTED — exit 0, 68 passed, 0 failed, 0 skipped | Complete dependency-free routing, probe, historical-status and documentation-gate regression slice. |
| `gitleaks protect --staged --config gitleaks.toml --redact --no-banner` | TESTED — exit 0 | No leaks found in the staged change set. |
| `git diff --cached --check` | TESTED — exit 0 | No whitespace errors. |
| `npm run docs:write` | TESTED — exit 0 | Regenerated status, retirement registry, README blocks and graphics; branding and all 18 README sections retained. |
| `node scripts/docs/check-links.mjs` | TESTED — exit 0 | 357 Markdown files, 2,966 local targets, 679 image targets; external HTTP availability was not probed. |
| `npm run docs:check` | BLOCKED — exit 1 | Status tests, README, retirement registry, font check and 37 gate tests passed; language check cannot load missing `typescript-js-api`. Later aggregate steps did not execute. |
| `npm run validate:blueprint` | BLOCKED — exit 1 | Missing `js-yaml`; Blueprint not validated locally. |
| `node scripts/docs/check-required.mjs` | BLOCKED — exit 1 | Missing `js-yaml`. |
| `npm run typecheck` | BLOCKED — exit 127 | `tsc` not installed. |
| `npm run build:web` | BLOCKED — exit 1 | Chart prebuild cannot import missing `esbuild`; no build produced. |
| `node --test apps/backend/test/geo.test.mjs` | BLOCKED — exit 1, module failed to load | Missing `express`; integration assertions did not run. |

The two status tests initially failed after the status-header template changed
because its generated README block was stale. `docs:write` restored the output,
then the complete 68-test scoped command passed. The status/history gates
were not weakened to hide that failure.

The first increment changes 37 files; the pull request diff is the exact file inventory.
No dependency version, database migration or security-assessment finding is
claimed resolved in this increment.

The backend CI command now includes every Cloudflare test file, including
the public-probe regression. CI has not yet been accepted on this branch.
The initial routing invocation failed because of an incorrect test import;
that import was corrected and the complete scoped command rerun successfully.
No failure was hidden by skipping a meaningful test.

## Historical first-increment blockers and acceptance

- Full Express geo tests, application suites, Blueprint validation, TypeScript,
  frontend build and full candidate build require the locked dependencies.
- Disposable PostgreSQL migration and financial-system regression tests have
  not been executed. No production database was accessed.
- The existing Backstage regional status request, retired announcement/CMS
  content, frontend regional branches and other active runbooks remain to
  inspect and remove in subsequent scoped increments.
- Owner-applied retired-domain DNS, TLS, edge-rule and Render domain bindings
  require separate public verification. Their declared configuration is not
  evidence that external systems changed.
- No external reference comparison, independent security audit, wallet/device
  acceptance, native translation review or financial acceptance is claimed.

## Draft v0.9.4 release notes — incomplete

Engineering preparation: consolidate canonical website routing on Render;
retire geographic runtime selection while preserving localized pages and
historical evidence. Broader security, calendar, database, payment, chart,
desktop and reliability workstreams remain open. Not publishable until all
eligible workstreams and final acceptance gates are resolved or documented
as blocked with evidence.

## Second increment — application and Backstage retirement

Status: IMPLEMENTED; dependency-free validation TESTED; full CI is the
validation authority for dependency-backed and socket suites.

- Backstage no longer reads or probes a peer origin, including when a stale
  setting remains in an environment. The single GLOBAL status row stays for
  response compatibility. Region-choice controls are removed from marketing
  and guide editing; existing records keep their region metadata on save.
- The browser CMS path has one source order: published CMS, then its
  same-origin last-known-good snapshot. The public runtime identity is GLOBAL.
- Removed the retired announcement fallback and its bootstrap creation. A
  known previously published seed is excluded by stable internal name, without
  deleting or overwriting editor-owned records. Language selection is unchanged.
- Guides and tournament presentation no longer branch on a retired runtime.
  The global backend's existing financial and registration gates remain.
- Bitpin's remaining ticker is a separate read-only Persian public price
  display, not an infrastructure fallback. It is retained under the task's
  requirement to remove integrations exclusive to retired infrastructure.
- Removed the unused Backstage peer-origin variable from Blueprint, local
  example and active environment documentation.

Validation: campaign/guide normalization and saved-write tests: 11 passed,
exit 0. Configuration tests selected by exact name: 2 passed, exit 0.
The complete Backstage HTTP suite was attempted: five cases could not bind
loopback sockets (`listen EPERM`); this is an execution-environment limit,
not a source defect. One added assertion initially expected the wrong error
message and was corrected to the existing origin-validation contract.
No socket tests were disabled or altered to bypass CI. Python syntax was
checked with a writable temporary bytecode-cache prefix. Production JS parses.

At first-increment commit `9ab7740735cf8810d63f70697d642b7e17923b73`, GitHub
Actions run 46436489147 reported success for Web (React + Vite), Render
Blueprint, production server dependency gate, secret scan, desktop IPC,
Open Oracle's isolated suite and contracts. These observations do not claim
acceptance of later commits or all workstreams. Full suites continue in CI.

The owner's clarification confirms: local dependency, network and socket
limitations are documented per test; all workstreams continue, full installs
and builds run in Actions, and Render deployment is manual by the owner.

## CI regression correction — campaign contract migration

Exact affected source: `b0429d89e6495f25db17f84b049d7c1eddecb9bf`.
[Failing Web job](https://github.com/algomanlife/openfund/actions/runs/46437989786/job/141915329354),
step `Unit tests (plans / rulebook seed / markets)`.

The downloaded job logs show two failures in `ui-refinement.test.mjs`:

1. Line 163 expected a GLOBAL campaign to disappear when the browser carried
   an IRAN runtime hint. ADR 0071 intentionally removes that infrastructure
   branch; it returned campaign 7 instead of null.
2. Line 222 dereferenced `fallback.ctaUrl` after a CMS outage. The fallback
   had correctly been removed, so the selection was null.

Root cause: this second campaign regression suite had not been migrated with
its implementation and the rendered announcement tests. This is a real CI
regression in the incomplete test-contract migration, not an npm limitation.
The correction preserves locale, page, schedule, priority, coupon, unsafe URL
and frequency assertions. It adds explicit cases proving that stale runtime
hints cannot switch the global content path, old region-only content stays
inactive, the retired stable seed stays hidden, and it cannot suppress a
valid lower-priority announcement. The outage assertion covers all eight
locales. No test is deleted, skipped, or changed to a permissive assertion;
no application or security gate is changed by this correction.

Local validation: JavaScript syntax and dependency-free routing/documentation
tests are available. The esbuild/jsdom suite is executed by Actions because
its locked local dependencies are unavailable. Current-head CI must confirm
this correction; a pushed commit is not a passing CI claim.

The same run also failed the campaign browser job at
[e2e/test-campaigns.mjs:75](https://github.com/algomanlife/openfund/actions/runs/46437989786/job/141915516063):
it waited for the retired bootstrap announcement. The browser acceptance now
creates its own clearly labelled Persian announcement through the restricted
editor on the already-guarded disposable loopback CMS. It verifies that the
retired seed is absent, preserves RTL/mobile/link-safety/edit/publish/coupon
and dismissal checks, and asserts that the infrastructure selector is absent
instead of trying to uncheck IRAN. It does not restore the obsolete seed or
increase timeouts. This change is included in the same CI correction.

## Follow-up CI observations at f4e32086

Run 46439647885 progressed past the corrected frontend unit step and found
another old runtime assertion in `scripts/release/test/release.test.mjs:21`:
it still expected an IRAN public identity. The corrected assertion exercises
three historical/configured hints, requires GLOBAL in every case, and still
requires the configured safe CMS origin. Unsafe-origin and immutable-build
checks remain unchanged.

The same run's backend API job failed commerce D3 at line 458: the callback
had durably registered its attempt, but the asynchronous verifier still had
status pending after the test's fixed 250 ms sleep. This was not an accepted
underpayment; no paid order was observed. D3 now polls for that exact
transaction's terminal attempt state using the suite's existing bounded
4-second helper, then asserts the same rejected classification and additionally
requires an open review. It also waits for the wrong-receiver attempt before
switching the shared synthetic verifier mode. No production payment code,
amount tolerance, classification or financial eligibility control is changed.
The disposable-database Actions suite must verify this timing correction.


## Informational calendar increment

Reviewed the reference scraper at pinned commit 3fefefd14307df704629b4db85e23275c36c97e3,
including its GPL-3.0 licence and data-rights disclaimer. No source or dependency
was copied. Independently implemented a bounded data contract, persistent cache,
observation updates, explicit timezone handling and attributed stale/unavailable
responses. Added an eight-locale read-only terminal panel with CMS message seeds,
semantic filters/table and RTL-compatible styles. The chart stays mounted.
All provider data uses DOM text nodes. The new table is additive and classified
as CMS-inaccessible. The existing migration already applies schema.sql with its
ownership guard; duplicating the DDL in migrate.js would serve no purpose.

Local backend calendar and environment tests: 17 passed, zero skipped. JS syntax
passed. DOM suite attempted but could not load absent jsdom. PostgreSQL tests
require the guarded disposable loopback CI database. Both commands are required
in Actions. No production provider is configured, no live event is invented and
no commercial news gate or verified-coverage table is changed. See the
[calendar contract](../../integrations/ECONOMIC_CALENDAR.md) for assumptions,
rescheduling limitations, retention and operational acceptance requirements.

At 350978dcb64abb9befbe94134d6f6b2454de6cd3, Web passed in run 46440900412,
including the original reported unit step and corrected release identity test.
CMS role/hardening security, Blueprint, server dependency gate, secret scan,
isolated Oracle and desktop IPC also passed. Other jobs were still running
at observation time; this is not a complete-head CI acceptance claim.


Run 46442682374 at 022df532 passed Web, including the new DOM calendar tests.
Backend API log 141932121193 confirmed D3 now passes, and exposed D4's same
fixed-sleep race: pending/true/null was observed before rpc_unavailable was
recorded. D4 now awaits that exact attempt's RPC result before asserting or
switching verifier mode. The remaining positive asynchronous D2/D5/M4 checks
also await their own provisioning state. Bounded waits and all strict final
assertions remain; negative late-delivery observation windows remain in place.
No production verifier, payment status or security control changes.


## Owner-selected Forex Factory runtime integration

The owner clarified that Forex Factory is already selected. The previous generic
feed boundary was incomplete. This increment wires the actual pinned GPL scraper
as a separate interpreter process, installs its pinned interpreter dependencies
in reviewed build recipes and includes source/licence/provenance in the payload.
Startup and 15-minute refreshes populate the existing persistent informational
cache. Explicit historical CLI ranges and guarded ordinary HTML requests are
implemented. No provider-selection approval is pending.

Actual web observation on 2026-11-30: weekly Forex Factory export returned 106
real events; Forecast/Previous present, populated Actual absent. Calendar HTML
returned 403. These are upstream observations, not mock data or evidence that
the local interpreter ran. A dedicated PR/manual/scheduled Actions job installs
Python dependencies, runs parser regressions and saves actual retrieval evidence,
including restrictions. It performs no release or deployment.

Local Node calendar/process/scheduler tests: 17 passed, zero skipped. Python
syntax passed. Local pip could not obtain python-dateutil; this is an environment
limitation. Runtime live retrieval, historical Actual and full event translation
remain open; the informational calendar is explicitly not marked complete.

Pre-push checks for the real scraper increment: 19 Node calendar/process/env
cases and 12 release tests passed. The environment gate initially found an
inherited PYTHONPATH read; removing inheritance made interpreter imports both
more reproducible and documented. Secret scan passed. First-party whitespace
validation passed; the immutable upstream subset retains its original trailing
blank lines, reported by the whole-tree whitespace check and protected by hashes.


## Notification history correction

The list sorted by created_at and id, but filtered the next page using only
created_at. Notifications sharing a timestamp were silently omitted. The cursor
now compares both fields and still resolves only a notification owned by the
caller. A synthetic 61-row regression checks three pages, no duplication or
omission, foreign-cursor isolation and foreign read-receipt rejection. It runs
in the existing required Backstage operations suite in Actions. Local JS syntax
passed; dependency-backed PostgreSQL execution remains delegated to CI.
No external message or email was sent.


## Desktop and event localization increment

Removed the desktop retired origin and region-selection IPC, startup selector,
peer probes and obsolete enable flag. Packaged-origin checks are stricter: only
openfi.cloud is accepted. Saved retired-region settings normalize to global and
clear the previous session without losing window bounds. Existing sandbox,
permission denial, narrow IPC routes, response caps, idempotency and update
publication checks remain. Local desktop selection: 28 passed; one actual socket
case could not bind loopback (EPERM), with no test disabled.

Calendar terminology now translates all 91 distinct titles in the observed
106-event source export into all seven added locales, retaining source text,
proper names and values. Editor translations win. Unknown future titles stay
explicitly original and fail the live-source translation gate. Descriptions
render as text when the source provides them; absent descriptions are not
invented. Local calendar/localization/process tests: 19 passed, zero skipped.
Native-language editorial review is not claimed.

Actual scraper run 46445069656 passed at ac2a0963 and stored genuine retrieval
evidence; four Python adapter tests passed there. The next live step prints
counts, field availability and upstream diagnostics without substituting samples.

Container job 141941049514 at 210c819 failed because the PR gate rebuilds the
latest official payload, which predates scripts/calendar/requirements.txt. The
recipe now installs Python only when that immutable payload includes the new
backend component. A payload declaring the component must include runner, pinned
requirements, upstream licence and provenance or the image build fails. No
release-integrity check, image smoke test, publication guard or permissions were
relaxed; no image or intermediate release was published.


Real-source validation run 46446715010 retrieved events but correctly rejected
the producer envelope: Python datetime.isoformat emitted six fractional digits
for generatedAt while calendarInstant permits milliseconds. The producer now
serializes generatedAt with timespec=milliseconds and the actual parser test
asserts that contract. The API timestamp validation and live-data gate remain
strict. This was a source integration defect, not an environment limitation.


## Published assessment R3 — verified evidence and ineligible provisioning

The ledger previously rolled back a verified transfer when provisioning raised
a known eligibility error. It now retains the verified transfer and audit event,
rolls back only the new allocation/payment/provisioning subtransaction, and
opens a precise review. The existing migration-pass unique reservation constraint
is handled specifically; arbitrary unique or database failures retain the normal
full rollback/retry behavior. Attempts report rejected/open review rather than
confirmed payment. No financial gate, price, leverage or frozen rule is changed.

Synthetic PostgreSQL tests cover each known eligibility code and a genuine
PostgreSQL unique-violation subtransaction error. They assert retained verified
value and review evidence, pending order, and no challenge, invoice, credited
payment or allocation. Local JS syntax passed; the full disposable-database
payment suite in Actions is required for acceptance. No actual payment, refund,
payout, settlement or customer transaction was used.


## December 1 candidate and dependency PR validation

The complete check-run list, rather than workflow conclusions alone, exposed a
separate high CodeQL annotation at third_party/forexfactory-scraper/src/forexfactory/providers/http.py.
The upstream script/style regular expressions missed whitespace-bearing closing
tags. The candidate uses Python HTMLParser for diagnostic text, documents its
reversible GPL patch and both original/effective hashes, and tests spaced,
case-varied and unterminated script/style input. No CodeQL suppression is added.
The full Python suite requires python-dateutil, unavailable locally, and remains
required in the live-source Actions job. This corrects the earlier incomplete
all-green observation at d98d42e: build/test workflows passed, CodeQL did not.

PR #284 logs showed registry:ws 8.23.0 disagreed with its 8.23.1 lockfile and
manifest-derived README versions were stale. Its follow-up synchronizes metadata
and regenerates README; it does not relax registry or generated-file gates.
PR #283 (Mermaid 12.4.0) passed all checks and was merged by owner instruction.

Candidate local checks: 20 calendar/email cases passed, seven-model comparison
validation passed, and docs:write preserved 18 README sections and 173 images.
Locked dependency-backed builds, TypeScript and PostgreSQL validation run in
Actions; local missing packages are recorded environment limits, not source bugs.
Recovery uses a shared exported read-only snapshot for dump/counts/schema and
streams its checksum. Capital obligations include pending fee refunds,
unconfirmed payment refund cases and verified unallocated value, with conservative
upward cent rounding; no business price, eligibility or frozen rule changes.


Current-head live run 46581080744 installed Python dependencies and passed all
five adapter cases, including the upstream HTML parser correction. It retrieved
107 real weekly events, then failed the translation gate on the newly introduced
Spanish Parliamentary Election. Seven locale translations and a regression were
added. Its HTML diagnostic established explicit America/Los_Angeles metadata;
the adapter now uses that validated IANA zone with date-specific DST instead of
requiring the source to be UTC. Missing/conflicting/invalid metadata remains an
error. New winter/summer parser regressions require the actual CI interpreter.
The recovery job failed before the drill because the Ubuntu apt catalog lacked
postgresql-client-17. Client commands now use the same postgres:17-alpine image
as the service, under the runner UID, preserving the complete restore check.


## Historical acceptance and R9 settlement correction

Real source inspection reproduced a dateutil ValueError on the untimed
`18th-24th` source label. The transport still uses the actual upstream provider;
the adapter normalizes only explicit clocks, preserving IANA/DST conversion and
marking coverage incomplete. Retrieval now keeps successful prior weeks if a
later page times out; URLError.reason is converted into a serializable diagnostic
instead of serializing an exception object. Nine Python cases passed locally.
The complete actual runner then retrieved 614 events with 316 Actual values and
all titles translated; the structured evidence records hashes and environment.
A broader saved-HTML parser observation had 798 in-window events and 389 Actual;
that separate window is not confused with the 614-event full runner result.

Published R9 is implemented using the same existing finalized Arbitrum DAI
verifier as rewards. Exact amount, treasury, recipient and creation-time evidence
are required before the refund is marked paid. A row lock, immutable shared
transaction claim and audit commit atomically. Invalid/arbitrary references,
unfinalized receipts, reused reward/refund hashes and conflicting retries are
rejected. New regressions retain identical retry idempotency, exercise two
concurrent obligations, and verify evidence/claim/audit rollback. No funds sent.
Legacy paid records and the fourth-reward entitlement policy remain unchanged.

Local environment update: locked root/backend/web installs now succeed. Full
TypeScript plus strict leaves, backend lint, 70 backend static tests, 21
calendar/footer/Radar/Heatmap DOM/unit tests, docs:check and production web build
passed. An initial Radar invocation used repository-root cwd and failed to find
its relative source paths; the unchanged suite passed from its documented app
cwd. PostgreSQL initdb was attempted but shared-memory creation was denied; no
local database was created. Docker daemon is absent. Required database tests
therefore continue in Actions, without weakening or skipping assertions.

Owner-authorized merges: #283 at 3f1a3c0352fd6ba091445e10f1fb97e0ab2fe7e9;
PR #284 at 3322b76a1961b9bc8da1a9be07dbe66f673ce9c3, both after their checks passed.
The candidate incorporates their exact dependency updates and current main as
a merge parent, retaining this branch's test additions and generated README.
No branch protection, release or deployment control was changed.


At adaf38374633661a5ac7a56909517f38aa6f7af2 the real-data Actions job passed
with 614 events and 317 Actual values, actual PostgreSQL cache restart and terminal
DOM acceptance across every locale. Backend API logs confirmed the R3 accounting
assertions, R9 exact-evidence lifecycle and concurrent refund claim test passed.
The final IB test correctly rejected its hash 43: the new concurrency fixture
had already claimed the same synthetic hash. Refund fixtures now use a separate
random namespace; intentional reward/refund reuse assertions remain. The IB
case additionally checks HTTP status before reading settlement, exposing future
errors precisely. Production uniqueness and verification controls are unchanged.
Web failed Markdown lint on a line beginning with a PR number; its prose is
corrected and Markdown/language checks passed without rule suppression.

The complete three-indicator/Pine suite passed 20 cases; all 29 existing
Backstage cases passed. Chart benchmark measurements are retained separately.
Live wall time includes upstream stream scheduling/throttling; process CPU is
reported separately and neither is presented as production provider latency.


## Merged stabilization and isolated engine profiling follow-up

PR #282 merged at 8da1ce9d9ba3122aa3a47e2db5f4712fa383041d after all 52
head check runs completed with no failure. The exact tested head was
496d45f78c7388d3d88d3aec87da024838d517fa. PRs #283 and #284 were already
merged. No release publication, production migration or deployment occurred.

Follow-up branch agent/codex/v0.9.4-engine-load measures the existing engine on
a dedicated native PostgreSQL 17 database at 50, 200, 1000 and 2000 simulated
accounts. It refuses remote/shared/nonempty targets and requires an explicit
fixture flag. All financial-domain tables from the existing privilege registry
are fingerprinted before/after; only seeded configuration may start nonempty.
Open position counts are checked against SQL rather than reported from requested
fixture sizes. Environment, pool size, three manually awaited loop passes and
sequential state-view timing are reported; this is not 2000 concurrent users,
live-market capacity or a production SLO. Actual native measurements passed Actions;
local CLI safety regressions passed. Local PostgreSQL shared-memory restrictions
remain an environment limitation, while locked npm installs, web build, full
TypeScript and documentation checks subsequently succeeded locally.


First native engine-load run completed all requested account sizes and financial
fingerprint checks, then its artifact parse failed because existing engine
diagnostics were mixed into redirected stdout. The CLI now has an explicit
--out report path; production engine logging and logic are unchanged. The
workflow validates that separate JSON artifact, and CLI argument regressions
cover malformed output options before any database connection.

## December 1 exact-head acceptance

| PR | Tested head | Merge commit | Completed checks |
| --- | --- | --- | --- |
| [282](https://github.com/algomanlife/openfund/pull/282) | `496d45f78c7388d3d88d3aec87da024838d517fa` | `8da1ce9d9ba3122aa3a47e2db5f4712fa383041d` | 52; no failures |
| [287](https://github.com/algomanlife/openfund/pull/287) | `3983d422a4f4e24771da8ab943baa4ce707ab3c3` | `504045482075250f08a7881044ac78a8d676556f` | 42; no failures |

PRs [283](https://github.com/algomanlife/openfund/pull/283) and
[284](https://github.com/algomanlife/openfund/pull/284) also merged at
`3f1a3c0352fd6ba091445e10f1fb97e0ab2fe7e9` and
`3322b76a1961b9bc8da1a9be07dbe66f673ce9c3`, respectively.
Skipped release-publication and deployment jobs were expected: the owner
prohibited intermediate publication and deployment. No production acceptance
is inferred from these merges.

The [native engine measurement job](https://github.com/algomanlife/openfund/actions/runs/46589917014/job/142444939880)
ran PostgreSQL 17, the unchanged engine and deterministic synthetic marks on an
isolated runner. Each account had one actual SQL position. Financial-domain
fingerprints were unchanged; a second invocation refused the nonempty database.
Three sequential engine passes were measured per size; state reads were also
sequential, with a sample capped at 100 accounts.

| Accounts / positions | Loop median (ms) | Loop range (ms) | State p95 (ms) | State samples |
| --- | --- | --- | --- | --- |
| 50 | 135.8 | 130.9–138.5 | 2.4 | 50 |
| 200 | 479.9 | 474.6–514.5 | 2.8 | 100 |
| 1000 | 2376.4 | 2349.2–2383.5 | 2.3 | 100 |
| 2000 | 4845.1 | 4799.6–4874.9 | 2.2 | 100 |

The measured serial risk loop remains a capacity constraint. These observations
do not establish concurrent HTTP throughput, upstream feed latency, production
hardware performance or an accepted production SLO. The downloadable workflow
artifact retains the full environment and measurement report.

Outstanding acceptance remains explicit: compatible wallet dependency migration;
Directus licence/permission compatibility and owner-controlled credential rollout;
verified paid reference prices; security acceptance; native indicator/device,
editorial and accessibility review; and final owner release readiness. Source
implementation, merged CI, production rollout and independent acceptance are
separate milestones. This record does not mark all nineteen workstreams complete.


## Complete news surface replacement follow-up

The public route /:locale/news and its desktop/mobile navigation links now
share the actual Forex Factory panel with the existing terminal News tab.
The obsolete news footer destination/icon and news script/frame CSP origins
are removed. Shared calendar styling preserves both themes and RTL.

Local production build, full TypeScript and strict leaves passed. Browser
inspection of the actual built React routes verified 198 genuine previously
retrieved events on the Persian website and terminal News tab; Arabic light
theme at 390 px retained RTL without document overflow. These captures use a
read-only in-memory view of the prior real retrieval, visibly marked stale;
they do not establish fresh retrieval or database persistence. The real-source
Actions job now builds the full app and runs the website/terminal browser
test on its actual freshly scraped PostgreSQL cache. Exact-head CI remains
required. Native Chromium launch hit a macOS Mach port restriction locally;
the available app browser supplied the visual inspection without changing
system security settings.


### Desktop acceptance transport regression

Actual main job logs 142487154016, 142487153911 and 142487153846 show
HTTP 502 replies followed by the unchanged 45-second loaded-bars assertion.
Dependency installation succeeded. Native UI acceptance was coupled to the
public deployment rather than an isolated fixture. The test now serves the
existing recorded Gains bars through the unchanged desktop public read bridge
on loopback, refusing every write and unavailable private/stream endpoint.
No production application, origin allowlist, IPC policy or candle assertion
is relaxed. Explicit external mode remains available; generated-signature
financial acceptance retains its separate isolated-backend requirement.
Six transport/bridge tests passed locally; native OS acceptance requires CI.

The real-source job for news head 370fc03b4790bfae76e3128b52f109eb85f267bb
passed all 32 rendered website/terminal locale-theme cases without mocking
calendar requests: https://github.com/algomanlife/openfund/actions/runs/46623276850/job/142558298151.
A separate workflow lint finding was the unused backend-wait loop counter;
the loop now uses that counter to fail explicitly on its final attempt.
Full exact-head checks remain necessary after the follow-up changes.

The first fixture-native attempt exposed a workload mismatch: desktop defaults
are four symbols at one hour, but the existing recording contains only 501
BTC/USD one-minute bars. It produced fewer than 100 aggregated hourly bars.
The fixture journey now explicitly persists four BTC/USD one-minute views
before entering the workspace; no OHLC value, symbol or timestamp is changed
or invented, and the >100-bars assertions remain. Explicit external mode
retains the default multi-market journey. An ordinary public Gains request
returned HTTP 403 locally; no access restriction was bypassed.

All four native OS installer/UI jobs passed on 76c426da, including macOS
x64/ARM64, Windows and Linux. The presentation suite then exposed its old
three-link primary-menu expectation. Its strict ordered expectation now
includes the newly requested internal news link. The real-news browser test
also compares a genuinely populated Actual/Forecast/Previous release,
in addition to the first event (which may be an untimed-value speech).


## Selected-plan availability and isolated reference comparison

The legacy bridge previously inferred purchase readiness from paymentsEnabled
alone. It now displays the exact selected plan’s authoritative catalog state,
uses no-store reads, refreshes on focus and rejects obsolete response ordering.
Failure clears the prior claim. Review navigation creates no order; backend
financial controls and checkout eligibility are unchanged. Exact former
purchase-open defaults are mapped conditionally in all eight locales, while
editor changes and remaining financial disclosures are retained.

Actual React/DOM tests cover changing selection, failed refresh and older
responses; the classifier is added to the full-strict leaf slice. Local
checkout tests passed 15 cases, market/retired-copy tests 19, public-content
tests 49, plan/reference tests 10 and full plus strict-leaf TypeScript passed.

The isolated comparison retains every seven-model source observation and
each complete mapped catalog configuration. It reports absent Pro/Flex/Labs
models, direct differences and explicit unverified/variant-review fields.
Paid source prices remain unverified; no active price, leverage, offer,
purchase control or rules_snapshot is changed. Mutation/drift fixtures
assert that the commercial seeds remain untouched.
