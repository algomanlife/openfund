# Shared Trading Terminal

## History and price continuity

Gains history accepts epoch milliseconds or ISO dates with explicit offsets for times. The API returns UTC timestamps. The calendar uses the same UTC day for totals and counts. Unknown trade directions fail the read. An invalid continuation disables Next while the current rows stay visible. A timeout reading the response body returns 504.

The shared price adapter retries a silent Oracle connection four times before using the labelled Gains fallback. Once the stream delivers prices, the adapter keeps reconnecting to Oracle. The last valid candle for an open time wins before volume aggregation. Funding cleanup removes up to 5,000 expired samples per five-minute pass, including passes without usable quotes.

One `SharedTradingTerminal` and `TerminalShell` serve both Prop and Perpetual routes. Presentation is reused; balances, positions, orders and business state are isolated. Public content does not wrap the full-space trade workspace.

## Composition

React owns product routing, wallet/session context, navigation and account adapters. The established script-based terminal and Vela workspace run in a disposable frame; `TradingBridge` connects authenticated Prop state to that workspace. The chart adapter maps Gains markets and candles to Vela's provider contract and synchronizes symbol, interval, theme and lifecycle.

- [React terminal sources](../../apps/web-react/src/features/terminal/)
- [Vela bridge](../../packages/openfund-charts/src/vela-bridge.js)
- [Gains provider](../../packages/openfund-gains-adapter/src/gains-adapter.js)
- [Product contracts](../architecture/PRODUCT_TERMINALS.md)

## State synchronization

Prop account snapshots and mutations come from the backend, with SSE state notifications and reconnect/disconnected indicators. Position PnL, ROI and liquidation values render the server calculation. Product dashboards and portfolios refresh through cancellable requests (Prop approximately five seconds, Gains approximately fifteen seconds). A wallet, product or account change clears old private data before the next resource resolves.

The browser market stream and backend execution stream have distinct responsibilities. Browser quotes power charting and discovery; server marks authorize simulated execution. A visible chart price alone cannot prove a fresh execution mark. Unknown/stale values remain unavailable.

## Routes and interaction

Use `/react/#/en/prop/trade` or `/react/#/en/perpetual/trade`; replace `en` with `fa` for the Persian application. Product tabs connect dashboard, trade, portfolio and journal. Unimplemented commercial/reward capabilities display unavailable states. Old `/terminal`, `/portfolio` and `/journal` hashes redirect to Prop using the stored locale.

Themes and RTL support are product features. Repository documentation and screenshot captions use English. Keep required Vela attribution and upstream notices. Oracle market data does not authorize fabricated depth, tape or volume.

[Terminal integration](../integrations/VELA.md) · [Architecture](../architecture/ARCHITECTURE.md) · [Screenshots](../assets/screenshots/README.md)

## Charts and proprietary indicators

The shared catalog starts with Open Algo V5, Price Action Concepts and Smart Money Concepts, followed by all 106 existing built-ins. Original Pine sources run in the official worker addon with two repository-local libraries; input defaults and visualization settings are preserved. Add/remove and input edits use the existing dialog/legend. Product-specific chart state persists across reloads; position overlays stay with the account bridge.

Timeframe menus use canonical Pine minute/day IDs mapped to Gains intervals. A menu positioner stacking rule prevents canvas interception after hover. The terminal listens to committed market changes and updates its interval state; symbol selection commits its actual market ID before refreshing dependent chart display. No chart instance remount is required. Loading messages cannot intercept clicks and respect `hidden`.

Native indicator VELA badges and the chart footer link are removed. The visible linked Vela notice remains in terminal status, satisfying the checked-in NOTICE without CSS-hiding the required attribution. [Indicator usage](INDICATORS.md), [runtime and limits](PINE_SCRIPT.md), [extension procedure](CUSTOM_INDICATORS.md) and [verification](../reviews/vela-pine/DELIVERY.md) cover the integration.

## Chart tab and Quick Trade

`/:locale/:product/chart` renders the same `SharedTradingTerminal` element as `/trade`, so React keeps one workspace iframe, one Vela chart and one Gains market stream across both tabs. The shell posts `openfund-layout` to the iframe; `body[data-layout="chart"]` hides the book, order form and activity panels in CSS only. Symbol, interval, indicators, drawings and viewport therefore survive tab switches.

Quick Trade (chart layout only) is implemented in `terminal.js` next to the order form. It builds the order form's request (market order, no SL/TP), validates with `tp.validate`, shows server figures from `tp.previewAsync`, and submits with `tp.submitAsync` using one idempotency key per distinct intent. It never opens its own connection, balance or execution path, and it is disabled whenever the adapter reports `canTrade === false`, the market is closed, or the price is stale/unavailable. Gains supplies a mark price only, so the widget labels it indicative and shows no bid/ask. Strings use the terminal `qt.*` keys in all five locales.

## Compact workspace contract

The trading route owns a 40px application header; the framed workspace starts with a 34px market row. Chart, Book/Trades and Order remain in fixed LTR physical columns for both locales. Local text uses RTL where required and numeric inputs, symbols and columns use LTR isolation. Shared brand tokens are retained. No website shell or generated chart bundle is changed.

The order form fits without scrolling at the four supported desktop sizes. Paired fields, conditional trigger input and a compact account summary retain original IDs and handlers. Liquidation, margin, fees and maximum loss stay visible; Order Details exposes entry, index and impact without displacing the action. Variable data lists and activity tables retain internal scrolling. Short/narrow windows expose explicit workspace views. [Exact sizes, screenshots, verification and limits](../reviews/terminal-ui/DELIVERY.md).

## Creating SL/TP on the chart

On a tradable Prop account every open position has a chart box, also without
SL/TP (zero height, no zones). Drag the handle at the right end of the entry
line to the loss side to create a stop loss, or to the profit side to create a
take profit; existing levels move the same way. The proposed price is
validated (own side of the entry, market price precision), sent through the
existing position-update service and drawn only after the server confirms it;
a rejected change restores the confirmed levels with a message. Sizing by
[Lotage](LOTAGE.md) is described separately.

## Funding and Details tabs

The chart panel's tab bar is Chart | Funding | Details | News & info (arrow
keys, Home and End; mirrored in RTL; phone workspace views of the same names).
**Funding** shows the market's current hourly long and short funding,
borrowing, an open-interest ratio bar and skew, read through
`GET /markets/:symbol/funding` from the documented Gains endpoint, and a
history chart from Openfund's own hourly samples
(`GET /markets/:symbol/funding-history`). Ranges the samples do not yet cover
are disabled and say from when data exists; nothing is estimated. The
annualized toggle multiplies the hourly rate by 8,760. **Details** shows the
Gains market specification and your Openfund account limits as two cards.
See [ADR 0053](../decisions/0053-terminal-funding-history.md).

## Community news

For forex, commodities, stocks, BTC and ETH the market-data panel has a third
tab beside Book and Trades: prominent X posts about the selected market, with
author, time, views, likes and reposts. They are third-party opinions; official
events stay under News & info. The tab appears only where the owner has
connected the X API. The posts are drawn by the page over the panel, not inside
the workspace frame. See [Community news](../integrations/COMMUNITY_NEWS.md).
