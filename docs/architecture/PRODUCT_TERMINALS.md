# Product terminals, portfolio and journal

## Routes

Hash routes use the existing fa/en locale convention. Both products share `TerminalShell` and `SharedTradingTerminal`.

| Product | Routes |
| --- | --- |
| Prop | `/:locale/prop/{dashboard,trade,portfolio,journal,leaderboard,withdrawals,certificates}` |
| Perpetual | `/:locale/perpetual/{dashboard,trade,portfolio,journal,leaderboard,rewards}` |

`/terminal`, `/portfolio`, `/journal` redirect to Prop in the stored locale. Locale-less `/prop/:page`, `/perpetual/:page` work. The public header stays separate. Product switching preserves destinations supported in the other product and otherwise goes to its dashboard.

## Backend contract

Existing `/auth/*` and `/trading/*` remain the SIWE/engine boundaries. All new endpoints are session-authorized under `/products/:product`.

| Method/path | Behavior |
| --- | --- |
| GET `/context` | Server-derived account, supported account list, capabilities; Prop state and engine fee-rate display configuration |
| GET `/overview` | Prop account totals and journal-core analytical curves/metrics/Edge Score v2; date filters apply to analytical records by opening time |
| GET `/buckets` | Prop symbol/direction/asset/hour/weekday/duration/tag aggregates; owned notes join privately |
| GET `/trades` | Prop date/symbol/direction/status/sort filters and pagination |
| GET `/orders` | Prop owned order history, date/symbol/side filters, pagination |
| GET `/trades/:id` | Owned Prop trade, order, ledger and annotation; Perpetual event records use `/gains` instead |
| PUT `/notes` | Existing private annotations, validated against an owned Prop trade |
| GET `/gains` | Perpetual wallet-derived live read model, official Arbitrum open positions/orders/history/stats, cursor and date/pair filters |
| GET `/journal` | Private scoped notebook; date/search/tag/classification filtering, limit/offset |
| PUT `/journal` | Create/update; UUID, strict date, field limits, tags and optional owned Prop trade; optimistic integer version |
| DELETE `/journal/:id?version=N` | Owned current version only; stale update/delete returns conflict |
| POST `/journal/import` | Versioned JSON, matching product/account, at most 50 entries per atomic batch; existing IDs skipped without overwriting |

The browser exports trades read-only as CSV (spreadsheet formula escaping) and notebooks as `openfund-journal-v1` JSON. Restore accepts up to 2 MiB and batches 50 entries, each atomic and idempotent. If a later batch fails, previous batches remain committed; importing again safely skips them. JSON is metadata only and cannot create financial trades, orders, balances or ledger entries. Exports contain private notes and should be handled accordingly.

## Data integrity

- Additive `schema.sql` creates only `journal_entries` and its scoped index; existing user/account/trade/ledger/note tables are reused. Run `npm run migrate --prefix apps/backend` with the intended DATABASE_URL. No database reset, historical delete or financial migration is performed.
- Each request derives Prop account ownership or the Perpetual wallet reference from the SIWE session. A client `account` query must match it; other account IDs return 404. Every note write validates an actual owned trade.
- Position UUIDs identify trades and new journal-core keys. Legacy timestamp annotation keys remain readable and editable; existing annotations are not deleted. This prevents new key collisions when identical markets open within the same millisecond.
- Money writes stay Engine Decimal/PostgreSQL NUMERIC. Analytics convert to JS numbers for display, not financial settlement. The legacy database `realized_pnl` close-settlement field is preserved. API account realized PnL and round-trip `net_pnl` include opening and closing fees; `close_settlement_pnl` exposes the historical basis explicitly. The ledger/account balance is the authoritative reconciliation, not an equity curve invented from historical marks.
- Missing/stale open marks yield null in portfolio unrealized/equity fields, never an assumed zero. Native Gains collateral amounts are decoded with the matching metadata decimals; entry prices use 1e10, leverage 1e3, matching vendored SDK converter. Gains unrealized net PnL/fees are not approximated.
- Async UI reads abort on route/query/user changes and hide the previous resource before a new scope resolves. Journal edits use revision checks. Request failures are explicit and do not silently overwrite drafts.

## Verified read sources

Verified locally on 2026-11-02 (HTTP 200, empty-address and nonempty public schema inspection):

