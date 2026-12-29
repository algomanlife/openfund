# Upstream dependency registry

<!-- Generated from upstream-registry.json by scripts/deps/check-registry.mjs --write. Edit the JSON, not this file. -->

Verified against `main a8a4386` on 2026-11-12. Facts here are read from the repository (package manifests, lockfiles, render.yaml, source imports and PROVENANCE files). Anything not verified from the repository is stated as such. License summaries are an engineering inventory, not legal advice. Isolation layers, the patch registry, customisation guards and the controlled update tool are in [Upstream isolation and patch registry](UPSTREAM_DEPENDENCIES.md) (enforcement data in infra/upstream/). The Directus upgrade is tracked separately; this file records the state, it does not decide that upgrade.

The process for changing any of these is in [Dependency governance](../development/DEPENDENCY_GOVERNANCE.md). Source-management rules for vendored code are in [Upstream source management](UPSTREAM.md).

## Summary

| Dependency | Version | License | Runtime | Primary location |
| --- | --- | --- | --- | --- |
| LuxAlgo Vela (charting core) | 0.11.5 | Apache-2.0 plus a NOTICE attribution requirement | yes | vendor/vela |
| Vela Pine addon (@luxalgo/vela-pinets) | 0.3.7 | AGPL-3.0-only | yes | apps/web-react node_modules/@luxalgo/vela-pinets |
| PineTS (Pine Script runtime) | 0.13.2 | AGPL-3.0-only | yes | apps/web-react node_modules/pinets |
| Gains Network SDK (@gainsnetwork/sdk) | 1.8.10 | MIT | no | vendor/gains-sdk |
| Gains Network public APIs (market data) | unversioned external service (path /v1) | Service terms of the provider | yes | apps/backend/market-data.js |
| X API v2 recent search (community news) | unversioned external service (path /2) | X Developer Agreement and Policy | yes | apps/backend/community-news.js |
| LuxAlgo Trade Journal — journal-core only | @luxalgo/journal-core (see packages-core/package.json) | MIT | yes | third_party/luxalgo-trade-journal/packages-core |
| Directus (CMS) | 12.7.0 | BSL 1.1 for the Directus core | yes | render.yaml |
| Wallet libraries (wagmi, viem, RainbowKit) | wagmi 2.19.5, viem 2.58.15, RainbowKit 2.2.11 (lockfile versions; manifests use caret ranges) | MIT | yes | apps/web-react/package.json |
| Openfund Protocol (MUX protocol source, dormant) | revision 0f70a70b9b3410c2ae7209900e5d2521635249d1 (2025-07-14) | GPL-2.0 | no | packages/openfund-protocol |
| Frontend runtime and build toolchain | React 19.3.1, Vite 8.4.6, TanStack Query 5.108.10, React Router 7.18.7 (lockfile versions) | MIT | yes | apps/web-react |
| UIkit (website and Backstage component framework) | 3.25.34 | MIT | yes | apps/web-react/src/styles/uikit/ |
| Backend runtime dependencies (express, pg, ws, decimal.js) | see apps/backend/package.json and package-lock.json | MIT/ISC family | yes | apps/backend |
| Repository tooling (Playwright, markdownlint, mermaid, jsdom, js-yaml) | see package.json (playwright is range-pinned; CI caches browsers per lockfile) | MIT/Apache-2.0 family | no | package.json |
| Open Trade desktop runtime and packager | Electron 45.8.2; electron-builder 26.18.0; WalletConnect ethereum-provider 2.26.2 | Electron MIT | yes | apps/open-trade/ |
| Dastkhat font (Persian UI face) and Dastkhat Arabic | 1.210 | SIL OFL 1.1, no Reserved Font Name | yes | apps/web-react/public/assets/fonts/dastkhat |
| Open Oracle research data providers and compiler | GAACP v1; TypeScript 7.1.2 | Provider data and redistribution rights unverified | no | packages/open-oracle/ |
| Forex Factory calendar scraper | 3fefefd14307df704629b4db85e23275c36c97e3 | GPL-3.0 | yes | third_party/forexfactory-scraper/ |

## Details

### LuxAlgo Vela (charting core)

