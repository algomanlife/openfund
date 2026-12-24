# Milestones and acceptance gates

## Review 510 regression coverage

Verify malformed reward schedules, UTC history, cursor continuity, provider timeouts, silent price streams, corrected candles, treasury concurrency, Telegram retries, guide localization and funding expiry against isolated fixtures.

## v0.9.4 architecture consolidation

**In Progress:** finish ADR 0071 stage C incrementally. The first routing
slice removes geographic redirection and region-choice cookies, and declares
one Render destination. Acceptance requires routing and locale regressions,
full dependency-backed checks, frontend/CMS and Backstage retirement, accurate
historical status presentation, and owner verification of retired-domain
DNS/TLS redirects. No release or deployment is part of this work branch.
[Execution evidence](../reviews/v0.9.4/ENGINEERING.md).

Current per-environment state: [status](../status/README.md). This register
tracks scope and acceptance; the notes immediately below are historical.

## Historical notes (2026-11-08 to 2026-11-11, superseded)

2026-11-11 P0 SIWE custom-domain fix: **In Progress / source only**. The
Blueprint and CI regression now cover both public origins; production
acceptance still requires an approved deploy and a real wallet to sign in,
load its own profile and restore its session on each domain. A connected
address without an authenticated `/auth/me` response is insufficient.

2026-11-08 theme preference follow-up: **In Progress / unreleased**. Acceptance
requires fresh-session OS-light and OS-dark defaults, OS-change propagation
until a user toggles, manual choice precedence across routes/reload, and native
terminal/chart paint checks. Opera Force Dark Page is a separate browser
override and requires a per-site exception when it ignores the site's palette.

P0 audit correction: the earlier mutable 8080 preview lost its frontend manifest and was unversioned. Clean-context real clicks verify white light canvases, not the owner Opera profile (permission unavailable). Final candidate hashes, pipeline outcomes and canonical extracted-archive captures are tracked in [P0 evidence](../../docs/assets/screenshots/manifest.json). Historical captures and prior matched-runtime claims do not identify the final build. Official v0.2.0 and integrated base `d05b4b8` remain unchanged; owner acceptance is open.

Reviewed against integrated source `d05b4b8`: PR #42 is merged but unreleased. Official v0.2.0 remains `561e7f3` and includes PR #40/#41. The current community controls are locally captured and UNRELEASED; local white-theme refinement acceptance is verified with exact white canvases, text contrast >=4.5 and authenticated generated-session evidence; official review and deployment remain open. [Current evidence](../reviews/community-theme/DELIVERY.md) records genuine captures and checks; local port 8080 and deployed acceptance are separate. The requested v0.2.1 is unallocated and must be coordinated with the existing `feat:` minor-bump policy. No completion dates are promised. **Completed**, **In Progress**, **Planned** and **Blocked** describe only each row's scope, not official delivery.

## Milestone register

