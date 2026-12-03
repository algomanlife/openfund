# OPS P1 — main bundle size

Main inspected: `2398736dba6f8385cbc4842b879166c5f7136c76`. Measured with a one-off Vite build that reports the
modules in the entry chunk (same `vite.config.ts`; reporting plugin and output
outside the repository).

## Before and after (entry chunk `assets/index-*.js`)

| | Raw | Gzip |
| --- | --- | --- |
| Before | 2,644,682 B | 758,061 B |
| After | 1,490,750 B | 458,577 B |
| Change | −43.6 % | −39.5 % |

What left the entry: 27 route pages that `main.tsx` imported statically
(terminal 243 KB, purchase 155 KB, governance 99 KB, company 83 KB, economy
76 KB, developers, rulebook, partners, applications, transparency, inbox,
campaign …) now load with their route, and the 232 KB retired-copy table
(`src/cms/retiredCopy.ts`) loads with the first CMS response.

The CheckoutPage ineffective-dynamic-import warning is gone (it was imported
statically by `main.tsx` and dynamically by `TrialActivation`). The
`useOpenfundSession` dynamic import in `labsStatus.ts` stays on purpose: a
static import would pull the session and React into `navigation.ts`'s module
graph (the navigation tests bundle that module on its own); the warning is
harmless.

## What remains in the entry (top)

react-dom 524 KB, viem 367 KB, RainbowKit 308 KB, react-router 208 KB,
i18n messages 122 KB, ox 74 KB, wagmi core 64 KB, TanStack query 63 KB. About
0.9 MB is the wallet stack under `WalletProvider`/`SessionProvider`, which wrap
the whole app. Deferring it changes sign-in and reconnect behaviour and belongs
with the C1 upgrade and the C6 review, not here.

## Verification

- `npm run test:web` → pass (two source-text assertions that matched the
  unwrapped `<SharedTradingTerminal />` now also accept the `Suspense` wrapper;
  the route order they check is unchanged).
- `npm run typecheck`, `test:content-registry` 21, `generate --check`,
  `scripts/ci/check-cycles.mjs` (0 cycles) → pass.
- Real build served by the backend, Chromium: `/en/home`, `/en/markets`,
  `/en/rulebook`, `/en/governance`, `/en/checkout`, `/fa/about`, `/en/developers`,
  `/en/apps`, `/en/prop/dashboard`, `/en/prop/trade` → 200, content rendered, no
  page errors.

## Follow-up: styles that came only with a page

CI (Linux fonts) found a 43 px horizontal overflow on `/en/search` at 360 px.
The shared `.sr-only` utility was defined only in page stylesheets
(applications, migration, purchase), which used to sit in the entry CSS. With
lazy routes, `/search` loaded none of them, so its visually-hidden label took
252 px and squeezed the input to 10 px (on main it is 272 px). The utility now
lives in the always-loaded `styles/design-system.css`. After the fix, the
search page at 360 px has no overflow even with a wider forced font, and
`test-site-search.cjs` passes 31/31 locally.