- **Upstream:** https://github.com/LuxAlgo/Vela
- **License:** Apache-2.0 plus a NOTICE attribution requirement (vendor/vela/NOTICE: visible Vela attribution wherever a Vela chart is displayed)
- **Pinned version:** 0.11.5
- **Source commit:** bd61707fcd94fe6c8b3b1b71a7eb39e3f9526ec7 (upstream tag v0.11.5). Written by the controlled update tool; byte-identical to the tag except the two registered patches
- **Where:** vendor/vela (source, Apache-2.0); apps/web-react node_modules/@luxalgo/vela (npm 0.11.2, with @luxalgo/vela-ui 0.4.7); packages/openfund-charts (Openfund bridge); apps/web-react/public/assets/vela-workspace.global.min.js (built bundle, mirrored to dist/ and react/)
- **Vendoring method:** Two sources: the npm package is the runtime dependency; vendor/vela is a source copy used by scripts/build-charts.mjs through an esbuild alias for `@luxalgo/vela/plugin` only. Output is bundled by `npm run build:charts`.
- **Local Openfund modifications:** Yes, exactly two files, registered as reversible patches OF-VELA-002 (no picker badge) and OF-VELA-003 (proprietary studies first) in infra/upstream/patches.json. OF-VELA-001 (menu z-index) was retired with 0.10.6, which keeps menus above the chart upstream. Every vendored file is checksummed in infra/upstream/vendor-manifest.json.
- **Used by the running application:** yes
- **Tests:** npm run check:upstream; npm run test:browser:charts; npm run test:charts; npm run test:upstream; npm run typecheck
- **Update procedure:** Controlled tool, never by hand: `npm run update:vendor -- --provider vela --to <tag>` (read-only report; --apply only after review), then rebuild and run the tests. See docs/integrations/VELA_UPGRADE.md. 0.10.6 adopted on 2026-11-12 after retiring OF-VELA-001.
- **Risks:** Attribution obligation in NOTICE must stay satisfied on every chart screen. Local patches can be lost on update. Vendored tree and npm package could drift apart.

### Vela Pine addon (@luxalgo/vela-pinets)

- **Upstream:** https://github.com/LuxAlgo/Vela-pinets
- **License:** AGPL-3.0-only (npm metadata)
- **Pinned version:** 0.3.7
- **Where:** apps/web-react node_modules/@luxalgo/vela-pinets (npm); apps/web-react/public/assets/openfund-pine-worker.min.js (worker extracted and patched by scripts/build-charts.mjs)
- **Vendoring method:** npm dependency. scripts/build-charts.mjs extracts the embedded worker from dist/index.js and inserts packages/openfund-charts/src/pine-compatibility.mjs; it locates the worker entry and the indicator class structurally (minified names change between releases) and throws unless each matches exactly once.
- **Local Openfund modifications:** Build-time wrapper OF-BUILD-001 (Pine worker compatibility), registered in infra/upstream/patches.json. No forked source.
- **Used by the running application:** yes
- **Tests:** npm run test:charts; npm run test:browser:charts
- **Update procedure:** Update only with PineTS (same family). The build script's marker checks fail loudly if the worker changes; review the compatibility insertion before adjusting the markers.
- **Risks:** AGPL-3.0 network-use obligations apply to the served bundle; notices are shipped in dist/assets/notices. Confirm obligations with counsel before changing distribution. Build-time string patching is brittle across upstream releases.

### PineTS (Pine Script runtime)

- **Upstream:** https://github.com/LuxAlgo/PineTS
- **License:** AGPL-3.0-only (npm metadata; notices in dist/assets/notices/PineTS-AGPL-3.0.txt)
- **Pinned version:** 0.13.2
- **Where:** apps/web-react node_modules/pinets (npm); bundled into the Vela workspace and Pine worker assets
- **Vendoring method:** npm dependency, exact pin.
- **Local Openfund modifications:** None to the package. Openfund-original Pine sources live in indicators/ and packages/openfund-charts.
- **Used by the running application:** yes
- **Tests:** npm run test:charts
- **Update procedure:** Exact-pin bump in a dedicated PR together with @luxalgo/vela-pinets; run the chart tests and the browser chart regression.
- **Risks:** AGPL-3.0 obligations (see vela-pinets). Exact pin: security fixes are not picked up automatically.

### Gains Network SDK (@gainsnetwork/sdk)