- `https://backend-arbitrum.gains.trade/open-trades/{session-wallet}`
- `https://backend-arbitrum.gains.trade/trading-variables`
- `https://backend-global.gains.trade/api/personal-trading-history/{session-wallet}?chainId=42161&limit=100`
- `https://backend-global.gains.trade/api/personal-trading-history/{session-wallet}/stats?chainId=42161`

[Official history migration](https://docs.gains.trade/developer/integrators/guides/history-endpoints-migration) and [address-scoped open trades](https://docs.gains.trade/developer/api-reference/endpoint/core-open-trades-by-address). Upstream errors/schema changes produce 502 rather than fabricated empty data. Reads are cached for 20 seconds (metadata 60 seconds), with a bounded network timeout. Chart/market data continues through the existing Openfund Gains REST/WS/Vela adapter. On-chain execution remains disabled.

Aggregated Prop-only read endpoints (`overview`, `buckets`, `trades`, `orders`) return 409 for Perpetual and direct clients to native `/gains` records; they never return a fabricated empty account/history after that product has verified native read support.

```mermaid
flowchart LR
  Routes[Locale and product hash routes] --> Shell[Shared terminal header and shell]
  Shell --> Workspace[One full-space trading workspace]
  Workspace --> Prop[Prop account adapter]
  Workspace --> Perp[Perpetual read adapter]
  Prop --> Engine[Existing practice Engine and PostgreSQL ledger]
  Perp --> Gains[Official Gains wallet and market data]
  Shell --> Pages[Dashboard Portfolio Journal]
  Pages --> API[Session-scoped product API and private notebook]
  CMS[Existing Directus editorial content] --> Pages
```

## Unified account integration

The [account directory and API additions](../trading/UNIFIED_ACCOUNTS.md) carry an owned `account` scope across navigation and journals. Challenge IDs authorize metadata only and never expose trial financial state. [Metric definitions](../trading/JOURNAL_METRICS.md) describe settled-date filtering and stored layout preferences. The [public Gains VOB/Trades integration](../integrations/GAINS_DEPTH.md) restores the existing panel without changing the Vela workspace or product execution boundaries.

## Presentation boundary

The [compact terminal ADR](../decisions/0007-compact-terminal-layout.md) retains this product/account contract. `workspace.css` is loaded only inside the shared trading iframe; `workspaceLayout.ts` handles presentation view controls and localized disclosure text. The trading route receives compact outer navigation; dashboards, portfolios, journals and concurrent website sections keep their existing layout. Desktop and responsive geometry is compared between languages in browser acceptance.

Theme initialization reads the system color preference only when no explicit
user choice exists. A manual toggle stores `of-theme-choice`; the legacy
`of-theme` key records the resolved paint, not user intent. The root document
then broadcasts theme changes to the shared trading iframe and Vela chart.
This does not override browser features that recolor the final page paint.

## Prop ticket and chart additions

Prop-only maximum leverage, the Collateral / Quantity / Lots sizing control,
BUY/SELL fill markers, entry-anchored SL/TP zones and the News & Information
tab are described in [ADR 0025](../decisions/0025-prop-leverage-sizing-and-economic-calendar.md).
The Prop ceiling is enforced by the engine; the ticket mirrors it. Every sizing
mode resolves to the engine's existing `{ margin, leverage }` order. Perpetual
keeps the market's own leverage limit and no sizing control.

## Locale availability

Both products are available in every supported locale (fa, en, ar, ru, zh-CN). Language never hides a product (`ProductGate` in `main.tsx`). Locale is not residency evidence. Backend ownership and product isolation are unchanged. The earlier EN Prop-only redirect is historical ([UI batch](../reviews/ui-polish/DELIVERY.md)) and no longer matches the code.

## Adapter ownership

[ADR 0047](../decisions/0047-perpetual-gains-read-only-readiness.md) defines the layers. The Prop adapter is the practice engine and its PostgreSQL ledger. The Perpetual adapter is `gains-portfolio.js`, read-only and session-wallet scoped. The terminal builds one adapter object per product and never shares a mutable provider between them. Switching products keeps the single SIWE session. A wallet change or disconnect revokes it for both products and discards in-flight reads for the previous wallet.

The Perpetual trading iframe reads `parent.__ofReadOnlyProductAdapter`, which is always the read-only Gains adapter in the application. Only the browser test harness replaces it, to present the order lifecycle against a labelled in-memory simulator (`e2e/fixtures/perpetual-simulation.cjs`). No production code path constructs a tradable Perpetual adapter.
