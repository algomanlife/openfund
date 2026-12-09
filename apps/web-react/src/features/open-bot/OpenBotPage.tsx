import { Link } from 'react-router-dom'
import InformationShell, { Hero, useInformationLocale } from '../information/InformationShell'
import { text, tx, type Localized } from '../information/content'
import { productMark } from '../navigation/products'
import './open-bot.css'

/* /:locale/open-bot: the Open Bot landing page (owner request 2026-12-06).
   Open Bot is a separate Openfund product (github.com/algomanlife/open-bot):
   an alert router that sends TradingView and Openfund chart alerts to the
   user's own DEX accounts. It runs at bot.openfi.cloud; sign-in is limited
   to owner wallets while it is a candidate. It is not connected to Prop
   accounts, challenges or payouts. */
export const OPEN_BOT_URL = 'https://bot.openfi.cloud'
const REPOSITORY = 'https://github.com/algomanlife/open-bot'

const c = {
  title: text('Open Bot', 'اوپن بات'),
  accent: text('Your alerts, routed to your DEX', 'هشدارهای تو، مستقیم به صرافی غیرمتمرکزت'),
  intro: text('Open Bot turns TradingView webhooks and Openfund chart alerts into orders on your own decentralized exchange accounts, with your own keys. It uses the same chart, indicators and Open Oracle prices as Openfund.',
    'اوپن بات وب‌هوک‌های TradingView و هشدارهای نمودار اوپن‌فاند را به سفارش روی حساب‌های خودت در صرافی‌های غیرمتمرکز تبدیل می‌کند، با کلیدهای خودت. همان نمودار، اندیکاتورها و قیمت‌های Open Oracle اوپن‌فاند را به کار می‌برد.'),
  description: text('Open Bot, the Openfund alert router: TradingView webhooks and Openfund chart alerts routed to your own DEX accounts, at bot.openfi.cloud.',
    'اوپن بات، مسیریاب هشدار اوپن‌فاند: وب‌هوک‌های TradingView و هشدارهای نمودار اوپن‌فاند به حساب‌های خودت در صرافی‌های غیرمتمرکز، در bot.openfi.cloud.'),
  open: text('Open Open Bot', 'ورود به اوپن بات'),
  source: text('Source code', 'کد منبع'),
  access: text('Sign-in is open to owner wallets only while Open Bot is a candidate.', 'تا وقتی اوپن بات نسخهٔ آزمایشی است، ورود فقط برای کیف پول‌های مالک باز است.'),
  featuresTitle: text('What it does', 'چه می‌کند'),
  stepsTitle: text('How it works', 'چطور کار می‌کند'),
  noteTitle: text('Separate from Openfund Prop', 'جدا از پراپ اوپن‌فاند'),
  note: text('Open Bot trades on your exchange accounts with your keys. It is not connected to Openfund Prop accounts, challenges, risk limits or payouts, and nothing routes until you arm it.',
    'اوپن بات روی حساب‌های صرافی خودت و با کلیدهای خودت معامله می‌کند. به حساب‌های پراپ، چلنج‌ها، محدودیت‌های ریسک و برداشت‌های اوپن‌فاند وصل نیست و تا وقتی آن را فعال نکنی هیچ سفارشی ارسال نمی‌شود.'),
  apps: text('Prefer a desktop app? See Open Trade', 'اپ دسکتاپ می‌خواهی؟ اوپن ترید را ببین'),
}

