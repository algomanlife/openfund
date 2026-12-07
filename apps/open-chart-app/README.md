# Open Chart desktop app

Open Chart by Openfund as a desktop app for macOS, Windows and Linux. The app
is one window that shows the site's Open Chart page
(`https://openfi.cloud/<locale>/openchart`), so everything on the web version
is in the app: symbol tabs and search, any timeframe, multi-chart layouts,
indicators and drawings. Trading will be added later.

There is no sign-up. Connecting a wallet (WalletConnect: scan the QR code or
open a desktop wallet) and signing in saves the user's tabs, timeframes,
layouts, indicators and drawings to their Openfund account, as on the web.
Browser-extension wallets are not available inside Electron.

## Development

Use Node 26.

```sh
npm ci --prefix apps/open-chart-app
npm test --prefix apps/open-chart-app
npm run dev --prefix apps/open-chart-app
```

`OPEN_CHART_URL` points the app at another site origin, for example a local
frontend: `OPEN_CHART_URL=http://localhost:5180 npm run dev`. Only HTTPS
origins, or HTTP on loopback, are accepted.

## Installers

```sh
npm run package --prefix apps/open-chart-app
```

`npm run package` renders the app icon from the Open Chart product mark
(`apps/web-react/public/assets/products/open-chart.svg`) and builds internal
unsigned installers for the current OS into `release/`, with
`SHA256SUMS.txt`: macOS DMG (arm64 and x64), Windows NSIS (x64), Linux
AppImage and deb (x64). The `Open Chart app` workflow
(`.github/workflows/open-chart-app.yml`) runs the tests and builds the
installers on each OS as workflow artifacts. Nothing is signed or published:
macOS and Windows warn on first launch until owner signing credentials
(Apple Developer ID with notarization, Windows Authenticode) are configured.

## Security

- The window runs sandboxed with context isolation, no Node access, no
  preload script and no webviews.
- Only Open Chart pages of the configured origin open in the window; other
  https links open in the system browser; every other scheme is refused
  (`electron/policy.cjs`, tested by `tests/policy.test.mjs`).
- Device permissions (camera, microphone, location, notifications, USB…) are
  refused; only writing to the clipboard is allowed.
- The app stores no credential itself; the site's session cookie lives in the
  app's browser session, as in a browser.
