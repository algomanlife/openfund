# Footer logos, platform orbs and Open Oracle sources

Branch `agent/claude/partner-logos-oracle-sources`, based on `main`. Unreleased
and not deployed. The captures come from a local production build (`npm run build:web`)
served by the backend on test port 8096 with a disposable database. They
use live public responses, no request fixtures and no connected wallet.

## Scope

| Task | Result |
| --- | --- |
| No logo boxes | `.service-logo-slot` has no background or radius; logos only. |
| Light and dark logos | Each brand with separate official artwork ships both files, and the theme picks one: Vela, Render, Reown, Arbitrum, Hyperliquid and Lighter. Gains, GMX and Bitpin each publish one colour mark, used on both themes. Forex Factory keeps the owner-supplied logo (see provenance). |
| Hyperliquid restored | Back in the footer after Bitpin, with its original description. |
| Lighter added | New footer credit after Hyperliquid ("Market data"). |
| Grid | 10 credits: one row on desktop, 5 + 5 on tablets, 2 per row on phones. |
| Platform orbs | dYdX (purple) and Lighter (silver) glass orbs join Gains, Hyperliquid and GMX, with the same orbit motion. Reduced motion stays static. |
| Open Oracle | dYdX and Lighter price sources and GAACP-v2 (`MULTI_SOURCE`), see [ADR 0080](../../decisions/0080-dydx-and-lighter-price-sources.md). |

Asset sources are recorded in
[Public-brand-assets.txt](../../../apps/web-react/public/assets/notices/Public-brand-assets.txt).

## Captures

| File | View |
| --- | --- |
| [footer-dark-fa.jpg](captures/footer-dark-fa.jpg) | `/fa/challenges` footer, dark theme, 1024 px |
| [footer-light-fa.jpg](captures/footer-light-fa.jpg) | Same footer, light theme |
| [platform-orbs-dark-fa.png](captures/platform-orbs-dark-fa.png) | The five platform orbs, dark theme |
| [platform-mobile-fa.jpg](captures/platform-mobile-fa.jpg) | Platform flow at 375 px |
