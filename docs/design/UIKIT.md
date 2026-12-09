# UIkit on Openfund: the page standard

Openfund's website, Backstage and terminal are built on [UIkit](https://getuikit.com)
3.25.32 (MIT, pinned in `apps/web-react/package.json`). UIkit supplies the
component structure. The Openfund theme supplies every colour, radius, font and
motion value through the existing `--ds-*` tokens, so the site keeps its look.
Decision record: [ADR 0081](../decisions/0081-uikit-component-framework.md).

**Scope:** the website, Backstage and the terminal (ADR 0082): the terminal
pages (dashboard, accounts, journal, analytics, portfolio) and the trading
workspace frame around the chart. **Out of scope:** the Vela chart itself
(canvas, chart toolbar, timeframe menu, drawing tools) and the Open Chart
product. A test fails if a `uk-` class appears in those files.

## How it is built

| Piece | Where | What it does |
|---|---|---|
| Theme source | `apps/web-react/src/styles/uikit/openfund.scss` | UIkit Sass variables mapped to `--ds-*` tokens, Openfund hooks, and the `.of-*` page grammar |
| Build | `apps/web-react/scripts/build-uikit.mjs` (`npm run build:uikit`) | Compiles the theme on top of UIkit's Sass, drops bare-element selectors, adds RTL pairs, wraps everything in `@layer uikit` |
| Website CSS | `src/styles/uikit/uikit.css` (generated, committed) | Imported first in `src/main.tsx`, so feature CSS always wins over UIkit |
| Website JS | `src/ui/uikit.ts` | Loads `uikit-core` after the page is idle (dropdowns, modals, toggles). No icons or extra components |
| Backstage CSS | `apps/backstage/operations/public/vendor/uikit.css` (generated, minified) | Linked before `style.css`. Backstage loads **no UIkit JavaScript** |
| Gate | `npm run check:uikit`, `npm run test:uikit`, `npm run generate -- --check` | CI fails when the generated CSS is stale or a rule below is broken |

Rules the build enforces:

- **Tokens only.** The theme has no literal colours. The one exception is the
  data-URI icons (select arrow, checkbox tick), which cannot read CSS variables.
  UIkit's Sass colour functions (`lighten`, `darken`, `fade-out`, `mix`) are
  rewritten into `color-mix()` and `oklch()` so they work on variables. Light
  and dark themes therefore follow `html[data-theme]` with no second build.
- **One cascade layer.** Everything sits in `@layer uikit`. Any unlayered
  Openfund rule beats it without `!important`.
- **No element reset.** UIkit's rules for bare `h1`, `p`, `img`, `svg` and
  similar are removed. The Openfund base keeps typography exactly as before.
- **RTL.** Every directional rule has an `[dir=rtl]` pair. Persian pages need
  no `uk-*-rtl` classes.

## Components and roles

Use these classes in new pages and in any page you touch. Do not write a new
card, badge, button or input style in feature CSS.

### Buttons

| Role | Class | Use for |
|---|---|---|
| Primary | `uk-button uk-button-primary` | The one main action on a page or section (light fill on dark, dark fill on light) |
| Secondary | `uk-button uk-button-secondary` | Brand product actions in mint (guide steps, "open the product") |
| Default | `uk-button uk-button-default` | Outline buttons: cancel, back, secondary actions |
| Danger | `uk-button uk-button-danger` | Remove, withdraw, revoke |
| Text | `uk-button uk-button-text` | Inline actions inside text |
| Close | `uk-close` | Close and clear buttons (×) on dialogs, drawers, notices and search fields |
| Icon | `uk-icon-button` | Icon-only actions: copy, refresh, previous/next month |

Add `uk-button-small` for dense rows and `uk-width-1-1` for full width.
Every button is at least 44 px tall; small buttons are 34 px, and 44 px again on
touch screens. Existing `button` classes stay next to the UIkit classes as hooks
for page-specific spacing only.

### Surfaces and status

- **Card:** `uk-card uk-card-default uk-card-body`. Add `uk-card-hover` when the
  whole card is a link, and `uk-card-small` for dense panels.
- **Label:** `uk-label`, with `uk-label-success`, `uk-label-warning` or
  `uk-label-danger`. Labels are a tint of `currentColor`, so a feature can
  recolour a label by setting `color` on it.
- **Alert:** `uk-alert` plus `uk-alert-primary`, `uk-alert-success`,
  `uk-alert-warning` or `uk-alert-danger` for notices that the reader must see.
- **Small print:** `uk-text-meta` for notes, footnotes and table captions.
- **Table:** `uk-table uk-table-divider`, plus `uk-table-small` and
  `uk-table-hover` for data tables.

### Forms

- `uk-input`, `uk-select`, `uk-textarea`, `uk-checkbox`, `uk-radio`, `uk-range`.
- Layout with `uk-form-stacked` and `uk-form-label`, or the page's own grid.
- Do **not** put `uk-input` on an input that sits inside a styled wrapper
  (search fields, drop zones, card pickers with hidden radios). The wrapper owns
  the border there.

### Tabs

`.of-tabs` is an ARIA tablist: a container with `role="tablist"` and direct
`button[role=tab]` children with `aria-selected`. Add `.of-tabs-segmented` for
the segmented look (checkout). Tabs are React state, not UIkit JS.

### Header

The website header is a UIkit navbar: `uk-navbar uk-navbar-container
uk-navbar-transparent` on the `<nav>`, `uk-navbar-nav` on the link row and
`uk-navbar-item` on the action group. Search and the product launcher are
`uk-icon-button`. One height token, `--hc-h` in
`src/styles/header-controls.css` (36 px, 40 px on phones), sizes every nav
link, dropdown trigger and control; `$navbar-nav-item-height` in the theme
matches it. On the gateway (`/:locale/home`) the menu is the four products
(`productNavItems()` in `features/information/navigation.ts`), on desktop and
in the phone drawer.

