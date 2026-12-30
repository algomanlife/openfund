# Terminal indicators

Both Prop and Perpetual use the same catalog, engine factory and renderer. Financial accounts and product adapters remain separate.

## Catalog

The Indicators dialog lists **Open Algo V5**, **Price Action Concepts**, then **Smart Money Concepts** at the start of its Openfund catalog. All 106 built-ins follow in their existing alphabetical order. Active instances appear in a separate on-chart card. Library files are never registered as indicators. Search uses the displayed catalog names; clicking a row adds an instance, and the trash button removes it. Multiple instances are intentionally supported; the catalog itself contains no duplicates.

The three Openfund entries start disabled. Their sources declare 80, 54 and 57 inputs respectively (Open Algo's three dashboard inputs were removed; saved values for them are dropped when a workspace loads). Double-click an indicator's chart legend title to open settings, or hover its title and use the gear. Vela's settings UI receives the runtime input schema, including source options, groups, bounds and defaults. The picker, the legend and the scripts use the same product names.

## Rendering and lifecycle

PineTS calculates original source; the addon translates output to Vela series, fills, backgrounds, candle colors, lines, labels, boxes, polylines and tables. It does not execute orders. The workspace orchestrator recalculates after market switches and settings edits; the worker maintains live series state between ticks. The chart receives actual Gains candles and provider-backed secondary requests.

Indicator instances, edited values, market, style and renderer preferences persist in product-specific `of-chart-v2-*` keys. Position drawings are removed from that workspace snapshot; existing symbol drawing persistence remains owned by the terminal. The financial/account adapters are not persisted by this feature. Storage-denied environments continue without durable reload support.

## Alerts

Every script alert shows as a card and in the chart's bell list. Each indicator has an *Alerts* group with a switch per kind; the noisier kinds start off. An alert reports a candle that has closed and is raised once, on the first update of the next candle, while the chart is open. It is a chart notification, not an order and not a push message.

## Data and runtime limits

Gains supplies OHLC without volume. Pine receives missing volume as `na`, never invented zero volume. Volume-dependent components cannot become fully functional without a genuine volume source. Weekly/monthly and additional supported intraday requests aggregate actual smaller candles in UTC, without interpolating missing bars. Available history bounds warm-up and higher-timeframe coverage.

Signals, structure breaks and alerts come from closed candles. Swing points are confirmed several candles late and drawn back at their own candle, and the last bar's zones and levels are redrawn as the chart grows. No signal type has a demonstrated edge: see the [measurements](../reviews/indicator-refresh/README.md). Local differential tests establish unchanged behavior under the selected runtime, not universal equivalence to another Pine platform. Unsupported resolutions and module names produce clear errors/warnings; there is no one-hour fallback.

[Pine architecture](PINE_SCRIPT.md) · [Custom indicators](CUSTOM_INDICATORS.md) · [Terminal](TERMINAL.md) · [Validation evidence](../reviews/vela-pine/DELIVERY.md)
