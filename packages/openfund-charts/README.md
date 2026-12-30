# openfund-charts

LuxAlgo Vela chart bridge for the Openfund terminal.

- Source of truth: `src/vela-bridge.js` — mirrored verbatim into `dist/vela-bridge.js` (requires `assets/vela-workspace.global.min.js` + `dist/gains-adapter.js` loaded first).
- API: `window.OpenfundCharts.mount(container, {symbol, timeframe, theme})` → controller with `setSymbol`, `setTimeframe`, `setMarket`, `setTheme`, `resize`, `on`, `chart`, `destroy`.
- Registers the Gains provider under the `gains:` symbol prefix; charts resolve symbols like `gains:BTC/USD`.
- The built-in Vela mark is off and the chart carries only the Openfund mark, by [owner decision](../../docs/integrations/VELA_UPGRADE.md#attribution-rule).
- Resize handled via `ResizeObserver` → `chart.resize()`.

See [Vela integration](../../docs/integrations/VELA.md) for verified Vela facts.