- **Upstream:** https://github.com/GainsNetwork-org/sdk
- **License:** MIT (vendor/gains-sdk/LICENSE)
- **Pinned version:** 1.8.10
- **Source commit:** aa7a05a4919ba6667513c128e6bf5806af0be181 (upstream HEAD observed when vendored)
- **Where:** vendor/gains-sdk
- **Vendoring method:** Source copy only. It is NOT imported by any application, package or script (verified by searching the repository); the build neither compiles nor ships it.
- **Local Openfund modifications:** None. Byte-identical to upstream commit aa7a05a, enforced by the vendor manifest.
- **Used by the running application:** no
- **Tests:** none (not exercised by any build or test)
- **Update procedure:** Do not update until transaction execution is a planned, funded milestone; AGENTS.md keeps Gains execution disabled. When it becomes active: new dependency-governance review, testnet contracts, simulation.
- **Risks:** 6 MB of tracked source that nothing consumes. Stale ABIs could be mistaken for supported integration.

### Gains Network public APIs (market data)

- **Upstream:** https://api.gains.trade/v1/arbitrum (REST + WebSocket)
- **License:** Service terms of the provider (not verified from the repository)
- **Pinned version:** unversioned external service (path /v1)
- **Where:** apps/backend/market-data.js; packages/openfund-gains-adapter; dist/gains-adapter.js (generated mirror)
- **Vendoring method:** None — runtime HTTP/WebSocket calls. Chart acceptance tests use the recorded fixture packages/openfund-charts/test/fixtures/gains-btc-usd.json.
- **Local Openfund modifications:** n/a
- **Used by the running application:** yes
- **Tests:** apps/backend test:gains; node --test apps/backend/test/market-data-contract.test.mjs; npm run check:gains-live (optional, live); npm run test:charts
- **Update procedure:** Contract tests on recorded fixtures (apps/backend/test/fixtures/gains) plus the optional live check; see docs/integrations/GAINS_UPGRADE.md.
- **Risks:** Third-party availability and rate limits. Provider can change payloads without notice.

### X API v2 recent search (community news)

- **Upstream:** https://api.x.com/2/tweets/search/recent
- **License:** X Developer Agreement and Policy (accepted by the account owner)
- **Pinned version:** unversioned external service (path /2)
- **Where:** apps/backend/community-news.js
- **Vendoring method:** None: runtime HTTPS calls with the owner's bearer token.
- **Local Openfund modifications:** n/a
- **Used by the running application:** yes
- **Tests:** npm --prefix apps/backend run test:community-news; npm run test:browser:community-news
- **Update procedure:** Read the X API changelog, adjust the query or the normalizer, extend the synthetic fixtures, then compare one real post with the original.
- **Risks:** Billed per post: the daily limit and the X console limit must both stay set. Terms and fields can change; the first real request is still to be verified by the owner. No X content inside an iframe, and no copy older than 24 hours.

### LuxAlgo Trade Journal — journal-core only

- **Upstream:** https://github.com/LuxAlgo/trade-journal
- **License:** MIT (third_party/luxalgo-trade-journal/LICENSE)
- **Pinned version:** @luxalgo/journal-core (see packages-core/package.json)
- **Source commit:** 834e7b68f553d1aba0d7777875cdc4622f5a7eb5
- **Where:** third_party/luxalgo-trade-journal/packages-core (TypeScript sources); third_party/luxalgo-trade-journal/dist/index.js (compiled ESM bundle, imported by apps/backend/portfolio.js)
- **Vendoring method:** Source copy of packages/core plus a committed esbuild bundle (`node third_party/luxalgo-trade-journal/build.mjs`). Included in the release payload (scripts/release/build.mjs).
- **Local Openfund modifications:** None to the sources (byte-identical, vendor manifest enforced); the compiled dist/index.js is rebuilt by build.mjs.
- **Used by the running application:** yes
- **Integration status (verified from code):** INTEGRATED, narrowly: only the dependency-free analytics library `journal-core` is used, by the backend Portfolio module, to compute round-trips and metrics from Openfund's own trade rows. The upstream Trade Journal application (apps/web), its importers and any broker/CSV import are NOT vendored and NOT integrated.
- **Tests:** npm --prefix apps/backend run test:all (portfolio.test.mjs)
- **Update procedure:** Re-vendor packages/core from a reviewed upstream commit, rebuild dist/index.js, run backend portfolio tests, update PROVENANCE.md.
- **Risks:** The compiled bundle is committed; ensure it is rebuilt from the recorded commit.

