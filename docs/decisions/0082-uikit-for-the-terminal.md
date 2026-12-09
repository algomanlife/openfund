# ADR 0082 — The terminal follows the UIkit standard; only the Vela chart stays out

- Status: Requested by the owner (2026-12-09); in progress. Phase 1 (the React
  terminal pages) implemented, not yet released or deployed.
- Amends: [ADR 0081](0081-uikit-component-framework.md), which left the terminal
  out of UIkit.

## Context

ADR 0081 moved the website and Backstage onto UIkit and kept the terminal,
its pages and Open Chart on their own styles. The result was two visual
systems: the terminal dashboard, accounts, journal, analytics and portfolio
used their own buttons (36–40 px, 7 px radius), fields, tables, panels and
notices, next to a website whose controls follow one standard.

On 2026-12-09 the owner asked for one consistent product: the website,
Backstage, the trading dashboard, the journal, the portfolio and the
terminal on the same UIkit standard, with the same button sizes as the
website (larger than the terminal's current controls). The Vela chart is the
one exception. The front end must not break.

## Decision

1. **Scope.** Everything a trader sees in the terminal follows
   [docs/design/UIKIT.md](../design/UIKIT.md): the React terminal pages
   (`src/features/terminal`), the trading workspace around the chart (order
   panel, positions, tables, dialogs, menus) and the news calendar and guide
   window it hosts. **Out of scope:** the Vela chart itself (canvas, chart
   toolbar, timeframe menu, drawing tools: `vela-bridge.js`,
   `chart-workspace.js`, `chart-shared.css`, `timeframe-menu.js`) and the Open
   Chart product, which is that chart on its own page.
2. **Same standard, no terminal variant.** Terminal controls use the website
   roles and sizes: `uk-button` (44 px; primary for the page action, default
   for outline), `uk-input`, `uk-select`, `uk-textarea`, `uk-checkbox`,
   `uk-radio`, `uk-table uk-table-divider uk-table-small uk-table-hover`,
   `uk-card uk-card-default uk-card-body` for panels (`uk-card-hover` when the
   whole card is a link), `uk-alert uk-alert-danger` for errors and
   `uk-label` for status labels.
3. **Cascade.** The terminal's element defaults (`.of-terminal button`,
   fields, tables, headings) move into `@layer base`, below `@layer uikit`, as
   on the website. A control with a UIkit class takes the UIkit look; the
   tab-like controls (segmented ranges, journal navigation, calendar day
   cells, plan size pickers, role=tab/radio) keep their own rules. The
   terminal colour variables (`--of-*`) already feed the `--ds-*` tokens, so
   UIkit follows the terminal's dark and light themes.
4. **Duplicate styles removed.** The terminal's own site button and chip,
   challenge start button, read-only badge, panel surface, error box and side
   badge styles are deleted; their classes stay only as layout hooks.
5. **Brand exceptions** are listed in `BRAND_COMPONENTS` in
   `apps/web-react/test/uikit.test.mjs` with a reason: the terminal header
   product pill (live pulse) and the Free Trial activation progress artwork.
6. **Guarded by tests.** `npm run test:uikit` now checks that every button,
   field, select and table in the React terminal pages has a UIkit class
   (tab-like and listed brand controls excepted), that terminal stylesheets
   define no new card, button, label or field, and that the Vela chart and
   Open Chart files contain no UIkit class.

## Phases

1. React terminal pages: dashboard, accounts, journal, analytics, portfolio,
   Gains portfolio, challenge panel, on-chain records, Free Trial activation
   and the terminal header controls. **Implemented.**
2. Trading workspace (the terminal frame): load the UIkit stylesheet into the
   frame and convert the order panel, positions and orders tables, dialogs
   and menus, outside the chart. **Implemented:** the frame links the built
   `uikit.css` (`?url`, hashed) before `legacy/terminal.css`; the frame's
   layer order is `openfund-reset, base, uikit, vela`, so UIkit beats the
   element reset and Vela's chrome layer still beats UIkit. `workspace.css`
   maps the terminal palette onto the `--ds-*` tokens (both themes). Order
   inputs are `uk-input uk-form-small` at the terminal's 34 px control height;
   the order panel's main action keeps its 40 px placement so the panel still
   fits every tested viewport; dialog, share, wallet and row actions are
   `uk-button` (44 px; row actions `uk-button-small`). Segmented controls
   (side, order type, size mode, leverage presets, percentage chips, panel
   tabs) stay brand controls.

## Consequences

- Terminal buttons grow from 36–40 px to the website's 44 px (34 px for
  `uk-button-small`, 44 px again on touch screens). Dense header controls keep
  their header sizes.
- One set of components across the website, Backstage and the terminal; a new
  terminal page uses the same classes as a new website page.
- Verified locally against a disposable database with a disposable signer:
  dashboard, accounts, journal, analytics and portfolio in English and Persian,
  dark and light, before and after. CI runs the layout and responsive suites.
