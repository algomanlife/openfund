/* The product landing pages for Open Bot (/:locale/bots), Open Chart
 * (/:locale/charts) and Open Trade (/:locale/trade), built on the layout of
 * the Openfund Prop page (/:locale/challenges): hero with the solar scene,
 * an intro band, a picker block (choose an option, read its facts, act), the
 * features, the steps and short answers (owner request 2026-12-13).
 *
 * Every statement restates what the product does today (OpenBotPage,
 * OpenChartPage, Applications): no prices, figures, partners or promised
 * returns. Copy is bilingual source text; ar, ru, zh-CN, es, fr and de come
 * from the reviewed dictionaries (i18n/content/*.json). */
import { text, type Localized } from '../information/content'
import { applicationCopy as a } from '../applications/content'
import { OPEN_BOT_URL } from '../navigation/products'

export type ProductPageId = 'bots' | 'charts' | 'trade'
export type ProductArt = 'bot' | 'chart' | 'trade'

export interface ProductAction { label: Localized; href: string; external?: boolean }
export interface ProductOption {
  id: string
  name: Localized
  caption: Localized
  tag: Localized
  /** the card in the picker: a label and a short value */
  cardLabel: Localized
  cardValue: Localized
  /** four figures beside the card */
  stats: Array<[Localized, Localized]>
  /** the spec list */
  rows: Array<[Localized, Localized]>
  status: Localized
  action: ProductAction
}
export interface ProductPage {
  id: ProductPageId
  productId: 'open-bot' | 'open-chart' | 'open-trade'
  art: ProductArt
  brand: string
  title: Localized
  description: Localized
  eyebrow: Localized
  headline: Localized
  accent: Localized
  intro: Localized
  primary: ProductAction
  micro: [Localized, Localized, Localized]
  card: { pill: Localized; label: Localized; value: string; track: [Localized, Localized, Localized]; caption: Localized }
  notes: [[Localized, Localized], [Localized, Localized]]
  band: [Localized, Localized]
  picker: { eyebrow: Localized; title: Localized; accent: Localized; lead: Localized; choose: Localized; options: ProductOption[] }
  features: { eyebrow: Localized; title: Localized; items: Array<[Localized, Localized]> }
  steps: { eyebrow: Localized; title: Localized; items: Array<[Localized, Localized]> }
  faq: { eyebrow: Localized; title: Localized; items: Array<[Localized, Localized]> }
  closing: { title: Localized; body: Localized }
}

/* shared labels */
export const productCopy = {
  how: text('How it works', 'چطور کار می‌کند'),
  status: text('Status', 'وضعیت'),
  selected: text('Selected', 'انتخاب‌شده'),
  conceptual: text('Conceptual view', 'نمای مفهومی'),
  alert: text('Alert', 'هشدار'),
  rule: text('Rule', 'قانون'),
  openLong: text('open long', 'باز کردن لانگ'),
  view: text('Our point of view', 'دیدگاه ما'),
  order: text('Order', 'سفارش'),
}

