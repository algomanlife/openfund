<div align="center">

<img src="docs/assets/graphics/hero.svg" width="100%" alt="Openfund — A clearer way forward: the running products, the current release and the candidates" />

# Openfund

**A clearer way forward** — an open-development prop trading firm and trading technology platform.

[![Latest release](https://img.shields.io/github/v/release/algomanlife/openfund?label=release&color=82e7bd&labelColor=060808)](https://github.com/algomanlife/openfund/releases/latest)
[![Deployed version](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fopenfi.cloud%2Fversion&query=%24.version&label=deployed&color=82e7bd&labelColor=060808)](https://openfi.cloud/version)
[![CI](https://github.com/algomanlife/openfund/actions/workflows/ci.yml/badge.svg)](https://github.com/algomanlife/openfund/actions/workflows/ci.yml)
[![Security scans](https://github.com/algomanlife/openfund/actions/workflows/security.yml/badge.svg)](https://github.com/algomanlife/openfund/actions/workflows/security.yml)
[![Languages](https://img.shields.io/badge/languages-8-82e7bd?labelColor=060808)](#regions)
[![Regions](https://img.shields.io/badge/regions-GLOBAL-82e7bd?labelColor=060808)](#regions)
[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-82e7bd?labelColor=060808)](LICENSE)

[**Website**](https://openfi.cloud) · [Documentation](docs/README.md) · [Live status](docs/status/README.md) · [Roadmap](ROADMAP.md) · [Changelog](CHANGELOG.md) · [Security](SECURITY.md)

</div>

<a name="overview"></a>

## <img src="docs/assets/readme/icons/compass.svg" width="30" height="30" alt="compass icon" /> Project overview

Openfund is an open-development prop trading firm and trading technology
platform: simulated trading evaluations, funded programs, trader rewards and
published financial transparency, built in a public repository so every rule
can be checked. Start with the [documentation index](docs/README.md).

<!-- stats -->

<img src="docs/assets/readme/stats.svg" width="100%" alt="Openfund at a glance: latest release, products, capability groups, languages, regions, apps and packages" />

<!-- /stats -->

- **Prop trading evaluation.** Traders buy a challenge, trade a simulated
  account under published rules, and the server — never the browser —
  evaluates every rule from a frozen snapshot.
- **One professional terminal.** Prop accounts trade in one workspace: Vela
  charts with three Openfund Pine indicators that signal on closed candles
  only, order panel with risk preview,
  positions, portfolio and a trade journal, with a searchable settings panel,
  six themes and a favorites strip. Perpetual is inactive: hidden from users
  and read-only in the code.
- **Our own prices: Open Oracle.** Openfund aggregates Gains, Hyperliquid,
  GMX, dYdX and Lighter into one composite price per market and executes the demo only on
  fresh prices whose sources agree; the website and terminal read prices,
  the market catalog, candles and the virtual order book from their own
  origin ([ADR 0059](docs/decisions/0059-open-oracle-pricing-service.md)).
- **Wallet identity, no KYC.** One explicit wallet picker for browser wallets
  and, with WalletConnect, mobile wallets by QR code; sign-in is a single
  signed message, never a transaction. The wallet owner is the account owner:
  Openfund asks for no identity documents
  ([ADR 0065](docs/decisions/0065-no-kyc-terms-and-privacy.md)).
- **Read-only market intelligence.** Trade Radar, the Market Heatmap and Hybrid
  Footprint read public market data and never touch orders or accounts.
- **Transparency.** Rules, prices, the revenue model, partner commissions and
  governance limits are published; economic figures come only from
  operational records.
- **Council by NFT.** Only Council NFT holders can enter the council, and only
  a wallet holding one of the ten council passes can vote. This is a published
  rule, not a running feature: nothing is on sale, and the ownership check is
  not built yet ([ADR 0092](docs/decisions/0092-council-nft.md)).

Openfund is early-stage. Nothing here claims revenue, user numbers, funding,
partnerships or regulatory approval.

**Jump to**

<!-- toc -->

<table>
<tr><td><a href="#overview"><img src="docs/assets/readme/icons/compass.svg" width="18" height="18" alt="compass icon" />&nbsp;Project overview</a></td><td><a href="#ecosystem"><img src="docs/assets/readme/icons/apps.svg" width="18" height="18" alt="apps icon" />&nbsp;Product ecosystem</a></td><td><a href="#features"><img src="docs/assets/readme/icons/sparkles.svg" width="18" height="18" alt="sparkles icon" />&nbsp;Features</a></td></tr>
<tr><td><a href="#regions"><img src="docs/assets/readme/icons/globe.svg" width="18" height="18" alt="globe icon" />&nbsp;Languages and regions</a></td><td><a href="#status"><img src="docs/assets/readme/icons/pulse.svg" width="18" height="18" alt="pulse icon" />&nbsp;Feature status</a></td><td><a href="#gallery"><img src="docs/assets/readme/icons/photo.svg" width="18" height="18" alt="photo icon" />&nbsp;Product gallery</a></td></tr>
<tr><td><a href="#business"><img src="docs/assets/readme/icons/coins.svg" width="18" height="18" alt="coins icon" />&nbsp;Business model</a></td><td><a href="#architecture"><img src="docs/assets/readme/icons/topology.svg" width="18" height="18" alt="topology icon" />&nbsp;Technical architecture</a></td><td><a href="#structure"><img src="docs/assets/readme/icons/folder.svg" width="18" height="18" alt="folder icon" />&nbsp;Repository structure</a></td></tr>
<tr><td><a href="#stack"><img src="docs/assets/readme/icons/layers.svg" width="18" height="18" alt="layers icon" />&nbsp;Technology stack</a></td><td><a href="#development"><img src="docs/assets/readme/icons/terminal.svg" width="18" height="18" alt="terminal icon" />&nbsp;Development workflow</a></td><td><a href="#releases"><img src="docs/assets/readme/icons/tag.svg" width="18" height="18" alt="tag icon" />&nbsp;Versioning and releases</a></td></tr>
<tr><td><a href="#roadmap"><img src="docs/assets/readme/icons/route.svg" width="18" height="18" alt="route icon" />&nbsp;Roadmap</a></td><td><a href="#security"><img src="docs/assets/readme/icons/shield.svg" width="18" height="18" alt="shield icon" />&nbsp;Security</a></td><td><a href="#docs"><img src="docs/assets/readme/icons/book.svg" width="18" height="18" alt="book icon" />&nbsp;Documentation map</a></td></tr>
<tr><td><a href="#license"><img src="docs/assets/readme/icons/license.svg" width="18" height="18" alt="license icon" />&nbsp;License</a></td><td><a href="#retired"><img src="docs/assets/readme/icons/archive.svg" width="18" height="18" alt="archive icon" />&nbsp;Retired and no longer used</a></td><td><a href="#contributing"><img src="docs/assets/readme/icons/users.svg" width="18" height="18" alt="users icon" />&nbsp;Contributing</a></td></tr>
</table>

<!-- /toc -->

<a name="ecosystem"></a>

## <img src="docs/assets/readme/icons/apps.svg" width="30" height="30" alt="apps icon" /> Product ecosystem

Every product shares one wallet identity and one backend, while Prop and the
hidden, read-only Perpetual product keep separate accounts, orders and
financial records. Each card
links to the document that owns its detail; the full walk-through is the
[platform tour](docs/product/PLATFORM_TOUR.md).

The **Open product family** sits beside the logo in the site header: a
switcher lists [Open Bot](https://openfi.cloud/en/open-bot) (alert routing to
your own DEX accounts, live as a candidate at bot.openfi.cloud),
[Open Trade](https://openfi.cloud/en/apps) (the desktop app) and
[Open Chart](https://openfi.cloud/en/openchart) (the Openfund chart with symbol
tabs, free and without sign-up). Open Bot and Open Trade
open their landing pages on openfi.cloud, which link to the product itself. Under the logo and slogan, the header names the
version and commit that are deployed (read from `/version`), since a deploy
can be later than the latest release.

<!-- products -->

<p align="center">
<img src="docs/assets/graphics/ecosystem.svg" width="100%" alt="Openfund ecosystem: 11 products grouped by state" />
</p>

<p align="center">
<a href="https://openfi.cloud"><img src="docs/assets/readme/products/website.svg" width="49%" alt="Website — Challenges, markets, rulebook, economy, governance and learning in eight languages." /></a>
<a href="docs/trading/TERMINAL.md"><img src="docs/assets/readme/products/terminal.svg" width="49%" alt="Web Terminal — One trading workspace for Prop accounts; Perpetual is inactive and hidden from users." /></a>
<a href="docs/integrations/HYPERLIQUID_RADAR.md"><img src="docs/assets/readme/products/intelligence.svg" width="49%" alt="Market intelligence — Trade Radar, Market Heatmap and Hybrid Footprint built on public market data." /></a>
<a href="docs/website/WEBSITE_EXPANSION.md"><img src="docs/assets/readme/products/tools.svg" width="49%" alt="Tools Center — Ten browser-side calculators for sizing, risk, funding and journal review." /></a>
<a href="apps/open-trade/README.md"><img src="docs/assets/readme/products/open-trade.svg" width="49%" alt="Open Trade — Lightweight Electron desktop workspace with one to four independent Vela charts." /></a>
<a href="https://bot.openfi.cloud"><img src="docs/assets/readme/products/open-bot.svg" width="49%" alt="Open Bot — Self-hosted alert router: TradingView and Openfund chart alerts to your own DEX accounts." /></a>
<a href="https://openfi.cloud/en/openchart"><img src="docs/assets/readme/products/open-chart.svg" width="49%" alt="Open Chart — The Openfund chart as its own product: symbol tabs, no sign-up, saved to your wallet." /></a>
<a href="docs/backstage/OPERATIONS_GUIDE.md"><img src="docs/assets/readme/products/backstage.svg" width="49%" alt="Backstage — Bilingual owner console for Prop business operations and website content." /></a>
<a href="docs/product/PLATFORM_TOUR.md"><img src="docs/assets/readme/products/certificates.svg" width="49%" alt="Certificates — Purchase, Free Trial, phase-pass, final-pass and payout certificates derived from recorded evidence." /></a>
<a href="packages/openfund-protocol/PROVENANCE.md"><img src="docs/assets/readme/products/protocol.svg" width="49%" alt="Openfund Protocol — Planned venue aggregation and routing; today a dormant imported code base." /></a>
<a href="docs/integrations/OPEN_ORACLE.md"><img src="docs/assets/readme/products/open-oracle.svg" width="49%" alt="Open Oracle — Openfund's own multi-source price aggregation and discovery." /></a>
</p>

<!-- /products -->

<a name="features"></a>

## <img src="docs/assets/readme/icons/sparkles.svg" width="30" height="30" alt="sparkles icon" /> Features

What a trader, a learner and the owner can do today, grouped by area. The
complete capability list is in [capabilities](docs/product/CAPABILITIES.md) and
per-capability evidence is in the feature register below.

<!-- features -->

<table>
<tr><td width="50%" valign="top"><img src="docs/assets/readme/icons/candles.svg" width="26" height="26" alt="candles icon" />&nbsp;<b><a href="docs/trading/TERMINAL.md">Trading workspace</a></b><ul><li>Dashboard with an equity chart, trading-objective progress, open positions and on-chain records for every account; a standing buy-challenge card and an account panel with copyable identity</li><li>Request-based 14-day Free Trial (One-phase or Two-phase) with trial and phase-pass certificates</li><li>Market, limit and stop orders with risk preview; a pending order's trigger price is checked against the mark before it is accepted</li><li>Numbers read by page language: a decimal comma is understood, and an ambiguous number is refused with an explanation</li><li>Order book and trades in each market's own price precision, with levels summed by price step</li><li>Chart protection: SL/TP handles and P/L zones, with fill-time validation and guaranteed exits applied before automatic challenge drawdown checks</li><li>Lots, symbol size or collateral; lot and size orders filled exactly, Openfund lot for every market</li><li>Funding and Details tabs with hourly funding history and 400-day retention</li><li>Forex Factory economic news on the website and existing terminal News tab; eight locales, persistent historical/upcoming events</li><li>Community news: prominent X posts for forex, commodities, stocks, BTC and ETH beside the order book (ADR 0090; in progress, shown only where the X API is connected)</li><li>Terminal guide with recorded walkthroughs</li><li>FundingPips model/phase leverage, cumulative Master margin, lot caps and model commission for new paid snapshots (ADR 0072)</li><li>Telegram notifications from the inbox or the header button: trade cards with the Arbiscan link of the on-chain record, SL/TP set, changed and hit, near-fail warnings, every inbox notification and an account dashboard (/status, /positions) in eight languages (ADR 0088; in progress, active only where the bot is configured)</li><li>Searchable settings panel (layout, chart, order book, trade confirmation) and six themes, including Black, Retrowave, Terminal and a color-vision-deficiency palette</li><li>Favorites strip: starred markets with live prices in the market bar (beside More stats in right-to-left languages), saved with a signed-in wallet</li></ul></td><td width="50%" valign="top"><img src="docs/assets/readme/icons/notebook.svg" width="26" height="26" alt="notebook icon" />&nbsp;<b><a href="docs/trading/JOURNAL_METRICS.md">Journal and analytics</a></b><ul><li>Labelled filters, status badges and cards on phones</li><li>Daily journal, notebook, playbooks and missed trades</li><li>Net PnL, win rate, profit factor, drawdown</li><li>Edge Score v2 and calendar performance</li><li>Account-scoped notes, trade notes on challenge accounts and multipart JSON backups</li><li>Errors in plain Persian or English sentences, never raw API codes</li><li>Account cards with the balance path, win rate, drawdown, trading days and days left from each account's own record</li></ul></td></tr>
<tr><td width="50%" valign="top"><img src="docs/assets/readme/icons/layers.svg" width="26" height="26" alt="layers icon" />&nbsp;<b><a href="docs/trading/INDICATORS.md">Charts and Pine indicators</a></b><ul><li>Vela charts with the official Pine addon</li><li>Open Algo V5, Price Action Concepts and Smart Money Concepts, refreshed: order blocks at their true prices and named by timeframe, volatility-scaled targets, one palette for light and dark (ADR 0094)</li><li>Original Pine sources run in a worker</li><li>Indicator signals and alerts from closed candles only, raised once, with a switch per alert kind</li><li>Drawings and settings kept separately for Prop, Perpetual and Open Chart and for each wallet; unsent work survives a server outage and a reload</li></ul></td><td width="50%" valign="top"><img src="docs/assets/readme/icons/footprint.svg" width="26" height="26" alt="footprint icon" />&nbsp;<b><a href="docs/integrations/FOOTPRINT.md">Hybrid Footprint</a></b><ul><li>Bid/ask ladder and profiles</li><li>Volume and delta profiles, absolute delta</li><li>POC, value area and imbalances</li><li>Open Oracle candles stay unchanged</li></ul></td></tr>
<tr><td width="50%" valign="top"><img src="docs/assets/readme/icons/radar.svg" width="26" height="26" alt="radar icon" />&nbsp;<b><a href="docs/integrations/HYPERLIQUID_RADAR.md">Trade Radar</a></b><ul><li>Position bubbles: heaviest Hyperliquid and Gains positions</li><li>Live large-trade tape from $10K to $1M</li><li>Leaderboards and long/short positioning</li><li>Whale positions and wallet profiles</li><li>Stale data is marked, never hidden; a silent feed reconnects and is not shown as live</li></ul></td><td width="50%" valign="top"><img src="docs/assets/readme/icons/heatmap.svg" width="26" height="26" alt="heatmap icon" />&nbsp;<b><a href="docs/integrations/OPEN_ORACLE.md">Market Heatmap</a></b><ul><li>Every Openfund market priced by Open Oracle</li><li>Area by 24h volume or open interest</li><li>Color by 24h change or hourly funding</li><li>Drill-down, proportional +N tiles and a search that finds a market on any level of its group</li><li>Jump from a tile into the chart</li></ul></td></tr>
<tr><td width="50%" valign="top"><img src="docs/assets/readme/icons/calculator.svg" width="26" height="26" alt="calculator icon" />&nbsp;<b><a href="docs/website/WEBSITE_EXPANSION.md">Tools Center</a></b><ul><li>Position size, leverage/margin, liquidation</li><li>Perp PnL, funding rate, risk/reward</li><li>Risk of ruin, prop drawdown, consistency rule</li><li>Journal analyzer in the browser</li></ul></td><td width="50%" valign="top"><img src="docs/assets/readme/icons/school.svg" width="26" height="26" alt="school icon" />&nbsp;<b><a href="docs/website/WEBSITE_EXPANSION.md">Learning center</a></b><ul><li>Learning paths and lessons, each path with an animated mark</li><li>Searchable glossary</li><li>FAQ hub, rulebook and whitepaper</li><li>Tools link to the matching lessons</li></ul></td></tr>
<tr><td width="50%" valign="top"><img src="docs/assets/readme/icons/wallet.svg" width="26" height="26" alt="wallet icon" />&nbsp;<b><a href="docs/wallet/IDENTITY.md">Wallet identity</a></b><ul><li>Sign-In with Ethereum on Arbitrum One</li><li>Explicit wallet picker over every page, keyboard and phone friendly</li><li>Mobile wallets by QR code through WalletConnect (Reown)</li><li>Server-side HttpOnly sessions, every record scoped to its owner</li></ul></td><td width="50%" valign="top"><img src="docs/assets/readme/icons/link.svg" width="26" height="26" alt="link icon" />&nbsp;<b><a href="docs/decisions/0063-on-chain-certificates-and-trade-ledger.md">On-chain records</a></b><ul><li>Soulbound certificate NFTs: purchase, Free Trial start, phase pass, final pass, payout</li><li>Every position open, SL/TP change, partial close and close recorded publicly</li><li>Arbitrum Sepolia; Openfund pays, traders never sign</li><li>Transactional outbox with idempotent, retried sends</li><li>Public Smart contracts page: addresses, Arbiscan links, source and audit status</li></ul></td></tr>
<tr><td width="50%" valign="top"><img src="docs/assets/readme/icons/bolt.svg" width="26" height="26" alt="bolt icon" />&nbsp;<b><a href="docs/payments/ORDER_LIFECYCLE.md">Payments</a></b><ul><li>Pay with Wallet and manual transfer</li><li>On-chain verification of token, amount and finality</li><li>Ledger with partial payments and refunds</li><li>Exactly-once challenge activation; stranded payments reconciled automatically</li><li>Selected-plan availability from the current backend catalog; checkout review remains separate from order eligibility</li></ul></td><td width="50%" valign="top"><img src="docs/assets/readme/icons/browser.svg" width="26" height="26" alt="browser icon" />&nbsp;<b><a href="docs/product/FEATURE_STATUS.md">Public website</a></b><ul><li>One-screen Openfund gateway: a fast animated miniature solar system with a black hole, spacecraft and colliding rocks under the hero line, an opt-in NASA black hole sound and the four Openfund products (Prop, Open Chart, Open Trade, Open Bot) as app tiles</li><li>One navigation model for the header mega menus, the site drawer and the terminal menu, led by Openfund</li><li>Product pages for Open Bot, Open Chart and Open Trade beside the Prop page, each with its own first menu</li><li>Airdrop for challenge buyers: five achievements with badges, $1,000 to $5,000 cash, claims reviewed in Backstage, never a token</li><li>Animated Airdrop and Smart contracts pages in the Challenges and Resources menus</li><li>Animated Revenue Model page: five revenue sources, each marked live or planned, with original drawings and a scenario calculator</li><li>Terms of Use and Privacy Policy in every locale; no KYC: the wallet owner is the account owner</li><li>Eight locales (Persian and Arabic right-to-left), light and dark themes</li><li>A tab title for every page in eight languages; the terminal and Open Chart show the open symbol with its live price (ADR 0093)</li><li>Markets page and landing table mark a market that can no longer be traded</li><li>Server-written titles, descriptions, schema and link-preview banners for every page; real 404 pages in the solar-system theme</li><li>Support reference lookup: read the submission and replies without a wallet; authenticated wallet inbox keeps replies</li><li>One catalog-derived Rulebook configurations block with unique contents and keyboard-focus targets</li><li>Public service status page: live state, uptime and incidents of every product and service, checked every minute, and from outside in a second region (Ohio)</li><li>Animated Council NFT page in the Economy menu: ten council passes, one per seat, and observer passes; information only, nothing on sale (ADR 0092)</li></ul></td></tr>
<tr><td width="50%" valign="top"><img src="docs/assets/readme/icons/brush.svg" width="26" height="26" alt="brush icon" />&nbsp;<b><a href="docs/design/UIKIT.md">One UI framework</a></b><ul><li>Website, Backstage and the terminal built on UIkit 3.25.34, themed with Openfund's own tokens: same colours, fonts and layout</li><li>One set of buttons, cards, labels, notices, forms, tables and tabs on every page, with documented roles</li><li>Light and dark themes and right-to-left Persian from a single stylesheet</li><li>A page standard for new work, enforced by tests in CI on every button, field and table of every page and of the trading workspace; only the Vela chart and Open Chart keep their own UI</li></ul></td><td width="50%" valign="top"><img src="docs/assets/readme/icons/compass.svg" width="26" height="26" alt="compass icon" />&nbsp;<b><a href="docs/decisions/0052-site-search.md">Site search</a></b><ul><li>Command palette with Ctrl/⌘+K and /, in eight locales</li><li>Persian and Arabic normalization, typo tolerance and synonyms</li><li>Published content only, one index per region</li><li>Anonymous search analytics in Backstage</li></ul></td></tr>
<tr><td width="50%" valign="top"><img src="docs/assets/readme/icons/route.svg" width="26" height="26" alt="route icon" />&nbsp;<b><a href="docs/decisions/0051-migration-to-openfund.md">Migration to Openfund</a></b><ul><li>Proof of funded account and payouts reviewed, with no identity step (no KYC)</li><li>Single-use pass: normal price, funded-stage start</li><li>Private, encrypted evidence storage with retention</li><li>Editable firm list and rules</li></ul></td><td width="50%" valign="top"><img src="docs/assets/readme/icons/award.svg" width="26" height="26" alt="award icon" />&nbsp;<b><a href="docs/decisions/0050-openfund-premium-league.md">Openfund Premium League</a></b><ul><li>30-day demo competition with daily, maximum-loss and consistency rules</li><li>Email-verified registration, one entry per wallet</li><li>Frozen standings, owner-gated awards and review signals</li><li>Original prize artwork and rank badges</li></ul></td></tr>
<tr><td width="50%" valign="top"><img src="docs/assets/readme/icons/scale.svg" width="26" height="26" alt="scale icon" />&nbsp;<b><a href="docs/decisions/0054-funded-trader-agreement.md">Trading objectives</a></b><ul><li>Every objective with the real numbers of each plan and size</li><li>Cards link to their rulebook section</li><li>Wallet-signed funded-trader agreement</li><li>Worked pass and fail scenarios</li></ul></td><td width="50%" valign="top"><img src="docs/assets/readme/icons/flask.svg" width="26" height="26" alt="flask icon" />&nbsp;<b><a href="docs/decisions/0055-labs-limited-drops.md">Labs drops</a></b><ul><li>Numbered drops with limited inventory</li><li>Never oversold: reservations under a row lock</li><li>Rules shown are the rules enforced</li><li>Archive with the real number sold</li></ul></td></tr>
<tr><td width="50%" valign="top"><img src="docs/assets/readme/icons/sliders.svg" width="26" height="26" alt="sliders icon" />&nbsp;<b><a href="docs/backstage/OPERATIONS_GUIDE.md">Backstage operations</a></b><ul><li>Final-pass review and suspension decisions</li><li>Payment investigation, coupons, payouts</li><li>Partners, finance, risk board and audit</li><li>Owner re-authentication for privileged actions</li><li>Bug bounty rewards and a consent-only hall of fame</li></ul></td><td width="50%" valign="top"><img src="docs/assets/readme/icons/edit.svg" width="26" height="26" alt="edit icon" />&nbsp;<b><a href="docs/backstage/UNIVERSAL_VISUAL_EDITING.md">Editorial CMS</a></b><ul><li>Directus owns public editorial copy</li><li>Global CMS with a published snapshot fallback; retired regional notices excluded</li><li>Visual editing mapped to collection and field</li><li>Draft previews stay inside the editor</li><li>Financial collections are never editable</li></ul></td></tr>
<tr><td width="50%" valign="top"><img src="docs/assets/readme/icons/pulse.svg" width="26" height="26" alt="pulse icon" />&nbsp;<b><a href="docs/integrations/OPEN_ORACLE.md">Open Oracle pricing service</a></b><ul><li>One composite price per market from Gains, Hyperliquid, GMX, dYdX and Lighter</li><li>Price-confirmed cross-provider equivalences, never ticker guesses</li><li>Demo engine executes only on fresh, agreeing composites</li><li>GAACP-v3: a lone wrong source is outvoted by three or more agreeing ones</li><li>Public REST and SSE API, live on GLOBAL since v0.9.0</li></ul></td></tr>
</table>

<!-- /features -->

<a name="regions"></a>

## <img src="docs/assets/readme/icons/globe.svg" width="30" height="30" alt="globe icon" /> Languages and regions

One reviewed source serves one global Render runtime in eight
interface languages. Every page lives under an explicit locale path
(`/fa/home`, `/zh-CN/markets`, …) with `hreflang` alternates. The country
signal never decides authorization, payments or account access
([ADR 0043](docs/decisions/0043-canonical-domains-geo-routing-and-locale.md),
[ADR 0071](docs/decisions/0071-single-global-region.md)). Spanish, French and
German are not yet native-reviewed, and AI-written strings in every added
locale are listed for native review in the
[reviews index](docs/reviews/README.md).

<!-- regions -->

<img src="docs/assets/readme/regions.svg" width="100%" alt="8 interface languages and 1 operating region(s)" />

**Which language a visitor sees**

1. A locale in the URL always wins.
2. Otherwise the language the visitor picked in the menu.
3. Otherwise a first-visit default from the visitor's verified country.
4. Otherwise English. Language selection never changes infrastructure.

<!-- /regions -->

<a name="status"></a>

## <img src="docs/assets/readme/icons/pulse.svg" width="30" height="30" alt="pulse icon" /> Feature status

Runtime state per region is generated from
[docs/status/status.json](docs/status/status.json); the
[feature register](docs/product/FEATURE_STATUS.md) holds per-capability
evidence. A merge is not production until `/version` reports it.

<!-- status:summary -->

**Current status** (updated 2026-12-30; runtime verification dates are per record; canonical: [docs/status](docs/status/README.md)):

- Latest official release: **v0.18.0** (`4cf47ce`, 2026-12-30).
- GLOBAL (Render) Web/API: last verified 2026-12-30, v0.18.0 `4cf47ce`. Retired-region observations are historical in [docs/status](docs/status/README.md).
- Purchases: enabled in GLOBAL; owner purchase acceptance open (see the purchases row in docs/status).
- Live execution: disabled (Approved signer/custody design, supported Arbitrum Sepolia contracts, simulation, security review and management activation).
- Desktop: Open Trade 0.0.4 published as the GitHub pre-release open-trade-v0.0.4 (unsigned experimental beta): macOS arm64 and x64 .dmg, Windows x64 .exe, Linux x64 AppImage and .deb from Open Trade desktop run 44895436607 on main 935d06f. All five files downloaded on 2026-11-21; each SHA-256 recomputed and matched GitHub's asset digest, sizes match. The attached SHA256SUMS.txt lists only the Windows installer. Not signed or notarized; not executed on a clean machine in this verification.

<!-- /status:summary -->

Full per-region table: [docs/status](docs/status/README.md).

<a name="gallery"></a>

## <img src="docs/assets/readme/icons/photo.svg" width="30" height="30" alt="photo icon" /> Product gallery

Genuine captures of the website, terminal, market intelligence, Backstage,
desktop and mobile layouts. Every image has recorded provenance.

<!-- gallery -->

| Website — gateway — Persian desktop | Website — gateway — English phone |
| --- | --- |
| ![Persian Openfund gateway with the solar-system hero and the four product tiles (v0.18.0 4cf47ce)](docs/assets/screenshots/v0.18.0/gateway/fa-dark-1440.png) | <img src="docs/assets/screenshots/v0.18.0/gateway/en-dark-390.png" alt="English Openfund gateway on a 390 px phone (v0.18.0 4cf47ce)" width="260" /> |

| Website — Arabic (Dastkhat Arabic) | Website — Persian (Dastkhat), light |
| --- | --- |
| ![Arabic challenges page over the solar scene (v0.18.0 4cf47ce)](docs/assets/screenshots/v0.18.0/challenges/ar-dark-1440.png) | ![Persian challenges page over the solar scene, light theme (v0.18.0 4cf47ce)](docs/assets/screenshots/v0.18.0/challenges/fa-light-1440.png) |

| Prop plans — Persian plan picker | Prop plans — English plan picker, light |
| --- | --- |
| ![Persian challenge plan picker with account sizes, rules and the one-time fee (v0.18.0 4cf47ce)](docs/assets/screenshots/v0.18.0/plans/fa-dark-1440.png) | ![English challenge plan picker with account sizes, rules and the one-time fee, light theme (v0.18.0 4cf47ce)](docs/assets/screenshots/v0.18.0/plans/en-light-1440.png) |

| Markets — Persian | Markets — English, light |
| --- | --- |
| ![Persian Markets page with asset-class filters and live Open Oracle prices (v0.18.0 4cf47ce)](docs/assets/screenshots/v0.18.0/markets/fa-dark-1440.png) | ![English Markets page with asset-class filters and live Open Oracle prices, light theme (v0.18.0 4cf47ce)](docs/assets/screenshots/v0.18.0/markets/en-light-1440.png) |

| Revenue model — Persian | Revenue model — English, light |
| --- | --- |
| ![Persian Revenue Model page with the five revenue sources flowing into Openfund (v0.18.0 4cf47ce)](docs/assets/screenshots/v0.18.0/revenue-model/fa-dark-1440.png) | ![English Revenue Model page with the five revenue sources flowing into Openfund, light theme (v0.18.0 4cf47ce)](docs/assets/screenshots/v0.18.0/revenue-model/en-light-1440.png) |

| Governance — Persian | Governance — English, light |
| --- | --- |
| ![Persian Governance page: no council is seated yet and the vote drawing is a labelled sample (v0.18.0 4cf47ce)](docs/assets/screenshots/v0.18.0/governance/fa-dark-1440.png) | ![English Governance page: no council is seated yet and the vote drawing is a labelled illustration, light theme (v0.18.0 4cf47ce)](docs/assets/screenshots/v0.18.0/governance/en-light-1440.png) |

| Council NFT — Persian | Council NFT — English, light |
| --- | --- |
| ![Persian Council NFT page: the pass to the Openfund council, not on sale (v0.18.0 4cf47ce)](docs/assets/screenshots/v0.18.0/council-nft/fa-dark-1440.png) | ![English Council NFT page: the pass to the Openfund council, not on sale, light theme (v0.18.0 4cf47ce)](docs/assets/screenshots/v0.18.0/council-nft/en-light-1440.png) |

| Ambassador — Persian | Ambassador — English, light |
| --- | --- |
| ![Persian Ambassador page with its two partner roles, Brand Ambassador and Verified Coach (v0.18.0 4cf47ce)](docs/assets/screenshots/v0.18.0/ambassador/fa-dark-1440.png) | ![English Ambassador page with its two partner roles, Brand Ambassador and Verified Coach, light theme (v0.18.0 4cf47ce)](docs/assets/screenshots/v0.18.0/ambassador/en-light-1440.png) |

| Roadmap 2027 — Persian | Roadmap 2027 — English, light |
| --- | --- |
| ![Persian Roadmap page for 2027 (v0.18.0 4cf47ce)](docs/assets/screenshots/v0.18.0/roadmap/fa-dark-1440.png) | ![English Roadmap page for 2027, light theme (v0.18.0 4cf47ce)](docs/assets/screenshots/v0.18.0/roadmap/en-light-1440.png) |

| Web Terminal — English | Web Terminal — Persian, light |
| --- | --- |
| ![English Prop trade workspace on Open Oracle prices with the settings gear and favorites strip, no account (v0.18.0 4cf47ce)](docs/assets/screenshots/v0.18.0/prop-terminal/en-dark-1440.png) | ![Persian Prop trade workspace in Dastkhat, light theme (v0.18.0 4cf47ce)](docs/assets/screenshots/v0.18.0/prop-terminal/fa-light-1440.png) |

| Openfund indicators — Price Action Concepts | Openfund indicators — Smart Money Concepts |
| --- | --- |
| ![Price Action Concepts in Open Chart: order blocks named by timeframe, structure breaks and trend lines on BTC/USD (v0.18.0 4cf47ce)](docs/assets/screenshots/v0.18.0/indicators/price-action-concepts-en-dark-1440.png) | ![Smart Money Concepts in Open Chart: internal order blocks and structure breaks on BTC/USD (v0.18.0 4cf47ce)](docs/assets/screenshots/v0.18.0/indicators/smart-money-concepts-en-dark-1440.png) |

| Open product family — Open Chart | Open product family — Open Chart with Open Algo V5 |
| --- | --- |
| ![Open Chart with a BTC/USD symbol tab on Open Oracle data, no sign-up (v0.18.0 4cf47ce)](docs/assets/screenshots/v0.18.0/open-chart/en-dark-1440.png) | ![Open Chart with the Open Algo V5 trend band and closed-candle signals on BTC/USD (v0.18.0 4cf47ce)](docs/assets/screenshots/v0.18.0/indicators/open-algo-en-dark-1440.png) |

| Open product family — Open Bot page | Open product family — Open Trade page (Persian) |
| --- | --- |
| ![English Open Bot product page (v0.18.0 4cf47ce)](docs/assets/screenshots/v0.18.0/open-bot/en-dark-1440.png) | ![Persian Open Trade product page (v0.18.0 4cf47ce)](docs/assets/screenshots/v0.18.0/open-trade/fa-dark-1440.png) |

| Market intelligence — Market Heatmap | Market intelligence — Trade Radar |
| --- | --- |
| ![Market Heatmap on live Open Oracle data grouped by maximum leverage (v0.18.0 4cf47ce)](docs/assets/screenshots/v0.18.0/heatmap/en-dark-1440.png) | ![Persian Trade Radar with open positions of Hyperliquid and Gains as bubbles (v0.18.0 4cf47ce)](docs/assets/screenshots/v0.18.0/radar/fa-dark-1440.png) |

| Trust and news — Smart contracts | Trust and news — Economic news (RTL) |
| --- | --- |
| ![Smart contracts page on Arbitrum Sepolia testnet with the deployed certificate and ledger addresses (v0.18.0 4cf47ce)](docs/assets/screenshots/v0.18.0/smart-contracts/en-dark-1440.png) | ![Persian economic news calendar from the automatic Forex Factory feed (v0.18.0 4cf47ce)](docs/assets/screenshots/v0.18.0/news-calendar/fa-dark-1440.png) |

| Learning and tools — Learning Center (Persian) | Learning and tools — Tools Center, light |
| --- | --- |
| ![Persian Learning Center (v0.18.0 4cf47ce)](docs/assets/screenshots/v0.18.0/learn/fa-dark-1440.png) | ![English Tools Center with ten calculators, light theme (v0.18.0 4cf47ce)](docs/assets/screenshots/v0.18.0/tools/en-light-1440.png) |

| Backstage — Backstage Persian sign-in | Backstage — English overview |
| --- | --- |
| ![Backstage Persian sign-in in Dastkhat, before authentication (v0.18.0 4cf47ce)](docs/assets/screenshots/v0.18.0/backstage-sign-in/fa-dark-1440.png) | ![Backstage English overview from the local browser acceptance run (historical, recorded 2026-11-16)](docs/assets/screenshots/backstage-operations/backstage-overview-en.png) |

| Desktop and order flow — Open Trade — four charts | Desktop and order flow — Hybrid Footprint |
| --- | --- |
| ![Open Trade 0.0.2 with four independent Vela charts (historical, macOS, recorded 2026-11-15)](docs/assets/screenshots/open-trade-0.0.2/four-charts.png) | ![Footprint Bid/Ask Ladder beside unchanged chart candles (historical repository capture, before Open Oracle)](docs/assets/screenshots/footprint/style-bidAskLadder-1440.png) |

| Mobile — Persian terminal | Mobile — English Heatmap, light |
| --- | --- |
| <img src="docs/assets/screenshots/v0.18.0/prop-terminal/fa-dark-390.png" alt="Persian mobile Prop terminal at 390 px (v0.18.0 4cf47ce)" width="260" /> | <img src="docs/assets/screenshots/v0.18.0/heatmap/en-light-390.png" alt="English Market Heatmap on a 390 px phone, light theme (v0.18.0 4cf47ce)" width="260" /> |

Curated from [docs/assets/gallery/gallery.json](docs/assets/gallery/gallery.json); provenance per image in the
[screenshot manifest](docs/assets/screenshots/manifest.json); older capture sets are [archived](docs/reviews/_archive/readme-galleries/README.md).

<!-- /gallery -->

<a name="business"></a>

## <img src="docs/assets/readme/icons/coins.svg" width="30" height="30" alt="coins icon" /> Business model

Openfund is a trader-performance firm, not a prop firm that earns from traders
failing ([ADR 0069](docs/decisions/0069-trader-performance-business-model.md)).
Its core revenue is the Openfund share of profit from real-capital trading by
proven traders, which is not active yet. Today it sells one-time evaluation fees
for simulated challenge accounts: prices come from the CMS plan catalog, the
server prices every order, and current fees are published in the
[plan catalog](https://openfi.cloud/purchases/plans). A paid order activates
exactly one challenge account after on-chain verification of token, receiver,
sender, amount and finality. Leverage, cumulative Master margin bands and lot
caps follow [ADR 0072](docs/decisions/0072-fundingpips-parity.md); every order
fills under the zero-spread, zero-slippage execution guarantee.

<!-- business -->

<img src="docs/assets/readme/lifecycle.svg" width="100%" alt="Challenge lifecycle: Choose a plan, Pay on-chain, Simulated evaluation, Pass and certify, Funded rewards, Real capital" />

| Revenue | Costs |
| --- | --- |
| Main: challenge sales (evaluation fees), live | Trader rewards: Standard weekly 60% / biweekly 80% / on demand 100%; One-phase biweekly 80% / on demand 100%; Instant biweekly 95% |
| Main: high-volume copying of the best traders and strategies, a share of profit on Openfund capital (planned) | Execution cost on real capital under the zero-spread, zero-slippage guarantee |
| Planned: in-app ads on the chart, copy trading of selected traders, bot services as a percentage commission | Marketing: Premium League, migration, airdrop, Free Trial, ambassador 10%, coach 10% |
| The Rulebook §16 trading commission (per lot on forex and metals, none on energies and indices, 0.04% on crypto; open and close) | Refunds (Standard fee refunded with the fourth reward) |
| Strategy and data licensing (B2B), only with trader consent (planned) | Infrastructure |

<!-- /business -->

Treasury and funded-reward policies are versioned, and frozen terms are never
silently rewritten. Revenue is recognised as net collected (gross sales minus
discounts and refunds); internal 100% test coupons are excluded and reported
separately. No revenue, profitability or growth figures have been
published. The approved model is [ECONOMY.md](ECONOMY.md); pricing tables,
lifecycles, reward splits, treasury allocation and partner programs are in
[business model in detail](docs/economy/BUSINESS_DETAIL.md) and the
[business overview](docs/economy/BUSINESS_MODEL.md).

<a name="architecture"></a>

## <img src="docs/assets/readme/icons/topology.svg" width="30" height="30" alt="topology icon" /> Technical architecture

One global Render runtime serves the API and web app from the same origin
so session cookies stay first-party ([ADR 0071](docs/decisions/0071-single-global-region.md)).

```mermaid
flowchart TB
  subgraph Client["Browser / Open Trade desktop"]
    Web["React app · website + terminal"]
    Wallet["Wallet (SIWE)"]
  end
  subgraph Global["GLOBAL — Render"]
    API["Node.js API + SPA · engine · evaluation · purchases"]
    CMS["Directus"]
    DB[("PostgreSQL")]
    BS["Backstage · owner console"]
  end
  subgraph Providers["Public market data"]
    Gains["Gains Network · catalog, candles, prices"]
    HL["Hyperliquid · prices and analytics"]
    GMX["GMX · oracle prices"]
    DYDX["dYdX · indexer prices"]
    LIGHTER["Lighter · order book prices"]
  end
  Oracle["Open Oracle · composite price per market"]
  Web -->|"REST, SSE (/api/oracle/*)"| API
  Wallet -->|signature| API
  BS -->|server-side credential| API
  API --> DB
  CMS --> DB
  Gains --> Oracle
  HL --> Oracle
  GMX --> Oracle
  DYDX --> Oracle
  LIGHTER --> Oracle
  Oracle -->|"usable composites only"| API
  API --> HL
```

| Principle | What it means |
| --- | --- |
| Server authority | Orders, positions, PnL, evaluation and payments are decided only by the backend |
| Read-only analytics | Radar, Heatmap and Footprint cannot mutate accounts, trading or payments |
| Own price authority | Open Oracle composites drive the demo engine and every displayed price; divergent, stale or closed prices never execute, and `MARKET_PRICE_SOURCE=gains` is the emergency fallback |
| Content isolation | Directus never writes financial tables |
| One global origin | API and SPA share one Render origin; cookies stay first-party |

Details: [architecture](docs/architecture/ARCHITECTURE.md) ·
[infrastructure, test map and security controls](docs/architecture/PLATFORM_REFERENCE.md) ·
[flows](docs/architecture/FLOWS.md).

<a name="structure"></a>

## <img src="docs/assets/readme/icons/folder.svg" width="30" height="30" alt="folder icon" /> Repository structure

A map of every application, package and top-level directory. CI fails when a
directory is added or removed without updating this map. Engineering detail
for each part is in the [engineering reference](docs/development/ENGINEERING_REFERENCE.md).

<!-- structure -->

<img src="docs/assets/readme/structure.svg" width="100%" alt="Repository structure by group: applications, packages, content and assets, delivery and tooling, upstream" />

<details>
<summary>Repository map as a table</summary>

| | Path | Responsibility |
| --- | --- | --- |
| <img src="docs/assets/readme/icons/apps.svg" width="18" height="18" alt="apps icon" /> | `apps/web-react/` | Website, shared Web Terminal, wallet UI, tools, CMS adapters, locales |
| <img src="docs/assets/readme/icons/apps.svg" width="18" height="18" alt="apps icon" /> | `apps/backend/` | API, sessions, Prop engine and evaluation, payments, rewards, migrations |
| <img src="docs/assets/readme/icons/apps.svg" width="18" height="18" alt="apps icon" /> | `apps/open-trade/` | Open Trade Electron desktop app, packaging and acceptance |
| <img src="docs/assets/readme/icons/apps.svg" width="18" height="18" alt="apps icon" /> | `apps/open-chart-app/` | Open Chart Electron desktop app (the site's Open Chart page in a sandboxed window) |
| <img src="docs/assets/readme/icons/apps.svg" width="18" height="18" alt="apps icon" /> | `apps/backstage/` | Owner operations console plus Directus schema utilities |
| <img src="docs/assets/readme/icons/apps.svg" width="18" height="18" alt="apps icon" /> | `apps/status-probe/` | Outside status check from Ohio for the service status page (separate Render region) |
| <img src="docs/assets/readme/icons/apps.svg" width="18" height="18" alt="apps icon" /> | `apps/terminal/` | Ownership boundary for the terminal (no separate service) |
| <img src="docs/assets/readme/icons/apps.svg" width="18" height="18" alt="apps icon" /> | `apps/web/` | Ownership boundary for the public web (not deployed alone) |
| <img src="docs/assets/readme/icons/package.svg" width="18" height="18" alt="package icon" /> | `packages/openfund-charts/` | Vela bridge and Pine indicator integration |
| <img src="docs/assets/readme/icons/package.svg" width="18" height="18" alt="package icon" /> | `packages/openfund-gains-adapter/` | Browser market provider: catalog, candles and live prices from Open Oracle |
| <img src="docs/assets/readme/icons/package.svg" width="18" height="18" alt="package icon" /> | `packages/openfund-footprint/` | Order-flow aggregation and chart plugin |
| <img src="docs/assets/readme/icons/package.svg" width="18" height="18" alt="package icon" /> | `packages/cms-client/` | Typed contract between the app and Directus |
| <img src="docs/assets/readme/icons/package.svg" width="18" height="18" alt="package icon" /> | `packages/openfund-ui/` | Planned shared component library |
| <img src="docs/assets/readme/icons/package.svg" width="18" height="18" alt="package icon" /> | `packages/plan-validation/` | Challenge plan rules shared by the site and the backend |
| <img src="docs/assets/readme/icons/package.svg" width="18" height="18" alt="package icon" /> | `packages/openfund-commission/` | Trading-commission schedule shared by the engine and the Rulebook |
| <img src="docs/assets/readme/icons/package.svg" width="18" height="18" alt="package icon" /> | `packages/openfund-certificates/` | Certificate drawing shared by the browser and the server image recorded on chain |
| <img src="docs/assets/readme/icons/package.svg" width="18" height="18" alt="package icon" /> | `packages/site-search/` | Search normalization, matching and query masking shared by the site and the backend |
| <img src="docs/assets/readme/icons/package.svg" width="18" height="18" alt="package icon" /> | `packages/status-probe/` | Per-minute outside website check shared by Backstage and the Ohio status probe |
| <img src="docs/assets/readme/icons/package.svg" width="18" height="18" alt="package icon" /> | `packages/openfund-protocol/` | Dormant protocol source and provenance |
| <img src="docs/assets/readme/icons/package.svg" width="18" height="18" alt="package icon" /> | `packages/open-oracle/` | Open Oracle: multi-source pricing service (Gains, Hyperliquid, GMX, dYdX, Lighter), research protocol and live acceptance |
| <img src="docs/assets/readme/icons/package.svg" width="18" height="18" alt="package icon" /> | `packages/openfund-chain-records/` | Soulbound certificate NFTs and the public trade ledger on Arbitrum Sepolia (Solidity, Foundry) |
| <img src="docs/assets/readme/icons/book.svg" width="18" height="18" alt="book icon" /> | `docs/` | Documentation, ADRs, status, README data and assets |
| <img src="docs/assets/readme/icons/book.svg" width="18" height="18" alt="book icon" /> | `brand/` | Brand book, logos, imagery and typography reference |
| <img src="docs/assets/readme/icons/book.svg" width="18" height="18" alt="book icon" /> | `indicators/` | Three Openfund Pine indicators and two libraries |
| <img src="docs/assets/readme/icons/gear.svg" width="18" height="18" alt="gear icon" /> | `.github/` | CI, release and security workflows, templates |
| <img src="docs/assets/readme/icons/gear.svg" width="18" height="18" alt="gear icon" /> | `scripts/` | Docs gates, CI, release, upstream and ops tooling |
| <img src="docs/assets/readme/icons/gear.svg" width="18" height="18" alt="gear icon" /> | `e2e/` | Browser journeys and acceptance tests |
| <img src="docs/assets/readme/icons/gear.svg" width="18" height="18" alt="gear icon" /> | `infra/` | Render, Cloudflare, Postgres and container image infrastructure |
| <img src="docs/assets/readme/icons/gear.svg" width="18" height="18" alt="gear icon" /> | `infrastructure/` | Directus deployment configuration |
| <img src="docs/assets/readme/icons/gear.svg" width="18" height="18" alt="gear icon" /> | `src/` | Legacy wallet entry kept for the classic build |
| <img src="docs/assets/readme/icons/link.svg" width="18" height="18" alt="link icon" /> | `vendor/` | Vendored Vela and Gains SDK, preserved verbatim |
| <img src="docs/assets/readme/icons/link.svg" width="18" height="18" alt="link icon" /> | `third_party/` | Adapted MIT sources with provenance and notices |

</details>

<!-- /structure -->

<a name="stack"></a>

## <img src="docs/assets/readme/icons/layers.svg" width="30" height="30" alt="layers icon" /> Technology stack

Typography uses exactly two faces: **Ubuntu** (general/Latin) and
**Dastkhat** (the only Persian/Arabic face), self-hosted with one shared
`@font-face` file. Pinned versions are in the lockfiles and the
[tech stack](docs/architecture/TECH_STACK.md); the typography policy and
tokens are in the [design system](docs/design/DESIGN_SYSTEM.md#typography-and-font-tokens).

The website, Backstage and the terminal are built on **[UIkit](https://getuikit.com)**
(MIT, pinned), themed with the same `--ds-*` tokens, so every page shares one
set of buttons, cards, labels, forms, tables and tabs in both themes and in
right-to-left Persian. New pages follow the [UIkit page standard](docs/design/UIKIT.md)
([ADR 0081](docs/decisions/0081-uikit-component-framework.md),
[ADR 0082](docs/decisions/0082-uikit-for-the-terminal.md)). Only the Vela chart
and Open Chart keep their own trading UI.

<!-- stack -->

<p align="center">
<img src="docs/assets/graphics/technology.svg" width="100%" alt="Openfund technology layers: Web, Wallet, Charts, Market data and pricing, Backend, Data, On-chain records, Desktop, Delivery, Typography" />
</p>

| Layer | Technology |
| --- | --- |
| **Web** | <img src="https://img.shields.io/badge/React-19.3.1-61DAFB?style=for-the-badge&logo=react&logoColor=white&labelColor=0c1412" alt="React 19.3.1" /> <img src="https://img.shields.io/badge/TypeScript-7.1.2-3178C6?style=for-the-badge&logo=typescript&logoColor=white&labelColor=0c1412" alt="TypeScript 7.1.2" /> <img src="https://img.shields.io/badge/Vite-8.4.6-646CFF?style=for-the-badge&logo=vite&logoColor=white&labelColor=0c1412" alt="Vite 8.4.6" /> <img src="https://img.shields.io/badge/React%20Router-7.18.8-CA4245?style=for-the-badge&logo=reactrouter&logoColor=white&labelColor=0c1412" alt="React Router 7.18.8" /> <img src="https://img.shields.io/badge/UIkit-3.25.34-2396F3?style=for-the-badge&logo=uikit&logoColor=white&labelColor=0c1412" alt="UIkit 3.25.34" /> |
| **Wallet** | <img src="https://img.shields.io/badge/RainbowKit-2.2.11-7B3FE4?style=for-the-badge&logo=rainbow&logoColor=white&labelColor=0c1412" alt="RainbowKit 2.2.11" /> <img src="https://img.shields.io/badge/wagmi-2.19.5-1C1B1B?style=for-the-badge&logo=ethereum&logoColor=white&labelColor=0c1412" alt="wagmi 2.19.5" /> <img src="https://img.shields.io/badge/viem-2.58.16-FFC517?style=for-the-badge&logo=ethereum&logoColor=white&labelColor=0c1412" alt="viem 2.58.16" /> <img src="https://img.shields.io/badge/Arbitrum%20One-SIWE-28A0F0?style=for-the-badge&logo=arbitrum&logoColor=white&labelColor=0c1412" alt="Arbitrum One SIWE" /> |
| **Charts** | <img src="https://img.shields.io/badge/Vela-0.11.9-82E7BD?style=for-the-badge&logo=tradingview&logoColor=white&labelColor=0c1412" alt="Vela 0.11.9" /> <img src="https://img.shields.io/badge/Vela%20Pine%20addon-0.3.8-82E7BD?style=for-the-badge&logo=tradingview&logoColor=white&labelColor=0c1412" alt="Vela Pine addon 0.3.8" /> <img src="https://img.shields.io/badge/PineTS-0.13.2-82E7BD?style=for-the-badge&logo=tradingview&logoColor=white&labelColor=0c1412" alt="PineTS 0.13.2" /> |
| **Market data and pricing** | <img src="https://img.shields.io/badge/Open%20Oracle-GAACP--v3%20service-82E7BD?style=for-the-badge&logo=typescript&logoColor=white&labelColor=0c1412" alt="Open Oracle GAACP-v3 service" /> <img src="https://img.shields.io/badge/Gains%20Network-Open%20Oracle%20source%20%C2%B7%20metadata-82E7BD?style=for-the-badge&logo=ethereum&logoColor=white&labelColor=0c1412" alt="Gains Network Open Oracle source · metadata" /> <img src="https://img.shields.io/badge/Hyperliquid-public%20API-82E7BD?style=for-the-badge&logo=liquibase&logoColor=white&labelColor=0c1412" alt="Hyperliquid public API" /> <img src="https://img.shields.io/badge/GMX-public%20API-82E7BD?style=for-the-badge&logo=ethereum&logoColor=white&labelColor=0c1412" alt="GMX public API" /> <img src="https://img.shields.io/badge/dYdX-public%20API-82E7BD?style=for-the-badge&logo=ethereum&logoColor=white&labelColor=0c1412" alt="dYdX public API" /> <img src="https://img.shields.io/badge/Lighter-public%20API-82E7BD?style=for-the-badge&logo=ethereum&logoColor=white&labelColor=0c1412" alt="Lighter public API" /> <img src="https://img.shields.io/badge/Bitpin-Persian%20site%20ticker%20(Toman)-00D890?style=for-the-badge&logo=bitcoin&logoColor=white&labelColor=0c1412" alt="Bitpin Persian site ticker (Toman)" /> |
| **Backend** | <img src="https://img.shields.io/badge/Node.js-26-5FA04E?style=for-the-badge&logo=nodedotjs&logoColor=white&labelColor=0c1412" alt="Node.js 26" /> <img src="https://img.shields.io/badge/Express-5.3.0-FFFFFF?style=for-the-badge&logo=express&logoColor=white&labelColor=0c1412" alt="Express 5.3.0" /> <img src="https://img.shields.io/badge/pg-8.23.1-4169E1?style=for-the-badge&logo=postgresql&logoColor=white&labelColor=0c1412" alt="pg 8.23.1" /> <img src="https://img.shields.io/badge/decimal.js-10.6.0-F7DF1E?style=for-the-badge&logo=javascript&logoColor=white&labelColor=0c1412" alt="decimal.js 10.6.0" /> <img src="https://img.shields.io/badge/ws-8.23.4-FFFFFF?style=for-the-badge&logo=socketdotio&logoColor=white&labelColor=0c1412" alt="ws 8.23.4" /> |
| **Data** | <img src="https://img.shields.io/badge/PostgreSQL-18-4169E1?style=for-the-badge&logo=postgresql&logoColor=white&labelColor=0c1412" alt="PostgreSQL 18" /> <img src="https://img.shields.io/badge/Directus-12.7.0-6644FF?style=for-the-badge&logo=directus&logoColor=white&labelColor=0c1412" alt="Directus 12.7.0" /> |
| **On-chain records** | <img src="https://img.shields.io/badge/Arbitrum%20Sepolia-certificates%20and%20trade%20ledger-28A0F0?style=for-the-badge&logo=arbitrum&logoColor=white&labelColor=0c1412" alt="Arbitrum Sepolia certificates and trade ledger" /> <img src="https://img.shields.io/badge/ERC--721%20%2F%20ERC--5192-soulbound%20NFT-627EEA?style=for-the-badge&logo=ethereum&logoColor=white&labelColor=0c1412" alt="ERC-721 / ERC-5192 soulbound NFT" /> <img src="https://img.shields.io/badge/Solidity-0.8.28-363636?style=for-the-badge&logo=solidity&logoColor=white&labelColor=0c1412" alt="Solidity 0.8.28" /> <img src="https://img.shields.io/badge/Foundry-forge%20test-F7931A?style=for-the-badge&logo=ethereum&logoColor=white&labelColor=0c1412" alt="Foundry forge test" /> |
| **Desktop** | <img src="https://img.shields.io/badge/Electron-45.8.2-47848F?style=for-the-badge&logo=electron&logoColor=white&labelColor=0c1412" alt="Electron 45.8.2" /> <img src="https://img.shields.io/badge/electron--builder-26.18.0-47848F?style=for-the-badge&logo=electron&logoColor=white&labelColor=0c1412" alt="electron-builder 26.18.0" /> |
| **Delivery** | <img src="https://img.shields.io/badge/GitHub%20Actions-CI-2088FF?style=for-the-badge&logo=githubactions&logoColor=white&labelColor=0c1412" alt="GitHub Actions CI" /> <img src="https://img.shields.io/badge/Render-GLOBAL-46E3B7?style=for-the-badge&logo=render&logoColor=white&labelColor=0c1412" alt="Render GLOBAL" /> <img src="https://img.shields.io/badge/Cloudflare-edge-F38020?style=for-the-badge&logo=cloudflare&logoColor=white&labelColor=0c1412" alt="Cloudflare edge" /> |
| **Typography** | <img src="https://img.shields.io/badge/Ubuntu-Latin-E95420?style=for-the-badge&logo=ubuntu&logoColor=white&labelColor=0c1412" alt="Ubuntu Latin" /> <img src="https://img.shields.io/badge/Dastkhat-Persian%2FArabic-82E7BD?style=for-the-badge&logo=googlefonts&logoColor=white&labelColor=0c1412" alt="Dastkhat Persian/Arabic" /> |

Versions are read from the package manifests when the README is generated.

<!-- /stack -->

<a name="development"></a>

## <img src="docs/assets/readme/icons/terminal.svg" width="30" height="30" alt="terminal icon" /> Development workflow

Requires Node.js 26 and a local PostgreSQL.

```bash
npm ci && npm ci --include=dev --prefix apps/web-react && npm ci --prefix apps/backend
createdb openfund_dev && export DATABASE_URL=postgresql://localhost:5432/openfund_dev
npm run migrate --prefix apps/backend && npm run seed-plans --prefix apps/backend
npm run build:web && PORT=8180 npm run dev:backend   # http://localhost:8180
```

| Command | What it checks |
| --- | --- |
| `npm run typecheck` | TypeScript across the web app |
| `npm run test:web` | Web unit and component tests |
| `npm --prefix packages/open-oracle test` | Open Oracle pricing, equivalences and service (no network) |
| `npm --prefix apps/backend run test:oracle` | Backend price source, execution gate, `/api/oracle/*` and region mirror |
| `node packages/open-oracle/scripts/service-live.mjs` | Live Open Oracle acceptance against the public providers (network) |
| `npm run docs:check` | README contract, status, retired registry, fonts, language, links, Markdown and Mermaid |
| `npm run docs:write` | Regenerates README headings, blocks and graphics from `docs/readme/*.json` |

Backend suites need a disposable database. Guides:
[testing](docs/development/TESTING.md) ·
[local development](docs/development/LOCAL_DEVELOPMENT.md) ·
[engineering reference](docs/development/ENGINEERING_REFERENCE.md).

<a name="releases"></a>

## <img src="docs/assets/readme/icons/tag.svg" width="30" height="30" alt="tag icon" /> Versioning and releases

The current official platform release is **v0.18.0** (2026-12-30).
It refreshes the three [Openfund indicators](docs/trading/INDICATORS.md): order
blocks sit at their true prices, and signals and alerts come once, from closed
candles; measured signal direction did not become more accurate
([report](docs/reviews/indicator-refresh/README.md)). Every page has its own
browser-tab title, with the live price on charts, and twenty-eight reported
faults of the website, terminal, Open Chart, Backstage and backend are fixed.
The status register records the last verified deployment separately.
Tags are `vMAJOR.MINOR.PATCH`, allocated from Conventional Commits; Open Trade
has its own `open-trade-vX.Y.Z` line. `/version` returns the deployed version,
commit and whether the build is official; merging deploys nothing.

[Release runbook](docs/deployment/RELEASES.md) ·
[Changelog](CHANGELOG.md) ·
[All releases](https://github.com/algomanlife/openfund/releases)

<a name="roadmap"></a>

## <img src="docs/assets/readme/icons/route.svg" width="30" height="30" alt="route icon" /> Roadmap

The road through 2027 has four quarters: finish the platform and publish the
apps and version 1.0.0, grow with traders, add cTrader and MetaTrader, then take
the first steps in the real market. These are goals, not promises; dates can
move. Behind them are seven engineering phases, and a phase advances only on
evidence. Website: [Roadmap](https://openfi.cloud/en/roadmap); summary:
[ROADMAP.md](ROADMAP.md); goals and dependencies:
[product roadmap](docs/roadmap/PRODUCT.md); acceptance gates:
[milestones](docs/roadmap/MILESTONES.md).

<!-- roadmap -->

<a href="https://openfi.cloud/en/roadmap"><img src="docs/assets/readme/roadmap-2027.svg" width="100%" alt="The 2027 roadmap: four quarters and their goals" /></a>

| Quarter | State | Goals |
| --- | --- | --- |
| Q1 2027 · Finish and launch | in progress | Platform complete · Apps on Google Play and the App Store · Stable version 1.0.0, with its code |
| Q2 2027 · Grow with traders | planned | 1,000 active traders in challenges · Openfund Premium League, round two |
| Q3 2027 · Your platform, our challenge | planned | cTrader joins the supported platforms · MetaTrader joins the supported platforms |
| Q4 2027 · Toward the real market | planned | A first pilot of copying the best · An outside audit of the smart contracts · New sources of income |

<img src="docs/assets/readme/roadmap.svg" width="100%" alt="Engineering phases and their states" />

| Phase | State | Scope |
| --- | --- | --- |
| 01 Platform foundation | delivered | Application, charting and market feeds |
| 02 Trading core | in progress | Simulation delivered; commercial evaluation open |
| 03 Product experience | in progress | Core views delivered; wallet acceptance open |
| 04 Production infrastructure | in progress | Config and CI delivered; deployed acceptance open |
| 05 Advanced trading | planned | Execution and authentic depth have gates |
| 06 Openfund Protocol | planned | Venue adapters, aggregation and routing |
| 07 Ecosystem expansion | in progress | Open Chart live; Open Trade and Open Bot candidates |

<!-- /roadmap -->

<a name="security"></a>

## <img src="docs/assets/readme/icons/shield.svg" width="30" height="30" alt="shield icon" /> Security

| Control | Implementation |
| --- | --- |
| Identity | Sign-In with Ethereum on Arbitrum One |
| Sessions | Server-side, HttpOnly cookies |
| Authorization | Every record scoped to its owner on the server |
| Payments | The chain verifier decides; the browser never does |
| Browser | Strict Content Security Policy |
| Scanning | CodeQL, Semgrep, Trivy, OSV-Scanner, OWASP ZAP baseline, gitleaks and dependency review in CI; CodeQL, Semgrep, Trivy, dependency review and the secret scans are required checks on `main` |
| Operators | Named operator credentials with batched monitoring ([ADR 0076](docs/decisions/0076-operator-credentials-and-batched-monitoring.md)); owner step-up for money-moving admin actions ([ADR 0077](docs/decisions/0077-step-up-for-money-moving-admin-actions.md)) |
| Operations reviews | The OPS series of the latest release ([reviews index](docs/reviews/README.md)), including price-outage halts (OPS N2); load figures there are local measurements, never production capacity |
| On-chain records | Testnet only (Arbitrum Sepolia): certificate `0x848C…DE8C` and trade ledger `0x9A4f…B227` deployed; image and account contracts prepared, not deployed; no mainnet deployment and no audit ([ADR 0063](docs/decisions/0063-on-chain-certificates-and-trade-ledger.md), [ADR 0073](docs/decisions/0073-account-state-and-certificate-images.md)) |

The November 2026 [self-assessment](docs/security/SECURITY-AUDIT-2026-11.md) and
the [27 November assessment](docs/security/SECURITY-ASSESSMENT-2026-11-27.md)
are internal assessments, not independent audits (no third party has
audited Openfund); open findings and their states are in the
[remediation report](docs/security/SECURITY-REMEDIATION-2026-11.md).
Report vulnerabilities privately through [SECURITY.md](SECURITY.md).

<a name="docs"></a>

## <img src="docs/assets/readme/icons/book.svg" width="30" height="30" alt="book icon" /> Documentation map

Every area of the [documentation index](docs/README.md), generated from it so
new documents appear here automatically.

<!-- docs-map -->

| | Area | Start with |
| --- | --- | --- |
| <img src="docs/assets/readme/icons/apps.svg" width="20" height="20" alt="apps icon" /> | [Product and Business](docs/README.md#product-and-business) | [Platform tour](docs/product/PLATFORM_TOUR.md) · [Overview](docs/product/OVERVIEW.md) · [Vision](docs/product/VISION.md) · +5 more |
| <img src="docs/assets/readme/icons/topology.svg" width="20" height="20" alt="topology icon" /> | [Architecture](docs/README.md#architecture) | [System](docs/architecture/ARCHITECTURE.md) · [Platform reference: infrastructure, repository map, tests, security controls](docs/architecture/PLATFORM_REFERENCE.md) · [Flows](docs/architecture/FLOWS.md) · +4 more |
| <img src="docs/assets/readme/icons/browser.svg" width="20" height="20" alt="browser icon" /> | [Website](docs/README.md#website) | [Content architecture and ownership](docs/website/CONTENT_ARCHITECTURE.md) · [Product rules and launch blockers](docs/product/PRODUCT_RULES.md) · [Website expansion spec](docs/website/WEBSITE_EXPANSION.md) · +4 more |
| <img src="docs/assets/readme/icons/candles.svg" width="20" height="20" alt="candles icon" /> | [Trading](docs/README.md#trading) | [Unified accounts and Free Trial](docs/trading/UNIFIED_ACCOUNTS.md) · [Journal metrics](docs/trading/JOURNAL_METRICS.md) · [Prop Trading](docs/trading/PROP.md) · +7 more |
| <img src="docs/assets/readme/icons/coins.svg" width="20" height="20" alt="coins icon" /> | [Governance and Economy](docs/README.md#governance-and-economy) | [GOVERNANCE.md](GOVERNANCE.md) · [ECONOMY.md](ECONOMY.md) · [Operating governance: decisions, approvals and access](docs/governance/OPERATING_GOVERNANCE.md) · +4 more |
| <img src="docs/assets/readme/icons/wallet.svg" width="20" height="20" alt="wallet icon" /> | [Wallet and Identity](docs/README.md#wallet-and-identity) | [Wallet, networks and sessions](docs/wallet/IDENTITY.md) · [Authentication technical reference](docs/architecture/WALLET_AUTHENTICATION.md) |
| <img src="docs/assets/readme/icons/coins.svg" width="20" height="20" alt="coins icon" /> | [Economy and partner programs](docs/README.md#economy-and-partner-programs) | [Economy overview](docs/economy/README.md) · [Business model and operations overview](docs/economy/BUSINESS_MODEL.md) · [Business model in detail](docs/economy/BUSINESS_DETAIL.md) · +4 more |
| <img src="docs/assets/readme/icons/bolt.svg" width="20" height="20" alt="bolt icon" /> | [Payments](docs/README.md#payments) | [Payment verification and recovery](docs/payments/VERIFICATION.md) · [Payment activation checklist](docs/payments/ACTIVATION.md) · [SIWE and DePay domain check](docs/payments/DOMAIN_READINESS.md) · +7 more |
| <img src="docs/assets/readme/icons/package.svg" width="20" height="20" alt="package icon" /> | [Protocol (dormant)](docs/README.md#protocol-dormant) | [Overview](docs/protocol/OVERVIEW.md) · [Architecture](docs/protocol/ARCHITECTURE.md) · [Development](docs/protocol/DEVELOPMENT.md) · +1 more |
| <img src="docs/assets/readme/icons/link.svg" width="20" height="20" alt="link icon" /> | [Integrations](docs/README.md#integrations) | [Open Oracle](docs/integrations/OPEN_ORACLE.md) · [Oracle architecture](docs/architecture/OPEN_ORACLE_ARCHITECTURE.md) · [GAACP methodology](docs/research/OPEN_ORACLE_METHODOLOGY.md) · +26 more |
| <img src="docs/assets/readme/icons/server.svg" width="20" height="20" alt="server icon" /> | [Deployment](docs/README.md#deployment) | [Unified releases](docs/deployment/RELEASES.md) · [Release and deployment checklists](docs/deployment/CHECKLISTS.md) · [Operations and monitoring](docs/operations/README.md) · +8 more |
| <img src="docs/assets/readme/icons/terminal.svg" width="20" height="20" alt="terminal icon" /> | [Development](docs/README.md#development) | [Local setup](docs/development/LOCAL_DEVELOPMENT.md) · [Developer portal source](docs/developer-portal/README.md) · [Testing and CI](docs/development/TESTING.md) · +13 more |
| <img src="docs/assets/readme/icons/shield.svg" width="20" height="20" alt="shield icon" /> | [Security](docs/README.md#security) | [Reporting policy](SECURITY.md) · [Architecture and release gates](docs/security/SECURITY.md) · [November 2026 assessment](docs/security/SECURITY-AUDIT-2026-11.md) · +3 more |
| <img src="docs/assets/readme/icons/scale.svg" width="20" height="20" alt="scale icon" /> | [Legal](docs/README.md#legal) | [Licensing audit and compatibility report](docs/legal/LICENSING.md) · [Production dependency licenses](docs/legal/DEPENDENCY_LICENSES.md) · [PineTS (AGPL) report](docs/legal/PINETS.md) · +1 more |
| <img src="docs/assets/readme/icons/route.svg" width="20" height="20" alt="route icon" /> | [Roadmap](docs/README.md#roadmap) | [Seven-phase overview](ROADMAP.md) · [Product](docs/roadmap/PRODUCT.md) · [Engineering](docs/roadmap/ENGINEERING.md) · +2 more |
| <img src="docs/assets/readme/icons/topology.svg" width="20" height="20" alt="topology icon" /> | [Architecture Decisions](docs/README.md#architecture-decisions) | [ADR index](docs/decisions/README.md) · [Purchases, invoices and withdrawal requests](docs/decisions/0009-challenge-purchases-and-payment-verification.md) · [Gateway routing](docs/decisions/0001-product-gateway-routing.md) · +3 more |
| <img src="docs/assets/readme/icons/brush.svg" width="20" height="20" alt="brush icon" /> | [Brand, evidence and historical material](docs/README.md#brand-evidence-and-historical-material) | [Brand assets](docs/assets/brand/README.md) · [Screenshot gallery and provenance](docs/assets/screenshots/README.md) · [Asset inventory](docs/assets/README.md) · +4 more |
| <img src="docs/assets/readme/icons/archive.svg" width="20" height="20" alt="archive icon" /> | [Historical records](docs/README.md#historical-records) | [reviews and audit index](docs/reviews/README.md) · [archive](docs/reviews/_archive/README.md) · [2026-11-03 website audit](docs/reviews/website-refresh/AUDIT.md) |

<!-- /docs-map -->

<a name="license"></a>

## <img src="docs/assets/readme/icons/license.svg" width="30" height="30" alt="license icon" /> License

Openfund is open source under the [Apache License 2.0](LICENSE)
([ADR 0060](docs/decisions/0060-open-source-license.md)). Redistributions and
derivative works must keep the [NOTICE](NOTICE), which credits Openfund by
name; the license grants no rights to the Openfund name or logos. The
investor pack, `brand/` trademarks, `indicators/` and the GPL-2.0
`packages/openfund-protocol/` import keep their own terms. The web bundle
includes AGPL-3.0-only PineTS and the Vela Pine addon; its complete source is
this repository at the commit reported by `/version`. Details:
[licensing report](docs/legal/LICENSING.md). Third-party components keep their
own terms:

<!-- license:summary -->

| Component | License |
| --- | --- |
| Forex Factory scraper, ehsanrs2 | GPL-3.0 |
| Vela charting library | Apache-2.0 + NOTICE |
| Vela Pine addon | AGPL-3.0-only |
| PineTS | AGPL-3.0-only |
| MetaMask SDK | ConsenSys proprietary license |
| Reown AppKit | Reown Community License Agreement and WalletConnect Community License Agreement |
| LuxAlgo trade journal and journal-core | MIT |
| Trade Radar logic adapted from drkxbt/whales | MIT |
| Heatmap treemap layout adapted from drkxbt/charts | MIT |
| UIkit 3.25.34, YOOtheme GmbH | MIT |
| Gains Network SDK | MIT |
| DePay Payment Widget | MIT |
| Openfund Protocol | GPL-2.0 |
| Dastkhat, Dastkhat Arabic and Dastkhat FaNum fonts | SIL Open Font License 1.1 |
| Ubuntu font | Ubuntu Font Licence 1.0 |
| Simple Icons | CC0-1.0 |
| TradingView logo | Brand-owner terms |
| Interactive day/night toggle design | MIT |
| Black hole sound on the gateway: sonification of the black hole at the centre of the Perseus galaxy cluster, NASA/CXC/SAO/K. Arcand, SYSTEM Sounds | No copyright asserted by NASA/SAO for Chandra content |
| Public service brand assets | Brand-owner terms |
| npm packages | Per package |
| Directus | MSCL-1.0-GPL |

Generated from [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md), the authoritative list with license texts.

<!-- /license:summary -->

<a name="retired"></a>

## <img src="docs/assets/readme/icons/archive.svg" width="30" height="30" alt="archive icon" /> Retired and no longer used

<!-- retired:summary -->

| Item | Status | Replacement |
| --- | --- | --- |
| Irancell font files (`irancell-*.ttf`) and their byte-identical copies `openfund-1.ttf`–`openfund-5.ttf` | retired | Dastkhat v1.210 — [typography policy](docs/design/DESIGN_SYSTEM.md#typography-and-font-tokens) |
| Renamed Irancell derivatives "Openfund Persian" (`openfund-persian-*-v4.woff2`), Backstage `/persian.woff2`, certificate face `OpenfundCertificateFa` | retired | Dastkhat v1.210 (`/assets/fonts/dastkhat/`); certificate face `Dastkhat Certificate` |
| Standalone Vazirmatn copies (`Vazirmatn.ttf`, `Vazirmatn-LICENSE.txt`, Google Fonts `family=Vazirmatn`, `typeface="Vazirmatn"`) | retired | Dastkhat v1.210, which is based on Vazirmatn (SIL OFL 1.1) and credits it |
| Superseded platform releases v0.6.5 and v0.7.0 as the README's current release | retired | The latest official release recorded in [docs/status/status.json](docs/status/status.json) |
| Dated README galleries ("Recent … captures — YYYY-MM-DD", "Full product gallery — recorded v0.6.5", the v0.4.4 capture set in `docs/assets/screenshots/readme/`) | retired | One curated gallery generated from [docs/assets/gallery/gallery.json](docs/assets/gallery/gallery.json); the old sets are in [docs/reviews/_archive/readme-galleries/](docs/reviews/_archive/readme-galleries/README.md) |
| Superseded release review snapshots (`docs/reviews/v0.4.1`, `v0.6.5`, `release-0.6.5`, `release-0.6.6`) | retired | Kept as history under [docs/reviews/_archive/](docs/reviews/_archive/README.md); current state lives in [docs/status](docs/status/README.md) |
| Vanilla JS/CSS legacy layer (`apps/web-react/public/legacy/`) | legacy-only pending removal | React application (`apps/web-react/src/`) |
| Tracked `dist/` classic static snapshot (frozen classic site, asset mirror and script copies) | retired | `apps/web-react/public/` (served assets and the legacy runtime), written by `npm run build:charts` |
| Openfund Protocol (dormant import of mux-protocol, `packages/openfund-protocol/`) | dormant | None — not retired; not built, shipped or operated ([provenance](packages/openfund-protocol/PROVENANCE.md)) |
| Automatic free demo account (`demo_accounts.account_type = 'free_demo'`, 100,000 virtual USD created at sign-in) | legacy-only pending removal | Request-based 14-day Free Trial on the `free-trial` plan ([ADR 0062](docs/decisions/0062-request-based-free-trial.md)); existing rows are deleted by `npm --prefix apps/backend run retire-free-demo` |
| Two-card product gateway on /:locale/home (Prop and Perpetual product cards with terminal illustrations, the pointer-parallax network background and the perpetual technical-features strip) | retired | One-screen Openfund gateway: an animated solar-system scene under the hero line (`apps/web-react/src/features/home/solarScene.ts`); since 2026-12-08 the four Openfund products as app tiles (see `home-gateway-actions`) |
| The three gateway buttons on /:locale/home: Start trading, Buy a challenge and Trading rules (`solar-trade`, `solar-buy`, `solar-rules`) | retired | A row of four product tiles, Openfund Prop, Open Chart, Open Trade and Open Bot, from the same list as the header product switcher (`apps/web-react/src/features/navigation/products.ts`); the black hole sound toggle stays |
| Second-region (Liara) deployment paths: `deploy-liara-iran*.yml` workflows, `infra/liara-iran*`, `scripts/liara/`, `.liaraignore` and the geographic-redirect readiness script | retired | One global region on Render — [ADR 0071](docs/decisions/0071-single-global-region.md) |
| Challenges page wallet showcase with illustrative demo wallets (`WalletShowcase.tsx`, `wallet-showcase.css`, its unit and browser tests) | retired | None — owner decision: public pages show real data or nothing |
| Regional synchronization, account handoff and runtime modes in the backend: `regional-sync.js`, `regional-admin.js`, `regional-ownership.js`, `edge-client-ip.js`, the `/sync/v1`, `/admin/regional` and `/accounts/remote` routes and the `sync` role | retired | One global region; `region.js` accepts only `GLOBAL` — [ADR 0071](docs/decisions/0071-single-global-region.md) |
| Geographic runtime redirect generation and region-choice cookie middleware (ADR 0071) | retired | Single canonical Render origin; country selects a language only |
| Regional application selectors, peer status probes and the Iran-access announcement seed (ADR 0071) | retired | Single GLOBAL runtime and published CMS snapshot fallback |
| TradingView news widget, footer news destination and widget CSP permissions | retired | Forex Factory /:locale/news and the existing terminal News tab |
| Alternate new-sale funded payout schedule | retired | Purchased model reward cycles; ADR 0072 |
| Liara service logo `apps/web-react/public/assets/liara-logo.svg` and its brand-notice entry | retired | None — the hosting credit was removed with the second region (ADR 0071) |
| IP-database country source: `apps/backend/geo-ipdb.js`, `GEO_COUNTRY_SOURCE=ip-database`, `GEOIP_DB_PATH`, `GEO_CLIENT_HOP`, `GEO_FALLBACK_LOCALE` | dormant | Cloudflare `CF-IPCountry` (the default and only deployed source) |
| Public operator page `/:locale/operations/payouts` (`PayoutOperations.tsx`) | retired | Backstage **Payout requests** — the only operator console |
| Operator calendar import `POST /admin/calendar/import` and `GET /admin/calendar/status` (`validateCalendarImport`, `calendarAdminRoutes` in `conduct.js`) | retired | The automatic Forex Factory retrieval (`news-coverage.js`), the only rule-calendar source (ADR 0079) |
| The terminal Chart tab (`/:locale/{prop,perpetual}/chart`, the trading workspace in chart layout with Quick Trade) | retired | Open Chart in the terminal (`/:locale/{prop,perpetual}/openchart`): symbol tabs and symbol search; old Chart links redirect there |
| The opt-in `.ds-card` and `.ds-chip` primitives in `apps/web-react/src/styles/design-system.css` | retired | UIkit `uk-card` and `uk-label`, themed with the same tokens (ADR 0081, docs/design/UIKIT.md) |

Generated from [docs/development/RETIRED.json](docs/development/RETIRED.json); details and reference counts in [RETIRED.md](docs/development/RETIRED.md).

<!-- /retired:summary -->

<a name="contributing"></a>

## <img src="docs/assets/readme/icons/users.svg" width="30" height="30" alt="users icon" /> Contributing

Start with [CONTRIBUTING.md](CONTRIBUTING.md): branch from `main`, use
Conventional Commits and open a pull request using the template; required
checks must pass and merging does not deploy. Coding agents follow
[AGENTS.md](AGENTS.md).

**Every merge keeps the repository current.** A pull request that changes a
product, feature, app, package, dependency, screenshot, release or status
updates the matching file in `docs/readme/` (or `docs/status/status.json`,
`gallery.json`, `CHANGELOG.md`) and runs `npm run docs:write` in the same
pull request. CI rejects a README that is out of sync with its data, drops
below its minimums, or misses a directory, and the docs-impact gate rejects a
code change that updates no record. The full rule is the
[README structure contract](docs/development/README_STRUCTURE.md).

Questions: [SUPPORT.md](SUPPORT.md) · [Code of conduct](CODE_OF_CONDUCT.md) ·
[Repository governance](docs/development/REPOSITORY_GOVERNANCE.md).
