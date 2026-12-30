# Changelog

## Unreleased

- The "Charts by Vela" text beside the Openfund mark is removed from every chart, by owner decision ([record](docs/integrations/VELA_UPGRADE.md#attribution-rule)). Vela stays credited on the website home page, the README and the shipped notices.
- Migration requests: evidence changes and the submission of a request are processed strictly one after the other, and a refused upload leaves no file in storage.
- The heading of the Persian Markets page no longer repeats the word "markets".
- README refresh for v0.18.0: release text, project overview, feature list, status and 35 captures of the production deployment, with new Markets, Governance and Openfund indicators rows.

## v0.18.0 — 2026-12-30

- **Release summary.** The three Openfund indicators are refreshed, every page has its own browser-tab title, and twenty-eight reported faults are fixed across the website, terminal, Open Chart, Backstage and backend. Published at `4cf47ce` and deployed to GLOBAL (Render). See the [official release](https://github.com/algomanlife/openfund/releases/tag/v0.18.0).
- Openfund indicators refreshed ([ADR 0094](docs/decisions/0094-indicator-refresh.md), [report](docs/reviews/indicator-refresh/README.md)):
  - **Drawings.** Order blocks in Price Action Concepts no longer read `NaN (NaN%)`, follow the timeframes chosen in the settings and are drawn at their true prices. Smart Money Concepts removes broken blocks and filled gaps reliably. Open Algo's targets and stop scale with volatility, so they also fit currencies.
  - **Signals and alerts.** They come from closed candles only and are raised once; alerts that could never fire now work, and every kind has a switch.
  - **Look and name.** One palette for light and dark, clearer labels and setting groups, and the former brand is gone. Saved settings keep working; a saved Open Algo *Strength* now counts in ATR.
  - **Accuracy.** Measured on 18 real series: the signals' direction did not become more accurate, and no signal type shows a proven edge.

- Fixes for the twelve issues of the December 30 audit of the website, terminal and Open Chart, by Claude:
  - **Terminal and charts.** Position boxes and buy/sell markers sit on the chart's own candles on every timeframe, weeks and months included ([#665](https://github.com/algomanlife/openfund/issues/665)); the right market tab comes back after a reload, and closing another tab keeps the view ([#666](https://github.com/algomanlife/openfund/issues/666)); a tab changed on another device shows its new market in Open Chart ([#667](https://github.com/algomanlife/openfund/issues/667)); candles and price freshness follow the server time when the visitor's clock is wrong ([#668](https://github.com/algomanlife/openfund/issues/668)); the leverage pointer no longer covers the preset buttons and the disabled order button is readable ([#671](https://github.com/algomanlife/openfund/issues/671)); the terminal and chart pages have a heading for screen readers ([#672](https://github.com/algomanlife/openfund/issues/672)). The local demo engine, used only as a fallback, handles pending orders and margin correctly ([#664](https://github.com/algomanlife/openfund/issues/664)).
  - **Markets.** The newest price wins, a late catalogue clears the error, and markets the venue has retired say "Not tradable" instead of "0.001×" and "Open" ([#669](https://github.com/algomanlife/openfund/issues/669)).
  - **Pages and text.** The economy menu is styled on every page and the governance note is translated ([#670](https://github.com/algomanlife/openfund/issues/670)); status labels, the News title and the Copy button of the developer docs are in place ([#673](https://github.com/algomanlife/openfund/issues/673)); words left in English, wrong letters, digits and word order are corrected ([#674](https://github.com/algomanlife/openfund/issues/674)); the status page says "all services" only when every one was measured and is up ([#675](https://github.com/algomanlife/openfund/issues/675)).
- The AGPL-licensed `ua-parser-js` 2.x, which RainbowKit brought into the web bundle, is gone: a small module of our own (`apps/web-react/src/wallet/platform.ts`) names the operating system for the wallet window, and an npm override installs the MIT 1.x line. [Licensing](docs/legal/LICENSING.md) is corrected.
- Fixes for the sixteen bugs of the second December 29 review, by Claude:
  - **Terminal and charts.** Each chart tab keeps its own timeframe ([#642](https://github.com/algomanlife/openfund/issues/642)); the five stock markets with an underscore in the symbol have funding and details again ([#643](https://github.com/algomanlife/openfund/issues/643)); the fills table names buys and sells in the page language ([#657](https://github.com/algomanlife/openfund/issues/657)); every chart shows the "Charts by Vela" link that Vela's NOTICE requires ([#646](https://github.com/algomanlife/openfund/issues/646)).
  - **Portfolio and Journal.** The Orders tab applies the side filter and no longer shows a position status it cannot apply ([#655](https://github.com/algomanlife/openfund/issues/655)). The CSV import names the real line of the file and counts a rebate as money received; the fee column decides which sign is a cost, and a note says so ([#656](https://github.com/algomanlife/openfund/issues/656)).
  - **Website.** The risk/reward calculator marks the value that is on the wrong side ([#644](https://github.com/algomanlife/openfund/issues/644)); the wallet button on the challenges page is translated in all languages ([#645](https://github.com/algomanlife/openfund/issues/645)).
  - **Support.** A trader's reply reopens an answered or resolved message, and the Backstage list and dashboard show what waits for an answer ([#647](https://github.com/algomanlife/openfund/issues/647)).
  - **Backstage.** Tournament, award and migration-firm dialogs start from the current status ([#648](https://github.com/algomanlife/openfund/issues/648)); a firm is edited in place, can be renamed and its website removed ([#649](https://github.com/algomanlife/openfund/issues/649)); audit pages have no gaps and filters return only what matches ([#651](https://github.com/algomanlife/openfund/issues/651)).
  - **Backend.** One payment transaction pays one airdrop claim ([#650](https://github.com/algomanlife/openfund/issues/650)); a required text field of spaces is refused ([#652](https://github.com/algomanlife/openfund/issues/652)); an impossible date in search analytics is a 400 ([#653](https://github.com/algomanlife/openfund/issues/653)); a live trade whose submission was lost in a restart goes to reconciliation after ten minutes ([#654](https://github.com/algomanlife/openfund/issues/654)).
- Dependency refresh (2026-12-29). Runtime: Vela 0.11.5 to 0.11.9 with vela-pinets 0.3.8 (chart dialogs open whole over the page, a resize keeps an open drawing editor), viem 2.58.16 and TanStack Query 5.109.0. Tooling: Vite 8.4.6 in Open Trade, tar 8.2.3 in the desktop packagers, js-yaml 5.6.2 and OSV-Scanner 2.8.1. Both Openfund patches to Vela applied unchanged; see [Vela upgrade](docs/integrations/VELA_UPGRADE.md#upgrade-to-vela-0119-2026-12-29). Held back: Directus 12.8.0 (irreversible CMS migration and MCP OAuth on by default, needs a backup and a rehearsal), wagmi 3 (RainbowKit accepts only wagmi 2), sass-embedded 2 (Vite accepts only 1) and python-dateutil 4 (major version, pinned with the calendar scraper).
- Browser-tab titles ([ADR 0093](docs/decisions/0093-page-title-system.md)):
  - Every page has its own title in all eight languages, and it changes on every navigation. The terminal no longer keeps the title of the page before it.
  - The terminal and Open Chart show the open symbol with its live price, also in a background tab. A price that stopped updating is marked with `⏸`. The Open Trade app does the same.
  - Error pages have their text and title in all eight languages, and Backstage names the open section.
  - One registry and one structure serve the site and the server; a new route without a title in every language fails the checks ([Page titles](docs/website/PAGE_TITLES.md)).
- README refresh for v0.17.0: release text, project overview, feature list, status and 28 gallery captures of the production deployment, with the new Council NFT page.

## v0.17.0 — 2026-12-29

- **Release summary.** A new Council NFT page presents the pass to the council and its governance rule, and ten reported bugs are fixed in the news rules, charts, legal pages, content fallback, Trade Radar, Open Oracle mirror, Open Trade, Heatmap and Perpetual portfolio. Published at `e71d39b` and deployed to GLOBAL (Render). See the [official release](https://github.com/algomanlife/openfund/releases/tag/v0.17.0).
- Fixes for the ten bugs of the December 29 review, by Claude:
  - **News rules.** A past high-impact event stays in the rule calendar when a later retrieval holds the same title ([#628](https://github.com/algomanlife/openfund/issues/628)).
  - **Charts.** Prop, Perpetual and Open Chart keep separate browser copies of a wallet's drawings and settings, like the server does; unsent work of one product no longer gets lost or saved into another ([#629](https://github.com/algomanlife/openfund/issues/629)).
  - **Legal pages.** Terms, privacy and tournament terms show every published paragraph when the languages differ in length ([#630](https://github.com/algomanlife/openfund/issues/630)).
  - **Content and market data.** The CMS fallback copy is stored again after a failed write ([#631](https://github.com/algomanlife/openfund/issues/631)), a silent Trade Radar feed reconnects and is no longer shown as live ([#632](https://github.com/algomanlife/openfund/issues/632)), and a mirrored Open Oracle marks its prices stale when the upstream is lost ([#637](https://github.com/algomanlife/openfund/issues/637)). Stored CMS answers and cached Radar wallets now have an upper limit.
  - **Open Trade.** The session is restored as soon as the backend answers again ([#633](https://github.com/algomanlife/openfund/issues/633)).
  - **Heatmap and Perpetual portfolio.** Search finds a market on an upper level of its group ([#634](https://github.com/algomanlife/openfund/issues/634)); side and action are shown in the page language ([#635](https://github.com/algomanlife/openfund/issues/635)); performance opens on the collateral of the latest closing event ([#636](https://github.com/algomanlife/openfund/issues/636)). The new Arabic, Russian, Chinese, Spanish, French and German strings have not been reviewed by native speakers.
- Council NFT ([ADR 0092](docs/decisions/0092-council-nft.md)). A new animated page, `/:locale/council-nft` in the Economy menu, presents the pass to the council: ten council passes, one per seat, and a limited number of observer passes. New governance rule: only Council NFT holders can enter the council and only a wallet holding a council pass can vote. GOVERNANCE.md, the Governance page and the whitepaper state it. Nothing is on sale; price, artwork, network and marketplace are to be announced, and the ownership check is not built yet. The new Arabic, Russian, Chinese, Spanish, French and German strings have not been reviewed by native speakers.
- README refresh for v0.16.2: release text, status and 26 gallery captures of the production deployment.

## v0.16.2 — 2026-12-25

- **Release summary.** Fifteen reported bugs are fixed in charts, Trade Radar, Portfolio, Journal, Labs, the inbox and the referral page. Published at `56150f4` and deployed to GLOBAL (Render). See the [official release](https://github.com/algomanlife/openfund/releases/tag/v0.16.2).
- Fixes for fifteen reported bugs, by Claude:
  - **Charts.** Drawings and settings made while the server is unreachable are kept through a reload and sent again; a newer copy from another device still wins ([#609](https://github.com/algomanlife/openfund/issues/609)).
  - **Trade Radar and Markets.** Long and short trader counts and the wallet filter use every holder, not the eight largest ([#611](https://github.com/algomanlife/openfund/issues/611)); the live tape offers the symbols it follows and says when one is not covered ([#612](https://github.com/algomanlife/openfund/issues/612)); a market found in the site search opens filtered to that market ([#610](https://github.com/algomanlife/openfund/issues/610)).
  - **Portfolio and Journal.** Sorting by PnL follows the net PnL shown, with open positions last ([#616](https://github.com/algomanlife/openfund/issues/616)); journal search treats `%` and `_` as text ([#617](https://github.com/algomanlife/openfund/issues/617)); a note started from the calendar keeps its section and an open draft keeps its text ([#613](https://github.com/algomanlife/openfund/issues/613)); tags of trade notes split on Persian and Chinese commas ([#614](https://github.com/algomanlife/openfund/issues/614)); section buttons work in the "All accounts" view ([#615](https://github.com/algomanlife/openfund/issues/615)); Perpetual hides controls that had no effect, and its CSV export follows the market filter ([#623](https://github.com/algomanlife/openfund/issues/623)).
  - **Labs, inbox, referral.** The sale opens on the page when its countdown ends ([#619](https://github.com/algomanlife/openfund/issues/619)); tournament notifications are sentences with a link ([#618](https://github.com/algomanlife/openfund/issues/618)); Copy reports a failure ([#620](https://github.com/algomanlife/openfund/issues/620)).
  - **Languages.** Notes of the CSV analyzer ([#621](https://github.com/algomanlife/openfund/issues/621)) and the status and error text of account cards ([#622](https://github.com/algomanlife/openfund/issues/622)) follow the page language. The new Arabic, Russian, Chinese, Spanish, French and German strings have not been reviewed by native speakers.
- README refresh for v0.16.1: release text, feature list, status and 26 gallery captures of the production deployment, with the Trade Radar bubbles and the redesigned Ambassador and Roadmap pages.

## v0.16.1 — 2026-12-24

- **Release summary.** Trade Radar shows the heaviest positions of Hyperliquid and Gains as moving bubbles, Portfolio and Journal have a new layout, and the Ambassador and Roadmap pages are redesigned. Published at `487200e` and deployed to GLOBAL (Render). See the [official release](https://github.com/algomanlife/openfund/releases/tag/v0.16.1).
- Trade Radar opens on **position bubbles**: the heaviest open positions of Hyperliquid and Gains in one moving field. Each bubble is one position; a click or tap opens its value, entry, mark, liquidation, leverage and wallet. The drift can be paused and follows the reduced-motion setting. A new read-only endpoint, `GET /radar/whales`, serves both venues and names one that does not answer. The data source is now shown as two logos.
- Portfolio and Journal layout: one toolbar with the account selector and actions on the same line, labelled filters of equal width, translated side and status badges, key figures with units and colour, performance bars, and tables that become labelled cards on phones.
- Ambassador (IB) page redesign: animated drawings for the two partner roles, a four-step referral path, conditions as cards, and a slider that applies the 10% rule to an amount. Rules, forms and rates are unchanged.
- Roadmap for 2027, with a redesigned page (`/:locale/roadmap`). An animated route leads from today through four quarters: finish and launch (platform, Google Play and App Store apps, version 1.0.0 with its code), grow with traders (1,000 active challenge traders as a target, Premium League round two), cTrader and MetaTrader, then the first steps in the real market. Each quarter has its own drawing, its goals with their state, and how to tell it is done; the motion can be paused and follows the reduced-motion setting. The page links to the whitepaper chapter, revenue model and other related pages. The whitepaper, README (new roadmap graphic), ROADMAP.md, product roadmap and milestones carry the same plan, which replaces the one-year plan of November 2026. Eight languages; the new translations have not been reviewed by native speakers.
- README refresh for v0.16.0: release text, feature list, status and 22 new gallery captures of the production deployment, including the redesigned Revenue Model page.

## v0.16.0 — 2026-12-24

- **Release summary.** The Revenue Model page is redesigned around five revenue sources, and the 36 findings of the repository review are fixed across the terminal, checkout, dashboard, journal, governance and rewards. Published at `5dd41d3` and deployed to GLOBAL (Render). See the [official release](https://github.com/algomanlife/openfund/releases/tag/v0.16.0).
- Revenue Model page redesign ([ADR 0091](docs/decisions/0091-revenue-sources-and-order.md)). The page opens with an animated flow of five revenue sources into Openfund. Challenge sales and high-volume copying of the best traders and strategies come first, each with its own drawing; chart ads, copy trading of selected traders and bot commission follow. Only challenge sales are marked live; the others are marked planned, with no rates or amounts. The scenario calculator, definitions, execution guarantee and research moved into sections that open on request. Motion can be paused and stays off under reduced motion.
- Fixes for the 36 findings of the repository review [#601](https://github.com/algomanlife/openfund/issues/601), by Claude:
  - **Numbers.** In the order ticket, Quick Trade and the calculators a decimal comma is read by the language of the page: `100,50` is 100.5 in Russian, Spanish, French and German and is never read as 10,050. A number with two readings, such as `1,000` in those languages, is refused with an explanation ([#582](https://github.com/algomanlife/openfund/issues/582), [#583](https://github.com/algomanlife/openfund/issues/583)). The Instant drawdown calculator uses the loss floor of the engine ([#584](https://github.com/algomanlife/openfund/issues/584)) and the PnL calculator charges each fee at its own price ([#585](https://github.com/algomanlife/openfund/issues/585)).
  - **Terminal.** Stop loss, take profit and trigger price are cleared when the market changes ([#587](https://github.com/algomanlife/openfund/issues/587)); Quick Trade tries again after an outage ([#586](https://github.com/algomanlife/openfund/issues/586)); the order book and trades no longer depend on the computer clock ([#591](https://github.com/algomanlife/openfund/issues/591)); refused orders, closes and SL/TP changes are explained in a sentence ([#596](https://github.com/algomanlife/openfund/issues/596)); positions in a delisted market keep their row, details and share card ([#597](https://github.com/algomanlife/openfund/issues/597)).
  - **Checkout.** Every button reports a lost connection and works again, and a retry reuses the same order key ([#588](https://github.com/algomanlife/openfund/issues/588)). A migration purchase ignores coupons, and an order at another price than the one shown is refused ([#589](https://github.com/algomanlife/openfund/issues/589)). A wallet transfer that reverted on-chain can be paid again; a transfer that may have moved money stays blocked, also after a reload ([#590](https://github.com/algomanlife/openfund/issues/590)).
  - **Dashboard, portfolio, journal, governance.** A failed refresh keeps the account list ([#592](https://github.com/algomanlife/openfund/issues/592)); prices show their own decimals ([#581](https://github.com/algomanlife/openfund/issues/581)); active portfolio filters are visible and removable on every tab ([#595](https://github.com/algomanlife/openfund/issues/595)); the journal leaves emptied pages, reports partial imports, asks before deleting and uses the local date ([#594](https://github.com/algomanlife/openfund/issues/594)); a proposal keeps its text through a network error ([#593](https://github.com/algomanlife/openfund/issues/593)); the referral page can show every referred account ([#580](https://github.com/algomanlife/openfund/issues/580)).
  - **Server.** Chain records wait out an RPC outage instead of failing for good ([#565](https://github.com/algomanlife/openfund/issues/565)). Governance: republishing after a return to draft, council handover and recusals ([#566](https://github.com/algomanlife/openfund/issues/566), [#567](https://github.com/algomanlife/openfund/issues/567), [#568](https://github.com/algomanlife/openfund/issues/568)). Rewards: one deduction for a trade that breaks two rules ([#570](https://github.com/algomanlife/openfund/issues/570)). Live funding uses the funded account and its payouts ([#571](https://github.com/algomanlife/openfund/issues/571)); the transparency figures count each account once ([#572](https://github.com/algomanlife/openfund/issues/572)); refunds cannot exceed the order price ([#573](https://github.com/algomanlife/openfund/issues/573)); invalid amounts are a 400 ([#574](https://github.com/algomanlife/openfund/issues/574)); invoices print readable names ([#575](https://github.com/algomanlife/openfund/issues/575)); migration evidence can be added again after a removal or a rejection, and the audit action is `migration_rejected` ([#576](https://github.com/algomanlife/openfund/issues/576), [#577](https://github.com/algomanlife/openfund/issues/577)); Telegram sends each message once and explorer links no longer hold each other back ([#578](https://github.com/algomanlife/openfund/issues/578), [#579](https://github.com/algomanlife/openfund/issues/579)); the first referral page visit is safe in parallel ([#569](https://github.com/algomanlife/openfund/issues/569)).
  - **Tooling.** Scripts and tests run from a folder with spaces ([#598](https://github.com/algomanlife/openfund/issues/598)); axios 1.22.0 in the web app and Open Trade ([#599](https://github.com/algomanlife/openfund/issues/599)); Open Trade loads its market list when the network returns ([#600](https://github.com/algomanlife/openfund/issues/600)).
- README refresh for v0.15.9: release text, feature list, status and 20 new gallery captures of the production deployment.

## v0.15.9 — 2026-12-23

- **Release summary.** The Prop dashboard is redesigned, reward accounting and order checks are corrected, the order book keeps each market's price precision, and Persian and Arabic text uses Dastkhat everywhere. Published at `ee58bd3` and deployed to GLOBAL (Render). See the [official release](https://github.com/algomanlife/openfund/releases/tag/v0.15.9).
- Second review round ([#550](https://github.com/algomanlife/openfund/issues/550) to [#561](https://github.com/algomanlife/openfund/issues/561), by Claude):
  - Trading: a pending limit or stop order is accepted only on the side of the mark where it can wait for its trigger; the order form names the limit in every language. After a recorded rejection, confirming the same order again sends a new order ([#561](https://github.com/algomanlife/openfund/issues/561)), and the Orders tab shows the quantity the server sized a tiered order at ([#558](https://github.com/algomanlife/openfund/issues/558)).
  - Rewards: a withdrawal records the day's equity before it changes the balance, so it is never read as a daily loss ([#550](https://github.com/algomanlife/openfund/issues/550)); news and strike deductions take the profit after the opening fee ([#551](https://github.com/algomanlife/openfund/issues/551)); realized PnL no longer falls when a reward is withdrawn ([#553](https://github.com/algomanlife/openfund/issues/553)).
  - A migration request withdrawn while a reviewer decides cannot overwrite the decision ([#554](https://github.com/algomanlife/openfund/issues/554)). Airdrop missions count purchases that were paid for ([ADR 0067](docs/decisions/0067-airdrop-achievements.md)).
  - Trade notes can be saved on challenge accounts ([#552](https://github.com/algomanlife/openfund/issues/552)); the journal analyzer groups every accepted date format by calendar day ([#555](https://github.com/algomanlife/openfund/issues/555)); negative amounts in the CSV export are numbers ([#556](https://github.com/algomanlife/openfund/issues/556)); the daily statistics name the account currency instead of DAI ([#559](https://github.com/algomanlife/openfund/issues/559)).
  - The order book and trades keep each market's price precision, and Group sums the levels of a price step ([#557](https://github.com/algomanlife/openfund/issues/557)).
  - Lockfiles download packages only from the official npm registry; a CI test checks it ([#560](https://github.com/algomanlife/openfund/issues/560)).
- Dependency refresh (2026-12-23). Runtime: Vela 0.11.2 to 0.11.5 with vela-pinets 0.3.7 and PineTS 0.13.2, UIkit 3.25.34, viem 2.58.15, WalletConnect provider 2.26.2, Electron 45.8.2 for Open Trade and Open Chart, python-dateutil 2.9.0 for the calendar runner. Tooling: Vite 8.4.5, `@vitejs/plugin-react` 6.4.0, jsdom 31, js-yaml 5, Mermaid 13, TypeScript 7.1.2 in Open Trade and Open Oracle, current `actions/*` and gitleaks-action majors, Semgrep 1.190.0, Trivy 0.77.0 and ZAP 2.17.1. Both Openfund patches to Vela are kept; see [Vela upgrade](docs/integrations/VELA_UPGRADE.md#upgrade-to-vela-0115-2026-12-23). Held back: wagmi 3 (RainbowKit accepts only wagmi 2), sass-embedded 2 (Vite accepts only 1.x), Directus 12.8.0 (needs its own database backup and runbook).
- Community news in the terminal ([ADR 0090](docs/decisions/0090-community-news-from-x.md)): a Community tab beside Book and Trades shows prominent X posts about the selected market, for forex, commodities, stocks, BTC and ETH. Third-party views, separate from the official economic calendar. Off until the owner sets `X_BEARER_TOKEN`; `X_DAILY_POSTS` caps the daily cost.
- Terminal favorites strip: in Persian and Arabic the starred markets sit at the left end of the market bar, beside More stats; left-to-right languages are unchanged.
- Persian and Arabic text uses Dastkhat in every interface language. The language names in the terminal settings (English, Spanish, French, German, Russian and Chinese) and several captions on the Arabic site and the Persian contact map, apps and governance pages fell back to the system font. A test now rejects a stylesheet stack that names Ubuntu without Dastkhat.
- Prop dashboard redesign in the terminal (`/:locale/prop/dashboard`). One account header (name, status, size, stage, short id with copy, one main action) replaces the repeated headings and links; one strip shows balance, equity, realized and unrealized PnL.
  - New performance card: the recorded balance and equity on one chart, with the target and maximum-loss lines on request, a data table, win rate, profit factor and maximum drawdown.
  - New trading-objectives card: progress towards the profit target, daily and maximum loss, trading days and the time limit, with a warning from 80% of a limit.
  - Rule violations, events and on-chain records read as sentences in every locale instead of raw codes and JSON; records show two-decimal amounts and load eight at a time. The accounts rail is compact and swipes on phones.
  - `.of-tabs` groups style page links as well as buttons, so the account section navigation looks like tabs. The open-terminal link no longer repeats the `account` parameter.
- Override vulnerable `es-toolkit` (CVE-2026-144776, a WalletConnect dependency) with 1.53.1 in the web app and Open Trade desktop.
- Challenge sales no longer stop when the economic calendar feed fails for a few hours ([#529](https://github.com/algomanlife/openfund/issues/529), [ADR 0089](docs/decisions/0089-news-calendar-outage-sales-limit.md)): news-rule plans sell while the last retrieval is at most one day old instead of 60 minutes. A failed refresh is retried after five and a half minutes instead of at once and then after 15, and the operations metrics raise `news_calendar_stale` after 60 minutes. Trading rules and news windows are unchanged.
- The service status tests run in their own database, so the live status monitor of the CI server can no longer fail the retention test. Suites with a disposable database drop it without `FORCE`, which could kill a session that was still closing and fail the file.
- Repository review fixes (issues #529 to #542, by Claude):
  - a resting order is checked against the weekend, holding and news rules again when it would fill, and is rejected instead of filling into a breach ([#530](https://github.com/algomanlife/openfund/issues/530)); an order whose contract terms no longer apply is rejected instead of failing every engine pass ([#531](https://github.com/algomanlife/openfund/issues/531));
  - failed economic calendar refreshes are logged with their reason ([#529](https://github.com/algomanlife/openfund/issues/529));
  - a lost idle database connection no longer ends the process ([#532](https://github.com/algomanlife/openfund/issues/532)); the notification relay delivers events that commit out of order ([#533](https://github.com/algomanlife/openfund/issues/533)); an unrecorded informational event no longer rolls back a purchase ([#534](https://github.com/algomanlife/openfund/issues/534)); one failing tournament registration no longer blocks the others and is retried ([#535](https://github.com/algomanlife/openfund/issues/535));
  - the journal analyzer orders trades by date and reads European amounts ([#536](https://github.com/algomanlife/openfund/issues/536)); the challenges introduction keeps its spaces ([#540](https://github.com/algomanlife/openfund/issues/540)); heatmap labels fit their tiles ([#541](https://github.com/algomanlife/openfund/issues/541));
  - command-line scripts run from paths with spaces ([#537](https://github.com/algomanlife/openfund/issues/537)), the upstream watch can update its proposal branch ([#538](https://github.com/algomanlife/openfund/issues/538)), the keyboard focus test uses fixed ticker prices ([#539](https://github.com/algomanlife/openfund/issues/539)), and `parse5` and `ws` are updated in the development tools ([#542](https://github.com/algomanlife/openfund/issues/542)).
- README refresh: the gallery shows the v0.15.8 production deployment (gateway, challenges, plan picker, terminal, Open Chart, Open Bot and Open Trade pages, Tools and Learning Centers, heatmap, radar, smart contracts, economic news and Backstage sign-in), and the text covers the terminal settings, themes and favorites strip, the five Open Oracle sources and the released support lookup. The Backstage overview, the Open Trade desktop window and Footprint stay marked as historical captures.
- Web dependency updates: TypeScript 7.1.2, Vite 8.4.4, viem 2.58.14, TanStack Query 5.108.9, React Router 7.18.8 and React types 19.3.4 (#527); the upstream registry records the new Vite version.
- Backend dependency updates: viem 2.58.14, ws 8.23.4, express-rate-limit 8.7.6 and ESLint 10.17.0 (#526); the upstream registry records the new versions.
- Repository tooling updates: markdownlint-cli2 0.25.0 and Playwright 1.66.1 (#525).

## v0.15.8 — 2026-12-20

- **Release summary.** The terminal gains a searchable settings panel, four new themes and a favorites strip, and its Details tab follows the interface direction. Published at `908146a` and deployed to GLOBAL (Render). See the [official release](https://github.com/algomanlife/openfund/releases/tag/v0.15.8).
- Terminal settings: a gear button at the end of the market bar opens a searchable settings panel, in every terminal language. Sections: Appearance (theme and language), Layout (trade panel left or right, reset), Chart (quick trade, buy/sell markers, position information), Favorites Bar (show the bar, icon, name, price, 24h change, hide closed markets), Trade Panel (trade confirmation), Order Book & Trades (show panel, compact, row flash), Notifications (corner) and Sounds (synthesized trade sounds, volume, sound per event). A signed-in wallet's settings are saved with its chart workspace (`doc:terminal-settings`); a guest's stay in this browser.
- Four new terminal themes on top of Light and Dark: Black, Retrowave, Terminal, and Color vision deficiency (blue/orange instead of green/red, chart candles included).
- Terminal favorites strip: starring a market (☆ in the market bar or the market search) pins it with its live price in the free space of the market bar; a click switches the chart to it. A signed-in wallet's list is saved with its chart workspace (`doc:terminal-favorites`) and follows it to other browsers; a guest's list stays in this browser.
- Terminal Details tab follows the interface direction: in Persian and Arabic labels sit at the start and values at the end, translated values (open, isolated, filled at your level) are no longer forced left-to-right, and the notes read right-to-left.
- Override vulnerable `semver` in Open Trade desktop; `npm audit` reports no advisories there either (Dependabot alert #255).

## v0.15.7 — 2026-12-19

- **Release summary.** The desktop header keeps its full navigation at common laptop widths, new Forex Factory titles are translated, CI runs on Node 24 actions and the web app's dependency advisories are cleared. Published at `d40a453` and deployed to GLOBAL (Render). See the [official release](https://github.com/algomanlife/openfund/releases/tag/v0.15.7).
- The desktop header tries a snug row (tighter spacing, narrower day/night switch) before the menu drawer: English keeps the full navigation at 1366 px and German and Spanish at 1440 px, and a few pixels of font metrics no longer hide it ([#516](https://github.com/algomanlife/openfund/issues/516)).
- Keep Telegram test positions off the live server feed so trade-card tests stop failing intermittently in CI ([#517](https://github.com/algomanlife/openfund/issues/517)).
- Move CI's core GitHub Actions to their Node 24 majors ([#519](https://github.com/algomanlife/openfund/issues/519)) and override vulnerable `semver` and `css-what` in the web app; `npm audit` reports no advisories ([#520](https://github.com/algomanlife/openfund/issues/520)).
- Translate three new Forex Factory titles (`G20 Meetings`, `EU Economic Summit`, `BOE Inflation Letter`) in every added locale, so the scheduled real-calendar retrieval passes again ([#515](https://github.com/algomanlife/openfund/issues/515)).

## v0.15.6 — 2026-12-16

- **Release summary.** Telegram forwards every inbox notification, SL/TP changes and an account dashboard, sends trades as picture cards with the Arbiscan link of the on-chain record and replies faster; review fixes cover rewards, market data, treasury, journal analytics and status replay. Published at `3e38a2f` and deployed to GLOBAL (Render). See the [official release](https://github.com/algomanlife/openfund/releases/tag/v0.15.6).
- Telegram sends everything the inbox shows and an account dashboard (owner-approved 2026-12-16, [ADR 0088](docs/decisions/0088-telegram-notification-channel.md)).
  - A stop loss or take profit set or changed on an open position is sent with its new levels.
  - Every in-app notification reaches Telegram: challenge results, purchase confirmations, withdrawals and rewards, support replies and tournaments. Each group has its own switch in the Telegram panel (on by default); support subjects and payout notes are never forwarded.
  - `/status` and the daily summary show balance, equity, floating PnL, open positions, daily and maximum loss used and left, profit-target progress, trading days and status, read from the same state as the terminal. The new `/positions` command lists the open positions with their floating PnL.
  - Position opened and SL/TP changes come as a picture of the trade (market, side, leverage, size, margin, entry, SL, TP), drawn on the server in the trader's language, with a button to the terminal. For challenge accounts a "View on Arbiscan" button is added to the same message once the trade's on-chain record (Arbitrum Sepolia) is confirmed; free trials have no on-chain record and get no link.
  - Trade messages arrive in about 3–4 seconds instead of 15–21: the relay runs every second, waits 3 seconds instead of 15 for a trade to commit, and wakes the sender as soon as it queues a message.
- Validate reward waits and localized guide titles. Use UTC for Gains history, validate direction and pagination, and distinguish body timeouts from invalid data.
- Recover silent Oracle streams, apply candle corrections once, and expire funding history during feed gaps.
- Preserve newer treasury reconciliations, retry uncommitted Telegram commands and stabilize support queue pagination.

- Telegram replies arrive faster: the webhook sends a reply right after queuing it, requests reuse one keep-alive connection, and a first failed attempt is retried after about one second instead of five. Every failed attempt is now logged (without the token) and kept in `telegram_outbox.last_failure` (owner report 2026-12-16: the first production reply took 7.2 s).
- Correct journal CSV interpretation, percentage drawdown, localized capital and calculator edge cases. Split large notebook exports into restorable files.
- Align analytical filters with Prop history and handle timestamp precision consistently. Split status incidents after silent periods and cancel pending startup probes on shutdown.

## v0.15.5 — 2026-12-15

- **Release summary.** The Telegram header button becomes a labelled account-switch chip, with hardened protection execution, payment recovery, account scope, market integrity and desktop reconciliation. Published at `0c23914` and deployed to GLOBAL (Render). See the [official release](https://github.com/algomanlife/openfund/releases/tag/v0.15.5).
- Terminal header Telegram button now matches the account switch: the same chip, height and radius, tinted Telegram blue, with the Telegram logo tile and the label "Get notifications in Telegram". When the header row is short of room the label folds to the logo before the tabs collapse into the menu (owner request 2026-12-15).
- Reject malformed payment logs, report missing watcher coverage, preserve scan ranges on RPC denials and recover eligible unallocated observations after 24 hours.
- Check the full wallet remainder before signing and reconcile desktop protection replies against closed trades.
- Validate the market inventory before retiring prices and resample trial accounts changed during valuation.

- Resolve crossed protections before edits and forced exits. Bind order retries and scoped writes to the selected trading account. Surface failed settlement passes.
- Keep wallet verification recoverable across a server restart, preserve confirmed attempts and isolate checkout state during order changes.
- Reconcile desktop cancellations with the mapped trading ID. Retire removed Oracle prices across streams and sample tournament equity from one database snapshot.

- Web dependency updates: Vite 8.4.2, UIkit 3.25.33, viem 2.58.13, TanStack Query 5.108.7, PostCSS 8.5.35 and sass-embedded 1.109.0 (#469); the upstream registries record the new versions.

## v0.15.4 — 2026-12-15

- **Release summary.** Telegram notifications for Prop traders and the fixes merged since v0.15.3. Published at `929410f` and deployed to GLOBAL (Render). See the [official release](https://github.com/algomanlife/openfund/releases/tag/v0.15.4).
- Telegram notifications for Prop traders (owner request 2026-12-14, [ADR 0088](docs/decisions/0088-telegram-notification-channel.md)).
  - The inbox has a Telegram panel: **Connect Telegram** opens the Openfund bot with a one-time link (10 minutes); after **Start** the chat is linked. Traders choose which events to receive and the message language, and can disconnect at any time. A Telegram-blue button beside the account switch in the terminal header opens the panel and shows a dot once Telegram is linked.
  - Messages: position opened (market, side, size, entry, leverage, margin, SL/TP); position closed, stop loss hit, take profit hit or closed by the system (exit and net PnL with balance, equity and the daily and maximum loss room left); near-fail warnings at 70% and 90% of the daily or maximum loss limit; challenge results; an optional daily summary; `/status` and `/stop` in the bot. All eight interface languages.
  - Built from committed engine records only, through a persisted outbox that respects Telegram rate limits, retries with backoff and stops when the bot is blocked. Off until the owner sets `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET` and `TELEGRAM_BOT_USERNAME` and registers the webhook.
- Preserve settled challenge balances and released margin on immediate re-entry. Retire removed Gains symbols and reconnect after price silence.
- Revalidate wallet transfers before signing and keep unacknowledged hashes recoverable. Bind Backstage logo reads to the submitted selection.
- Open Trade preserves price precision, handles local storage failures and reconciles cancellations without rolling back newer snapshots.
- Premium League includes allocated entry fees on the closing day and resolves exact ranking ties by registration UUID.

## v0.15.3 — 2026-12-14

- **Release summary.** Product pages for Open Bot, Open Chart and Open Trade, the redesigned challenges plan picker, Prop execution and payment-evidence fixes. Published at `6f171f1` and deployed to GLOBAL (Render). See the [official release](https://github.com/algomanlife/openfund/releases/tag/v0.15.3).
- Product pages for Open Bot, Open Chart and Open Trade (owner request 2026-12-13).
  - New landing pages `/:locale/bots`, `/:locale/charts` and `/:locale/trade` in every locale, with the layout and motion of the Prop page `/:locale/challenges`: the hero over the solar scene with a live piece for each product (Open Bot routes an alert through a rule to an order, Open Chart cycles symbol tabs over drawing candles, Open Trade assembles its four-chart window with a floating ticket), an intro band, a picker (alert sources, ways to chart, web or desktop) whose card, four figures and facts change with the choice and end in one action, then features, steps and short answers. Every statement restates what the product does today; there are no prices or figures of our own.
  - The first header menu follows the product: on Open Bot pages (`/bots`, `/open-bot`) it is the Open Bot menu, on Open Chart pages (`/charts`, `/openchart`) the Open Chart menu, on Open Trade pages (`/trade`, `/apps`) the Open Trade menu. Markets, News, Economy and Resources stay the same everywhere; Trading rules is a Prop menu and is left out on these pages. Each product menu is laid out like Trading challenges: six tiles in two columns beside the product's own animated card (the Open Chart window, the Open Trade desktop app with its platforms, and Open Bot's alert travelling through a rule to an order). Elsewhere the first menu stays Trading challenges.
  - The product switcher, the home gateway, the error pages and the site search now open these pages. `/:locale/open-bot`, `/:locale/openchart` and `/:locale/apps` stay as they were.
  - Challenges plan picker redesigned: the account card on one side; on the other the account size, a 2 × 2 grid of the four figures that change with it, the leverage, daily loss and time limit as chips, then the price with one primary action. The rules sit in two even columns with the selection summary as a bar under them, and its button is secondary. Percentages and leverage in the rules use Persian digits in Persian, the leverage range reads "2× to 100×" in Persian words and digits, and an empty "required profitable days" says "None" instead of a dash.
  - Hero background: the solar scene behind the challenges hero (and the new pages) now also runs in the light theme, in its pale palette, and is a little clearer in both themes while the middle stays masked behind the headline.
  - New copy is registered in fa and en, with dictionary translations in ar, ru, zh-CN, es, fr and de for the owner's translator to review. Server SEO texts and link-preview banners were generated for the three pages.
- CI browser jobs use Ubuntu 24.04 to keep Playwright system dependency installation reproducible.

- Prop market orders validate collateral, fees and protection against their execution quote. Triggered stops and targets settle before automatic challenge drawdown decisions.
- New checkout orders preserve the purchased rules through partial and delayed settlement. Solana payment discovery persists every page and retries unavailable transactions after restart. Refund confirmation records immutable chain evidence, including finalized SPL transfers on Solana.

## v0.15.2 — 2026-12-11

- **Release summary.** Site and terminal improvements and reviewed forex and metals aliases for Open Oracle. Published at `74444ea`. See the [official release](https://github.com/algomanlife/openfund/releases/tag/v0.15.2).
- Site and terminal polish (owner requests 2026-12-11, one batch).
  - Terminal header: the account switch and the symbol tab showed unstyled after moving from a website page into the terminal until a reload. React keeps the website's landing stylesheets (`legacy/style.css`, `legacy/wallet.css`) in the document after a route change, and their element rules (summary, button and select fonts) reached the terminal. The terminal now switches those two sheets off while it is mounted and back on when it leaves.
  - Default account: a trader whose only accounts are challenges had no account in scope without `?account=`, so the portfolio's account select was empty and its requests failed ("Request failed"). The terminal now opens the first running Prop account (or the first account) when none is chosen. The portfolio's select lists every Prop account by name and short id and really switches the whole terminal to the chosen one; before, it only refreshed the current account and showed raw ids.
  - Dashboard: a standing "Buy a new challenge" card under the account cards. Until the account list answers, the dashboard shows a loading state; a trader with no account no longer sees the empty dashboard for a few seconds before the Free Trial and checkout offer.
  - Accounts section of the journal: each account card adds its balance path from the ledger (with the starting capital as a dashed line), trades, win rate, the deepest realized drawdown, trading days and, for a challenge, its stage and days left. Every figure comes from the account's own `/overview`; a figure the record does not have yet shows a dash. The account glyphs animate (stopped under reduced motion), and account names show in the reader's language.
  - Openfund account panel: rebuilt with a clear head (an avatar drawn from the wallet address when there is no picture, the name or a prompt to add one, a copyable short address, status and member-since badges), a row of figures (challenges, in progress, passed, last login), copyable wallet and user id rows, the challenge list as linked rows with status pills, an empty state with a link to the challenges, and a sticky footer with the Prop dashboard and sign-out. Dark and light themes and narrow screens are covered.
  - Portfolio: the date, symbol, direction, status and sort filters share one row; the status options read "Open / Closed / Liquidated positions" in every locale instead of raw values.
  - Status page: on phones the Open Oracle tables pushed the whole page wider than the screen (525 px at 390 px). Grid children may now shrink and the tables scroll inside their card; the summary figures sit two per row.
  - Learning Center: a new hero ("Understand the market, then trade it") with a plainer intro, and a small animated mark on every path card (a price wave, a lever, rising bars with a flag, a focus ring, a chain of blocks).
  - Challenges hero: a calm view of the home solar system behind the hero copy. It is the home page's scene, dimmed and masked so the headline and actions stay on a quiet middle while the planets show around the edges; the black hole sits low behind the hero card. It runs in the dark theme only (the light theme keeps its exact white page canvas), draws one still frame under reduced motion and pauses when the hero is off screen.
  - New copy is registered in fa and en, with dictionary translations in ar, ru, zh-CN, es, fr and de for the owner's translator to review.
- Open Oracle forex and metals (owner request 2026-12-11, ADR 0087; source only): gold, silver and every forex market were priced from Gains alone, because only crypto tickers were joined across venues. A reviewed alias table now joins each Gains forex or metal market to the venue market that tracks the same spot price under another symbol, for example `XAU/USD` with Lighter `XAU` and Hyperliquid `xyz:GOLD`. Each member still needs a unique listing and a price within 3 % of Gains. Gold, silver, platinum, palladium, copper, EUR/USD, GBP/USD and USD/JPY reach three sources; USD/CHF, USD/CAD, AUD/USD, NZD/USD and USD/KRW reach two (live check 2026-12-11). Tokenized gold (PAXG) and energy futures are not aliased. The service now also polls Hyperliquid's `xyz` builder dex (one more request per 3 s poll).
- Home gateway, product copy and real orbits (owner requests 2026-12-11).
  - The product tiles under the scene no longer open a page. Hovering, focusing or tapping a tile only turns the camera to that product's view and shows its copy: the product name, a headline, one line on what it does, and a button that opens its landing page. On wide screens the copy sits on the reading side (right in fa/ar, left otherwise) and the camera keeps the product's subject on the other side; on tall screens the copy is at the top. The view returns home 1.8 s after the pointer leaves the tiles and the copy, or on Escape. The copy is registered in fa and en (`productPitch` in `navigation/products.ts`), with dictionary translations in ar, ru, zh-CN, es, fr and de for the owner's translator to review. The CTA arrow is the shared direction-aware `DirArrow`.
  - The planets are placed where they are on the day of the visit: Kepler's equation on the J2000 orbital elements of the eight planets (`home/orbits.ts`), with compressed display distances, square-root sizes, a year of 40 s and each planet's height above the ecliptic. The camera turns once per visit to the angle that shows the most planets without overlaps or a planet behind the black hole. Planets, the sun and the black hole are drawn in true depth order, and planet shadows follow the distance from the sun.
  - The dust disc and the rocks rotate at the Kepler rate of their radius instead of one shared speed; the rocks fixed to the screen are removed.
  - Black hole captures: objects spiral in at the Paczyński–Wiita orbital speed, drift inward to the innermost stable orbit and then plunge, slow down and redden with gravitational time dilation, and stretch along the radial direction by the tidal factor 1 + 40/r³ (capped) as they approach.
- Error pages (owner request 2026-12-11): the 404 page and the other server-written error pages showed a still frame of the home gateway's solar system with a slow CSS drift. They now run the same live scene as the home page (`solarScene.ts`): orbiting planets, rocks and spacecraft falling into the black hole, which sits between the message and the suggested routes, with the home page's tilt-shift bands. The corner shows the site logo (the Openfund mark and the OpenFi wordmark, as in the header) instead of the plain word "Openfund", and the routes are the home page's product dock (Openfund Prop, Open Chart, Open Trade, Open Bot) and Contact us instead of Home, Challenges, FAQ and Contact; the logo links home. The "404" figure is solid text; its gradient clipped to the glyphs rendered hollow over the scene. The scene is a separate 28 KB build entry (`/assets/error-scene.js`, no React or app bundle). The page is still complete without it: until the script runs, or when it cannot load, the still frame shows as before. The error pages' Content-Security-Policy now allows same-origin script files only (`script-src 'self'`; still no inline script, no network access). Under reduced motion the scene draws one still frame. The contact link is a round glass button with a mail icon beside the product dock.

## v0.15.1 — 2026-12-11

- **Release summary.** A fix release on 0.15.0: the status page detail drawer title now uses the page face (Dastkhat in fa/ar), and a failed payment watcher scan logs its whole cause (error name, HTTP status, RPC code, provider message) with every URL cut to its origin. Tag `v0.15.1` at 610e5a2, published and deployed 2026-12-11 (release run https://github.com/algomanlife/openfund/actions/runs/48735099702).
- Payment watcher logs (owner request 2026-12-11): a failed scan logged only the first line of the error, cut at 40 characters ("chain 10: JSON is not a valid request ob"), so the cause of the long-running RPC outage could not be read from the logs. Each failure now also writes one `payment_watcher_scan_failed` line with the chain and the whole cause: error name, HTTP status, RPC code and the provider's message. Every URL in it is cut to its origin, so an RPC API key in the path or query is never logged or stored in `payment_monitor_cursors.last_error`.
- Status page: the detail drawer title (a service name) used the Latin-only Ubuntu logotype face of the shared offcanvas brand slot, so Persian and Arabic names fell back to a system font. It now takes the page face (Dastkhat in fa/ar) with normal tracking; the route audit checks the title face against the drawer face in en and fa.

## v0.15.0 — 2026-12-11

- **Release summary.** The status release on 0.14.0: the public service status page `/:locale/status` with per-minute checks, uptime per range, incidents and a detail drawer (ADR 0085); the outside check from Ohio, `openfund-status-probe` (ADR 0086); the terminal header account switch; the soft-launch record (ADR 0084); Open Oracle GAACP-v3 (ADR 0083); and the release-gate fix that keeps the terminal tabs and "More" in the row when signed in at 1440 px. Tag `v0.15.0` at 463c71d, published and deployed 2026-12-11 (release run https://github.com/algomanlife/openfund/actions/runs/48710323982).
- Terminal header: signed in at 1440 px, the account box and the release label (`v0.15.0 candidate`) pushed the tabs and "More" into the menu, so the release gate failed on main three times in a row (`test-terminal-layout.cjs`, authenticated run). The release label now shows only above 1600 px, where the whole row fits; below that the tabs and "More" stay in the row. `test-release.cjs` checks the label at 1920 px and that it gives way at 1440 px.
- Outside status check from a second region (owner request 2026-12-10, ADR 0086): a new dependency-free Render web service, `openfund-status-probe` (`apps/status-probe/`, Ohio, Starter), requests the public website's `/health` once a minute and keeps 24 hours in memory. The backend imports it from `GET /probes` with a generated token (`STATUS_PROBE_HOST`, `STATUS_PROBE_TOKEN` through `fromService`), so an outage of the Frankfurt region is measured. The status page shows it as "Public access from the US". The probe is shared with Backstage in `packages/status-probe/`; the Blueprint validator fails if the probe is moved into the API's region. Not deployed.
- Service status page, fuller view (owner request 2026-12-10, ADR 0085): a summary of uptime, operational services, open incidents and the last check; a filter row (24 hours, 7, 30 or 90 days; service group; search; only problems; auto-refresh; refresh now; the JSON answer); cards with response time and a one-hour response-time line; a details panel per service (last 60 minutes, average, 95th percentile, fastest and slowest response, uptime by period, the service's incidents, a shareable `#service-<id>` link); an Open Oracle panel from the public `/api/oracle/status` and `/api/oracle/prices` (markets, sources, price quality per market, key markets). `GET /api/status` adds `hours` (24 hourly counts) and `recent` (last 60 minutes). Only measured data is shown; nothing is simulated.
- Service status page (owner request 2026-12-10, ADR 0085): `/:locale/status` shows the live state of every product, the website, the API, the database, the CMS, Backstage, the outside view of the website and every data service, with uptime for 24 hours, 7, 30 and 90 days, 90 daily bars and the incidents of the last 30 days. The backend checks each component once a minute and stores the result (`service_status_samples`, 48 hours; daily counts, 400 days; incidents); products take the worst state of the components they depend on. Backstage checks the website from outside and the backend imports those results, so an outage of the backend is still recorded. A minute without data is shown in grey and never counted as uptime; coverage is published beside each uptime figure. `GET /api/status` carries states, latencies, bounded reason codes and times only. New variables: `STATUS_BACKSTAGE_ORIGIN` (Blueprint: `https://backstage.openfi.cloud`) and `STATUS_MONITOR`. Linked from the Resources menu and the footer, with copy in all eight locales.
- Soft launch (owner decision 2026-12-10, ADR 0084, record only): Openfund is in a soft launch to find bugs. The commercial launch follows only after the website, products and visual issues are fully fixed and one full test passes. Sales stay open and nothing on the site changes.
- CI (test only): the Open Trade banner browser test failed at random (seen on #412, "Backend part (pages-2)"). After the macOS badge click on `/apps`, the Resources menu can close a moment later. The test read `aria-expanded="true"` just before the menu closed, skipped opening it, and then timed out waiting for the hidden Linux badge. The same-page badge loop now waits until the toggle state and the panel's computed visibility have both stayed the same for 400 ms, then opens the menu if the badge is not visible. Assertions are unchanged; the menu itself is unchanged.
- Open Chart: the timeframe menu (standalone `/openchart` and the terminal's Open Chart tab) stayed on screen after it closed — Vela marks a closed menu `[hidden]`/`data-state="closed"`, but the shared `display:grid` rule for the timeframe grid kept showing it. Closed menus are now hidden, the dismissal reads the menu's state instead of its computed display, and the terminal layout test checks that the menu is actually gone from the screen, not only marked closed.
- Terminal header: the active-account select (112 px, the stored bilingual name `fa — en` cut off with a bare id) is replaced by an account switch: the trigger shows the account's glyph, its name in the reader's language and its balance (or status before it starts); the list shows every Prop account with name, short id, balance and status badge, the active one checked, and a link to manage all accounts. It shares placement and outside-click / Escape dismissal with "More", keeps the header row width (168 px; content width when signed out), and choosing an account still changes only `?account=`. New strings are registered in all locales; the terminal completion suite now chooses accounts through the switch and checks it.
- CI: some GitHub-hosted `ubuntu-26.04` runners (image 20261207) start without the Ubuntu archive as an apt source, so `playwright install --with-deps` could not find its font packages and browser jobs failed at random on `main` (Backend part api, pages-2, Campaigns). `scripts/ci/ubuntu-apt-sources.sh` adds the archive and security sources for the runner's own codename only when none is configured, before every browser install in CI, the release and the calendar job; a configured runner is left unchanged. Covered by `scripts/ci/ubuntu-apt-sources.test.mjs`.
- Third-party notices (docs only): the Directus row named the BSL 1.1 licence of the retired 11.17.4 image. It now names the pinned 12.7.0 image under MSCL-1.0-GPL with the Open Innovation Grant licence key. The CMS row in `docs/status/status.json` also still gave the 11.17.4 image while its own note said 12.7.0; it now says 12.7.0.
- Open Oracle review and load test (ADR 0083, owner request 2026-12-10; source only, needs owner review before merge).
  - Pricing, GAACP-v3: with three or more sources, one or two sources more than 5 % from the median are excluded as `quorum_outlier` when at least three others, a strict majority, agree within 2 %. Before, one wrong source halted each of its markets as `DIVERGENT`. Sources that split by more than 5 % are now `DIVERGENT` instead of priced at a midpoint no source quotes. One outlier among three sources still halts the market. Base weights, freshness, the two-source rule and the execution gate are unchanged.
  - Freshness: Hyperliquid, dYdX and Lighter snapshots (no provider event time) are dated when the request was sent, so a slow answer ages instead of looking fresh. Request timeouts follow each source's freshness bound: 5 s, and 8 s for Lighter (was 10 s).
  - Fixed: `/api/oracle/stream` closed every client at its first large update, because a write larger than the socket buffer was treated as a dead client. Browsers reconnected every few seconds and downloaded the full snapshot again. A slow client now skips events and gets one snapshot after it catches up. Events are serialized once for all clients, at most once per second.
  - Latency and load: one evaluation pass takes 16–18 ms instead of 64–82 ms on the test machine, with byte-identical GAACP-v2 results (golden test). A provider snapshot reaches the price in 19–178 ms (median) instead of 0.55–0.77 s. `GET /api/oracle/prices` is serialized once per evaluation (3.6k → 8.8k requests/s in the load test).
  - Venue reads: concurrent identical candle, book and trade reads share one upstream request, and failures are remembered for 2 s. A cold burst of 200 identical requests now makes 1 venue request instead of 50, and a failing venue receives 0.6 requests/s instead of one per visitor request (~8,000/s in the load test).
  - Memory: engine queues keep at most 8 inputs per market and source, without provider payloads (was 256 with payloads); the service heap stays at ~22 MB instead of growing from 29 to 68 MB in the load test.
  - Load test: `apps/backend/scripts/oracle-load/`. `service.mjs` runs in process against fake providers with a known true price; `http.mjs` runs `server.js` on an isolated PostgreSQL test database. Results are in [docs/research/OPEN_ORACLE_LOAD_TEST.md](docs/research/OPEN_ORACLE_LOAD_TEST.md).

## v0.14.0 — 2026-12-10

- **Release summary.** The owner's visual-fixes batch on 0.13.0 (terminal "More" with a signed-in account, Open Chart tabs inside the terminal, the timeframe menu in every chart, the redesigned About and Open Trade pages, tool icons, the language menu font and site-wide UIkit cards), the completed UIkit migration, and the patched `glob`/`minimatch` in the desktop build tools (Dependabot #220, #245, #249). Published as v0.14.0 at `72a3272` (release run 48534019483).
- Terminal header "More" with a signed-in account (owner report on 0.13.0): with a long account name such as "Free Trial · 32679d96" in the header, the More button dropped below the row and under the account box. On the one-row desktop header More now has a fixed 39 px height instead of a stretched `<details>`, the tab row can no longer shrink under its content, the account box keeps a gap, and the header is measured again when the session, the account list or the selected account changes. `e2e/test-terminal-layout.cjs` checks every desktop width from 1150 to 1920 px with a long account name.
- Open Chart inside the terminal: the terminal's element defaults (padding, border and panel background on every button) reached the Open Chart tab buttons, so each close × sat beside its tab and tabs changed size and position. A zero-specificity reset keeps Open Chart controls on their own styles; tab and close-button geometry now matches the standalone `/openchart` page, and the hover preview of another tab shows again. Covered by the terminal layout e2e.
- Timeframe menu (terminal chart, Open Chart in the terminal, the `/openchart` page): pressing another chart control (Indicators, chart style) while the timeframe or style menu was open left the menu over the dialog, and the next press on the timeframe button closed it instead of opening it. A press outside an open chart menu and its button now closes the menu; picking a timeframe, Escape, the button itself and the keyboard keep working. Checked in Chromium and WebKit.
- Security (desktop build tools): Dependabot alerts #220, #245 (`glob` ≤ 14.0.5, ignore bypass when the root path holds braces) and #249 (`minimatch` 11.0.6–11.0.9) are fixed in `apps/open-chart-app` and `apps/open-trade`. `overrides` lift `@electron/asar` to 4.3.4 and `temp`'s `rimraf` to 6.1.4 (both use `glob` 14), and `minimatch` 7–11.0.9 to ^11.0.10. `npm audit` reports 0 vulnerabilities in both apps; both apps were packaged on macOS with the new asar and their tests pass.
- Open Trade page (`/apps`) redesigned as a product page: app icon, tagline, one-click download for the visitor's system with version and size, facts (version, platforms, installers, date), six feature cards with animated icons and the real keyboard shortcuts, three install steps, the web terminal, comparison and FAQ. New copy in every locale.
- About page redesigned: hero with orbit and figures, a sticky contents list, story, problem and answer, mission and vision, technology tiles, rails, the flow diagram, milestones and a closing band, with motion that respects reduced-motion settings. New copy in every locale.
- Tools page: each calculator card has its own animated icon.
- Language menu: the Persian and Arabic names use Dastkhat in every interface language.
- Header: one 16 px gap between the logo and the products button on every page.
- Migration page: the flamingo scene spreads across the hero, the comparison uses the full lane, firm cards and forms line up.
- Contact page: quick-help links are UIkit cards on an even grid; hand-built link cards across the site use UIkit cards and buttons.
- Terminal: market logos stay inline in the positions and orders tables, each on-chain trade links to Arbiscan, the chart tab bar follows right-to-left in Persian and Arabic, and chain records carry labels.
- UIkit migration completed (ADR 0081/0082 follow-up). The controls that still kept their own look now use the UIkit theme.
  - Tabs and switches: `.of-tabs` gained `-small`, `-segmented`, `-line` (UIkit `uk-tab` look) and `-vertical` (`uk-nav` look) in `openfund.scss`. Trade Radar tabs, application steps, Free Trial plan sizes, the Journal and Analytics date ranges, the Journal side navigation (a row on phones) and, on the challenges page, the market categories, the list/chart and plans/compare switches and the account sizes use them. Their hand-written tab, pill and gradient styles were removed.
  - FAQ, glossary and the phone drawer use UIkit accordion classes; the open item shows a plain −, which the old 45° rotation had turned into a slash. The guide steps are a `uk-dotnav` and its play button a `uk-icon-button`.
  - Header and wallet: the search trigger, language button, drawer theme button, terminal menu trigger, the wallet chips and actions and the wallet picker list are UIkit buttons. The search palette field is `uk-input uk-form-blank`. The Gains portfolio back button, the whitepaper range and the economy screen-reader table are UIkit too.
  - Glossary: the search field and "Read more" links lost their styles when the page was split from the FAQ; they are back, and the narrow-screen A–Z row is shown only on narrow screens.
  - Challenges page (legacy `landing-body.html`, `app.js`, `features.js`): market search `uk-input`, chart symbol `uk-select`, refresh `uk-icon-button`, summary close `uk-close`, the market and comparison tables `uk-table`.
  - Backstage content registry page: links the shared `vendor/uikit.css` and uses `uk-input`, `uk-select`, `uk-button` and `uk-card`.
  - `npm run test:uikit` is strict now: no exemption by ARIA role or wrapper class. A control passes only with a UIkit class, inside an `.of-tabs`/`uk-dotnav` group, or as one of eight reviewed brand controls listed in docs/design/UIKIT.md. The challenges page and its legacy scripts are checked too, and no feature stylesheet may colour `.of-tabs` items. Screens were compared before and after in both themes, English and Persian, desktop and a 390 px phone.

## v0.13.0 — 2026-12-09

- **Release summary.** Every control in the trading workspace frame on UIkit, README graphics generated from data, the README and feature register brought up to date with v0.12.0, and Search Console recorded as verified by DNS (the retired Iran hosts removed from Cloudflare). Deployed on GLOBAL at `8218821` (release run 48368210957).
- README graphics are all generated now (docs only). The title banner, the product ecosystem and the technology layers were hand-drawn on 2026-11-02 and had gone stale: they still named Perpetual Trading as a product, Node.js 22, PostgreSQL 17 and Directus 11.9.1, and only three price sources. `npm run docs:write` now builds them from `docs/readme/products.json`, `stack.json`, `status.json`, the manifests and `render.yaml`; the approved emblem geometry is unchanged. The stack lists dYdX and Lighter and reads the PostgreSQL and Directus versions from the Blueprint. `check-readme` fails on any README image that is not generated, and ROADMAP.md uses the generated roadmap graphic instead of the stale hand-drawn copy.
- Search Console status corrected (docs only). `openfi.cloud` is verified in Google Search Console by its DNS TXT record, so the HTML-tag token `GOOGLE_SITE_VERIFICATION` is not needed. FEATURE_STATUS, the owner actions list and ENVIRONMENT.md had said verification was missing. The Search Console robots.txt "critical error" came from the retired `iran.openfi.cloud`, which still pointed to Liara and answered HTTP 502. That record and `iran.openfund.cloud`, their Liara certificate records, and the disabled IR → `openfi.live` redirect rule were removed from Cloudflare (owner request 2026-12-09).
- Trading frame fully on UIkit (ADR 0082): every control in the trading workspace frame now carries a UIkit class. The chart, order book and account tab strips are `uk-button-text`; Long/Short and the quick-trade Buy/Sell are `uk-button-default`; order type, leverage presets, size mode, percentage chips, market categories, funding ranges and the phone view switcher are `uk-button-small`; the leverage sliders are `uk-range`; the market search, SL/TP dialog fields and book selects are `uk-input`/`uk-select`. The frame keeps its compact 24-34 px metrics through a zero-specificity rule in `workspace.css`; box sizes and positions were compared before and after in English dark, Persian light and a 390 px phone, and are unchanged. The SL/TP dialog fields previously had no styling and now look like the other order fields. Three legacy `className` resets (order submit, review confirm, quick-trade submit) dropped `uk-button` after the first side change; they keep it now. A new `test:uikit` case fails on any frame control without a UIkit class (the hidden legacy top bar and the Vela position overlay handles stay outside).
- README and feature register brought up to date with v0.12.0 (docs only). The README now says Open Chart is live (since v0.10.0), the terminal is on UIkit, Open Oracle also reads dYdX and Lighter, CodeQL scans the code, and which security checks `main` requires. In `docs/product/FEATURE_STATUS.md`, 17 rows still said "on a branch, not released" for work merged and released between v0.6.5 and v0.10.0. They now name the PR and release, plus a live route check where one exists. Still open: the Open Chart desktop build (not published), the Search Console token (not set), and production activation of the terminal guide seed (not verified).

## v0.12.0 — 2026-12-09

- **Release summary.** The website, Backstage and the terminal on UIkit (ADR 0081/0082; the Vela chart and Open Chart stay outside), the terminal "More" menu fixed under its button, Journal errors in plain words, PostgreSQL 18, fresh legacy terminal files after every release, and CodeQL, Semgrep, Trivy and Dependency review as required checks on `main`. Deployed on GLOBAL at `0bbfe4b` (release run 48294868339).
- Every website page on UIkit (ADR 0081/0082 follow-up): the last pages outside UIkit now use it too. Radar, heatmap, FAQ, markets, search, guide, campaign, contact, apps, referral, whitepaper, developers, glossary, bug bounty, tools, governance, economy, transparency, migration, coach, ambassador, tournament, inbox, checkout and the loading/error frame use `uk-button`, `uk-close`, `uk-icon-button`, `uk-input`, `uk-select` and `uk-table`. The radar metric tiles and campaign cards are `uk-card`. The news, guide, radar, portfolio, purchase, campaign and ticker styles are no longer exempt from the UIkit test, and `npm run test:uikit` now checks every control on the site, with the brand controls named in docs/design/UIKIT.md.
- Journal errors in plain words: the Journal no longer shows raw API codes such as `account_not_found`. Known codes (missing or disabled account, missing trade or entry, an entry changed elsewhere, invalid input) read as a Persian or English sentence; unknown codes show a generic line with the code for support.
- Terminal on UIkit, phase 2 (ADR 0082): the trading workspace frame now loads the website's UIkit stylesheet. Order fields, account tables, the order review, close, SL/TP, settings, share and notification dialogs, the quick-trade panel, the signed-out wallet action and table row actions use UIkit inputs, tables and buttons (bigger dialog and row buttons), in both themes and every locale. The Vela chart is unchanged; the order panel keeps its size so it still fits every tested viewport. `npm run test:uikit` guards the frame.
- Terminal: the header "More" menu now always opens directly under its button. Its position is measured from the viewport, not from the half-rendered list, which had placed it at the far window edge; the open button no longer gets a filled background. An e2e check covers every reopen at 1440–1920px.

- Terminal on UIkit, phase 1 (ADR 0082, owner request 2026-12-09): the terminal follows the website's UIkit standard; only the Vela chart and Open Chart keep their own UI. The dashboard, accounts, journal, analytics, portfolio, Gains portfolio, challenge panel, on-chain records, Free Trial activation and the terminal header controls use `uk-button` (44 px, as on the website), `uk-input`/`uk-select`/`uk-textarea`/`uk-checkbox`/`uk-radio`, `uk-table`, `uk-card` panels, `uk-alert` errors and `uk-label` tags. The terminal's element defaults moved into `@layer base` under UIkit, and its own site button, chip, challenge start button, read-only badge, panel surface and error box styles were removed. `npm run test:uikit` checks every control in the terminal pages. Phase 2 converts the trading workspace around the chart.
- Security (repository): `main` now also requires `CodeQL`, `Semgrep (first-party source)` and `Trivy (shipping dependencies and infrastructure configuration)` (owner request 2026-12-09). The Dependency review workflow runs on every pull request instead of only on manifest changes, and `Dependency review` became a required check on 2026-12-09 after this change reached `main`.
- Open Chart desktop build tooling: `tar` 8.0.2 and `minimatch` 11.0.8 through `overrides` in `apps/open-chart-app/package.json`, which clears 19 `tar` and 2 `minimatch` Dependabot alerts from `electron-builder`'s dependencies. `minimatch` 3 and 5, used by other build tools with a different API, are unchanged. The `glob` 7 alerts (GHSA-c6wh-w8c3-cv3g, an `ignore` bypass when the root path holds braces) stay open in `apps/open-chart-app` and `apps/open-trade`: `@electron/asar` calls the glob 7 API, no fixed 7.x exists, and the build never globs a path with braces.
- Forex Factory calendar job: GitHub-hosted runners are refused by Forex Factory (HTTP 403) on the windows that carry actual values, so the scheduled live retrieval failed on every run since 2026-12-05 for a reason outside the code. When the retrieval records that refusal and no actual value comes back, the run now ends with a warning and skips the browser steps; a run with no refusal and no actual value still fails. Pull requests run only the offline scraper regressions. Production refreshes the calendar itself (`/ready` → `informationalCalendar`).
- Website and Backstage on UIkit (ADR 0081, owner request 2026-12-08). UIkit 3.25.32 (MIT, pinned) is the component framework for the website and Backstage. It is themed with the existing `--ds-*` tokens, so colours, fonts and layout stay the same in both themes and in right-to-left Persian.
  - Theme and build: `src/styles/uikit/openfund.scss` and `scripts/build-uikit.mjs` (`npm run build:uikit`). UIkit's Sass colour functions become `color-mix()`/`oklch()` on the tokens. The output lives in `@layer uikit`, has no bare-element reset and carries RTL pairs. The generated CSS is committed and checked by `npm run generate -- --check`.
  - Website: cards, badges, notices, notes, tables, form controls, buttons and tabs across the feature pages now use `uk-card`, `uk-label`, `uk-alert`, `uk-text-meta`, `uk-table`, `uk-input`/`uk-select`/`uk-textarea`/`uk-checkbox`/`uk-radio`, `uk-button` and `.of-tabs`. Their duplicate visual CSS was removed. Button roles: primary for the page action, secondary (mint) for brand actions, default for outline, danger for removal; every button is at least 44 px tall. The UIkit JavaScript core loads after the page is idle. `.ds-card` and `.ds-chip` are retired.
  - Backstage: links the UIkit CSS (no UIkit JavaScript). `kit()` in `app.js` adds the classes to every button, input, select, textarea, table, panel and badge, and Backstage now uses the site palette tokens.
  - Out of scope: the terminal and Open Chart, plus the news calendar and guide window that the terminal frame shares, guarded by a test. Portfolio, purchase history, withdrawals, inbox and profile are converted too; the campaign page only takes the UIkit buttons.
  - Header: the website header is a UIkit navbar (`uk-navbar`, `uk-navbar-nav`, `uk-navbar-item`). Search and the product launcher are UIkit icon buttons. Every nav link, dropdown trigger and control shares one height (36 px, 40 px on phones), so text, chevrons and icons sit on one line. On the gateway (`/:locale/home`) the menu is the four products: Openfund Prop, Open Chart, Open Trade and Open Bot (desktop and the phone drawer). The product tiles at the bottom of the gateway stay.
  - Backstage element defaults sit in `@layer base` under UIkit, as on the website.
  - Standard: docs/design/UIKIT.md (page standard, component roles, brand-component allowlist). `npm run test:uikit` runs in CI, and Backstage has its own UIkit test. Notices: THIRD_PARTY_NOTICES.md and `public/assets/notices/UIkit-MIT.txt`. Upstream registry entry `uikit`.
- Database: PostgreSQL 18. CI, the release workflow, the scheduled jobs and the local compose files run `postgres:18-alpine`, and the backup-restore job uses 18 client tools. The PostgreSQL 18 image keeps data under `/var/lib/postgresql`, so local compose mounts `database-18`. `render.yaml` declares `postgresMajorVersion: "18"`. Production moves with Render's in-place upgrade (owner action with downtime). docs/operations/POSTGRES_18_UPGRADE.md has the rehearsal on a clone, the backup, the upgrade, the verification and the rollback. The owner upgraded production `openfund-db` in place to PostgreSQL 18 on 2026-12-08 from the Render dashboard; after the upgrade `/ready` reported the database ok.
- Fresh terminal and chart files after every release. Cloudflare's 4-hour Browser Cache TTL rewrote the origin's `no-cache` on unhashed files (`legacy/*.js`, `legacy/*.css`, the Vela bundle) to `max-age=14400`, so after v0.11.0 browsers kept the previous timeframe menu and terminal header for up to four hours (owner report 2026-12-09). Unhashed files now go out as `no-cache, must-revalidate`, which the edge keeps, and the terminal, the trading frame, Open Chart, the portfolio and the landing load them with the build version in the URL (`?v=<commit>`). A test guards both.

- Repository refresh for v0.11.0 (docs only): status, CHANGELOG, README release paragraph, Directus 12.7.0 in the stack and the gallery re-captured from production at `bb25f91`.

## v0.11.0 — 2026-12-08

- **Release summary.** Directus 12.7 with the Open Innovation Grant licence, the owner UI batch (terminal market tabs and timeframe menu, the four-product home, the Labs launch page, the migration request panel), Vela 0.11.2 and the news-calendar locale fix. Deployed on GLOBAL: `/version` reports 0.11.0 at `bb25f91`, official, matched. The owner asked for 0.10.3; the release allocated 0.11.0 because the dispatch did not keep the 0.10 line.

- Repository hygiene: two `node_modules` symlinks from a local worktree (the repository root and `apps/web-react`) were committed with #393. They are untracked again, `.gitignore` now ignores `node_modules` whether it is a folder or a link, and `scripts/release/test/untracked-build.test.mjs` fails if any `node_modules` path is ever tracked.
- News calendar: the speaker role "Treasury Sec" (for example "Treasury Sec Bessent Speaks") translates into every added locale. The calendar job's all-locale title gate had stopped the scheduled refresh on main since 2026-12-08 00:03 UTC. The load and drain fixtures (`scripts/ops/engine-load.mjs`, `scripts/ops/chain-drain.mjs`, `scripts/capacity/harness/auth-purchase.sh`) now write their synthetic coverage under the rule source `Forex Factory (automatic)`, which is the only source the news rule reads since ADR 0079. Before this, challenge orders in those runs were refused with `news_calendar_unavailable`.
- CMS: Directus 12.7.0 (from 11.17.4) with the Open Innovation Grant licence the owner obtained on 2026-12-08 (OF-2026-11-11). `render.yaml`, the local compose file, CI and the release workflow use 12.7.0. CI and the release boot it with the `DIRECTUS_LICENSE_KEY` repository secret, and every Directus job stops with a clear error without it. The Blueprint validator requires the `LICENSE_KEY` secret slot on 12.x and keeps the 11.x compensating controls (cache off, import deny list, upload allow list, WebSockets off) as defence in depth. Merging deploys the CMS through the Blueprint sync: follow docs/backstage/DIRECTUS_12_UPGRADE.md (backup, inventory, Render `LICENSE_KEY`, then merge and verify). The release scripts and the Cloudflare public check probe the CMS on `/server/ping`, since `/server/health` needs a token on 12. The Backstage editor policy also reads `directus_folders.type`, which Directus 12 filters folder reads on; without it Backstage image uploads were refused (rerun `register_backstage_editor.py` after the upgrade).
- Website and terminal (owner UI batch, 2026-12-08):
  - Terminal chart: market tabs in the free part of the chart bar. Each tab holds a market and its timeframe, can be added and closed, and is kept per wallet workspace (`doc:market-tabs`). Symbol logos show in the chart legend and the tabs. The timeframe menu matches Open Chart: more presets, typed custom values (for example `3h`, `22m`, `2D`) and pinned timeframes. Both charts use the shared `legacy/timeframe-menu.js` and `legacy/chart-shared.css`.
  - Open Chart timeframe menu: picking a preset or typing a value closes the menu and then applies the value. Before, the menu stayed open and dropped the typed value.
  - Terminal header: the nav never wraps. "More" collapses whenever a nav item leaves the header row. The new e2e sweep covers widths 1104–1920 px.
  - Home: the three gateway buttons give way to the four Openfund products as app tiles (Openfund Prop, Open Chart, Open Trade, Open Bot). The black hole sound toggle stays. The header product switcher lists the same four products. The new Openfund Prop mark (`public/assets/products/openfund-prop.svg`) joins the product family.
  - Labs: a launch page with a dark stage, the drop number, a seconds countdown, a larger stock bar, a separate buy panel, strictness cards and numbered how-it-works steps. Data and checkout are unchanged.
  - Migration: the request panel has a path illustration, a firm picker as cards (the firm logo uploaded in Backstage, otherwise an original monogram), a checklist with a progress bar, and a drag-and-drop evidence zone in place of the bare file input. Remove and withdraw are now proper buttons.
- Open Chart: Vela 0.11.2 (from 0.10.19) and `@luxalgo/vela-pinets` 0.3.6. Openfund's two chart patches re-apply cleanly, and no Openfund code needed changes for the upstream drawing-type notes. New upstream behaviour visible to traders: Long/Short Position boxes show trade progress (open, target hit, stopped), horizontal line and ray labels can be placed left, middle or right and above or below, and touch keeps working on Android in-app browsers after a lost finger. The built-in Support, Resistance, Projection, Demand and Supply styles leave the styles menu; existing drawings keep their look. Details: docs/integrations/VELA_UPGRADE.md.
- Repository refresh for v0.10.2 (docs only): status, CHANGELOG, README release paragraph and the gallery re-captured from production at `9c0d029`.

## v0.10.2 — 2026-12-08

- **Release summary.** Backstage plan Publish fix, migration evidence storage on Backblaze B2 and Cloudflare R2, the production CMS schema apply (#347) with the seed re-login, declared Render plans, CMS video uploads, the CodeQL triage, the zod override, the backup-drill gate for the database roles switch and the CMS public read check. Deployed on GLOBAL: `/version` reports 0.10.2 at `9c0d029`, official, matched.

- Backstage plans: **Publish plan** did nothing after the preview. Any typing in the form, including the decision note and the password, disabled the button without a message, and a missing decision note showed "Enter your password to save". Now only a change to the slug, names or configuration needs a new preview. A missing note has its own message ("Write a decision note to save"). Found while publishing Labs drop 1 on production (2026-12-08).
- Owner gates recorded (2026-12-08). docs/operations/PENDING_OWNER_ACTIONS.md marks done, with evidence:
  - Migration evidence storage: private Backblaze B2 bucket, prefix-limited key, `/migration/config` open, owner test upload seen in the bucket.
  - The production CMS schema apply (#347 closed, 29/29 public reads).
  - The image and account contracts on Arbitrum Sepolia (`/chain/status`: all four contracts, queue 121 confirmed, 0 pending).
  - Database role separation is in place (`db-roles.mjs verify` at 2026-12-08T10:25:12Z: ok, no problems, 150 backend tables). The treasury address is configured on Arbitrum One with Chainlink-priced ETH, USDC and DAI; reserves are still to set.
  - docs/operations/CMS_SCHEMA_APPLY.md has the production run's problems and fixes. ENVIRONMENT.md has the B2 values.
- `seed_interface_content.py` signs in again when its Directus access token expires (one fresh login and one retry on HTTP 401). A full seed of 5299 strings outlives the ~15-minute token, and production needed a retry loop.

- Migration evidence storage works with Cloudflare R2. R2 rejects the `x-amz-server-side-encryption` header and encrypts every object at rest itself, so `migration-storage.js` leaves the header out for `*.r2.cloudflarestorage.com` endpoints. Other providers still get `AES256`. A test covers R2 (region `auto`, path style, no SSE header), AWS (header kept) and a look-alike host. docs/deployment/ENVIRONMENT.md has the R2 values. Storage is not configured in production yet (owner action).

- Developer portal: the `releases` section slug carried a pasted paragraph (since 2026-12-03), which broke the section anchor and stopped `seed_developer_docs.mjs` on the production CMS (`VALUE_TOO_LONG`, issue #347). The slug is `releases` again and the paragraph (sign-in hardening, OPS C6) is back in the Testing and CI body. A docs gate test now checks every section's slug, commit and date against the `developer_docs` columns.
- Render Blueprint: `openfund-db` is declared as `0.5c-1g` and the `openfund` web service as `pro` (2 CPU, 4 GB), the plans production runs. The stale `0.1c-256mb` value downgraded the production database when merging #382 synced the Blueprint on 2026-12-08 (site and CMS unavailable for about five minutes, then again during the owner's restore of the plan). docs/deployment/RENDER.md records that `render.yaml` must name the plans production actually uses.
- CMS uploads: the Directus upload allow list (`FILES_MIME_TYPE_ALLOW_LIST`) also accepts `video/mp4`, `video/webm` and `text/vtt`, the terminal guide's video and subtitles. `apply_schema.py` stopped on the production CMS with `HTTP 400 File is of invalid content type` while seeding the guide (issue #347). HTML, SVG, XML, scripts and wildcards stay refused, and the Blueprint validator and the hardening test still enforce that; the test now also requires the guide's media types. Production needs the same variable value (owner action, [runbook](docs/operations/CMS_SCHEMA_APPLY.md)).
- Operations: docs/operations/PENDING_OWNER_ACTIONS.md lists every open owner gate. Each has its current state, read-only evidence (2026-12-07), the exact next step and its runbook: payment acceptance, a real coupon, desktop signing and complete checksums, a clean-machine test, WalletConnect mobile pairing, the Directus 12 licence, Premium League email and terms, Migration storage, the first Labs drop, treasury, social URLs, the Search Console token, native translation review and legal review. Nothing is marked done.
- Operations: chain records queue report (docs/operations/CHAIN_QUEUE_2026-12-07.md). Pending 45 / confirmed 72 / failed 0 stayed unchanged while the worker ticked, and no operator transaction was sent since 2026-12-06. The waiting rows are `account` and `certificate_image` records, whose contracts are not deployed (owner action). Drain pace (~2 s a record) and RPC latency (p50 ~220 ms) are normal. The OPS N4 detector already separates `waitingForContract`. No behaviour change.
- Security (#353): CodeQL triage table in docs/security/CODEQL_TRIAGE.md. 10 alerts dismissed one by one with documented reasons (1 false positive in the `/react` redirect, test and tooling code, the unused Gains SDK copy, built-in Vela icons); 3 Vela alerts with self-only input stay open as accepted risk pending an upstream fix. No rule disabled.
- Security (#341): `zod` is overridden to `^4.6.7` only under `@reown/appkit-wallet`, which still pins `zod@3.22.4` in its latest release (2.0.0). `npm audit --omit=dev` in apps/web-react goes from 11 high to 0. Wallet and DePay browser suites pass; a live WalletConnect mobile pairing on the release is not verified yet (owner action). Decision: docs/security/ZOD_WALLET_OVERRIDE.md.
- Database roles switch (OF-2026-11-12): the owner-dispatched *Production database roles* workflow now refuses `apply` without the evidence (SHA-256 and time) of a passing `scripts/ops/backup-drill.mjs` run from the last 24 hours, checked before any credential is read. `docs/security/DATABASE_ROLES.md` has a step-by-step owner runbook (drill, plan, apply with the exact confirmation, probe login, restore on error, drift check, record). Not run in production; the finding stays open.
- CMS public read check (issue #347): `npm run ops:cms-reads` and the read-only *CMS public read check* workflow (daily and on demand) request every Directus collection and field the public pages and site search query through the same-origin `/cms/` proxy, and fail on 403/503 or a snapshot fallback. CI tests seeded drift and source coverage. Production today: 14 of 29 reads live; the schema fix is an owner action ([runbook](docs/operations/CMS_SCHEMA_APPLY.md)).
- Status sync (docs only): read-only probes on 2026-12-07T18:45Z of `/version`, `/ready`, Backstage `/health`, `/chain/status` and the CMS health; Backstage now runs the v0.10.1 commit `55a2aa1` (no skew), the on-chain records queue reads 72 confirmed, 45 pending, 0 failed.
- Economic calendar: curated translations for the new Forex Factory title "Mid-Year Economic and Fiscal Outlook" in all seven translated locales (the locale gate failed on it as untranslated English).
- Open Chart (owner review, 2026-12-07):
  - the chart side stays English and left to right in every language, like the chart itself: the watchlist, economic calendar and Pine Editor panels and their rail; the language changes only the app bar. The rail is always on the right;
  - the side panels can be resized by dragging their left edge (or with the arrow keys on it); each panel's width is remembered;
  - everything under the app bar uses Vela's own colours (chart, toolbars, drawing bar, rail and panels); the app bar keeps the Openfund theme;
  - switching between dark and light now changes the chart at once: the chart document ignored the theme message (inside the chart frame `location.origin` is `"null"`);
  - the chart legend shows the market's logo (coin logos, company marks, and both flags for a currency pair);
  - the timeframe menu is a grid as in the owner's reference: a typed entry ("22m, 3h, 2D"), Minutes 1m 5m 15m 30m, Hours 1h 2h 4h, Days and up 1D 1W 1M, and key hints. Enter charts a typed timeframe for the visit; Shift+Enter also pins it to the wallet's menu;
  - dragging a tab moves it with the pointer while the other tabs slide aside;
  - the web version has a back button to the Openfund site, "by Openfund" under the logo in the page language, and a Download app menu (macOS, Windows, Linux, Android; iOS coming soon) that recommends the visitor's system and links only to published Open Chart installers. Inside the Open Chart app, back, Enter Terminal and Download app are not shown.
- Openfund Pay watcher: failed every run in production with "JSON is not a valid request object" (-32600). The chain RPC caps the `eth_getLogs` block range below `PAYMENT_WATCHER_MAX_RANGE`, and the reorg rescan made each window wider. A rejected range is now halved and retried (kept per chain for an hour), the reorg window is rescanned once per run, and the failure log names the chain.
- Polish tail: the wallet-dialog check no longer re-clicks while the dialog is mounting and waits for it to stay open (it failed the release package gates on main).
- Repository refresh for v0.10.1 (docs only): status, CHANGELOG, README release paragraph and the gallery re-captured from production at `55a2aa1`.

## v0.10.1 — 2026-12-07

- **Release summary.** Site look fixes from the owner review (terminal "More", product switcher and marks, aligned mega menus, the news page height, contact lookup and map buttons, heatmap scale and colours, transparency redesign), plus the v0.10.0 repository refresh. Deployed on GLOBAL: `/version` reports 0.10.1 at `55a2aa1`, official, matched.

- Site look fixes (owner review, 2026-12-07):
  - the terminal header also folds into "More" when the menu or header overflows its box, so "More" no longer breaks onto two lines after a refresh;
  - the product switcher button is a round launcher icon (narrow enough that the English menu still fits at 1440 px); the Open Chart mark is redrawn (a price line rising out of the "O"), and the Open Bot mark is a circuit so it no longer looks like Open Trade;
  - mega menu and drawer items line up on one grid (icon, title, description), with equal heights; every large card has the same rounded corners (an old dropdown link rule gave some cards 5px corners); the "New" badge has a glow like "Hot";
  - the news page no longer scrolls on into a black area: the calendar's screen-reader labels were positioned against the page instead of the calendar;
  - contact: the support request lookup is redesigned, and the two map buttons are the same size (a map rule also shrank their icons);
  - heatmap: tile sizes use a square-root scale by default (a linear scale is still offered), and each group gets a minimum share, so small groups show their tiles; new colours that keep tile text readable (4.5:1) in both themes, and tile names that match what is shown;
  - transparency page redesign: a money flow diagram, live summary, section navigation, numbers that count up, a payout pipeline and the position equation, with entrance motion (off when the visitor prefers reduced motion).

- Repository refresh for v0.10.0 (docs only): `docs/status/status.json` records v0.10.0 (`e091098`) as the latest official release (its deployment is not yet verified: production served `e091098` with the pre-tag label 0.9.4), the CHANGELOG gets its v0.10.0 heading, and the README gallery is re-captured from the production deployment at `e091098` (the plan-card images need a signed-in test wallet and stay historical).

## v0.10.0 — 2026-12-07

- Open Chart volume, tab reordering, watchlist, economic calendar and Pine Editor (owner request, 2026-12-07):
  - the Volume indicator now draws real bars: Open Oracle candles carry the USD volume traded on the joined venues that publish trade candles (Hyperliquid, dYdX). Markets no joined venue trades (for example forex) show no volume; nothing is derived from prices;
  - symbol tabs can be dragged to a new place in the bar (or moved with Alt + arrow keys); the order is saved with the tabs;
  - a rail on the chart's side opens three panels. Watchlist: lists with last price and 24h change, All / Gainers / Losers, and the active symbol's 24h range, open, high, low, volume and upcoming calendar events. Economic calendar: the Openfund news calendar (Forex Factory) in the page language, with a day strip, impact and Actual / Forecast / Prior. Pine Editor: write a Pine Script indicator, add it to the chart and read the compile and run logs;
  - a connected wallet saves its watchlists and Pine scripts; a guest's lists and draft last for the visit.

- Open Chart desktop-ready bar, timeframes, layouts and tab previews (owner request, 2026-12-07; the page is kept self-contained so a desktop (Electron) build can wrap it later):
  - the Open Chart bar shows only the Open Chart logo on its leading side, and the same day/night switch as the terminal;
  - the chart carries the terminal's Openfund mark ("O", hover reveals "Openfund · Chart by Openfund Data") in the plot's corner;
  - hovering another tab shows a preview card: a picture of that tab's chart from when it was last open (or a line of its last 48 hours), when it was last seen, the market, timeframe, price and 24h change;
  - more timeframes (1m, 3m, 5m, 15m, 30m, 45m, 1h, 2h, 3h, 4h, 1D, 2D, 3D, 1W, 1M) in sections, plus a "Type any timeframe" field (for example 22m, 3h, 2D, up to 30 days). A typed timeframe joins the menu and is saved to a signed-in wallet (`doc:timeframes`);
  - Vela's multi-chart layouts (up to 4 × 4, starting on one chart) with symbol, interval, crosshair and style sync, saved with each tab.

- Open Chart desktop app (owner request, 2026-12-07): `apps/open-chart-app/`, an Electron app with one window that shows the site's Open Chart page, so everything on the web version is in the app. No sign-up; connecting a wallet (WalletConnect) saves the user's charts as on the web. The window is sandboxed with no Node access; only Open Chart pages stay in it, other links open in the browser. Internal unsigned installers for macOS (DMG arm64 and x64), Windows (NSIS x64) and Linux (AppImage, deb) are built by the new `Open Chart app` workflow; signing needs owner credentials. Mobile apps follow separately.

- Open Chart replaces the terminal Chart tab, and terminal header fix (owner review, 2026-12-07):
  - the terminal's Chart tab is removed: Open Chart, with symbol tabs and the symbol search, is the terminal's chart in both products. Old `/:locale/{prop,perpetual}/chart` links open Open Chart, and Radar and Heatmap open their symbol there as a tab;
  - the Open Chart bar and its symbol search dialog now follow the page direction like the site and terminal headers (right to left in Persian and Arabic; tickers, names and prices stay left to right), shows a symbol search box (also opened with "/"), and its terminal button uses the site's own label, "Enter Terminal";
  - the terminal header re-measures whenever any header item changes width, so "More" no longer drops out of line when the wallet button, account box, a font or a stylesheet loads late.

- Open Chart phase 2 and terminal fixes (owner review, 2026-12-06):
  - Open Chart has no site header now. One 44px bar holds the Openfund mark and OpenFi wordmark with an "Open Chart" badge, the symbol tabs, a "+" button, the save status, theme, language, Trade and the wallet button (32px controls; on phones the wallet is an icon);
  - a new symbol search dialog (search, category tabs, keyboard navigation, price and market details) replaces Vela's symbol search in Open Chart. Every row shows the symbol's logo: coin logos (cryptocurrency-icons, CC0), currency flags (flag-icons, MIT) and company or project marks (Simple Icons, CC0), and further coin logos (@web3icons/core, MIT), copied by `scripts/build-symbol-logos.mjs` into `public/assets/symbols/`. 219 of the 375 coins, all 18 currencies and 31 stocks have a logo; the rest keep a drawn badge;
  - Open Chart is in the terminal of both products at `/:locale/prop/openchart` and `/:locale/perpetual/openchart`, beside Chart (which keeps Quick Trade);
  - the terminal's More menu opens again (a leaked toggle listener closed it at once) and shows a chevron and an active state; the trade ticket fits short and mobile screens, and Lots sits on one row with the size.

- Open Chart, phase 1 (owner request, 2026-12-06): the Openfund chart as its own product at `/:locale/openchart` (every language; `/openchart` opens it in the visitor's language):
  - the same Vela workspace as the terminal chart (Open Oracle prices, Openfund indicators, drawing tools), plus symbol tabs: up to 12 tabs, each with its own market, timeframe, style, indicators and drawings; the symbol picker is shown;
  - no sign-up. A connected and signed-in wallet saves the tab list and every tab to its account through the existing per-wallet chart API (workspace `openchart`); a guest's tabs last for the visit only, and the guest's tabs carry over on first sign-in;
  - the product switcher now opens Open Chart, and the Resources menu's tall Open Trade card is split into two stacked boxes: Open Trade for desktop and Open Chart.

- CI fix (tests only): the commerce suite failed every weekend run since the Instant FundingPips parity terms (3 % reserve and a winning closed trade before a payout). Its weekend fixture still wrote $280 of bare ledger rows with no positions, so the Instant payout answered `409 not_eligible` in the Backend and Release package gates checks. The weekend fixture now records seven closed $80 positions (order, position and ledger rows); weekday runs are unchanged.

- Openfund product family in the header (owner request, 2026-12-06):
  - a switcher beside the logo lists Open Bot, Open Trade and Open Chart, each with its own mark in the Open Trade style (half of the Openfund "O" plus a motif: circuit traces for Open Bot, rising candles for Open Chart);
  - Open Bot opens its new landing page `/:locale/open-bot` (fa and en), whose button leads to [bot.openfi.cloud](https://bot.openfi.cloud); Open Trade opens the downloads page `/:locale/apps`; Open Chart is listed as coming soon and is not built yet;
  - under the logo and slogan a small stamp names the deployed version and commit (for example `v0.9.4 · e6b2ca6`), read from `/version`, because deploys can be manual and later than the latest release. The products menu repeats it with a link to the commit on GitHub.

- Open Bot joins the product ecosystem (owner request, 2026-12-06): a README card for Open Bot, the self-hosted alert router in its own repository ([algomanlife/open-bot](https://github.com/algomanlife/open-bot), GPL-3.0). It routes TradingView and Openfund chart alerts to the operator's own DEX accounts, uses the Openfund Vela chart, indicators and Open Oracle data, and is separate from Prop accounts. It runs at [bot.openfi.cloud](https://bot.openfi.cloud) on Render (Frankfurt) with the same wallet sign-in as openfi.cloud (RainbowKit, SIWE on Arbitrum One), limited to owner wallets. Listed as a candidate: it has no release yet.

- Open Oracle adds dYdX and Lighter as price sources (ADR 0080, owner request 2026-12-04):
  - the dYdX v4 indexer `oraclePrice` and the Lighter `index_price` join active crypto USD perpetuals to Gains markets, with the same 10 % price confirmation;
  - pricing is now GAACP-v2: four or five eligible sources publish `MULTI_SOURCE`, and three sources give the same result as before;
  - every page that lists the price sources now names all five, in every locale, and the retired copy defaults are registered.
- Footer and platform logos (owner request, 2026-12-04):
  - the white boxes behind the footer service logos are removed;
  - brands that publish separate light and dark artwork show the matching file per theme: Vela, Render, Reown, Arbitrum, Hyperliquid and Lighter;
  - Hyperliquid is back in the footer and Lighter is added;
  - the platform section gains animated dYdX and Lighter orbs next to Gains, Hyperliquid and GMX.

- Repository review fixes (issues #339–#353, by Claude): the rate limiter now runs before the auth middleware on 38 routes, so unauthenticated floods get 429 before any session lookup (a test rejects auth-first routes); the product router uses `routeLimit` directly. Public pages are served to clients that accept anything (`*/*`, no `Accept`, `HEAD`), so link previews and the wallet SDK's probe no longer get a JSON 404. The `/cms` proxy allowlists `developer_docs`, so the Developers page can show published docs. The Persian referral title is the full heading instead of stopping on a dangling connective. Tooling: the upstream watcher sends the GitHub token to `api.github.com` only; the PR-description check strips HTML comments until stable; Coinbase CDP SDK 1.64 (zod 4) in the web app and ws 8.23 in the capacity harness. Tests: HTTP and browser suites no longer fall back to port 8080 (the official local app) outside CI; the controlled-checkout test starts from a clean state; the typography check waits for Dastkhat in Backstage.

- Security triage of the open GitHub alerts: authenticated account, portfolio, trading-state, purchase, invoice, withdrawal and reward reads that had no rate limit now allow 240 requests per minute per IP and path; the per-route `limit(n)` is built on express-rate-limit with the same shared counters, so code scanning can see it. The pre-paint script lookup matches `<script>` case-insensitively (no behaviour change). Open Trade's build tools use tar 8.0.2 and ws 8.23 (npm audit: 0 vulnerabilities); packaging verified.

- README gallery re-captured from v0.9.4 (`4c54371`): gateway, challenges (with Arabic), Prop terminal with the leverage ruler, plan cards, Open Oracle heatmap, Trade Radar, RTL news calendar and Smart contracts in en and fa, 1440 and 390 px, dark and light (`docs/assets/screenshots/v0.9.4/`, provenance in the manifest). `check-readme.mjs` now fails when a curated image does not come from the latest official release, unless it is marked historical. Trade Radar: on phones the four tabs sit in two rows instead of a strip whose hidden scrollbar cut the last two off. The Bitpin badge returns as the Persian site ticker, which is still live.

- Repository refresh for v0.9.4 (docs only): `docs/status/status.json` records v0.9.4 `4c54371` deployed on GLOBAL (Web/API and Backstage) with purchases available but not accepted, Openfund Pay and coupons released, and on-chain records on Arbitrum Sepolia (certificate and ledger deployed; image and account contracts prepared, not deployed). The README, ECONOMY.md and the business docs present the trader-performance model (ADR 0069), the Rulebook §16 commission (per lot on forex and metals, none on energies and indices, 0.04% on crypto), reward cycles and the Standard fourth-reward refund, the execution guarantee as released, and the testnet-only chain records. The README drops the retired Bitpin badge, says Open Oracle candles in the Footprint card, and reads stack versions from the lockfiles (pg 8.23.1).

## v0.9.4 — 2026-12-03

- **Release summary.** Single-source news calendar: paid plans sell while the Forex Factory feed is fresh and the operator import is removed (ADR 0079). UI polish batch: order ticket with a graphical leverage ruler, Prop dashboard plan cards with Free Trial and checkout, account and journal cards, anchored menus, RTL news calendar, Market Heatmap on Open Oracle, Perpetual hidden, Reown credit. Operations hardening OPS A–S (sign-in, payments, observability, IDOR/CSRF matrices, append-only financial evidence, eight-locale coverage).

- UI polish batch (owner request, 2026-12-03): the economic calendar reads right to left in Persian and Arabic with aligned columns, impact pills and a site-style refresh button; the terminal More menu and the wallet menu are anchored to their button and kept inside the window; the order ticket has a graphical leverage ruler (ticks up to the Prop cap, glowing value and marker, mouse-wheel steps), new Long/Short buttons and order-type tabs; a Prop trader without an account sees one product card per challenge with its real price per size, the 14-day Free Trial and Buy, with animated activation and checkout boxes, and a trader with a running account lands on it; account cards show a localized status, the balance and coloured PnL; the journal sidebar has icons; Perpetual is hidden from every user-facing surface; the Market Heatmap uses only Open Oracle (`GET /api/oracle/overview`); the footer shows the Forex Factory logo and adds Reown; the Airdrop menu entry has a Hot badge and new copy; the 404 page uses the home hero scene.
- News calendar single source (ADR 0079): the Forex Factory retrieval is the only trading-rule calendar. The operator import (`/admin/calendar`) is removed and old operator rows are inert; the export window proves coverage when the HTML pages are refused; Standard, One-phase and Instant sell while the last automatic retrieval is under 60 minutes old (`NEWS_CALENDAR_MAX_AGE_MINUTES`) instead of needing seven days of proven coverage. Trading rules, windows, prices and plans are unchanged; outside coverage enforcement stays conservative. `ops:news-coverage` reports today's coverage and the retrieval age; `/ready` no longer reports the calendar stale between 15-minute refreshes.
- OPS C6: sign-in hardening tests (`apps/backend/test/siwe-session.test.mjs`, 11 cases) for nonce replay, expiry and address binding, the SIWE time window, URI and Origin checks, session expiry, per-session logout and account isolation, plus the Secure cookie and https-only URI in production mode. No behaviour change.
- OPS A14: load harness for sign-up, sign-in and the purchase path (`scripts/capacity/harness/auth-purchase.sh`). Locally, one backend process served 160 journeys/s (about 1,000 requests/s) with p95 37 ms and no errors, and saturated at about 270/s on its 10-connection PostgreSQL pool, still without errors.
- OPS C1: WalletConnect provider pinned to 2.26.1 (npm override) under the Reown/WalletConnect Community License, accepted by the owner (ADR 0078). Clears the `decode-uri-component` and WalletConnect advisories (`npm audit` 20 → 13 high; zod remains upstream). License texts ship in `assets/notices/`.
- OPS O1: the browser locale and responsive matrices cover Spanish, French and German; the trade pages no longer show the "not yet translated" notice in those languages (already-translated text was being looked up again).
- OPS A6a: the wallet payment warns explicitly when the wallet is on another network and shows the token and the full token and treasury addresses (copyable).
- OPS P1: the website's entry bundle shrinks from 2.64 MB to 1.49 MB (gzip 758 KB to 459 KB): 27 route pages load with their route and the retired-copy table with the first CMS response.
- OPS N5: the backend writes redacted JSON log lines with a request id for server errors and slow requests, reports connection-pool use and a `db_pool_saturated` alert, and `/health` and `/ready` share one bounded database check; `/live` reports process liveness.
- OPS D4: Backstage tests now prove cross-origin and cross-session CSRF refusal, the 8-hour absolute session limit, per-account lockout and its release, and the absence of HTML sinks under a strict CSP; no code change was needed.
- OPS D3: payout, refund, payment-setting and operator-role changes now need a password re-check on the acting operator session within two minutes, enforced by the backend ([ADR 0077](docs/decisions/0077-step-up-for-money-moving-admin-actions.md)); Backstage's existing confirmation provides it.
- OPS B1: a financial test matrix proves eleven cases at the database level — duplicates, invalid transitions, idempotency, inconsistent invoices, missing audit, orphans, concurrency, malformed input, ownership, error recovery and legacy compatibility (including the terms CHECK and the nullable tournament e-mail).
- OPS N2: an outage-to-recovery test proves trading halts and nothing settles on a stale price, and that exits fill at their levels once prices return; the halt rules are documented. No engine change.
- Task OPS owner runbook: exact steps and read-only checks for the thirteen owner launch actions (contracts, Directus rows, tournament terms, database roles, backup drill, payment reconciliation, required checks, CMS origin, treasury, release, kill switch, MetaMask SDK analysis, translation review). Nothing performed.
- OPS A8: Backstage raises in-app alerts for underpaid orders and for a paid order whose challenge was not created within 15 minutes, and names every payment alert instead of showing "Unavailable".
- OPS N4: Backstage and `launch:check` detect a stopped payment watcher, notification relay or calendar refresh and a chain-records queue that does not drain, from what each worker records; in-app alerts only.
- OPS C7: a CSRF, CORS, header and CSP matrix covers every state-changing backend route, look-alike origins, every response kind and Backstage; the current implementation passes it unchanged.
- OPS C8: an IDOR matrix inventories every user endpoint that names an object and tests each with another wallet (43 tests); no ownership defect found, and the security suite's pending-order fixture now really creates a pending order.
- OPS D5: financial evidence is append-only in the database — 19 tables refuse TRUNCATE, `audit_log`, `profit_share_allocations` and `treasury_snapshots` refuse UPDATE and DELETE, and each admin financial audit row records the operator and session its credential proved (additive schema change).
- OPS S1: dormant capabilities say what they are today — the Governance, Ambassador (and Coach), Smart contracts and Premium League pages show a state badge (not active yet, Arbitrum Sepolia, scheduled) in eight locales from one registry, the terminal's Perpetual option says read-only, and the home seed no longer advertises leveraged perpetual trading.
- OPS A5: a checkout resumed after a refresh or a wallet reconnect opens on Pay with Wallet again, so a transaction hash the wallet returned before the page closed is sent to the server. Previously the page fell back to Manual Transfer before the payment settings loaded and the saved hash was never submitted. New browser test `test:browser:payment-resume`.
- OPS H3/H5: regional residue audit — the unused Liara logo and its 11 stale k6 recording entries are removed, the `ip-database` country source is recorded as dormant (no deployment sets it), and current documents that still described an active Liara region are updated or labelled Historical.
- OPS QUEUE-1: the chain-records worker sends up to 50 records per pass with a 1 s pause and polls receipts every 500 ms, from a read-only measurement of the production operator's real Arbitrum Sepolia history (~2 s per record); the drain at that cost rises from 24 to 29 records per minute. `npm run ops:chain-latency` repeats the measurement.
- OPS I1: `npm run ops:identity`, a read-only comparison of the release tag, `main`, the live web/API, Backstage and CMS identities, `render.yaml` and `status.json` that never reports a manifest commit as deployed without runtime evidence and names a stale manifest. First reading: Backstage runs v0.9.3 while the web/API service runs the FIX merge.
- OPS NEW2: Rulebook §16 states the commission from the schedule the engine charges (`packages/openfund-commission`) in all eight locales — per lot for forex and metals, zero for energies and indices, 0.04% for crypto, charged at open and at close, and the percentage for markets without a FundingPips class — instead of the retired percentage tiers a stale CMS row still served. No commission value changes.
- OPS NEW3: remove the public `/:locale/operations/payouts` operator page, which needed the Backstage service token in a browser and broke once per-operator credentials were enabled; Backstage is the only operator console, the payout browser checks drive it, and a guard keeps the website off the admin API.
- OPS O3: keyboard-only browser test for checkout (en/fa), challenges, dashboard and purchases: Tab order reaches every visible control, each stop is named and shows focus, and the header menu and site search return focus on Escape. The search triggers now report `aria-expanded`.
- OPS Q1: the fast web unit tests render the header and footer in all eight locales and fail when a destination matches no route or an `#anchor` has no target, instead of surfacing only in the ~20-minute release package gates.
- OPS C5: the CMS-security job now executes SELECT, INSERT, UPDATE, DELETE and TRUNCATE as the Directus role against every one of the 150 classified backend tables (including `admin_operator_sessions` and `certificate_images`) and reads each over Directus HTTP; the read-only protected tables are frozen to a reviewed list of 10.
- OPS NEW1: render Challenge configurations once, from the published catalog, even when Directus returns a stale or refreshed configurations row; keep a single TOC target and matching section number.

- OPS I3-rem: expose the runtime commit source and explicitly flag a stale release manifest without rewriting its evidence.

- Task FIX: Premium League registration needs only the wallet and the published terms (no e-mail); every new order records the accepted Terms version (`2026-12-02`); the monitoring pass at 2,000 open challenge accounts drops from 3.5 s to 0.18–0.22 s (batched, same outcome, missing index added); certificates go before trade and account records on chain; public copy says rewards are reviewed and paid manually with a 24-hour target; retired IRAN observations move to a historical section; admin requests need a per-operator credential; a read-only news coverage check (`npm run ops:news-coverage`). See [FINAL_FIXES.md](docs/reviews/v0.9.4/FINAL_FIXES.md) and [ADR 0076](docs/decisions/0076-operator-credentials-and-batched-monitoring.md).

- OPS A3: one read-only `npm run launch:check` report for payment configuration, chain/RPC/decimals, schema checks, news coverage, workers and accepted Terms provenance; disabled new DePay payments no longer require DePay keys.
- Extend browser `ws` overrides to patched 7.5.14 and 8.23.1 releases within their existing major versions, fixing the shipping Trivy findings without adding exceptions or lowering severity.

- OPS N1-rem: measure both trial and paid challenge accounts at 50/200/1000/2000 scale with 20 closed-history rows per account and a simultaneous fresh-price stop burst; assert exact stop fills, exactly-once closes, replay stability and ledger/balance reconciliation. No production capacity is inferred.

- Forget position, entry and execution-marker drawing IDs together when restoring or clearing the chart. Reused user drawing IDs stay visible and persist to their wallet workspace instead of being filtered as stale overlays. Add a regression for restore and clear paths.

- Pin viem’s backend WebSocket transport to the existing patched `ws` 8.23.1 range, removing the vulnerable nested 8.21.0 copy and restoring the unchanged production dependency audit gate (GHSA-37g9-w4hg-h9qr).

- Task SP: read a complete support conversation by reference number without a wallet, including anonymous requests and closed threads. The eight-locale Contact page adds read-only lookup; wallet inbox replies stay authenticated. A shared PostgreSQL IP budget, uniform misses and the existing trader projection protect the new read API. No email, schema change or deployment.

- Task CT: public content is final and published. The Rulebook has no draft or planned section; reward cycles and plan leverage (also the landing's former fixed 5×) come from the challenge catalog; Terms and Privacy name all eight locales; the demo-account, monthly-path, commercial-launch and email-reply texts are gone, also from the guide, its subtitles and the server-rendered page text. `final-content.test.mjs` guards this in every locale. No rule, price or percentage changes; the Directus rows that need an Owner-approved refresh are in [CT_DIRECTUS_ROWS.md](docs/reviews/v0.9.4/CT_DIRECTUS_ROWS.md).

- Task NW: every successful Forex Factory refresh feeds the trading-rule calendar with the proven window, so news-dependent plans are available exactly while the calendar covers them; only High impact is restricted and no rule changes ([ADR 0074](docs/decisions/0074-news-rule-calendar.md)).

- Print every certificate, and show every account name, in one language: localized account names in all eight locales on certificates, checkout, withdrawals, profile, dashboard, objectives and Labs, and amounts in the digits of the certificate language.

- Task CH: on-chain recording is always enabled and guarded in CI and the release build; the server renders, stores and records the hash of every certificate image; account balance, used margin and equity are recorded on every balance change; the smart-contracts page shows only the live recording state, and public copy names Arbitrum Sepolia. New contracts are prepared, not deployed ([ADR 0073](docs/decisions/0073-account-state-and-certificate-images.md)).

- Task FP: new paid snapshots adopt model/phase leverage, cumulative Master margin,
  lot caps and commission; Instant reward cushion and largest-trade eligibility;
  permanent trailing lock. Preserve historical snapshots and remove the alternate
  new-sale funded payout override. Every market Open Oracle serves stays tradable: stocks
  and other commodities without a FundingPips class keep the Openfund leverage ceiling
  and percentage commission. The terminal shows the tiered Master margin and effective
  leverage of the entered size instead of one flat ratio. Source only; no deployment.


- Show selected-plan availability from the authoritative public catalog, clear obsolete claims on request failure, preserve conditional checkout review and replace exact stale purchase-open CMS defaults across eight locales. Add an isolated seven-model field comparison without changing commercial offers or account rules.

- Make native desktop chart acceptance reproducible with the existing recorded Gains fixture on a read-only loopback transport; retain explicit external-data mode and all chart/security assertions.

- Replace remaining public news destinations with the internal Forex Factory news page and the shared terminal News tab; remove obsolete news CSP allowances and add actual rendered all-locale browser acceptance.

- **Isolated engine measurement:** a dedicated PostgreSQL 17 CI profile creates only simulated accounts at 50/200/1000/2000 scale, verifies actual position counts and fingerprints of all classified financial tables, and records environment, loop and sequential state-view timings. Empty-database and explicit opt-in guards prevent accidental shared-database use; no production capacity is inferred.

- **Fee refund evidence:** record finalized exact-amount Arbitrum DAI transfers with shared unique transaction claims and atomic audit; reject arbitrary references, premature evidence and cross-obligation reuse. Historical records remain intact.

- **Stabilization candidate, not deployed:** real attributed Forex Factory feed
  retrieval, persistent informational cache and eight-locale terminal; historical
  HTML access and populated Actual remain unverified. Composite notification
  pagination and retained verified-payment evidence have Actions regressions.
- **Recovery and accounting:** consistent-snapshot backup drill in isolated CI,
  informational calendar health, conservative pending-refund/unallocated-value
  liabilities and truthful email acceptance. Full current-head CI is required.
- **Review tooling:** strict TypeScript leaf modules, seven-model primary-source
  rulebook research with unverified prices explicitly null, synthetic Oracle
  measurements, and a documented upstream HTML parser correction. No financial
  activation, release publication or production deployment.

- **Retired runtime removed from application paths.** Backstage no longer
  probes a regional peer or offers infrastructure selectors. CMS fallback,
  terminal guides and league presentation use the global runtime; old
  regional-access announcements no longer appear, including during an outage.
  Historical CMS metadata and financial safeguards are preserved.

- **Single-region routing consolidation (v0.9.4 preparation).** Retired
  website aliases target the canonical Render site, preserving path and
  query. Removed geographic redirect generation and region-choice cookies;
  language defaults remain independent. The desired DNS policy and drift
  tests are updated; infrastructure application and deployment are pending.

- **Desktop charts use the configured Open Oracle backend.** The app-origin public market routes now relay catalog, candle, price and SSE reads without cookies or authorization. This fixes the missing local API route that sent chart history to a CORS-blocked venue fallback. The sandbox and web security stay enabled; redirects, unlisted paths and oversized JSON replies are refused.

- **Public copy matches what is live.** Challenge purchases are open, so the website, FAQ, tools and learning paths no longer say purchases are disabled; they still say funded-account payouts are not enabled yet, and every simulated-account disclosure is unchanged. Directus rows that still hold the old defaults show the new text (retired-copy mappings). Illustrative content is removed: the Challenges page wallet showcase with sample wallets, the "sample dashboard" wording on the Rulebook, and unused sample labels.

- **One global region in the backend (ADR 0071, stage B).** The backend accepts only `OPENFUND_REGION=GLOBAL` and no longer contains the regional synchronization, account handoff, regional operator API, runtime mode switch, IRAN request guard or edge client-IP path; payout transaction claims are local. `/runtime/status` reports GLOBAL with its process roles. The retired tables stay in the schema and are no longer written; the account ownership fence is unchanged. Removed variables: `REGION_SYNC_*`, `EDGE_CLIENT_IP_KEY`.

- **Theme acceptance waits for route paint after reload.** The browser check waits for the exact outer body color instead of assuming React and route styles mount within 750 ms. The exact color assertions and screenshot-pixel checks remain unchanged.

- **Operator challenge decisions can no longer deadlock against the engine.** A pass, fail or void from the admin console locked the challenge row before the account row, the reverse of every engine path, so it could fail with `deadlock detected` while the engine was ticking the same account in another process. It now takes the account lock first. A regression test reproduces the inverted order.

- **Footer banner on wide screens.** On screens wider than 1540 px the footer's alien-trader band stays full width, but the scene keeps its own 21:9 proportions, centred with its sides fading into the band, instead of being cropped and zoomed in to the band's wider shape (for example at 1920 and 2560 px).
- **Catalog decisions reach production on every deploy.** The API service now runs `seed-plans` on every start (after `migrate`, before the server), so plan catalog v4 replaces the stored rows that still published the retired 5× reference leverage (ADR 0061); `npm run validate:blueprint` fails if that order changes. `seed-plans` uses the migration role when one is configured. Directus editorial content stays an owner action. The bug bounty page renders the published reward amounts from the first paint (crawlers, link previews and screen readers saw $0 before the count-up ran); the count-up is removed.
- **One global region (ADR 0071, stage A).** Openfund runs as one region on Render. The second runtime's deploy workflows, infrastructure, provisioning and check scripts, `npm run infra:check` and the geographic-redirect readiness script are removed, and the release identity report covers the Web/API service and Backstage. ADRs 0031, 0032, 0033, 0042 and 0044 are superseded, and the second-region part of ADR 0043. The backend sync and ownership code (stage B) and the product and documentation references (stage C) follow.
- **Spanish, French and German.** The site, the product pages and the trading terminal are available in `es`, `fr` and `de` (eight languages). Visitors from Spanish-, French- and German-speaking countries get their language on the first visit; a locale in the URL or a menu choice still wins. The language menu lists English first and Persian last. The new translations are machine-assisted and not yet reviewed by native translators. Support messages and search statistics accept the new locales (the schema replaces the locale CHECK constraints idempotently).
- **Smart Money Concepts indicator is Apache-2.0 (ADR 0066).** The owner confirmed Openfund wrote `indicators/smc-v1.pine` independently from scratch, so it joins the other indicator files under Apache-2.0 (previously CC BY-NC-SA 4.0). The file header, licensing records and the rebuilt chart bundle carry the new notice.

- **Footer and contact by language.** Outside the Persian version the footer reads “Built for freedom” with the beating heart; the Persian version keeps its existing designed-with-love-in-Shiraz wording. The Iran office address (footer legal block, Contact page address and map) is shown in the Persian version only.

## v0.9.3 — 2026-11-29

- **Delivery pipeline: one test run per pull request (ADR 0070).** The 39-minute `Backend` job now runs as five parallel parts (api, terminal, two page groups, presentation), with the required `Backend (API + engine)` check aggregating them, so a failure names its part and only that part is re-run. On pull requests, `Release package gates` no longer repeats the suites `Backend` already ran on the same commit; it still runs its release-only suites and all packaging, and a test fails if a skipped suite ever leaves CI. Official builds still run every gate. Browser and Foundry installs retry on network errors; tests never retry automatically. The order from code to release is documented in `docs/development/DELIVERY_PIPELINE.md`.
- **Public pages match the published rules.** The bug bounty page no longer shows negative or random reward amounts (for example −$496,165 for the $2,000 tier): the count-up starts at its first frame, is clamped, and settles on the real amount. The plan catalog moves to version 4 (no term changes), so the next `seed-plans` replaces plan rows still holding the retired 5× reference leverage (ADR 0061). Directus rows still showing the first-seeded 5× Rulebook paragraph, or identity checks in the Premium League terms, Rulebook, learning path, legal notice or "Who can join" FAQ, now show the current no-KYC text (ADR 0065). The tournament FAQ and About page no longer promise identity checks. New tests: a rendered bounty test that reproduces the old bug, a seed test, and a content-policy test that fails on any user-facing KYC or identity-check statement that is not a denial.
- **Execution guarantee in the trading engine (ADR 0069).** Every account now trades with zero spread: market orders open and close at the Open Oracle price, and the order preview shows that price. Limit and stop orders fill at their target, and stop-loss and take-profit close at the level the trader set, also when the price gaps through it (including news). Liquidation and plan-rule breaches still close at the market price. The commission is unchanged. The terminal's Details tab shows the guarantee on Prop accounts in five languages. Public pages keep calling it planned until the next official release.
- **Business model: a trader-performance firm (ADR 0069).** Openfund measures traders fairly, finds consistently profitable strategies and connects them to real capital; it does not earn from traders failing. The core revenue is Openfund's share of real-capital profit. Challenge fees and a fixed, published commission fund the measurement, and licensing of strategies and data (with trader consent) is planned. Marketing programs (Premium League, migration, airdrop, Free Trial, ambassadors) are acquisition costs. Approved policy, engine change still to come: zero spread, zero slippage and stop-loss and take-profit filled at their exact levels on every account, priced by Open Oracle, with Openfund bearing real-capital execution differences. Updated: ECONOMY, Business model, Live Market Access, Mission, Strategy, the feature register, milestone T4, the README, whitepaper edition 1.1 and the Revenue Model, Live Market Access and Transparency pages in five languages.
- **Engineering Modernization, stage 3 (ADR 0068).** 60 rendered frontend tests in 12 files now also cover checkout (against a real plan catalog), the sales campaign, the airdrop, trading objectives, Labs and the legal pages. Trading objectives and Labs are proven to follow the server data by changing it. The source-text checks these tests replace are retired. A backend test fails when an environment variable is read without documentation. No application change.
- **Engineering Modernization, stage 2 (ADR 0068).** Frontend component tests: a harness renders real components and pages and checks what a user sees and does; 32 tests cover developer-docs Markdown, the announcement bar, site search, the position-size tool, certificate verification and terminal figures. They found two defects, both fixed: a `//host` link in developer docs rendered as an external link, and search statistics were recorded on the database's local day instead of the UTC day. All seven module import cycles are removed with leaf modules (`admin-auth.js`, `financial-position.js`, `plan-rules.js`, `Metric.tsx`), and CI now rejects new ones. Eight TypeScript strict-family flags are on in the web app. A race in the Backstage operations browser test is fixed. Appearance, content and behavior are otherwise unchanged.
- **Search engines and link previews.** Every public page now arrives from the server with its own title (keyword titles on Home and Challenges), description, canonical URL, hreflang alternates, Open Graph and Twitter cards with a link-preview banner (a real screenshot of the page in the solar-system theme, Persian and English), and JSON-LD (Organization, WebSite with site search, BreadcrumbList, Product with the catalog's price range on Challenges, Article on the whitepaper and legal pages); the page's H1, lead text and a map of every public page are in the HTML before JavaScript runs. Every page had shared one default description: the app appended a second tag instead of replacing it; fixed. Unknown addresses answer a real 404 (and 400–504 for errors) with a solar-system error page; duplicates answer 301 (trailing slash, locale casing, `/:locale`, `economy`, `coach`, fa/en-only pages); application routes are `noindex`. The tournament, its terms, trading objectives, labs, migration and certificate verification pages join the sitemap and are indexable; `coach` (a redirect) leaves it. Broken whitepaper links for Arabic, Russian and Chinese, skipped heading levels on Learn, Whitepaper and Developers, and the unlinked campaign page are fixed. The promotional popup is a small corner card (a short sheet on phones) instead of a full-screen interstitial. Faster pages: FAQ, Tools, Learn and Referral load separately (main bundle 2.43 MB → 1.85 MB) and Ubuntu ships as WOFF2 (684 KB → 243 KB). Optional `GOOGLE_SITE_VERIFICATION` / `BING_SITE_VERIFICATION`. A language picked in a language menu is also kept in a first-party `of_language` preference cookie (no identifier), so the server sends `/` and other addresses without a locale to that language; a choice saved before this change is mirrored into the cookie on the next visit.
- **Engineering Modernization Program (ADR 0068).** The program starts with a measured baseline and a technical-debt register (`docs/development/TECHNICAL_DEBT.md`). `npm run generate` regenerates every derived file that CI compares with its source; stale generated files were the most common cause of failed pull requests. `npm run verify` runs the fast, database-free CI gates locally in about two minutes, and can also check the pull request description and docs impact. No change to the application.
- **Black hole on the gateway.** A fixed black hole sits between the hero line and the actions, its accretion disc in the plane of the solar system (same roll, viewing angle and turning direction as the orbits), with the lensed arc over the shadow, a photon ring, the brighter approaching side and a throat that fades into depth with the Openfund mark dimly at its bottom. Rocks, pebbles and spacecraft that stray within reach leave their orbits, spiral in faster, stretch and heat up, then return later elsewhere; planets never fall in, their paths bend around it. Spacecraft cross the system at its scale (outbound deep-space probes, transfer ships, satellites and a station around planets), and rocks on crossing paths now and then collide and break into pebbles. An opt-in round sound button beside the actions plays NASA's Perseus black hole sonification on this page only (credited in THIRD_PARTY_NOTICES.md).

## v0.9.2 — 2026-11-28

- **Gateway hero and Start trading.** The Openfund gateway shows the hero line "Your trading story starts here…" with "Every market alongside every tool / All of it on one platform" directly on the scene, and a third action, Start trading, opens the terminal. Planets start scattered (never in one row), orbit about six times faster, rocks stream faster still, and planets carry a soft halo and depth haze so they sit in the scene.
- **Mega menu placement on wide screens.** The panel was measured before it was shown, so on wide screens it opened right of the header (most visible on the gateway); it is now centred after it opens.
- **Footer in grouped columns.** Destinations sit under four headings (Trading challenges, Markets and economy, Resources, Openfund with Terms and Privacy) instead of one long list; a light sweep runs along the top edge and a slow orbit circles the mark.
- **Terms of Use and Privacy Policy.** New pages `/:locale/terms` and `/:locale/privacy` in Persian, English, Arabic, Russian and Chinese, linked from every footer; a published Directus version replaces the built-in text.
- **No KYC (ADR 0065).** Openfund does not ask for or verify identity documents: the wallet owner is the account owner, and rewards, prizes and refunds go only to that wallet. Migration review drops the identity document and the KYC/name-match step; the rulebook, Premium League terms, learning path and Backstage say the same.
- **Indicator ownership settled (ADR 0066).** Openfund owns Open Algo V5, Price Action Concepts and Smart Money Concepts and their libraries and publishes them as open source: Apache-2.0 headers and `indicators/LICENSE`; `smc-v1.pine` keeps its CC BY-NC-SA 4.0 notice. The earlier provenance review is kept as a historical record.
- **Airdrop.** `/:locale/airdrop` runs the Openfund airdrop for challenge buyers: cash or other prizes, never a token, separate from the Premium League. Five achievements (buy and share, pass and share, payout and share, three purchases and a pass, ten payouts) pay $1,000 to $5,000; each badge lights up from the wallet's valid certificates, a completed one is claimed with public post links, and Openfund reviews claims in Backstage and records each payment with its on-chain transaction (ADR 0067). The hero shows balloons dropping cash, coins and gift boxes with confetti.
- **Smart contracts page motion.** The hero shows a certificate seal minting records into a moving chain of blocks above a filling trade ledger; contract addresses appear once deployed.
- **Stranded payments reconciled automatically.** The payment-recovery sweep re-verifies, once and on chain, every attempt v0.7.0 rejected as `insufficient_amount` (before partial payments existed) and every retryable attempt older than the 24-hour recovery window. The amount is recorded in the Openfund Pay ledger (partial payment, or reviewable late evidence) or keeps the precise reason an operator acts on; nothing is force-confirmed. This closes the DePay case of the 2026-11-18 incident once deployed.
- **Production database roles in one dispatch (OF-2026-11-12).** The owner-dispatched workflow *Production database roles* applies the Directus least-privilege role, rotates its password, switches `openfund-cms` to it, verifies `/server/ping`, a live session on the new role and the drift check, and restores the previous connection if Directus does not come back. Credentials come from the Render API at run time and are masked, never stored.
- **Lots, symbol size or collateral: every order is filled as entered.** Openfund now defines its own contract specification for every USD-quoted market (forex 100,000 units, gold 100 oz, silver 5,000 oz, oil 1,000 barrels, indices 1 unit, stocks 100 shares, crypto 1 coin or a scaled lot for low-priced tokens; ADR 0064), so lots are available on crypto, stocks and indices too. Quantity and lots orders reach the engine as such (`size_mode`) and fill that exact size; the collateral follows the fill price. Collateral orders are unchanged.
- **Openfund gateway redesigned.** `/:locale/home` is now one fixed screen that never scrolls on any display: an animated miniature solar system (original canvas drawing in the Openfund green palette, with a light-theme variant and a still frame under reduced motion) and two actions, Buy a challenge and Trading rules. The site menus are back on this page, it is named "Openfund", and the logo leads to it everywhere. The previous two product cards, technical-features strip and pointer-parallax background are retired.
- **Navigation.** An "Openfund" entry leads the header menu, the site drawer and the terminal menus. The Challenges menu adds Airdrop (a reserved page, empty until the owner publishes its content); Resources › Security adds Smart contracts, a page listing the certificate and trade-ledger contracts with their Arbiscan links, source code and audit status ("not deployed yet" until the owner deploys them).
- **Gateway actions keep their labels.** The two home buttons size to the text, so Persian labels are not clipped on a wide screen, and they wrap on a narrow phone.
- **Header and terminal navigation stay usable when labels are long.** The public terminal entry stays on the header as an icon button when the row is tight, instead of disappearing. Terminal tabs that no longer fit the row fold into the existing menu.
- **Market pulse never waits forever.** An empty Open Oracle catalog now falls back to the venue feed (website table and shared market adapter), and a catalog that does not arrive within 20 seconds shows the retry state instead of an endless "loading markets". In the shared market adapter only an origin without the Open Oracle routes switches a session to the venue feed; a busy, timed-out or empty reply falls back for that read only, so candles keep coming from Open Oracle (the desktop app cannot read the venue directly).
- **Mobile layout tidied.** Terminal view tabs sit on one scrollable line with short labels (chart views, then book, order and activity); the site and terminal drawers use compact two-column tiles and take the full width on phones; the wallet picker no longer overflows and uses the site faces; the RainbowKit modal uses Ubuntu (Dastkhat first in Persian) and Persian text follows the reading direction; footer links sit in even columns; on phones the wallet showcase shows whole cards without the scanner beam or drifting figures.

## v0.9.1 — 2026-11-28

- **Charts: Vela 0.10.19 and Vela Pine addon 0.3.5.** The vendored Vela source and the npm packages move from 0.10.6 / 0.3.4 to the latest releases (29 more built-in indicators, now 106, including Ichimoku Cloud, MA/EMA crosses, Chop Zone and volatility studies; comparison symbols, percentage-scale toggle, indicator labels on the price scale, tick timeframes, full screen and other upstream fixes). Openfund's picker order patch (OF-VELA-003) was ported to the new upstream picker API; the no-badge patch, the Pine worker wrapper, Openfund's indicators, themes, locales and terminal integration are unchanged. PineTS stays at 0.13.1 because 0.14.0 is not yet published to npm.

- **Footer: Arbitrum Sepolia.** The public footer credits gain a ninth card, Arbitrum Sepolia, "Blockchain and distributed ledger of records", with the official full-colour Arbitrum logomark (unchanged Offchain Labs SVG, provenance in `assets/notices/Public-brand-assets.txt`), linked to the network explorer. The credit grid shows nine columns on desktop and three below 1200 px, so no card is left alone on a row.

- **Open Oracle serves all market data; venue names removed from the data UI.** New public routes `GET /api/oracle/markets`, `/api/oracle/markets/:market/candles`, `/book` and `/trades` serve the market catalog, candle history (the open candle closes at the Open Oracle composite), the virtual order book and executed trades from the server, so browsers no longer call the venue API. This fixes the home page market table, which stayed on "loading markets" where the browser could not reach the venue API. The terminal chart legend, depth panel and status bar show the Open Oracle mark (a green "O") instead of "GAINS" and the Gains/Hyperliquid logos, and the order-book, trades, funding, details, status-bar, assumptions and chart-loading copy and the home market footer name Open Oracle in five locales. The README product card shows Open Oracle as running. The Markets page names only Open Oracle as the source of prices, candles and specifications (Directus rows still holding the earlier default are superseded). The Openfund chart mark now sits inside the chart mount at the plot's bottom-left corner at every screen size, and the footprint status line reads "Footprint · Open Oracle".

- **Terminal percentage sizing readiness.** Ignore percentage/MAX clicks while the scoped account adapter is unavailable or read-only, preventing an uncaught error during reconnect. The terminal completion browser suite covers the transition.

- Rate-limit the public chain status, challenge-record and certificate-metadata reads to 60 requests per minute per client IP using the shared PostgreSQL limiter; rejected requests return `429 rate_limited` before record queries.

- **README refreshed for the recent batch.** The Certificates card lists the Free Trial, phase-pass and final-pass certificates and their soulbound NFT copy, the business lifecycle mentions the free 14-day trial, and the terminal card mentions the Vela built-ins.

- **README technology table tidied; on-chain records added.** The technology stack separates Charts (Vela, Pine addon, PineTS) from Market data and pricing (Open Oracle, Gains, Hyperliquid, GMX, Bitpin) and gains an On-chain records layer (Arbitrum Sepolia certificates and trade ledger, ERC-721 / ERC-5192 soulbound NFTs, Solidity 0.8.28, Foundry). The README features gain an On-chain records group (ADR 0063).

- **Public on-chain certificates and trade records on Arbitrum Sepolia (ADR 0063).** New package `packages/openfund-chain-records`: `OpenfundCertificate`, a soulbound ERC-721 (ERC-5192) for challenge purchase, Free Trial start, phase 1 pass, final pass, Free Trial pass and payout certificates with an evaluation status; and `OpenfundTradeLedger`, which records every position open, stop-loss / take-profit change, partial close and close of a challenge or Free Trial account as a public event. Records are queued by database triggers in the same transaction as the trade or milestone (`chain_records`) and sent by a worker in the `engine` role with Openfund's recorder key; traders never sign or pay, and recording never blocks trading. Off until the owner deploys the contracts and sets `CHAIN_RECORDS_*` ([runbook](docs/operations/CHAIN_RECORDS.md)). Public read API `GET /chain/status`, `GET /chain/challenges/:id/records` and the certificate metadata; the dashboard lists the records with Arbiscan links and certificates link to their NFT. Foundry tests run in CI.

- **Request-based 14-day Free Trial; the automatic demo account is retired (ADR 0062).** Signing in no longer creates a trading account. From the Prop dashboard a trader without a running account requests a Free Trial — Two-phase (Standard) or One-phase rules at any published size, 14 days per phase (phase two starts its own 14 days), no rewards or withdrawals — or buys a challenge in the embedded checkout. One running account at a time and 72 hours between trials. A trial is an ordinary challenge on the `free-trial` plan, so evaluation, expiry and the terminal work unchanged. New certificates: Free Trial start, phase 1 pass (any two-phase evaluation) and Free Trial pass. New API `GET/POST /trials`; `GET /products/prop/context` answers with no account instead of 404. The owner-run `npm --prefix apps/backend run retire-free-demo` (dry run, then `--confirm`) deletes every former free demo account per region after a backup. The Rulebook, FAQ, learning paths and whitepaper describe the trial in five locales.

- **Final leverage ceilings for every Prop account (ADR 0061).** BTC and ETH 20×, other crypto 15×, forex, stocks, indices and commodities 50×, with a lower market limit always applying, are now the only leverage rule for every challenge. The 5× cap that challenges sold before rules v3 carried is released (`planLeverageCap` in `apps/backend/prop-leverage.js`; frozen snapshots are not rewritten). The Rulebook, the FAQ, the leverage learning note, the challenge catalog and the product rules no longer mention a 5× reference leverage or a kept older limit, in five locales; published CMS copy still equal to the old default shows the new one.

- **Fix: complete release payload.** The v0.9.0 release archive and GHCR image did not contain `packages/open-oracle/src`, `packages/plan-validation` and `packages/site-search`, so a backend started from them (local `release:local`, the image smoke test) stopped at its first import; the Render deployment builds from the full commit and was not affected. The payload now includes them, and the release build fails when a backend module imports a repository path outside the payload.

## v0.9.0 — 2026-11-27

- **Backend lint.** `apps/backend` runs ESLint 10 on its production modules (`npm --prefix apps/backend run lint`, in the CI backend job). The first run removed four unused imports and constants and a `var` redeclaration in `portfolio.js`; behaviour is unchanged. The dependency candidate workflow now keeps its pushed branch when Actions may not open pull requests.

- **Named admin operators and access levels (security assessment 2026-11-27, OF-2026-11-22).** The admin API no longer trusts a self-declared name: `ADMIN_API_TOKEN` authenticates the Backstage service only, and people sign in to Backstage as named operators (`admin_operators`, scrypt verifiers) with a role — `owner`, `finance`, `support`, `content` or `viewer`. The backend resolves the operator named in `X-Admin-Actor`, refuses unknown or disabled operators, checks the role against the path and records the verified name in the audit trail. Backstage keeps one session per operator, sends each request under that operator's name, refuses Directus content writes for roles other than owner and content, and counts failed sign-ins per account name so one guessed name cannot lock every operator out. Operators are managed with `npm --prefix apps/backend run operator` or the owner-only `/admin/operators` API; the first operator must be an owner and the last active owner cannot be removed. Until the first operator exists, behaviour is unchanged. The Open Oracle SSE stream also caps concurrent streams per visitor (six). Code review fixes: tournaments, migration decisions, payment settings and manual deposit association are owner-only; role checks ignore letter case; closing a live allocation is atomic with new live orders; every withdrawal decision records the verified operator; three malformed ids now answer 400/404 instead of 500.

- **Shared, persistent rate limits.** Every backend rate limiter (the per-route `limit(max)` and the 19 named express-rate-limit limiters) now counts in PostgreSQL (`rate_limit_hits`, `apps/backend/rate-limit-store.js`) instead of process memory: counters survive restarts and hold across instances, expired windows are swept every 10 minutes, and a database outage falls back to a per-process window instead of failing. Closes OF-2026-11-08. Also adds the `dependency-candidate` workflow, which opens draft pull requests for `npm audit fix`, in-range updates or new development dependencies in one first-party directory.

- **Open-source license (ADR 0060).** Openfund's own code and documentation are now licensed under Apache-2.0 with a root `NOTICE` that credits Openfund by name; contributions are accepted under the same license with a DCO sign-off. Third-party components, the GPL-2.0 protocol import, the indicators, brand trademarks, the investor pack and fonts keep their own terms. The AGPL-3.0 source offer for the PineTS chart bundle is this public repository at the commit reported by `/version`.

- **Repository cleanup: `dist/` retired.** The owner retired the tracked `dist/` snapshot (17 MB, 62 files, never served by the backend; most files were byte-identical copies). `npm run build:charts` no longer writes it, the upstream guard and the community test no longer compare it, `seed_content.py` reads the landing dictionary from `apps/web-react/public/translations.json`, and `AGENTS.md` now forbids committing build output. Recorded as `dist-snapshot` in the retired registry.
- **README current with Open Oracle and the wallet picker; provider orbs are links.** The README overview, architecture diagram and principles, development commands, technology stack (Pricing layer), repository map, product cards and feature groups now describe the Open Oracle pricing service, browser price source and wallet picker. On the challenges page, the Hyperliquid and GMX orbs in the platform flow are links to their providers like Gains, with titles naming them as Open Oracle price sources in five locales; the responsive navigation suite checks all three links.

- **Prices on the website and terminal come from Open Oracle (ADR 0059).** The shared market-data adapter and the home markets table read the same-origin `/api/oracle/prices` and `/api/oracle/stream`, falling back to the Gains socket (and saying so) only where an origin serves no Open Oracle. The Markets page shows the live price source. Price attribution across the Markets page, home, campaign, transparency, rulebook, About, FAQ, learning paths, landing page and terminal now names Open Oracle (Gains, Hyperliquid and GMX) in five locales; Gains stays credited for market specifications and candle history. Published CMS copy still equal to a retired default is shown as the current default; edited copy is untouched. The brand notice records Hyperliquid and GMX as Open Oracle price inputs. New tests: `test/oracle-prices.test.mjs`, `test/retired-copy.test.mjs` (in `test:markets`).

- **Open Oracle pricing service (ADR 0059).** Openfund prices now come from its own aggregation and price discovery. The backend market-data role runs `OpenOracleService`: Gains quotes from the existing socket plus Hyperliquid (main perp dex) and GMX (Arbitrum) polls become one composite per Gains market. Crypto markets join the other providers only through price-confirmed equivalences (136 markets in the live acceptance run); forex, stocks, indices, commodities and stablecoins stay single-source. The demo engine executes only on usable composites; divergent and closed composites stay for valuation and are never executed, liquidated on or settled on. New public read-only API: `GET /api/oracle/prices`, `/api/oracle/prices/:market`, `/api/oracle/status` and the `/api/oracle/stream` SSE feed. New variables `MARKET_PRICE_SOURCE` (`open-oracle` default, `gains` emergency fallback) and `OPEN_ORACLE_UPSTREAM` (region mirror). The service uses the Gains mark: the first live run measured the Gains index 2–7 % away from Hyperliquid and GMX. Also fixes the Open Oracle review findings (GMX address-less matches, address normalization, configuration-time multiplier validation, failing live history checks). New tests: backend `test:oracle`, package `tests/service.test.mjs`, live `validate:service`.
- **Fix: wallet picker dialog and GMX footer credit.** The "Choose a wallet" dialog was rendered inside the site header, so `position: fixed` resolved against the header: the panel was clipped under the header and the Iran banner, its title and close button were hidden, and the backdrop did not cover the page. The dialog is now portalled to `<body>` above every page layer, traps focus (Tab, Shift+Tab, Escape), locks page scroll while open, shows a "Detecting browser wallets…" state instead of an empty panel, keeps wallet names isolated so Latin names follow the Persian/English alignment, and opens as a bottom sheet on phones. The footer service list replaces DePay with GMX ("Market data"); DePay remains the checkout payment widget.

- **Open Oracle standalone research protocol.** Add read-only Gains, Hyperliquid and GMX adapters, an evidence-based union registry, typed deterministic GAACP v1, confidence, native UTC candles, append-only history, causal replay/backfill and a local read-only REST/SSE interface. Add isolated tests, sensitivity experiments, measured synthetic benchmarks and CI. Live conformance, complete market coverage and socket acceptance remain incomplete due to environment restrictions; no terminal, trading, payment or deployment changes.

- **CI fixture readiness and dormant protocol tooling.** Regional acceptance now requires a successful health response before returning a server URL and reports child output on startup timeout. Electron startup captures wait for the application's window-show event and two paint frames. The dormant protocol retains Hardhat 2 while a targeted Mocha 11 override patches glob to 14.0.6, with a file-discovery and Mocha execution regression; application workflows keep the existing isolation guard.

- **Tournament prizes: neon prize wall (owner fix 4).** The ranks 4 to 10 card was a flat purple box with plain shapes, and the ranks 11 to 100 card was half empty. Ranks 4 to 10 now show an original neon prize wall under a flickering "OpenFi Premium League" sign: a bento grid of six tiles that fills the card width with no empty cell. The tiles are a generic standing console with a cyan and pink halo and a floor reflection; a generic controller whose round buttons light in sequence (no platform button symbols); a football on pitch lines with a looping shot; a night skyline with flickering neon signs and a car's headlights sweeping down the street; rising neon candles with a trend line; and an OpenFi account card with a glowing $50,000. Below it, an iconed prize list ($50,000 account, PlayStation 5 Pro, GTA VI, EA SPORTS FC 27, names as plain text) and a shorter note. Ranks 11 to 100 show a neon coupon with a large 35%, a perforated stub that tears off, and the coupon terms with the 90-day validity; both cards are the same height. The 1 to 3 podium is restyled in the same language, with gold, silver and bronze glow and subtle scanlines. SVG and CSS only; nothing reproduces a real product, game, logo or cover. Motion is transform/opacity only and runs only while on screen; reduced motion shows the signs lit and steady. Tiles reflow to two columns, then one. The "illustration" label and the not-affiliated line stay. New browser suite `test:browser:prize-wall` (235 checks at seven widths in five locales, in CI, with recordings in RTL and LTR).

- **Fix: flamingo flight on `/migrate` and in the menu banner (owner fix 2).** The hero motion is rewritten from scratch. Every bird is now a track of keyframes (position, size, opacity, facing, pose) in `heroScene.ts`, and the CSS `@keyframes` are generated from that data. **Fixed defects:** landers arrived tail first and took off backwards; waders "moonwalked" (an `alternate` animation walked them backwards without turning); "far" birds were only smaller copies on the same lane; every lander shared one spot and size; long, offset loops left the sky mostly empty. **Now:** a head always leads the movement in RTL and LTR, and a bird turns only while standing in the water (the body turns first). Two birds appear small and faint at the horizon and fly towards the camera on a curve, growing larger, brighter and higher until they leave the frame; one recedes from the foreground to the horizon; others cross at three depths. Three birds (far, mid and near) approach from behind their heading, descend, glide with fixed wings, lower their legs and flare, fold their wings on touchdown with a ripple, wade forward, dip their heads to feed, take off forward with running steps and splashes and fast wingbeats, climb and leave on the same heading. Wingbeats scale with size (smaller birds flap faster) and no two birds share a phase. Every loop divides 48 seconds, and at least four birds are visible at every instant (three on phones, which show fewer birds). Reduced motion shows a composed still: one flying, one landing, two standing. Motion is still transform/opacity only and runs only while the hero is on screen and the tab is visible. The menu banner follows the same rules: its flock only moves the way its heads face, and its wingbeats follow the same size rule. **Bug fixed:** between 761 and 1180 px the scene sat behind the copy and birds crossed the headline; at 1180 px and below the scene now sits above the copy. New unit test `test/flamingo-flight.test.mjs` (in `test:website`) and browser suite `test:browser:migration-flight` (63 checks: animations scrubbed through the loop and measured on screen in five locales and six widths; in CI, with recordings in RTL and LTR). The existing CTA check in `test-migration.cjs` now targets the new standing poses, so it no longer passes on zero elements.

- **Fix: Economy menu banners side by side (owner fix 1).** The banner column was a fixed 260 px, so the whitepaper banner stacked under the council banner and left a tall banner column with an empty gap in the middle of the panel. A group with two banners now gets a `has-banner-pair` body with a 520 to 560 px banner column. The two banners are equal cards side by side; a subgrid lines up their art, titles, bodies and calls to action, and they stretch to the tile list's height, so no gap remains (the panel is 425 px tall instead of 510 px at 1440 px). Single-banner groups keep their layout. In the drawer, the two compact horizontal cards stack whenever the drawer row is narrower than 420 px (a container query, since the drawer is about 344 px wide even on tablets). `e2e/test-mega-menu.cjs` gains 41 checks (69 in total).

- **Fix: application download anchors.** Position the platform card after the route shell finishes its scroll reset, and handle platform links when the Applications page is already open. Browser regression coverage checks direct Windows links and same-page macOS/Linux navigation in English and Persian, waiting for the card to reach the visible area below the header.

- **Fix: Resources menu, Open Trade desktop banner (owner fix 3).** The download arrow was drawn on the chart line inside the app window, and the card stretched to the tile column's height with a large empty gap between the art and the text. The arrow is now a small download button outside the window's corner; its ring pulses only while the menu is open and stays still under reduced motion. The art is larger (a taller canvas), and a row of five platform badges fills the card: macOS, Windows and Linux each link to their own card on `/apps` (new anchors `#download-macos`, `#download-windows`, `#download-linux`); Android and iOS are dimmed and labelled "Coming soon" with no link, since the mobile apps are Planned (D2). The glyphs are original line drawings (a laptop, a window with two tiles, a shell prompt, a phone), not platform logos; the names are plain text. The card is now a container with sibling links, so each badge is its own link with an accessible name. In the drawer it is a compact horizontal card with the badges in one row. The copy reads "Desktop app for macOS, Windows and Linux; mobile coming soon." in five locales. New browser suite `test:browser:open-trade-banner` (109 checks, in CI) with pulse recordings in RTL and LTR. **Bug fixed:** a link to a section of `/apps` (`#desktop-builds`, now also the platform anchors) opened at the top of the page, because the browser jumped before React rendered the target; the page now scrolls to it once rendered (instantly under reduced motion).
- **Fix: header controls are one size (owner fix 5).** The search button was 44 px while its neighbours were 36 px (40 px on phones, 30 px in the terminal), because it never read the header's control height. Every header now defines one height and radius (`--hc-h`, `--hc-r`, plus `--hc-icon`), and search, theme, language, "Enter terminal", "Connect wallet" and the menu all use it; search is a square of that height with the same border, radius and icon size. On touch screens each control gets an invisible 44 × 44 px hit area (a `::after` pseudo-element) instead of a larger visible box. This covers the website, terminal, compact terminal and phone headers in both themes and directions. New browser suite `test:browser:header-controls` (533 checks at seven widths, five locales, both themes, in CI).
- **Release planner: opt-in owner patch line.** The Unified release workflow gains a `keep_minor_line` input. With an explicit `release_version`, it lets a batch whose commits allocate only a minor bump stay in the latest tag's minor line (for example `0.8.5` after `v0.8.0`). It is off by default, so existing allocation is unchanged; breaking-change batches, versions outside that line and reused tags are still refused, and no tag is moved.
- **Bug bounty program (item J).** New `/:locale/bug-bounty` page ([ADR 0057](docs/decisions/0057-bug-bounty.md)), linked from Resources → Security, the footer and `SECURITY.md`. It has a security-scan hero (illustrative), reward cards (defaults: Critical $2,000; High $1,000 to $1,500; Medium $500 to $800; Low $300; exceptional findings may receive more), a filterable scope table, rules with a safe-harbor statement, a report → triage → fix → payout → disclosure timeline, a consent-only hall of fame (empty until someone agrees to be named) and a FAQ. Reports go through GitHub's private advisory flow. Reward amounts are owner-edited in Backstage → Security → Bug bounty (Directus `bug_bounty_tiers`, owner gated and audited). Payouts are recorded as verified expenses in the new `bug_bounty` category. The backend serves `/.well-known/security.txt` (RFC 9116) from each region's own origin.
- **Terminal guide (item K).** An educational, multi-step popup on the trading terminal ([ADR 0056](docs/decisions/0056-terminal-guide.md)). Each step has a video (MP4 and WebM with a poster) or an image, Persian and English copy (other languages read English) and Persian and English WebVTT subtitles. It opens every time the terminal is entered unless the visitor ticked "Don't show again" for the current version; that choice is a cookie holding only the version number (`SameSite=Lax`, `Secure` on https, lifetime set in Backstage). A "Guide" entry in the terminal menu reopens it. Backstage → Marketing → Terminal guide creates, edits, reorders and archives steps, uploads media checked by signature and size, previews, activates, sets the cookie lifetime and publishes a new version, with anonymous counters (`POST /guides/events`, table `guide_daily_stats`). The two seeded videos, "Connect your wallet and activate your account for trading" and "Find a market and open a position", were recorded from Openfund's own terminal with `scripts/guides/record-terminal-guide.mjs` (local build, demo data, a generated test wallet with the address masked). Promotional popups stay banned on the terminal.
- **Labs: limited drops (item M).** New `/:locale/labs` page and `GET /labs` ([ADR 0055](docs/decisions/0055-labs-limited-drops.md)). A drop is a plan published from Backstage plan administration with a `lab` block (number, inventory, per-wallet cap of 1 to 5, sale window); inventory is counted from paid orders and live reservations under a lock on the plan row, so it is never oversold, and an unpaid reservation returns to the drop once its order expires past the late-payment grace. Drops stay out of the normal plan catalog; checkout takes one with `?lab=`. The page shows the drop as a capsule card: price, tightness gauges against the standard plans, the real inventory, a countdown, a quantity selector, and its rules on the trading-objectives cards. It also has an archive of previous drops with the real number sold and a FAQ with the simulated-demo disclaimer. The Challenges menu has a Labs tile whose badge names the open drop. No drop is defined in code: until the owner publishes one, the page says so and sells nothing. Plan validation now refuses rules the evaluation engine does not enforce (an end-of-day trailing maximum loss, a cap on the number of payouts, a minimum daily profit for a trading day, or an unknown drawdown mode) instead of publishing them.
- **Fix: the transparency sales table no longer shows raw plan slugs.** Each row now shows the reviewed, localized plan name, or "Drop #N" for a Labs drop. Before this fix, a Labs drop's operator slug appeared as untranslated English in every locale. `GET /economy/transparency` adds `model` and `labNumber` to each `sales.byAccount` row.
- **Trading objectives page and funded-trader agreement (item L).** New `/:locale/trading-objectives` page ([ADR 0054](docs/decisions/0054-funded-trader-agreement.md)): a tab per paid plan and an account size selector, with one card per objective (profit target, daily loss, maximum or trailing loss, trading days, consistency, profit split, payout cycle, conduct, fee refund) whose dollar amounts are computed from the published catalog, each linking to its rulebook section; a stage progression, worked pass and fail scenarios, the other paths, a FAQ and a buy link that carries the plan and size to checkout. Small original schematics animate only while on screen and stop under reduced motion. It is linked from the challenges menu, the landing page and checkout. Funded accounts created on or after `FUNDED_AGREEMENT_FROM` must sign the funded-trader agreement with their wallet (EIP-191, or EIP-1271 for contract wallets) before the first order; the engine answers `409 funded_agreement_required` until then, and the profile shows a signing card. The setting is unset by default, so no account already trading is blocked. New table `funded_agreements` (append-only) and endpoints `GET /funded/agreements`, `POST /funded/agreements/:id/message`, `POST /funded/agreements/:id`.
- **Site search and search analytics (item D).** A search button beside the theme toggle in the website, terminal and mobile headers, plus `Ctrl/⌘+K` and `/`, opens a command palette ([ADR 0052](docs/decisions/0052-site-search.md)): a lazily loaded per-locale index of published content only (pages, FAQ, glossary, rules, learning paths, tools, whitepaper chapters, developer docs and market symbols), grouped results with icons and highlighting, keyboard navigation, combobox/listbox ARIA, local recent searches, and full screen on phones. `/:locale/search?q=` adds filter tabs, pagination and editor suggestions when nothing matches; it is `noindex`. Persian and Arabic letters, ZWNJ, diacritics and Persian/Arabic/Latin digits are normalized; typos within one or two edits and editor synonyms still match. `GET /search/index` is built per region from the CMS snapshot (IRAN serves its own); `POST /search/events` keeps anonymous daily counts per locale and masked query (no IP, wallet, user id, cookie or user agent; twelve-month retention). Backstage gains a Search analytics dashboard (top, zero-result and no-click queries, trend, filters, CSV export, one-click synonym or suggestion). New Directus collections `search_synonyms` and `search_suggestions`; new table `search_query_stats`; shared core in `packages/site-search`. Bugs fixed: the visual-editing build plugin now decodes its own file path, so `npm run build:web` works in a checkout whose path contains a space. **Bugs fixed:** the header search trigger is now owned by React for its label, so the legacy landing translator no longer re-translates it (Arabic and Chinese showed it as untranslated); on phones up to 430 px with a connected wallet, "Enter terminal" becomes a compact icon button so the search trigger stays on screen.
- **Follow-ups (item H).** `FEATURE_STATUS.md` is corrected from evidence: rows that still said "branch", "unmerged" or "not deployed" now name the PR that merged them and whether they are in the v0.8.0 tag or deployed on GLOBAL (production `/version` reports `main` at `9f8b171`, checked 2026-11-23; `docs/status/status.json` records that commit). The header mega menu now also closes on Escape wherever focus is (including after a hover-open), and on every route change (a tile link, Back, or an in-page section change on the challenges page), with browser tests for Escape, outside click and route change. The Applications page frames, captured from Open Trade 0.0.2, are labelled "Captured from 0.0.2" instead of carrying a "0.0.2 BETA" title, so they are not read as the current 0.0.4 release (genuine 0.0.4 captures need a desktop build at the tag).
- **Terminal Funding and Details tabs (item G).** The chart panel's tab bar is now Chart | Funding | Details | News & info, with arrow, Home and End keys (mirrored in RTL) and matching phone workspace views ([ADR 0053](docs/decisions/0053-terminal-funding-history.md)). Funding shows current long and short funding, borrowing, an open-interest ratio bar and skew from the documented Gains endpoints, and a history chart with a zero line (mint above, coral below), range (1D, 1W, 1M, 3M) and interval (1h, 4h, 1d) selectors, a long/short switch, a tooltip and an annualized toggle, labelled "Market data from Gains Network". Gains publishes no funding history, so the backend samples the documented `/markets` list hourly (`market_funding_samples`, 400-day retention); ranges without enough samples are disabled and say from when data exists, and nothing is estimated. Details shows the Gains market specification and your Openfund account limits as two cards. New endpoints `GET /markets/:symbol/funding`, `/details` and `/funding-history`.
- **Migration to Openfund (item B).** A trader with a funded account at a recognised prop firm and at least three payouts in the last twelve months proves it and buys a Standard or One-phase challenge that starts at the funded stage, at the normal price and with the plan's normal funded rules, up to the largest proven funded size ([ADR 0051](docs/decisions/0051-migration-to-openfund.md)). **Flow**: request (firm, largest funded size, full name), upload with a live checklist (identity document, funded-account proof, three distinct payouts in the window), Backstage review queue, approve or reject with an audited reason (approval also needs KYC and a name match), a single-use wallet-bound migration pass, and checkout's Migration path (`/checkout?migration=<pass>`: eligible plans and sizes only, no coupon). Provisioning consumes the pass under a row lock and starts the challenge at stage 0. One migration per person; rules, eligible plans, retention and the firm list (FTMO, FundingPips, FundedNext, E8 Markets; text only, with a not-affiliated disclaimer) are editable in Backstage. **Evidence storage**: a private S3-compatible bucket (`MIGRATION_STORAGE_*`, secrets `sync: false`), SigV4 implemented in `migration-storage.js` (checked against the AWS test vector), server-side encryption, download-only signed links for reviewers (at most 15 minutes), inert formats checked by content (PDFs with scripts or embedded files refused), automatic deletion 90 days after the decision, and each region keeps its own files. On-chain payouts are checked through the configured RPC endpoints as a reviewer signal. Until storage is configured the form says "opening soon" and stores nothing. **Owner update (2026-11-23):** the `/migrate` hero is a frameless, full-bleed flamingo scene (birds at three depths in the upper sky; three land in the shallow water, wade and take off again; never over the copy or call to action; fewer, smaller birds on phones; static under reduced motion); the menu flamingo banner no longer shows the OpenFi mark or its reflection; the accepted-firms list shows each firm's name, official site, accepted program types and the evidence the firm provides, with an optional logo the owner uploads in Backstage (PNG, JPEG or WebP up to 200 KB; never downloaded or recreated) and an original monogram badge until then; the request form asks for an email address; the Economy menu gains a second featured banner, "Openfund whitepaper" (an animated document: a page turns, mint lines and a chart draw in; two compact horizontal cards in the drawer; static under reduced motion). **Website**: `/:locale/migrate` with the cinematic flamingo hero, a normal-versus-migration comparison, the steps, accepted evidence, the request and status panel and questions; a migration card on the challenges page. Schema: `migration_firms`, `migration_settings`, `migration_requests`, `migration_evidence`, `migration_events` (append-only), `migration_passes` and `purchase_orders.migration_pass_id`. New `test:migration` (in `test:all`) and browser suite `test:browser:migration` (22 checks, in CI).
- **Openfund Premium League (item A).** A 30-trading-day demo competition ([ADR 0050](docs/decisions/0050-openfund-premium-league.md)): one $125,000 account per entrant, daily loss 5% (UTC+3 day basis), static maximum loss 10%, consistency 35%, ranked by final equity to the cent (ties: lower maximum drawdown, then the earlier time the final equity was reached). Start Monday 4 January 2027, 00:00 UTC. **Backend** (`apps/backend/tournament.js`): accounts are ordinary challenge accounts from a hidden, never-sold plan, so the engine enforces the limits; a breach marks the entry "out of ranking" and leaves the account open for practice. Registration needs the wallet session, a verified email (6-digit code, stored hashed, rate-limited), an optional nickname and acceptance of the published terms; one entry per wallet and per email. Server-side equity samples feed the live leaderboard (masked wallets or nicknames); the owner freezes the standings after the end, then issues awards idempotently: cash and hardware tracked to fulfilment, a $50K Standard challenge entitlement for ranks 4 to 10, a single-use 35% wallet-bound coupon for ranks 11 to 100, rank and Finisher badges as certificates. New tables `tournaments`, `tournament_registrations`, `tournament_email_codes`, `tournament_snapshots`, `tournament_standings` (append-only) and `tournament_awards`. **Email**: `apps/backend/email.js`, one provider adapter (`EMAIL_PROVIDER`, `EMAIL_API_KEY`, `EMAIL_FROM`); until configured, registration says "opens soon" and collects nothing. **Website**: `/:locale/tournament` with a neon countdown, a podium with falling-cash motion, an original prize scene (generic console, controller and blank cases in a neon city; product names in text only), rule gauges, a timeline, ten rank badges plus Finisher, the registration count or leaderboard, a four-step registration (wallet, email, code, done with confetti and a downloadable "I'm in" card) and questions; `/:locale/tournament/terms` renders only a published terms document. Motion is transform/opacity only and runs only while on screen and the tab is visible. IRAN shows that the competition is not available there. **Backstage**: a Competitions section with schedule and status changes before the start, registrations (CSV export), review signals, disqualification, finalization, award issuing and fulfilment tracking, all owner-gated and audited. Draft terms (`legal_documents`, `doc_type 'tournament-terms'`) are seeded once as a draft for the owner to review and publish. New `test:tournament` (in `test:all`) and browser suite `test:browser:tournament` (25 checks, in CI). **Bug fixed:** the home page showed "This section's content is unavailable" while the CMS request was still loading, then replaced the whole page when it answered; it now shows a quiet placeholder until the request settles.
- **Backstage fully operational (item E).** A section-by-section audit is recorded in [`docs/backstage/CAPABILITY_MATRIX.md`](docs/backstage/CAPABILITY_MATRIX.md); everything found broken is fixed. **Plans administration**: the owner creates, edits (JSON draft with a field-by-field diff preview), publishes (catalog version bump, history in the append-only `plan_catalog_history`), retires and reactivates challenge plans. One shared validator (`packages/plan-validation`) backs the website catalog and the backend, which also requires `normalizeRules` to accept the plan; existing challenges keep their frozen rules ([ADR 0049](docs/decisions/0049-backstage-plan-administration-and-entitlements.md)). **Challenges**: owner-gated, reasoned decisions to extend the time limit, void, fail or pass to the next stage, settled through the engine and refused while a market has no fresh mark. **Entitlements**: issue a challenge or a funded account as a single-use 100% coupon bound to one wallet, plan and size (`granted_entitlements`); a funded entitlement starts at stage 0 through the normal checkout provisioning. **Traders**: a full profile (purchases, challenges, support, certificates, entitlements, tournament and migration records), append-only internal notes and tags. **Content workspace**: create draft items with Persian and English copy, archive and restore, reorder, upload media, and an owner-gated editor for the four department mailboxes on the Contact page. **Announcement banners**: tone (info, success, warning), a non-dismissible option, and the `terminal` and `portfolio` pages; the same banner component is mounted in the terminal shell, and its close button is 44 px. Directus: the editor role gains create and sort on editorial collections and the mailbox fields (permission lists are now merged per collection and action); `register_operator_roles.py` adds Tournament Operator, Migration Reviewer and Analytics Viewer roles (read-mostly, no deletes, no financial collections). **Bugs fixed**: Backstage answered 404 for write-only console sections; backend reason codes were reduced to a generic error; a validator rejection reached the console as 502; two permissions for one collection in `register_backstage_editor.py` overwrote each other.
- **Trading challenges menu, flamingo migration banner and the `--flamingo` token.** The header's Trading challenges link is now a mega-menu group (desktop panel, tablet and phone drawer, and a matching section in the terminal menu) with five tiles, each with an original line icon and a one-line description: Compare challenges, Buy a challenge (`/checkout`), Migration to Openfund, Openfund Premium League (a "New" badge and a compact countdown to the start on Monday 4 January 2027, 00:00 UTC) and Trading rules. Its featured banner is an original SVG scene: a V-formation of flamingos with offset wing timing glides across and settles over a calm lake that reflects the OpenFi mark, with gentle ripples. Copy ("Migration to Openfund", "Proven funded trader? Skip evaluation with three verified payouts.", "Start migration") is editable through the interface registry in five locales; the Maharloo Lake concept is in a screen-reader-only description. Motion runs only while the menu is open, is transform/opacity only, and reduced motion shows a static frame; the drawer and terminal menu show a compact card with three smaller birds. New accent token `--flamingo` (`#f4a3b8` dark, 10.3:1; `#b23a63` light, 5.7:1), reserved for migration scenes, documented in `docs/design/DESIGN_SYSTEM.md` and added to the brandbook source (`brand/brandbook/Openfund-brandbook.zip`, rebuilt with its own `build.py`). The menu's two new destinations exist from this change: `/:locale/tournament` (name, one-line description, start date and countdown) and `/:locale/migrate` (the migration copy with the cinematic flamingo scene; motion only while on screen and the tab is visible). Items A and B replace them with the full tournament and migration pages.
- **Direction-aware arrows.** One arrow primitive (`apps/web-react/src/ui/DirArrow.tsx`, geometry in `src/ui/arrows.ts`, styles in `src/ui/dir-arrow.css`) renders inline-SVG arrows of six semantic kinds: `forward`, `back`, `forward-down`, `external`, `down` and `up`. Horizontal kinds mirror by the element's own direction (`:dir(rtl)`), never by the interface language, so Russian and Chinese (LTR) no longer show the Persian-oriented arrows and Arabic behaves like Persian; `up` and `down` never mirror. Arrow glyphs are removed from copy, translations, the landing dictionary and legacy HTML across about 50 components, the landing page, the legacy terminal, Backstage (`operations/public/dir-arrow.js`) and Open Trade (`src/DirArrow.tsx`, same geometry, checked by a test). The language-based `swapArrows`, the arrow entries in the information-page dictionary and the ad-hoc `scaleX(-1)` arrow rules are deleted. `apps/web-react/scripts/check-arrow-glyphs.mjs` fails when an arrow glyph appears in copy again, and `e2e/test-dir-arrows.cjs` opens every public route in all five locales and checks each rendered arrow points along the reading direction. `apps/backstage/scripts/strip_arrow_glyphs.py` is an idempotent Directus migration (dry run by default) that removes leading or trailing arrow glyphs from existing editorial values without changing the words.
- **Footer: a cinematic "alien trader" banner.** The shared site footer (home page and every information page) gains a full-bleed band between the documents row and the credits: an original illustrated scene of a slender grey alien, seen from behind, at a desk facing six monitors in two rows. The Openfund mark glows on the chair back, with mint and teal rim light. The screens show scrolling candles, a line chart, a symbol ticker (no prices), depth bars, a heat grid and one real Open Trade capture. It is decorative (`aria-hidden`) and lazy: the scene is a separate chunk loaded only near the footer, and the slot reserves its height. It animates only while visible (IntersectionObserver, `visibilitychange`; transform and opacity only), has light scroll parallax and a static reduced-motion frame, stays a dark band in the light theme, and uses a 4:5 focal crop on phones. The room layer can be swapped for raster artwork through one asset path ([docs](docs/website/FOOTER_BANNER.md)). New `e2e/test-footer-banner.cjs` (16 checks) runs in CI.
- **Home hero card: an animated trader journey.** The hero account card on the home page now loops through an evaluation (the sparkline draws in behind a moving head between the profit-target and maximum-loss lines), reaching the target, a verification flip to a "Clear rules" face (profit target, daily loss limit, trader reward share), and a funded state with a brushed-metal sheen and an orbiting highlight, then resets. It keeps the "Concept illustration" label and the OpenFi wordmark, uses only transform/opacity animations driven by `features/home/heroJourney.ts`, starts 300 ms after `load` so it does not delay LCP, pauses off screen (IntersectionObserver) and in background tabs (`visibilitychange`), tilts with the pointer on desktop, adds a light particle layer only at desktop widths, and shows a static Funded frame under reduced motion. All copy reuses existing dictionary entries in five locales. Bug fixed: the hero heading, intro, actions and micro-copy faded in from opacity 0 (and blur), which hid the LCP text; they now slide in by transform only and paint at full opacity. New `e2e/test-hero-journey.cjs` (7 checks) runs in CI.
- **Header mega menu.** The Economy and Resources menus open a wide glass panel under the header (fade-and-drop entrance, soft page scrim): a grid of tiles, each with an original line icon, a title and a one-line description, and a featured banner per group — a mini council chamber linking to the council proposals, and the Open Trade desktop downloads. Resources is grouped into Learn (Learn, Glossary, FAQ), Product (Applications, Tools, Roadmap, Developer docs) and Company (About, Contact, Certificate verification). On desktop it opens on hover after a short intent delay, on click and from the keyboard (arrows, Escape back to the trigger, correct `aria-expanded`); compact layouts use the drawer with an accordion per group, two-column icon tiles and a compact banner card; the terminal menu uses the same tiles. One data model drives all three. Descriptions and icons are bundled with fallbacks and editable in Directus `navigation_items` (new `icon` field); banner copy is in the editable interface registry. New `npm run test:browser:mega-menu` (12 checks, in CI).
- **Developer documentation page and merge rule.** New `/:locale/developers` page (Resources menu): quick start, monorepo structure, architecture, environment and deployment, testing and CI, releases, editorial and CMS rules, typography, contributor and agent rules, and a dated developer changelog, each linked to its source file on GitHub, with a sticky section index (collapsible on narrow screens), search, readable code blocks with copy buttons, and last-verified commit and date. Source of truth: `docs/developer-portal/` (English) plus fully written Persian; Arabic, Russian and Chinese show the English text until an editor publishes a reviewed translation. Directus collection `developer_docs` (published-only public read) with an idempotent seed that never overwrites editor values, and a bundled fallback when Directus is down. New merge rule in `AGENTS.md`, `CONTRIBUTING.md` and the PR template, enforced by `scripts/docs/check-docs-impact.mjs`: changes to routes, the backend API, schema, `render.yaml`/environment, package scripts, CI, releases or `apps/open-trade` update `docs/developer-portal/` unless the description declares `Developer-docs: none — <reason>`. New `npm run test:browser:developers` (21 checks, in CI).
- **Governance hero: council chamber illustration.** The Governance page hero shows an animated, clearly labelled illustration beside the text (below it on narrow screens): a hemicycle of exactly ten council seats seen slightly from above with a central rostrum; an illustrative proposal card appears, seats light up one by one (mint approve, coral reject, grey abstain), a tally counts up and a quorum bar fills toward 7, then an Approved or Rejected stamp holds and the next illustrative proposal begins. Seats, quorum (7 participating) and the approval threshold (6 of 10) come from the council rules, abstaining counts as participation, and a unit test checks every illustrative cycle against `evaluateSession()`. It is `aria-hidden` with a visually hidden description, runs only on screen, and shows a static result frame for reduced motion. `Hero` gains an optional `visual` slot; other information pages are unchanged. Drafted ar, ru and zh-CN entries for its seven strings (flagged for native review). New `e2e/test-council-chamber.cjs` (11 checks, in CI).
- **Checkout: model banners and the challenge's conditions.** `GET /purchases/plans` now returns each plan's public `rules`, a whitelisted projection of the evaluation engine's normalized rules (no prices), with backend tests. The checkout shows one animated SVG banner per model inside the existing radio inputs (Standard: a two-step staircase with both phase targets; One-phase: one rising line to its target; Instant: a pulse straight to the funded node), with an animated mint border on the selected model. A conditions panel shows each rule as a percentage and its dollar amount for the selected size (for example "Daily loss 5% = $500"), computed from the server's rules; a collapsible "More conditions" section lists reward cycles, consistency and the news and holding rules with a link to the Rulebook, and notes when the server's catalog version is newer than the page. The lower daily-loss option appears only when the server offers it with a price (none does today). The order summary is restyled as an account ticket. URL-driven selection, coupons, quotes and payment steps are unchanged. New `e2e/test-checkout-rules.cjs` (14 checks, in CI) asserts every condition equals the server rules times the selected size.
- **Language selector: globe and listbox, politically neutral.** The selector is a wireframe globe with the current language code; it opens a panel listing each language with a representative script glyph, its name in its own script and in the current interface language (from the browser's `Intl.DisplayNames`), a check on the active language and an RTL/LTR badge. Hovering or focusing an option turns the globe to the broad region where the language is widely spoken, shown as a soft glow; there are no flags or borders. Full keyboard support with `listbox`/`option` semantics (arrows, Home/End, Enter, Escape back to the button, type-ahead); a bottom sheet with 52 px rows on phones. The legacy terminal and portfolio toggles use the same globe face. Browser tests now choose languages through the panel (`e2e/helpers/language.cjs`); new `npm run test:browser:language-select` (12 checks, in CI).
- **Contact page: two-column layout and fixes.** A compact hero with a message-routing animation (a light pulse travels from the centre node to the support, legal, technical and community nodes; the chosen team stays lit). From 1024 px the form sits in the main column with the team selectors, Telegram card and safety notice beside it, which removes the orphan Telegram card; mobile stacks safety, teams, form, Telegram. Team selectors stay synced with the form's department select. Fields are clearly visible with a mint focus glow and a required-fields progress bar; a successful request shows an envelope animation and types out the reference. The "email not published yet" line is hidden while the CMS address is empty, choosing a team scrolls the form title below the sticky header, unpublished Quick-help links (terms, privacy, refund) are hidden, the map spans the full width with the address card over it, and Quick help is a grid of icon tiles. New `npm run test:browser:contact` (20 checks, in CI).
- **Open Trade 0.0.4 downloads on the Applications page.** The page now links the five installers of the published pre-release `open-trade-v0.0.4` (unsigned experimental beta: macOS Apple Silicon and Intel, Windows x64, Linux AppImage and .deb). Every file's SHA-256 was recomputed from the downloaded file and matched GitHub's asset digest; `builds.json` and `releases.json` record the real hashes, sizes, CI run and tag, and pass the unchanged `validatedRelease()`. Each platform card has a primary button per file ("Download for macOS (Apple Silicon)"), a collapsed "Details and SHA-256 check" section with a copy-hash button, its own unsigned-build instruction (Gatekeeper, SmartScreen, `chmod +x`) and highlights the visitor's detected system. New [install guide](docs/releases/OPEN_TRADE_INSTALL.md). The window frames around the 0.0.2 captures keep the capture version. The release gate's `open-trade-releases` test now asserts that `releases.json` is exactly the generator output for `open-trade-v0.0.4` (it previously required an empty list until a release was published); the generator now links the install guide and records the plain version number.
- **Applications page: motion, step tabs and real captures.** The hero shows the real Open Trade window floating with a gentle perspective tilt, pointer and scroll parallax, a mint under-glow and a floor reflection; the hero text is no longer faded in, so it paints immediately. Capture sequences are driven by step tabs (real buttons with tablist semantics, progress bars, click or arrow keys to jump, auto-advance pauses briefly) and switch frames with clip-path wipes that follow how the layout splits; the per-frame keyframe window that left a blank gap every cycle in the three-frame sequence is gone, and the near-empty start screen is no longer its first frame. A depth scene layers three real windows; the Web Terminal card shows a slowly panning real capture of the web terminal; platform cards get original line glyphs, a hover glow and a check beside each SHA-256 from the CI build record. New `npm run test:browser:applications` (30 checks, in CI).
- **Wallet showcase: seamless full-bleed loop with a scanner beam.** The Challenges page showcase no longer runs out and jumps: its strip is anchored left-to-right (only the cards are RTL), spans the full viewport, and holds as many copies as needed for one copy to exceed the viewport plus a card, re-measured on resize and locale changes; one linear animation moves it by exactly one copy. A fixed mint scanner beam sits at the centre; cards are clipped to the entry side and dissolve into a deterministic monospace data rendition of the same demo card on the other side (RTL enters from the right, LTR mirrors). It pauses only while one card is hovered or the strip has keyboard focus (arrows step one card), uses a lighter 9% edge fade without blur, drops the data layer below 768 px, and stays a static scrollable row for reduced motion. Demo labels and disclaimer are unchanged.
- **Wordmark "OpenFi".** The text wordmark beside the logo mark now reads "OpenFi" in the site header, footer, home hero and challenge cards, legacy terminal and portfolio headers, the React terminal header and menu, the site navigation drawer and the share-P&L card. One source of truth (`apps/web-react/src/brand/wordmark.ts`, `BrandWordmark`) feeds React and, through a template token, the legacy HTML; the share card reads the injected value. The "A CLEARER WAY FORWARD" caption is re-balanced to the shorter word at every breakpoint, the wordmark is never case-transformed, and brand links are named "OpenFi". The logo mark, company-name copy, page titles, legal text and certificates are unchanged; the frozen `dist/` snapshot is not regenerated by any build and keeps its old wordmark.
- **Complete, graphical README built from data, with a merge rule.** The README returns to a complete front page — banner, an icon on each of 18 sections, product cards, stats, features, languages and regions, lifecycle, repository map, technology badges, roadmap timeline and documentation map — generated from `docs/readme/*.json` by `npm run docs:write` into `docs/assets/readme/`. The [README contract](docs/development/README_STRUCTURE.md) replaces size budgets with minimums (banner, badges, at least 60 images, content in every section) and fails CI when the README or its graphics drift from the data or the repository map misses a directory. New docs-impact gate (`scripts/docs/check-docs-impact.mjs`, in the required `Web (React + Vite)` job): a pull request that changes product code, screenshots, infrastructure or README data must update the matching record, or declare `Docs-impact: none — <reason>`. The rule is written into `AGENTS.md`, `CLAUDE.md`, `CONTRIBUTING.md` and the PR template.
- **Dastkhat is the only Persian face, project-wide (v0.9.0 candidate).** One shared `@font-face` file (`apps/web-react/public/assets/fonts/dastkhat/dastkhat.css`: Dastkhat, Dastkhat Arabic, Dastkhat FaNum, v1.210, SIL OFL 1.1) is loaded by the legacy pages, terminal iframe, React app, Open Trade, Backstage and the `dist/` snapshot; every other Persian `@font-face` is gone. `dist/` moves from Irancell/Openfund Persian to Dastkhat; the certificate canvas face is renamed `Dastkhat Certificate`. All 50 Irancell and renamed-Irancell files and the standalone Vazirmatn copies are deleted, which resolves the Irancell provenance blocker by removal. The brandbook is rebuilt from its `build.py`, and the Persian investor documents and PDFs are regenerated with Dastkhat. Ubuntu remains the general/Latin face.
- **Repository de-mess and README restructure.** The README is a 13-section, ≤350-line entry point; deep detail moves verbatim to the [platform tour](docs/product/PLATFORM_TOUR.md), [business model in detail](docs/economy/BUSINESS_DETAIL.md) and [platform reference](docs/architecture/PLATFORM_REFERENCE.md). One curated gallery is generated from `docs/assets/gallery/gallery.json`; the four dated galleries and superseded review snapshots (v0.4.1, v0.6.5, release 0.6.5/0.6.6) move to `docs/reviews/_archive/`. New retired registry ([RETIRED.md](docs/development/RETIRED.md) from `RETIRED.json`).
- **Permanent gates in `npm run docs:check` (CI, every commit).** `check-readme.mjs` enforces the [README contract](docs/development/README_STRUCTURE.md) (exact sections, hierarchy, one responsibility per section, budgets, version freshness, single-source links, link resolution, generated blocks); `check-retired.mjs` fails while a retired item is referenced or listed as an active license; `check-fonts.mjs` allows only Ubuntu and Dastkhat faces and rejects any retired font file or reference, including inside archives, Office documents and PDFs. 24 gate regression tests.

- Restore the complete business README structure, detailed product/operations/economy/security tables, architecture diagram and every original image after the earlier update condensed them. Expand terminal/journal, three Pine indicators, Footprint, Heatmap/Radar, all ten tools, learning, desktop, funded/IB/treasury, Backstage/CMS, repository map and test coverage. Preserve current factual corrections, expand the labelled historical bilingual gallery and record fresh screenshot gaps.

- Refresh the project README with v0.8.0 payment release scope, merged desktop 0.0.3 and indicator work, dated 2026-11-20 gallery captures, current Dastkhat typography and explicit licensing boundaries. Correct stale source states in the canonical register while preserving dated operational observations. Record retained legacy font files; no license grant or binary removal.

- **Open Trade 0.0.4 (desktop, internal unsigned build)** ([release notes](docs/releases/open-trade-0.0.4.md)).
  - Faster workspace: coalesced price ticks, memoised charts, overlays re-drawn only when a level moves, and pointer drags that no longer re-render the app.
  - Quick Trade opens top-right; the trading panel opens, resizes and closes by dragging its grip.
  - Liquid-glass title bar, side rail, watchlist and trading panel over macOS vibrancy / Windows 11 acrylic; in-app title bar with native window controls on Windows and Linux.
  - Openfund chart mark on every chart, a new app icon, and branded macOS DMG and Windows installer pages.

- **Open Trade 0.0.3 (desktop, internal unsigned builds; not published)** ([release notes](docs/releases/open-trade-0.0.3.md), [owner setup](docs/releases/OPEN_TRADE_0.0.3_OWNER_SETUP.md), [delivery](docs/reviews/open-trade-0.0.3/DELIVERY.md)).
  - Prop and read-only Perpetual (Gains) accounts in one wallet session, with product switching that stops the other product's stream and keeps per-product chart layouts.
  - Five-locale desktop UI using the web dictionaries; desktop-only ar/ru/zh-CN strings are drafts pending review.
  - Wallet sign-in errors localized; failed sign-ins disconnect the pairing; address change or wallet disconnect signs out.
  - Packaged builds accept only canonical regional backends; 4 MiB response limit; allowlisted external links; GitHub-Release update notification (no auto-install).
  - Signed `beta`/`stable` packaging with macOS notarization and Windows Artifact Signing or certificate, verified on the building runner; unsigned builds are named `internal-unsigned`. CI covers macOS arm64, macOS x64, Windows x64 and Linux x64.

- **Openfund Pine indicators: optimization, dashboard removal and lookahead fixes** ([ADR 0048](docs/decisions/0048-pine-indicator-optimization-and-provenance.md), [report](docs/reviews/pine-optimization/README.md)).
  - Open Algo V5: the SMRT Algo dashboard, its three settings and its five higher-timeframe requests are removed (76 inputs). Saved workspaces with the old settings load normally; the keys are dropped. Disabled overlays no longer compute. Initial calculation is 63–67% faster, with identical chart output.
  - Price Action Concepts: previous day/week/month levels now use the last completed period and stay fixed while the current one develops. Trendline Liquidity no longer stops the indicator when the multi-timeframe order blocks are on. Order-block drawings are rebuilt only when visible, and default secondary requests fall from 7 to 3. Initial calculation is 48–72% faster.
  - Smart Money Concepts: higher-timeframe fair value gaps are confirmed when their third candle closes, instead of reading that candle's final high/low early. Initial calculation is 7–15% faster.
  - New deterministic benchmark (`npm run bench:charts`), differential and live harnesses, and 29 configuration snapshots in `npm run test:charts`.
  - Indicator licensing is unchanged and still unresolved ([details](docs/legal/LICENSING.md#pine-indicator-sources)).

- **Perpetual Gains read-only readiness** ([ADR 0047](docs/decisions/0047-perpetual-gains-read-only-readiness.md)).
  - The Gains account snapshot now states its network, its read-only capabilities, the source of each field and its freshness (`fresh`, `stale` or `inconsistent`). A cached read keeps its original fetch time.
  - Malformed provider data returns `502 gains_schema_changed` instead of a 500. Timeouts are reported separately as `504 gains_timeout`.
  - Unset TP/SL is shown as unavailable instead of `0`. Pending orders show their Gains order type. Transaction links are built only from valid hashes.
  - Terminal pages name the product: "Openfund Prop — Simulated evaluation" or "Openfund Perpetual — Gains account view". Perpetual pages show the source, the network, a read-only badge and the feed state, and label a kept snapshot as outdated.
  - The Perpetual trade workspace no longer calls itself a practice account.
  - New tests: deterministic backend scenarios and a browser acceptance suite (`npm run test:browser:perpetual`).
  - Live execution remains disabled. The Prop backend, engine and ledger are unchanged. **This is not the requested Gains trading product.** The draft [execution RFC](docs/architecture/PERPETUAL_EXECUTION_RFC.md) states what that product requires.
  - The responsive matrix no longer depends on third parties. Gains REST/WS data comes from documented fixtures (`e2e/helpers/market-fixtures.cjs`), and other external origins are blocked. Live account endpoints are checked separately and non-blocking (`npm run check:gains-account-live`, Upstream watch).
  - Isolated Perpetual UI simulation (test-only, Playwright-injected, visible banner, no writes), product-isolation import-graph tests, and axe scans of signed-in Perpetual pages. History-row links now meet the 24 px target size.
  - [Gains integration readiness report](docs/reviews/gains-integration/READINESS.md): gap analysis, Terms of Service and compliance assessment, threat model, test evidence, blockers with owners. Verdict: the read-only integration is ready for review; live trading is not authorized.
  - Release status reconciled: v0.8.0 is recorded as the latest official release, and GLOBAL Web/API is verified on 0.8.0 (`/version`, 2026-11-20). The status self-tests now follow the recorded release instead of hard-coding v0.7.0.


## v0.8.0 — 2026-11-20

- **Responsive launch matrix (workstreams D/E/F)** — new
  `e2e/test-responsive-matrix.cjs` covers the built web app at ten widths
  (320-1920 px), five locales (fa and ar RTL; en, ru and zh-CN LTR), both
  themes, the eight public routes and the terminal routes. It checks overflow,
  clipped controls, drawer side and closing, console errors and axe
  serious/critical violations. It runs in CI as the three-shard
  `Responsive matrix` job. Fixes for what it found:
  - `/transparency` no longer crashes with a route error when the backend
    returns a 2xx without JSON; the shared `useRemote` hook shows the
    unavailable state.
  - Whitepaper chart-data tables no longer widen phones to 680 px: unwrapped
    tables on information pages opt out of the legacy `min-width:680px` table
    rule. Whitepaper and transparency data tables use the new shared
    `TableScroll` region, which is focusable for keyboard scrolling.
  - Challenge and market filter tabs no longer cut their labels at 320-768 px:
    the shared strip rule stops buttons shrinking below their text.
  - Market cards wrap their head row instead of overflowing at 320 px (Russian).
  - The terminal's compact wordmark and menu label are visually hidden instead
    of `display:none`, so the brand link and the menu button keep accessible
    names.
  - Accessible names now match visible text (WCAG 2.5.3): the public header
    brand, the GitHub row and the market cards.
  - Fixed the challenge size group role, the unavailable-catalog notice inside
    `<dl>`, and keyboard focus for the ticker, wallet showcase and market list
    scroll regions.
  - Fixed light-theme contrast for table headers, empty and error states, the
    landing caption and the whitepaper chapter and contents numbers.
- **Journey acceptance (workstream H).** New browser suite
  `npm run test:browser:journeys` covers expired sessions, the SIWE
  chain id, daily- and maximum-loss failures, the minimum-trading-days gate,
  inbox notifications, and localized responsive checkout with order recovery.
  It runs in CI and in the release gates. The existing browser security suite
  now runs in CI. Fix: deep routes returned 404 when the server ran from a
  checkout under a dot directory. See the
  [report](docs/reviews/journey-acceptance-2026-11/REPORT.md).
- **Regional routing gates (ADR 0043, workstream B).** A read-only
  `scripts/ops/geo-redirect-readiness.mjs` reads `/version`,
  `/runtime-config.js`, `/runtime/ingress` and `/ready` of both regions and
  reports each gate for the IRAN geographic redirect as pass, fail or
  owner-approval-required; it never reports "ready" and changes nothing. A
  new host-matrix test covers all eight website hosts: canonical 301s with
  path and query, machine paths never redirected, the reversible region
  cookie, no redirect loops, and only a trusted IR country qualifying. The
  Liara IP database lookup now covers IPv6. The redirect stays disabled.

- **Dastkhat is the Persian UI font** (#161; merged, not yet released). Dastkhat and Dastkhat Arabic (SIL OFL
  1.1, by Dastyar) are self-hosted as unmodified variable WOFF2 files, pinned
  at upstream commit `ac5b01542f36` (font version 1.210) with the OFL text,
  upstream notices and SHA-256 hashes in
  `apps/web-react/public/assets/fonts/dastkhat/`. New design-system tokens
  (`--ds-font-persian`, `-arabic`, `-latin`, `-cjk`, `-numeric`) replace the
  Irancell, Openfund Persian, Vazirmatn and Tahoma-first defaults on the site,
  the legacy pages, the terminal iframe, Backstage, certificate exports, the
  share card, the chart theme and the Open Trade desktop package. Arabic uses
  Dastkhat Arabic for letters with Ubuntu digits. Latin, Cyrillic and CJK
  fallbacks are unchanged. Technical numbers stay isolated LTR with tabular
  Latin digits; the font no longer turns ASCII digits into Persian digits.
  Checked by `apps/web-react/test/typography.test.mjs` and the browser test
  `e2e/test-typography.mjs` (rendered font, font requests, CSP).

- **Deterministic CI for two flaky browser suites** — the Market Heatmap and
  Trade Radar suite now runs on fixed `/radar/*` fixtures and a fixed page
  clock, with empty and unavailable states covered. The real Hyperliquid
  feed check is a separate, non-blocking step. The controlled-challenge suite
  uses a test-mode conduct clock (`POST /internal/test-clock`,
  `SIM_TEST_CLOCK`; only with `SIM_TEST_MODE=1` and a test database) and
  asserts the daily close window, the weekend and the summer/winter close
  hour. Production keeps the real clock and unchanged rules.

- **Geo-IP first-visit language now applies to returning visitors (ADR 0043
  amendment).** The site, terminal and landing shells saved every displayed
  locale as the visitor's preference, so a stale value (including the pre-0.7
  Persian default) always beat the country default. Only the language
  selector now records an explicit choice (`of-language-choice`); the static
  document default is English/LTR. A new test runs the real pre-paint script
  across the country matrix and storage cases. Not released or deployed.

- **Security remediation (November 2026 follow-up)** — the
  [remediation report](docs/security/SECURITY-REMEDIATION-2026-11.md). Merged,
  not released or deployed.
  - Directus gets its own least-privilege PostgreSQL role, with a
    table-by-table policy, `scripts/ops/db-roles.mjs plan|apply|verify`, a
    migration guard against foreign-owned backend tables, an optional DML-only
    runtime role (`MIGRATION_DATABASE_URL`) and a dedicated `openfund-cms`
    connection secret (OF-2026-11-12, #149). Data Studio shows challenge,
    account, position and user status as read-only; user suspension stays in
    Backstage Operations.
  - Directus 11.17.4 runs with verified compensating controls: response cache
    off, an explicit file-import deny list including `0.0.0.0`, and image/PDF-
    only uploads (OF-2026-11-11, #151). The 12.x upgrade still waits for a
    licence.
  - The IRAN edge image moves to nginx 1.31.7 mainline slim, pinned by digest,
    with 0 Critical/High in the built image and a blocking Trivy gate
    (OF-2026-11-20, #150).
  - `uuid` (web) and `minimatch` (desktop build) advisories are fixed, and CI
    now enforces the dormant protocol package's activation block (#152).
  - Rate limits and audit logs use the visitor IP behind Cloudflare instead of
    the Cloudflare edge address; the Blueprint forbids API autoscaling (#153).
  - New `Security scans` workflow (actionlint, zizmor, Semgrep, Trivy, ZAP
    baseline, OSV-Scanner, SBOM) and a CycloneDX SBOM attached to every
    release (#154).

- **Security assessment (November 2026)** — the first published
  [security self-assessment](docs/security/SECURITY-AUDIT-2026-11.md), with a
  [test matrix](docs/security/SECURITY-TEST-MATRIX.md) and a
  [remediation plan](docs/security/SECURITY-REMEDIATION-PLAN.md). Not
  released or deployed.
  - The backend deletes expired SIWE nonces and sessions every hour.
  - The test-only internal-seam token check returns 401, not 500, for a
    token of any length, and accepts `Authorization: Bearer`.
  - A malformed chart-workspace scope returns 400 instead of 500.
  - CI gains a blocking production-dependency gate for the backend and
    Backstage (`audit-production`).
  - **Payments:** a DePay-attested payment signed by a wallet other than the
    order owner's is held for operator review instead of provisioning
    automatically. `DEPAY_ATTESTED_ANY_PAYER=true` restores the previous
    behaviour (OF-2026-11-05).
  - Malformed ids, NUL bytes and negative paging values return 4xx instead
    of 500. A `Permissions-Policy` header is set. Exception text in the
    terminal chart overlay is escaped. Referral codes are drawn without
    modulo bias.
  - The web app overrides `ws` 8.x to 8.23.0 (wallet SDK transitive
    advisory).
  - New security suites: `test:pentest` (15 HTTP penetration checks),
    financial invariants in `test:security`, and `test:browser:security`.
  - The report, now with a [penetration test](docs/security/PENETRATION-TEST-2026-11.md)
    document, records three open High findings (Directus advisories, the
    database credential Directus shares with the API, and the IRAN edge base
    image) and a **NOT READY** decision for real customer funds.
- **CI supply chain (security audit 2026-11, OF-2026-11-07)** — GitHub
  Actions are pinned to commit SHAs (the commits their current tags point
  to), checkouts no longer persist the job token except in the two
  workflows that push proposal branches, and the image publish step reads
  step outputs from `env`. No workflow behaviour changes.

- **Openfund Pay** — first-party, provider-independent checkout and payment
  ledger ([ADR 0046](docs/decisions/0046-openfund-pay.md),
  [guide](docs/payments/OPENFUND_PAY.md)). Not released or deployed.
  - **Pay with Wallet** (primary): the server freezes a payment intent
    (approved stablecoin, treasury, exact base units of the remaining
    balance). The connected wallet signs one ERC-20 `transfer` on any
    configured network, and the hash is recorded before verification.
    Sign-in stays Arbitrum-only, and the signer must be the signed-in wallet.
  - **Partial payments and overpayments:** a verified amount below the order
    total is recorded as *Partially Paid — Remaining X*. Further transactions
    (any method or network) complete it, and the challenge activates exactly
    once. Any excess becomes a refund liability that is never counted as
    revenue. Refunds are reviewed, approved, recorded and verified on-chain,
    never sent automatically.
  - **Treasury watcher:** finds transfers without a customer TXID, using a
    leased per-chain cursor, a rescan window for reorgs and RPC failover.
    Attribution happens only when unambiguous: by intent, by attempt, by
    Solana memo, or when the sender is the SIWE wallet of exactly one open
    order. Every other transfer waits in a Backstage review queue.
  - **Status:** a server-authoritative status with 21 codes. A rejected
    payment is no longer shown as "Verification Pending". After 15 minutes
    the page explains the delay. After 20 minutes the case escalates to
    review, and it is never auto-failed.
  - **Manual transfer:** a mandatory red Persian/English sender warning that
    must be acknowledged, and the TXID is now optional.
  - **DePay:** off for new payments by default (DePay announces shutdown on
    2026-12-31). A runtime switch in Backstage controls it. Callbacks,
    events and recovery of existing DePay payments continue.
  - **Backstage Payments workspace:** overview, investigation search, deposit
    review (associate with written proof, refund case, close), refund
    lifecycle, payment-method settings, watcher and alert metrics.
  - **Fixes:** an 18-decimal stablecoin above about $100 overflowed
    `payments.amount`. Treasury inflow totals counted a multi-transaction
    order more than once. A partially paid order could expire.
- Documentation: README and canonical status record the published v0.7.0
  release and the 2026-11-18 real-payment findings
  ([incident report](docs/payments/INCIDENT_2026-11-18.md)).

## v0.7.0 — 2026-11-18

Official release ([notes](docs/releases/openfund-0.7.0.md)). Contents:

- Terminal Heatmap and Trade Radar:
  - **Heatmap tiles:** stay readable. Small markets are grouped into proportional "+N" tiles that open at readable size, and the order holds steady during live updates.
  - **Heatmap controls:** colour is a separate metric (24h change or funding) with a selectable range. Details appear only for a selection (bottom sheet on phones), with a hover tooltip and symbol search.
  - **Trade Radar:** compact table, a fading highlight for new trades, a stable scroll position, wallet copy, and labelled cards on phones.

- Challenges page: an animated row of sample wallet cards after Market Pulse.
  It shows shortened addresses, identicons and demo returns, risk and
  activity from a fixed seed, every card is labelled demo, and a disclaimer
  says they are not Openfund traders or verified results. It uses a CSS-only
  seamless loop with depth, edge falloff, a breathing mint glow and drifting
  figures, runs only while visible and is static for reduced motion
  ([design](docs/marketing/WALLET_SHOWCASE.md)).

- Marketing: promotional popups and announcement bars, managed in Backstage
  (Marketing) and published without a deploy, on one Directus model with
  separate behavior and anonymous counters ([ADR 0045](docs/decisions/0045-campaigns-and-announcements.md)).
  Popups wait for visible time, cap at one per session, skip checkout and
  trading pages, and are accessible modals. A campaign with a coupon appears
  only while that coupon is valid, and its checkout link carries the code.
  The long all-locale Iran notice is replaced by a short Persian-only bar
  linking to https://openfi.live/.

- Documentation: one canonical status source (`docs/status/status.json`,
  rendered to `docs/status/README.md` and the README summary) records the
  release and, separately for GLOBAL and IRAN, what is deployed, enabled,
  verified and owner-accepted, each with a timestamp and evidence.
  `npm run docs:check` now fails when a released version is still labelled
  Unreleased, a current document contradicts the recorded state, or an old
  operational snapshot is not marked Historical. Stale statements were
  corrected: GLOBAL purchases are enabled (no real purchase recorded yet),
  v0.6.5 is deployed and IRAN runs on Liara.

- Coupons: Backstage creates a coupon and activates it in one step, generates
  codes, picks eligible models and sizes from the plan catalog, and reports
  the exact outcome. A date-only expiry now lasts the whole UTC day. A 100%
  coupon needs a usage cap before it can be active. Checkout keeps the coupon
  in the URL (campaign links, reload, size changes) and no longer creates a
  full-price order when a typed code was not applied.

- Equity sampling locks the account before ownership checks and skips a
  concurrent deletion. The Challenges language selector keeps the route,
  document locale and community portal in sync across repeated changes.
  A deterministic two-session PostgreSQL test reproduces the former deadlock
  with the pre-fix statement and proves both interleavings of sampling and
  account deletion now complete, with ownership fencing unchanged.

- Release orchestration: an official release now deploys GLOBAL Backstage at
  the same commit as the Web/API and verifies it (`/health` reports the
  commit). The deploy refuses to start unless auto-deploy is off on both
  Render services. `scripts/release/regions-status.mjs` reports commit or
  version skew across both regions. Root cause of the 2026-11-17 split:
  dashboard auto-deploy built `cd057fa` before its release gates finished;
  Backstage went live without a gate.
- Live funding: a concurrency test proves that three settlement workers pay
  each record exactly once (a deliberately broken claim is caught).
- Canonical domains and Geo-IP language (ADR 0043): `openfi.cloud` (GLOBAL)
  and `openfi.live` (IRAN) are canonical; aliases answer 301 with path and
  query (Cloudflare rules for GLOBAL, applied; application redirect for the
  `iran.*` hosts). First visits get a default language from the visitor's
  Cloudflare country (IR fa, RU ru, CN zh-CN, Arab League ar, others en)
  instead of Persian for everyone; the URL and a saved choice always win.
  Cloudflare zones now use Full (strict), TLS 1.2+ and Always Use HTTPS. The
  Iran web app runs market data so orders there are no longer refused as
  stale; a two-engine race test proves exactly-once closes. Backstage shows
  both regions. The IR geographic redirect exists disabled behind gates;
  cross-region forwarding is proposed in ADR 0044.
- Iran runtime deploy: a root `.liaraignore` keeps `liara deploy` from
  dropping `apps/web-react/src/brand` (the root `.dockerignore` pattern
  `brand` matched it under the Liara CLI's gitignore rules); `stack.json`
  uses the live production names (`openfund-iran`, network `staging`) so the
  create-only provisioner cannot create duplicates; the worker lists
  `CMS_PUBLIC_URL`, without which it exits at boot.
- Infrastructure source of truth (ADR 0042): `stack.json` now describes
  GLOBAL, IRAN production, IRAN staging and the dormant edge with their
  GitHub environments; `npm run infra:check` (CI) and `--live` detect drift.
  Both Liara deploy workflows run a guard first: the edge can never target a
  runtime app, the runtime deploys only the manifest's provisioned apps, the
  web app before the worker, and production only an official release tag.
  Audit: `docs/reviews/liara-iran-infrastructure/AUDIT.md`.

## v0.6.5 — 2026-11-17

Release notes: [docs/releases/openfund-0.6.5.md](docs/releases/openfund-0.6.5.md).

- Fix: Render dashboard deploys of untagged `main` failed once more than
  250 commits separated it from the latest release; the candidate check now
  uses GitHub's exact compare total.
- Observability: audit-write and payment-recovery failures are counted and
  logged; `/admin/operations/metrics` reports engine-loop lag and feed
  staleness.
- Notifications: `purchase_paid` when a paid purchase provisions its
  challenge.
- Tooling: purchase-test readiness probe, backup/restore drill, engine load
  report, framing-policy boot test.
- Dependencies: `ws` 8.23.0, `express-rate-limit` 8.7.4,
  `markdownlint-cli2` 0.24.1.
- Includes the launch-completion batch below.

## Launch completion (shipped in v0.6.5; first described as candidate v0.6.0)

Release notes: [docs/releases/openfund-0.6.0.md](docs/releases/openfund-0.6.0.md).

- Release manifest runtime is derived from `render.yaml` and the backend
  engine (it claimed Node 22 and Directus 11.9.1); `engine-strict=true`.
- Post-deploy live SIWE gate and runtime verification (`/version` official
  on the tag commit, frontend manifest, CMS health).
- Backstage: partner review and commissions, finance (expenses, reserves,
  obligations, treasury refresh), unified audit trail, trader suspension,
  commercial coupon wizard, support replies and departments, notification
  records, read-only live risk board, global search, and a Content workspace
  over Directus with a live read-only preview.
- Traders get an Inbox with in-app notifications and support conversations.
- Visual editing fix: the site lets the configured CMS origin frame it.
- Additive migration: `notifications`, `notification_relay_state`, support
  thread columns. No financial table changed.

## Shipped in v0.6.5 — release archive

- Include the shared footprint runtime in release archives so the extracted
  backend can start.

## Shipped in v0.6.5 — universal visual CMS editing

- Editors can open the existing Directus 11.17.4 visual editor, click registered editorial text, and save a draft or publish it without a frontend rebuild.
- Arabic, Russian and Simplified Chinese (`zh-CN`) are selectable translation slots. They are not auto-published.
- Public pages keep the current layout and fall back to bundled copy when Directus is unavailable. Financial, trading and payment fields are not editable this way.

## Shipped in v0.6.5 — Backstage operations

- Add reward payout details and an opt-in owner control to verify and record
  finalized Arbitrum One DAI settlement evidence.
- Add a bilingual owner workspace with secure sign-in, linked operational
  directories and password-confirmed Prop decisions.
- Align the Backstage Blueprint with the existing production hostname,
  `backstage.openfi.cloud`, and document the backend release prerequisite.
- Use the trading engine's account-first lock order for reward requests and
  reversals to prevent contention from deadlocking a payout workflow.

## Shipped in v0.6.5 — controlled challenge acceptance

- Add wallet-bound Instant and Two-Step test checkout with isolated rule
  snapshots, operator review and a dedicated simulated payout settlement.

## Shipped in v0.6.5 — funded financial controls and product roadmap

- Add versioned 7-, 14-, 21-day and monthly UTC payout choices behind an owner-approved sales cutoff.
- Verify manual funded rewards against finalized Arbitrum One DAI receipts before recording payment or issuing a new payout certificate.
- Add payout discussions, operator appeals, funded IB settlement and cross-region receipt claims.
- Journal approved revenue allocations and reconcile finalized treasury transfers against on-chain balances.
- Add a shared four-quarter product roadmap to the website and whitepaper seed and clarify the prop-firm product scope in the README.

## v0.6.5 candidate notes (shipped in v0.6.5; first prepared on branch `agent/claude/v0.6.5-modernization`)

Implemented and locally verified; **not merged, not released, not deployed**.
The release tooling would currently allocate 0.6.0 after v0.5.0; publishing as
v0.6.5 needs an owner decision (see the delivery record).

- **Certificates:** three branded square designs (purchase, completion,
  payout) rendered on the existing region-aware issuance and verification
  APIs; anonymous template previews for everyone; Persian/Latin-safe canvas
  text; redesigned verification page with an explicit "unavailable" state.
- **Trade Radar** and **Market Heatmap** terminal tabs: read-only public
  Hyperliquid data behind one shared backend cache and socket (adapted from
  drkxbt/whales and drkxbt/charts, MIT).
- **Terminal copy:** the approved Persian "entry point" label is enforced over
  CMS text; owner-specified virtual order book copy with Gains/Hyperliquid
  marks; the footer shows only the Persian "live" label with source marks;
  Support opens the localized Contact page.
- **Website:** Applications page redesign with real Open Trade 0.0.2
  captures and CI build evidence (no download links); Roadmap page mirroring
  ROADMAP.md; shared design-system layer; the Persian ticker shows only the
  owner-specified "live from the market" label (also on phones); `/en`, `/ru`, `/zh-CN` keep their
  language; a phone-width overflow (670px) fixed.
- ADR 0035; third-party notices for drkxbt/whales and drkxbt/charts.
- **Website redesign:** homepage rebuilt on the shared tokens (hero, product
  cards that stack on phones, consistent CTAs, technical-horizon cards,
  aurora accents); a site-wide layer gives every information page the same
  card system, hero treatment and scroll reveals; reduced-motion safe.
- **Responsive and accessibility:** 480-load audit (9 widths in fa/en, 2 in
  ar/ru/zh-CN) — fixed hidden-table overflow on Transparency, small targets
  and 9-10px labels on Challenges, light-theme contrast below 4.5:1 on new
  pages, and 110 missing ar/ru/zh-CN strings on Governance and Contact.
- **Release tooling:** an owner-approved dispatch may choose the patch inside
  the newly allocated line (0.6.0 -> 0.6.5); tests cover skips, reuse and
  out-of-line versions.
- **Open Trade 0.0.2:** CI installers verified (SHA-256, metadata, macOS
  launch); publication pack and download-manifest generator prepared; no
  release published.
- **README** redesigned with current captures, regional architecture, verified
  versions and status categories; licence decision addendum for desktop
  distribution.

## Shipped in v0.6.5 — Open Trade desktop beta

- Add an isolated Electron desktop companion, shared Vela chart integration and
  internal cross-platform packaging. Real-wallet acceptance, signing and public
  distribution remain pending; see `apps/open-trade/ACCEPTANCE.md`.

## Earlier changes (shipped by v0.6.5)

- Independent Iran regional runtime and regional synchronization (branch
  `infra/iran-regional-authority`, [ADR 0033](docs/decisions/0033-regional-authority-and-synchronization.md);
  **not deployed, not merged**). A database-enforced single home region per
  trading account (ownership fence with epochs, quarantine on conflicting
  claims, explicit two-sided handoff); a trigger-written transactional outbox,
  signed HTTPS delivery, an ordered idempotent inbox and read models of the
  other region; initial state transfer; checkpoint reconciliation that gates
  reopening after an outage; an operator API (`/admin/regional`); `/ready`;
  the Liara image, desired-state manifest, create-only provisioning tool and
  a gated deploy workflow. Render is unchanged until sync is configured and
  enabled. Tested with two real regions, fault injection and a simulated
  120-day backlog. Not implemented: purchases in IRAN, an operations UI.
- Iran access notice: lists all three Iran addresses (`iran.openfund.cloud`,
  `iran.openfi.cloud`, `openfi.live`) in every locale, with wording driven by
  the verified serving region and mode; replaces the single-address proxy copy.
- Same-origin `/cms` content path with last-known-good snapshots: the Iran
  runtime reads published content through its own backend and keeps serving
  it while the CMS is unreachable; GLOBAL uses it as a fallback. Certificates
  (#118) are region-aware and verifiable across regions.

- Keep public navigation above checkout content, add an Applications destination,
  and improve the localized purchase history and checkout entry point.
- Add direct chart controls for creating, moving and independently removing
  position protection. Show estimated gross profit or loss during dragging.
- Add an interface content registry and an editing workflow through Directus.
- Add certificates for eligible purchase, approved completion and recorded
  payout events, with public verification, QR codes, and PDF and PNG downloads.
- SIWE: `ALLOWED_DOMAINS` gains `iran.openfund.cloud` (Iran edge on Liara,
  [ADR 0031](docs/decisions/0031-iran-edge-on-liara.md)); the Blueprint
  validator now requires exactly the four hosts. Takes effect only after an
  approved Blueprint sync. **Not deployed.**

- Iran edge on Liara (branch `infra/liara-iran-mirror`,
  [ADR 0031](docs/decisions/0031-iran-edge-on-liara.md); **not deployed**):
  a stateless nginx reverse proxy for `iran.openfund.cloud`. It is not an
  independent Iranian deployment: it serves the exact release Render serves,
  caches hashed assets, blocks operator and DePay server routes, and runs no
  backend, database or secret in Iran. Manual, reviewer-gated deploys go to
  a staging Liara app first; production requires verified staging evidence for
  the same commit. The backend can accept the visitor IP from the edge with an
  opt-in shared key (`EDGE_CLIENT_IP_KEY`), so per-IP rate limits and audit
  logs are not collapsed onto one address. Country routing is prepared but
  disabled. The Persian Iran notice no longer promises access during an
  international cutoff or domestic market data. Owner guide in Persian:
  `docs/deployment/LIARA_IRAN_SETUP.md`.

- Owner decisions D1–D8 (branch `agent/claude/launch-readiness`, **not
  deployed**): per-model reward cycles chosen once; 30-day inactivity;
  Instant open-risk, trade-idea, profitable-day, news and weekend rules;
  on-demand strike system; funded auto-close and news deductions; fee refund
  on the fourth paid Standard reward; Openfund leverage ceilings for new
  challenges; daily-loss variants sold only when priced. Paid plans are not
  sold until a licensed economic calendar is imported. Fixed: challenges
  started without a frozen snapshot were provisioned from empty rules.
  Draft Terms, Privacy and Refund policies prepared for legal review.

- Launch readiness (branch `agent/claude/launch-readiness`,
  [ADR 0029](docs/decisions/0029-reward-lifecycle-and-support-queue.md),
  [report](docs/reviews/launch-readiness-2026-11-13/REPORT.md); **not deployed**):
  server-computed reward requests on funded accounts enforce the published
  split, first-payout wait, minimum request, consistency score, profitable days,
  monthly cycle and fourth-reward fee refund (the free-amount withdrawal request
  is removed); a final evaluation pass now goes to operator review, and an
  approval creates exactly one funded-demo account; rules snapshots move to
  version 2 (payout terms frozen; older snapshots untouched). New About Us and
  Contact Us pages in all five locales with a working support form stored in
  `support_messages` and handled in Directus by a new `Support Agent` role.
  The terminal support link no longer points to an unverified mailbox.

- Checkout, campaign, chart and trading completion (branch `agent/claude/checkout-campaign-chart-trading`, not deployed;
  [ADR 0028](docs/decisions/0028-manual-payment-treasury-networks-campaign-chart-english-lotage.md)):
  **Manual Payment** next to Pay with DePay on the same order, verified on-chain
  by the existing verifier (EVM: signed by the sign-in wallet; Solana: order id
  in an SPL Memo), with Verification Pending / Payment Failed / Activation
  statuses, rate limiting and two race fixes (`tx_already_used`,
  `order_already_paid`); Openfund Treasury wallets per network on the
  transparency page; a fa/en sales-campaign landing; the Vela chart layer is
  English and LTR in every locale; SL/TP can be created by dragging from the
  entry line; Lotage sizing for USD-quoted forex, gold, silver and WTI; "Buy
  Challenge" CTAs on the Home Prop card and the connected-wallet card; "Entry Price" terminology (Persian
  label "entry point"). No engine, PnL, drawdown, margin, price-feed
  or DePay-signature change.
- DePay checkout activation fixes (branch `agent/claude/depay-checkout-activation`,
  **not deployed**): the DePay endpoints also answer at
  `/api/payments/depay/{config,configuration,callback,events}`, the URLs the
  production DePay integration calls (it received 404, so the widget could
  never load a configuration); DePay-attested payments from smart-contract
  wallets are verified through router or reported-payer Transfer logs; the
  server logs why payments are disabled at startup and why a DePay request
  was refused; the checkout shows DePay widget errors. Owner procedure with
  verified USDC and DePayRouterV3 addresses:
  [Owner setup](docs/payments/OWNER_SETUP.md).
- Capacity optimization (branch `agent/claude/capacity-optimization`,
  [ADR 0027](docs/decisions/0027-trading-stream-fan-out-and-engine-loop-isolation.md),
  [report](docs/reviews/capacity-2026-11-13/REPORT.md); **not deployed**):
  `/trading/stream` computes one fresh state per account per push for all of
  its tabs and reacts only to that account's changes; `last_seen` is written at
  most once per minute; the engine loop samples equity without a full state
  read, on its own small connection pool, and equity samples are written in one
  statement with provable no-op writes skipped; shutdown waits for the running
  engine pass and ends streams. No rule, formula, rounding or API shape changed;
  an equivalence check against `main` gives identical financial state. Measured
  locally: stable concurrency A (100 + 200) → C (500 + 1,000), SL/TP p95 at C
  28.3 s → 1.7 s. The 1,500 + 2,000 target is not reached.

- Challenge checkout and DePay activation (branch `agent/claude/depay-checkout-chart-ux`,
  [ADR 0026](docs/decisions/0026-dedicated-checkout-vendored-depay-widget-and-chart-position-tool.md);
  **not deployed; first real payment pending the owner**): a dedicated
  `/:locale/checkout` page (wallet, challenge, size, coupon, customer email,
  review, Pay with DePay, live status, verified receipt, resume by link)
  replaces the checkout dialog. The official DePay widget is vendored
  same-origin and opened with the integration id and the order id only, so
  Openfund no longer depends on a CDN bundle, a CSP exception or a
  hand-computed hash, and never restricts DePay networks or tokens. A
  provisioning failure after a verified payment is retried without a second
  payment.
- Chart trading UX (same branch): compact BUY/SELL markers that sit off the
  wick (BUY ×n / SELL ×n per candle); the position box keeps the executed
  entry fixed and lets only an existing SL/TP move vertically, with
  validation, an unconfirmed preview and the existing position-update
  service; position information moves to compact right-hand labels that can
  be hidden and restored without touching the position; Chart Settings →
  Trading → "Show Buy / Sell Markers" (with its requested Persian label),
  saved per wallet.

- Documentation: correct current pages that still described the app as
  served at `/react/` (it is served from `/`; `/react/` redirects) and the
  web README's Node 22 requirement (Node 26); replace the stale v0.2.0 audit
  text in the documentation index with a canonical-source map; index the
  dormant protocol docs and 11 unlisted review records; remove two orphaned
  pointer pages (`docs/architecture/RENDER_DEPLOYMENT.md`,
  `docs/development/ROADMAP.md`); remove duplicated rules from `AGENTS.md`
  without changing any policy.
- Repository: stop tracking 92 stale generated `react/assets/` files that
  were re-committed by `afe173f` despite `.gitignore`; a fresh `build:web`
  deletes all of them, so nothing served changes. A release test now fails if
  any `react/` path is tracked
  ([hygiene record](docs/development/REPOSITORY_HYGIENE.md#regression-fixed-on-2026-11-12)).
- Licensing: component inventory covering fonts and images, a first-party
  [license decision document](docs/legal/LICENSE_DECISION.md) (no license
  chosen; owner approval gate), the missing Ubuntu Font Licence shipped beside
  the Ubuntu fonts, `dist/` notices re-synced with the React notices, and the
  unresolved Irancell font provenance recorded. README states plainly that
  Openfund's own code is all rights reserved.
- Terminal and Prop UI refinement (branch `agent/claude/terminal-prop-ui-refinement`,
  [ADR 0025](docs/decisions/0025-prop-leverage-sizing-and-economic-calendar.md)):
  BUY/SELL markers on the candle of each confirmed Prop fill (grouped with a
  count per candle, re-mapped on timeframe change, details on the timeline
  lane); SL/TP zones start at the entry candle with a dashed "Entry" boundary
  at the position's own entry price; renamed Persian risk-editor and entry
  labels (requested wording, terminal-wide); larger terminal typography; a separate
  account summary panel (collapsible on short screens); Prop-only maximum
  leverage (BTC/ETH 20×, other crypto 15×, forex/stocks/indices/commodities
  50×) enforced by the engine and the ticket; Collateral / Quantity sizing
  modes with Lots shown as unavailable until an approved contract
  specification exists; a larger Edge Score radar; an aligned dashboard
  Activity list; grouped journal toolbars; a visual journal settings form;
  internal page layout fixes; and a "News & Information" tab with the official
  TradingView Economic Calendar widget (two origins added to the application
  CSP). Perpetual leverage and execution are unchanged.

- Directus 11.17.4 (branch `agent/claude/directus-11.17.4`; **not deployed,
  needs owner approval and a production-backup rehearsal**): the CMS image pin
  moves from 11.9.1 to 11.17.4, the latest 11.x (same BUSL-1.1 licence) in
  `render.yaml`, `infrastructure/directus/compose.yaml` and the release
  workflow. Restored-backup rehearsal on seeded data: 103 of 104 checks, with
  collections, relations, roles, policies and item counts unchanged
  ([evidence](docs/reviews/directus-11.17.4-staging/README.md)). Directus 12
  stays blocked on the licence decision.

- Node.js 26 LTS (branch `agent/claude/node-26`; **needs owner approval
  before deployment**): CI workflows, the release image
  (`node:26-bookworm-slim`), the Render Blueprint `NODE_VERSION`, the backend
  `engines` field and the release build guards move from Node 22 (maintenance
  LTS) to Node 26 (Active LTS). Current development and release docs, and the
  release-candidate rule in `AGENTS.md`, say Node 26. Historical audit and
  review records are unchanged. No application code changed.

- Footprint activation (branch `agent/claude/footprint-activation`): the
  Render Blueprint sets `FOOTPRINT_ENABLED=1` on `openfund`, on the owner's
  request, so the terminal offers Chart Style → Footprint and the Footprint
  overlay (default Bid × Ask Ladder) with live Hyperliquid order flow over
  Gains candles. No code, schema, retention or stream-capacity change. Gains
  remains the price and candle source; trading, evaluation and PnL are
  untouched. History starts when the service first runs in production.

- Payments: [activation checklist](docs/payments/ACTIVATION.md) records the
  production state verified on 2026-11-12 (`paymentsEnabled: false`; no
  complete settlement chain, widget URL, SRI hash or CSP origins configured;
  DePay endpoints closed by design). Documentation only.

- Express 5 (branch `agent/claude/express-5`): `apps/backend` moves from
  Express 4.22.3 to 5.3.0. No route, middleware or handler changes were
  needed: the backend uses no Express 4-only path syntax or APIs. Observable
  differences: static JavaScript is served as `text/javascript` (RFC 9239)
  instead of `application/javascript`, and the HTML/CSS `charset` parameter is
  lower case. Upstream registry updated.

- Vite 8 (branch `agent/claude/vite-8`): `apps/web-react` moves from Vite
  6.4.5 and `@vitejs/plugin-react` 4.7.0 to Vite 8.3.8 (Rolldown bundler) and
  `@vitejs/plugin-react` 6.3.0. `vite.config.ts` needed no change. Production
  build time fell from about 9 s to 1.4 s locally. Landing pages render
  pixel-identically to the Vite 6 build (English, Persian, 390 px), and the
  wallet, purchase, DePay, chart, layout, risk, completion and responsive
  browser suites pass. Upstream registry updated.

- TypeScript 7 (branch `agent/claude/typescript-7`): `npm run typecheck` in
  `apps/web-react` moves from TypeScript 5.9.3 to 7.0.2 (native compiler,
  about 1.4 s per run). TypeScript 7 no longer ships the stable JavaScript
  compiler API, which `scripts/docs/check-language.mjs` uses to read comments;
  that scanner now loads the pinned `typescript-js-api` alias
  (`npm:typescript@6.0.3`, the newest stable release with the API). Vite and
  esbuild do not use `tsc`, so build output is unaffected.

- Vela 0.10.6 (branch `agent/claude/vela-0.10.6`;
  [Vela upgrade](docs/integrations/VELA_UPGRADE.md#upgrade-to-vela-0106-2026-11-12)):
  vendored LuxAlgo Vela 0.9.3 to 0.10.6 through the controlled update tool,
  `@luxalgo/vela` 0.10.6 (adds `@luxalgo/vela-ui` 0.4.1) and
  `@luxalgo/vela-pinets` 0.3.4; PineTS stays 0.13.1 (latest).
  - Patch OF-VELA-001 retired: 0.10.x keeps menus above the chart upstream.
    OF-VELA-002 and OF-VELA-003 re-apply cleanly. `LICENSE` and `NOTICE`
    unchanged; the shipped AGPL notice only changed line endings upstream.
  - OF-BUILD-001 re-anchored: the Pine worker's minified identifiers changed,
    so `build-charts.mjs` now locates them structurally and still fails
    unless each matches exactly once.
  - Visual parity: Vela 0.10 moves its chrome CSS into the `vela.chrome`
    cascade layer, so the terminal's unlayered element resets stripped the
    toolbar and range-bar button padding. Those resets now live in an
    `openfund-reset` layer ordered before Vela's, which restores the 0.9
    appearance without changing any other terminal rule.
  - `e2e/test-chart-indicators.mjs` finds numeric Pine inputs by the
    `spinbutton` role (native number input on 0.9, Zag number input on 0.10).

- Dependency patch updates (branch `agent/claude/deps-patch-2026-11`):
  `viem` 2.57.16 to 2.57.19 in `apps/backend` and `apps/web-react`, and `ws`
  8.22.1 to 8.22.2 in `apps/backend` (the version the capacity harness already
  uses). Upstream registry updated. No application code changed.
  The 30 open `npm audit` advisories in `apps/web-react` are all transitive
  through the wallet stack and are resolved only by wagmi 3, which the latest
  stable RainbowKit (2.2.11, peer `wagmi ^2.9.0`) does not support yet.

- Footprint archive importer (branch `agent/claude/footprint-archive-import`;
  [Footprint](docs/integrations/FOOTPRINT.md#archive-importer-prepared-not-yet-run-against-real-files)):
  `apps/backend/footprint/archive.js` and `scripts/footprint/import-archive.mjs`
  import decompressed Hyperliquid `node_fills_by_block` files into
  `footprint_minutes` with `source = 'archive'`, using the live path's
  normalization and deduplication. Taker fills only, fail-closed completeness
  checks, dry run by default, one transaction with `--apply`, recorded gaps
  trimmed to the imported window. Not yet run against real archive files: the
  requester-pays bucket needs owner AWS access. No schema change; the feature
  flag and production state are unchanged.

- Community, footer, platform motion and responsive navigation (branch
  `agent/claude/community-motion-responsive-ui`):
  - Community: Telegram is the only public community action (home, hero,
    footer) and links to the official `https://t.me/communitybuopenfund`;
    the Discord button is removed. The Discord/Instagram validators and
    runtime settings remain for configuration compatibility.
  - Footer services: Hyperliquid added as the eighth provider (visual
    listing only, no integration); balanced grid of 8 / 4 + 4 / 2 × 4.
    Official logo provenance is recorded in `Public-brand-assets.txt`.
  - Challenges platform flow: the static Gains mark is replaced by a CSS-only
    composition of three floating glass orbs (Gains, Hyperliquid, GMX);
    transform-only motion, static under reduced motion.
  - Website header: one compact mode decided from measured widths (links,
    then terminal entry, then language/theme move into the drawer) instead
    of a two-row phone header that pushed controls off-screen; new shared
    off-canvas drawer (`features/navigation/OffCanvas`) opening from the
    right in fa/ar and the left in en/ru/zh-CN, with focus trap, Escape,
    backdrop close, scroll lock and focus return.
  - Terminal: at ≤1100px every destination moves into a terminal drawer
    (`TerminalMenu`, own state, so the chart workspace is never re-rendered
    or remounted); desktop tabs and the More menu are unchanged.
  - New browser regression suite `e2e/test-responsive-navigation.cjs`
    (11 widths × 5 locales, short viewports, terminal state persistence).
- Capacity assessment (branch `agent/claude/capacity-assessment`): isolated
  k6 + SSE + Playwright capacity harness (`scripts/capacity/`) and measured
  report ([Capacity assessment 2026-11](docs/reviews/capacity-2026-11/REPORT.md)).
  Measured: 100 chart users + 200 visitors stable on one uncapped core; not
  stable at that stage under a Render-equivalent CPU quota; first bottleneck is
  per-stream SSE database polling on the 10-connection pool and the serial
  engine loop. No application code changed.
  Harness dependencies pinned to patched `ws` 8.22.2 and `viem` 2.57.16
  (GHSA-96hv-2xvq-fx4p); k6 dashboard HTML exports are no longer committed.

- Hybrid footprint chart (branch `agent/claude/hybrid-footprint`, disabled by
  default with `FOOTPRINT_ENABLED=0`; [Footprint](docs/integrations/FOOTPRINT.md),
  ADR 0024):
  - Gains stays the chart's price, candle and market source. Hyperliquid
    executed trades (aggressor side, exact prices) drive a footprint built
    only on Vela's public plugin SDK: a "Footprint" chart style and a
    "Footprint" overlay. Five display modes, with Bid × Ask Ladder as the
    default. POC, naked POC, value area, diagonal and stacked imbalances,
    filters, a stat table, a visible-range profile and up to three instances.
  - Footprint service: one shared Hyperliquid WebSocket per process, exact
    one-minute per-price slices in `footprint_minutes` (with optional
    `FOOTPRINT_DATABASE_URL`), recorded capture gaps, `/api/footprint/*`
    history and SSE stream. It is read-only and isolated from the engine,
    accounts and payments.
  - Price compatibility: footprint prices are never shifted. Per-market
    limits come from a measured Gains↔Hyperliquid basis, and the footprint
    is flagged, hidden or marked stale accordingly. The status chip states
    the offset.
  - BTC, ETH, SOL, gold, silver, EUR/USD, GBP/USD and USD/JPY were verified
    against live Hyperliquid metadata. History is captured from first run;
    archive backfill is pending.

- Production fix and terminal refinement (branch
  `agent/claude/production-fix-ui-refinement`):
  - Header controls: the theme switch is now a real box with the shared
    height, border and radius (it was a 23px pill with a faked outline
    frame); the signed-in wallet menu opts out of the landing FAQ `details`
    border that made it 37px and half a pixel off; unified hover/focus.
    Measured equal on 5 locales × 2 themes × 7 widths and while signed in.
  - Per-wallet chart workspaces: drawings, indicators, timeframe, chart and
    tool settings are saved to the backend for the signed-in wallet
    (`chart_workspaces`, revisioned, session-owned) and restored on any
    device; wallets never see each other's chart state
    ([Chart workspaces](docs/trading/CHART_WORKSPACES.md), ADR 0023).
  - Live position risk/reward overlay: SL-only and TP-only positions now get
    their zone (previously only positions with both), correct LONG/SHORT
    direction, theme colors, a compact per-position legend; the overlay's
    options are now actually applied (Vela takes them under `props`), so the
    fabricated "Loss · Size" line from a default 10,000 balance is gone.
  - SL/TP dialog: Persian and Arabic-Indic digits are accepted exactly
    (unreadable input previously became NaN and silently removed the level);
    closes only after the server confirms; shortened position id with copy.
  - Order review: one label/value row per field, LTR-isolated values, no
    clipping in RTL; values and submission path unchanged.
  - Seasonal header logo (designs approved by the owner): Yalda
    pomegranates from 28 Azar through 1 Dey (Tehran date, Jalali via the
    built-in Intl Persian calendar) and a Santa hat from 25 to 31 December
    (visitor's local date), on the website and terminal header logo only.
    The master mark is untouched (a CSS layer over the measured logo box);
    the normal logo returns automatically after each holiday.
  - Payments: no code defect found in the purchase/DePay path; production
    `paymentsEnabled` is false because the owner-controlled payment
    configuration is unset. The activation checklist now lists the DePay
    events URL and the widget's `connect-src` origins.

- Final frontend UI refinement (branch `agent/claude/final-ui-refinement`),
  frontend only, no backend, trading, payment or SIWE change:
  - One header-control geometry (wallet, terminal entry, language, theme) for
    the website and the terminal (`src/styles/header-controls.css`); the
    terminal now orders them like the website.
  - The public header measures real label/action widths and falls back to the
    menu only when they do not fit (replaces the fixed 1400px breakpoint that
    clipped Russian labels); smallest-phone tier keeps every control on one row.
  - Footer address no longer includes the "Land of Persia" parenthetical in
    any locale; footer service credits gain Bitpin (official logo) and lay out
    as one row of seven on desktop with balanced wrapping below; legacy
    stylesheets are requested with a per-build version so a cached copy cannot
    differ between domains.
  - Persian-only: Iran access notice under the header (owner-approved for
    production, `src/config/iranAccess.ts`; the iran.openfund.cloud host is
    connected separately) and a fixed bottom Bitpin price strip in Toman
    (read-only public API, one shared 30s poller, paused in hidden tabs,
    backoff on failure, prices withdrawn after 10 minutes without data).
  - Home: product cards share one structure with bottom-aligned CTAs; the
    Perpetual card carries an "Inactive / In Development" badge in five
    languages; the "Proposed design · product approval required" label is gone.
  - Terminal: the open market list no longer rebuilds on every price tick
    (rows under the pointer were detached, so the first click was lost or
    closed the menu); market selector, More stats, the More menu and the
    wallet menu share outside-click, Escape and one-open-at-a-time dismissal
    across the shell and the workspace iframe; the market strip follows RTL/LTR
    with symbols and numbers isolated LTR.
  - Terminal: the status-bar "Vela" label is removed at the owner's
    direction; chart engine, indicators and the website's Vela credit and
    notices are unchanged.
  - Challenges: the Web3 wallet card reflects the existing wallet and SIWE
    session (restoring, connected but not signed in, signed in with address
    and network) instead of always asking to connect.
- Repository governance and security (branch `agent/claude/repo-governance`,
  no application code changed): add `CODE_OF_CONDUCT.md`, `SUPPORT.md`,
  `.github/CODEOWNERS`, `CLAUDE.md`, UI-problem and documentation issue
  templates, [Repository governance](docs/development/REPOSITORY_GOVERNANCE.md)
  and [Repository security settings](docs/development/REPOSITORY_SECURITY.md);
  extend `CONTRIBUTING.md` with the fork-to-merge workflow, `SECURITY.md` with
  scope and expectations, and `AGENTS.md` with agent safety rules. Pin the
  third-party gitleaks action to a commit, validate the image workflow's
  version input, add a dependency-review workflow, ignore local `.env` and key
  files, and record reviewed full-history gitleaks false positives. Enabled on
  GitHub: private vulnerability reporting, secret scanning, Dependabot alerts
  and security updates, CodeQL default setup.
- Fix the Render Blueprint SIWE allowlist for both public domains and the
  onrender host. Add a Blueprint guard and CI coverage for signed Arbitrum
  login, owned profile, session restore, wallet switching and logout through
  both production origins. Production real-wallet acceptance remains pending.
- UI refinement (branch `claude/ui-refinement`), frontend only:
  - Wallet header chip no longer tilts (the FAQ accordion's `summary>span`
    rotation leaked into it); the wallet menu is grouped into wallet
    information (address, balance, network) and actions, RTL with LTR values.
  - Persian/Arabic landing card copy spacing and wrapping; tiny decorative
    English labels removed from the two landing illustrations.
  - Footer partners: Render restored and Liara added; the corporate
    information block is replaced by the address in five languages.
  - Day/night theme switch (MIT design, attributed) on the website header and
    terminal; "Growth Partner" is now Economy › Referral & Rewards (same URL).
  - Terminal account tabs show one shared signed-out empty state that runs the
    existing wallet flow.
- PR #81 completion (branch `claude/pr81-completion`):
  - Coupon administration acceptance now runs against a real Directus UI and
    passes 16/16 (create a 100% internal coupon in Directus, zero-cost
    checkout, provisioning, redemption history, reuse rejection, access
    control). Test fixes only; no schema change.
  - Checkout, profile and order dialogs: Latin digits outside Persian (the
    Irancell font rendered `$80` as Persian numerals) and the localized plan
    name instead of the bilingual catalog label (`/purchases/plans` adds
    `names`).
  - Payments: `payments.source_token` / `source_amount` now store DePay's
    `sent_token` / `sent_amount` (the payer's token) instead of the settlement
    values. DePay documentation rewritten for multi-chain settlement with the
    exact dashboard and Render settings.
  - Directus 12: second rehearsal shows the unlicensed Core tier also drops
    field-restricted permissions (Commerce Admin loses coupon create/update).
    `release.yml` probes use `/server/ping`; `render.yaml` adds a `LICENSE_KEY`
    secret slot. The image stays on 11.9.1 pending a licence.
  - README rewritten as a business-and-technical project homepage with real
    screenshots; engineering sections moved to
    `docs/development/ENGINEERING_REFERENCE.md` and checked by `docs:required`.

- Production readiness (branch `codex/production-readiness`, ADR 0022):
  - Wallet, SIWE and checkout are **Arbitrum One (42161) only**; other SIWE
    chains are rejected (`invalid_chain`), wallets are asked to switch, and
    `PURCHASE_PAYMENT_CHAIN` defaults to `42161` (any other chain disables
    purchases). New optional `AUTH_RPC_URL`.
  - DePay: the dynamic-configuration request is now verified (`x-signature`,
    new `DEPAY_VERIFY_PUBLIC_KEY`, legacy `DEPAY_CALLBACK_PUBLIC_KEY` still
    read); new signed `/purchases/depay/events`; callbacks compare chain,
    receiver and token, record deliveries append-only (`depay_events`) and
    return 500 on database failure so DePay retries; the configuration amount
    is the net server price as a JSON number; the checkout renders the
    official button with `blockchains='["arbitrum"]'`.
  - Coupon engine (percent, fixed, 100%, plan/size/user/time/usage limits,
    internal test coupons) with race-safe redemption, `/purchases/quote`,
    `/admin/coupons` and an append-only audit; 100% coupons provision through
    a dedicated zero-payment flow.
  - Explicit, database-enforced order lifecycle (`lifecycle_state`,
    `purchase_order_events`, immutable pricing, refund states). Additive
    migration; existing `status` derived.
  - Economy menu now holds Governance and a consolidated Ambassador (IB) page
    (Brand Ambassador and Verified Coach remain independent); `/coach`
    redirects to its section.
  - `test:payments` and the new `test:commerce` suites run in `test:all` (CI).
  - Documentation: README rebuilt around 38 required sections; DePay,
    coupons, order lifecycle, business model, operating governance,
    operations, licensing report, third-party notices, release/deployment
    checklists, issue templates; `docs:required` gate (required documents,
    README sections, every `render.yaml` variable documented).

- Website launch content: removed hosting-provider and release notes, the
  unverified office-location document, sample/illustrative product notes,
  placeholder documents, unreleased app badges, the public Team section and the
  Instagram promotion button from the public website; corrected the Challenges
  page claim that no plan has minimum trading days; exact `A-Book` / `B-Book`
  labels with a simulated-routing disclosure; protocol research labelled as not
  active; `/sitemap.xml`, `/robots.txt`, `og:locale` and indexable Economy and
  partner routes. Adds the five-locale content validation test
  (`test:content`), the product-rules consistency check
  (`check:product-rules`, backend mirror moved to `apps/backend/plan-catalog.js`)
  and `docs/website/CONTENT_ARCHITECTURE.md` / `docs/product/PRODUCT_RULES.md`.
- Fix (P0 production UI): explicit cache policy for the same-origin frontend
  (`apps/backend/static-cache.js`). Content-hashed Vite assets are `immutable`,
  unhashed files (`legacy/*`, fonts, `translations.json`, the Vela bundle)
  revalidate with `no-cache`, and 404s are `no-store`. Previously Cloudflare's
  4-hour Browser Cache TTL applied to every response without a stronger origin
  header, so a deploy-cutover 404 for the new stylesheet stayed cached and the
  site rendered unstyled (terminal collapsed to a 300x150 iframe).
- Pull request governance: a required-sections pull request template with a
  structural `PR description` check (and Conventional Commit title check),
  documented stacked-PR policy, branch-update practice, Conventional Commit
  scopes and merge-readiness checklist (`docs/development/PULL_REQUESTS.md`);
  release-traceability authority hierarchy in `docs/deployment/RELEASES.md` and a
  read-only release summary generator (`node scripts/release/summary.mjs`).
- Upstream governance automation: `scripts/upstream/check-releases.mjs` reads upstream releases and
  release notes, classifies risk by each provider's versioning policy (0.x, Directus breaking minors,
  semver majors, source heads) and feeds the weekly read-only `Upstream watch` workflow, which opens one
  draft proposal PR changing only `latest_observed`. `Upstream update candidate` (manual dispatch) runs
  the controlled vendor update and opens a draft PR with the report. No auto-merge, no deployment.
  ADR 0021 and `docs/integrations/UPSTREAM_AUTOMATION.md`.

- Upstream isolation and dependency registry: separates upstream, integration and Openfund-custom
  layers for Vela, the Pine addon and PineTS, the Gains API and SDK, the LuxAlgo journal core,
  Directus and key libraries. Adds `infra/upstream/` (registry, patch registry with three reversible
  Vela patches, customization guards, vendor manifest), `npm run check:upstream`, a controlled
  `update-vendor` report/apply tool that proves vendored source equals upstream plus registered
  patches, Gains market-data contract tests on recorded fixtures plus an optional live check, and the
  Vela/Gains upgrade protection guides. Vela stays at 0.9.3 (0.10.4 assessed: patch conflict, not
  adopted). `MarketData` gains an options seam with unchanged defaults; the trading engine is untouched.
- Directus upgrade readiness (no version change): staged rehearsal of 11.9.1 to 12.6.1 on an isolated
  PostgreSQL 17 database shows Directus 12 locks the current content model without a licence (Core tier:
  25 collections, no custom permission rules; Openfund registers 43 and filters every public read by
  status). The upgrade is blocked on an owner licensing decision; the repository stays on 11.9.1. Adds
  `apps/backstage/upgrade/` (inventory and verification tool, staging harness), a licence preflight in
  `apply_schema.py`, the Render health check on `/server/ping` and explicit `IP_TRUST_PROXY=true` (both
  safe on 11.x), backup/restore guide, production migration and rollback runbook and ADR 0020.

- Dependency governance: a machine-checked upstream registry (Vela, Vela Pine
  addon, PineTS, Gains SDK and APIs, journal-core, Directus, wallet libraries,
  protocol source) with versions, licenses, local modifications and update
  procedures; a conservative `dependabot.yml` (weekly grouped minor/patch, no
  automatic majors, upstream families excluded); and `npm run deps:check`, which
  fails when a pin drifts from the registry. Records that only the journal-core
  library of the LuxAlgo Trade Journal is integrated and that `vendor/gains-sdk`
  is unused.
- DePay checkout completed as the intended customer flow: **Buy Challenge**
  creates the server-priced order and opens the official widget with the
  integration id and only the order id; DePay asks the new signed dynamic
  configuration endpoint for chain, token, amount and receiver; DePay's
  signed callback is acknowledged at once and verified on-chain, then the
  existing provisioning creates exactly one challenge and the checkout shows
  *Payment successful*. Failed payments are shown in plain words, a pending
  order resumes after a page refresh, and a tampered widget bundle is
  blocked. Browser acceptance (`npm run test:browser:depay`) runs the real
  backend against a stub widget and a mock chain; real-network acceptance
  is still pending. Also fixes RPC HTTP errors (for example a 503) being
  reported as a final rejection instead of a retryable `rpc_unavailable`,
  and finality using a cached chain head.
- Challenge payment verification rewritten around an explicit correlation
  policy: the signer must be the signed-in wallet, only the approved ERC-20
  counts, and the amount is the sum of that token's transfers to the
  merchant from the payer or an approved router, so DePay router and swap
  payments verify and unrelated transfers never do. A dedicated
  `PURCHASE_RPC_URL` is required in production (no public-RPC fallback);
  token decimals come from the contract; native value is no longer treated as
  USD; production defaults to 12 confirmations with a reorg check; RPC
  outages and pending transactions are retryable instead of failures.
- Payment attempts are stored (`payment_attempts`), recovered by a
  background sweep after restarts or lost browser requests, and surfaced to
  operators through `/admin/payments` (lookup by order or hash, review
  queue for underpayment, wrong token, late, duplicate and overpayment,
  re-verify, audited resolution). Refunds stay manual.
- Orders swept to `expired` can now be paid inside the late-payment grace
  window as documented (previously unreachable).
- DePay checkout: Subresource-Integrity-pinned bundle, explicit CSP origins,
  mainnet token payments only, refresh-safe resume of a pending order and
  automatic follow-up of a submitted hash. Optional signed DePay server
  callback registers a retryable hint. Real-network acceptance is pending;
  see [payment activation](docs/payments/ACTIVATION.md).
- Repository: the generated `react/` build output (22.7 MB, 241 files) is no
  longer tracked; `npm run build:web` creates it and `Backend` CI builds it
  before booting the server. Removes the main source of merge conflicts between
  frontend pull requests. See `docs/development/REPOSITORY_HYGIENE.md`.
- CI: the locale matrix and the UI polish matrix (≈ 17 and ≈ 15.5 minutes
  sequentially in the release gates) now run as concurrent, never-retried
  shards, cutting the `Release package gates` job; documentation-only pull
  requests skip the heavy gates through a change classifier; pull request runs
  are cancelled when superseded while `main` and release runs never are; the
  Playwright browser cache is shared. See `docs/development/CI.md`.
- Terminal Chart tab and Quick Trade (branch `feat/terminal-chart-quick-trade`,
  implementation candidate): a Chart tab beside Trading shows
  the same Vela workspace full-viewport (order form, book and positions hidden)
  without reloading the chart, market stream, indicators or drawings. Quick
  Trade is a compact Buy/Sell control and order panel on that chart; it builds
  the order form's request and submits through the existing account adapter
  (validate, preview, submit with an idempotency key), so balance, leverage,
  margin and permission checks are unchanged. No bid/ask is shown because the
  market-data provider supplies a mark price only. No backend, engine or
  routing-convention change.
- Dependency lockfiles and npm configuration now use the official npm registry, avoiding CI timeouts from the previous package mirror.

- Unofficial Render candidates now retain the latest published version number while identifying new code by its exact commit SHA and `official: false`; only an explicit publish action allocates a new version.

- Hybrid Governance v1.0 (implementation candidate; council and voting remain inactive): off-chain, auditable governance with a ten-seat Community
  Council, OFP proposals, a validated lifecycle, quorum 7 and approval 6 of 10
  (7 for governance amendments), conflict-of-interest recusal, optional signed
  vote evidence, an election architecture gated on management approval and a
  hash-chained audit trail. Reserved company powers are advisory-only and the
  governance code has no access to treasury, trading, pricing or payout data.
  Adds `gov_*` tables (additive), `/governance` and `/admin/governance`, the
  `/:locale/governance` pages, Directus editorial collections, `GOVERNANCE.md`,
  `ECONOMY.md` and `docs/governance/`. No council is seated and no election is
  scheduled.
- Economy pages (Transparency, Revenue Model, Live Market Access) now show
  definitions, provenance lines, term names, expense categories and
  eligibility checks in Arabic, Russian and Simplified Chinese instead of
  English, which the five-locale acceptance matrix rejects.
- Official Openfund Whitepaper v1.0 at `/{locale}/whitepaper`: one
  anchor-navigated page with twenty Persian and English chapters, a sticky
  and mobile chapter navigator, copyable chapter links, data-driven
  architecture and flow diagrams, accessible charts (including an
  interactive hypothetical scenario) and catalog-derived pricing. Content
  is managed in new Directus `whitepaper_*` collections with published-only
  public reads, validated before rendering, and seeded idempotently by
  `seed_whitepaper_content.mjs`. The footer "Whitepaper · coming soon"
  placeholder is now the active link.
- Economy menu (Transparency, Revenue Model, Live Market Access) replaces
  the single Transparency link. Transparency now reports confirmed sales,
  refunds, challenge outcomes, payouts, treasury, financial position and
  verified expenses from operational records; the synthetic sample is gone.
- Openfund Treasury snapshots: scheduled on-chain balances (60–120 min,
  default 90) priced only by configured Chainlink feeds, with stale
  fallback; the address is configuration (`TREASURY_WALLET_ADDRESS`).
- Brand Ambassador program: reviewed applications, codes only after
  approval, 10% commission on the referred customer's first confirmed
  purchase (idempotent, refund/chargeback reversals, recorded payouts) and
  an ambassador dashboard.
- Verified Trading Coach program: independent approval, trader linking and
  qualification, 10% of distributable realized live profit only.
- Live Market Access control plane: record-based eligibility, explicit-tier
  management approval, verified-capital gate (≥ $500,000), risk-checked
  orders and idempotent profit-share settlement. Real execution and
  transfers remain disabled; only non-monetary sandbox adapters exist.
- Revenue Model page with cited single-firm research and a scenario
  calculator kept separate from company data.
- Release planning accepts an explicitly requested next patch on a manual
  main-branch batch, while rejecting skipped or reused versions.
- Stale market depth keeps readable text contrast in the light theme.
- The document security policy now hashes the served pre-paint script so
  clean-route recovery and locale direction remain allowed after builds.
- Terminal Share P&L: a Share action beside Details (open positions) and in
  Order History (closed positions with a recorded result) opens an
  Openfund-branded card rendered on a canvas that is also the exported PNG
  and the native-share file. Open-position values refresh from the live
  account data; closed positions show the recorded realized P&L.
- Terminal real-time stability: heartbeat watchdog and immediate reconnect
  for the Gains price socket, out-of-order mark guard, retryable boot,
  in-place table row patching with delegated actions, stale marking instead
  of blanking for marks and the Gains VOB ladder, and no workspace reload on
  locale changes. Depth remains the Gains virtual order book only.
- Persian gateway (`/fa/home`): the MADE BY HUMANS badge is removed and
  phones get readable, stable layout with natural scrolling.
- Arabic (`ar`, RTL), Russian (`ru`) and Simplified Chinese (`zh-CN`)
  interface locales with a five-language selector.
- Wallet connection: the connect button opens an explicit wallet picker
  (EIP-6963 wallets; generic browser wallet only when none announces
  itself) instead of connecting the first detected provider. Declined
  connection, network switch and signature requests show a neutral status;
  real failures (locked wallet, pending request, unknown network, server
  unreachable, SIWE domain/nonce/signature errors) name an actionable
  cause. Perpetual signs in on Arbitrum One in every locale (it used Sepolia
  for ar/ru/zh-CN). Explicit network-switch and disconnect controls;
  WalletConnect is offered only with a configured project id.
- Full content in all five languages: Perpetual and the two-product Home
  are available in every locale (no language redirects); seeds, public
  Directus content, the legacy landing and the terminal render in Arabic,
  Russian and Chinese from reviewed dictionaries loaded per locale, with
  Directus rows for those languages taking precedence. Untranslated text is
  reported and fails `npm run test:i18n` and the locale matrix instead of
  silently showing English. hreflang lists all five locales.
- Position Details: full labels (a CMS list value no longer collapses to
  one character per label) and a bidi-safe label/value layout.

- Clean SEO-friendly URLs: the public site now uses browser-history routes at
  the domain root (`/fa/challenges`, `/en/faq`) instead of
  `/react/#/fa/challenges`. The `/react` document prefix is permanently
  redirected (308) and old `#/…` bookmarks are recovered client-side by a
  pre-paint normalizer (the hash never reaches the server), preserving locale
  and query parameters. APIs, websockets and static assets are unaffected;
  cached legacy shells keep loading their `/react/assets/…` files.
- Branded loading experience: one shared Openfund-mark loader covers the
  genuine boot window and locale transitions. A pre-paint script sets
  `lang`/`dir` (and theme) before first paint so a language switch can never
  show Persian text in an LTR layout (or the reverse); the legacy landing
  loads its stylesheet before first paint instead of after the CMS fetch.
  Fast transitions stay loader-free (short display threshold), and backstops
  guarantee the loader never sticks. Route-driven SEO head: clean canonicals,
  `fa`/`en`/`x-default` hreflang on public pages, `noindex` on the
  authenticated product app.- Fix production deploys: GitHub's release download URL returned `504` to
  automated clients on 2026-11-08, so Render builds of v0.4.2 could not read
  the published manifest (three attempts failed; production stayed on
  v0.4.1). `render-build.mjs` and `deploy.mjs` now download release assets
  through the REST asset endpoint with bounded retries and still verify the
  manifest's SHA-256 digest. v0.4.2 remains published and immutable; its
  source cannot be deployed, so the next release supersedes it.
- Release container image: each stable release also publishes
  `ghcr.io/algomanlife/openfund:X.Y.Z`, built only from the verified release
  archive, smoke-tested and attested, with its digest on the GitHub Release
  ([ADR 0014](docs/decisions/0014-ghcr-release-image.md)). Render deployment
  is unchanged.

## v0.4.2 — 2026-11-08

Changes since v0.4.1 (`b8389ca`). Publication and deployment status: the
[GitHub Release](https://github.com/algomanlife/openfund/releases/tag/v0.4.2)
and the live `/version` endpoint.


- Initialize both public pages and the shared terminal from the OS light/dark
  preference only when the user has not selected a theme. Keep explicit
  user choices across routes, reloads and later OS changes.
- Keep the trading iframe and Vela chart synchronized with the root theme.
  Opera Force Dark Page remains a browser-level override; the user profile
  needs a per-site exception when that setting recolors the final paint.
  (PR #51)
- Prop engine audit fixes: a challenge passes only when the closed profit after
  settling open positions still meets the target; post-fill risk checks include
  the opening fee; minimum trading days count fill days; breach settlement
  finishes positions in closed markets once tradeable; the risk view reports
  the enforced day-basis daily limit. New `test:engine` suites (31 checks).
  See the [engine audit](docs/audits/PROP_ENGINE_AUDIT.md) and
  [ADR 0012](docs/decisions/0012-challenge-pass-settlement-and-trading-days.md).
  (PR #52)
- Persian terminal: mirror the header, align text direction and tables, fit
  the phone header and wallet label, open the wallet menu inside the viewport,
  and fix the mobile order form (PR #50).
- Release operations: a published stable release now chains its production
  deployment (approval required) with prerelease, stale-tag and idempotent
  retry guards, and rollback uses `rollback=true`
  ([ADR 0013](docs/decisions/0013-release-driven-production-deployment.md)).
- Documentation: README rewritten for the current architecture, release
  pipeline and both production domains (`openfi.cloud`, `openfund.cloud`).
  Wallet sign-in on a custom domain requires that hostname in
  `ALLOWED_DOMAINS` on the Render service.
- No schema change. On the first engine loop after deployment, closed
  challenge accounts that still hold open positions have them settled at the
  current mark. The Instant trailing "lock at breakeven" interpretation
  remains an open product decision (audit F6); behavior is unchanged.

## v0.4.1 — released 2026-11-07

- Move public CMS and other browser configuration to a no-store runtime script,
  outside the immutable frontend payload. The production CMS origin must be
  configured and validated; release builds strip public build variables.
- Resolve Render's official tag through GitHub rather than a checkout-specific
  Git remote, then compare the rebuilt frontend/backend/schema to the published
  verified manifest.
- Include website expansion content in the repeatable Directus bootstrap and
  resolve esbuild from the frontend lockfile without a manual symlink. Keep
  administrator credentials in environment variables.
- Narrow public translation-table reads to published parents; the earlier
  direct child endpoint exposed draft translations in a disposable test.
  Correct empty Home singleton detection and test that a rerun preserves edits.
- Synchronize the embedded terminal's theme state, icon and chart when the
  outer application changes theme. Follow-up work preserves the shell's theme
  when a product switch boots a replacement trading iframe.

The v0.4.1 tag is published and deployed.

## v0.3.1 — Prop soft launch: evaluation engine, challenge trading, admin operations (candidate, unreleased)

**New features**

- **Challenge evaluation engine** (`apps/backend/evaluation.js` + engine integration): the published Rulebook rules of record are enforced live on every purchased challenge account — profit targets measured on closed net profit, daily loss against max(opening balance, opening equity) with the 00:00 UTC+3 day boundary, static and trailing (breakeven-locked) maximum loss, minimum trading days, time-limit expiry. Breaches settle atomically: positions close at the server mark, pending orders cancel, the account closes and the violation lands in the append-only `challenge_events` history. Two-phase stage-1 passes auto-provision stage 2 with the frozen rules snapshot; a purchased challenge's contractual rules never change with later catalog edits. Evaluation defers (never force-settles) while marks are stale.
- **Challenge-account trading**: challenge accounts trade through the same server-authoritative simulation engine (ownership-checked account resolution, plan leverage cap 5×, per-event risk enforcement inside the account transaction, engine-loop monitoring for live marks and expiry). The `409 challenge_execution_unavailable` gate is retired; portfolio, journal, orders and analytics are account-scoped.
- **Terminal dark/light theme fix**: root cause — the srcDoc workspace rejected the shell's theme updates because `location.origin` in an `about:srcdoc` document is the string `"null"`; the navbar switched while the chart stayed on the boot theme. Fixed and covered by the 37-scenario auto-dark browser regression.
- **Administrative API** (`apps/backend/admin.js`): `ADMIN_API_TOKEN` service-token authorized (constant-time, disabled entirely while unset) — user directory + detail views (challenges, purchases with payment verification status, withdrawals, audit trail), challenge directory, and the withdrawal review workflow (approve/reject/paid with payout reference, invalid-transition rejection, duplicate-action prevention, audit logging). Payout execution (transferring real funds) is deliberately out of scope.
- **Payment lifecycle hardening**: configurable confirmation-depth finality (`PURCHASE_PAYMENT_MIN_CONFIRMATIONS`), late-payment grace window (a verified payment inside `PURCHASE_LATE_GRACE_MINUTES` after expiry still pays — money received is never silently dropped), and a 60s pending-order expiry sweep.
- **Security headers**: strict CSP (`script-src 'self'` + the hashed theme pre-paint script), X-Content-Type-Options, X-Frame-Options SAMEORIGIN, Referrer-Policy, HSTS in production; the terminal boot script is external (`legacy/react-boot.js` with a non-executable JSON data island) and the landing's legacy chain loads as ordered same-origin `<script src>` elements — the whole app runs under the real policy. Optional constant-time token on the test-only `/internal` seams; test-mode rate windows widened for sequential suites.
- **Challenge dashboard** (`ChallengePanel.tsx`): live evaluation metrics, status/stage/expiry, one-click challenge start, violation list and the immutable event timeline; account selector carries one id across journal/evaluation/trading scopes. Root SEO/OG metadata (static fallback + CMS-mirrored dynamic tags). One-command idempotent CMS bootstrap (`apps/backstage/scripts/bootstrap-cms.sh`).

**Database migrations** (additive, idempotent): `openfund_challenges` gains `stage`, `rules_snapshot`, `demo_account_id`, `expires_at`; new tables `challenge_events`, `challenge_equity_days`, `challenge_trailing`; `demo_accounts` UNIQUE(user_id, account_type) replaced by a partial unique index (one free demo per user, many challenge accounts); controlled `dailyLossPct` canonicalization of the legacy `maxDailyLossPct` plan key (never overwrites edited values).

**Bug fixes**: `num(null)` coercion turned an unlimited `timeLimitDays` into a same-second expiry (caught by the new browser E2E); duplicate provisioning when a rules snapshot existed without plan configuration; portfolio analytics now account-scoped for challenge accounts.

**Tests**: backend 351 checks green (siwe 22, trading 54, portfolio 31, products 58, gains 5, unified 11, audit 25, referral 18, **evaluation 48 new**, **admin 25 new**, purchases 54 — receiver enabled, no skips); web typecheck + 82/82 unit; browser E2E: purchase flow 17/17, **challenge lifecycle 15/15 new**, auto-dark theme 37/37, all under the strict CSP.

**Known limitations (honest)**: production payment activation is `BLOCKED_BY_EXTERNAL_CONFIGURATION` — the receiver address, production chain/token, finality policy and payout architecture are owner decisions; no production on-chain payment has been verified (testnet + SIM seam only). Funded-stage provisioning, real payout settlement, rewards and certificates remain planned. The free-trial challenge plan is not purchasable (free plans are `not_purchasable` by design). Directus DB-level column grants remain a documented hardening backlog (the backend stays the sole financial writer). Perpetual execution stays disabled.

## P0 delivery identity and acceptance — unreleased

- Reproduce Chromium auto-dark repainting computed white backgrounds to RGB(18,18,18); explicit `color-scheme: only light` protects public and nested terminal paint without filters or browser-profile changes. The owner Opera setting itself is not verified.
- Restore saved Vela cosmetics before reapplying the application palette, preserving drawings and tool preferences; include real auto-dark/OS-theme screenshot-pixel regression in the existing polish release gate.
- Recover missing frontend-manifest diagnostics without changing backend release identity or financial behavior; missing/unavailable identities now display a warning.
- Add real theme-button regression across public routes, Dashboard and Vela, navigation/reload/restored contexts and both OS preferences; preserve white light and dark-green canvases.
- Correct purchase harness route/session-restoration races without weakening assertions. Preserve historical failure logs and require fresh full-candidate validation.
- Move README tagline once into top branding, organize the requested section sequence and replace stale current screenshots with provenance-labelled P0 evidence. Owner Opera acceptance remains unavailable.
- Use the existing 24-gate pipeline and verified extracted candidate for canonical 8080; no official release, migration of user data or publication is implied.

## Community, native themes and README — unreleased addendum

- Coordinate provider-configured Telegram, Discord and Instagram controls in public Heroes/Footers with authentic icons, native colors, shared dimensions and reduced-motion behavior; absent owner destinations remain unavailable.
- Remove the footer only from Persian gateway Home; preserve its three Hero community controls, English Home and other public footers. Restore viewport fit without clipping or reduced touch targets.
- Correct actual light-mode empty-state, chart-workspace source/semantic-control and authenticated profile-action contrast using shared/native palettes; preserve dark-green identity and all trading/auth/payment logic.
- Replace root light-mode inversion with native public/terminal surfaces and supported Vela theme configuration; preserve official service artwork and five monochrome platform icons.
- Rebuild README around actual architecture, licensing and implementation boundaries; add isolated candidate verification and genuine bilingual light/dark screenshot evidence in [delivery](docs/reviews/community-theme/DELIVERY.md).
- Preserve trading/authentication/payment logic, the user database and real CMS; the requested v0.2.1 conflicts with the current 0.3.0 allocator and remains unallocated.

## Website and repository refresh — candidate

- Reconcile live v0.2.0 publication at main `561e7f3` with the excluded dirty website candidate; local port 8080 startup remains separately unverified.
- Correct dormant Protocol source, Gains provider-specific data limits, payment test coverage, invoice sequence/timing limits and overwritten screenshot provenance. Community destination remains unavailable pending an owner URL.

- Correct official TradingView artwork, add DePay service identification and bilingual developer attribution.
- Present desktop and mobile platforms with truthful Coming Soon states.
- Add shared, accessible Telegram actions to public heroes/footer; terminal excluded.
- Refresh source/release documentation and real candidate screenshots; preserve purchase/payment gates and unified release architecture.

## 2026-11-03 — Wallet profiles, challenge purchases, invoices and withdrawal requests

- Add wallet-profile editing (`PATCH /auth/profile`): display name (1–60 chars) and avatar (https URL or ≤256 KB image data URL) with server-side validation; the wallet identity itself stays immutable.
- Add server-priced challenge purchases (`apps/backend/purchases.js`): idempotent orders snapshot the catalog price from `challenge_plans`; payment instructions (receiver, chain, optional token) come from the `PURCHASE_PAYMENT_*` environment — purchasing stays disabled (`purchases_disabled`) while no approved destination is configured, and no production address is ever committed.
- Add server-side on-chain payment verification with viem (no new dependencies): receipt success, sender, receiver, ERC-20 Transfer or native amount (exact decimal-string unit math), and block-time ordering; `UNIQUE (chain_id, tx_hash)` plus an atomic provisioning transaction guarantees a confirmed payment provisions exactly one `openfund_challenges` record with an auditable payment row, sequence-numbered invoice and event trail. See [ADR 0009](docs/decisions/0009-challenge-purchases-and-payment-verification.md).
- Add the React checkout flow on the challenges page (no legacy runtime edits — a `CheckoutHost` bridges the existing summary dialog), an optional DePay widget gated behind `VITE_DEPAY_WIDGET`/`VITE_DEPAY_WIDGET_URL`, and Prop product pages for purchase/payment history with downloadable dependency-free PDF invoices and withdrawal requests (`#/{locale}/prop/purchases`, `#/{locale}/prop/withdrawals`).
- Add tests: 54 backend purchase/profile/invoice/withdrawal assertions (unit + HTTP, wired into `test:all`) and a 17-check browser E2E (`e2e/test-purchase-flow.cjs`, disposable EIP-6963 signer, full lifecycle through the SIM_TEST_MODE seam). Live-chain verification and production payment activation remain pending an approved destination; challenge rule enforcement stays future work.

## 2026-11-03 — Persian landing motion (merged from main, PR #40)

- Replace the Persian Home cartoon and previous Perpetual machine with original decorative SVG trading interfaces, add pointer-reactive networks, a compact proposed Perpetual feature strip and a Made by Humans badge.
- Retain existing CMS, header/wallet interfaces and English Prop challenge entry; add responsive, keyboard, touch and motion acceptance checks. See [landing evidence](docs/reviews/landing-motion/DELIVERY.md).

## Unreleased

- Correct journal CSV interpretation, percentage drawdown, localized capital and calculator edge cases. Split large notebook exports into restorable files.
- Align analytical filters with Prop history and handle timestamp precision consistently. Split status incidents after silent periods and cancel pending startup probes on shutdown. — integration recovery and unified releases

- Bind manual batch publication to the required successful secret check on the exact main commit, with explicit repository scan configuration.

- Recover the compact shared terminal navigation, account Dashboard layout, EIP-6963 connection and product-network synchronization from preserved unfinished work.
- Preserve account scope in trading reads, mutations and Journal links; keep reviewed-order retry identity and remove invented chart protection levels.
- Add main-only SemVer release packaging, artifact integrity checks, API/frontend diagnostics, approved exact-commit Render deployment and an exact-version local runner.
- Keep production, external wallets and first official release acceptance pending their actual evidence.


## Website navigation repair — 2026-11-02

- Share localized public header/footer destinations across Challenges and editorial pages; expose Resources on Home, repair Team/FAQ aliases and the brandbook download URL, deduplicate footer links, and preserve nested-page language switching.
- Repair Resources disclosure keyboard/touch behavior and tablet/mobile access without changing trading behavior or page content. See [navigation evidence](docs/reviews/website-navigation/DELIVERY.md).

## 2026-11-02 — Compact trading workspace

- Compact both terminals to a 40px application tier and 34px market tier; retain all routes through primary links and More.
- Reuse the dark-green design system with thin dividers, fixed bilingual column geometry, paired fields and always-visible critical risk and order action.
- Add explicit narrow/short-window views and anonymous/authenticated viewport acceptance; preserve trading, market, wallet and chart behavior.
- Record genuine before/after screenshots and [local verification](docs/reviews/terminal-ui/DELIVERY.md); deployment remains separate.

## 2026-11-02 — Unified accounts and trial lifecycle

- Add an owned account-card directory, persistent account navigation and journal module workflows/preferences.
- Provision new trials once in virtual USD; permanently disable zero-equity trials with transactional settlement, audit history and database reactivation/deletion guards. Preserve individual position liquidation and Challenge isolation.
- Add backend estimates, explicit instrument contracts/precision and stop-gap execution; align reporting dates to settlement.
- Restore Book/Trades using verified Gains VOB and real executed-trade resources; retain Vela and proprietary source indicators.
- Add independent five-category settlement fixtures, lifecycle regressions and browser acceptance coverage. See the [delivery evidence](docs/reviews/unified-trading/DELIVERY.md).


Historical entries describe their original changes, including past UI copy. They are not verification of business locations, commercial availability or present capabilities. See [Feature Status](docs/product/FEATURE_STATUS.md).

## 2026-11-02 — Website expansion: FAQ, Growth Partner, Tools Center, Learning Center

- Add four bilingual public sections on the existing shell: a searchable 43-question FAQ hub with categories and shareable question links, a Tools Center with ten deterministic browser-side calculators (position size, margin, liquidation, PnL, funding, risk/reward, risk of ruin, prop drawdown, consistency, CSV journal analyzer), a Learning Center with five paths, 25 lessons and a 40-term glossary, and a pre-launch Growth Partner page.
- Extend Directus additively (faq categories, learning paths/lessons/glossary, tool prose, referral singleton with a prelaunch/live switch) and seed them idempotently from the repository seeds; pages fall back to bundled content with a visible marker when the CMS is unreachable.
- Implement server-authoritative referral attribution: one invite code per wallet identity, a single attribution record at account creation from the of_ref cookie, self-referral impossible, session-scoped summary — with no commission, reward or payout fields anywhere.
- Group the new destinations under a Resources dropdown in the shared header (flat on mobile) and add footer/SEO rows; language switching preserves the destination.
- Add the calculator engine with coded locale-neutral validation, a Unicode-aware Persian search normalizer, 47 frontend tests and 18 backend referral tests, all wired into CI.

## 2026-11-02 — Proprietary chart indicators and interaction repair

- Add original Open Algo V5, Price Action Concepts and Smart Money Concepts to the shared chart catalog before all built-ins; resolve supplied Pine libraries locally.
- Run original calculations in the official Pine worker, preserve input settings across reloads and correct PAC nested secondary execution without changing source algorithms.
- Fix menu stacking, canonical timeframe labels, symbol state and missing-interval fallback; retain genuine candle extremes on live updates.
- Remove native VELA badges and chart footer branding; keep the required linked notice in terminal status and preserve licenses.
- Add source/runtime/provider/browser regressions and English architecture/limitation documentation. Deployment and independent reference conformance remain unverified.

## 2026-11-02 — Repository identity and documentation

- Rebuild the flagship README around Openfund's product strategy, current capabilities, genuine English screenshots and approved branding.
- Establish business/product guides, accurate architecture, a canonical capability register and seven-phase acceptance-based roadmap.
- Translate the integration delivery report and historical UI quotations; replace obsolete documentation captures with immutable historical links.
- Add English prose/comment checks, local link/image checks, Markdown and Mermaid validation to CI; preserve Persian product localization and Render infrastructure.
- Document remaining wallet, deployment, commercial and protocol gates. No MUX/protocol source imported; no application behavior or Render resource changed.

## 2026-11-02 — Integrated trading, account and Render repair

- Prop settlement now scopes retry keys by owner, includes fees and open loss in margin checks, rejects invalid/stale input, serializes protection/cancellation, and supports idempotent partial closes on the existing ledger.
- Engine and Portfolio share Decimal valuation; sub-cent prices retain precision, analytics deduct both fees, liquidation includes close costs, and sampled UTC equity drawdown persists without inventing challenge limits.
- SIWE validates URI/time, atomically consumes nonces and checks signatures on Sepolia or Arbitrum One; cookie-changing requests are ordered, wallet changes clear private state, disconnect revokes sessions, and SSE rechecks session validity.
- Account dialogs link to both products. Shared terminal uses server PnL/liquidation, reports stale/disconnected states, supports partial-close controls and preserves one Prop/Perpetual workspace.
- Home uses the existing nav-less layout and correct Perpetual route, removes a missing asset request and adds lightweight reduced-motion-aware ambient light. Wallet chips wrap on mobile.
- Preserve Render PR #23's graph; correct Directus database keys, public hostname references, service regions, single engine instance and build dependency installation. Extend CI, Blueprint semantic checks and integration/browser regression coverage. No production deployment.


### Shared product terminals, scoped Portfolio and Journal (2026-11-02)

- One reusable viewport-filling trading workspace with product adapters, independent locale/product routes and exact horizontal navigation; public marketing header preserved. Terminal has no surrounding headings, copy, banners or padding.
- Private account/product-scoped PostgreSQL notebooks, tags/classification, owned trade annotations, optimistic edits, atomic metadata restore, JSON/CSV exports, filtering/pagination and journal-core performance views including Edge Score v2 and time/tag reports.
- Read-only official Gains Arbitrum positions, pending orders, wallet history/statistics and per-collateral recent-event analytics. No new execution, fake balances, synthetic market depth or manufactured trades.
- Directus runtime product content and normalized editorial sections with published-only permissions; optional reviewed Render blueprint and same-origin frontend/API hosting.
- Fix realized-PnL column read, account-scoped portfolio queries, arbitrary annotation writes, millisecond-key collisions (legacy notes preserved), stale scoped UI responses and injected wallet connection when WalletConnect is not configured.
- Verification and remaining service dependencies: `docs/reviews/dual-terminals/DELIVERY.md`. No merge or production deploy.

Notable changes are recorded here. Dates should use ISO 8601.

## Unreleased

- Correct journal CSV interpretation, percentage drawdown, localized capital and calculator edge cases. Split large notebook exports into restorable files.
- Align analytical filters with Prop history and handle timestamp precision consistently. Split status incidents after silent periods and cancel pending startup probes on shutdown.

- **Isolated engine measurement:** a dedicated PostgreSQL 17 CI profile creates only simulated accounts at 50/200/1000/2000 scale, verifies actual position counts and fingerprints of all classified financial tables, and records environment, loop and sequential state-view timings. Empty-database and explicit opt-in guards prevent accidental shared-database use; no production capacity is inferred.

- **Fee refund evidence:** record finalized exact-amount Arbitrum DAI transfers with shared unique transaction claims and atomic audit; reject arbitrary references, premature evidence and cross-obligation reuse. Historical records remain intact.

- **Stabilization candidate, not deployed:** real attributed Forex Factory feed
  retrieval, persistent informational cache and eight-locale terminal; historical
  HTML access and populated Actual remain unverified. Composite notification
  pagination and retained verified-payment evidence have Actions regressions.
- **Recovery and accounting:** consistent-snapshot backup drill in isolated CI,
  informational calendar health, conservative pending-refund/unallocated-value
  liabilities and truthful email acceptance. Full current-head CI is required.
- **Review tooling:** strict TypeScript leaf modules, seven-model primary-source
  rulebook research with unverified prices explicitly null, synthetic Oracle
  measurements, and a documented upstream HTML parser correction. No financial
  activation, release publication or production deployment.

- **Final leverage ceilings for every Prop account (ADR 0061).** BTC and ETH 20×, other crypto 15×, forex, stocks, indices and commodities 50×, with a lower market limit always applying, are now the only leverage rule for every challenge. The 5× cap that challenges sold before rules v3 carried is released (`planLeverageCap` in `apps/backend/prop-leverage.js`; frozen snapshots are not rewritten). The Rulebook, the FAQ, the leverage learning note, the challenge catalog and the product rules no longer mention a 5× reference leverage or a kept older limit, in five locales; published CMS copy still equal to the old default shows the new one.

- Directus upgrade readiness (no version change): staged rehearsal of 11.9.1 to 12.6.1 on an isolated
  PostgreSQL 17 database shows Directus 12 locks the current content model without a licence (Core tier:
  25 collections, no custom permission rules; Openfund registers 43 and filters every public read by
  status). The upgrade is blocked on an owner licensing decision; the repository stays on 11.9.1. Adds
  `apps/backstage/upgrade/` (inventory and verification tool, staging harness), a licence preflight in
  `apply_schema.py`, the Render health check on `/server/ping` and explicit `IP_TRUST_PROXY=true` (both
  safe on 11.x), backup/restore guide, production migration and rollback runbook and ADR 0020.

### Openfund Protocol source integration (2026-11-02, branch `feat/openfund-protocol-foundation`)

- **feat(protocol):** imported the complete upstream mux-protocol source (revision `0f70a70b`, GPL-2.0) into `packages/openfund-protocol/` — contracts (margin-trading core, orderbook, liquidity management, governance, tokens, readers), the full test suite, deployment tooling, historical deployment records and the audit report. PROVENANCE.md records the exact revision, scope and a verified finding: the imported HEAD does not compile with its own pinned toolchain (upstream regression in OrderBook.sol — the parent revision compiles cleanly with the identical config).
- **rebrand:** module presented as **Openfund Protocol** with the positioning statement — liquidity aggregation across Gains Network, Hyperliquid and dYdX with intelligent routing (future release; routing/adapters documented as not implemented).
- **docs:** `docs/protocol/{OVERVIEW,ARCHITECTURE,ROUTING,DEVELOPMENT}.md` — imported foundation vs future capabilities, isolation rules and the protocol PR workflow.
- **isolation:** strictly dormant — no app/CI/Render/env changes; module-local lockfile only. Validated: blueprint OK · web tsc + units green · backend suites green (SIWE 22 · trading 54 · portfolio 31 · products 55 · audit 11 on an isolated schema).

### Home visual refresh — clean gateway, motion, original illustrations (2026-11-02, branch `qwen/home-visual-refresh`)

- **feat(home):** descriptive texts removed from the gateway (headline, product titles and CTAs remain; empty CMS fields simply don't render — owner can re-add anytime in Directus).
- **feat(art):** two NEW original illustrations — “evaluation desk” (a focused trader at a glowing terminal, evaluation chips floating above) and “market-data engine” (a market-data engine with a holographic lozenge core, glowing lenses and data ribbons) — in the Ethereum-illustration spirit, fully in the Openfund palette; both internally animated (scan shimmer, floating chips, lens pulses) with reduced-motion support.
- **feat(home):** animated backdrop scene “the gathering” — towers with lit windows, pine groves, a central glowing platform with rising sparks and a floating hologram network; slow parallax drift, twinkles and core pulse, bottom-anchored under the one-screen layout (hidden under reduced-motion).
- **feat(home):** heartbeat strip at the bottom of the single-screen layout — animated beating heart + Heartbeat · Built by traders, for traders (fa) / Heartbeat · Built by traders, for traders (en) — CMS-managed via the home_content note field (newline-separated lines).
- **feat(motion):** staggered entrance choreography (eyebrow → headline → panels → heartbeat), panel hover lift with mint glow, illustration parallax on hover.
- **tests:** CMS E2E **35/35** · content E2E **107/107** (new checks: clean gateway, heartbeat, backdrop, illustrations) · one-screen verified (≤1px slack @1440) · 375px + light mode verified · tsc + build clean.

### Production content overhaul + complete CMS migration (2026-11-01, branch `qwen/content-overhaul`)

- **feat(catalog):** challenge catalog replaced with the researched, adopted specification — Standard (2-phase 8%+5%, $44–$652), One-phase (12%, $74–$666), Instant (no evaluation, 5% trailing, 95% share, $60–$888) and a 14-day Free Trial — with full condition coverage (daily-loss basis + 00:00 UTC+3 reset, static/trailing drawdown, payout cycles, consistency, refunds, min trading days). Provenance in `docs/research/`; unverified items (2-Step Pro/Flex pricing) documented as not-adopted, never fabricated.
- **feat(cms):** complete migration of the public content layer to the existing Directus — new collections `home_content`, `faqs`, `trading_rules`, `legal_documents`, `footer_links` (+translations), `challenge_plans` registered as the editable commercial table (same PostgreSQL table the backend reads), `ui_messages` extended to 412 strings. Home/Rulebook/Markets/landing render from Directus at runtime; edits appear on the next page load without a rebuild; drafts filtered at the public API; whitelisted link destinations; no hardcoded marketing fallback (explicit CMS-unavailable states). Admin guide + coverage report in `docs/backstage/`.
- **feat(content):** professional bilingual copy across Home, Challenges, Markets, Rulebook, FAQ (9 catalog-accurate items), footer and legal; prototype language removed (“sample fee”, “secure payment · instant activation” false claim, “sample plans”, fabricated team personas → role cards); honest not-yet-active disclosures preserved (purchases/payouts/trial provisioning).
- **fix(i18n):** direct route-locale change on the landing (URL edit / link) now re-runs the legacy translation pipeline — the page can no longer show fa text under an /en URL; `Number(null)→0` in the CMS client dropped Instant/Free-Trial plans — fixed; 375px header/footer overflow (wallet chip, unwrapped EN footer links) — fixed.
- **tests:** catalog unit 5/5 · information 6/6 · markets 6/6 · tsc clean · build ok · CMS E2E **35/35** (all 17 mandatory checks: live edits, unpublish, drafts, permissions, no-rebuild, Gains independence, transparency untouched) · content E2E **104/104**.

### Product Gateway, Markets page & unified website navigation (2026-11-01, branch `qwen/product-gateway-markets`)

- **feat(home):** new one-screen product gateway at `#/{locale}/home` ("All Markets, One Trading Platform") with two **original** Openfund vector illustrations (`assets/home/prop-trading.svg`, `assets/home/perpetual-trading.svg` — animated, reduced-motion aware, true brand colors in light mode), two product CTAs, shared header, no footer. Direction B (dual panels) is the default; `?variant=a` previews direction A on the same route.
- **feat(markets):** standalone Markets directory at `#/{locale}/markets` — **Gains Network as the authoritative source**: 488 instruments and categories derived from live metadata (never hardcoded), localized category tabs with data-derived counts, normalized client-side search (English works in fa), live mark prices via the **existing shared Gains adapter/WebSocket** (no second price engine), animated asset-universe hero, Gains-only fields (no fabricated volume/24h/market-cap), and market deep-links that open the symbol directly in the terminal.
- **feat(routing):** `/` is now the gateway (language-aware redirect); the legacy landing moved to `#/{locale}/challenges` **fully preserved** (route locale wins on boot; the language toggle syncs the URL via `history.replaceState` without remounting the legacy runtime). Legacy deep links (`#/markets`, `#/accounts`, `#/how`, `#/team`, `#/rules`, …) migrate to the page that owns the content; unknown hashes fall back to Home.
- **feat(nav):** exactly four menu items in one order on every public page — Trading Challenges / Markets / Trading Rules / Transparency (Trading Challenges / Markets / Trading Rules / Transparency) — from a single authoritative definition (`features/information/content.ts`) over the shared landing header chrome; logo → Home everywhere; terminal's Markets link now opens the Markets page; language switching preserves the page on all five pages.
- **fix(terminal):** ONE narrowly-scoped change — market deep-link boot hook (sessionStorage `of-terminal-symbol`, applied once, only for symbols in Gains metadata). Trading behavior untouched.
- **docs:** `docs/integrations/MARKETS_PAGE.md`, ADR `docs/decisions/0001-product-gateway-routing.md`, delivery report + screenshots in `docs/reviews/gateway-markets/`.
- **tests:** markets unit suite **6/6** · information regression **6/6** · tsc clean · build ok · browser E2E **53/53** (bilingual, responsive 375/1440, deep-links, legacy migration, rulebook/transparency/terminal regressions, zero page errors).

### Bilingual Rulebook and Transparency (2026-11-01)

- Add two React pages in English and Persian using the existing landing chrome, fonts, tokens and theme.
- Separate the documented demo from draft evaluation/payout terms; provide 21 numbered Rulebook sections, section navigation, tables, definitions and explanations.
- Add a labelled sample Transparency dashboard with typed fixtures, derived metrics, accessible charts, chart-period controls and data tables; no reporting API or financial integration changes.
- Preserve page identity when switching locale; add landing navigation/footer links and client-side localized metadata.
- Validation and screenshots: `docs/reviews/bilingual-pages/DELIVERY.md`.

### LuxAlgo Trade Journal integration — native Portfolio (2026-11-01, branch `qwen/portfolio-journal`)

- **feat(portfolio):** native Portfolio page (`#/portfolio`) with **the terminal's own header, fonts and design** (shared topnav, wallet chip, theme/language toggles — fa/en, RTL/LTR, dark/light): overview cards, performance analytics, equity curve (realized-basis, honestly labeled), drawdown, PnL calendar (UTC policy), filterable/paginated trading history, trade details with the ledger, and private trade notes.
- **feat(vendor):** `@luxalgo/journal-core` vendored under `third_party/` (upstream commit `834e7b6`, MIT, PROVENANCE with reproducible esbuild build) — its verified analytics (metrics, equity/drawdown, daily stats, aggregation) power the Portfolio; the Next.js app and importers are intentionally NOT included (single source of truth = Openfund engine).
- **feat(api):** `/portfolio/overview|buckets|trades|trades/:id|notes` (auth-guarded, ownership-scoped, paginated); `trade_notes` table (user-private, separate from authoritative trades).
- **fix(cors):** backend CORS now allows PUT (notes preflight was failing).
- **fix(terminal):** teardown-race guards on periodic functions (clock, renderBook/Trades/Bottom, computeForm, chartOverlay, market stats) — page transitions are error-free now.
- **tests:** portfolio backend suite **31/31** · browser E2E **36/36** (20-step acceptance + isolation + no-import probes) · full matrix green (SIWE 22/22, engine 54/54, regressions 19+9+11 dev, trading 23 + portfolio 36 on build).


### Trading math audit — Gains alignment, Vela position overlays, SL/TP & UI repairs (2026-11-01, branch `qwen/trading-math-vela`)

- **fix(engine, Gains):** closing fee now charged on the **initial** position size (was exit notional — Gains: "fees are always applied on the initial position size"); per-asset-class fee tiers (BTC/ETH 0.035%, crypto 0.05%, forex 0.012%, fallback 0.06%); fixed spread applied to execution (BTC/ETH 0.005%/side, forex 0.005%…); limit/stop fill at the target price without extra spread. All from the official fees-and-spread doc + v10 changelog; assumptions documented and classified (A/B/C).
- **fix(terminal):** SL/TP and Details dialogs were dead in server mode (`+uuid → NaN` id coercion) — fixed; liquidation column NaN fixed (engine-rule liq mapping); positions table rebuilt with fixed readable columns and all three action buttons in fa AND en (round-7 item 1).
- **feat(vela):** live **position overlays** on the chart — native `position` drawing per open trade (entry/SL/TP box with risk:reward zones), updated on SL/TP edits, removed on close/liquidation, symbol-isolated on market switch, restored after refresh; `positionId → drawingId` mapping keeps user drawings untouched.
- **feat(i18n):** Persian/Arabic-Indic numeric input accepted everywhere (normNum: Persian/Arabic-Indic digits and decimal separators) — inputs converted to `inputmode="decimal"`; fa and en produce mathematically identical trades.
- **tests:** engine suite **54/54** with independent Gains-math fixtures (no self-fulfilling expectations) · acceptance E2E extended to **23/23** (Persian digits, Vela overlay + chart/backend SL-TP agreement, Gains-fee accounting) · regressions 18/18 + 9/9 + 11/11 on dev AND build · tsc clean.


### Demo trading platform — 100,000 DAI persistent accounts (2026-11-01, branch `qwen/demo-trading`)

- **feat(trading):** every authenticated user gets ONE free demo account funded with exactly **100,000 virtual DAI** (single atomic idempotent ledger event; concurrent logins cannot double-credit; returning users restore their account, positions and history).
- **feat(engine):** server-authoritative trading engine — market/limit/stop orders (long/short), SL/TP updates, manual close, liquidation monitoring (1 s loop, runs with the browser closed), per-account locking, transactional updates, idempotency keys, stale-price rejection, ownership checks. All money math with decimal.js into NUMERIC(24,10).
- **feat(market-data):** server-side Gains feed (REST bootstrap + WS with the verified ping/pong + seq-gap protocol, 60 s REST resync) — the backend owns execution prices; the client never submits one.
- **feat(api):** `/trading/order`, `/trading/state`, close/protection/cancel (auth-guarded) + **SSE stream** pushing account/positions changes.
- **feat(ui):** TradingBridge connects the existing terminal to the backend (`window.__ofServerTP` provider swap; async submit/close/cancel/SLTP; live PnL from server marks) — unauthenticated visitors keep the labelled client demo.
- **feat(directus):** demo accounts, positions, orders and the append-only ledger are admin-visible with ALL financial fields read-only; public API: no permission (verified).
- **tests:** engine suite **52/52** (funding, PnL/fees, rejections, triggers, SL/TP, liquidation, duplicates, ownership, suspension, reconciliation) · acceptance E2E **17/17** (full wallet→trade→restore→admin scenario) · regressions 18/18 + 9/9 + 11/11 on dev AND build.
- **docs:** `docs/architecture/DEMO_TRADING.md` (architecture, execution rules, formulas, simulation assumptions, testing); audit/resume in `docs/audits/DEMO_TRADING_AUDIT.md`.
- Simulation assumptions are explicit and configurable (fees 0.05%/side, maintenance 10%, no slippage, no funding) — Gains parity is NOT claimed.


### Wallet-based user identity + backstage user management (2026-11-01, branch `qwen/wallet-identity`)

- **feat(auth):** SIWE (EIP-4361) authentication — `apps/backend` (Node 22 + Express + viem): single-use 10-min nonces, domain/chain binding, signature verification for EOAs and EIP-1271 contract wallets, HttpOnly opaque session cookies (hashed ids, 7-day server-side expiry), logout, rate limiting, input validation, audit log, generic error responses.
- **feat(identity):** one wallet = one Openfund user (unique normalized address); a user owns multiple independent challenge records (`openfund_challenges` + `challenge_plans` catalog); ownership enforced per request; suspension blocks login and live sessions; account switching invalidates the session.
- **fix(ui):** wallet area unified into ONE chip template — a single wallet chip (network dot + address + balance) plus a single action chip (sign-in / account / suspended), identical shape, size and radius on both pages and themes (replaces the mixed network/account/sign-in button shapes)
- **feat(frontend):** session UI — sign-in chip (connected ≠ logged in), signing/suspended states, profile panel with wallet/status/registration + challenge list (explicit empty state — no fake purchases); session survives refresh without re-prompting.
- **feat(backstage):** user management in Directus — `openfund_users` / `openfund_challenges` / `challenge_plans` / `audit_log` tracked for admins (search/filter/sort, m2o relations, readonly identity fields); public policy has NO permission on identity tables (verified).
- **docs:** English-only README (25 sections), USER_IDENTITY, WALLET_AUTHENTICATION, DATABASE_SCHEMA, USER_MANAGEMENT, phase-1 audit; new screenshots (wallet modal fa, profile panel).
- **tests:** SIWE matrix 22/22; full-stack session E2E 11/11 (real ECDSA signer behind a mock EIP-1193/EIP-6963 provider); regression 18/18 + round-6 9/9 on dev :5173 and build :4173.


### Round 6 — full content-editing backstage + UI fixes per user review (2026-11-01)

- **feat(cms):** FA-side editing — changing the Persian value in Directus now changes the Persian page (locale.js restores from `ofCmsLandingFa`); EN values unaffected. Editing **any** landing/terminal text (incl. buttons, nav, hero, footer) in both languages is now live.
- **feat(cms):** content-editing UX — `ui_messages` gains `section` (17 fa-labeled page areas) + `label` (friendly editor name); 110 key strings tagged (`tag_sections.py`); raw translation tables hidden from the sidebar; collection icons/notes set. Data Studio sidebar: UI Messages / Navigation / Pages / Site Settings only.
- **feat(wallet):** landing "Sign in with a Web3 wallet" card now opens the real RainbowKit modal (`window.__ofOpenConnect`); the RK modal is translated to Persian (fa not a built-in RK locale — DOM tree-walk translator + RTL) and follows the app language.
- **fix(terminal):** market category pills re-render on language switch (were stuck in the boot language); EN labels capitalized (All/Crypto/Forex/Stocks/Indices/Commodities) — static + Directus updated.
- **feat(terminal):** status bar rebuilt Gains/Hyperliquid-style: live clock with proper half-hour timezone (UTC+4:30), terminal version, live-data status + api.gains.trade source, support link; DEMO badge and garbled copy removed.
- **fix(ui):** header language/theme toggles unified at exactly 32×32 on both pages (width overflow fixed via box-sizing + min-width).
- **feat(footer):** full bilingual office addresses (Shiraz + San Francisco), Persian in fa / English in en; “Developed in San Francisco”.
- WalletConnect projectId still needed for the full remote wallet list (only injected wallets show without it).


### Directus backstage — CMS for landing + terminal (2026-11-01, branch `qwen/directus-cms`)

- **feat(cms):** Directus 11.9.1 (pinned) + PostgreSQL 17 as the official Openfund backstage — docker compose deployment (`infrastructure/directus/compose.yaml`) + verified no-Docker local path (Homebrew postgres, Node 22 runtime).
- **feat(cms):** structured content model: `ui_messages` (+fa/en translations), `navigation_items`, `pages` (SEO), `site_settings`; public read-only policy on **published** content only; no tokens in the frontend.
- **feat(cms):** idempotent schema + seed scripts (`apps/backstage/scripts/`) — imported the current wording: 484 ui_messages (298 landing + 186 terminal labels), 10 navigation items, 2 pages, site settings. Re-runs never overwrite editorial changes.
- **feat(cms):** typed client (`packages/cms-client`, bundled at `apps/web-react/src/cms/client.ts`) — ONE request for all published strings, 2.5 s hard timeout, **silent fallback** to the static translations.json when the backstage is down (site stays fully usable — tested).
- **feat(cms):** both React pages await the CMS fetch before the legacy runtime boots (`window.ofCmsLanding` / `window.ofCmsTerminal` bridges in locale.js / terminal.js); CORS enabled for :5173/:4173.
- **test:** end-to-end live edit verified on dev AND build: change a value in the Data Studio → refresh the React page → the change renders (landing + terminal); fallback verified with the backstage stopped.
- **docs:** new `docs/backstage/` (README, CONTENT_MODEL, LOCAL_SETUP, TRANSLATIONS, PERMISSIONS); TECH_STACK / README / FEATURE_STATUS / MIGRATION_STATUS updated.


### Round 5 — UI polish per user review (2026-11-01, live-verified)

- **fix(terminal):** Openfund "O" chart brand moved to the **bottom-left of the plot** (was inline with the BT/BTC-USD statusline row); hover still reveals "penfund" + "Chart by Openfund Data".
- **fix(terminal):** Vela attribution link removed from the chart face and relocated as a discreet "Charts by Vela ↗" credit in the chart bottom bar — visible on the same screen, per the Apache-2.0 NOTICE requirement.
- **fix(terminal):** header language (EN ◎) / theme (◐) toggle buttons unified at 32px, matching the other icon buttons.
- **fix(landing):** footer credits logos — the blanket dark-mode invert was scoped to the black Render logo only, so the **Gains logo now shows its true teal gradients** (previously inverted to pink/orange); light-mode double-invert preserved for true brand colors in both themes.
- **feat(landing):** wallet connect button now lives in the landing header (`#wallet-root` inside nav-actions, right after the "Enter the terminal" CTA) with the same RainbowKit modal as the terminal; label follows the app language.
- **feat(landing):** new open-source row at the very bottom — GitHub mark + "Always transparent and open source" + "For collaborative development and ongoing user review" (fa/en), plus the FA-only line "the first Iranian open-source business" (auto-hidden in EN).
- Verified live on dev :5173 and build :4173 (Playwright: O position, Vela credit relocation, CTA adjacency, FA-only visibility, full regression 18/18 + fonts audited as Irancell).

### React migration: interactivity parity + wallet (2026-10-31, branch `qwen/react-migration`)

- **feat(react):** React 19 + Vite + TypeScript shell (`apps/web-react`) with both pages live at `http://127.0.0.1:4173/react/` (hash routing `#/` + `#/terminal`); build output lands in repo-root `react/`.
- **feat(wallet):** RainbowKit 2.2 + wagmi + viem + TanStack Query — custom bilingual `ConnectButton.Custom` in the terminal header (Arbitrum Sepolia, connection only, no transactions). Falls back to injected connectors when `VITE_WALLETCONNECT_PROJECT_ID` is unset (getDefaultConfig throws on an empty id).
- **fix(react):** legacy-runtime parity — working language/theme buttons, translations, RTL↔LTR and arrow glyphs in the React pages. Root causes: synthetic `DOMContentLoaded` must bubble (locale.js listens on window); StrictMode double-injection of legacy scripts (now once per page via window guard); RainbowKitProvider's `data-rk` wrapper around the whole app made the translator skip every node (provider now wraps only the wallet button); hash router hijacking in-page anchors (now intercepted, catch-all route added).
- **fix(react):** navigating between pages reloads the app (per-page StrictMode-safe reload timer) so the legacy runtime (Gains WS, intervals, Vela workspace) tears down cleanly.
- **test:** real-browser Playwright E2E — 18/18 functional checks green on dev :5173 and built :4173 (theme, lang/dir, arrows, anchors, market rows, workspace LTR + trade panel right, reload teardown).
- **docs:** README redesigned (gallery from the React app, product + funding-model intro, Mermaid architecture, 9-phase roadmap, tech registry); new `docs/architecture/TECH_STACK.md`; `docs/migration/MIGRATION_STATUS.md` phase-2a fixes recorded.

### Terminal polish round 2 (user review feedback)

- **feat(charts):** the chart is now the **full Vela workspace** (`layout:false` single-chart mode, bundled as `dist/assets/vela-workspace.global.min.js`): native topbar (symbol / timeframe / style / indicator picker), drawing toolbar, status line, bottom bar (clock, ranges), native symbol search with keyboard — replacing the custom chart toolbar entirely. Custom timeframe/indicator buttons removed.
- **fix(gains):** the live WebSocket now speaks the verified Gains protocol (`{op:...}` + mandatory `ping→pong` heartbeat + sequence-gap resubscribe). Previously it used the wrong op shape and never stayed subscribed — prices were static. Verified live: ~90 updates/s, 1803 updates in 20 s.
- **feat(terminal):** symbol switches made inside Vela's own search now sync the whole terminal (stats, order form, book) and vice-versa.
- **feat(terminal):** market dropdown redesigned (Hyperliquid-style): 5 columns (market / live price / 24h change / real funding / real open interest), live in-place price cells with tick flashes, keyboard navigation (⌘K, ↑↓, Enter, ⌘S favorite, Esc) and lazily-fetched 24h change per row.
- **feat(terminal):** real open interest (long/short from Gains metadata) now shown in the stats bar; order book rows animate (depth-bar transitions + mid-price tick flashes, dYdX/Hyperliquid-style).
- chore: removed the superseded core-only Vela bundle.


### Terminal — Vela × Gains (this branch)

- **feat(terminal):** replaced the lightweight-charts demo chart with a real **LuxAlgo Vela** chart (`@luxalgo/vela@0.9.3` global bundle in `dist/assets/vela.global.min.js`), including native crosshair, drawing toolbar, indicators and NOTICE attribution (enabled by default).
- **feat(gains):** verified **Gains Network** market-data integration (`dist/gains-adapter.js`, mirrored in `packages/openfund-gains-adapter/`): 488 live markets from `GET /v1/arbitrum/markets`, mark/index prices from `GET /prices` + the `wss://api.gains.trade/v1/arbitrum/ws` prices channel (auto-reconnect, staleness watchdog), and OHLC candles from `GET /markets/{sym}/candles` for 1m/5m/15m/30m/1h/4h/1d (**1w is not supported by Gains — verified — and is not offered**).
- **feat(charts):** `dist/vela-bridge.js` (mirrored in `packages/openfund-charts/`) mounts Vela with the Gains provider, exposing `setSymbol / setTimeframe / setTheme / resize / destroy`.
- **feat(terminal):** market selector now browses the 488 real Gains markets with category chips + search + watchlist stars; market stats show the real mark, index, 24h high/low/change (from real candles), real hourly funding and the real per-market max leverage (BTC 200×, XAU 4× …) which now clamps the leverage control.
- **feat(terminal):** the simulated demo trading engine now executes against **real Gains marks**; fees/margin/liquidation remain simplified demo assumptions (documented in the on-page "Demo assumptions" dialog). Volume, open interest, order-book depth and trade tape are **not provided by the Gains API** and are either shown as `—` or clearly labelled as simulated presentation views.
- Dark/light themes (persisted) and FA/EN bilingual UI now cover the Vela chart too (`chart.setTheme`, `chart.setLocale` best-effort).
- chore: removed temporary test/screenshot files from `dist/`.


### Documentation and structure

- Define modular Openfund application and adapter boundaries without migrating existing frontend files.
- Establish common agent collaboration rules, integration specifications, feature status, roadmap, security guidance and PR template.

### Existing repository baseline

- Landing/account and terminal prototypes exist in `dist/`.
- Charting dependency installation has been reported, but functional Vela embedding has not been verified.
- Gains SDK and testnet integration have not been verified as operational.

> This document describes the known baseline and scaffold; it is not a claim of implemented trading capabilities.

## Unreleased

- Correct journal CSV interpretation, percentage drawdown, localized capital and calculator edge cases. Split large notebook exports into restorable files.
- Align analytical filters with Prop history and handle timestamp precision consistently. Split status incidents after silent periods and cancel pending startup probes on shutdown. — UI polish batch

- Keep connected wallet actions in a compact accessible header disclosure.
- Restore FA-only two-product Home and Perpetual terminal availability; EN Home uses the existing Prop landing and unsupported product routes redirect.
- Add TradingView as a labelled external market/news footer resource, without claiming a data integration or partnership.
- Synchronize native light/dark terminal and Vela themes through the established preference and iframe lifecycle.