const bot: ProductPage = {
  id: 'bots', productId: 'open-bot', art: 'bot', brand: 'Open Bot',
  title: text('Open Bot: automated trading on your own DEX accounts', 'اوپن بات: معامله‌گری خودکار روی حساب‌های خودت در صرافی‌های غیرمتمرکز'),
  description: text('Open Bot routes TradingView webhooks and Openfund chart alerts to your own decentralized exchange accounts, with your own keys. Nothing routes until you arm it.',
    'اوپن بات وب‌هوک‌های TradingView و هشدارهای نمودار اوپن‌فاند را با کلیدهای خودت به حساب‌هایت در صرافی‌های غیرمتمرکز می‌فرستد. تا وقتی فعالش نکنی، هیچ سفارشی ارسال نمی‌شود.'),
  eyebrow: text('For traders whose rules are already written', 'برای معامله‌گرانی که قانون‌هایشان را نوشته‌اند'),
  headline: text('Your strategy,', 'استراتژی تو،'),
  accent: text('carried out on time.', 'سر وقت اجرا می‌شود.'),
  intro: text('Open Bot turns an alert into an order on your own exchange account. You write the rules; the bot carries them out, with your keys and nothing in between.',
    'اوپن بات هر هشدار را به سفارشی روی حساب خودت در صرافی تبدیل می‌کند. قانون را تو می‌نویسی و بات اجرایش می‌کند؛ با کلیدهای خودت و بدون واسطه.'),
  primary: { label: text('Open Open Bot', 'ورود به اوپن بات'), href: OPEN_BOT_URL, external: true },
  micro: [text('Your keys', 'کلیدهای خودت'), text('Six exchanges', 'شش صرافی'), text('Off until you arm it', 'خاموش تا فعال‌سازی')],
  card: { pill: text('Alert router', 'مسیریاب هشدار'), label: text('Last alert', 'آخرین هشدار'), value: 'BTC · LONG',
    track: [text('Alert', 'هشدار'), text('Rule', 'قانون'), text('Order', 'سفارش')], caption: text('Conceptual view', 'نمای مفهومی') },
  notes: [[text('One webhook', 'یک وب‌هوک'), text('Six DEXes', 'شش صرافی')], [text('Clear rules', 'قانون روشن'), text('Armed by you', 'فعال‌سازی با تو')]],
  band: [text('An alert is only useful when it is acted on.', 'هشدار وقتی ارزش دارد که اجرا شود.'),
    text('Open Bot acts on it, on your account, by your rules.', 'اوپن بات اجرایش می‌کند؛ روی حساب تو و با قانون تو.')],
  picker: {
    eyebrow: text('01 / Alert sources', '۰۱ / منبع هشدار'),
    title: text('Every signal,', 'هر سیگنال،'), accent: text('one route to your account.', 'یک مسیر تا حساب تو.'),
    lead: text('Choose where your alerts come from. Each source follows the same path: alert, rule, order.', 'انتخاب کن هشدارهایت از کجا بیایند. هر منبع همان مسیر را می‌رود: هشدار، قانون، سفارش.'),
    choose: text('Choose an alert source', 'منبع هشدار را انتخاب کن'),
    options: [
      { id: 'tradingview', name: text('TradingView', 'TradingView'), caption: text('Webhook alerts', 'هشدار وب‌هوک'), tag: text('Webhook', 'وب‌هوک'),
        cardLabel: text('Source', 'منبع'), cardValue: text('TradingView webhook', 'وب‌هوک TradingView'),
        stats: [[text('Exchanges', 'صرافی‌ها'), text('6', '۶')], [text('Keys', 'کلیدها'), text('Yours', 'مال خودت')], [text('Routing', 'مسیریابی'), text('After you arm it', 'پس از فعال‌سازی')], [text('Sign-in', 'ورود'), text('Wallet (SIWE)', 'کیف پول (SIWE)')]],
        rows: [[text('Trigger', 'محرک'), text('A TradingView alert sent to your webhook', 'هشدار TradingView که به وب‌هوک تو ارسال می‌شود')],
          [text('Exchange', 'صرافی'), text('Named in the alert: Gains Network, Hyperliquid, dYdX v4, GMX v2, Perpetual Protocol or Bluefin', 'در خود هشدار مشخص می‌شود: Gains Network، Hyperliquid، dYdX v4، GMX v2، Perpetual Protocol یا Bluefin')],
          [text('Order', 'سفارش'), text('Opens or closes a position on your own account', 'پوزیشن را روی حساب خودت باز یا بسته می‌کند')],
          [text('Log', 'گزارش'), text('Every alert is recorded in the alert log', 'هر هشدار در گزارش هشدارها ثبت می‌شود')]],
        status: text('Candidate · owner wallets only', 'نسخهٔ آزمایشی · فقط کیف پول‌های مالک'),
        action: { label: text('Open Open Bot', 'ورود به اوپن بات'), href: OPEN_BOT_URL, external: true } },
      { id: 'chart', name: text('Openfund chart', 'نمودار اوپن‌فاند'), caption: text('Alerts set on the chart', 'هشدار روی نمودار'), tag: text('Chart', 'نمودار'),
        cardLabel: text('Source', 'منبع'), cardValue: text('Openfund chart alert', 'هشدار نمودار اوپن‌فاند'),
        stats: [[text('Data', 'داده'), text('Open Oracle', 'Open Oracle')], [text('Keys', 'کلیدها'), text('Yours', 'مال خودت')], [text('Routing', 'مسیریابی'), text('After you arm it', 'پس از فعال‌سازی')], [text('Chart', 'نمودار'), text('Vela', 'Vela')]],
        rows: [[text('Trigger', 'محرک'), text('A price or drawing alert on the Openfund chart', 'هشدار قیمت یا ترسیم روی نمودار اوپن‌فاند')],
          [text('Chart', 'نمودار'), text('The Vela workspace on Open Oracle prices', 'محیط Vela روی قیمت‌های Open Oracle')],
          [text('Order', 'سفارش'), text('Opens or closes a position on your own account', 'پوزیشن را روی حساب خودت باز یا بسته می‌کند')],
          [text('Positions', 'پوزیشن‌ها'), text('Drawn on the chart and listed in the dashboard', 'روی نمودار رسم و در داشبورد فهرست می‌شوند')]],
        status: text('Candidate · owner wallets only', 'نسخهٔ آزمایشی · فقط کیف پول‌های مالک'),
        action: { label: text('Open Open Bot', 'ورود به اوپن بات'), href: OPEN_BOT_URL, external: true } },
      { id: 'indicator', name: text('Indicator rules', 'قانون اندیکاتور'), caption: text('Signals from an indicator', 'سیگنال از اندیکاتور'), tag: text('Indicator', 'اندیکاتور'),
        cardLabel: text('Source', 'منبع'), cardValue: text('Bullish CHoCH: open', 'CHoCH صعودی: باز کردن'),
        stats: [[text('Indicators', 'اندیکاتورها'), text('3', '۳')], [text('Keys', 'کلیدها'), text('Yours', 'مال خودت')], [text('Routing', 'مسیریابی'), text('After you arm it', 'پس از فعال‌سازی')], [text('Data', 'داده'), text('Open Oracle', 'Open Oracle')]],
        rows: [[text('Trigger', 'محرک'), text('An indicator alert such as a Bullish CHoCH or a Bearish BOS', 'هشدار اندیکاتور مثل CHoCH صعودی یا BOS نزولی')],
          [text('Indicators', 'اندیکاتورها'), text('Open Algo, Price Action Concepts and Smart Money Concepts', 'Open Algo، Price Action Concepts و Smart Money Concepts')],
          [text('Rule', 'قانون'), text('Maps the alert to opening or closing a position', 'هشدار را به باز یا بسته کردن پوزیشن وصل می‌کند')],
          [text('Order', 'سفارش'), text('Sent to your own account once routing is armed', 'پس از فعال‌سازی مسیریابی به حساب خودت ارسال می‌شود')]],
        status: text('Candidate · owner wallets only', 'نسخهٔ آزمایشی · فقط کیف پول‌های مالک'),
        action: { label: text('Open Open Bot', 'ورود به اوپن بات'), href: OPEN_BOT_URL, external: true } },
    ],
  },
  features: { eyebrow: text('02 / What it does', '۰۲ / چه می‌کند'), title: text('Built for rules you can read', 'ساخته‌شده برای قانون‌هایی که می‌شود خواند'), items: [
    [text('One webhook, six DEXes', 'یک وب‌هوک، شش صرافی'), text('A TradingView alert names its exchange: Gains Network, Hyperliquid, dYdX v4, GMX v2, Perpetual Protocol or Bluefin.', 'هر هشدار TradingView صرافی خودش را مشخص می‌کند: Gains Network، Hyperliquid، dYdX v4، GMX v2، Perpetual Protocol یا Bluefin.')],
    [text('The Openfund chart', 'نمودار اوپن‌فاند'), text('The Vela workspace with Open Algo, Price Action Concepts and Smart Money Concepts, on Open Oracle data.', 'محیط Vela با اندیکاتورهای Open Algo، Price Action Concepts و Smart Money Concepts روی داده‌های Open Oracle.')],
    [text('Indicator alert rules', 'قانون‌های هشدار اندیکاتور'), text('Map an indicator alert such as a Bullish CHoCH or a Bearish BOS to opening or closing a position.', 'یک هشدار اندیکاتور مثل CHoCH صعودی یا BOS نزولی را به باز یا بسته کردن پوزیشن وصل کن.')],
    [text('Positions and P&L', 'پوزیشن‌ها و سود و زیان'), text('Accounts, positions, trades, P&L and the alert log in one dashboard, with positions drawn on the chart.', 'حساب‌ها، پوزیشن‌ها، معاملات، سود و زیان و گزارش هشدارها در یک داشبورد، با نمایش پوزیشن‌ها روی نمودار.')],
  ] },
  steps: { eyebrow: text('03 / How it works', '۰۳ / چطور کار می‌کند'), title: text('Three steps to your first routed alert', 'سه قدم تا نخستین هشدار اجراشده'), items: [
    [text('Sign in with your wallet', 'با کیف پولت وارد شو'), text('Open Bot uses Sign-In with Ethereum, like Openfund.', 'اوپن بات مثل اوپن‌فاند از ورود با کیف پول (SIWE) استفاده می‌کند.')],
    [text('Connect an exchange', 'یک صرافی وصل کن'), text('Add your own DEX account. Keys stay encrypted on the server you trust.', 'حساب خودت در صرافی غیرمتمرکز را اضافه کن. کلیدها رمزنگاری‌شده روی سروری که به آن اعتماد داری می‌مانند.')],
    [text('Send alerts and arm routing', 'هشدار بفرست و مسیریابی را فعال کن'), text('Point TradingView at your webhook or set rules on the chart, then arm routing.', 'TradingView را به وب‌هوک خودت وصل کن یا روی نمودار قانون بگذار و بعد مسیریابی را فعال کن.')],
  ] },
  faq: { eyebrow: text('04 / Before you start', '۰۴ / پیش از شروع'), title: text('Short answers', 'پاسخ‌های کوتاه'), items: [
    [text('Is Open Bot connected to Openfund Prop?', 'آیا اوپن بات به پراپ اوپن‌فاند وصل است؟'), text('No. Open Bot trades on your exchange accounts with your keys. It is not connected to Openfund Prop accounts, challenges, risk limits or payouts.', 'خیر. اوپن بات روی حساب‌های صرافی خودت و با کلیدهای خودت معامله می‌کند و به حساب‌های پراپ، چلنج‌ها، محدودیت‌های ریسک و برداشت‌های اوپن‌فاند وصل نیست.')],
    [text('Who can sign in today?', 'الان چه کسی می‌تواند وارد شود؟'), text('Sign-in is open to owner wallets only while Open Bot is a candidate.', 'تا وقتی اوپن بات نسخهٔ آزمایشی است، ورود فقط برای کیف پول‌های مالک باز است.')],
    [text('Can it trade without me?', 'آیا بدون من معامله می‌کند؟'), text('Nothing routes until you arm it, and you can disarm routing at any time.', 'تا وقتی فعالش نکنی هیچ سفارشی ارسال نمی‌شود و هر وقت بخواهی می‌توانی مسیریابی را غیرفعال کنی.')],
  ] },
  closing: { title: text('Your rules, carried out automatically.', 'قوانین تو، به‌صورت خودکار اجرا می‌شود.'), body: text('Open Bot runs at bot.openfi.cloud. Its source code is public.', 'اوپن بات در bot.openfi.cloud اجرا می‌شود و کد منبعش عمومی است.') },
}