### Directus (CMS)

- **Upstream:** https://github.com/directus/directus
- **License:** BSL 1.1 for the Directus core (inventory note, not legal advice; confirm the licence terms of the pinned image; 12.x runs with the Open Innovation Grant licence key, docs/backstage/DIRECTUS_12_UPGRADE.md)
- **Pinned version:** 12.7.0
- **Where:** render.yaml (openfund-cms, official Docker image); .github/workflows/release.yml (package and cms jobs); infrastructure/directus/compose.yaml (local); apps/backstage/scripts (schema + seed)
- **Vendoring method:** Official container image pinned by tag; no source in the repository.
- **Local Openfund modifications:** None to Directus. Openfund schema is applied by apps/backstage/scripts/apply_schema.py.
- **Used by the running application:** yes
- **Tests:** Release workflow job 'Directus bootstrap and public permissions'; scripts/release/test-cms-bootstrap.mjs
- **Update procedure:** Handled by the dedicated Directus-upgrade assignment: change every location above in one PR, run the bootstrap job twice (idempotency), back up the CMS database first.
- **Risks:** The version appears in five places; they must change together (check-registry verifies the three pins above). Major upgrades can change the schema API.

### Wallet libraries (wagmi, viem, RainbowKit)

- **Upstream:** https://github.com/wevm/wagmi, https://github.com/wevm/viem, https://github.com/rainbow-me/rainbowkit
- **License:** MIT (npm metadata)
- **Pinned version:** wagmi 2.19.5, viem 2.58.15, RainbowKit 2.2.11 (lockfile versions; manifests use caret ranges)
- **Where:** apps/web-react/package.json; apps/backend/package.json (viem for SIWE verification)
- **Vendoring method:** npm dependencies with caret ranges; lockfiles pin the resolved versions.
- **Local Openfund modifications:** None.
- **Used by the running application:** yes
- **Tests:** npm run test:browser:wallet; apps/backend test (siwe.test.mjs)
- **Update procedure:** Grouped minor/patch updates via the scheduled review; major versions (wagmi/RainbowKit/viem move together) in a dedicated PR with the wallet browser tests.
- **Risks:** Wallet SDKs are fast-moving and security-sensitive; some transitive packages are deprecated (for example @metamask/sdk-communication-layer).

### Openfund Protocol (MUX protocol source, dormant)

- **Upstream:** https://github.com/mux-world/mux-protocol
- **License:** GPL-2.0 (packages/openfund-protocol/LICENSE)
- **Pinned version:** revision 0f70a70b9b3410c2ae7209900e5d2521635249d1 (2025-07-14)
- **Source commit:** 0f70a70b9b3410c2ae7209900e5d2521635249d1
- **Where:** packages/openfund-protocol
- **Vendoring method:** Source import. Not part of the application build, deploy or runtime (PROVENANCE.md).
- **Local Openfund modifications:** Documentation and package metadata renamed only; known upstream compile defect documented in PROVENANCE.md.
- **Used by the running application:** no
- **Tests:** none (not exercised by any build or test)
- **Update procedure:** Do not enable or update without the separate protocol roadmap decision.
- **Risks:** GPL-2.0 obligations if ever distributed with the application. Upstream revision does not compile (documented).

### Frontend runtime and build toolchain

- **Upstream:** https://github.com/facebook/react, https://github.com/vitejs/vite, https://github.com/TanStack/query, https://github.com/remix-run/react-router
- **License:** MIT (npm metadata)
- **Pinned version:** React 19.3.1, Vite 8.4.6, TanStack Query 5.108.10, React Router 7.18.7 (lockfile versions)
- **Where:** apps/web-react
- **Vendoring method:** npm dependencies, lockfile-pinned (`npm ci`).
- **Local Openfund modifications:** None.
- **Used by the running application:** yes
- **Tests:** npm run typecheck; npm run test:web; npm run build:web
- **Update procedure:** Scheduled grouped minor/patch review; majors one at a time.
- **Risks:** Major jumps (React, Vite) affect the whole frontend.

### UIkit (website and Backstage component framework)

