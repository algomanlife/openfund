# OPS O3 — Keyboard navigation and focus

Main inspected before changes: `a97f6f963cd4d1489e0449e96c436fa68674834c`.
The responsive matrix already runs axe (contrast, names, roles) on every page,
but nothing drove the purchase and account pages with the keyboard alone.

## What is checked

`e2e/test-keyboard-focus.cjs` (`npm run test:browser:keyboard`, CI step
*Keyboard focus order, indicators and dialog focus return* in the `pages-2`
backend part) opens `/en/checkout`, `/fa/checkout`, `/en/challenges`,
`/en/prop/dashboard` and `/en/prop/purchases` at 1366×900 and:

1. Presses Tab up to 200 times, stopping when focus returns to the first stop.
   Every stop must be visible, have an accessible name, and show a focus
   indicator (a non-zero outline or a box-shadow while focused).
2. Compares the stops with every visible, focusable element on the page. A
   radio group counts as one stop. Elements inside `inert`, `aria-hidden` or a
   closed `<details>` are excluded, because the browser skips them until they
   are opened. Any element that Tab never reaches fails the check, so a trap or
   a skipped control is reported.
3. Opens the header menu (`.openfund-header .menu`) with Enter, closes it with
   Escape and requires focus back on the menu button.
4. Opens the site search from its trigger with the keyboard, requires focus
   inside the dialog and `aria-expanded="true"` on the trigger, closes with
   Escape and requires focus back on the trigger and `aria-expanded="false"`.

## Defect found and fixed

- The search triggers had `aria-haspopup="dialog"` but no `aria-expanded`, so a
  screen reader could not tell whether the search dialog was open.
  `SiteSearch.tsx` now sets `aria-expanded` on both the static header triggers
  and the terminal header's React trigger, and keeps it in sync with the
  dialog.

The first run also reported the checkout *Rulebook* link as unreachable. It sits
inside the collapsed *More conditions* `<details>`, so the browser correctly
skips it until the disclosure is opened. This was a test error, not a product
defect; the test now excludes content of closed `<details>`.

## Result (local, built app on a disposable database)

| Page | Tab stops | Result |
| --- | --- | --- |
| `/en/checkout` | 58 | pass |
| `/fa/checkout` | 60 | pass |
| `/en/challenges` | 83 | pass |
| `/en/prop/dashboard` | 8 | pass |
| `/en/prop/purchases` | 10 | pass |

Command: `TEST_FRONTEND_URL=http://127.0.0.1:8301 node e2e/test-keyboard-focus.cjs`,
exit 0, "keyboard focus: all checks passed".

## Not verified

- The dashboard and purchases pages were checked signed out (the wallet sign-in
  gate). Signed-in account states need a wallet session and are not covered.
- Wallet modals (RainbowKit) are third-party and not checked here.
- No screen-reader run (VoiceOver/NVDA); the checks are DOM-level.
- Mobile widths: the drawer's keyboard behaviour is covered by the responsive
  matrix, not by this test.
