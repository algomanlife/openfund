# Openfund status

<!-- Generated from docs/status/status.json by `node scripts/docs/status.mjs`; edit the JSON, not this page. -->

Canonical, per-environment status. Last updated **2026-12-07**. Source states come from Git; every
runtime state names the time it was verified and its evidence. Older snapshots elsewhere in the
documentation are historical unless they match this page.

## Release

- **Latest official release:** [v0.10.1](https://github.com/algomanlife/openfund/releases/tag/v0.10.1) — commit `55a2aa19854faa0bb934e4c2e177af05aa8e3135`, published 2026-12-07.
- **Next release:** v0.10.2 — in development; candidate commit not yet tagged. No work after v0.10.1 is released. v0.10.1 is deployed on GLOBAL: /version on openfi.cloud and openfund.cloud reports 0.10.1 at 55a2aa1, official, matched (read 2026-12-07T16:50Z). v0.10.0 was never deployed (its pending production deployment was rejected in favour of v0.10.1). ([evidence](https://github.com/algomanlife/openfund/compare/v0.10.1...main))

## Services

| Environment | Service | Role | Version | Commit | Official | Verified | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| GLOBAL — Render | `openfund` | Web/API | 0.10.1 | `55a2aa1` | yes | 2026-12-07 18:45 UTC | [evidence](https://openfi.cloud/version) | After the unified release run https://github.com/algomanlife/openfund/actions/runs/47850507554 and the owner's production approval (the first Render deploy failed on a transient migration deadlock and the retried deploy went live), /version on https://openfi.cloud and https://openfund.cloud reports 0.10.1 at 55a2aa1 (status matched, official true). Re-probed read-only 2026-12-07T18:45Z: /version matched, official true, manifestStale false; /ready ok (GLOBAL_CONNECTED, database ok, engine running). |
| GLOBAL — Render | `openfund-backstage` | Backstage | 0.10.1 | `55a2aa1` | yes | 2026-12-07 18:45 UTC | [evidence](https://backstage.openfi.cloud/health) | https://backstage.openfi.cloud/health reports commit 55a2aa1, the v0.10.1 release commit (no skew with the web/API service); read-only probe 2026-12-07T18:45:54Z. |
| GLOBAL — Render | `openfund-cms` | Directus CMS | directus/directus:11.17.4 | — | — | 2026-12-07 18:45 UTC | [evidence](https://cms.openfi.cloud/server/health) | Independent image identity. https://cms.openfi.cloud/server/health reports ok (read-only probe 2026-12-07T18:45:54Z); the image digest was not re-verified on this date. |
| Historical IRAN — retired by ADR 0071 | `openfund-iran` | Web/API | 0.6.5 | `a87804a` | no | 2026-11-20 10:24 UTC | [evidence](https://openfi.live/version) | Built without RELEASE_OFFICIAL (reports official: false). Runs OPENFUND_ROLES=http, so it holds no market data (execution suspended_no_authoritative_marks). On 2026-11-28 the v0.9.2 deploy's two-region identity report got HTTP 502 from IRAN /version (release run 46162134809), so the state above is the last verified one. |
| Historical IRAN — retired by ADR 0071 | `openfund-iran-worker` | Worker | — | — | — | 2026-11-18 07:40 UTC | Liara API GET /v1/projects/openfund-iran-worker | Running (Liara status ACTIVE, defaultSubdomain false). Its commit is not independently attributable: the worker exposes no public route and Liara's release listing was unavailable through the API on this date. |

Local / Test: Disposable PostgreSQL 17 databases and test servers on non-8080 ports; never authoritative for production state.

## Features

The active region only. Retired environments and features are under Historical observations. *Deployed*, *Enabled*, *Verified* and *Accepted* describe the evidence at its recorded time.

| Feature | Source | Release | Region | Deployed | Enabled | Verified | Accepted | Detail | Remaining blocker | Evidence |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Challenge purchases (DePay and manual transfer) | merged | v0.7.0 | GLOBAL | yes | yes | yes | no | v0.9.4 (ADR 0079): /purchases/plans reports paymentsEnabled true, methods wallet and manual (DePay off), and standard, one-phase, instant and free-trial all available with no unavailable reason; the sales gate reads the health of the automatic Forex Factory feed (informational calendar ready, 645 events). History: the two genuine owner purchases of 2026-11-18 did not activate a challenge (docs/payments/INCIDENT_2026-11-18.md). | Real-network acceptance checklist (docs/payments/ACTIVATION.md) and owner acceptance; purchases are available, not accepted. | [evidence](https://openfi.cloud/purchases/plans) (2026-12-03) |
| Openfund Pay (direct wallet payment, partial/excess ledger, treasury watcher, refunds) | merged | v0.8.0 | GLOBAL | yes | yes | yes | no | Released and deployed in v0.9.4: /purchases/plans lists the wallet method on Ethereum, Arbitrum One, Base, Polygon, OP Mainnet and BNB Smart Chain and manual transfer on those chains plus Solana. No real-network payment was made for this check. | Real-network acceptance (docs/payments/ACTIVATION.md) and owner acceptance. | [evidence](https://openfi.cloud/purchases/plans) (2026-12-03) |
| Coupons and zero-payment purchases | merged | v0.6.5 | GLOBAL | yes | yes | no | no | Released and deployed in v0.9.4 (Backstage one-step creation and checkout coupon persistence included). 100% test coupons are excluded from revenue and reported separately. | An owner checkout with a real coupon. | [evidence](https://github.com/algomanlife/openfund/releases/tag/v0.9.4) (2026-12-03) |
| Paper trading engine and market data | merged | v0.6.5 | GLOBAL | yes | yes | yes | no | v0.9.4: engine running; execution available_for_fresh_markets; priceSource open-oracle over 496 markets (456 fresh marks at the read). | — | [evidence](https://openfi.cloud/ready) (2026-12-03) |
| Live order execution on Gains | merged | v0.6.5 | GLOBAL | yes | no | no | no | Control plane only on v0.9.4: executionAdapter none, settlementAdapter none, capacity unknown (capital_not_verified, threshold 500000 USD). | Approved signer/custody design, supported Arbitrum Sepolia contracts, simulation, security review and management activation. | [evidence](https://openfi.cloud/live/status) (2026-12-03) |
| Backstage operations console | merged | v0.6.5 | GLOBAL | yes | yes | yes | no | Serves the v0.9.4 release commit 4c54371. | — | [evidence](https://backstage.openfi.cloud/health) (2026-12-03) |
| Open Trade desktop installers | merged | — | GLOBAL | yes | yes | yes | no | Open Trade 0.0.4 published as the GitHub pre-release open-trade-v0.0.4 (unsigned experimental beta): macOS arm64 and x64 .dmg, Windows x64 .exe, Linux x64 AppImage and .deb from Open Trade desktop run 44895436607 on main 935d06f. All five files downloaded on 2026-11-21; each SHA-256 recomputed and matched GitHub's asset digest, sizes match. The attached SHA256SUMS.txt lists only the Windows installer. Not signed or notarized; not executed on a clean machine in this verification. | Signing and notarization; complete SHA256SUMS; real-wallet and clean-machine acceptance; owner acceptance. | [evidence](https://github.com/algomanlife/openfund/releases/tag/open-trade-v0.0.4) (2026-11-21) |
| Canonical domains and IRAN geographic redirect (ADR 0043) | merged | v0.7.0 | GLOBAL | yes | yes | yes | no | Canonical https://openfi.cloud; openfund.cloud, www.openfund.cloud and www.openfi.cloud answer 301 with path and query (verify-public.mjs). /runtime/ingress served, last hop Cloudflare, geoLocale in runtime-config. The geographic rule openfund_geo_iran exists disabled; geo-redirect-readiness.mjs reports not ready (gates 1, 2, 4 fail; gate 3 passes; gate 5 owner). | Geographic redirect: ADR 0043 §Gates and explicit owner approval. | [evidence](https://openfi.cloud/runtime/ingress) (2026-11-20) |
| On-chain records (ADR 0063, ADR 0073) | merged | v0.9.4 | GLOBAL | yes | yes | yes | no | Testnet only: /chain/status reports enabled on Arbitrum Sepolia (421614) with the certificate contract 0x848C753BBD91ef8c0Bdd298960549d92A90dED8C and the ledger 0x9A4f66465e7f598b9280fDE68897cF5034f7B227 deployed; the image and account contracts are prepared, not deployed. Queue at the read (2026-12-07T18:45:54Z): 72 confirmed, 45 pending, 0 failed; operator balance 2.40 ETH, not low. No mainnet deployment and no audit. | Image and account contracts deployment, an audit, and a mainnet decision by the owner. | [evidence](https://openfi.cloud/chain/status) (2026-12-07) |

## Historical observations

Retired environments (IRAN, ADR 0071) and retired features. Each row is the last observation with its original time and evidence; none is a current runtime claim, and none was re-verified.

| Feature | Region | Deployed | Enabled | Verified | Accepted | Detail | Evidence |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Challenge purchases (DePay and manual transfer) | IRAN (historical) | yes | no | no | no | Purchases are refused in IRAN by policy (paymentsEnabled false, no plans offered). | [evidence](https://openfi.live/purchases/plans) (2026-11-18) |
| Openfund Pay (direct wallet payment, partial/excess ledger, treasury watcher, refunds) | IRAN (historical) | no | no | no | no | Purchases stay refused in IRAN by policy; the watcher runs only with the GLOBAL payment-recovery role. | [evidence](https://openfi.live/purchases/plans) (2026-11-18) |
| Coupons and zero-payment purchases | IRAN (historical) | yes | no | no | no | No purchases in IRAN. | [evidence](https://openfi.live/purchases/plans) (2026-11-18) |
| Paper trading engine and market data | IRAN (historical) | yes | no | no | no | Web has no market-data role, so execution is suspended_no_authoritative_marks. Fixed on main (#135), not released. | [evidence](https://openfi.live/ready) (2026-11-18) |
| Live order execution on Gains | IRAN (historical) | yes | no | no | no | Not enabled. | [evidence](https://openfi.live/ready) (2026-11-18) |
| Backstage operations console | IRAN (historical) | no | no | no | no | Backstage runs only in GLOBAL; it shows IRAN status read-only. | [evidence](../../docs/backstage/README.md) (2026-11-18) |
| Regional synchronization (ADR 0033) and cross-region forwarding (ADR 0044) (retired: ADR 0071) | GLOBAL | yes | no | no | no | Sync not enabled; ADR 0044 is proposed, not implemented. | [evidence](../../docs/deployment/LIARA_IRAN_RUNTIME.md) (2026-11-18) |
| Regional synchronization (ADR 0033) and cross-region forwarding (ADR 0044) (retired: ADR 0071) | IRAN (historical) | yes | no | no | no | Sync not enabled. | [evidence](../../docs/deployment/LIARA_IRAN_RUNTIME.md) (2026-11-18) |
| Open Trade desktop installers | IRAN (historical) | no | no | no | no | Not applicable (desktop distribution is not regional). | [evidence](../../docs/product/FEATURE_STATUS.md) (2026-11-15) |
| Canonical domains and IRAN geographic redirect (ADR 0043) | IRAN (historical) | no | no | no | no | openfi.live runs 0.6.5 a87804a (unofficial), without the ADR 0043 application part: no geoLocale in runtime-config, /runtime/ingress 404, iran.openfi.cloud and iran.openfund.cloud answer 200 instead of 301. www.openfi.live answers 301 (Liara domain redirect). The worker's default subdomain answers Liara's 404. Direct visitors get Persian until the Geo-IP database is licensed and configured. | [evidence](https://openfi.live/version) (2026-11-20) |
| On-chain records (ADR 0063, ADR 0073) | IRAN (historical) | no | no | no | no | Not applicable: one GLOBAL region (ADR 0071). | [evidence](../../docs/product/FEATURE_STATUS.md) (2026-12-03) |

## Awaiting owner acceptance

- Challenge purchases (DePay and manual transfer) (GLOBAL)
- Openfund Pay (direct wallet payment, partial/excess ledger, treasury watcher, refunds) (GLOBAL)
- Coupons and zero-payment purchases (GLOBAL)
- Paper trading engine and market data (GLOBAL)
- Backstage operations console (GLOBAL)
- Open Trade desktop installers (GLOBAL)
- Canonical domains and IRAN geographic redirect (ADR 0043) (GLOBAL)
- On-chain records (ADR 0063, ADR 0073) (GLOBAL)

## Updating this page

1. Re-verify the runtime fact (for example `node scripts/release/regions-status.mjs`, `GET /version`, `/ready`, `/purchases/plans`).
2. Edit `docs/status/status.json`, including `verifiedAt` and `evidence`.
3. Run `node scripts/docs/status.mjs`, then `npm run docs:check`.
