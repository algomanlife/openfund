# Bilingual product screenshot acceptance

This matrix records required work, not completed captures. Preserve the existing
README and screenshot history. A completed row needs genuine captures of the
current reviewed source/build in both English and Persian.

## Required coverage

State at v0.9.4 (`4c54371`, 2026-12-03). "Captured" means en and fa at 1440
and 390 px in dark and light from the released build (the official archive run
with `npm run release:local`, or the production deployment at the same commit
for anonymous public pages), recorded under `docs/assets/screenshots/v0.9.4/`
with provenance in `manifest.json` (`v094Gallery`).

Partial refresh at v0.18.0 (`4cf47ce`, 2026-12-30): 35 anonymous, read-only
captures of the production deployment under `docs/assets/screenshots/v0.18.0/`
(`v0180Gallery`), each in the one language, theme and size that the README
uses. It does not complete the full matrix of any row below.

| Surface | English | Persian | Required visible state |
| --- | --- | --- | --- |
| Website — gateway | Captured v0.9.4 | Captured v0.9.4 (+ ar) | Homepage gateway hero and actions; desktop and mobile |
| Website — challenges | Captured v0.9.4 | Captured v0.9.4 (+ ar) | Challenge catalog; Dastkhat and Dastkhat Arabic typography |
| Prop terminal | Captured v0.9.4 | Captured v0.9.4 | Loaded Open Oracle chart, virtual order book, order ticket with the leverage ruler |
| Plan cards (Prop dashboard) | Captured v0.9.4 | Captured v0.9.4 | Standard, One-phase and Instant cards with prices per size, Free Trial and Buy; disposable test wallet, no account |
| RTL news calendar | Captured v0.9.4 (production) | Captured v0.9.4 (production) | Automatic Forex Factory feed with its source line; RTL columns and impact pills |
| Open Oracle heatmap | Captured v0.9.4 | Captured v0.9.4 | Live Open Oracle tiles, colour legend and grouping; no venue branding |
| Trade Radar | Captured v0.9.4 | Captured v0.9.4 | Live Hyperliquid trades; the 390 px captures show the tab-strip defect fixed after the release |
| Council NFT | Hero captured v0.18.0 (light, 1440) | Hero captured v0.18.0 (dark, 1440) | Page hero with the not-on-sale state; no price, artwork or sale claimed |
| Smart contracts (trust) | Captured v0.9.4 (production) | Captured v0.9.4 (production) | OPS S1 network badge, deployed testnet certificate and ledger addresses, recording state |
| Certificate verification (trust) | Form captured v0.9.4 | Form captured v0.9.4 | Still required: a lookup of a clearly labelled test record |
| Perpetual | Not captured | Not captured | Hidden from users and read-only in the code; no user-facing capture is required while it stays hidden |
| Chart layout | Pending fresh capture | Pending fresh capture | Chart-only view, Quick Trade and preserved chart state |
| Open Algo V5 | Chart captured v0.18.0 (dark, 1440); settings pending | Pending fresh capture | Indicator computed on real candles; legend/settings and visible output; retired dashboard absent |
| Price Action Concepts | Chart captured v0.18.0 (dark, 1440); settings pending | Pending fresh capture | Computed structure/levels; selected interval and input context |
| Smart Money Concepts | Chart captured v0.18.0 (dark, 1440); settings pending | Pending fresh capture | Computed structure/gaps; selected interval and input context |
| Indicator catalog/settings | Pending fresh capture | Pending fresh capture | Three sources selectable and their actual input dialogs |
| Footprint | Pending fresh capture | Pending fresh capture | Nonempty executed-trade rows on Open Oracle candles, Bid/Ask Ladder plus additional modes and source labels |
| Portfolio | Pending fresh capture | Pending fresh capture | Owned disposable account with genuine recorded test activity |
| Journal/analytics | Pending fresh capture | Pending fresh capture | Metrics, trade review, calendar and notes; simulated/test records labelled |
| Tools | Index captured v0.18.0 (light, 1440) | Pending fresh capture | Index plus working calculators with illustrative input/output labels |
| Learning | Pending fresh capture | Index captured v0.18.0 (dark, 1440) | Learning path, lesson and glossary |
| Checkout and purchases | Pending fresh capture | Pending fresh capture | Current Openfund Pay methods, coupon and recovery/status UI; no real transfer |
| Certificates | Pending fresh capture | Pending fresh capture | Purchase/completion/payout previews using clearly identified test records |
| Economy/transparency | Pending fresh capture | Pending fresh capture | Real available/unavailable state and source/time; no invented totals |
| Backstage | Pending fresh capture | Sign-in captured v0.18.0; signed-in views pending | Disposable owner on v0.9.4: overview, coupons, payment investigation, payout/risk/content views |
| Open Trade 0.0.4 | Pending fresh capture | Pending fresh capture | Packaged 0.0.4 build identity, startup, product selector, chart layouts, settings and Open Oracle prices |

Curated README images must come from the latest official release
(`check-readme.mjs` drift guard); Backstage, Open Trade and Footprint keep
their historical images, marked `historical` in `gallery.json`, until they are
re-captured.

## Capture and provenance rules

- Use the exact reviewed source SHA and record the platform/desktop version,
  release channel, official flag, environment and build identity.
- Capture actual rendered UI. Do not generate illustrations, edit prices,
  fabricate fills, patch balances or label fixture tape as live activity.
- Indicators must have computed contexts and visible output on genuine candles;
  a catalog row or loading canvas does not satisfy running-indicator coverage.
- Footprint must have nonempty real executed-trade rows and a fresh source
  state; do not present a flag/menu, empty layer or outage as working order flow.
- Use anonymous routes or disposable local accounts. Keep personal wallets,
  owner data, credentials and actual treasury operations out of the images.
- Private test records may demonstrate account workflows only when explicitly
  labelled as simulated test activity. No transfer or trade authorization is
  implied by a screenshot task.
- For each final file, record route, language, theme, viewport, source SHA,
  session class, data source, timestamp, SHA-256 and state in manifest.json.
- Visually inspect every capture for loaded content, text clipping, private
  data, readable controls and the intended language. Preserve RTL and LTR
  numeric isolation.
- Keep the original full README/gallery. Add or replace matching captures
  deliberately without removing product coverage.
- Existing historical images remain labelled by their recorded context.

## Available harnesses

- Pine runtime: `CHART_TEST_LIVE=1 TEST_FRONTEND_URL=... npm run test:browser:charts`.
  The existing script covers English Prop and Persian Perpetual; individual
  indicator/product/theme coverage must be extended or captured separately.
- Footprint: `TEST_FRONTEND_URL=... npm run test:browser:footprint` against
  a backend with the feature enabled and real upstream order flow.
- Heatmap/Radar: `TEST_FRONTEND_URL=... npm run test:browser:heatmap-radar:live`.
  Use the script's documented environment contract; deterministic fixture
  captures are different evidence.
- Desktop: `npm --prefix apps/open-trade run test:desktop` on the packaged
  candidate with explicit build identity; follow its acceptance contract.
- General route, typography, account, certificate, checkout, Backstage and CMS
  suites are under `e2e/`.

## Historical: blocker observed in an earlier documentation session

Archived note (before v0.9.4): the shell execution service and browser runtime
failed to start with a missing-runtime error, so no screenshot was captured in
that session. The v0.9.4 captures above supersede it for the surfaces they cover.
