# openfund-charts

LuxAlgo Vela chart bridge for the Openfund terminal.

- Source of truth: `src/vela-bridge.js` — mirrored verbatim into `dist/vela-bridge.js` (requires `assets/vela-workspace.global.min.js` + `dist/gains-adapter.js` loaded first).
- API: `window.OpenfundCharts.mount(container, {symbol, timeframe, theme})` → controller with `setSymbol`, `setTimeframe`, `setMarket`, `setTheme`, `resize`, `on`, `chart`, `destroy`.
- Registers the Gains provider under the `gains:` symbol prefix; charts resolve symbols like `gains:BTC/USD`.
- The upstream NOTICE requires a visible attribution on every screen with a chart: the built-in mark is off and the bridge shows the "Charts by Vela" link beside the Openfund chart mark (`.vela-credit`).
- Resize handled via `ResizeObserver` → `chart.resize()`.

See [Vela integration](../../docs/integrations/VELA.md) for verified Vela facts.