const chart: ProductPage = {
  id: 'charts', productId: 'open-chart', art: 'chart', brand: 'Open Chart',
  title: text('Open Chart: free charts for every market, no sign-up', 'اوپن چارت: نمودار رایگان برای همهٔ بازارها، بدون ثبت‌نام'),
  description: text('Open Chart is the Openfund chart with symbol tabs, Openfund indicators and Open Oracle prices. Free in your browser, no sign-up; connect a wallet to save your charts.',
    'اوپن چارت نمودار اوپن‌فاند با تب نمادها، اندیکاتورهای اوپن‌فاند و قیمت‌های Open Oracle است؛ رایگان در مرورگر و بدون ثبت‌نام. برای ذخیرهٔ نمودارها کیف پولت را وصل کن.'),
  eyebrow: text('For traders who read before they act', 'برای معامله‌گرانی که پیش از اقدام، می‌خوانند'),
  headline: text('Every market,', 'همهٔ بازارها،'),
  accent: text('in one clear view.', 'در یک نگاه روشن.'),
  intro: text('Open Chart puts crypto, forex, stocks, indices and commodities side by side in tabs. It is free, runs in your browser and needs no account.',
    'اوپن چارت رمزارز، فارکس، سهام، شاخص‌ها و کالاها را در تب‌ها کنار هم می‌گذارد؛ رایگان است، در مرورگر اجرا می‌شود و حساب کاربری نمی‌خواهد.'),
  primary: { label: text('Open the chart', 'باز کردن نمودار'), href: 'openchart' },
  micro: [text('Free', 'رایگان'), text('No sign-up', 'بدون ثبت‌نام'), text('Open Oracle prices', 'قیمت‌های Open Oracle')],
  card: { pill: text('Symbol tabs', 'تب نمادها'), label: text('Open tabs', 'تب‌های باز'), value: 'BTC · EUR/USD · XAU',
    track: [text('Choose', 'انتخاب'), text('Read', 'خواندن'), text('Save', 'ذخیره')], caption: text('Conceptual view', 'نمای مفهومی') },
  notes: [[text('Up to 12 tabs', 'حداکثر ۱۲ تب'), text('One workspace', 'یک فضای کار')], [text('Saved to your wallet', 'ذخیره در کیف پولت'), text('When you connect it', 'وقتی وصلش کنی')]],
  band: [text('A clear chart comes before a good decision.', 'نمودار روشن، پیش از تصمیم درست می‌آید.'),
    text('Open Chart is free, in your browser, with no sign-up.', 'اوپن چارت رایگان است؛ در مرورگر و بدون ثبت‌نام.')],
  picker: {
    eyebrow: text('01 / Ways to chart', '۰۱ / راه‌های استفاده'),
    title: text('One chart,', 'یک نمودار،'), accent: text('wherever you work.', 'هر جا که کار می‌کنی.'),
    lead: text('The same Openfund chart, in the browser, inside the terminal or on your desktop.', 'همان نمودار اوپن‌فاند؛ در مرورگر، درون ترمینال یا روی دسکتاپ.'),
    choose: text('Choose where to chart', 'محل استفاده را انتخاب کن'),
    options: [
      { id: 'web', name: text('Open Chart web', 'اوپن چارت وب'), caption: text('Free, no sign-up', 'رایگان، بدون ثبت‌نام'), tag: text('Browser', 'مرورگر'),
        cardLabel: text('Price', 'هزینه'), cardValue: text('Free', 'رایگان'),
        stats: [[text('Tabs', 'تب‌ها'), text('Up to 12', 'تا ۱۲')], [text('Sign-up', 'ثبت‌نام'), text('None', 'ندارد')], [text('Data', 'داده'), text('Open Oracle', 'Open Oracle')], [text('Saving', 'ذخیره'), text('With a wallet', 'با کیف پول')]],
        rows: [[text('Markets', 'بازارها'), text('Crypto, forex, stocks, indices and commodities', 'رمزارز، فارکس، سهام، شاخص‌ها و کالاها')],
          [text('Indicators', 'اندیکاتورها'), text('Open Algo, Price Action Concepts and Smart Money Concepts', 'Open Algo، Price Action Concepts و Smart Money Concepts')],
          [text('Saving', 'ذخیره'), text('Connect your wallet to save tabs, indicators and drawings', 'برای ذخیرهٔ تب‌ها، اندیکاتورها و ترسیم‌ها کیف پولت را وصل کن')],
          [text('Install', 'نصب'), text('None — runs in your browser', 'ندارد؛ در مرورگر اجرا می‌شود')]],
        status: text('Available', 'در دسترس'),
        action: { label: text('Open the chart', 'باز کردن نمودار'), href: 'openchart' } },
      { id: 'terminal', name: text('In the terminal', 'درون ترمینال'), caption: text('Next to your orders', 'کنار سفارش‌هایت'), tag: text('Terminal', 'ترمینال'),
        cardLabel: text('Where', 'کجا'), cardValue: text('Web Terminal', 'ترمینال وب'),
        stats: [[text('Tabs', 'تب‌ها'), text('Up to 12', 'تا ۱۲')], [text('Account', 'حساب'), text('Your wallet', 'کیف پولت')], [text('Data', 'داده'), text('Open Oracle', 'Open Oracle')], [text('Orders', 'سفارش'), text('Same screen', 'همان صفحه')]],
        rows: [[text('Where', 'کجا'), text('The Open Chart page of the Openfund terminal', 'صفحهٔ اوپن چارت در ترمینال اوپن‌فاند')],
          [text('Charts', 'نمودارها'), text('Symbol tabs, symbol search and charts saved per wallet', 'تب نمادها، جست‌وجوی نماد و نمودارهای ذخیره‌شده برای هر کیف پول')],
          [text('Orders', 'سفارش'), a.webOrders],
          [text('Account', 'حساب'), a.webAccount]],
        status: text('Available', 'در دسترس'),
        action: { label: a.open, href: 'prop/openchart' } },
      { id: 'desktop', name: a.desktopName, caption: text('Up to four charts', 'تا چهار نمودار'), tag: text('Desktop', 'دسکتاپ'),
        cardLabel: text('Layout', 'چیدمان'), cardValue: text('1 to 4 charts', '۱ تا ۴ نمودار'),
        stats: [[text('Charts', 'نمودارها'), text('Up to 4', 'تا ۴')], [text('Systems', 'سیستم‌عامل'), text('3', '۳')], [text('Version', 'نسخه'), text('Beta', 'بتا')], [text('Ticket', 'تیکت'), text('Floating', 'شناور')]],
        rows: [[text('Charts', 'نمودارها'), a.deskCharts], [text('Orders', 'سفارش'), a.deskOrders], [text('Install', 'نصب'), a.deskInstall], [text('Status', 'وضعیت'), a.deskStatus]],
        status: a.deskStatus,
        action: { label: text('See Open Trade', 'دیدن اوپن ترید'), href: 'trade' } },
    ],
  },
  features: { eyebrow: text('02 / What you get', '۰۲ / چه می‌گیری'), title: text('A full chart, without the friction', 'نمودار کامل، بدون دردسر'), items: [
    [text('Symbol tabs', 'تب نمادها'), text('Keep up to 12 markets open as tabs and switch between them in one click.', 'تا ۱۲ بازار را در تب‌ها باز نگه دار و با یک کلیک بینشان جابه‌جا شو.')],
    [text('Openfund indicators', 'اندیکاتورهای اوپن‌فاند'), text('Open Algo, Price Action Concepts and Smart Money Concepts on the Vela chart.', 'Open Algo، Price Action Concepts و Smart Money Concepts روی نمودار Vela.')],
    [text('Open Oracle prices', 'قیمت‌های Open Oracle'), text('Prices come from Open Oracle, the Openfund price aggregation service.', 'قیمت‌ها از Open Oracle، سامانهٔ تجمیع قیمت اوپن‌فاند، می‌آیند.')],
    [text('Saved to your wallet', 'ذخیره در کیف پولت'), text('Connect a wallet to keep your tabs, indicators and drawings between visits.', 'کیف پولت را وصل کن تا تب‌ها، اندیکاتورها و ترسیم‌هایت بین بازدیدها بمانند.')],
  ] },
  steps: { eyebrow: text('03 / How it works', '۰۳ / چطور کار می‌کند'), title: text('From a symbol to a saved workspace', 'از یک نماد تا یک فضای کار ذخیره‌شده'), items: [
    [text('Open the chart', 'نمودار را باز کن'), text('No sign-up and no installation: it opens in your browser.', 'بدون ثبت‌نام و نصب؛ در مرورگرت باز می‌شود.')],
    [text('Add your markets', 'بازارهایت را اضافه کن'), text('Search a symbol and open it in a new tab.', 'نماد را جست‌وجو کن و در تب تازه‌ای باز کن.')],
    [text('Connect to save', 'برای ذخیره وصل شو'), text('Connect your wallet to save tabs, indicators and drawings.', 'برای ذخیرهٔ تب‌ها، اندیکاتورها و ترسیم‌ها کیف پولت را وصل کن.')],
  ] },
  faq: { eyebrow: text('04 / Before you start', '۰۴ / پیش از شروع'), title: text('Short answers', 'پاسخ‌های کوتاه'), items: [
    [text('Is Open Chart really free?', 'آیا اوپن چارت واقعاً رایگان است؟'), text('Yes. It runs in your browser with no sign-up and no fee.', 'بله. در مرورگر و بدون ثبت‌نام و هزینه اجرا می‌شود.')],
    [text('Can I trade from the chart?', 'آیا می‌توانم از روی نمودار معامله کنم؟'), text('Open Chart is for reading markets. To place orders, use the chart inside the Openfund terminal or the Open Trade desktop app.', 'اوپن چارت برای خواندن بازار است. برای ثبت سفارش از نمودار درون ترمینال اوپن‌فاند یا اپ دسکتاپ اوپن ترید استفاده کن.')],
    [text('Where are my charts saved?', 'نمودارهایم کجا ذخیره می‌شوند؟'), text('Without a wallet nothing is saved. With a connected wallet, your tabs, indicators and drawings are saved to it.', 'بدون کیف پول چیزی ذخیره نمی‌شود. با کیف پول متصل، تب‌ها، اندیکاتورها و ترسیم‌هایت برای همان کیف پول ذخیره می‌شوند.')],
  ] },
  closing: { title: text('Read every market at a glance.', 'همهٔ بازارها را در یک نگاه بخوان.'), body: text('Professional charts with symbol tabs: free, in your browser, with no sign-up.', 'نمودار حرفه‌ای با تب نمادها؛ رایگان، در مرورگر و بدون ثبت‌نام.') },
}

