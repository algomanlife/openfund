# Feature status

## Review 510

The terminal groups Gains closing events by UTC day. Corrected candles replace earlier values at the same open time. Publishing requires valid cycle waits and both guide titles. Telegram retries failed writes and support lists can resume from a reference.

## v0.9.4 single-region routing preparation

**Completed (released in v0.9.4; historical section kept for its record).** The canonical origin
and desired Cloudflare policy follow ADR 0071. Browser navigation on former
regional aliases points to `openfi.cloud`; APIs, callbacks and streams stay
in place. Geographic redirect generation and region-choice cookies are
removed; all eight language defaults remain. Source-level regression results
and subsequent frontend/CMS and Backstage retirement increments are in the
[engineering checklist](../reviews/v0.9.4/ENGINEERING.md).

Open Oracle is **Completed (released in v0.9.0 and deployed on GLOBAL on 2026-11-27)** as the Openfund pricing service ([ADR 0059](../decisions/0059-open-oracle-pricing-service.md)): the backend market-data role aggregates three independent sources into one composite per market, the demo engine executes only on usable composites, and the public `/api/oracle/*` REST and SSE API serves them (GLOBAL `/api/oracle/status` reported 496 markets and 161 joined markets on 2026-11-27). **In Progress (in source, unreleased):** dYdX and Lighter as fourth and fifth price sources with GAACP-v2 `MULTI_SOURCE` composites ([ADR 0080](../decisions/0080-dydx-and-lighter-price-sources.md)); endpoints and joins checked locally only. **In Progress (in source, unreleased):** the catalog, candles, virtual order book and trades through `/api/oracle/markets…`, so the website and terminal read all market data from Open Oracle, and the Open Oracle mark in the terminal instead of venue names ([integration](../integrations/OPEN_ORACLE.md)). **In Progress (branch `agent/claude/open-oracle-optimization`, not merged; owner review of the pricing rule pending):** GAACP-v3 quorum outlier exclusion and the 5 % agreement bound, request-time dating of receipt-time sources, event-driven evaluation, the SSE stream fix (clients were closed at their first large update) and shared venue reads, measured with the new load test ([ADR 0083](../decisions/0083-open-oracle-quorum-outliers-and-load-review.md), [load test](../research/OPEN_ORACLE_LOAD_TEST.md)); verified with fake providers and a local PostgreSQL 18 test database only. **In Progress (branch `agent/claude/oracle-symbol-aliases`, not merged):** forex and metal markets join Lighter and the Hyperliquid `xyz` builder dex through a reviewed symbol alias table (gold `XAU/USD` with Lighter `XAU` and Hyperliquid `xyz:GOLD`), so 13 single-source markets reach two or three sources ([ADR 0087](../decisions/0087-open-oracle-forex-and-metal-symbol-aliases.md)); checked live against the public venue endpoints on 2026-12-11, not deployed.