- **Upstream:** https://github.com/uikit/uikit
- **License:** MIT (YOOtheme GmbH)
- **Pinned version:** 3.25.34
- **Where:** apps/web-react/src/styles/uikit/ (openfund.scss theme; uikit.css generated); apps/web-react/scripts/build-uikit.mjs; apps/web-react/src/ui/uikit.ts; apps/backstage/operations/public/vendor/uikit.css (generated, CSS only)
- **Vendoring method:** npm dependency pinned to an exact version. Its Sass source is compiled with the Openfund theme by apps/web-react/scripts/build-uikit.mjs into one `@layer uikit` stylesheet (committed, checked by `npm run generate -- --check`); the website lazy-loads the core JavaScript build, Backstage loads the CSS only.
- **Local Openfund modifications:** None to UIkit files. The build rewrites colour functions in UIkit's two variable files to CSS color-mix() at compile time so tokens can be CSS variables, and drops UIkit's bare-element base rules (the Openfund base owns plain elements). ADR 0081.
- **Used by the running application:** yes
- **Tests:** npm --prefix apps/web-react run test:uikit; npm --prefix apps/web-react run check:uikit; npm --prefix apps/backstage test
- **Update procedure:** Bump the exact version, run `npm --prefix apps/web-react run build:uikit`, review the generated diff of src/styles/uikit/uikit.css, run the web e2e responsive and theme suites, and record the version here and in THIRD_PARTY_NOTICES.md.
- **Risks:** A UIkit minor can rename a Sass variable or hook: the theme then silently falls back to UIkit's default for it, so review the generated CSS diff on every bump. UIkit's JavaScript toggles classes on elements React also renders; components use uk-* attributes on elements whose class list React does not re-render (src/ui/uikit.ts).

### Backend runtime dependencies (express, pg, ws, decimal.js)

- **Upstream:** npm registry
- **License:** MIT/ISC family (npm metadata)
- **Pinned version:** see apps/backend/package.json and package-lock.json
- **Where:** apps/backend
- **Vendoring method:** npm dependencies, lockfile-pinned. Money math uses decimal.js.
- **Local Openfund modifications:** None.
- **Used by the running application:** yes
- **Tests:** npm run test:backend
- **Update procedure:** Security patches promptly; everything else in the scheduled grouped review. Never change decimal.js or pg majors without the full engine and economy suites.
- **Risks:** Trading engine, payments and Economy depend on these; keep updates small and fully tested.

### Repository tooling (Playwright, markdownlint, mermaid, jsdom, js-yaml)

- **Upstream:** npm registry
- **License:** MIT/Apache-2.0 family (npm metadata)
- **Pinned version:** see package.json (playwright is range-pinned; CI caches browsers per lockfile)
- **Where:** package.json (root)
- **Vendoring method:** npm devDependencies.
- **Local Openfund modifications:** overrides in package.json for markdownlint (re2js) and micromark-extension-math (katex).
- **Used by the running application:** no
- **Tests:** npm run docs:check; npm run test:release
- **Update procedure:** Scheduled grouped review; a Playwright bump also changes the browser cache key.
- **Risks:** Tooling only; never shipped.

### Open Trade desktop runtime and packager

- **Upstream:** https://github.com/electron/electron; https://github.com/electron-userland/electron-builder; https://github.com/WalletConnect/walletconnect-monorepo
- **License:** Electron MIT; electron-builder MIT; WalletConnect Community License (review required for public distribution)
- **Pinned version:** Electron 45.8.2; electron-builder 26.18.0; WalletConnect ethereum-provider 2.26.2
- **Where:** apps/open-trade/
- **Vendoring method:** Per-application npm package-lock.json; existing Vela bundle copied at build time
- **Local Openfund modifications:** Desktop shell, sandboxed preload and allowlisted backend adapter; no vendored Electron changes
- **Used by the running application:** yes
- **Tests:** npm test --prefix apps/open-trade; npm run test:desktop --prefix apps/open-trade
- **Update procedure:** Review upstream release/security notes, update exact pins and lockfile, rerun Electron acceptance and three-platform package workflow.
- **Risks:** Real WalletConnect device sign-in remains pending project configuration. Unsigned internal beta only; existing indicator provenance and AGPL combined-work questions remain public-distribution blockers.

### Dastkhat font (Persian UI face) and Dastkhat Arabic

