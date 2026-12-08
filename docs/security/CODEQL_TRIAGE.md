# CodeQL triage (issue #353)

Each open CodeQL alert, the decision taken on it and the reason. No rule is
disabled globally and no query suite is changed. Ten alerts were dismissed one by
one in the Security tab, with the reason below as the dismissal comment, so
they reopen if the code changes.

Triage date: 2026-12-07, at `main` `5dd7817`. Source:
`gh api repos/algomanlife/openfund/code-scanning/alerts?state=open` (13 open).
The earlier alerts #1, #5 and #9 named in #353 were already closed when this
triage was made.

## Context

- `vendor/vela` is a byte-identical copy of LuxAlgo Vela v0.10.19 plus two
  registered patches (`infra/upstream/vendor-manifest.json`,
  `infra/upstream/patches.json`). The chart that ships is built from the npm
  package `@luxalgo/vela` of the same version. Editing `vendor/vela` would
  break the vendor checksum and would not change the code that ships, so a
  Vela fix has to come from upstream.
- `vendor/gains-sdk` is a byte-identical source copy that nothing imports,
  builds or ships ([upstream registry](../integrations/UPSTREAM_REGISTRY.md#gains-network-sdk-gainsnetworksdk)).

## Decisions

| Alert | Rule | Location | Decision | Reason |
| --- | --- | --- | --- | --- |
| #133 | js/server-side-unvalidated-url-redirection | `apps/backend/server.js` (`/react` redirect) | Dismissed: false positive | The target is always `'/'` followed by the request's query string. The query starts with `?`, so the target can never begin with `//` or a scheme: it is always this origin. Live (2026-12-07): `GET https://openfi.cloud/react?x=1` → 308 `https://openfi.cloud/?x=1`; `/react?//evil.example` → 308 `https://openfi.cloud/?//evil.example` |
| #4 | js/polynomial-redos | `vendor/vela/test/locale-packs.test.ts` | Dismissed: used in tests | Upstream unit test; never shipped or run on input from users |
| #20, #21 | js/incomplete-url-substring-sanitization | `vendor/vela/test/binance-provider.test.ts` | Dismissed: used in tests | Upstream test assertions on fixed URLs, not a sanitizer |
| #80 | js/prototype-polluting-assignment | `vendor/vela/packages/vela-ui/stylelint/lint.mjs` | Dismissed: used in tests | Upstream lint tooling. Keys are repository file paths and stylelint rule names; never run by Openfund and never shipped |
| #14, #15, #16 | js/prototype-polluting-assignment | `vendor/gains-sdk/src/trade/fees/fundingFees/converter.ts` | Dismissed: won't fix | Not imported, built or shipped (upstream registry: "Used by the running application: no"). Indexes are numeric contract indexes |
| #17, #18 | js/html-constructed-from-input | `vendor/vela/src/renderers/native/drawings/DrawingToolbar.ts` | Dismissed: false positive | The SVG strings come from Vela's built-in icon constants and the embedder's tool registry (`opts.iconSvg`, `tool.icon`). Openfund passes only its own constant icons there; no user or network data reaches them |
| #2 | js/polynomial-redos | `vendor/vela/src/renderers/native/chrome/settings-visibility.ts` | **Kept open**: accepted risk, upstream | `.replace(/^-+\|-+$/g, '')` is quadratic on a long run of `-`. The input is a settings label: built-in strings, or the title of the user's own Pine indicator input. The worst case is the user slowing their own tab. Fix belongs upstream (`/^-+/` and `/-+$/` as two anchored replaces) |
| #3 | js/polynomial-redos | `vendor/vela/src/renderers/native/drawings/DrawingPainter.ts` | **Kept open**: accepted risk, upstream | The rgba regex can backtrack on a long colour string. Colours come from the user's own drawing settings (local or their own wallet-saved layout). Self-only, fix upstream |
| #13 | js/prototype-pollution-utility | `vendor/vela/src/core/drawings/Drawing.ts` (`setByPath`) | **Kept open**: accepted risk, upstream | Paths come from Vela's schema-driven settings popup. A `__proto__` path would need a crafted patch in the user's own saved state; there is no sharing of layouts between users. Upstream fix: refuse `__proto__`, `constructor` and `prototype` keys |

## Follow-up (owner)

- #2, #3 and #13 were reported to LuxAlgo Vela by email
  (`security@velacharts.dev`, as `vendor/vela/SECURITY.md` asks) on
  2026-12-08 by the owner. Their repository has private vulnerability
  reporting off, and the policy asks for no public issue. Next: adopt the
  fixed release through `npm run update:vendor`, then close the three alerts.
- #166 (js/polynomial-redos, `vendor/vela/src/core/drawings/style.ts`, Vela 0.11.2) is the colour-alpha pattern of #3, moved upstream from `DrawingPainter.ts` into `isTransparentStrokeColor`. Same input (the user's own drawing colour), same accepted risk, covered by the 2026-12-08 upstream report; kept open with #2 and #13.
- Re-run this triage when CodeQL opens a new alert. Add a row here for every
  dismissal.
