# ADR 0081 — UIkit as the component framework for the website and Backstage

- Status: Requested by the owner (2026-12-08); implemented, not yet released or deployed.
- Amends: the opt-in primitives of the v0.6.5 shared foundation
  ([DESIGN_SYSTEM.md](../design/DESIGN_SYSTEM.md)). `.ds-card` and `.ds-chip`
  are retired.

## Context

The website had no shared component layer. Each feature wrote its own cards,
badges, buttons, inputs, notes and tabs: 15 card styles, 16 badge and
pill styles and more than 100 hand-styled buttons, with different radii,
borders, heights and hover states. New pages copied whichever page was
nearest. Backstage had a third set of styles and its own palette.

The owner asked for the website and Backstage to move onto
[UIkit](https://github.com/uikit/uikit) in one change, before more pages are
added. The constraints were to keep the current theme, colours and layout, to
break no page, and to leave the terminal and Open Chart out.

## Decision

1. **UIkit 3.25.32, MIT, pinned exactly.** It is tracked in the upstream
   registry. The licence ships as `public/assets/notices/UIkit-MIT.txt`.
2. **Themed through Sass, driven by our tokens.** `src/styles/uikit/openfund.scss`
   sets UIkit's variables to `var(--ds-*)`. The build
   (`scripts/build-uikit.mjs`) rewrites UIkit's Sass colour functions into
   `color-mix()` and `oklch()`, so a single stylesheet follows the light and
   dark themes. The theme has no literal colours outside data-URI icons.
3. **Openfund keeps control of the cascade.** The output is wrapped in
   `@layer uikit` and imported first. UIkit's bare-element reset is dropped at
   build time. `postcss-rtlcss` adds `[dir]` pairs for Persian. Before/after
   screenshots of 42 routes differ by at most 0.4 % from this layer alone.
4. **Components converted.** Feature cards, badges, notices, notes, tables,
   form controls, buttons and tabs now use UIkit classes, and their visual CSS
   was removed from the feature stylesheets. Page-specific layout stays in
   feature CSS. A short list of Openfund brand components stays as designed
   and is enforced by a test allowlist.
5. **Button roles.** Primary is the page call to action, secondary is the mint
   brand action, default is the outline button and danger is for removal.
   Every button is at least 44 px tall.
6. **Runtime.** The website lazy-loads `uikit-core` JavaScript after idle.
   Backstage loads the CSS only. `kit()` in `app.js` adds the classes when
   `el()` builds a node, and Backstage now uses the site's `--ds-*` tokens.
7. **Scope.** The terminal and Open Chart are excluded, with the news calendar
   and guide window that the terminal frame shares. A test fails if a `uk-`
   class appears there.
8. **Gates.** `npm run test:uikit` runs in CI. `npm run generate -- --check`
   fails on stale generated CSS. Backstage has its own UIkit test.

The rules for building pages are in [docs/design/UIKIT.md](../design/UIKIT.md).

## Consequences

- New pages are built from one documented set of components, and any page
  that is touched moves onto it.
- Most visual changes are small and intended: buttons, cards, labels and
  inputs now share one radius, border and height on every page.
- UIkit upgrades are a pin change, a rebuild and a review of the generated CSS
  diff.
- The terminal and Open Chart keep their own styles. Bringing them in later
  would need a separate decision.
- Every website page outside the terminal scope is on UIkit, including
  portfolio, purchase history, withdrawals, inbox and profile. The site
  header is a UIkit navbar with one control height.