const trade: ProductPage = {
  id: 'trade', productId: 'open-trade', art: 'trade', brand: 'Open Trade',
  title: text('Open Trade: the Openfund trading app for desktop and web', 'اوپن ترید: اپلیکیشن معامله‌گری اوپن‌فاند برای دسکتاپ و وب'),
  description: text('Open Trade is the Openfund trading window: up to four independent charts, a compact watchlist and a floating order ticket, for macOS, Windows and Linux, next to the Web Terminal.',
    'اوپن ترید پنجرهٔ معاملاتی اوپن‌فاند است: تا چهار نمودار مستقل، واچ‌لیست فشرده و تیکت سفارش شناور برای macOS، ویندوز و لینوکس، در کنار ترمینال وب.'),
  eyebrow: text('For traders who want a focused desk', 'برای معامله‌گرانی که میز کار متمرکز می‌خواهند'),
  headline: text('Your trading desk,', 'میز معامله‌گری تو،'),
  accent: text('built around the chart.', 'حول نمودار ساخته شده.'),
  intro: text('Open Trade brings the chart, the watchlist and the order ticket into one light window. Trade from the desktop app or the Web Terminal, on the same Openfund accounts.',
    'اوپن ترید نمودار، واچ‌لیست و تیکت سفارش را در یک پنجرهٔ سبک کنار هم می‌آورد. از اپ دسکتاپ یا ترمینال وب، روی همان حساب‌های اوپن‌فاند معامله کن.'),
  primary: { label: text('Get the app', 'دریافت اپلیکیشن'), href: 'apps' },
  micro: [text('Up to four charts', 'تا چهار نمودار'), text('macOS, Windows, Linux', 'macOS، ویندوز، لینوکس'), text('Same accounts', 'همان حساب‌ها')],
  card: { pill: text('Desktop beta', 'بتای دسکتاپ'), label: text('Layout', 'چیدمان'), value: '2 × 2',
    track: [text('Watchlist', 'واچ‌لیست'), text('Chart', 'نمودار'), text('Ticket', 'تیکت')], caption: text('Conceptual view', 'نمای مفهومی') },
  notes: [[text('Floating ticket', 'تیکت شناور'), text('Or docked', 'یا متصل')], [text('Keyboard shortcuts', 'میان‌برهای صفحه‌کلید'), text('For every panel', 'برای هر پنل')]],
  band: [text('The difference is the workflow, not the quality.', 'تفاوت در شیوهٔ کار است، نه کیفیت.'),
    text('Both connect to the same Openfund accounts.', 'هر دو به همان حساب‌های اوپن‌فاند متصل می‌شوند.')],
  picker: {
    eyebrow: text('01 / Web or desktop', '۰۱ / وب یا دسکتاپ'),
    title: text('Two ways to trade,', 'دو راه برای معامله،'), accent: text('one set of accounts.', 'یک مجموعه حساب.'),
    lead: a.compareIntro,
    choose: text('Choose your workspace', 'فضای کارت را انتخاب کن'),
    options: [
      { id: 'desktop', name: a.desktopName, caption: a.desktopTag, tag: text('Desktop', 'دسکتاپ'),
        cardLabel: text('Layout', 'چیدمان'), cardValue: text('1 to 4 charts', '۱ تا ۴ نمودار'),
        stats: [[text('Charts', 'نمودارها'), text('Up to 4', 'تا ۴')], [text('Systems', 'سیستم‌عامل'), text('3', '۳')], [text('Version', 'نسخه'), text('Beta', 'بتا')], [text('Ticket', 'تیکت'), text('Floating', 'شناور')]],
        rows: [[a.rowBest, a.deskBest], [a.rowCharts, a.deskCharts], [a.rowOrders, a.deskOrders], [a.rowAccount, a.deskAccount], [a.rowAnalytics, a.deskAnalytics], [a.rowInstall, a.deskInstall]],
        status: a.deskStatus,
        action: { label: text('Get the app', 'دریافت اپلیکیشن'), href: 'apps' } },
      { id: 'web', name: a.web, caption: a.webTag, tag: text('Browser', 'مرورگر'),
        cardLabel: text('Install', 'نصب'), cardValue: text('None', 'ندارد'),
        stats: [[text('Products', 'محصولات'), text('Prop · Perpetual', 'پراپ · پرپچوال')], [text('Install', 'نصب'), text('None', 'ندارد')], [text('Analytics', 'تحلیل'), text('Radar · Heatmap', 'رادار · نقشهٔ حرارتی')], [text('Account', 'حساب'), text('Your wallet', 'کیف پولت')]],
        rows: [[a.rowBest, a.webBest], [a.rowCharts, a.webCharts], [a.rowOrders, a.webOrders], [a.rowAccount, a.webAccount], [a.rowAnalytics, a.webAnalytics], [a.rowInstall, a.webInstall]],
        status: a.webStatus,
        action: { label: a.open, href: 'prop/trade' } },
    ],
  },
  features: { eyebrow: text('02 / What it does', '۰۲ / چه می‌کند'), title: a.otFeaturesTitle, items: [
    [a.motion1, a.motion1Body],
    [a.motion2, a.motion2Body],
    [text('One set of accounts', 'یک مجموعه حساب'), text('The desktop app and the Web Terminal connect to the same Openfund accounts.', 'اپ دسکتاپ و ترمینال وب به همان حساب‌های اوپن‌فاند متصل می‌شوند.')],
    [text('Checked installers', 'فایل نصب قابل بررسی'), text('Every installer is published on GitHub with its SHA-256 checksum.', 'هر فایل نصب همراه با چک‌سام SHA-256 روی GitHub منتشر می‌شود.')],
  ] },
  steps: { eyebrow: text('03 / How it works', '۰۳ / چطور کار می‌کند'), title: a.guide, items: [
    [text('Choose your platform', 'سیستم‌عامل را انتخاب کن'), text('Download the installer for macOS, Windows or Linux, or open the Web Terminal.', 'فایل نصب macOS، ویندوز یا لینوکس را دریافت کن یا ترمینال وب را باز کن.')],
    [text('Check and install', 'بررسی و نصب کن'), text('Compare the SHA-256 checksum, then install. The beta is unsigned, so your system asks you to confirm.', 'چک‌سام SHA-256 را مقایسه کن و نصب کن. بتا امضا نشده و سیستم‌عامل از تو تأیید می‌گیرد.')],
    [a.step2, text('Your positions, orders and activity appear in the strip under the charts.', 'پوزیشن‌ها، سفارش‌ها و فعالیت‌هایت در نوار زیر نمودارها دیده می‌شوند.')],
  ] },
  faq: { eyebrow: text('04 / Before you download', '۰۴ / پیش از دانلود'), title: text('Short answers', 'پاسخ‌های کوتاه'), items: [
    [text('Why does my system warn me?', 'چرا سیستم‌عامل هشدار می‌دهد؟'), text('Open Trade is an unsigned beta. Check the SHA-256 checksum before installing; your operating system warns because the build is not signed.', 'اوپن ترید یک بتای بدون امضاست. پیش از نصب چک‌سام SHA-256 را بررسی کن؛ سیستم‌عامل به این دلیل هشدار می‌دهد که نسخه امضا نشده است.')],
    [a.faq2, a.answer2],
    [text('Is there a mobile app?', 'نسخهٔ موبایل هم هست؟'), text('Not yet. The Web Terminal works in a mobile browser.', 'هنوز نه. ترمینال وب در مرورگر موبایل کار می‌کند.')],
  ] },
  closing: { title: text('Your trading desk, on your desktop.', 'میز معامله‌گری تو، روی دسکتاپ.'), body: text('The Openfund trading app for desktop: one focused workspace for the way you trade.', 'اپلیکیشن معامله‌گری اوپن‌فاند برای دسکتاپ؛ یک فضای کاری متمرکز برای سبک معامله‌گری تو.') },
}

export const PRODUCT_PAGES: Record<ProductPageId, ProductPage> = { bots: bot, charts: chart, trade }
