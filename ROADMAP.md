# Openfund roadmap

## The road through 2027

![The 2027 roadmap: four quarters and their goals](docs/assets/readme/roadmap-2027.svg)

| Quarter | Goals | It is done when |
| --- | --- | --- |
| **Q1** · January to March · Finish and launch | Platform complete; apps on Google Play and the App Store; stable version 1.0.0 with its code | Version 1.0.0 is published and anyone can install the app from both stores |
| **Q2** · April to June · Grow with traders | 1,000 active traders in challenges (a target); Openfund Premium League, round two | 1,000 traders are active in challenges and the results of round two are public |
| **Q3** · July to September · Your platform, our challenge | cTrader and MetaTrader join the supported platforms | A challenge can be started, traded and passed on each platform |
| **Q4** · October to December · Toward the real market | A first pilot of copying the best; an outside audit of the smart contracts; new sources of income | The pilot's results and the audit report are public |

These are goals, not promises: dates can move, and a goal is marked complete only
with evidence. cTrader and MetaTrader depend on a licence and technical access
from each platform's maker; Openfund claims no agreement with either. The Q4
pilot also needs every Live Market Access gate, including at least $500,000 in
verified free capital after relevant reserves and obligations.

The owner set the goals of Q1 to Q3 on 2026-12-24 and confirmed the Q4 goals,
proposed from the open items of this register, the same day. The supporting work
also comes from the register. The plan replaces the one-year plan
of 2026-11-15 and its target of about 2,000 registered users. The
[structured source](apps/web-react/src/features/roadmap/productRoadmap.ts) feeds
the [website page](https://openfi.cloud/en/roadmap) and the whitepaper; details
are in the [product roadmap](docs/roadmap/PRODUCT.md).

## Seven engineering phases

Openfund develops a shared trading environment in seven phases. The order expresses dependencies, not a delivery-date commitment. No entire phase is claimed complete: foundation and product capabilities coexist with unfinished commercial, operational and execution gates.

![Seven engineering phases with verified foundations and future execution gates](docs/assets/readme/roadmap.svg)

| Phase | Direction | Current assessment | Milestones |
| --- | --- | --- | --- |
| 1 — Platform Foundation | Repository, React/Node, charting, market data | Delivered within current app scope | F1, F2 |
| 2 — Trading Core | Prop engine, calculations, risk, positions and state | Simulation delivered; commercial evaluation planned | T1–T3 |
| 3 — Product Experience | Wallet, Portfolio, Journal, challenges, markets, multilingual UI | Core views delivered; external wallet and commercial acceptance open | X1–X4 |
| 4 — Production Infrastructure | Render, PostgreSQL, Directus, CI/CD, security and observability | Configuration/CI delivered; deployment and operational assurance open | I1–I3 |
| 5 — Advanced Trading | Extended orders, analytics and execution improvements | Planned, with live execution/data gates blocked | A1–A3 |
| 6 — Openfund Protocol | Venue adapters, aggregation and intelligent routing | Dormant source foundation integrated; operational routing planned | P1, P2 |
| 7 — Ecosystem Expansion | Integrations, developer services, scalability | Planned | E1, E2 |

Every milestone has a status, dependencies, acceptance criteria and evidence in [Milestones](docs/roadmap/MILESTONES.md). Use that register for completion decisions.

The website Roadmap page (`/:locale/roadmap`) shows the 2027 plan and mirrors
the engineering phase table above. The roadmap test checks the descriptions against this register.

- [Product roadmap](docs/roadmap/PRODUCT.md)
- [Engineering roadmap](docs/roadmap/ENGINEERING.md)
- [Protocol roadmap](docs/roadmap/PROTOCOL.md)
- [Current feature status](docs/product/FEATURE_STATUS.md)

Do not advance a milestone because a folder, UI placeholder or dependency exists. Deployment requires deployed evidence; commercial services require verified product and legal facts; protocol routing requires validated execution paths.

## Openfund chart indicators

**In Progress:** original Pine execution, local-library resolution, ordered catalog, persistent settings and chart interaction repairs are implemented. Local validation is recorded in [delivery evidence](docs/reviews/vela-pine/DELIVERY.md). Independent reference-platform conformance, genuine volume-dependent outputs, full optional-setting coverage and deployed acceptance remain open. No financial execution milestone changes. The November 2026 optimization pass is implemented on a branch, not deployed ([report](docs/reviews/pine-optimization/README.md)); Openfund owns the indicators and publishes them as open source ([ADR 0066](docs/decisions/0066-indicator-ownership.md)).

## Unified account integration

The [unified dashboard and trial lifecycle](docs/trading/UNIFIED_ACCOUNTS.md), [journal definitions](docs/trading/JOURNAL_METRICS.md) and [Gains depth integration](docs/integrations/GAINS_DEPTH.md) extend phases 2, 3 and 5. Local acceptance and remaining release gates are tracked in the [delivery report](docs/reviews/unified-trading/DELIVERY.md); commercial activation and real execution are unchanged.

## Historical snapshot — 2026-11-03 (superseded; current state: [status](docs/status/README.md))

| Capability | Status | Evidence / remaining acceptance |
| --- | --- | --- |
| Website / localization / public service presentation | Completed within candidate scope | Existing React/legacy system; [fresh audit](docs/reviews/website-refresh/AUDIT.md); bilingual and responsive browser acceptance recorded with delivery |
| Wallet sessions, profile editing, catalog, purchases, invoices | Completed within merged implementation scope | PR #41 `561e7f3`; receiver/widget gates retained; included in official v0.2.0; receiver/widget still gated |
| Production DePay / live-chain payment acceptance | Blocked | Approved destination and real-chain/widget acceptance required |
| Withdrawal requests | Completed within merged implementation scope | Requests recorded for later operator review; no review interface or payout execution |
| Challenge evaluation / payout processing | Planned | Operational rules, risk enforcement and settlement acceptance remain |
| Terminal / Vela / Gains / Portfolio / Journal | Completed within implemented scope | Shared workspace, simulation and read-only Gains; external conformance and real wallet/device gates remain |
| Desktop installers / mobile apps | Planned | Five honest Coming Soon cards; no verified installer/store listing |
| Unified GitHub release packaging | Completed within publication scope | v0.2.0 manifest/tag `561e7f3`, run 41705345213 success; current port 8080 startup remains unverified |
| Production deployment | Blocked | No live Render service/configuration verified |

PR #42 is now merged at `d05b4b8`: its website refresh is **Implemented but unreleased**, excluded from official v0.2.0 (`561e7f3`). The historical candidate checks above do not verify the new addendum.

**Completed within local refinement scope; UNRELEASED:** `qwen/community-theme-readme` coordinates Telegram/Discord/Instagram, native white terminal/Vela/account canvases, preserved dark-green identity and service-logo geometry. Persian Home has no footer; English Home and other public footers remain. Fresh full candidate, authenticated contrast/white-canvas checks and 102 genuine bilingual/theme public/profile/inner-route captures are recorded. [Evidence](docs/reviews/community-theme/DELIVERY.md). Community destination acceptance remains **Blocked** until owner-verified URLs exist; provider homepages are not Openfund groups. Community actions stay outside the terminal.

The requested **v0.2.1 is unallocated**. Existing Conventional `feat:` commits produce a minor bump (currently v0.3.0), so the exact target needs maintainer coordination with the [release policy](docs/deployment/RELEASES.md). Review, CI and explicit merge/publication approval remain required; no tag is moved or gate bypassed.

This snapshot supersedes older compound milestone wording where it conflates
implementation with production acceptance. Prior acceptance evidence remains
historical; no previous release is rewritten.
