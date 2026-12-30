# Pine Script runtime architecture

## Components and versions

The vendored **Vela 0.11.9** source remains the chart foundation. The application installs **@luxalgo/vela-pinets 0.3.8** and **pinets 0.13.2**, pinned in the web lockfile. The indicators are Pine Script **v5**; a v6 migration was not attempted because v6 support in this runtime has not been verified for every construct they use. Vela defines the public `ScriptingEngine` port; the official addon implements parsing/execution and conversion to Vela's scene model. Browser computation runs in the addon's hosted worker. No Pine runtime is imported into the Apache-licensed Vela core.

```mermaid
flowchart LR
  Source[Openfund Pine files] --> Catalog[Ordered source manifest]
  Source --> Resolver[Allowlisted library sources]
  Catalog --> Prepare[Worker prepare and input scan]
  Resolver --> Prepare
  Prepare --> Calculate[Original Pine calculations]
  Gains[Gains OHLC and secondary series] --> Calculate
  Calculate --> Model[Addon Vela scene model]
  Model --> Render[Existing Vela renderer and settings]
  Settings[Input overrides and product chart state] --> Calculate
```

## Dependency resolution

[pine-sources.mjs](../../packages/openfund-charts/src/pine-sources.mjs) checks that Open Algo declares exactly its two registered imports, and lists retired inputs that the bridge strips from saved workspaces:

| Import ID | Supplied source | Referenced API |
| --- | --- | --- |
| `openfund/Overlayslibrary/1` | `Overlayslibrary.pine` | `LAF.getSmartTrail(10, 4, 8)` |
| `openfund/sdk/1` | `sdk.pine` | `kernels` is unused |

The allowlist embeds both original library sources. It rejects unregistered/missing IDs. PineTS links declarations through its own library resolver and compiler; no relative-import syntax or textual inlining of function bodies is invented. The kernel library's demonstration plots do not become a selectable study. The selected linker includes referenced declarations rather than executing library examples as independent indicators.

No external library types or constants are accessed. There are no exported types/constants in either local library. `supertrend` and `vector` are private UDTs in Overlayslibrary. No other `LAF.*` or `kernels.*` access exists in the supplied Open Algo source.

## Supplied export inventory

Return types below describe the original Pine expressions; only `getSmartTrail` is required by the three registered indicators. Unused exports have been inventoried, not certified by runtime execution of every branch.

| Library / export | Arguments | Return / state and history |
| --- | --- | --- |
| Overlays / `getVolatilityMetric` | none | float series; ATR(10), stdev/SMA(20), volume RMA(21) |
| Overlays / `getTrendCatcher` | none | `[float, color]`; persistent trend/extremes/up/down, previous bars, ATR(100), SMA |
| Overlays / `getTrendTracer` | none | `[float, color]`; recursive AFR/color state and previous two values, ATR(21) |
| Overlays / `getTPSLBoxes` | `float mult` | three float distances; private `pred_ranges` retains average/ATR state, ATR(200) |
| Overlays / `getTrendStrengthMetric` | `int length, string smoType1, int smooth, string smoType2` | float RSI-minus-signal series; configurable MA smoothing, historical extrema |
| Overlays / `getSmartTrail` | `int ATRPeriod, int ATRFactor, int smoothing` | `[float line1, float Fib2, string state]`; recursive Wilder MA, TrendUp/Down/Trend and extrema; previous OHLC/series, SMA smoothing |
| Overlays / `getSqueezeMetric` | `int conv, int length` | float series; persistent max/min envelopes, log spread and historical correlation |
| Overlays / `getSignalClassification` | `simple int length, int minMult, int maxMult, float step, int perfAlpha, int maxIter, int maxData` | float classification; persistent UDT arrays, ATR/performance history and iterative clustering |
| SDK / `rationalQuadratic` | `series float _src, simple int _lookback, simple float _relativeWeight, simple int startAtBar` | float weighted series; historical indexes `0..array.size(array.from(_src))+startAtBar` inclusive |
| SDK / `gaussian` | `series float _src, simple int _lookback, simple int startAtBar` | float weighted series; same historical loop |
| SDK / `periodic` | `series float _src, simple int _lookback, simple int _period, simple int startAtBar` | float weighted series; same historical loop |
| SDK / `locallyPeriodic` | `series float _src, simple int _lookback, simple int _period, simple int startAtBar` | float weighted series; same historical loop |

Smart Trail receives `(10,4,8)` unchanged. It returns a smoothed trail, a smoothed 78.6% level and `long`/`short` state. Open Algo discards the middle tuple member in its existing assignment. Historical warm-up, `na` handling and source defaults are unchanged. The scripts used other import names until December 2026; the contents of those remote libraries were never supplied, so no comparison against them is claimed.

## Closed candles and alerts

`barstate.isconfirmed` in PineTS compares the candle's close time with the computer's clock, and alerts fire only on the last, live candle. The scripts therefore record events when `barstate.isconfirmed or bar_index < last_bar_index` and raise them one candle later through `raised(enabled, event)`. Writing `enabled and event[1]` inside `alertcondition()` silently evaluates to false in PineTS 0.13.2. See [ADR 0094](../decisions/0094-indicator-refresh.md).

## PAC compatibility correction

The shipped script no longer contains the nested call described here, so the patch does not apply to it. It stays for earlier copies pasted into the Pine editor.

The pinned runtime's request-slicing optimization truncates the secondary program before PAC's nested `getTFData -> reqSeq -> request.security` invocation. With actual secondary candles, the requested expression is absent from the secondary parameter store, causing `Cannot read properties of undefined`.

