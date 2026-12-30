# Vela upgrade protection

Procedure for moving the vendored LuxAlgo Vela, its Pine addon and PineTS to a newer version **without** replacing Openfund's modified chart, branding, indicators or terminal behaviour. Vela is pinned to an exact reviewed version (currently 0.11.9, candidate under review since 2026-12-29).

Inventory of record: [Upstream dependency registry](UPSTREAM_REGISTRY.md). Patches and rollback limits: [Upstream isolation and patch registry](UPSTREAM_DEPENDENCIES.md). Integration description: [Vela chart integration](VELA.md).

## Openfund customisations that an update must not touch

Each row is protected by a guard in [`infra/upstream/customizations.json`](../../infra/upstream/customizations.json) and, where marked, a browser regression.

| Area | Where it lives | Protected by |
| :--- | :--- | :--- |
| Branding: built-in V mark replaced, picker badge removed | `workspace-entry.ts` (`registerRendererDefaults({ attribution: false })`), patch OF-VELA-002 | guards, `test:browser:charts` (no `.vela-ip-badge`, no `.vela-attribution`) |
| **Attribution (legal)** | The terminal status-bar `Vela` link was removed on 2026-11-11 at the owner's direction (owner-accepted deviation from the on-screen attribution condition in `vendor/vela/NOTICE`); Vela stays credited on the website home page and shipped notices | `vela-notice-text` guard (NOTICE re-review trigger), `test:browser:charts` asserts no `.chart-notice` and no `.vela-credit` |
| Brand themes (dark and light) | `vela-bridge.js` `THEMES` | guard, theme assertions in browser suite |
| Single-chart layout, toolbar subset, hosted symbol selector | `vela-bridge.js` (`layout:false`, `topbar`) | guards |
| Chart tabs and Quick Trade | Terminal UI (`TradingPages.tsx`), account adapter; Vela only draws the chart | guard, `npm run test:web` (`chart-quick-trade.test.mjs`), `test:browser:completion` |
| Symbol selection and categories | Openfund markets selector (`CATEGORY_ORDER`), `setSymbol` through the bridge | guard, `test:markets`, browser suite (symbol picker changes chart and terminal state) |
| Account and order adapter | Outside Vela: position overlays never enter chart persistence | guard (`delete chart.drawings`), browser suite |
| Custom indicators | `indicators/*.pine`, `pine-sources.mjs`, `workspace-entry.ts` catalog; picker order via OF-VELA-003 | `test:charts`, browser suite (exact catalog order, 106 built-ins, three originals calculate) |
| Localisation and RTL | `registerLocale` for fa (RTL), ar, ru, zh-Hans in `workspace-entry.ts` | guard, `test:browser:locale` |
| Persistent settings | `localStorage` key `of-chart-v2-<product>` in `vela-bridge.js` | guard, browser suite (settings survive reload) |
| Mobile | Responsive terminal layout and chart dialogs | `test:browser:layout`, browser suite (responsive dialogs) |
| Licences and notices | `vendor/vela/LICENSE`, `NOTICE`, copies under `assets/notices/` | mirrors check |

### Attribution rule

`vendor/vela/NOTICE` allows disabling the built-in mark only if an equivalent visible attribution (the name "Vela" and a link to the project page) appears on the same screen. Openfund shows neither on its chart screens. This is the owner's decision, taken on 2026-11-11 and confirmed on 2026-12-30 with the NOTICE condition in view; it is a known deviation from that condition, not compliance with it. Vela is credited on the website home page, the README and the shipped notices.