### Page grammar

| Class | Use |
|---|---|
| `.of-eyebrow` | Small mint label above a title |
| `.of-page-title` | The page `h1` |
| `.of-lead` | The intro paragraph under the title |
| `.of-section-title` | Section `h2` |
| `.of-num` | Numbers in text (tabular, isolated LTR inside Persian) |
| `.of-stat` | A big number with a caption |

Layout uses UIkit: `uk-container` (1240 px, 16/24/40 px padding), `uk-grid`,
`uk-child-width-*`, `uk-flex`, `uk-margin-*` and `uk-width-*`.

## A new page

```tsx
<section className="uk-section">
  <div className="uk-container">
    <p className="of-eyebrow">{t('page.eyebrow')}</p>
    <h1 className="of-page-title">{t('page.title')}</h1>
    <p className="of-lead">{t('page.lead')}</p>

    <div className="uk-grid-small uk-child-width-1-2@m" data-uk-grid>
      <div>
        <div className="uk-card uk-card-default uk-card-body">
          <span className="uk-label uk-label-success">{t('page.live')}</span>
          <p className="uk-text-meta">{t('page.note')}</p>
          <button className="uk-button uk-button-primary" type="button">{t('page.cta')}</button>
        </div>
      </div>
    </div>
  </div>
</section>
```

Feature CSS for a page holds layout and the things UIkit has no component for.
It does not restyle UIkit components.

## Brand components

A few components are Openfund's own design and stay as they are. They are
listed in `BRAND_COMPONENTS` in `apps/web-react/test/uikit.test.mjs`:
`community-button`, `co-dept-select`, `glossary-letter-badge`, `mk-card`,
`mega-badge`, `of-search-field`, `of-language-select`, `rk-chip`, `of-dn-pill`.
Adding one needs a reason in the pull request.

`npm run test:uikit` checks every button, field, select and table on the site
(not only the terminal). Besides the components above, these controls are
Openfund's own and are named in that test: the wallet chips and wallet list,
heatmap and market tiles, the guide play button and step dots, the home sound
toggle, the search trigger, the drawer theme and accordion controls,
disclosure toggles (`aria-expanded` with `aria-controls`), screen-reader-only
tables and the Directus editor chrome in `src/cms/`.

## Backstage

`kit(node)` in `apps/backstage/operations/public/app.js` adds UIkit classes
when `el()` builds a node, so every Backstage screen gets them in one place:

| Element | Classes |
|---|---|
| `button` | `uk-button` plus `uk-button-primary`, or `-secondary`, `-danger`, `-default` from the old class |
| `input` | `uk-input`, `uk-checkbox`, `uk-radio` or `uk-range` by type |
| `select`, `textarea` | `uk-select`, `uk-textarea` |
| `table` | `uk-table uk-table-divider uk-table-small uk-table-hover` |
| `.panel` | `uk-card uk-card-default` |
| `.badge` | `uk-label` |

Backstage `style.css` defines the same `--ds-*` tokens as the website for dark
and light, so the admin console uses the site palette. Backstage is CSS-only on
purpose: the admin console keeps its script surface small.

## Changing the theme

1. Edit `src/styles/uikit/openfund.scss` (variables first, then hooks placed
   after the `uikit/mixins-theme` import).
2. Run `npm run build:uikit` in `apps/web-react` and commit both generated files.
3. Run `npm run test:uikit`.
4. Upgrading UIkit: change the exact pin, rebuild, and update the entry in
   `docs/integrations/upstream-registry.json`.

## Terminal

The terminal uses the same classes and sizes as the website (ADR 0082). Its
element defaults sit in `@layer base` in `src/features/terminal/terminal.css`,
so a control with a UIkit class takes the UIkit look. Panels are
`uk-card uk-card-default uk-card-body` (plus `uk-card-hover` on account cards),
errors are `uk-alert uk-alert-danger`, status tags are `uk-label`, tables are
`uk-table uk-table-divider uk-table-small uk-table-hover`. Tab-like controls
(segmented ranges, journal navigation, calendar day cells, plan size pickers,
`role=tab`/`role=radio`) keep their own rules. `npm run test:uikit` checks
that every other button, field, select and table in `src/features/terminal`
carries a UIkit class.

The trading workspace frame links the same built `uikit.css` (layer order
`openfund-reset, base, uikit, vela`) and `workspace.css` maps the terminal
palette onto the `--ds-*` tokens. Order fields are `uk-input uk-form-small`,
account tables are `uk-table`, dialog and row actions are `uk-button`
(`uk-button-small` in table rows, `uk-button-danger` for cancel). Every other
frame control is UIkit as well: tab strips are `uk-button-text`, Long/Short and
quick-trade Buy/Sell are `uk-button-default`, segmented order controls and
chips (order type, leverage presets, size mode, percentages, market
categories, funding ranges, phone view switcher) are
`uk-button uk-button-default uk-button-small`, sliders are `uk-range`, selects
are `uk-select uk-form-small`. A zero-specificity `:where()` rule in
`workspace.css` keeps the frame's compact metrics, so the control rules in
`terminal.css` still decide borders, padding and the selected state. Legacy
code that rewrites `className` must keep the UIkit classes. `npm run
test:uikit` fails on any frame control without one; only the hidden legacy top
bar and the position overlay handles drawn on the Vela chart stay outside.