[pine-compatibility.mjs](../../packages/openfund-charts/src/pine-compatibility.mjs) disables the optimization only for this recognized PAC source. Re-verified 2026-11-21: without it PAC still fails on PineTS 0.13.1. PineTS also evaluates the whole PAC script inside those secondary requests, where drawings are not created; PAC therefore uses function-form `line.*` calls, which tolerate `na`. PineTS then uses its existing full-script secondary execution path. No indicator statement, input, return, historical operation or mathematical formula is changed. The build extracts the pinned addon's worker, inserts this compatibility function before message handling and emits a hosted worker. Structural guards fail if the upstream worker layout changes. Upgrade this integration deliberately; do not blindly change versions.

## Data, historical and live execution

The workspace owns bars, cancellation/generation handling and the cache. It passes main-series OHLC, metadata and `fetchSeries` to the engine. Secondary requests remain on the Gains provider. Pine minute IDs (`1`, `5`, `15`, `30`, `60`, `240`, `D`) drive the toolbar. Aliases and numeric resolutions resolve without conflating lowercase minutes with uppercase calendar months.

The provider fetches genuine base candles for additional intraday multiples and UTC Monday weeks/calendar months, then applies standard OHLC aggregation. It neither fabricates missing candles nor reconstructs volume. Current candles retain their historical open/high/low when live marks arrive. The wrapper maps absent volume to `NaN` before the addon's zero-default conversion. Workers stop and terminate with their host controller.

## Verified surface and limits

| Construct | Current evidence / limitation |
| --- | --- |
| Pine v5, functions/methods, tuples, series/history | All three original scripts execute; differential Open Algo and Smart Trail output tests |
| `var`, `varip`, arrays, UDTs | Exercised by original scripts and browser live execution; universal semantic parity is not claimed |
| Inputs, defaults, groups/options, edits | 80/54/57 schemas; existing Vela settings and persistence; retired Open Algo dashboard keys are stripped on load |
| Plots, fills, candles/colors, lines, labels, boxes, tables | Original script scenes render through official adapters; optional combinations need broader acceptance |
| Overlay/subpane | Official engine/renderer contract retained; supplied studies are overlays |
| `request.security`, `security_lower_tf` | Provider-backed; PAC requires full secondary execution; available history and supported resolutions constrain results. `lookahead_on` returns a forming higher-timeframe bar's final values on history (verified), so only `[1]`-offset expressions use it |
| Incremental live updates | Official worker sessions, market-change recalculation and browser tests; prolonged/live reconnect soak is not certified |
| Matrices | Runtime contains matrix APIs, but these scripts do not require them; not independently validated |
| Genuine volume and volume-based order-block metrics | Unavailable from current Gains candles; preserved as `na` |
| Financial/earnings/economic/depth requests | No provider integration or support claim |
| Full Pine language / reference-platform equivalence | Not certified; no independent authoritative output dataset supplied. Optimizations are checked differentially against main, which is not an independent reference |

## Lookahead audit (November 2026)

| Request | Before | After |
| --- | --- | --- |
| Open Algo dashboard, five `request.security(..., lookahead_on)` + `security_lower_tf` | Fed only the dashboard | Removed |
| PAC previous day/week/month `hl()` | `[high, low]`, `lookahead_on`: forming period's final (history) or running (live) extremes, recovered as "previous" with `valuewhen(..., 1)` | `[high[1], low[1]]`, `lookahead_on`: last completed period; anchored at the chart bar that set it |
| PAC order blocks `reqSeq` | `lookahead_off` | Unchanged |
| PAC structure scanner | Two `lookahead_off` requests | One tuple request; chart series when disabled |
| PAC order blocks (December 2026) | `lookahead_off` | `[1]`-offset values with `lookahead_on`: last completed candle |
| SMC fair value gaps (December 2026) | `lookahead_off` | Last completed candle |
| SMC fair value gaps | `lookahead_on` with `high[0]`/`low[0]` | `lookahead_off`: last completed candle; unchanged on the chart timeframe |
| SMC daily/weekly/monthly levels | `[high[1], low[1], time[1], time]`, `lookahead_on` | Unchanged: correct idiom, values verified against aggregation |
| Pivots (`ta.pivothigh/low`) in all three | Confirmed `n` bars late and drawn back at the pivot bar | Unchanged: a documented, intended structural delay, not future data |

Evidence and tests: [performance and accuracy report](../reviews/pine-optimization/README.md).

## Build, licenses and references

`npm run build:web` rebuilds the shared workspace and hosted worker before Vite copies public assets. Render already installs web devDependencies; no service, secret or Blueprint change is required. Generated classic `dist/` and React public chart bundles remain synchronized. Root orchestration has no runtime dependencies.

Vela remains Apache-2.0 with its [NOTICE](../../vendor/vela/NOTICE) intact. Its attribution requirement is satisfied by the visible linked Vela notice in terminal status; the chart footer and native picker badges are removed. PineTS and the addon are AGPL-3.0; their license copies ship under public `assets/notices/`. Keep corresponding source availability and distribution obligations with deployed releases. The supplied Pine sources are client-delivered code and must not be treated as server secrets.

Primary references: [Vela scripting engines](https://docs.luxalgo.com/vela/user/scripting-engines), [addon source](https://github.com/LuxAlgo/Vela-pinets), [PineTS library resolution](https://luxalgo.github.io/PineTS/libraries/). [Validation evidence](../reviews/vela-pine/DELIVERY.md) records the exact local checks and remaining limits.