Admin operators and access levels are **Completed (released in v0.9.0 and
deployed on GLOBAL on 2026-11-27; not yet owner-accepted)**: named Backstage operators with
roles `owner`, `finance`, `support`, `content` and `viewer`, checked by the
backend per path, with the verified operator in the audit trail. Enforcement
starts when the owner creates the first operator
([operations guide](../backstage/OPERATIONS_GUIDE.md#add-operators-and-access-levels)).
Shared persistent rate limits and backend ESLint are **Completed (released in
v0.9.0 and deployed on GLOBAL on 2026-11-27)**. Evidence: `test/admin-operators.test.mjs`,
`test/rate-limit-store.test.mjs`, Backstage server tests and the
[2026-11-27 security assessment](../security/SECURITY-ASSESSMENT-2026-11-27.md).

Release stabilization is **In Progress**. The PostgreSQL 17 release gate
recorded a deadlock between free-demo equity sampling and fixture cleanup.
The fix locks the account before the regional ownership trigger runs. The
website smoke test checks locale selection and persistence on Challenges
in all five languages. Release-gate and deployment acceptance are pending.

Backstage operations is **Completed in source (merged to `main` via PR #132;
shipped in release v0.6.5; GLOBAL Backstage serves unreleased `cd057fa`, which
contains it, as of 2026-11-18; v0.6.6 aligns it with the release commit)**. Beyond the
initial owner workspace it covers partner review and commissions, finance
(expenses, reserves, obligations, treasury refresh), a unified audit trail,
trader suspension, the commercial coupon wizard, support replies and
departments, notification records, a read-only live risk board, global
search and a Content workspace over Directus. Evidence: backend
`test/backstage-operations.test.mjs`, Backstage server tests and the
browser acceptances `e2e/test-backstage-operations.mjs` and
`e2e/test-backstage-content.mjs` (the latter against a disposable Directus
11.17.4). Production needs the owner steps in the
[launch parity runbook](../deployment/LAUNCH_PARITY_RUNBOOK.md). See the
[operations guide](../backstage/OPERATIONS_GUIDE.md).

Trader Inbox and in-app notifications are **Completed in source (merged;
release v0.6.5; deployed on GLOBAL Web/API and IRAN at `a87804a`, verified
through `/version` on 2026-11-18)**, including `purchase_paid`: `/{locale}/{prop|perpetual}/inbox` with payout,
support and challenge notifications and support conversations. No email is
sent. A Telegram channel for Prop traders is **In Progress** (released in v0.15.4
and deployed, inactive until the owner configures the bot; [ADR 0088](../decisions/0088-telegram-notification-channel.md)).

## Launch scope and journey acceptance — 2026-11-20

Launch classification (workstream H). The evidence is the browser suites listed
in the [journey acceptance report](../reviews/journey-acceptance-2026-11/REPORT.md).
They run locally against a disposable database with generated test wallets.
"Required check" means CI (`Backend (API + engine)`) or `Release package gates`
runs the suite. None of this is deployed acceptance. Real-money and real-wallet
acceptance stay **Blocked** on owner authorization.

| Capability | Status | Scope |
| --- | --- | --- | --- |
| Prop evaluation (purchase via test seam, start, trade, pass, daily/maximum-loss fail, minimum trading days, notifications) | Completed (local; simulated accounts) | Launch-essential | `test-challenge-lifecycle` (pass), `test-journey-acceptance` J2–J5 (fail paths, trading days, inbox), `test-controlled-challenges` (two-step); required checks |
| Funded-demo progression (final-pass review → funded demo → simulated payout) | Completed (local; simulated settlement only) | Launch-essential | `test-controlled-challenges`, `test-backstage`, `test-payout-operations`; real payout settlement Blocked |
| Perpetual (product shell, wallet-scoped terminal, Gains portfolio reads) | In Progress (read-only; no execution). **Hidden from every user-facing surface by owner decision (2026-12-03)**: the product switch, profile, account lists and the CMS terminal link show only Prop; the routes and code remain. **The requested Gains trading product is not implemented**; see the [execution RFC](../architecture/PERPETUAL_EXECUTION_RFC.md). Readiness batch ([ADR 0047](../decisions/0047-perpetual-gains-read-only-readiness.md)): read-only integration and simulation complete, tested locally on branch `agent/claude/gains-readiness` (2026-11-20); not CI verified, released or production-verified | Post-launch | `test-terminal-completion`, `test-terminal-layout`, `test-perpetual-readiness` (59 checks: one session across products, wallet change/disconnect, refresh, freshness states, 5 locales × 3 viewports); on-chain execution Blocked |
| Live execution (Gains / Perpetual on-chain orders) | Blocked (disabled; external approval required) | Post-launch | No suite by design; the approvals still required are listed in the [execution gate](../integrations/GAINS.md#execution-gate). Blockers and owners: [readiness report](../reviews/gains-integration/READINESS.md#10-production-blockers-and-required-approvals) |
| Perpetual UI lifecycle simulation (test-only) | Completed (merged #169; deployed on GLOBAL at `main` `9f8b171` (`/version` checked 2026-11-23; not yet in an official release); not a trading capability) | Post-launch | `test-perpetual-simulation` (23 checks), Playwright-injected simulator with a visible banner, no writes |
| Advanced orders (market/limit/stop, SL/TP, partial close on the practice engine) | Completed (local; simulation) | Launch-essential | `test-terminal-risk-workspace`, `test-terminal-completion`; lot sizing Blocked on an approved contract specification |
| Market Heatmap | Completed (released in v0.9.4 via #333; `/en/prop/heatmap` and `GET /api/oracle/overview` answer 200 on openfi.cloud, checked 2026-12-09). Now priced only by Open Oracle through `GET /api/oracle/overview` (Openfund catalog markets, grouped by leverage cap or asset class); no Hyperliquid source or copy on the page. Implemented in #333 (2026-12-03) | Post-launch | `test-heatmap-radar` (required); live feed `test-heatmap-radar-live` (non-blocking); `apps/backend/test/open-oracle.test.mjs` (overview) |
| Trade Radar | Completed (local; fixed fixtures) | Post-launch | `test-heatmap-radar` (required); live feed non-blocking |
| Footprint chart | In Progress (deployed acceptance pending) | Post-launch | `test-footprint` (flag-off path in CI); live order-flow acceptance pending |
| Notifications (in-app inbox) | Completed (deployed in v0.6.5; no external delivery) | Launch-essential | `test-journey-acceptance` J4, `test-backstage-operations` (support reply); required checks |
| Telegram notifications (Prop: trades with trade cards and the Arbiscan link, SL/TP set, changed and hit, near-fail warnings, every in-app notification, account dashboard with `/status` and `/positions`) | In Progress (released in v0.15.4 at `929410f` and deployed to GLOBAL on 2026-12-15; verified locally against a disposable PostgreSQL database with a fake Bot API; v0.15.5 at `0c23914` adds the labelled header button; v0.15.6 at `3e38a2f` (deployed to GLOBAL, verified 2026-12-19) adds every inbox notification, SL/TP changes, trade cards and the account dashboard; on 2026-12-19 production answers 401 to an unsigned `POST /telegram/webhook`, so the bot variables are set and webhook mode is on; webhook registration and a delivered message are not yet verified in production) | Post-launch | `apps/backend/test/telegram.test.mjs` (`npm run test:telegram`, 25 tests: linking, webhook secret, relay, SL/TP changes through the real engine, every notification kind, trade cards and the Arbiscan link of the on-chain record, near-fail levels, rate-limited sender, 403 stop, commands and dashboard); [ADR 0088](../decisions/0088-telegram-notification-channel.md) |
| Brand Ambassador program | Completed (local) | Post-launch | Backend partner tests, `test-backstage-operations` (application review); no browser trader journey |
| Verified Trading Coach program | Completed (local) | Post-launch | Backend partner tests; no browser journey |
| Hybrid Governance | Completed in source (local); not active | Post-launch | Backend governance tests; public page rendered by `test-locale-matrix`; no council seated |
| Governance hero council chamber (illustration) | Completed (merged #185; deployed on GLOBAL at `main` `9f8b171` (`/version` checked 2026-11-23; not yet in an official release)) | Post-launch | `features/governance/CouncilChamber.tsx`; example votes only, rules match `governance-rules.js`; `test/council-chamber.test.mjs`, `e2e/test-council-chamber.cjs` |
| Open Trade desktop (Electron) | In Progress | Post-launch | Source follow-up (unreleased): sandboxed public Oracle market bridge; `tests/public-oracle.test.mjs` covers read-only routing, credential isolation and response bounds; packaged chart CI pending. 0.0.4 unsigned experimental beta published as the GitHub pre-release [`open-trade-v0.0.4`](https://github.com/algomanlife/openfund/releases/tag/open-trade-v0.0.4) (five installers, SHA-256 verified 2026-11-21); the Applications page links them (branch `agent/claude/desktop-downloads`) with an [install guide](../releases/OPEN_TRADE_INSTALL.md). [Acceptance record](../../apps/open-trade/ACCEPTANCE.md); signing, notarization, real-wallet and clean-machine acceptance Blocked ([owner setup](../releases/OPEN_TRADE_0.0.3_OWNER_SETUP.md)) |
| Openfund Protocol | Completed within source scope (dormant) | Post-launch | `packages/openfund-protocol/` compile/test foundation; venue routing Planned |

Launch-essential journeys also covered by required checks: SIWE on Arbitrum
One (42161), session restore, wallet switch, logout, expired session, checkout
in fa/ar/en at phone and desktop widths, and order recovery
(`test-wallet-connect`, `test-security-browser`, `test-journey-acceptance`,
`test-depay-checkout`).

Real payout evidence recording is **In Progress**. Backstage adds reward
inspection and a disabled-by-default Arbitrum One DAI verification action.
Production activation requires security acceptance.

Controlled challenge acceptance is **In Progress** on main.
Wallet-bound zero-payment purchases, isolated rule snapshots and simulated
payout settlement are implemented for the two private test lineages.
Owner acceptance is pending. See the
[operator procedures](../payments/CONTROLLED_CHALLENGES.md).

**In Progress** — funded reward settlement checks finalized Arbitrum One DAI
evidence in the existing review API. Historical paid records and issued
certificates remain available. Isolated payout, IB settlement, appeal and two-database replay checks passed.
Production policy activation and live treasury reconciliation remain pending. See [funded settlement](../economy/FUNDED_SETTLEMENT.md).

2026-11-11 P0 SIWE production-domain correction (**source branch; not deployed**):
`POST /auth/verify` returned `400 invalid_domain` on both public domains while
the onrender host reached signature validation. The effective Render
`ALLOWED_DOMAINS` contained only the onrender host. The Blueprint now lists
all three serving hosts, and CI exercises signed SIWE, owned profile,
session restore, logout, wallet switching and domain rejection for both
production HTTPS origins against an isolated local server. Real wallet
acceptance on the deployed site remains **Blocked** until an approved deploy
and device/browser verification. WalletConnect mobile access is separately
unconfigured (`VITE_WALLETCONNECT_PROJECT_ID` absent); injected wallets are
not dependent on it.

2026-11-10 production-readiness branch (`codex/production-readiness`, since
merged to `main`, **not deployed**): Arbitrum-only wallet/SIWE/checkout, DePay request/callback/event
signature verification, coupon engine with a zero-payment flow, an explicit
database-enforced order lifecycle, and the Economy › Governance / Ambassador (IB)
restructuring. Statuses below marked "(branch)" describe that branch only.
Production on 2026-11-10: `/version` commit `0c45594` (manifest 0.4.4,
`official: false`), `paymentsEnabled: false`, `PURCHASE_PAYMENT_CHAIN=11155111`,
no payment/DePay/admin secrets configured.

2026-11-10 reconciliation (read-only checks): production serves **v0.4.4**
(`c1cb707`) on `openfund.cloud` and `openfi.cloud` (`/version` matched on both),
and `paymentsEnabled` is `false`. Work merged to `main` after v0.4.4 (Economy,
Transparency and partner programs, extra locales, Whitepaper v1.0, terminal Chart
tab with Quick Trade, Hybrid Governance v1.0) is **unreleased and not deployed**;
open pull requests are not on `main`. The dated notes below are history. The
wallet sign-in `ALLOWED_DOMAINS` item below was not re-probed on 2026-11-10.

2026-11-08 v0.4.2 release batch: `main` contains PR #50 (Persian terminal
RTL/mobile), PR #51 (system-default theme) and PR #52 (Prop engine audit),
plus release-driven deployment ([ADR 0013](../decisions/0013-release-driven-production-deployment.md)).
Release automation is **Completed** in source scope; its first live run is
the v0.4.2 publication. Dual-domain serving (`openfi.cloud`,
`openfund.cloud`) is **Completed** for HTTPS and routing; wallet sign-in on
both custom domains is **Blocked** until `ALLOWED_DOMAINS` on the Render
service lists them (live probe returned `invalid_domain` on 2026-11-08).
Check the GitHub Release and `/version` for publication and deployment.

2026-11-08 theme preference update (PR #51, in the v0.4.2 batch): when no explicit
choice exists, the application initializes from the OS light/dark preference
and follows later OS changes. A manual toggle saves an explicit choice and
takes priority across routes and reloads. `of-theme` remains the resolved
legacy value; `of-theme-choice` records user intent. Browser-level Force Dark
Page overrides cannot be disabled by website code; the owner Opera profile
required a per-site exception for `openfi.cloud`. PR #50 is merged into
`main`, while the live immutable v0.4.1 is still `b8389ca`.

Historical v0.4.1 stabilization checkpoint (2026-11-07, before release): v0.4.0 is the published and
deployed version. Runtime CMS configuration, a complete local bootstrap and
public translation permission narrowing are merged source work. The iframe
theme-state repair remains **In Progress** after post-merge CI exposed a
product-switch timing race. A fresh Directus 11.9.1 database completed the
bootstrap twice without duplicate rows. Production CMS still returns 403 for
the `ui_messages` translation query; production migration, full CMS coverage,
passing post-merge CI and deployed browser acceptance remain **Blocked**. See
[v0.4.1 audit](../reviews/_archive/v0.4.1/AUDIT.md).

P0 audit correction: the earlier mutable 8080 preview lost its frontend manifest and was unversioned. Clean-context real clicks verify white light canvases, not the owner Opera profile (permission unavailable). Final candidate hashes, pipeline outcomes and canonical extracted-archive captures are tracked in [P0 evidence](../assets/screenshots/manifest.json). Historical captures and prior matched-runtime claims do not identify the final build. Official v0.2.0 and integrated base `d05b4b8` remain unchanged; owner acceptance is open.

Canonical capability register reconciled with integrated source `d05b4b88fc2776e09bf1a701254ac229e8145a7f`: PR #42 is merged but unreleased. Official v0.2.0 remains `561e7f3101f3a43376068d9bba1a87c30e2b7d71`, including PR #40/#41. The `qwen/community-theme-readme` addendum is locally captured and UNRELEASED; white-theme and bilingual local refinement acceptance is verified with exact white canvases and text contrast >=4.5; official/deployed acceptance remains open. [Current evidence](../reviews/community-theme/DELIVERY.md). Official local startup at port 8080 and deployed acceptance remain separate gates. The requested v0.2.1 is unallocated and needs coordination with the Conventional Commit minor-bump policy. This is not a production readiness certificate. [Historical audit](../reviews/website-refresh/AUDIT.md) · [Release boundaries](../deployment/RELEASES.md).

Statuses: **Completed** = implemented within the stated boundary with repository evidence; **In Progress** = partial delivery remains; **Planned** = future work; **Blocked** = explicit prerequisite prevents completion. Completed rows do not imply real-world wallet, network or deployment validation unless separately evidenced.

| Capability | Status | Scope |
| --- | --- | --- | --- |
| React product shell and hash routes | Completed | [Router](../../apps/web-react/src/main.tsx); `/react/#/{locale}/…`; Persian/English and RTL retained |
| Openfund gateway (one-screen animated solar system, hero line, three actions) | Completed (released in v0.9.2; GLOBAL runs v0.9.2, verified 2026-11-28). Black hole, spacecraft, rock collisions and the opt-in NASA black hole sound: merged via #252, not released | `features/home` (`solarScene.ts`); fixed between header and price strip at every viewport; light theme and reduced motion covered by `e2e/test-landing-motion.cjs` |
| Search-engine documents (server-written head, JSON-LD, link-preview banners, real 404/4xx/5xx pages, 301 for duplicates) | Completed (released in v0.9.3; JSON-LD heads and real 404 pages answer on openfi.cloud, checked 2026-12-09). Google Search Console: `openfi.cloud` is verified as a Domain property by DNS (a `google-site-verification` TXT record on the zone; the property was added 2026-12-08 and has crawl data). The HTML-tag token `GOOGLE_SITE_VERIFICATION` is therefore not needed and stays empty. The sitemap `https://openfi.cloud/sitemap.xml` answers 200. The robots.txt critical error came from the retired `iran.openfi.cloud` (Liara, HTTP 502); its DNS records were removed on 2026-12-09, and Google clears the report after its next crawl | `apps/backend/site-pages.js`, `errors.js`, `seo-pages.json` (from `scripts/seo/extract-pages.mjs`), banners from `scripts/seo/og-banners.mjs`; `apps/backend/test/site-pages.test.mjs`. Verified locally against the running backend: status codes, single head tags, Product offers from the plan catalog, hydration |
| Market discovery | Completed | `features/markets`; Open Oracle with venue fallback, including an empty catalog; instrument counts vary |
| Airdrop | Completed (released in v0.9.2; GLOBAL runs v0.9.2, verified 2026-11-28) | `/:locale/airdrop`: five achievements with badges from valid certificates, claims with public post links, Backstage review and payment record ([ADR 0067](../decisions/0067-airdrop-achievements.md)); cash or prizes, never a token |
| Product switcher and deployed-build stamp | Completed (merged via #358, released in v0.10.0; GLOBAL runs v0.13.0; route answers 200 on openfi.cloud (checked 2026-12-09)) | Header switcher beside the logo: Open Bot (`/:locale/open-bot`, fa/en landing page linking to bot.openfi.cloud), Open Trade (`/:locale/apps`) and Open Chart (`/:locale/openchart`, see Open Chart); a stamp under the logo names the version and commit reported by `/version` |
| Open Chart (phase 1: chart with symbol tabs) | Completed (merged via #361, released in v0.10.0; GLOBAL runs v0.13.0; `/en/openchart` answers 200 on openfi.cloud (checked 2026-12-09)) | `/:locale/openchart` (all locales, noindex app route): Vela workspace from the terminal with symbol tabs (max 12); saved per wallet to `GET/PUT /chart/workspaces/openchart` scopes `doc:tabs` and `doc:tab-<n>` after SIWE sign-in, memory-only for guests (`public/legacy/open-chart.js`, `chart-workspace.js`); switcher and Resources menu box. Not verified with a signed-in wallet in a browser; unit-tested against a mocked API |
| Open Chart (phase 2: app bar, symbol search, terminal page) | Completed (merged via #362, released in v0.10.0; GLOBAL runs v0.13.0; `/en/prop/openchart` answers 200 on openfi.cloud (checked 2026-12-09)) | Phase 1 merged (#361). Phase 2: one compact app bar with Openfund branding, symbol tabs and wallet; React symbol search dialog with logos from `public/assets/symbols/` (cryptocurrency-icons CC0, flag-icons MIT, Simple Icons CC0, @web3icons/core MIT; 219 of 375 crypto bases, all 18 currencies, 31 stocks have a logo, the rest a drawn badge); terminal page `/:locale/{prop,perpetual}/openchart`. Verified locally in a browser as a guest; signed-in saving not verified in a browser |
| Open Chart replaces the terminal Chart tab | Completed (merged via #363, released in v0.10.0) | Terminal Chart tab retired (RETIRED.json `terminal-chart-tab`); `/:locale/{prop,perpetual}/chart` redirects to `/openchart`; Radar and Heatmap links open their symbol as a tab (`of-terminal-symbol` handshake, `__openChart.open`); Open Chart bar follows the locale direction with a visible symbol search. Verified locally in a browser as a guest |
| Product landing pages for Open Bot, Open Chart and Open Trade | Completed (released in v0.15.3 at `6f171f1` and deployed to GLOBAL on 2026-12-14; `/fa/bots`, `/fa/charts`, `/fa/trade` and `/en/bots` answer 200 on https://openfi.cloud; locale copy beyond fa and en awaits the owner's translator review) | `/:locale/bots`, `/:locale/charts`, `/:locale/trade` in every locale, laid out like `/:locale/challenges`: hero with the solar scene and a live product piece, an option picker with facts and one action, features, steps and short answers (`features/products/`). On a product's pages the first header menu belongs to that product; Markets, News, Economy and Resources stay. The product switcher, home gateway and error pages open these pages. Copy in fa and en with dictionary translations in ar, ru, zh-CN, es, fr and de |
| Open Chart desktop-ready bar, timeframes, layouts and tab previews | Completed (merged via #364, released in v0.10.0) | Open Chart logo and terminal day/night switch in the bar; terminal Openfund chart mark in the plot; tab hover preview (snapshot via Vela `renderer.screenshotCanvas`, else 48h line from Open Oracle candles); 15 timeframe presets in sections plus typed timeframes up to 30 days (`gains-adapter.js` `resolution()`), saved per wallet in `doc:timeframes`; Vela multi-chart layout with sync, saved per tab. Verified locally in a browser as a guest; signed-in saving not verified in a browser |
| Open Chart desktop app (macOS, Windows, Linux) | In Progress (source merged via #365 and part of v0.10.0; no desktop build of the Open Chart app has been published as a GitHub release yet) | `apps/open-chart-app/`: Electron window on `<origin>/<locale>/openchart` (default https://openfi.cloud), sandboxed, navigation limited to Open Chart pages, device permissions refused; internal unsigned installers via `.github/workflows/open-chart-app.yml`. macOS arm64 package built and launched locally; Windows and Linux packages only from CI; no signing, no distribution; wallet connection in the app not verified with a real wallet |
| Open Chart volume, tab drag, watchlist, calendar and Pine Editor | Completed (merged via #366, released in v0.10.0) | Candles from `/api/oracle/markets/:m/candles` carry `volume` (USD traded on joined Hyperliquid and dYdX markets, `OpenOracleService.candleVolumes`); Vela volume capability on. Tabs reorder by drag or Alt+arrows (`__openChart.move`). Right rail panels (`src/features/open-chart/panels/`): watchlist (`doc:watchlist`), economic calendar (`/api/calendar/events`), Pine Editor (`doc:scripts`, `__openChart.runScript`). Verified locally in a browser as a guest (calendar against the live API); signed-in saving not verified in a browser |
| Smart contracts page | In Progress (page released in v0.9.2; contracts not deployed) | `/:locale/smart-contracts`; addresses from `GET /chain/status` |
| Public service status page | In Progress (source and local verification; not merged or deployed) | [ADR 0085](../decisions/0085-public-service-status-page.md); `/:locale/status`, `GET /api/status`, `apps/backend/service-status.js` (per-minute checks, 48 h minute rows, 400-day daily counts, incidents), Backstage outside check `GET /status/probes`; second outside check from Ohio ([ADR 0086](../decisions/0086-status-probe-in-a-second-region.md), `openfund-status-probe`, not deployed); summary, filters, per-service details panel (last 60 minutes, response-time statistics), Open Oracle panel from its public endpoints; `test:status`, Backstage server tests. History starts at deployment; no alerting |
| Terms of Use and Privacy Policy | Completed (released in v0.9.2; GLOBAL runs v0.9.2, verified 2026-11-28) | `/:locale/terms`, `/:locale/privacy`, five locales, footer links, Directus override ([ADR 0065](../decisions/0065-no-kyc-terms-and-privacy.md)) |
| No KYC | Completed (owner decision 2026-11-28) | Wallet owner is the account owner; migration review has no identity step ([ADR 0065](../decisions/0065-no-kyc-terms-and-privacy.md)) |
| Home hero card trader journey (evaluation → target → verification flip → funded loop) | Completed (merged #188; deployed on GLOBAL at `main` `9f8b171` (`/version` checked 2026-11-23; not yet in an official release)) | `features/home/heroJourney.ts`; illustration only, no real account data; `e2e/test-hero-journey.cjs`; checked at 360–1920 px, RTL/LTR, dark/light, reduced motion |
| Footer "alien trader" banner (shared site footer) | Completed (merged #189; deployed on GLOBAL at `main` `9f8b171` (`/version` checked 2026-11-23; not yet in an official release)) | `features/footer`; decorative, lazy, illustrated SVG (raster swap documented in [Footer banner](../website/FOOTER_BANNER.md)); `e2e/test-footer-banner.cjs` |
| Compact terminal presentation | Completed | [Local acceptance](../reviews/terminal-ui/DELIVERY.md); both products/languages, 74px header, non-scrolling form at four desktop sizes; no production or execution change |
| Shared Vela terminal | Completed | [Product architecture](../architecture/PRODUCT_TERMINALS.md); one workspace, independent Prop/Perpetual adapters |
| Gains market-data adapter | Completed | [Integration](../integrations/GAINS.md); REST candles/metadata and WS marks; separate [VOB/Trades resources](../integrations/GAINS_DEPTH.md) are now connected |
| Prop virtual account and ledger | Completed | [Engine](../../apps/backend/engine.js), [schema](../../apps/backend/schema.sql); the automatic free_demo account is retired (ADR 0062, implemented, not yet released): sign-in creates no account; challenge and trial accounts fund at their size; preserved legacy DAI history, idempotent funding |
| Prop order lifecycle and risk controls | Completed | Market/limit/stop, SL/TP, cancellation, partial close, liquidation; owner-scoped retries and transactional updates; simulation only |
| Shared Decimal valuation | Completed | [Math](../../apps/backend/trading-math.js); fees/spread and stale values; no Gains contract parity |
| Execution guarantee (zero spread, zero slippage, exact stop-loss and take-profit, all accounts) | Completed; released in v0.9.4 and deployed on GLOBAL (`/version` 0.9.4 `4c54371`, 2026-12-03; [ADR 0069](../decisions/0069-trader-performance-business-model.md)) | `trading-math.js` `spreadPct` is zero on every market, so market orders open and close at the Open Oracle mark and the order preview shows the same price; limit and stop orders fill at their target, also when the price gaps through it; stop-loss and take-profit close at their own level, also on a gap (`engine.js` `#autoExit`); liquidation and rule-breach closes stay at the mark. The chart's execution markers and the ledger use the same fill price. The terminal's Prop Details card shows zero spread, zero slippage and exact stops. Evidence: `engine-audit`, `unified`, `trading`, `instruments`, `engine-rules` and `financial-invariants` tests (gap cases for stop-loss, take-profit and stop orders). Released in v0.9.4; CMS copy that still says *planned* is listed for the owner to update. Still to do: the execution-cost line for real capital before any allocation |
| Revenue Model page (`/:locale/revenue-model`) | In Progress (redesign on `agent/claude/revenue-model-redesign`, not merged or released) | Five revenue sources with their state, an animated money flow and original drawings ([ADR 0091](../decisions/0091-revenue-sources-and-order.md)); `features/economy/RevenueModel.tsx`; `test/components-revenue-model.test.mjs`. Translations beyond fa and en await native review |
| High-volume copying of the best traders and strategies on Openfund capital | Planned (needs Live Market Access and its gates; profit split pending) | [ADR 0091](../decisions/0091-revenue-sources-and-order.md); no copying is implemented |
| In-app ads on the chart | Planned (formats and prices pending) | [ADR 0091](../decisions/0091-revenue-sources-and-order.md); not implemented |
| Copy trading of selected traders for users | Planned (fee pending) | [ADR 0091](../decisions/0091-revenue-sources-and-order.md); not implemented |
| Bot services commission | Planned (percentage pending) | [ADR 0091](../decisions/0091-revenue-sources-and-order.md); Open Bot is a candidate for owner wallets only and charges nothing |
| Strategy and data licensing (B2B) | Planned (approved direction, terms pending: consent, attribution, anonymization, trader share) | [ADR 0069](../decisions/0069-trader-performance-business-model.md); not implemented |
| Drawdown telemetry | Completed | [Portfolio](../../apps/backend/portfolio.js); observed fresh equity since first measurement, UTC; no reconstructed earlier peaks |
| SIWE and sessions | Completed | [Backend](../../apps/backend/server.js); nonce/domain/URI/time/chain/signature, hashed session IDs, suspension, logout and SSE revalidation. OPS C6: `test/siwe-session.test.mjs` adds nonce replay/expiry/address binding, time window, URI and Origin, session expiry and forgery, per-session logout, account isolation, and the production Secure cookie and https-only URI on a production-mode http-only backend |
| SIWE and sessions | Completed | [Backend](../../apps/backend/server.js); nonce/domain/URI/time/chain/signature, hashed session IDs, suspension, logout and SSE revalidation. Wallet-library advisories (OPS C1): **In Progress (source only)** — owner accepted the Reown/WalletConnect Community License 2026-12-03 ([ADR 0078](../decisions/0078-reown-walletconnect-community-license.md)); WalletConnect provider pinned to 2.26.1, `npm audit` 20 → 13 high (zod remains, browser-side); WalletConnect pairing on staging and the 500-MAU commercial licence open; see [OPS_C1](../reviews/v0.9.4/OPS_C1.md) |
| Product network policy | In Progress (on `main`, released in v0.8.0 and deployed on GLOBAL (`/version` checked 2026-11-23)) | [Wallet config](../../apps/web-react/src/wallet/config.ts); **Arbitrum One 42161 only** for every route and SIWE ([ADR 0022](../decisions/0022-arbitrum-checkout-coupons-order-lifecycle.md)); backend rejects other chains; unit- and backend-tested; production still serves Prop on Sepolia until deployed |
| Real extension, hardware and remote WalletConnect acceptance | In Progress | Generated EIP-1193 browser tests exist; actual wallet/device and live contract-wallet acceptance still need external evidence |
| Prop portfolio and reporting | Completed | Owned positions/order history, trade detail, fee-aware analytics, filters and CSV; partial-close slices preserve parent provenance |
| Gains wallet portfolio reads | Completed (provenance/freshness hardening merged #169; deployed on GLOBAL at `main` `9f8b171` (`/version` checked 2026-11-23; not yet in an official release)) | [Read adapter](../../apps/backend/gains-portfolio.js); official Arbitrum positions/orders/history/stats; per-field provenance, `fresh`/`stale`/`inconsistent` freshness, `502`/`504` fixed error codes, fail-closed schema validation; unsupported PnL/balance stays unknown; [deterministic scenarios](../../apps/backend/test/gains-scenarios.test.mjs) |
| Product journal | Completed | [Product routes](../../apps/backend/products.js); private account/product notes, optimistic versions, search/tags, metadata JSON import and size-bounded multipart export |
| Published CMS content and catalog | Completed | [Coverage](../backstage/CONTENT_COVERAGE.md); Directus editorial content, translations, product sections and challenge_plans; not financial authority |
| Website sections (FAQ, Tools, Learning Center, Growth Partner) | Completed | [Spec](../website/WEBSITE_EXPANSION.md); 43-question searchable FAQ, 10 browser-side calculators, 5 learning paths / 25 lessons / 40 glossary terms, pre-launch Growth Partner page; Directus-managed with bundled fallback |
| Persian Bitpin price strip | Completed (released in v0.5.0; GLOBAL runs v0.9.2, verified 2026-11-28) | `features/ticker`; Persian public pages only; read-only `api.bitpin.ir/api/v1/mkt/tickers/` (IRT = Toman per Bitpin's market list), browser fetch, no proxy; display only, not connected to Gains data or trading; commercial-use terms with Bitpin need owner confirmation |
| Iran access notice (all locales) | Superseded by the Persian-only announcement bar (merged #143, released in v0.8.0); the old notice shipped in v0.6.5 | Lists `iran.openfund.cloud`, `iran.openfi.cloud` and `openfi.live` (highlighted as the separately managed domain) as HTTPS links. Wording follows the verified serving region from `/runtime-config.js` and, on the Iran runtime, the mode from `/runtime/status`; GLOBAL shows a transition notice that claims no independence. No outage availability, wallet-reconnect remedy or trading promise. Strings go through `pick()` (registered, CMS-editable) with ar/ru/zh-CN translations. Verified locally: unit tests, browser checks at 375/768/1440 px in RTL and LTR. Not verified: the notice's wording on the live domains (they serve the Iran runtime since 2026-11-17). |
| Iran regional runtime (independent, on Liara) | Retired 2026-11-29 ([ADR 0071](../decisions/0071-single-global-region.md); the `iran.openfi.cloud` and `iran.openfund.cloud` DNS records and their Liara certificate records were deleted from Cloudflare on 2026-12-09, along with the disabled IR → `openfi.live` redirect rule; Historical: v0.6.5 `a87804a` was deployed to Liara 2026-11-17, sync never configured) | Same release as Render with its own PostgreSQL, worker and Directus ([ADR 0033](../decisions/0033-regional-authority-and-synchronization.md)). Locally: two real regions synchronizing over signed HTTP; ownership fence, stale-writer fencing, quarantine, duplicate/out-of-order/mid-batch faults, process kill, a 120-day backlog, reconciliation-gated reopening and a GLOBAL→IRAN handoff; offline EOA sign-in on the three Iran domains; browser load with every foreign host blocked. Deployed evidence (2026-11-17): web `openfund-iran` (`http`, migrates) and worker `openfund-iran-worker` (`engine,market-data,sync`) on the private network with their own PostgreSQL; `verify-runtime.mjs` passes on `https://openfi.live` against GLOBAL (same commit and version); `iran.openfund.cloud`, `iran.openfi.cloud` and `openfi.live` serve it over HTTPS; purchases refused (503); `/sync/v1` 404 on both regions. Live web process still holds no marks, so execution there is suspended (`stale_price`). The fix (web roles `http,market-data`, [ADR 0043](../decisions/0043-canonical-domains-geo-routing-and-locale.md)) is merged to `main` (#135) and race-tested, not released or deployed; the live web app still runs `OPENFUND_ROLES=http` (Liara API, 2026-11-18). `www.openfi.live`: TLS issued and 301 to `https://openfi.live` (2026-11-17). Not verified: Iranian-network reachability. The worker's default subdomain is disabled (`defaultSubdomain: false` on both apps, Liara API, 2026-11-18). Not implemented: purchases in IRAN, CMS content distribution, operations UI. |
| Canonical domains (`openfi.cloud`, `openfi.live`) and Cloudflare TLS | In Progress (GLOBAL part deployed 2026-11-17) | [ADR 0043](../decisions/0043-canonical-domains-geo-routing-and-locale.md). Deployed and verified with `scripts/cloudflare/verify-public.mjs`: `openfund.cloud`, `www.openfund.cloud` and `www.openfi.cloud` answer 301 to `https://openfi.cloud` with path and query; probes, sync, API and POST are not redirected; both zones use Full (strict), TLS ≥ 1.2 and Always Use HTTPS; `www.openfi.live` answers 301 to `https://openfi.live` with a valid certificate. Not deployed: the `iran.*` application redirect (next release) |
| Geo-IP default language | In Progress (merged via #135, released in v0.7.0; GLOBAL runs v0.9.2, verified 2026-11-28) | IR→fa, RU→ru, CN→zh-CN, Arab League→ar, others→en ([ADR 0043](../decisions/0043-canonical-domains-geo-routing-and-locale.md)). URL locale and the saved preference always win. GLOBAL: country trusted only from Cloudflare addresses. IRAN: IP-database lookup (IPv4 and IPv6) implemented and tested, **disabled** until the Liara ingress hop is measured (`/runtime/ingress`, needs a deploy) and a dataset is licensed; until then direct `openfi.live` visitors get `fa`. Not verified with real visitors from each country |
| Geographic routing (IR → `openfi.live`) | Blocked (owner gates) | Cloudflare rule `openfund_geo_iran` exists **disabled** (302, document navigation only, session and `?region=global` respected). Gates: ADR 0043 §Gates, including cross-region identity (ADR 0044) and owner approval. `scripts/ops/geo-redirect-readiness.mjs` checks them read-only against both regions; on 2026-11-20 it reports **not ready** (gates 1, 2 and 4 fail, gate 3 passes, gate 5 is the owner's). Host-matrix regression tests: `apps/backend/test/regional-routing.test.mjs` |
| Coordinated two-region release | In Progress (merged via #137 and #139, released in v0.7.0; the v0.9.2 deploy's two-region report read GLOBAL Web/API and Backstage at `9f64a3d` and IRAN HTTP 502) | One release = one commit on GLOBAL Web/API, GLOBAL Backstage, IRAN web and worker. The deploy verifies Backstage's `/health` commit and refuses while either Render service auto-deploys; `regions-status.mjs` reports skew. Live 2026-11-17: Web/API and IRAN on v0.6.5 `a87804a`, Backstage on unreleased `cd057fa`; #135, #136, #137 and #139 are merged but **not released or deployed** (unchanged on 2026-11-18). Plan: [release 0.6.6](../reviews/_archive/release-0.6.6/PLAN.md) |
| Cross-region operation forwarding (one wallet, both regions) | Planned | [ADR 0044](../decisions/0044-cross-region-operation-forwarding.md) proposed: signed forwarding of writes to the account's home region, idempotent, fail-safe when the home region is unreachable. Not implemented |
| Developer documentation page (`/:locale/developers`) | Completed (merged #186; deployed on GLOBAL at `main` `9f8b171` (`/version` checked 2026-11-23; not yet in an official release); 21/21 browser checks) | Source `docs/developer-portal/`; Directus `developer_docs` with bundled fallback; merge rule enforced by `check-docs-impact.mjs`. Directus collection and seed not yet applied to any environment |
| Migration to Openfund (proof review, migration pass, funded-stage checkout, private evidence storage) | Completed (merged via #194 on 2026-11-23, released in v0.9.0; GLOBAL runs v0.9.2, verified 2026-11-28). Requests closed until the owner configures evidence storage | `apps/backend/migration.js`, `migration-storage.js`, `purchases.js`; `features/migration/`; Backstage Migration; `test/migration.test.mjs` ([ADR 0051](../decisions/0051-migration-to-openfund.md)); hero flight rewritten (owner fix 2: data-driven tracks, heads lead in RTL and LTR, depth, landing cycle) on `agent/claude/flamingo-flight`, `test/flamingo-flight.test.mjs`, `e2e/test-migration-flight.cjs` |
| Site search and search analytics (palette, results page, per-region index, Backstage dashboard) | Completed (merged via #195 on 2026-11-23, released in v0.9.0; GLOBAL runs v0.9.2, verified 2026-11-28). Synonyms and suggestions need the Directus schema applied (`apply_schema.py`, `register_backstage_editor.py`) | `packages/site-search`; `apps/backend/site-search.js`; `features/search/`; Backstage Search analytics; `test/site-search.test.mjs`, `e2e/test-site-search.cjs`; header control sizing (search square at the shared `--hc-h`, 44 px touch hit areas) on `agent/claude/header-controls`, checked by `e2e/test-header-controls.cjs` ([ADR 0052](../decisions/0052-site-search.md)) |
| Trading objectives page and funded-trader agreement (catalog-driven cards, rulebook links, wallet-signed acceptance before the first funded order) | Completed (merged via #198, released in v0.9.0; `/en/trading-objectives` answers 200 on openfi.cloud, checked 2026-12-09). The agreement is enforced only after the owner sets `FUNDED_AGREEMENT_FROM` | `apps/web-react/src/features/objectives/`; `apps/backend/funded-agreement.js`; `apps/web-react/src/session/FundedAgreementCard.tsx`; `e2e/test-trading-objectives.cjs`; ADR 0054 |
| Labs: limited drops (lab plans with inventory, sale window and per-wallet cap; page, checkout and menu badge) | Completed (merged via #199 on 2026-11-23, released in v0.9.0; GLOBAL runs v0.9.2, verified 2026-11-28). No drop is published: the owner publishes the first from Backstage plan administration | `apps/backend/labs.js`; `packages/plan-validation`; `apps/web-react/src/features/labs/`; `e2e/test-labs.cjs`; ADR 0055 |
| Terminal guide (educational popup on the terminal: video steps, fa/en subtitles, "Don't show again" cookie per version, menu entry, Backstage editor and anonymous counters) | Completed (merged via #200, released in v0.9.0; production activation of the seed guide not verified). Seed guide `terminal-basics` with two videos recorded from Openfund's own terminal; activation in production needs the CMS schema script run | `apps/web-react/src/features/guide/`; `apps/backend/guides.js`; `apps/backstage/operations/guides.js`; `scripts/guides/record-terminal-guide.mjs`; `e2e/test-terminal-guide.cjs` (119 checks); ADR 0056 |
| Terminal Funding and Details tabs (current funding, own hourly history, market spec, account limits) | Completed (merged via #196 on 2026-11-23, released in v0.9.0; GLOBAL runs v0.9.2, verified 2026-11-28). History starts empty and grows one sample per market per hour | `apps/backend/market-funding.js`; `public/legacy/market-funding.js`; `test/market-funding.test.mjs`, `e2e/test-terminal-funding.cjs` ([ADR 0053](../decisions/0053-terminal-funding-history.md)) |
| Openfund Premium League (tournament, registration, standings, awards) | In Progress (merged via #193, released in v0.9.0; GLOBAL runs v0.9.2, verified 2026-11-28). Registration closed until the owner publishes the terms and sets the email secrets | `apps/backend/tournament.js`, `email.js`; `features/tournament/`; Backstage Competitions; `test/tournament.test.mjs` ([ADR 0050](../decisions/0050-openfund-premium-league.md)); neon prize wall and coupon (owner fix 4) on `agent/claude/tournament-prize-wall`, `e2e/test-prize-wall.cjs` |
| Backstage operations: plans administration, challenge decisions, entitlements, trader profile, content lifecycle, announcement tones | Completed (merged via #192, released in v0.9.0; GLOBAL runs v0.9.2, verified 2026-11-28) | [Capability matrix](../backstage/CAPABILITY_MATRIX.md), [ADR 0049](../decisions/0049-backstage-plan-administration-and-entitlements.md); `test/admin-console.test.mjs`, Backstage `operations/test`. Directus role and schema scripts not yet run on any environment; console labels are English and Persian only |
| Trading challenges mega menu and flamingo migration banner (`--flamingo` token) | In Progress (merged via #191, released in v0.9.0; GLOBAL runs v0.9.2, verified 2026-11-28) | `information/navigation.ts`, `navigation/flamingoArt.ts`; `test/challenges-menu.test.mjs`, `e2e/test-mega-menu.cjs` (23 checks). Tournament and migration pages: items A and B |
| Direction-aware arrows (DirArrow primitive, glyph-free copy) | Completed (merged #190; deployed on GLOBAL at `main` `9f8b171` (`/version` checked 2026-11-23; not yet in an official release)) | `apps/web-react/src/ui/`; mirroring by `:dir(rtl)`; `test/dir-arrow.test.mjs`, `scripts/check-arrow-glyphs.mjs`, `e2e/test-dir-arrows.cjs` (5 locales × 28 routes). Directus copy migration `strip_arrow_glyphs.py` not yet run on any environment |
| Header mega menu (Economy and Resources panels, drawer accordion, terminal tiles) | Completed (merged #187; deployed on GLOBAL at `main` `9f8b171` (`/version` checked 2026-11-23; not yet in an official release)) | `features/navigation/megaMenu.ts`, `information/navigation.ts`; Directus `navigation_items.icon`/`description` override bundled fallbacks; `e2e/test-mega-menu.cjs`. Resources' Open Trade banner with platform badges (desktop links to `/apps#download-*`; Android and iOS "Coming soon", Planned D2) on `agent/claude/open-trade-banner`, `e2e/test-open-trade-banner.cjs`; Economy's two banners side by side in a 520–560 px column (owner fix 1) on `agent/claude/mega-menu-banners` |
| Challenges page wallet showcase (illustrative demo data) | Retired (2026-11-30, owner decision: no illustrative or sample data on public pages; removed with its tests) | [Design](../marketing/WALLET_SHOWCASE.md). Generated sample data labelled demo; not real traders or results |
| Promotional popups and announcement bars (Backstage → Marketing) | Completed in source (merged via #143 on 2026-11-18, released in v0.7.0; locally verified with Directus 11.17.4, 42/42 browser checks; GLOBAL runs v0.9.2, verified 2026-11-28) | [Campaigns guide](../marketing/CAMPAIGNS.md), [ADR 0045](../decisions/0045-campaigns-and-announcements.md). Owner steps after deploy: run the CMS bootstrap and `register_backstage_editor.py` on production Directus |
| Bug bounty program (`/:locale/bug-bounty`, Resources → Security, footer, `/.well-known/security.txt`, owner-gated reward table and consent-only hall of fame in Backstage, `bug_bounty` expense category) | Completed (merged via #201, released in v0.9.0; `/en/bug-bounty` and `/.well-known/security.txt` answer 200 on openfi.cloud, checked 2026-12-09). Reward amounts are the owner defaults until edited in Backstage; the hall of fame is empty | `apps/web-react/src/features/bounty/`; `apps/backend/seo.js`; `apps/backstage/operations/bounty.js`; `e2e/test-bug-bounty.cjs` (238 checks); ADR 0057 |
| Backstage two-region status | In Progress (merged via #135, released in v0.7.0; GLOBAL runs v0.9.2, verified 2026-11-28) | System view shows GLOBAL and IRAN health, readiness, engine, market data and release identity from IRAN's public endpoints (`BACKSTAGE_IRAN_ORIGIN`); no credential sent to IRAN. Regional admin actions follow ADR 0044 |
| Iran edge (`iran.openfund.cloud` on Liara) | Retired 2026-11-29 ([ADR 0071](../decisions/0071-single-global-region.md); DNS record deleted from Cloudflare on 2026-12-09; Historical: never deployed; the Iran domains belong to the regional runtime, [ADR 0042](../decisions/0042-liara-infrastructure-source-of-truth.md)) | Its workflow targets only `openfund-iran-edge[-staging]` and refuses runtime apps. Same-origin reverse proxy to the Render origin, **not an independent Iranian deployment** ([ADR 0031](../decisions/0031-iran-edge-on-liara.md)). Locally and in CI: contract tests, plus wallet sign-in, cookies, CSRF and trusted client IP through the edge against the real backend. Not verified: Liara apps, the front-proxy client-IP chain, DNS, SSL, wallet sign-in on the host (needs `ALLOWED_DOMAINS`) and reachability from Iranian networks. Staging-first deploy path; country routing disabled. |
| Referral attribution (invite code and link) | Completed | [Backend](../../apps/backend/referrals.js); server-side, one-time at account creation, self-referral impossible; session-scoped summary; no commission or reward data exists |
| Referral rewards and partner agreement | Planned | Growth Partner invite codes still carry no reward; the separate Brand Ambassador program below is the only commission-bearing referral |
| Brand Ambassador program | Completed (local) | Post-launch | Backend partner tests, `test-backstage-operations` (application review); no browser trader journey |
| Verified Trading Coach program | Completed (local) | Post-launch | Backend partner tests; no browser journey |
| Economy › Governance and consolidated Ambassador (IB) page | In Progress (on `main`, released in v0.8.0 and deployed on GLOBAL (`/version` checked 2026-11-23)) | Economy menu: Governance, Ambassador (IB), Transparency, Revenue Model, Live Market Access; one `/{locale}/ambassador` page with independent Brand Ambassador and Verified Coach sections; `/coach` redirects; ar/ru/zh-CN strings added; navigation unit tests updated; real-browser mobile/RTL captures not refreshed in this branch |
| Live Market Access control plane | Completed (local, execution disabled) | [Live Market Access](../economy/LIVE_MARKET_ACCESS.md); record-based eligibility (10 + 5 paid withdrawals, exact 2× second account, verified coach), explicit-tier approval, verified-capital gate ≥ $500,000, collateral-based risk checks, circuit breaker, idempotent profit split and settlement with reconciliation; only non-monetary sandbox adapters exist |
| Live order execution on Gains and automatic payout transfers | Blocked | Approved signer/custody design, supported testnet contracts, simulation, security review and explicit management activation required |
| Challenge account records and catalog selection | Completed | Backend/schema and catalog UI; challenge accounts trade through the same server-authoritative engine (v0.3.1) |
| Profile editing (display name and avatar) | Completed | `PATCH /auth/profile` ([backend](../../apps/backend/server.js)); `ProfilePanel.tsx` editor with avatar upload (≤256 KB image data URL or https); wallet identity stays immutable — one wallet, one user |
| Payment correlation policy, dedicated RPC, DePay router compatibility, attempt recovery and operator investigation | Implemented (local, deterministic fixtures); awaiting real-network acceptance | [ADR 0018](../decisions/0018-payment-verification-and-recovery.md); [Verification](../payments/VERIFICATION.md); [Activation checklist](../payments/ACTIVATION.md); payments are enabled on GLOBAL (verified 2026-11-18, [status](../status/README.md)); no real-network purchase is recorded yet until every gate passes |
| Challenge purchase, server-priced orders and on-chain payment verification | Completed (local) | [ADR 0009](../decisions/0009-challenge-purchases-and-payment-verification.md); [purchases module](../../apps/backend/purchases.js) — viem receipt/token/amount/timing checks server-side, exactly-once provisioning, idempotent orders, confirmation-depth finality policy and late-payment grace window; purchases stay disabled while `PURCHASE_PAYMENT_RECEIVER` is unset; live-chain verification and production payment activation pending an approved destination |
| DePay request, callback and event signature verification; multi-chain settlement | Completed (code on `main`, deployed in v0.4.4, disabled by configuration); live payment pending | [DePay](../payments/DEPAY.md); Arbitrum-only wallet sign-in, payments on every chain in `PURCHASE_PAYMENT_CHAINS` (EVM + Solana) verified on their own chain, orders correlated only by the signed order id, settlement vs DePay `sent_token` accounting; tested in-process with simulated chains ([commerce tests](../../apps/backend/test/commerce.test.mjs) M1–M6, D1–D6). **Blocked — owner configuration required**: settlement chains (receivers), RPCs; the DePay endpoint-URL mismatch found 2026-11-13 is fixed on branch `agent/claude/depay-checkout-activation` (not deployed). Procedure: [Owner setup](../payments/OWNER_SETUP.md) |
| Coupon administration in Directus, coupon engine and zero-payment purchases | Completed (local acceptance through the Directus 11.9.1 UI, 16/16, 2026-11-11); production CMS bootstrap pending. Backstage creation, one-step activation and checkout coupon persistence: Completed (merged via #141 on 2026-11-18, released in v0.7.0; GLOBAL runs v0.9.2, verified 2026-11-28) | [Coupons](../payments/COUPONS.md); Commerce Admin role creates, edits, activates, revokes and audits coupons in Directus; backend validates and redeems under a row lock; internal 100% test coupons (≤2 customers, finite limit) excluded from revenue and commission; [acceptance test](../../e2e/test-directus-coupons.cjs). Run `register_commerce_tables.py` against production Directus to enable |
| Execution quote and automatic challenge protection | In Progress (source; pending release) | Market sizing and SL/TP checks use the fill quote. An already triggered guaranteed exit is applied before automatic challenge equity evaluation. Regression cases are in the engine batch suite. |
| Checkout terms, Solana payment recovery and refund evidence | In Progress (source; real-network acceptance pending) | New orders preserve the effective rules at checkout. The Solana watcher durably queues paginated discovery and retries incomplete reads. New confirmations retain outgoing chain evidence. See the [Openfund Pay guide](../payments/OPENFUND_PAY.md). |
| Explicit purchase order lifecycle | In Progress (on `main`, released in v0.8.0 and deployed on GLOBAL (`/version` checked 2026-11-23)): implemented, live verification pending | [Order lifecycle](../payments/ORDER_LIFECYCLE.md); database-validated transitions, append-only `purchase_order_events`, immutable pricing snapshot, refund states |
| Per-wallet chart workspaces (drawings, indicators, timeframe, settings) | Completed (released in v0.8.0 and deployed on GLOBAL (`/version` checked 2026-11-23)) | [Chart workspaces](../trading/CHART_WORKSPACES.md), [ADR 0023](../decisions/0023-per-wallet-chart-workspaces.md); PostgreSQL suite W1–W6 and browser journey wallet A → B → A on a fresh browser context |
| Live position risk/reward chart overlay (SL only, TP only, both; LONG/SHORT) | Completed (released in v0.8.0 and deployed on GLOBAL (`/version` checked 2026-11-23)) | [Chart workspaces](../trading/CHART_WORKSPACES.md#live-position-riskreward-overlay); browser journey `e2e/test-terminal-risk-workspace.cjs` |
| BUY/SELL markers on confirmed Prop fills and entry-anchored SL/TP zones | Completed (released in v0.8.0 and deployed on GLOBAL (`/version` checked 2026-11-23)) | [ADR 0025](../decisions/0025-prop-leverage-sizing-and-economic-calendar.md); `test/terminal-risk.test.mjs` (fill mapping per timeframe, grouping, zone span); browser journey `e2e/test-terminal-risk-workspace.cjs` |
| Compact BUY/SELL markers, fixed-entry position box with SL/TP-only drag, right-hand position labels, Chart Settings → Trading marker toggle | Completed (merged #103; released in v0.8.0 and deployed on GLOBAL (`/version` checked 2026-11-23)) | [ADR 0026](../decisions/0026-dedicated-checkout-vendored-depay-widget-and-chart-position-tool.md); Openfund drawing types `of-position` / `of-exec-buy` / `of-exec-sell`; edits through the existing `modifyRisk` service; per-wallet setting in the chart workspace; `test/terminal-risk.test.mjs`, `e2e/test-terminal-risk-workspace.cjs` 74/74 |
| Prop-only maximum leverage (BTC/ETH 20×, other crypto 15×, forex/stocks/indices/commodities 50×) | Completed (released in v0.8.0 and deployed on GLOBAL (`/version` checked 2026-11-23)) | [ADR 0025](../decisions/0025-prop-leverage-sizing-and-economic-calendar.md), final for every Prop account including pre-v3 challenges ([ADR 0061](../decisions/0061-final-prop-leverage-ceilings.md), implemented, not yet released); engine preview/submit enforcement (`test/prop-leverage.test.mjs`, `test/unified.test.mjs`); Perpetual unchanged |
| Prop position sizing by collateral or quantity | Completed (released in v0.8.0 and deployed on GLOBAL (`/version` checked 2026-11-23)) | Resolves to the engine's canonical collateral; exact decimal conversions (`test/position-sizing.test.mjs`) |
| Prop position sizing by lots | Completed (released in v0.9.2; GLOBAL runs v0.9.2, verified 2026-11-28) | Openfund contract specification for every USD-quoted market ([ADR 0064](../decisions/0064-openfund-contract-specifications-and-exact-size-orders.md)); lots and symbol-size orders filled exactly |
| Website economic news and existing terminal News tab (Forex Factory) | Completed (merged via #289 and #334, released in v0.9.4; `/en/news` answers 200 on openfi.cloud, checked 2026-12-09) | [Economic calendar](../integrations/ECONOMIC_CALENDAR.md); /:locale/news, same-origin data, eight locales, shared themed panel; old news CSP permissions and footer attribution removed |
| Community news from X in the terminal (forex, commodities, stocks, BTC, ETH) | In Progress (source; off until the owner sets `X_BEARER_TOKEN`; no real X request made yet; released in v0.15.9) | [Community news](../integrations/COMMUNITY_NEWS.md), [ADR 0090](../decisions/0090-community-news-from-x.md); `apps/backend/test/community-news.test.mjs`, `e2e/test-community-news.cjs` with synthetic posts |
| Trading-rule calendar from the Forex Factory retrieval | In Progress (single source and feed-health sales gate, ADR 0079: source and disposable PostgreSQL verified; not deployed; operator import removed; one-day sales limit, spaced retries and the `news_calendar_stale` alert of ADR 0089 released in v0.15.9) | [ADR 0089](../decisions/0089-news-calendar-outage-sales-limit.md), [ADR 0074](../decisions/0074-news-rule-calendar.md), [ADR 0079](../decisions/0079-single-source-news-calendar.md); `news-coverage.js`, `news-coverage.test.mjs`, `verify-real-cache.mjs` |
| Hybrid footprint chart (Gains candles + Hyperliquid order flow; chart style and overlay) | In Progress (merged in PR #90; the owner requested activation on 2026-11-12 and the Blueprint now sets `FOOTPRINT_ENABLED=1`; deployed acceptance is pending the approved Render deployment and is recorded in the activation pull request; history starts when the service first runs). **Blocked for historical backfill**: importer prepared and tested (`apps/backend/footprint/archive.js`); a first run needs owner AWS access to the requester-pays S3 archive | [Footprint](../integrations/FOOTPRINT.md), [ADR 0024](../decisions/0024-hybrid-footprint-chart.md); core, service, browser (`e2e/test-footprint.cjs`) and position-suite-under-footprint (`RISK_TEST_FOOTPRINT=1`) tests; load matrix 100–1,500 chart users + 2,000 visitors on one local process |
| Seasonal header logos (Yalda, Christmas) | Completed (released in v0.8.0 and deployed on GLOBAL (`/version` checked 2026-11-23)) — designs approved by the owner 2026-11-11 | `apps/web-react/src/brand/seasonalLogo.ts`: Yalda 28 Azar–end of 1 Dey (Asia/Tehran, Jalali via Intl), Christmas 25–31 Dec (visitor's local date); header/navigation logo only, master mark unchanged; sources in `brand/logos/seasonal/`; `test/seasonal-logo.test.mjs` |
| DePay checkout widget and dedicated checkout page | Completed and deployed (GLOBAL); retiring for new payments under Openfund Pay; the 2026-11-18 real DePay payment settled 10.638 of 10.80 USDC and did not activate ([incident](../payments/INCIDENT_2026-11-18.md)) | [ADR 0026](../decisions/0026-dedicated-checkout-vendored-depay-widget-and-chart-position-tool.md); `/:locale/checkout` (`CheckoutPage.tsx`) opens the official vendored `@depay/widgets` bundle via `DePayWidgets.Payment({ integration, payload: { orderId } })` without restricting networks or tokens; receipt endpoint; interrupted-purchase resume; `e2e/test-depay-checkout.cjs` 40/40, commerce K1–K3; the real widget mounts under the production CSP, DePay's configuration API answered 403 from localhost (owner domain/endpoint settings) |
| Openfund Pay (direct wallet payment, partial/excess ledger, treasury watcher, refund liabilities, Backstage payment operations) | In Progress (merged via #146, released in v0.8.0 and deployed on GLOBAL (`/version` checked 2026-11-23); real-network acceptance not started) | [ADR 0046](../decisions/0046-openfund-pay.md), [guide](../payments/OPENFUND_PAY.md). Local evidence: `apps/backend/test/openfund-pay.test.mjs` 32/32 (real verifier and PostgreSQL, mocked chain data); payment-verification 46/46, manual-payments 14/14, commerce 34/34; web checkout 14/14; Backstage 16/16. Motivated by the 2026-11-18 real-purchase failures ([incident](../payments/INCIDENT_2026-11-18.md)). DePay is off for new payments by default (provider shutdown 2026-12-31). OPS A5: `e2e/test-payment-resume.cjs` checks that a wallet payment resumes after a refresh and after a wallet reconnect (synthetic hash, mock chain); it found and fixed a resumed order opening on Manual Transfer, which left a saved wallet hash unsent |
| Purchase history, payment history and invoices | Completed (local) | `GET /purchases/history`, `GET /invoices/:id` (dependency-free PDF, [invoice-pdf.js](../../apps/backend/invoice-pdf.js)), Prop route `#/{locale}/prop/purchases`; browser E2E [purchase flow](../../e2e/test-purchase-flow.cjs) |
| Withdrawal requests and operator review | Completed (released in v0.6.5; GLOBAL runs v0.9.2, verified 2026-11-28) | Reward requests are computed by the server on funded accounts only ([ADR 0029](../decisions/0029-reward-lifecycle-and-support-queue.md), `apps/backend/rewards.js`): realized net profit, frozen split/cycle/minimum/first-payout/consistency/profitable-day terms, fee refund on the fourth reward, one open request per account, profit reserved and re-credited on rejection; `/admin/withdrawals` review (approve/reject with reason/paid with payout reference). The previous free-amount request is removed. Payout EXECUTION remains manual by design; several payout parameters await owner decisions |
| Paid challenge evaluation and rule enforcement | Completed (v0.3.1, local) | [Evaluation engine](../../apps/backend/evaluation.js) enforces the published Rulebook rules of record on every challenge account: closed-net-profit targets, daily loss vs max(opening balance, opening equity) at the 00:00 UTC+3 boundary, static and trailing (breakeven-locked) maximum loss, minimum trading days, time-limit expiry; breach settlement closes positions at the server mark, cancels pending orders and records immutable `challenge_events`; two-phase stage-1 pass auto-provisions stage 2; rules snapshot frozen at purchase. A pass also requires the post-settlement closed profit to meet the target; trading days count fill days ([engine audit](../audits/PROP_ENGINE_AUDIT.md), 2026-11-08: five defects fixed, trailing-lock intent open). 48-check lifecycle suite + 31-check engine suite + full lifecycle browser E2E |
| Final public content (Task CT) | Completed (source only; production Directus rows need an Owner-approved refresh) | Final-content guards in eight locales: [final-content.test.mjs](../../apps/web-react/test/final-content.test.mjs); figures from [planCopy.ts](../../apps/web-react/src/data/planCopy.ts); [production rows](../reviews/v0.9.4/CT_DIRECTUS_ROWS.md) |
| Launch blockers (Task FIX: wallet registration, terms on orders, monitoring capacity, chain queue priority, payout copy, operator credentials, coverage check) | Completed (source only; owner actions O1–O6 open) | [FINAL_FIXES.md](../reviews/v0.9.4/FINAL_FIXES.md); [ADR 0076](../decisions/0076-operator-credentials-and-batched-monitoring.md); tests `engine-batch`, `tournament`, `commerce` T1, `chain-records` R16, `admin-operators`, `final-content` |
| es, fr and de in the browser matrices (OPS O1) | Completed (local; CI on the PR) | Locale and responsive matrices cover eight locales; fixed already-translated text being reported as untranslated on the trade pages in es/fr/de. [OPS_O1.md](../reviews/v0.9.4/OPS_O1.md) |
| Checkout network and address clarity (OPS A6a) | Completed (local; not deployed) | Explicit wrong-network alert, token line and full token/treasury addresses in the wallet payment; existing Terms control and manual-transfer details unchanged. [OPS_A6A.md](../reviews/v0.9.4/OPS_A6A.md) |
| Main bundle reduction (OPS P1) | Completed (local; not deployed) | Entry 2.64 MB → 1.49 MB (gzip 758 → 459 KB): route pages lazy, retired-copy table deferred; the wallet stack is left for C1/C6. [OPS_P1.md](../reviews/v0.9.4/OPS_P1.md) |
| Structured logs, tracing, pool and health consistency (OPS N5) | Completed (local; not deployed) | Redacted JSON logs with request ids, pool saturation alert, one bounded database check for `/health` and `/ready`, process-only `/live`. [OPS_N5.md](../reviews/v0.9.4/OPS_N5.md); test `logging` |
| Backstage CSRF, XSS, expiry and lockout tests (OPS D4) | Completed (CI) | Foreign-origin and cross-session CSRF, 8-hour absolute expiry, per-account lockout isolation and release, no HTML sinks and a strict CSP; no code change needed. [OPS_D4.md](../reviews/v0.9.4/OPS_D4.md) |
| Step-up for money-moving admin actions (OPS D3) | Completed (local; not deployed) | Backend requires a recent password re-check on the acting session for payouts, refunds, payment settings and operator roles ([ADR 0077](../decisions/0077-step-up-for-money-moving-admin-actions.md)); test `admin-step-up` |
| Financial test matrix (OPS B1) | Completed (CI) | Eleven database-enforced cases including the FIX2 terms CHECK and the FIX1 nullable tournament e-mail; no defect found. [OPS_B1.md](../reviews/v0.9.4/OPS_B1.md); test `financial-matrix` |
| Price-provider outage behaviour (OPS N2) | Completed (tests and documentation; no engine change) | Halt on stale composite, nothing settled on a stale mark, exits at their level on recovery. [OPS_N2.md](../reviews/v0.9.4/OPS_N2.md); test `price-outage` |
| Owner launch runbook O1–O13 (Task OPS) | Completed (documentation; actions not performed) | Exact steps and read-only verification for each owner action: [OWNER_RUNBOOK_V094.md](../deployment/OWNER_RUNBOOK_V094.md) |
| In-app payment alerts (OPS A8) | Completed (local; not deployed) | Underpayment and paid-without-challenge alerts added; every payment alert now has a Backstage label (they showed "Unavailable"). Worker alerts come from OPS N4. [OPS_A8.md](../reviews/v0.9.4/OPS_A8.md) |
| Stopped-worker and stale-queue detection (OPS N4) | Completed (local; not deployed) | Payment watcher, notification relay, calendar refresh and chain-records queue states from the database, shown in Backstage (Payments summary) with alerts and in `launch:check`. [OPS_N4.md](../reviews/v0.9.4/OPS_N4.md) |
| CSRF, CORS, headers and CSP matrix (OPS C7) | Completed (CI) | `web-security.test.mjs`: 143 state-changing routes from a foreign origin, look-alike origins, every response kind, CSP directives and Backstage headers; no code change needed; five hardening findings recorded in [OPS_C7.md](../reviews/v0.9.4/OPS_C7.md) |
| IDOR and ownership matrix (OPS C8) | Completed (CI) | Endpoint inventory and one test per user endpoint (43) in `idor-matrix.test.mjs`; no ownership defect found; PT-04's pending-order fixture fixed. [OPS_C8.md](../reviews/v0.9.4/OPS_C8.md) |
| Audit immutability in the database (OPS D5) | Completed (local; production needs O4 for role separation) | 19 financial evidence tables refuse TRUNCATE; `audit_log`, `profit_share_allocations`, `treasury_snapshots` become append-only; financial audit rows record the verified operator and session. [OPS_D5.md](../reviews/v0.9.4/OPS_D5.md); test `audit-immutability` |
| Dormant capability labelling (OPS S1) | Completed (local; not deployed) | `src/data/capabilityStatus.ts` states each named capability (Perpetual informational/read-only, Protocol planned, smart contracts Arbitrum Sepolia, Governance/Ambassador/Coach not active, Premium League scheduled, mobile/MetaTrader/cTrader planned); the Governance, Ambassador, Smart contracts and Premium League heroes render it in eight locales regardless of CMS copy; the terminal switch says read-only. Test `components-capability-status` |
| Regional residue audit (OPS H3/H5) | Completed (source and docs) | Dormant `ip-database` country source recorded; unused Liara logo, its stale k6 entries and current-doc claims of an active second region removed or labelled Historical. [OPS_H3_H5.md](../reviews/v0.9.4/OPS_H3_H5.md) |
| Chain-records pacing from real latency (OPS QUEUE-1) | Completed (local; not deployed) | Batch 50, 1 s pause, 500 ms receipt polling from a read-only Arbitrum Sepolia measurement (~2 s per record); drain 24 → 29 records/min at the measured cost; ceiling ~30–40/min while sends are sequential. [OPS_QUEUE1.md](../reviews/v0.9.4/OPS_QUEUE1.md) |
| Release identity comparison (OPS I1) | Completed (local; read-only tool) | `npm run ops:identity` separates implemented/tested/merged/released/deployed/verified and names a stale manifest; [OPS_I1.md](../reviews/v0.9.4/OPS_I1.md); test `scripts/ops/test/identity.test.mjs` |
| Rulebook §16 commission from the engine schedule (OPS NEW2) | Completed (local; not deployed) | `packages/openfund-commission` is the one schedule `fp-policy.js`/`trading-math.js` charge from and the Rulebook states in all eight locales; a CMS paragraph or table that states a commission is not rendered. Tests `components-rulebook-fees`, backend `fp-parity` (unchanged values) |
| Operator console boundary (OPS NEW3) | Completed (local; not deployed) | Backstage is the only operator console; the public `/:locale/operations/payouts` page is removed (404) because it needed the service token in a browser. Tests `components-operator-console`, `test-payout-operations` (Backstage), `test-controlled-challenges` |
| Fast navigation and anchor feedback (OPS Q1) | Completed (CI) | `components-navigation-links.test.mjs` in the web unit tests: every header/footer destination in eight locales matches a route and every linked anchor exists; translation checks already run in the fast job. [TESTING.md](../development/TESTING.md) |
| CMS boundary per table (OPS C5) | Completed (CI; production pending Owner O4) | Every one of the 150 classified backend tables is probed as the Directus role (SELECT/INSERT/UPDATE/DELETE/TRUNCATE) and over Directus HTTP; the 10 read-only protected tables are a frozen list awaiting an owner decision. [OPS_C5.md](../reviews/v0.9.4/OPS_C5.md) |
| Request-based 14-day Free Trial (One-phase or Two-phase, 14 days per phase, 72-hour cooldown, trial and phase-pass certificates, dashboard activation with embedded checkout) | Completed (released in v0.9.1; GLOBAL runs v0.9.2, verified 2026-11-28) | [ADR 0062](../decisions/0062-request-based-free-trial.md); `apps/backend/trials.js`, `GET/POST /trials`, `test:trials`; owner-run `retire-free-demo` deletes the former free demo accounts per region |
| On-chain certificates (soulbound NFTs) and the public trade ledger on Arbitrum Sepolia | In Progress (released in v0.9.1; contracts not deployed, worker off until the owner enables it) | [ADR 0063](../decisions/0063-on-chain-certificates-and-trade-ledger.md); `packages/openfund-chain-records` (Foundry tests in CI), `apps/backend/chain-records.js`, `test:chain-records`; [runbook](../operations/CHAIN_RECORDS.md) |
| Certificate images and account balance, margin and equity on chain; always-on recording guard | In Progress (source and local verification; contracts not deployed) | [ADR 0073](../decisions/0073-account-state-and-certificate-images.md); `OpenfundCertificateImages`, `OpenfundAccountLedger` (Foundry tests), `certificate-image.js`, schema triggers, `test:chain-records`, `chain-records-gate.test.mjs`, `test:browser:smart-contracts`; deployment is an owner step |
| Challenge trading through the terminal | Completed (v0.3.1, local) | Challenge accounts trade through the same server-authoritative engine with ownership checks and the Openfund leverage ceilings (the former 5× plan cap is retired, ADR 0061); dashboard evaluation panel; account selector carries one id across journal/evaluation/trading scopes |
| Prop dashboard redesign (account header, key figures, balance and equity chart, trading-objective progress, localized events and on-chain records) | Completed (released in v0.15.9) | `/:locale/prop/dashboard`, frontend only: every figure comes from the existing `/challenges/:id`, `/overview`, `/context` and `/chain/challenges/:id/records` responses. Checked locally with simulated accounts in dark and light, RTL and LTR, 375 to 1600 px; component tests in `apps/web-react/test/components-dashboard.test.mjs` |
| Terminal dark/light theme synchronization | Completed (v0.3.1) | Root cause fixed (srcDoc `location.origin` is "null" so the shell's theme messages were rejected); 37-scenario browser regression across both products/locales, reloads and native auto-dark |
| Final-pass review and funded-demo accounts | Completed (merged via #112, released in v0.6.5) | `GET/POST /admin/rewards/reviews`: one recorded decision per final pass; approval provisions exactly one funded-demo account (simulated, starting virtual balance, frozen rules); customer status on the Prop Withdrawals page. No real capital is allocated |
| Model conduct rules and reward cycles (owner decisions D1–D8) | Completed (merged via #112, released in v0.6.5) | Rules snapshot v3: cycles chosen once, inactivity, Instant open-risk/trade-idea/profitable-day/news/weekend breaches, strike system, funded auto-close and news deductions, fee refund on the 4th paid reward, Openfund leverage ceilings, priced-only daily-loss variants. News rules need an operator-imported licensed calendar; **paid plans are not sold without verified coverage** (no source licensed yet) |
| Funded capital, automatic payouts and certificates | Planned | Real-capital funding, automatic payout settlement and certificates remain unavailable states |
| About Us and Contact Us pages, support queue | Completed (released in v0.6.5; GLOBAL runs v0.9.2, verified 2026-11-28) | `/{locale}/about`, `/{locale}/contact` in five locales with RTL; Resources menu, drawer and footer; sitemap. `POST /support/messages` (validated, rate limited, honeypot, duplicate and per-email throttle) → `support_messages`; Directus `Support Agent` role verified against Directus 11.17.4 locally (public access refused, content immutable). Department mailboxes are owner-entered in `site_settings` and unpublished until set; no notification email is sent |
| Public support thread by reference (Task SP) | Completed in source; locally verified, not deployed | Anonymous submissions and closed conversations are readable through `GET /support/threads/:reference` and the Contact page in eight locales; only subject, department, status, creation time and trader-projected messages are exposed. Wallet inbox replies remain authenticated. No email service or schema change. [ADR 0075](../decisions/0075-public-support-reference.md) |
| Perpetual on-chain execution | Blocked | Approved supported contracts, simulation, security review and receipt reconciliation required; execution disabled |
| Gains VOB and executed trades | In Progress | [Verified sources and restored panel](../integrations/GAINS_DEPTH.md); public reads, source validation, reconnect and reduced-motion handling; deployed acceptance pending |
| Footprint / centralized order matching | Blocked | Not supplied by the Gains VOB; no inferred oracle volume |
| Advanced analytics and execution workflows | Planned | [Engineering roadmap](../roadmap/ENGINEERING.md); scope and acceptance gates before implementation |
| Economy transparency report | Completed (local) | [Economy](../economy/README.md); `/economy/transparency` aggregates confirmed sales, refunds, challenge outcomes, payouts, verified expenses and financial position from operational records; synthetic fixtures removed |
| Official Whitepaper v1.0 page | Completed (released in v0.5.0) | [Specification](../website/WHITEPAPER.md); `/{locale}/whitepaper` single page, 20 bilingual chapters, data-driven diagrams and charts, catalog-derived pricing, activated footer document link; Directus collections, permissions and an idempotent seed are implemented and validated offline but not yet applied to the production CMS, which therefore renders the repository edition |
| Manual payment next to DePay (one order, server on-chain verification, EVM sender / Solana memo binding, Verification Pending state) | Completed (released in v0.6.5; GLOBAL runs v0.9.2, verified 2026-11-28); real payment pending the owner | [Manual payment](../payments/MANUAL_PAYMENT.md), [ADR 0028](../decisions/0028-manual-payment-treasury-networks-campaign-chart-english-lotage.md); `test/manual-payments.test.mjs` 14/14 with simulated chain data; local browser probe of both locales |
| Openfund Treasury wallets by network on the transparency page | Completed (released in v0.6.5; GLOBAL runs v0.9.2, verified 2026-11-28) | `GET /economy/treasury/networks`; `test/treasury-networks.test.mjs`; live local read of all seven configured networks through public RPCs (production uses `PURCHASE_RPC_URLS`) |
| Sales-campaign landing `/fa/campaign`, `/en/campaign` | Completed (released in v0.6.5; GLOBAL runs v0.9.2, verified 2026-11-28) | [Campaign](../website/CAMPAIGN.md); `test/campaign-cta.test.mjs`; RTL/LTR, 1440/820/390 px, SEO and CTA checks in a local browser probe |
| Dastkhat Persian UI typography (site, terminal iframe, Backstage, certificates, Open Trade) | Completed (merged #161; released in v0.8.0). Follow-up on `agent/claude/dastkhat-readme-demess`: one shared `dastkhat.css`, `dist/` migrated, retired Irancell/Vazirmatn files removed — release v0.9.0 pending | Dastkhat 1.210 variable WOFF2 pinned at upstream `ac5b01542f36` (SIL OFL 1.1), self-hosted at one same-origin path; `--ds-font-*` tokens in [design system](../design/DESIGN_SYSTEM.md#typography-and-font-tokens); Arabic letters use Dastkhat Arabic. Verified locally: `apps/web-react/test/typography.test.mjs`; `e2e/test-typography.mjs` 13/13 against a local backend build with the production CSP (Chrome rendered Persian header, body and buttons, the terminal iframe and Backstage in Dastkhat; Arabic in Dastkhat Arabic; font requests 200 `font/woff2`; no font CSP violation). Not verified: Open Trade desktop run, deployed environments. The tracked `dist/` stylesheets and the Irancell files themselves are unchanged |
| Vela chart UI English-only and LTR in every locale | Completed (released in v0.6.5; GLOBAL runs v0.9.2, verified 2026-11-28) | [Vela](../integrations/VELA.md#chart-ui-language-english-only-ltr-always); no Persian text found in the chart layer of the fa terminal (browser probe); `test/terminal-risk.test.mjs` |
| SL/TP created on the chart for positions without them | Completed (released in v0.6.5; GLOBAL runs v0.9.2, verified 2026-11-28) | [Terminal](../trading/TERMINAL.md#creating-sltp-on-the-chart); `e2e/test-terminal-risk-workspace.cjs` 86/86 (LONG and SHORT: TP only, refused wrong side, SL, both) |
| Lotage sizing (USD-quoted forex, XAU, XAG, WTI conventions) | Historical — superseded on 2026-11-28 by Openfund contract specifications for every market (ADR 0064) | [Lotage](../trading/LOTAGE.md) |
| Landing CTAs "Buy Challenge" (Home Prop card, connected-wallet card) | Superseded (the two-card gateway was retired in v0.9.2; the gateway's Buy a challenge action opens `/:locale/checkout`) | Both open `/:locale/checkout` client-side without a new connection or signature (browser probe) |
| Checkout model banners and enforced conditions | Completed (merged #184; deployed on GLOBAL at `main` `9f8b171` (`/version` checked 2026-11-23; not yet in an official release)) | `GET /purchases/plans` exposes public `rules` (no prices); `features/purchase/CheckoutRules.tsx`; `test/plan-rules.test.mjs`, `e2e/test-checkout-rules.cjs`; payments flow unchanged |
| Openfund Treasury balance and allocatable capital | In Progress | [Treasury](../economy/TREASURY.md); scheduled on-chain snapshots with Chainlink pricing and stale fallback are implemented and tested; the public treasury address, assets/feeds and reserves await management configuration, so capital reports `Unknown` |
| Render three-resource configuration | Completed | [Blueprint](../../render.yaml); openfund + openfund-db PostgreSQL 18 + openfund-cms Directus 12.7.0; same-origin `/react/` |
| CI and local validation tooling | Completed | [Workflow](../../.github/workflows/ci.yml); web, backend/Postgres, browser, Blueprint, secrets and advisory reports |
| Deployed Render acceptance and operational monitoring | In Progress | Configuration exists; authenticated validation, apply, deployed HTTPS sessions/CMS and recovery evidence are not established here |
| Dormant Openfund Protocol source foundation | Completed within source scope | `packages/openfund-protocol/` Solidity source, provenance and compile/test foundation integrated; not an active venue |
| Operational Protocol venue routing | Planned | [Protocol roadmap](../roadmap/PROTOCOL.md); no active quote aggregation, routing or execution |
| Additional integrations and developer services | Planned | [Product roadmap](../roadmap/PRODUCT.md); depends on validated product/execution contracts |

## Hybrid Governance v1.0

Merged via #64; released in v0.8.0 and deployed on GLOBAL (`/version` checked 2026-11-23). The evidence below is local
automated tests against an isolated PostgreSQL database and a local browser check
of the Governance page. **Nothing is in production use.** Authoritative policy:
[GOVERNANCE.md](../../GOVERNANCE.md); documentation: [docs/governance](../governance/README.md);
decision: [ADR 0017](../decisions/0017-hybrid-governance.md).

| Capability | Status | Scope |
| --- | --- | --- | --- |
| Governance policy and economic boundary documents | Completed (documentation) | `GOVERNANCE.md`, `ECONOMY.md`, `docs/governance/`; open decisions listed in GOVERNANCE.md section 18 |
| Backend rules, schema, service and RBAC | Completed (local) | 10 seats, OFP lifecycle, quorum 7, approval 6 of 10 (7 for amendments), recusal, append-only evidence and hash-chained audit; automated tests, no production data |
| Financial isolation | Completed (local) | Static and runtime tests: no financial table access, no financial endpoint, financial-shaped fields rejected |
| Signed vote evidence | Completed (local) | Domain-separated, single-use EOA signatures; contract wallets unsupported; optional |
| Election architecture | Completed (local), **not active** | Gated on management approving the rules; no election scheduled |
| Public Governance page, proposal pages, council workspace | Completed (local) | `/:locale/governance`; renders real empty states; Persian RTL, English, dark and light checked locally; the authorised vote flow is covered by service tests and component rendering tests, not by a wallet-signed browser run |
| Directus editorial content | In Progress | Collections added to `apply_schema.py`; not applied to a live Directus instance in this work |
| Council seated and populated | Planned | Requires management appointments and eligibility verification; none exist |
| Ambassador, Coach and Funded Trader registries feeding eligibility | Blocked | No approved registry on this base; eligibility is a management-verified record |
| Whitepaper governance chapter | In Progress | Bilingual chapter prepared; the Whitepaper app was merged via #60 and is released in v0.8.0, whose existing governance chapter must be replaced when it merges |
| On-chain or token governance | Not planned | Not a capability and not a commitment |

## Openfund chart indicators

**In Progress:** Open Algo V5, Price Action Concepts and Smart Money Concepts execute their Pine source through the shared worker; two local libraries resolve without external fetches. **Completed (local; branch, not deployed):**

- The Open Algo SMRT Algo dashboard is removed, and saved settings are migrated.
- Measured optimization: Open Algo initial calculation −63 to −67%, PAC −48 to −72%, SMC −7 to −15%.
- Secondary requests: Open Algo 5 → 0, PAC 7 → 3.
- Lookahead corrections in PAC previous-period levels and SMC higher-timeframe gaps.
- PAC Trendline Liquidity crash fixed.

[Report](../reviews/pine-optimization/README.md), [ADR 0048](../decisions/0048-pine-indicator-optimization-and-provenance.md). Openfund owns the indicators and publishes them as open source ([ADR 0066](../decisions/0066-indicator-ownership.md)). The ordered catalog, settings persistence, interval/symbol/menu repairs and permitted branding changes have local regression coverage. Genuine volume-dependent outputs, full optional-setting/reference conformance and deployed acceptance remain open. [Architecture](../trading/PINE_SCRIPT.md) · [Evidence](../reviews/vela-pine/DELIVERY.md).

## Evidence policy

Historical tests and findings remain in [reviews](../reviews/README.md); their results belong to their original commits and environments. The [repository transformation delivery](../reviews/repository-transformation/DELIVERY.md) records checks actually executed for this documentation branch, screenshot provenance and remaining limitations. No completion dates, adoption figures or commercial approvals are inferred from code presence.

[Capabilities](CAPABILITIES.md) · [Roadmap](../../ROADMAP.md) · [Documentation index](../README.md)

## Unified account and journal delivery

**In Progress:** [Unified account directory and permanent Free Trial lifecycle](../trading/UNIFIED_ACCOUNTS.md), [journal modules and definitions](../trading/JOURNAL_METRICS.md), backend preview, instrument precision validation and observed equity samples. Local verification and outstanding acceptance are recorded in [the delivery report](../reviews/unified-trading/DELIVERY.md). Challenge execution, real wallet/device acceptance and Render deployment remain separate gates. Existing virtual-DAI histories are preserved.

## Final integration and release recovery

**In Progress:** recovered shared terminal navigation, default account/detail Dashboard, EIP-6963 connection, route-network synchronization, scoped account adapter and Journal interactions. Main-only SemVer packaging, release diagnostics, immutable artifacts and approved exact-SHA deployment are implemented for verification. Official v0.2.0 publication and manifest source `561e7f3` are verified through GitHub; this does not verify current downloaded-archive startup at port 8080. Deployed acceptance remains unconfigured. [Recovery and release evidence](../reviews/final-integration/DELIVERY.md).

## UI polish batch

**In Progress:** responsive connected-wallet disclosure, FA/EN product presentation
and route restrictions, Forex Factory source attribution, native terminal
and Vela light/dark synchronization. [Scope and acceptance](../reviews/ui-polish/DELIVERY.md).
Country eligibility and actual wallet-device acceptance remain separate.

## Persian gateway motion (Historical)

Superseded on 2026-11-28 by the one-screen Openfund gateway (animated solar
system, two actions); the SVG terminal illustration, pointer-reactive background
and proposed Perpetual concepts are retired (`docs/development/RETIRED.json`,
`home-product-gateway`). [Earlier implementation notes](../reviews/landing-motion/DELIVERY.md).

## Public website launch content

Merged via #82; released in v0.8.0 and deployed on GLOBAL (`/version` checked 2026-11-23). Local
verification is recorded here; Directus-backed text reaches production after an approved
seed refresh. Authority: [Content architecture](../website/CONTENT_ARCHITECTURE.md),
[Product rules](PRODUCT_RULES.md).

| Capability | Status | Scope |
| --- | --- | --- | --- |
| Hosting, development and placeholder copy removed | Completed (local) | Office-location legal document, hosting notes, provider footer credit, sample/illustrative product notes, placeholder documents and app badges removed; stale Directus rows are suppressed by code guards |
| Public Team section removed | Completed (local) | Markup, dialog, navigation, footer seed and section routing; old links land on Challenges |
| A-Book / B-Book labels and routing disclosure | Completed (local) | Exact labels in all five locales; copy states that orders are not routed to live markets in this release |
| Protocol research labelling | Completed (local) | The four protocol directions are labelled as not active in this release |
| Product-rules consistency check | Completed (local) | `check:product-rules`: catalog, backend mirror and engine snapshot agree; the backend mirror was missing the 35% consistency value for Standard and One-phase |
| Advertised rules enforced by the backend | Blocked | `PLAN-DAILY-LOSS-VARIANT`, `PLAN-PAYOUT-CONDITIONS`, `PLAN-FEE-REFUND`; see [Product rules](PRODUCT_RULES.md) |
| Sitemap, robots and hreflang | Completed (local) | `/sitemap.xml`, `/robots.txt` per serving domain; all public routes indexable with five-locale alternates; product routes noindex |
| Five-locale content validation | Completed (local) | `test:content` in CI |
| Legal review of binding policies | Requires approval | Disclaimers, refund, payout and prohibited-practice policies need legal review before launch |

## Website and distribution refresh

| Capability | Status | Scope |
| --- | --- | --- | --- |
| Bilingual public footer and Telegram presentation (PR #42) | Completed (released in v0.6.5) | Integrated at `d05b4b8`, excluded from official v0.2.0; historical candidate evidence does not verify the new addendum; owner-verified destination missing |
| Shared Telegram/Discord public controls | Completed (local, unreleased) | Instagram promotion button retired from the public website (`codex/website-launch-content`); Telegram and Discord remain and show a link only when an owner-verified URL is configured. Production runtime configuration has no verified URLs, so both show the unavailable state |
| Native white light-theme and service-logo corrections | Completed within local refinement scope; UNRELEASED | Exact white public/terminal/Vela/account canvases, text contrast >=4.5, five native service vectors and generated-session profile/purchase/portfolio/journal evidence; preserved dark-green theme; official review/deployment separate; [captures and gates](../reviews/community-theme/DELIVERY.md) |
| Five platform availability presentation | Retired (local, unreleased) | Download badges removed from the Challenges page: no installer or store listing exists. Desktop and mobile applications remain Planned below |
| Desktop packaging | Planned | Unified release tar.gz packages web/API source and assets; it is not an OS installer |
| Mobile applications | Planned | No published listing or mobile application delivery verified |
| Official unified packaging | Completed within GitHub publication scope | v0.2.0 manifest/tag at `561e7f3`; PR #42 and current addendum excluded; requested v0.2.1 unallocated and requires coordination with the existing `feat:` minor-bump policy; local/deployed acceptance separate |
| Production deployment / payment acceptance | Blocked | No configured live Render; approved receiver, real-chain acceptance and optional widget acceptance remain required |

## Terminal sharing, real-time stability and added locales

Merged via #56; released in v0.8.0 and deployed on GLOBAL (`/version` checked 2026-11-23). Evidence
is local verification against an isolated backend and disposable database.

| Capability | Status | Scope |
| --- | --- | --- | --- |
| Share P&L card | Completed (local) | Open and closed positions; PNG export and Web Share where the browser supports files; live refresh observed while open |
| Real-time feed stability | Completed (local) | Socket watchdog, reconnect, stale marking, row patching; unit tests in `test:depth`; Gains VOB only, no synthesized depth |
| Persian gateway mobile layout | Completed (local) | `/fa/home` at 320–414px without horizontal overflow; landing e2e updated for phones |
| Arabic, Russian, Simplified Chinese — interface and content | Completed (local verification) | Every public and product route renders in `ar` (RTL), `ru` and `zh-CN` (LTR): interface, seeds and the public Directus content via reviewed dictionaries (`src/i18n/content`), Directus `ar`/`ru`/`zh-CN` rows override them when editors add them. Untranslated text is reported, shown with a notice and fails `test:i18n` / the locale matrix. Translations are machine-assisted and not yet reviewed by native legal/financial translators; deployed acceptance pending |
| Spanish, French and German — interface, content and terminal | Completed (local verification) | `es`, `fr` and `de` (LTR) on every public and product route: interface (`src/i18n/messages`), content dictionaries (`src/i18n/content`), terminal labels (`terminal-locales.js`), SEO catalog, sitemap and hreflang. First-visit default from the verified country (Spanish-, French- and German-speaking countries). Translations are machine-assisted and **not yet reviewed by native translators**; Directus `es`/`fr`/`de` rows override them when editors add them. The language menu lists English first and Persian last |
| Language does not gate products | Completed (local verification) | Home shows the two-product gateway and Perpetual routes open in every locale; Prop/Perpetual data isolation unchanged |
| Explicit wallet choice and classified wallet errors | Completed (local verification) | EIP-6963 picker, neutral declined-request status, actionable failures, explicit network switch and disconnect; verified with scripted EIP-1193 providers only — real extensions, mobile WalletConnect and the deployed site are not yet accepted |
| Position Details layout | Completed (local) | Full labels in all five locales, LTR-isolated identifiers and numbers |

## Open Trade desktop — 2026-11-13

**In Progress (merged via #171 and #172; 0.0.4 published as the pre-release `open-trade-v0.0.4`):** secure Electron host, chart-first bilingual workspace,
existing Vela/Gains integration and shared account API client. See the
[acceptance record](../../apps/open-trade/ACCEPTANCE.md) for executed checks and
platform artifacts. Real WalletConnect acceptance is pending a valid project ID
and wallet. Public release/signing and existing license decisions remain Blocked.

## Final product refinement

| Capability | Status | Scope |
| --- | --- | --- | --- |
| Navigation, purchase history and Applications | In Progress | Local review branch. Web Terminal available; verified desktop installers remain pending. [Website evidence](../reviews/final-refinement/website.md) |
| Position protection controls | In Progress | Isolated Prop simulation acceptance. Production and device acceptance remain open. |
| Interface content registry | In Progress | Source-derived editing map and published overrides. See the coverage limits in the content evidence. |
| Universal visual CMS editing | Completed in source (merged to `main` via `b7fec1e`/`440ecb8`); site framing defect fixed and the protocol re-verified 10/10 on a disposable Directus 11.17.4 ([rehearsal](../reviews/launch-completion/CMS_REHEARSAL.md)); released in v0.6.5; not applied to the production CMS | Studio opened the Value popover for a Persian label, a draft stayed off the public API, and publishing appeared on reload. Public pages have no `data-directus` attributes. `challenge_plans` anonymous writes return 403. Production schema has not been migrated. [Report](../backstage/UNIVERSAL_VISUAL_EDITING.md) |
| Certificates | In Progress | Issuance tied to server records. Review and production rollout remain open. |

## v0.6.5 candidate — 2026-11-15

Branch `agent/claude/v0.6.5-modernization`; **merged via #122 and part of every release since v0.6.5**. Evidence: [delivery record](../reviews/_archive/v0.6.5/DELIVERY.md).

| Capability | Status | Scope |
| --- | --- | --- | --- |
| Certificate designs (purchase, completion, payout) | In Progress | Square Openfund designs on the existing issuance/verification APIs; anonymous previews for everyone; `e2e/test-certificates.cjs` 46/46 against the real local API. Production rollout open |
| Certificate verification page | In Progress | Valid / revoked / not found / unavailable states (network failure never shown as invalid), three-step guide. Local only |
| Trade Radar (Hyperliquid) | In Progress | Live tape, aggregated positioning, whale positions, leaderboard, wallet profile, alerts; read-only via a shared backend cache. Verified against live Hyperliquid locally; released and deployed on GLOBAL (GLOBAL runs v0.9.2, verified 2026-11-28) ([spec](../integrations/HYPERLIQUID_RADAR.md)). Compact table, new-trade highlight, scroll anchoring, wallet copy and phone cards merged via #145, released in v0.7.0 |
| Market Heatmap (Hyperliquid) | In Progress | Treemap of perps (24h volume or OI; 24h change), grouping, drill-down, chart deep-link. Merged via #145; released in v0.8.0 and deployed on GLOBAL (`/version` checked 2026-11-23). Interface overhaul (readable tiles, separate colour metric and range, contextual details and mobile sheet, search) merged via #145, 43/43 browser checks, released in v0.8.0 |
| Terminal Persian terminology and footer | In Progress | Approved Persian "entry point" label enforced over CMS text, owner VOB copy, Persian "live" label + source marks, localized Support link. Regression-tested; not deployed |
| Applications page | In Progress | Redesign with real Open Trade 0.0.2 captures; no download links until a GitHub Release is approved |
| Open Trade desktop 0.0.2 installers | Blocked | Built and acceptance-tested in CI run 43611941782; downloaded and verified 2026-11-15 (SHA-256 matches, metadata 0.0.2, macOS arm64 launched). Unsigned (ad-hoc/none). Publication requires owner approval and clearing the indicator-licence item ([release pack](../releases/open-trade-0.0.2.md)) |
| Roadmap page | In Progress | Mirrors ROADMAP.md (test-enforced); owner product roadmap pending |
| Design-system foundation | In Progress | Shared `--ds-*` tokens and primitives; [ADR 0035](../decisions/0035-design-system-foundation-and-ui-kit-evaluation.md) |
| Homepage and site-wide redesign | In Progress | Homepage rebuilt; shared card/hero/reveal layer on all information pages; responsive audit clean at 320-1920px. Local only, not deployed |
| Responsive, RTL/LTR and accessibility launch matrix | In Progress (merged via #162, released in v0.8.0 and deployed on GLOBAL (`/version` checked 2026-11-23)) | `e2e/test-responsive-matrix.cjs` over the built app: 10 widths × 5 locales × 2 themes × 16 public and terminal routes. It checks overflow, clipped controls, drawer side and closing, console errors and axe. The defects it found are fixed. All checks pass locally against a static host with no backend or CMS. CI job `Responsive matrix` added; first CI run pending. Not verified against a live backend or CMS content, or on real devices. OPS O3 adds `e2e/test-keyboard-focus.cjs` (keyboard order, focus indicators, menu and search focus return on checkout, challenges, dashboard and purchases; signed-out states only) |
| Release versioning for v0.6.5 | In Progress | Tooling accepts an owner-approved 0.6.x after v0.5.0 (tested); no tag created |


## Additional v0.9.4 candidate work

**Implemented in the work branch, not deployed:** the actual pinned Forex
Factory scraper, scheduled persistent caching, attributed terminal events in
eight locales, composite notification pagination, and retained verified payment
evidence when provisioning needs review. Baseline commit d98d42e passed Actions
build/test workflows, but its separate CodeQL result found an HTML-filtering
issue; the candidate replaces that filtering with a parser and requires fresh CI.
Real retrieval verified 106 events, including Forecast and Previous; populated
Actual and historical HTML access remain unverified. The informational feed is
not complete and never supplies commercial news-rule coverage.

Recovery snapshot consistency, pending refund liabilities, calendar health,
email acceptance validation and strict TypeScript leaves have been added for
current-head CI validation. Seven reference models and synthetic Oracle reports
are recorded in the [execution record](../reviews/v0.9.4/ENGINEERING.md).
No production capacity, signed-desktop device acceptance, external email delivery,
unverified commercial price or complete closure of the security assessment is claimed.


**Candidate verification update (2026-12-01):** complete real Forex Factory
retrieval now verifies historical/upcoming events and populated Actual: 614
events, 316 Actual, all titles translated in the eight-locale terminal contract.
See the dated integration evidence; earlier observations above are historical.
Instant coverage remains incomplete for untimed releases. CI independently
checks real cache persistence/restart and terminal rendering. R9 fee-refund
settlement now requires finalized exact-amount evidence and a unique transaction
claim; current-head database acceptance is required before merge. No deployment.


**Availability presentation follow-up (2026-12-01, source only):** the legacy
challenge builder reads selected-plan availability from the public backend
catalog instead of inferring it from payment configuration. Failed or obsolete
responses cannot retain an unverified claim. Checkout review creates no order;
existing financial eligibility remains unchanged. The seven-model isolated
comparison explicitly distinguishes missing models, differences, unknown
prices and variant review. This is not production rollout evidence.

## FundingPips parity — task FP

Completed in source (local verification; not deployed): rules version 4 gates model/phase leverage, cumulative Master margin, lot caps, per-model commission, Instant reward cushion and largest-loss eligibility, permanent trailing lock, and removal of the alternate new-sale payout schedule. Markets with no FundingPips class (stocks and other commodities) stay tradable with the Openfund leverage ceiling and percentage commission. Existing snapshots are not rewritten. See [ADR 0072](../decisions/0072-fundingpips-parity.md).

## OPS NEW1 Rulebook catalog boundary

Completed in source, locally rendered in eight locales; unmerged and not deployed.
The configurations block is rendered once from the published catalog. A Directus
`trading_rules` row with the same stable key cannot introduce another financial
block after the Owner O2 refresh. [Evidence](../reviews/v0.9.4/OPS_NEW1.md).
