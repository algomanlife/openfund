# Page titles

Every page has its own browser-tab title, in every locale, with one structure:

```text
[⏸ ]<symbol> <price> · <item> · <page name> | <brand>
```

| Part | Shown on | Source |
| :--- | :--- | :--- |
| `<symbol> <price>` | Terminal trading page and Open Chart | The open market and its live price, reported by the chart or terminal document |
| `<item>` | Per-item pages: lesson, learning path, glossary term, tool, FAQ question, proposal, search | The page's own record (`item` of `InformationShell`) |
| `<page name>` | Every page | `apps/web-react/src/titles/pageNames.ts` |
| `<brand>` | Every page | `Openfund`, or `Openfund Prop` / `Openfund Perpetual` inside a terminal |

Examples: `Markets | Openfund`, `Funding rates · Lesson | Openfund`,
`BTC/USD 48,022.2 · Trading | Openfund Prop`, `404 · This page fell into a black hole | Openfund`.

Home, the campaign page and the whitepaper keep a complete search title of their
own (`VERBATIM`). A title that an editor publishes for Home or the whitepaper in
Directus is used as written.

## Add a page

1. Register the route in `apps/web-react/src/cms/editorialRoutes.ts` with its own `view`.
2. Add that `view` to `PAGE_NAMES` in `apps/web-react/src/titles/pageNames.ts`, in all eight locales and without the brand. A redirect goes to `REDIRECT_VIEWS` instead.
3. On a per-item page, pass `item` to `InformationShell` (or call `usePageTitle({ item })`).
4. Run `npm run titles:write` and commit `apps/backend/page-titles.json`.

The type check fails for a route without a name or a name without a locale. Never
write `document.title` in a page: `titles/documentTitle.ts` is its only writer, and
a test enforces that.

## How it works

- `AppFrame` sets the title from the address on every navigation, so a page that
  adds nothing still has its own title and nothing of the previous page stays.
- The server writes the same title into the HTML (`apps/backend/site-pages.js`),
  from the generated `page-titles.json`. On a per-item page it writes the page
  name; the item appears when the page runs.
- The terminal (`legacy/terminal.js`) and Open Chart (`legacy/open-chart.js`) call
  `parent.__ofLiveQuote({ symbol, price, live })` on each tick of the open market.
  A new symbol shows at once; prices change at most once a second. Ticks are
  reported without animation frames or timers, so a background tab stays current.
- `⏸` marks a price that has stopped updating: a stale feed, a lost connection or
  a closed market. It is never shown as a live price.
- Error pages take their text and title from `apps/backend/errors.js`, in eight locales.
- Backstage shows `<section> | Openfund Backstage`. The Open Trade app shows
  `<symbol> <price> | Open Trade`.

## Checks

| Command | Guards |
| :--- | :--- |
| `npm --prefix apps/web-react run test:content` | A name per route and locale, the structure, navigation, price throttling, a single writer, an up-to-date server file |
| `node --test apps/backend/test/site-pages.test.mjs` | Server titles, distinct per page and locale; error pages in eight locales |
| `npm run test:browser:page-titles` | The built site: navigation, live prices, symbol tabs, server and page agreement, 404 pages |