const FEATURES: Array<[Localized, Localized]> = [
  [text('One webhook, six DEXes', 'یک وب‌هوک، شش صرافی'), text('A TradingView alert names its exchange: Gains Network, Hyperliquid, dYdX v4, GMX v2, Perpetual Protocol or Bluefin.', 'هر هشدار TradingView صرافی خودش را مشخص می‌کند: Gains Network، Hyperliquid، dYdX v4، GMX v2، Perpetual Protocol یا Bluefin.')],
  [text('The Openfund chart', 'نمودار اوپن‌فاند'), text('The Vela workspace with Open Algo, Price Action Concepts and Smart Money Concepts, on Open Oracle data.', 'محیط Vela با اندیکاتورهای Open Algo، Price Action Concepts و Smart Money Concepts روی داده‌های Open Oracle.')],
  [text('Indicator alert rules', 'قانون‌های هشدار اندیکاتور'), text('Map an indicator alert such as a Bullish CHoCH or a Bearish BOS to opening or closing a position.', 'یک هشدار اندیکاتور مثل CHoCH صعودی یا BOS نزولی را به باز یا بسته کردن پوزیشن وصل کن.')],
  [text('Positions and P&L', 'پوزیشن‌ها و سود و زیان'), text('Accounts, positions, trades, P&L and the alert log in one dashboard, with positions drawn on the chart.', 'حساب‌ها، پوزیشن‌ها، معاملات، سود و زیان و گزارش هشدارها در یک داشبورد، با نمایش پوزیشن‌ها روی نمودار.')],
]

const STEPS: Array<[Localized, Localized]> = [
  [text('Sign in with your wallet', 'با کیف پولت وارد شو'), text('Open Bot uses Sign-In with Ethereum, like Openfund.', 'اوپن بات مثل اوپن‌فاند از ورود با کیف پول (SIWE) استفاده می‌کند.')],
  [text('Connect an exchange', 'یک صرافی وصل کن'), text('Add your own DEX account. Keys stay encrypted on the server you trust.', 'حساب خودت در صرافی غیرمتمرکز را اضافه کن. کلیدها رمزنگاری‌شده روی سروری که به آن اعتماد داری می‌مانند.')],
  [text('Send alerts and arm routing', 'هشدار بفرست و مسیریابی را فعال کن'), text('Point TradingView at your webhook or set rules on the chart, then arm routing.', 'TradingView را به وب‌هوک خودت وصل کن یا روی نمودار قانون بگذار و بعد مسیریابی را فعال کن.')],
]

export default function OpenBotPage() {
  const locale = useInformationLocale()
  const t = (v: Localized) => tx(locale, v)
  return <InformationShell page="open-bot" description={t(c.description)}>
    <Hero locale={locale} page="open-bot" title={t(c.title)} accent={t(c.accent)} intro={t(c.intro)}
      visual={<img className="ob-mark" src={productMark('open-bot')} width="320" height="320" alt="" />}>
      <div className="ob-actions">
        <a className="uk-button uk-button-primary button" href={OPEN_BOT_URL} target="_blank" rel="noopener" data-cta="open-bot-launch">{t(c.open)}</a>
        <a className="uk-button uk-button-default button button-secondary" href={REPOSITORY} target="_blank" rel="noopener">{t(c.source)}</a>
      </div>
      <p className="ob-access">{t(c.access)}</p>
    </Hero>
    <section className="container ob-section" aria-labelledby="ob-features-title">
      <h2 id="ob-features-title">{t(c.featuresTitle)}</h2>
      <ul className="ob-features">{FEATURES.map(([title, body], i) => <li key={i}><b>{t(title)}</b><span>{t(body)}</span></li>)}</ul>
    </section>
    <section className="container ob-section" aria-labelledby="ob-steps-title">
      <h2 id="ob-steps-title">{t(c.stepsTitle)}</h2>
      <ol className="ob-steps">{STEPS.map(([title, body], i) => <li key={i}><b>{t(title)}</b><span>{t(body)}</span></li>)}</ol>
    </section>
    <section className="container ob-section ob-note" aria-labelledby="ob-note-title">
      <h2 id="ob-note-title">{t(c.noteTitle)}</h2>
      <p>{t(c.note)}</p>
      <Link className="text-link" to={`/${locale}/apps`}>{t(c.apps)}</Link>
    </section>
  </InformationShell>
}
