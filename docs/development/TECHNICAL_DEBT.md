# Technical debt and baseline

This is the register of the [Engineering Modernization Program](../decisions/0068-engineering-modernization-program.md).

- The **baseline** was measured on `main` at `e3864c1` on 2026-11-29. Its values
  are never edited.
- Each item records its status: `Planned`, `In Progress`, `Completed` or
  `Blocked`. A `Completed` item also records the pull request that closed it
  and its measured result.

## Health indicators

| Indicator | Baseline (2026-11-29) | Target | How it is measured |
| --- | --- | --- | --- |
| Failed pull-request CI runs | 100 since 2026-11-14 | Only real defects | GitHub Actions run history |
| *Release package gates* failures | 32 of those runs | Real defects only | Same |
| *PR description* failures | 18 of those runs | 0 | Same |
| Local pre-push gate | None (CI only, about 15 min) | `npm run verify`, about 2 min | `npm run verify` timing |
| Frontend unit-test files | 43 (352 tests) | Behavioral coverage of every product flow | `apps/web-react/test/` |
| Frontend test files that match source text | 36 of 43 (now 36 of 49) | Behavioral tests guard the same rules | Files that read sources with `readFileSync` |
| Frontend component (render and interact) tests | 0 (now 60 in 12 files) | Every shared component and page shell | `npm run test:components` |
| Backend test files | 80 | Maintained | `apps/backend/test/` |
| Browser (e2e) suites | 72 files | Stable: no timeout-only failures | `e2e/` |
| TypeScript errors under `--strict` (web) | 1,018 (8 strict-family flags now on; remaining: `noImplicitAny` 1,014, `strictNullChecks` 70, `noImplicitReturns` 82) | 0 | `npx tsc --noEmit --strict` in `apps/web-react` |
| ESLint in the web app | Not configured | Configured, 0 errors | `npm run lint` |
| Circular module dependencies | 7 (web 2, backend 5); now 0 | 0 | `node scripts/ci/check-cycles.mjs` (CI) |
| Duplicated code | 0.25% | Below 3% | `jscpd` |
| Backend files over 950 lines | 4 (`engine.js` 1,465; `purchases.js` 1,461; `server.js` 1,220; `governance.js` 980) | None without a reason recorded | `wc -l` |
| Slowest local unit gate | Charts, 105 s | Below 60 s | `npm run verify` summary |

## Register