| ID / phase | Description | Status | Dependencies | Acceptance criteria | Evidence / specification |
| --- | --- | --- | --- | --- | --- |
| F1 · Platform Foundation | Repository app/package boundaries, React frontend and Node API | Completed | Existing source and per-app lockfiles | Routes and same-origin build work; ownership documented; app remains runnable | [Architecture](../architecture/ARCHITECTURE.md), [router](../../apps/web-react/src/main.tsx) |
| F2 · Platform Foundation | Vela chart and Gains market feeds | Completed | Upstream Vela, supported Gains APIs | Real candles/marks, symbol/theme lifecycle, freshness and attribution retained | [Vela](../integrations/VELA.md), [Gains](../integrations/GAINS.md) |
| F3 · Platform Foundation | Three original Pine indicators, local libraries and shared chart interaction repairs | In Progress | F2, official Pine addon, genuine provider data | Original algorithms/inputs, catalog order, actual output, repeated interval/symbol changes, reload and both-product browser evidence; measured optimization, dashboard removal and lookahead corrections implemented locally ([report](../reviews/pine-optimization/README.md)); reference conformance, licence and deployment outstanding | [Pine architecture](../trading/PINE_SCRIPT.md), [delivery](../reviews/vela-pine/DELIVERY.md) |
| T1 · Trading Core | Persistent virtual account and simulated order lifecycle | Completed | F1, F2, PostgreSQL | Idempotent funding/orders, margin validation, SL/TP/cancel/partial close/liquidation and auditable settlement | [Prop](../trading/PROP.md), [engine](../../apps/backend/engine.js) |
| T2 · Trading Core | Shared valuation and observed risk metrics | Completed | T1, fresh server marks | Decimal money math; both fees in round trips; stale values unknown; drawdown measurement basis explicit | [ADR 0003](../decisions/0003-trading-valuation-and-product-wallets.md) |
| T3 · Trading Core | Assigned challenge evaluation and commercial risk enforcement | Planned | Approved rules, account assignment, T1/T2 | Versioned rules, deterministic breach/pass decisions, replayable evidence and owned challenge lifecycle | [Product plan](PRODUCT.md) |
| T4 · Trading Core | Execution guarantee: zero spread, zero slippage, exact stop-loss and take-profit on every account | Completed in the engine (local verification; release pending); real-capital execution-cost line Planned | T1/T2, Open Oracle pricing service, chart execution markers | Market fills at the Open Oracle composite with no spread on either leg; pending orders at their target; stop-loss/take-profit closed at their levels when the price gaps, including news windows; ledger, chart marker and ticket show the same price; unit and browser tests for gaps; execution-cost line defined for real capital | [ADR 0069](../decisions/0069-trader-performance-business-model.md) |
| X1 · Product Experience | Product routes, isolated portfolios and private journals | Completed | F1, SIWE sessions, native Gains reads | Restorable journal backups, consistent portfolio filters and cross-product/wallet isolation, owned notes and exports, explicit missing data, shared terminal presentation | [Product contracts](../architecture/PRODUCT_TERMINALS.md) |
| X2 · Product Experience | Published CMS content and multilingual public pages | Completed | Directus schema, permission policies | Published-only reads, language/theme/navigation behavior, static fallback; sample reporting labelled | [CMS coverage](../backstage/CONTENT_COVERAGE.md) |
| X2b · Product Experience | Universal visual editing of existing editorial copy | In Progress (merged source; framing fix and 11.17.4 rehearsal on branch `agent/claude/launch-completion`; not applied to production Directus; not deployed) | X2, Directus 11.17.4 visual editor, authorized Studio session | Click-to-edit for registered copy, five locale slots, drafts stay unpublished, public pages show no editor chrome; financial fields excluded | [Visual editing report](../backstage/UNIVERSAL_VISUAL_EDITING.md) |
| X3 · Product Experience | Real wallet/device and accessibility acceptance | In Progress | X1, injected/remote wallet configuration, external devices | Actual extension, hardware and WalletConnect rejection/reconnect/network tests; keyboard/RTL/mobile evidence | [Identity](../wallet/IDENTITY.md), [testing](../development/TESTING.md) |
| X4a · Product Experience | Gated purchases, profile/history/invoices and withdrawal requests | Completed within implementation scope | Catalog, SIWE, additive schema | Server-priced/idempotent orders, atomic challenge records and owned history; requests are not payouts | [ADR 0009](../decisions/0009-challenge-purchases-and-payment-verification.md), PR #41, official v0.2.0 |
| X4a.1 · Product Experience | Checkout and execution integrity | In Progress | Additive schema, supported RPC providers | Fill-time margin and protection validation, stop settlement before challenge evaluation, purchased rules carried through delayed funding, lossless Solana discovery and verifiable refund evidence | [Openfund Pay](../payments/OPENFUND_PAY.md) |
| X4b · Product Experience | Live payment and DePay acceptance | Blocked | Approved receiver/token/network policy, real-chain and widget verification | Proven economic amount, network compatibility, finality/reorg and receipt reconciliation; retain disabled defaults | [ADR 0009](../decisions/0009-challenge-purchases-and-payment-verification.md) |
| X4b.1 · Product Experience | Arbitrum-only checkout, coupons, explicit order lifecycle, signed DePay configuration/callbacks/events | In Progress — implemented on `codex/production-readiness`, live verification pending | X4a; owner-approved Arbitrum USD stablecoin, receiver, dedicated RPC, DePay integration, Openfund config key pair and DePay Verify key | Backend suites incl. `test:commerce` green; one supervised real Arbitrum payment through the deployed button with transaction hash, order id and verifier result recorded; coupon races bounded; no order paid by a callback/event alone | [ADR 0022](../decisions/0022-arbitrum-checkout-coupons-order-lifecycle.md) · [DePay](../payments/DEPAY.md) |
| X4c · Product Experience | Funded workflows, payout settlement and genuine reporting | In Progress | T3, legal/product facts and operational controls | Approved funded/reward/payout policy, operator authority, settlement and production reporting provenance | [Strategy](../product/STRATEGY.md) |
| I1 · Production Infrastructure | Render/PostgreSQL/Directus configuration and CI | Completed | F1, single engine ownership | Exactly three resources; additive migrations; web/backend/browser/Blueprint/security checks configured | [Blueprint](../../render.yaml), [CI](../../.github/workflows/ci.yml) |
| I2 · Production Infrastructure | Deployed release acceptance and recovery | In Progress | I1, authorized Render access and secrets | Authenticated Blueprint validation, successful apply, HTTPS/CMS/session/SSE checks and backup/restore exercise | [Render](../deployment/RENDER.md), [rollback](../deployment/ROLLBACK.md) |
| I3 · Production Infrastructure | Operating observability and security assurance | Planned | I2, operational requirements | Defined alerts for stale feeds/engine/DB/auth; retention and incident ownership; dependency triage and threat review | [Security](../security/SECURITY.md), [engineering](ENGINEERING.md) |
| A1 · Advanced Trading | Extended order workflows and deeper analytics | Planned | T1/T2/X1, scoped product requirements | Defined order semantics, missing-data rules, performance/reconciliation tests and usable reports | [Engineering](ENGINEERING.md) |
| A2 · Advanced Trading | Gains transaction execution | Blocked | Approved supported contracts/network, simulation and security review | Explicit wallet confirmation, fee/collateral checks, receipt/revert handling and indexed reconciliation | [Perpetual](../trading/PERPETUAL.md) |
| A3 · Advanced Trading | Gains VOB and executed-trade reads | Completed within read scope | Public Gains resources | Verified source/units/freshness; footprint remains unavailable without supporting data | [Gains depth](../integrations/GAINS_DEPTH.md) |
| P1a · Openfund Protocol | Dormant Solidity source and provenance foundation | Completed within source scope | Preserved upstream licensing/source | Integrated source, configuration and compile/test foundation; no active execution route | `packages/openfund-protocol/`, [Protocol](PROTOCOL.md) |
| P1b · Openfund Protocol | Operational venue-adapter and risk contracts | Planned | A2 lessons, approved design and supported venues | Authority, venue capabilities, risk, failure semantics and validated adapters | [Protocol](PROTOCOL.md) |
| P2 · Openfund Protocol | Liquidity aggregation and intelligent routing | Planned | P1a/P1b, validated venue adapters and comparable quotes | Reproducible route selection, stale-quote/failure handling, transaction security and settlement evidence | [Protocol](PROTOCOL.md) |
| E1 · Ecosystem Expansion | Additional integrations and developer services | Planned | Stable product/execution APIs, I2/I3 | Versioned supported interfaces, authorization/rate limits, provider contracts and operational acceptance | [Product](PRODUCT.md) |
| E2 · Ecosystem Expansion | Coordinated scaling and advanced platform capabilities | Planned | Load evidence, engine coordination design, I3 | Single mutation authority under failure, capacity targets, recovery and consistency tests | [Engineering](ENGINEERING.md) |
| R1 · 2027 Q1 | Platform complete, store apps and stable version 1.0.0 | In Progress | X3, X4b, X4c, I2; store accounts and review | Both store listings public; v1.0.0 released with its source; open platform work closed with evidence | [Product plan](PRODUCT.md) |
| R2 · 2027 Q2 | 1,000 active challenge traders and Premium League round two | Planned | R1; first season closed | Count taken from account records under a written definition; round two results published | [Product plan](PRODUCT.md) |
| R3 · 2027 Q3 | cTrader and MetaTrader as supported platforms | Planned | R1; licence and technical access from each maker | A challenge is started, traded, evaluated and passed on each platform with the same rules | [Product plan](PRODUCT.md) |
| R4 · 2027 Q4 | Copying pilot, outside contract audit and new sources of income | Planned | Live Market Access gates; ADR 0091; appointed auditor | Pilot results and audit report published; each income source released on its own evidence | [Product plan](PRODUCT.md) |
| D1 · Distribution | Desktop installers | Planned | Owner-verified builds, signing and update/rollback policy | Real Windows/macOS/Linux artifacts and secure destinations before enabling cards | [Product](PRODUCT.md) |
| D2 · Distribution | Mobile applications | Planned | Actual iOS/Android apps and verified store listings | Approved store identities and tested release destinations; current cards remain Coming Soon | [Product](PRODUCT.md) |
| C1 · Public community | Owner-verified Telegram and Discord destinations | Blocked | Owner URL configuration | Non-navigating unavailable state until configured; provider validation does not prove ownership | [Feature Status](../product/FEATURE_STATUS.md) |
| C2 · Public community | Shared provider-configured Hero/Footer controls | Completed within locally verified source scope; UNRELEASED | C1 remains Blocked for destination activation | Paired native provider marks and public-only controls captured in both locales/themes at desktop/mobile; test gate outcomes recorded separately | [Addendum evidence](../reviews/community-theme/DELIVERY.md) |
| X6 · Product Experience | Official Whitepaper v1.0 (CMS-managed publication) | Completed within local scope; UNRELEASED | Directus schema/seed application in production, economy batch (PR #59) for the documented economy pages | Bilingual single page, validated CMS edition with repository fallback, footer link, responsive/theme/RTL checks, `test:whitepaper` and offline seed validation | [Specification](../website/WHITEPAPER.md), [ADR 0016](../decisions/0016-cms-managed-whitepaper.md) |
| X5 · Product Experience | Native white-theme and service-logo refinements | Completed within local scope; UNRELEASED | Existing `data-theme` / `of-theme`, supported Vela API, official assets | White canvases and contrast >=4.5 verified across public and authenticated inner surfaces; Persian Home has no footer, other public footers retained; genuine bilingual desktop/mobile captures; official/deployed acceptance separate | [Refinement evidence](../reviews/community-theme/DELIVERY.md) |

[Roadmap overview](../../ROADMAP.md) · [Feature Status](../product/FEATURE_STATUS.md)

## Unified account integration milestone

**In Progress:** one owned account directory, permanent zero-equity trial stop, instrument-validated simulation, restored Gains VOB/Trades and all thirteen journal navigation sections. Dependencies: existing PostgreSQL/Engine/SIWE/portfolio and public Gains resources. Acceptance: concurrent account/risk tests, deterministic cross-market settlement, account isolation, executable browser scenarios, screenshots and current CI. Evidence and external limits: [delivery](../reviews/unified-trading/DELIVERY.md). No commercial Challenge or on-chain execution claims.

## Terminal presentation acceptance

**Completed within local frontend scope:** compact shared header, flat dark-green surfaces, fixed Persian/English column geometry and visible order controls without document/form scrolling at 1920 × 1080, 1440 × 900, 1366 × 768 and 1280 × 720. Depends on the existing shared terminal; changes no execution or deployment capability. [Evidence and responsive limits](../reviews/terminal-ui/DELIVERY.md).

## Unified release acceptance

**Completed within publication scope:** one version and manifest for React/API, checksummed artifacts and main-only publication; v0.2.0 at `561e7f3` is published. **In Progress for local/deployed acceptance:** downloaded-archive startup/identity must be verified separately; production environment, deployed revision and demonstrated rollback remain prerequisites. Do not collapse publication into runtime or deployment acceptance. [Recovery report](../reviews/final-integration/DELIVERY.md) · [Release runbook](../deployment/RELEASES.md).

## UI polish acceptance

**In Progress:** UI-01 through UI-04 form one compatible release batch. Acceptance
requires responsive bilingual/theme/wallet checks, existing integrated release
gates, review, one immutable official version and downloaded-archive verification
through port 8080. [Evidence](../reviews/ui-polish/DELIVERY.md).

## Persian gateway acceptance

**In Progress:** isolated frontend landing redesign based on official v0.1.1.
Acceptance requires all eight requested viewport sizes, keyboard/touch disclosures,
reduced motion, locale/product navigation, existing wallet controls, CI and review.
Proposed Perpetual concepts do not establish routing or zero-spread execution.
[Scope and evidence](../reviews/landing-motion/DELIVERY.md).

## Historical snapshot — 2026-11-03 (superseded; current state: [status](../status/README.md))

| Capability | Status | Evidence / remaining acceptance |
| --- | --- | --- |
| Website / localization / public service presentation | Completed within candidate scope | Existing React/legacy system; [fresh audit](../reviews/website-refresh/AUDIT.md); bilingual and responsive browser acceptance recorded with delivery |
| Wallet sessions, profile editing, catalog, purchases, invoices | Completed within merged implementation scope | PR #41 `561e7f3`; receiver/widget gates retained; included in official v0.2.0; live payment acceptance remains blocked |
| Production DePay / live-chain payment acceptance | Blocked | Approved destination and real-chain/widget acceptance required |
| Withdrawal requests | Completed within merged implementation scope | Requests for later operator review; no review interface or payout execution |
| Challenge evaluation / payout processing | Planned | Operational rules, risk enforcement and settlement acceptance remain |
| Terminal / Vela / Gains / Portfolio / Journal | Completed within implemented scope | Shared workspace, simulation and read-only Gains; external conformance and real wallet/device gates remain |
| Desktop installers / mobile apps | Planned | Five honest Coming Soon cards; no verified installer/store listing |
| Unified GitHub release packaging | Completed within publication scope | v0.2.0 manifest/tag `561e7f3`, run 41705345213 success; current port 8080 startup not verified here |
| Production deployment | Blocked | No live Render service/configuration verified |

This snapshot supersedes older compound milestone wording where it conflates
implementation with production acceptance. Prior acceptance evidence remains
historical; no previous release is rewritten.

## D1: Open Trade desktop beta

**In Progress:** independent Electron 0.0.1 application and platform CI. Acceptance
requires actual Electron/Vela rendering, generated-signature account/trading
tests, verified Windows/macOS/Linux artifacts and real-wallet acceptance.
Public distribution additionally needs owner approval, signing credentials and
license decisions. [Evidence](../../apps/open-trade/ACCEPTANCE.md).

## Final product refinement

**In Progress.** Accept shared navigation and purchase history through bilingual
responsive browser checks, and chart protection through confirmed Prop position
updates. Verify certificates with isolated purchase, approved completion and
recorded payout events. Confirm Directus draft isolation and publication before
claiming full content editability. Public desktop downloads depend on verified
published installers. Review and release remain separate milestones.

## Backstage operations

**In Progress (source complete and merged; release v0.6.5; deployment and owner acceptance pending):**
independent owner authentication, bilingual navigation, linked directories,
protected decision workflows, partner and finance operations, unified audit,
read-only risk board, global search, coupon administration, support replies,
notifications, operational metrics and the Content workspace (PR #132 and
release v0.6.5). Remaining acceptance is owner-gated:
review and merge, production provisioning, the production CMS upgrade, the
release publication and deployment, and security acceptance before enabling
real settlement recording ([runbook](../deployment/LAUNCH_PARITY_RUNBOOK.md)).
[Architecture](../backstage/OPERATIONS_ARCHITECTURE.md)

## Controlled challenge acceptance

**In Progress:** two private test lineages with wallet-bound zero-payment
checkout, risk enforcement, final-pass review and separate simulated payout
history. Depends on the current Prop engine, registered test wallets and a
disposable GLOBAL runtime. Owner acceptance includes checkout, both 1%
evaluation passes, simulated settlement, financial isolation, regional
projection and archiving. [Procedure](../payments/CONTROLLED_CHALLENGES.md)

## Open Oracle standalone acceptance

**In Progress:** independently executable read-only multi-provider discovery,
GAACP pricing, native candles, confidence, history and replay. Dependencies are
public provider access, verified economic mappings and provider usage terms.
Acceptance requires a complete live union inventory, representative-category
conformance, socket and regression checks, measured live calibration and review.
Production terminal integration is a separate future authorization.
[Evidence](../research/OPEN_ORACLE_VALIDATION.md).

## Open Oracle pricing service

**In Progress** ([ADR 0059](../decisions/0059-open-oracle-pricing-service.md)):
owner-authorized production pricing from Open Oracle. Done in source: the
service, price-confirmed equivalences, backend execution gate, public
`/api/oracle/*` API and region mirror, with a passing live acceptance window.
Done in source as well: the website and terminal read prices from
`/api/oracle/*` with Open Oracle attribution in five locales. Remaining:
review and merge, an official release, and deployed
verification on GLOBAL (the IRAN region was retired on 2026-11-29, ADR 0071).
Later: durable composite history and native chart candles, per-category
session calendars and policies.

## Task FP acceptance

In Progress: independent official-source fixture, cumulative tier boundary calculations, all size-mode caps, commission constants and old/new snapshot regression tests. Merge requires full backend, web, product-rules and documentation checks on the exact PR head; production rollout is outside scope.

## Task SP acceptance

Completed in source; locally verified, not deployed. Depends on the existing support queue, shared PostgreSQL rate limiter and authenticated wallet inbox. Acceptance covers anonymous submission → operator reply → public reference lookup, closed and multi-page reads, per-field private-data exclusion, uniform malformed/unknown 404, the configured IP budget stopping thread queries, unchanged authenticated replies, and browser lookup in all eight locales with RTL. Review and merge are required; release and deployment are outside this task. [Decision](../decisions/0075-public-support-reference.md).

## OPS NEW1 acceptance

Completed in local component scope: one configurations section and one TOC
destination in eight locales despite duplicate CMS rows. Depends on the published
challenge catalog; Owner O2 refresh, exact-head CI, review and deployment remain
separate. [Evidence](../reviews/v0.9.4/OPS_NEW1.md).
