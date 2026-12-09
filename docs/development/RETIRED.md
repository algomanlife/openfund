# Retired and no longer used

<!-- Generated from docs/development/RETIRED.json by `node scripts/docs/check-retired.mjs --write`; edit the JSON, not this page. -->

Registry updated **2026-12-07**. Status meanings:

- **retired** — Removed. Zero active references allowed; history may still name it.
- **legacy-only pending removal** — Still shipped for compatibility; no new work; replacement named; remaining references are counted, not gated.
- **dormant** — Kept in the tree but not built, shipped or operated. Not retired.

| Item | Kind | Status | Retired since | Replacement | Remaining refs |
| --- | --- | --- | --- | --- | --- |
| Irancell font files (`irancell-*.ttf`) and their byte-identical copies `openfund-1.ttf`–`openfund-5.ttf` | font | retired | 2026-11-21 | Dastkhat v1.210 — [typography policy](../design/DESIGN_SYSTEM.md#typography-and-font-tokens) | 0 |
| Renamed Irancell derivatives "Openfund Persian" (`openfund-persian-*-v4.woff2`), Backstage `/persian.woff2`, certificate face `OpenfundCertificateFa` | font | retired | 2026-11-21 | Dastkhat v1.210 (`/assets/fonts/dastkhat/`); certificate face `Dastkhat Certificate` | 0 |
| Standalone Vazirmatn copies (`Vazirmatn.ttf`, `Vazirmatn-LICENSE.txt`, Google Fonts `family=Vazirmatn`, `typeface="Vazirmatn"`) | font | retired | 2026-11-21 | Dastkhat v1.210, which is based on Vazirmatn (SIL OFL 1.1) and credits it | 0 |
| Superseded platform releases v0.6.5 and v0.7.0 as the README's current release | release | retired | 2026-11-20 | The latest official release recorded in [docs/status/status.json](../status/status.json) | 0 |
| Dated README galleries ("Recent … captures — YYYY-MM-DD", "Full product gallery — recorded v0.6.5", the v0.4.4 capture set in `docs/assets/screenshots/readme/`) | documentation | retired | 2026-11-21 | One curated gallery generated from [docs/assets/gallery/gallery.json](../assets/gallery/gallery.json); the old sets are in [docs/reviews/_archive/readme-galleries/](../reviews/_archive/readme-galleries/README.md) | 0 |
| Superseded release review snapshots (`docs/reviews/v0.4.1`, `v0.6.5`, `release-0.6.5`, `release-0.6.6`) | documentation | retired | 2026-11-21 | Kept as history under [docs/reviews/_archive/](../reviews/_archive/README.md); current state lives in [docs/status](../status/README.md) | 0 |
| Vanilla JS/CSS legacy layer (`apps/web-react/public/legacy/`) | code | legacy-only pending removal | 2026-11-21 | React application (`apps/web-react/src/`) | 29 files |
| Tracked `dist/` classic static snapshot (frozen classic site, asset mirror and script copies) | code | retired | 2026-11-27 | `apps/web-react/public/` (served assets and the legacy runtime), written by `npm run build:charts` | 0 |
| Openfund Protocol (dormant import of mux-protocol, `packages/openfund-protocol/`) | code | dormant | — | None — not retired; not built, shipped or operated ([provenance](../../packages/openfund-protocol/PROVENANCE.md)) | 126 files |
| Automatic free demo account (`demo_accounts.account_type = 'free_demo'`, 100,000 virtual USD created at sign-in) | code | legacy-only pending removal | 2026-11-27 | Request-based 14-day Free Trial on the `free-trial` plan ([ADR 0062](../decisions/0062-request-based-free-trial.md)); existing rows are deleted by `npm --prefix apps/backend run retire-free-demo` | 0 files |
| Two-card product gateway on /:locale/home (Prop and Perpetual product cards with terminal illustrations, the pointer-parallax network background and the perpetual technical-features strip) | code | retired | 2026-11-28 | One-screen Openfund gateway: an animated solar-system scene under the hero line (`apps/web-react/src/features/home/solarScene.ts`); since 2026-12-08 the four Openfund products as app tiles (see `home-gateway-actions`) | 0 |
| The three gateway buttons on /:locale/home: Start trading, Buy a challenge and Trading rules (`solar-trade`, `solar-buy`, `solar-rules`) | code | retired | 2026-12-08 | A row of four product tiles, Openfund Prop, Open Chart, Open Trade and Open Bot, from the same list as the header product switcher (`apps/web-react/src/features/navigation/products.ts`); the black hole sound toggle stays | 0 |
| Second-region (Liara) deployment paths: `deploy-liara-iran*.yml` workflows, `infra/liara-iran*`, `scripts/liara/`, `.liaraignore` and the geographic-redirect readiness script | service | retired | 2026-11-29 | One global region on Render — [ADR 0071](../decisions/0071-single-global-region.md) | 0 |
| Challenges page wallet showcase with illustrative demo wallets (`WalletShowcase.tsx`, `wallet-showcase.css`, its unit and browser tests) | code | retired | 2026-11-30 | None — owner decision: public pages show real data or nothing | 0 |
| Regional synchronization, account handoff and runtime modes in the backend: `regional-sync.js`, `regional-admin.js`, `regional-ownership.js`, `edge-client-ip.js`, the `/sync/v1`, `/admin/regional` and `/accounts/remote` routes and the `sync` role | service | retired | 2026-11-29 | One global region; `region.js` accepts only `GLOBAL` — [ADR 0071](../decisions/0071-single-global-region.md) | 0 |
| Geographic runtime redirect generation and region-choice cookie middleware (ADR 0071) | code | retired | 2026-11-30 | Single canonical Render origin; country selects a language only | 0 |
| Regional application selectors, peer status probes and the Iran-access announcement seed (ADR 0071) | code | retired | 2026-11-30 | Single GLOBAL runtime and published CMS snapshot fallback | 0 |
| TradingView news widget, footer news destination and widget CSP permissions | code | retired | 2026-12-01 | Forex Factory /:locale/news and the existing terminal News tab | 0 |
| Alternate new-sale funded payout schedule | code | retired | 2026-12-01 | Purchased model reward cycles; ADR 0072 | 0 |
| Liara service logo `apps/web-react/public/assets/liara-logo.svg` and its brand-notice entry | asset | retired | 2026-12-02 | None — the hosting credit was removed with the second region (ADR 0071) | 0 |
| IP-database country source: `apps/backend/geo-ipdb.js`, `GEO_COUNTRY_SOURCE=ip-database`, `GEOIP_DB_PATH`, `GEO_CLIENT_HOP`, `GEO_FALLBACK_LOCALE` | code | dormant | 2026-11-29 | Cloudflare `CF-IPCountry` (the default and only deployed source) | 1 files |
| Public operator page `/:locale/operations/payouts` (`PayoutOperations.tsx`) | code | retired | 2026-12-02 | Backstage **Payout requests** — the only operator console | 0 |
| Operator calendar import `POST /admin/calendar/import` and `GET /admin/calendar/status` (`validateCalendarImport`, `calendarAdminRoutes` in `conduct.js`) | code | retired | 2026-12-03 | The automatic Forex Factory retrieval (`news-coverage.js`), the only rule-calendar source (ADR 0079) | 0 |
| The terminal Chart tab (`/:locale/{prop,perpetual}/chart`, the trading workspace in chart layout with Quick Trade) | code | retired | 2026-12-07 | Open Chart in the terminal (`/:locale/{prop,perpetual}/openchart`): symbol tabs and symbol search; old Chart links redirect there | 0 |
| The opt-in `.ds-card` and `.ds-chip` primitives in `apps/web-react/src/styles/design-system.css` | code | retired | 2026-12-08 | UIkit `uk-card` and `uk-label`, themed with the same tokens (ADR 0081, docs/design/UIKIT.md) | 0 |

`Remaining refs` for a `retired` item counts active references and must be 0 (CI fails otherwise);
for other statuses it counts the files still in the tree.

## Notes

- **irancell-fonts** — "All rights reserved" with no recorded license; removed from public assets, `dist/`, `brand/typography/` and the investor pack, which resolved the provenance blocker.
- **openfund-persian** — Same unlicensed glyphs as Irancell under a new family name.
- **vazirmatn-standalone** — Prose attribution "based on Vazirmatn" is required by the OFL and is not a reference to the retired copy.
- **superseded-releases** — Runtime facts (for example a region still running v0.6.5) stay in the generated status block; release notes keep their history.
- **dist-snapshot** — Never served by the backend; most files were byte-identical copies. Removed by owner decision together with its build-charts, upstream-guard and test references.
- **free-demo-account** — Sign-in no longer creates the account outside test mode. The engine keeps the account type as the fixture the backend and browser suites trade on (`SIM_TEST_MODE`); no product surface offers it.
- **home-product-gateway** — Owner decision. The Home content row in Directus keeps only its SEO title and description in use; the product-card fields are no longer rendered.
- **home-gateway-actions** — Owner decision. Checkout, the rulebook and the terminal stay reachable from the header and the Prop product page.
- **second-region-deploy** — Stage A of ADR 0071. The backend sync and ownership code (stage B) and the product and documentation references (stage C) follow in their own pull requests.
- **challenges-wallet-showcase** — Removed with the content finalization; screenshots in docs/assets stay as history.
- **regional-sync-runtime** — Stage B of ADR 0071. The synchronization, ownership and mode tables stay in the schema (additive migrations) and are no longer written.
- **geographic-runtime-selection** — Removal is implemented on the v0.9.4 work branch. Regression fixtures may name old cookies and rules to ensure they cannot affect routing. DNS/TLS changes and other stage C surfaces remain pending.
- **regional-application-selection** — Existing CMS region metadata and known historical seed records remain preserved; clients exclude retired-only content. Database ownership fences remain.
- **tradingview-news** — Historical news decisions remain dated. Third-party chart-library notices retain their legal authority.
- **alternate-funded-payout** — Issued historical snapshots remain readable; no new terms override.
- **liara-logo-asset** — Unreferenced since the credit left the footer; the k6 route recording still requested it on 11 routes (OPS H3/H5).
- **geo-ip-database-mode** — Served the retired Liara region (ADR 0071). Loaded and tested but not configured by any deployment; removing it is an owner decision (OPS H3/H5).
- **public-payout-operations-page** — It asked for the Backstage service token in a browser and could not obtain the per-operator credential FIX8 requires, so it stopped working once operators were enabled (OPS NEW3).
- **operator-calendar-import** — No Backstage UI or script ever called it. The tables stay; earlier operator rows are kept but inert.
- **terminal-chart-tab** — Owner decision 2026-12-07: with Open Chart in the terminal the Chart tab had no use. The Quick Trade code in public/legacy/terminal.js stays dormant.
- **ds-card-ds-chip** — Owner decision 2026-12-08: the website and Backstage move onto UIkit. The other design-system primitives stay.

## Historical paths

Text under these paths may still name retired items:

- `^CHANGELOG\.md$`
- `^docs/reviews/`
- `^docs/releases/`
- `^docs/decisions/`
- `^docs/legal/(LICENSING|LICENSE_DECISION)\.md$`
- `^docs/development/RETIRED\.(json|md)$`
- `^docs/development/README_STRUCTURE\.md$`
- `^scripts/docs/(check-fonts|check-retired|check-readme)\.mjs$`
- `^scripts/docs/test/`
- `^apps/web-react/test/typography\.test\.mjs$`