| ID | Area | Debt | Plan | Status |
| --- | --- | --- | --- | --- |
| TD-01 | CI | A generated file left stale after its source changed fails *Release package gates*. Five separate commands must be remembered. | `npm run generate` writes them all; `npm run verify` checks them first. | Completed (this pull request): generated files, docs, types, unit tests, backend static tests, release and charts in one local command (measured 108 s) |
| TD-02 | CI | Pull requests opened by tools without the template fail *PR description*. | `npm run verify -- --pr-body` checks the description before opening. The template is documented in [Pull requests](PULL_REQUESTS.md). | Completed (local check); tool-specific templates remain Planned |
| TD-03 | Tests | Browser suites fail on timeouts unrelated to the change: locale and polish shards, charts, navigation, integration audit. | Replace fixed waits with state-based waits; record each suite's duration; keep no-retry. | In Progress: three timing defects fixed. The Backstage operations test clicked the sidebar link before search results arrived. The locale matrix waited a fixed time for terminal content (main, 2026-11-29: ru prop/trade empty under load) and now polls until content is present. The terminal marker check assumed two orders always share a candle; at a candle boundary they correctly get two markers (main, 2026-11-29). It now asserts one marker per candle and side, and the ×n merge is pinned by unit tests |
| TD-04 | Tests | Frontend tests match source text with regular expressions, so a refactor that keeps behavior can fail them. | A component test harness (render, interact, assert on the DOM). Each source-text test is replaced by a behavioral test for the same rule, then retired. | In Progress: the harness is in place and has found two real defects. Rendered tests have replaced the source checks for the legal footer, the campaign route, sections and calls to action, the airdrop copy, the trading-objective and Labs number sources (proven by changing the data), and the roadmap navigation. Source checks stay for source policies (tokens, provenance, CSS, which jsdom cannot judge) |
| TD-05 | Tests | No component or interaction tests for the terminal, checkout or website shells. | Cover shared components, then page shells, then terminal panels. | In Progress: 60 rendered tests in 12 files cover Markdown, the announcement bar, site search, the position-size tool, certificate verification, terminal figures, the legal pages, checkout, the campaign, the airdrop, trading objectives and Labs |
| TD-06 | Types | The web app compiles without strict mode. | Enable strict flags one at a time (`noImplicitAny`, then `strictNullChecks`), directory by directory, with no runtime change. | In Progress: stage 1 on (`noImplicitThis`, `alwaysStrict`, `strictBindCallApply`, `strictFunctionTypes`, `useUnknownInCatchVariables`, `noFallthroughCasesInSwitch`, `noUnusedLocals`, `noUnusedParameters`); 17 unused names removed |
| TD-07 | Quality | The web app has no ESLint configuration. The backend has one. | Shared base configuration; start with errors only. | Planned |
| TD-08 | Architecture | Circular dependencies in the web app: `ChallengePanel ↔ Dashboard` and `Dashboard ↔ GainsPortfolio`. | Move shared types and helpers into a leaf module. | Completed: `Metric` moved to `features/terminal/Metric.tsx`; 0 cycles |
| TD-09 | Architecture | Circular dependencies in the backend: `admin ↔ payout-threads`, `admin ↔ rewards ↔ conduct`, `economy → partners → live-funding`, `labs ↔ purchases`. | Extract the shared pieces (authorization helpers, plan lookups) into leaf modules. | Completed: `admin-auth.js`, `financial-position.js`, `plan-rules.js` (moved verbatim, old exports kept); 0 cycles; full backend suite green on a fresh database; CI rejects new cycles |
| TD-10 | Architecture | `engine.js`, `purchases.js` and `server.js` each combine several responsibilities. | Split by responsibility behind the same exports, with no behavior change, one file per pull request. | Planned |
| TD-11 | Dead code | `knip` reports unused files: `cms/seed/*` (5), `cms/whitepaper/directus.ts`, `data/planRuleSupport.ts`, `features/governance/whitepaperChapter.ts`, `pages/Portfolio.tsx`, `pages/Terminal.tsx`. | Check each one against scripts, CMS seeds and dynamic imports before removal. Record removals in `RETIRED.json`. | In Progress: checked. The CMS seeds and the other modules are used by seed scripts, the i18n source list and tests, so they stay. `pages/Portfolio.tsx` and `pages/Terminal.tsx` are not reached by any route and await the owner's decision |
| TD-12 | Configuration | Environment variables are read ad hoc across the backend. | One typed configuration module, validated at startup, same names. | In Progress: all 41 variables the backend reads are documented, and `test/environment-docs.test.mjs` fails on an undocumented one. The typed module is next, starting with `server.js` (33 reads) |

## How to work an item

1. Measure the indicator on the branch before the change.
2. Make the smallest change that improves it, with no change to appearance,
   content or behavior.
3. Run `npm run generate` and `npm run verify`. For backend changes, also run
   the integration suite on a disposable database
   ([Testing](TESTING.md)).
4. Update the item here with its status, pull request and measured result.


## v0.9.4 continuation — 2026-11-30

- TD-03: callback regressions D2-D5/M4 now await their exact persisted result
  rather than a fixed positive-completion delay. Negative late-delivery windows
  and strict final assertions remain. Actual Actions failures are recorded in
  the engineering execution record; no retry/timeout increase masks them.
- TD-05: the informational calendar adds DOM interaction coverage for localized
  controls, safe provider text, stale/unavailable states and obsolete responses.
- TD-06: tsconfig.strict-leaves.json applies full strict mode to interpolation,
  Persian terminology and Prop leverage display leaves without pulling the
  application graph into that migration. Both the existing full app check and
  this additional check run through typecheck in Actions. No ts-ignore, error
  suppression or weakened global flag was added. Broader strict migration stays
  open; no new whole-app error-count claim is made.
- TD-10: new calendar normalization, localization and subprocess scheduling are
  separate leaf modules. Existing engine/purchases extraction remains planned;
  it is not claimed completed by adding this boundary.
- TD-12: new calendar configuration is documented and the environment contract
  continues to reject undocumented backend variables.


### Selected-plan availability follow-up

The non-financial availability classifier is included in the existing full
strict leaf check, alongside the full application check. The legacy bridge
now has React/DOM behavioral coverage for selected plans, unavailable
responses, focus refresh, obsolete response ordering and all eight locales.
The obsolete source assertion requiring the old blanket-disabled notice
is replaced by those state assertions and a translated neutral fallback.
No whole-app debt-count reduction is inferred.
