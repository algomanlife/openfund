# OPS H3/H5 — regional residue audit

Main inspected: `1baefe20b284d4a10ce19c9cae7c670d2a7d018f`. H1 (#293) and FIX6 (#300)
are merged. This audit greps every active (non-historical) path for the retired
second region (Liara / IRAN runtime, `iran.*` hosts, `openfi.live`) and classifies
each hit. Historical records (`docs/reviews/`, `docs/releases/`, `docs/decisions/`,
`CHANGELOG.md`, retired-labelled runbooks, `status.json` historical section) keep
their evidence and are not edited. No production data or resource is touched.

## Commands

```bash
git grep -n -i "liara\|iran\.\|openfi\.live" origin/main -- 'apps/**' 'scripts/**' 'infra/**' '.github/**' render.yaml package.json ':!**/test/**' ':!**/*.test.*'
git grep -n -i "liara" origin/main -- docs ':!docs/reviews' ':!docs/releases' ':!docs/decisions'
git grep -n "liara-logo" origin/main -- apps scripts
git grep -n "GEO_COUNTRY_SOURCE\|GEOIP_DB_PATH\|GEO_FALLBACK_LOCALE\|GEO_CLIENT_HOP" origin/main -- render.yaml
```

## Findings

| # | Hit | Classification | Action |
| --- | --- | --- | --- |
| 1 | `apps/backend/geo-ipdb.js`, the `ip-database` branch of `countryResolver` (`geo-trust.js`), `GEO_FALLBACK_LOCALE` (`geo-locale.js`) | **Dormant.** Imported (`server.js`) and tested, but reachable only with `GEO_COUNTRY_SOURCE=ip-database`; `render.yaml` sets none of `GEO_COUNTRY_SOURCE`, `GEOIP_DB_PATH`, `GEO_CLIENT_HOP`, `GEO_FALLBACK_LOCALE`, so the only deployment uses the Cloudflare default. | Recorded as `dormant` in RETIRED.json; comments and ENVIRONMENT.md say so. Not deleted: removing a working, tested country source is an owner decision. |
| 2 | `apps/web-react/public/assets/liara-logo.svg`, its lines in `public/assets/notices/Public-brand-assets.txt` and its name in the service-logo row of `docs/legal/LICENSING.md` | **Dead.** No page references it (`community.test.mjs` asserts the credit is absent), yet it shipped in every build. | Removed; recorded as retired. |
| 3 | `scripts/capacity/k6/route-assets.json` — 11 entries for `/assets/liara-logo.svg` | **Stale recording.** The k6 visitor replay requested an asset no route loads. | The 11 entries removed, nothing else changed; the archived results under `docs/reviews/capacity-2026-11/` keep theirs. |
| 4 | `docs/product/FEATURE_STATUS.md` rows "Iran regional runtime" (In Progress) and "Iran edge" (Blocked) | **Stale status.** | Status set to Retired 2026-11-29 (ADR 0071) with the deployment facts kept as Historical. |
| 5 | `docs/architecture/PLATFORM_REFERENCE.md` ("The Liara runtime is deployed"), `docs/product/PLATFORM_TOUR.md` (`openfi.live` "is the Iran site") | **Stale current docs.** | Rewritten to one global region with a Historical sentence. |
| 6 | `docs/deployment/INFRASTRUCTURE_DECISIONS.md`, `ROLLBACK.md` (Iran edge), `docs/operations/CHAIN_RECORDS.md` (IRAN recorder key), `docs/operations/IRAN_RUNTIME_MODES.fa.md`, `docs/payments/DOMAIN_READINESS.md`, `docs/roadmap/MILESTONES.md` | **Current docs describing the retired region.** | Historical banner or sentence added; content kept. |
| 7 | `apps/open-trade/README.md` "Packaged builds accept only `https://openfi.cloud` / `https://openfi.live`" | **Stale.** `tests/security.test.mjs` asserts packaged builds refuse `openfi.live`. | README corrected. |
| 8 | `apps/backend/test/split-process-engine.test.mjs` header "on Liara the web app…" | Test comment; the split web/worker engine is a general capability. | Reworded. |
| 9 | `infra/cloudflare/policy.mjs`, `scripts/cloudflare/verify-public.mjs`, the backend canonical redirect and its tests: `iran.openfi.cloud`, `iran.openfund.cloud`, `openfi.live` | **Live and intended.** Retired aliases redirect permanently to `openfi.cloud` (FIX6). | None. |
| 10 | `render.yaml` `ALLOWED_DOMAINS` includes `iran.openfund.cloud`; `infra/render/validate-blueprint.mjs` requires it | **Live and intended.** Sign-in compatibility host, as the `render.yaml` comment states. | None. |
| 11 | `scripts/docs/status.mjs` IRAN rules; `scripts/docs/check-language.mjs` Liara doc pair | **Live and intended.** They validate the historical IRAN section and the retired runbooks. | None. |
| 12 | Regional deploy scripts and workflows | None remain: `deploy-liara-iran*.yml`, `infra/liara-iran*`, `scripts/liara/`, `.liaraignore`, `geo-redirect-readiness` and the `infra:check` script are gone on main (RETIRED `second-region-deploy`). | None. |
| 13 | Dated security reports (`docs/security/*-2026-11*.md`) naming Liara | Historical evidence by nature (dated). | None. |

## Verification

- `npm --prefix apps/web-react run test:content` → 49 pass (includes the community credits test that asserts the Liara credit is absent).
- `node --test apps/backend/test/geo.test.mjs apps/backend/test/regional-routing.test.mjs` → 28 pass (the dormant `ip-database` mode keeps its tests).
- `npm --prefix apps/backend run lint` → 0 · `node scripts/docs/check-retired.mjs` → OK · `npm run docs:check` → 0.
- No production data, DNS record, Render or Cloudflare resource was read for writing or changed.