A "Charts by Vela" link was added to the chart mark on 2026-12-29 ([#646](https://github.com/algomanlife/openfund/issues/646)) without checking this record, and removed again on 2026-12-30. Do not add a credit to the chart without asking the owner. If the NOTICE text changes, `update-vendor` raises a LEGAL REVIEW flag and the guard `vela-notice-text` fails until a human re-reads the new wording.

## Procedure

1. **Detect the candidate.** `npm run update:vendor -- --provider vela` lists the latest upstream tag against the installed one. Vela is 0.x, so every minor can break; treat any minor as high risk.
2. **Report.** Add `--to <tag>` for an exact target and `--report vela-report.md` to save it. Nothing is written.
3. **Review the report.**
   - Vendored tree identical to upstream plus patches (otherwise stop and document the stray edit).
   - Version class and risk, changelog excerpt and any `BREAKING` marker.
   - Changed `LICENSE` or `NOTICE`: legal review before anything else.
   - Upstream changes to patched files, new or removed dependencies, and changed `exports`.
   - Patch re-application result.
4. **Resolve conflicts by hand** against the new upstream, or retire a patch that upstream fixed (confirm by running the browser test without it). The tool never merges for you and never overwrites Openfund's modified chart UI with upstream defaults.
5. **Apply.** `npm run update:vendor -- --provider vela --to <tag> --apply` writes the candidate into the working tree on a dedicated branch. It does not commit.
6. **Rebuild and refresh derived files.** `node scripts/upstream/verify.mjs --write-manifest`, `node scripts/build-charts.mjs`, then confirm only intended files changed (`git status`). The bundle copies under `dist/` and `react/` are mirrors and must be refreshed the same way the repository already does.
7. **Run the regression set.** `npm run check:upstream`, `npm run test:charts`, `npm run test:web`, and the browser suites against a built application: `test:browser:charts`, `test:browser:layout`, `test:browser:locale`, `test:browser:completion`. Capture chart screenshots for light and dark themes, English and Persian, desktop and 390 px width.
8. **Open a pull request** with the report, test output, screenshots, the registry diff and a rollback note. The pull request must state that a human approval is required; do not merge or deploy from automation.
9. **After approval,** update `last_upgrade`, `compatibility` and `latest_observed.reviewed` in the registry, and record the version in `CHANGELOG.md`.

## Pine addon and PineTS

`@luxalgo/vela-pinets` and `pinets` are npm dependencies pinned to exact versions in `apps/web-react/package.json`. After changing either: run `node scripts/build-charts.mjs` (it throws if the worker marker moved), `npm run test:charts`, and `test:browser:charts`. Both packages are AGPL-3.0; keep the licence copies and the corresponding-source availability intact. Remove OF-BUILD-001 only after proving the nested-request bug is fixed upstream.

## Upgrade to Vela 0.10.6 (2026-11-12)

Previous assessment (0.10.4, 2026-11-10) stopped on one conflict: OF-VELA-001 patched `src/ui/components/menu/styles.ts`, which 0.10.x removed, and the 0.10.x changelog says open menus now stay above the chart. The 0.10.6 upgrade therefore:

1. Retired OF-VELA-001: reverse-applied to the vendored tree, patch file and registry entry removed.
2. Ran `npm run update:vendor -- --provider vela --to v0.10.6 --apply`: vendored tree proven identical to v0.9.3 plus the registered patches, 178 files added, 68 removed, 173 modified, OF-VELA-002 and OF-VELA-003 re-applied cleanly, no `LICENSE` or `NOTICE` change.
3. Pinned `@luxalgo/vela` 0.10.6 (adds `@luxalgo/vela-ui` 0.4.1) and `@luxalgo/vela-pinets` 0.3.4 in `apps/web-react`.
4. Re-anchored OF-BUILD-001: vela-pinets 0.3.4 renamed the minified worker identifiers (indicator class `Nr` to `Dr`, worker entry `y0` to `q0`). `build-charts.mjs` now finds both structurally and still throws unless each matches exactly once. PineTS is unchanged at 0.13.1, so the wrapper is still required.
5. Rebuilt the chart bundles and the web build, then ran the regression set. Results are recorded in the pull request.

The upgrade needs human review before merge, as with every 0.x minor.

[Upstream dependency registry](UPSTREAM_REGISTRY.md) · [Patch registry](UPSTREAM_DEPENDENCIES.md) · [Vela integration](VELA.md) · [ADR 0019](../decisions/0019-upstream-isolation.md)

## Upgrade to Vela 0.10.19 (2026-11-28)

1. `upstream-update-candidate` from main stopped on a conflict: OF-VELA-003 no longer applied to v0.10.15, where `ChartCell.addFromLibrary` returns whether the added study opened its input dialog and adds natives with `{ confirmInputs: true }`.
2. OF-VELA-003 was ported by hand against v0.10.15 with the same intent: the manifest (Openfund studies) precedes the natives in `libraryRows`, `addFromLibrary` maps the index in that order, rejects negative and non-integer indices, keeps upstream's boolean result and `confirmInputs` for natives, and Openfund studies keep their title. The candidate was written the way `--apply` writes it (vendored tree, regenerated patches, registry and patch registry).
3. `update-vendor --provider vela --to v0.10.19 --apply` then reported the vendored tree IDENTICAL to v0.10.15 plus both patches and re-applied both cleanly. No `LICENSE` or `NOTICE` change.
4. npm pins: `@luxalgo/vela` 0.10.19 (with `@luxalgo/vela-ui` 0.4.5 and zag-js 1.49.0), `@luxalgo/vela-pinets` 0.3.5. `pinets` stays at 0.13.1: PineTS v0.14.0 is tagged on GitHub but not published to npm (an exact `pinets@0.14.0` install does not resolve); move it with `@luxalgo/vela-pinets` once it is published. The lockfile came from the `dependency-candidate` workflow; only this package family and its zag-js dependencies changed.
5. The `upstream-update-candidate` workflow rebuilt the chart bundles from this branch: `build-charts.mjs` found the worker entry and indicator class of vela-pinets 0.3.5 exactly once, so OF-BUILD-001 is still anchored. `check:upstream` passes.
6. Vela 0.10.19 adds 29 built-in indicators to the picker (77 to 106: Accelerator Oscillator, Accumulative Swing Index, Advance/Decline, Average Price, Chop Zone, Correlation Coefficient, Correlation - Log, the MA/EMA cross and multiple-average family, Guppy, Ichimoku Cloud, Majority Rule, Median Price, Momentum, Moving Average Channel, Net Volume, Rank Correlation Index, Standard Error and its bands, Trend Strength Index, Typical Price and four volatility studies). None sorts before 52-Week High/Low, so the browser test's add-by-index check is unchanged; its catalog count moves to 109.
7. Remaining before approval: the browser regression set and the light/dark, English/Persian, desktop/390 px captures from the pull request checklist.

## Upgrade to Vela 0.11.2 (2026-12-08)

1. `update-vendor --provider vela --to v0.11.2` proved the vendored tree identical to v0.10.19 plus both registered patches (OF-VELA-002, OF-VELA-003). Both re-applied cleanly, including over the upstream change to `src/workspace/ChartCell.ts`. No `LICENSE` or `NOTICE` change.
2. Breaking notes in 0.10.20 to 0.11.2 cover drawing types: `fromJSON`, `setToolDefaults` and `setToolTemplates` keep unknown types, `DrawingTypeKey` is open, and registered types join the toolbar. Openfund calls none of `fromJSON`, `setToolDefaults`, `setToolTemplates`, `registerDrawingType` or `defineDrawing`, and does not switch over `DrawingTypeKey`, so no Openfund code changed. The ready-made Support, Resistance, Projection, Demand and Supply styles leave the styles menu; drawings styled with them keep their look.
3. npm pins: `@luxalgo/vela` 0.11.2 (with `@luxalgo/vela-ui` 0.4.7 and its zag-js dependencies) and `@luxalgo/vela-pinets` 0.3.6 (peer range includes 0.11). `pinets` stays at 0.13.1, the latest on npm. Only this package family, zag-js and `csstype` changed in the lockfile.
4. `verify.mjs --write-manifest` and `build-charts.mjs` rebuilt the vendor manifest, the workspace bundle and the Pine worker. OF-BUILD-001 still anchors.
5. Results: `check:upstream` passes, `test:charts` 20/20, `test:web` passes. The browser regression set runs in CI on the pull request.
6. New upstream features that Openfund does not use yet: heatmaps (`defineHeatmap`), custom drawing tools (`defineDrawing`), server-time clock correction, Long/Short Position trade progress, label placement for horizontal lines and rays, and a touch fix for Android in-app browsers.
7. CodeQL alerts reported upstream on 2026-12-08 (docs/security/CODEQL_TRIAGE.md): #2 (`settings-visibility.ts` dash trim) and #13 (`setByPath`) are unchanged in 0.11.2 and stay open. The rgba pattern behind #3 is no longer in `DrawingPainter.ts`; CodeQL on this branch will show whether #3 closes.

## Upgrade to Vela 0.11.5 (2026-12-23)

1. `update-vendor --provider vela --to v0.11.5` proved the vendored tree identical to v0.11.2 plus both registered patches, then stopped on one conflict: OF-VELA-003 in `src/workspace/ChartCell.ts`. Upstream 0.11.3 passes `presetDefault: true` when a study is added from the picker, so a new copy starts from the user's saved default settings.
2. OF-VELA-003 was ported by hand with the same intent: Openfund studies precede the natives in `libraryRows` and `addFromLibrary`, negative and non-integer indices are rejected, and studies keep their title. `presetDefault` is kept for both Openfund studies and natives. OF-VELA-002 applied unchanged. The candidate was written the way `--apply` writes it. No `LICENSE` or `NOTICE` change.
3. npm pins: `@luxalgo/vela` 0.11.5, `@luxalgo/vela-pinets` 0.3.7 and `pinets` 0.13.2, which move together. PineTS 0.14.0 is tagged on GitHub but not published to npm; it makes versioned Pine source mandatory by default, so review the Openfund sources before adopting it.
4. The changelog for 0.11.3 to 0.11.5 lists no breaking change. New behaviour that reaches Openfund users: indicator settings templates, drawing price labels on the scale, saving over a drawing style, a drawing toolbar that wraps on narrow charts, and drawings that no longer cover the axes. Suspend and resume, paged history and bid/ask quotes are host options that Openfund does not use yet.
5. `verify.mjs --write-manifest` and `build-charts.mjs` rebuilt the vendor manifest, the workspace bundle and the Pine worker. OF-BUILD-001 still anchors and stays required.

## Upgrade to Vela 0.11.9 (2026-12-29)

1. `update-vendor --provider vela --to v0.11.9` proved the vendored tree identical to v0.11.5 plus both registered patches. OF-VELA-002 and OF-VELA-003 applied unchanged, although upstream also changed `src/workspace/ChartCell.ts`. No `LICENSE` or `NOTICE` change.
2. npm pins: `@luxalgo/vela` 0.11.9 and `@luxalgo/vela-pinets` 0.3.8. `pinets` stays at 0.13.2, the latest version on npm.
3. The changelog for 0.11.6 to 0.11.9 lists no breaking change. New behaviour that reaches Openfund users: chart, indicator and drawing settings open over the page instead of inside the chart, a resize no longer closes an open drawing editor, a reload keeps indicators on their side of the candles, and the chart buttons are sharper. The `barHosts` option is not used.
4. `verify.mjs --write-manifest` and `build-charts.mjs` rebuilt the vendor manifest, the workspace bundle and the Pine worker. OF-BUILD-001 still anchors and stays required.