- **Upstream:** https://github.com/dastyar-io/dastkhat-font
- **License:** SIL OFL 1.1, no Reserved Font Name (derived from Vazirmatn, OFL 1.1; Latin glyphs from Roboto, Apache-2.0, per the upstream notice)
- **Pinned version:** 1.210
- **Source commit:** ac5b01542f36a57cd870a9d32a9b84357263fecb (main, 2026-11-18). Dastkhat-Variable.woff2 is byte-identical to tag v1.210; Dastkhat Arabic first appears after the tag
- **Where:** apps/web-react/public/assets/fonts/dastkhat (WOFF2, OFL.txt, THIRD-PARTY-NOTICES.txt, SOURCE.json); apps/open-trade/scripts/prepare.mjs (copied into the desktop package); apps/backstage/operations/server.js (served same-origin)
- **Vendoring method:** Unmodified copies of Webfonts/fonts/Dastkhat-Variable.woff2 and DastkhatArabic-Variable.woff2 plus the licence files, with SHA-256 hashes in SOURCE.json.
- **Local Openfund modifications:** None. The files are not subset, renamed or rebuilt.
- **Used by the running application:** yes
- **Tests:** npm run test:web (apps/web-react/test/typography.test.mjs); npm run test:browser:typography
- **Update procedure:** Pick a reviewed upstream tag or commit, copy the WOFF2 and licence files unmodified, update SOURCE.json (commit, hashes), THIRD_PARTY_NOTICES.md and docs/legal/LICENSING.md, then run the typography unit and browser tests and refresh the typography screenshots.
- **Risks:** Glyph metrics may change between versions and shift RTL layouts. The OFL forbids selling the fonts on their own and requires the licence text to ship with them.

### Open Oracle research data providers and compiler

- **Upstream:** https://docs.gains.trade/ ; https://hyperliquid.gitbook.io/hyperliquid-docs/ ; https://docs.gmx.io/ ; https://github.com/microsoft/TypeScript
- **License:** Provider data and redistribution rights unverified; TypeScript Apache-2.0 (development only)
- **Pinned version:** GAACP v1; TypeScript 7.1.2
- **Where:** packages/open-oracle/
- **Vendoring method:** No SDK or provider source vendored; public HTTP reads only. Package-local compiler development dependency.
- **Local Openfund modifications:** Original isolated protocol implementation; no modifications to provider services or production integrations.
- **Used by the running application:** no
- **Tests:** npm --prefix packages/open-oracle test; npm --prefix packages/open-oracle run typecheck; npm --prefix packages/open-oracle run validate:live
- **Update procedure:** Review official price semantics, timestamps, schemas and terms; rerun deterministic tests and public-data conformance before changing configuration versions.
- **Risks:** Live provider access was unavailable during implementation. Unverified economic equivalences remain source-scoped. External redistribution is disabled until usage rights are verified.

### Forex Factory calendar scraper

- **Upstream:** https://github.com/ehsanrs2/forexfactory-scraper
- **License:** GPL-3.0; separate interpreter process; integration runner GPL-3.0-only
- **Pinned version:** 3fefefd14307df704629b4db85e23275c36c97e3
- **Source commit:** 3fefefd14307df704629b4db85e23275c36c97e3
- **Where:** third_party/forexfactory-scraper/; scripts/calendar/; apps/backend/forexfactory.js
- **Vendoring method:** Unmodified Python source subset with upstream license, README and SHA-256 provenance manifest.
- **Local Openfund modifications:** None in upstream files. GPL integration runner supplies bounded ordinary HTTP transport, JSON export parsing and guarded HTML retrieval.
- **Used by the running application:** yes
- **Integration status (verified from code):** Real source wired and scheduled. Runtime retrieval and historical/Actual completeness require recorded live Actions evidence; no completion claimed.
- **Tests:** node --test apps/backend/test/forexfactory.test.mjs; python3 -m unittest discover -s scripts/calendar; Forex Factory real calendar retrieval workflow
- **Update procedure:** Review a pinned upstream commit, regenerate provenance hashes, run interpreter, cache and real-data tests.
- **Risks:** Forex Factory HTML can return 403; no verification bypass is provided. The weekly export may omit Actual and historical windows. Never invent missing observations. HTML timezone must be explicitly established before ingesting wall-clock timestamps. Software license does not grant data redistribution rights.
