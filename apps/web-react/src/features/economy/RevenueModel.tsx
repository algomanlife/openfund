import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import InformationShell, { Hero, useInformationLocale } from '../information/InformationShell'
import { labels, number, text as t, type Locale } from '../information/content'
import { apiFetch } from '../../session/useOpenfundSession'
import EconomyNav from './EconomyNav'
import { Field, Kpi, usd } from './ui'
import { SIZES, runScenario, type Inputs } from './scenario'
import DirArrow from '../../ui/DirArrow'

const intro = t('Openfund is not a prop firm that earns when traders fail. It measures traders fairly, finds the strategies that keep working and connects them to real capital, so that trader and company profit together. This page shows how it earns, what it owes and what it keeps in reserve.', 'اوپن‌فاند پراپی نیست که از شکست معامله‌گران سود کند. معامله‌گران را منصفانه می‌سنجد، استراتژی‌هایی را که پایدار کار می‌کنند پیدا می‌کند و آن‌ها را به سرمایهٔ واقعی وصل می‌کند تا معامله‌گر و شرکت با هم سود کنند. این صفحه نشان می‌دهد اوپن‌فاند چگونه درآمد کسب می‌کند، چه تعهداتی دارد و چه مقدار ذخیره نگه می‌دارد.')

const FLOW = [
  [t('Fair entry', 'ورود منصفانه'), t('A Free Trial, or a challenge bought at a server-set catalog price and verified on-chain.', 'تست رایگان، یا چلنجی که با قیمت تعیین‌شده در سرور خریده و پرداختش روی زنجیره تأیید می‌شود.')],
  [t('Execution without friction', 'اجرای بدون اصطکاک'), t('Zero spread, zero slippage and stop-loss and take-profit filled at their levels, priced by Open Oracle — approved and being built into the engine.', 'اسپرد صفر، لغزش صفر و اجرای حد ضرر و حد سود دقیقاً روی سطح، با قیمت اوپن اوراکل — مصوب و در حال پیاده‌سازی در موتور.')],
  [t('Evaluation', 'ارزیابی'), t('The trader trades a simulated account under the published rule version.', 'معامله‌گر روی حساب شبیه‌سازی‌شده و طبق نسخهٔ منتشرشدهٔ قوانین معامله می‌کند.')],
  [t('Pass or fail', 'قبولی یا مردودی'), t('The evaluation engine decides from closed results and loss limits.', 'موتور ارزیابی بر اساس نتایج بسته‌شده و حدود زیان تصمیم می‌گیرد.')],
  [t('Funded simulation', 'حساب فاندد شبیه‌سازی‌شده'), t('Qualified traders continue on a simulated account that can earn rewards.', 'معامله‌گران واجد شرایط روی حساب شبیه‌سازی‌شدهٔ دارای پاداش ادامه می‌دهند.')],
  [t('Rewards', 'پاداش'), t('Withdrawals are reviewed, approved and transferred; each step is recorded separately.', 'برداشت‌ها بررسی، تأیید و منتقل می‌شوند و هر گام جداگانه ثبت می‌شود.')],
  [t('Obligations & reserves', 'تعهدات و ذخایر'), t('Revenue first covers rewards owed, commissions, expenses and management-set reserves.', 'درآمد ابتدا پاداش‌های بدهکار، کمیسیون‌ها، هزینه‌ها و ذخایر تعیین‌شده توسط مدیریت را پوشش می‌دهد.')],
  [t('Real capital', 'سرمایهٔ واقعی'), t('The goal: proven traders trade company capital on real markets and share the profit with Openfund. Verified free capital above $500,000 is required.', 'هدف: معامله‌گران اثبات‌شده با سرمایهٔ شرکت در بازار واقعی معامله می‌کنند و سود را با اوپن‌فاند تقسیم می‌کنند. سرمایهٔ آزاد تأییدشدهٔ بالای ۵۰۰٬۰۰۰ دلار لازم است.')],
] as const

/* ADR 0069: the revenue streams, in order of importance, each with its state */
const STREAMS = [
  [t('Share of real-capital profit', 'سهم از سود سرمایهٔ واقعی'), t('The core business. Openfund allocates its own capital to proven traders and strategies and keeps a share of the realized profit. Not active yet: it starts with Live Market Access.', 'کسب‌وکار اصلی. اوپن‌فاند سرمایهٔ خود را به معامله‌گران و استراتژی‌های اثبات‌شده می‌سپارد و سهمی از سود تحقق‌یافته را برمی‌دارد. هنوز فعال نیست و با اتصال به بازار آغاز می‌شود.')],
  [t('Challenge fees and commission', 'کارمزد چلنج و کمیسیون'), t('Evaluation fees and a fixed, published trading commission fund the measurement, operations, rewards and reserves. They are priced for a fair test, not for failure.', 'کارمزد ارزیابی و کمیسیون معاملاتی ثابت و منتشرشده، هزینهٔ سنجش، عملیات، پاداش‌ها و ذخایر را تأمین می‌کنند. قیمت آن‌ها برای آزمونی منصفانه تعیین شده است، نه برای شکست.')],
  [t('Strategy and data licensing', 'لایسنس استراتژی و داده'), t('Verified strategies, signals or aggregate data for firms and institutions, only with the trader’s consent. Planned; terms are pending.', 'استراتژی‌ها، سیگنال‌ها یا دادهٔ تجمیعی تأییدشده برای شرکت‌ها و نهادها، فقط با رضایت معامله‌گر. برنامه‌ریزی‌شده؛ شرایط آن هنوز تعیین نشده است.')],
] as const

/* ADR 0069: approved for every account; the engine change is planned */
const GUARANTEE = [
  [t('Zero spread', 'اسپرد صفر'), t('Market orders open and close at the Open Oracle price. No spread on either side.', 'سفارش‌های بازار با قیمت اوپن اوراکل باز و بسته می‌شوند؛ بدون اسپرد در هیچ سو.')],
  [t('Zero slippage', 'لغزش صفر'), t('A market order fills at the price the server holds when it accepts the order; a pending order at its target.', 'سفارش بازار با قیمتی اجرا می‌شود که سرور هنگام پذیرش سفارش در اختیار دارد؛ سفارش در انتظار با قیمت هدف خودش.')],
  [t('Exact stop-loss and take-profit', 'حد ضرر و حد سود دقیق'), t('A position closes at its level even when the price jumps through it, including around high-impact news.', 'پوزیشن حتی وقتی قیمت از سطح عبور کند، دقیقاً روی همان سطح بسته می‌شود؛ حتی در زمان خبرهای مهم.')],
  [t('Real capital included', 'شامل سرمایهٔ واقعی'), t('On real-capital accounts the trader is credited at the guaranteed price; any difference from the market fill is a cost borne by Openfund.', 'در حساب‌های با سرمایهٔ واقعی، معامله‌گر با قیمت تضمین‌شده تسویه می‌شود و هر اختلاف با اجرای بازار، هزینه‌ای است که اوپن‌فاند می‌پردازد.')],
] as const

/* ADR 0069: marketing programs are acquisition costs, not revenue */
const PROGRAMS = [
  [t('Openfund Premium League', 'لیگ پریمیوم اوپن‌فاند'), 'tournament'],
  [t('Migration to Openfund', 'مهاجرت به اوپن‌فاند'), 'migrate'],
  [t('Airdrop', 'ایردراپ'), 'airdrop'],
  [t('Free Trial', 'تست رایگان'), 'challenges'],
  [t('Ambassador (IB)', 'سفیر (IB)'), 'ambassador'],
] as const

const TERMS = [
  [t('Simulated Trading', 'معاملات شبیه‌سازی‌شده'), t('Orders fill at the Open Oracle price inside Openfund. No position exists on any exchange and no market risk is taken by anyone.', 'سفارش‌ها با قیمت اوپن اوراکل داخل اوپن‌فاند اجرا می‌شوند؛ هیچ پوزیشنی روی صرافی وجود ندارد و ریسک بازاری متوجه کسی نیست.')],
  [t('Evaluation Accounts', 'حساب‌های ارزیابی'), t('Simulated accounts used to measure a trader against published targets and loss limits.', 'حساب‌های شبیه‌سازی‌شده برای سنجش معامله‌گر در برابر اهداف و حدود زیان منتشرشده.')],
  [t('Simulated Funded Accounts', 'حساب‌های فاندد شبیه‌سازی‌شده'), t('Still simulated. Rewards are paid by Openfund from its own funds according to the rules — not from market profits.', 'همچنان شبیه‌سازی‌شده‌اند. پاداش را اوپن‌فاند طبق قوانین از منابع خود می‌پردازد، نه از سود بازار.')],
  [t('Real Market Execution', 'اجرا در بازار واقعی'), t('Orders placed with Openfund-owned capital on a real venue (Gains Network). Only in Live Market Access, only after approvals and only when enabled.', 'سفارش با سرمایهٔ متعلق به اوپن‌فاند در بازار واقعی (Gains Network)؛ فقط در اتصال به بازار، پس از تأییدها و تنها در صورت فعال‌سازی.')],
  [t('Realized Trading PnL', 'سود و زیان معاملاتی تحقق‌یافته'), t('Profit or loss of a closed real position, verified from the venue, before costs.', 'سود یا زیان پوزیشن واقعی بسته‌شده، تأییدشده از بازار، پیش از هزینه‌ها.')],
  [t('Trader Reward', 'پاداش معامله‌گر'), t('A payment to a trader: simulated-account rewards, or the trader share of distributable live profit.', 'پرداخت به معامله‌گر: پاداش حساب شبیه‌سازی‌شده یا سهم او از سود قابل‌توزیع واقعی.')],
  [t('Company Revenue', 'درآمد شرکت'), t('The Openfund share of real-capital profit, confirmed challenge sales minus refunds and chargebacks, trading commission and, later, licensing income.', 'سهم اوپن‌فاند از سود سرمایهٔ واقعی، فروش تأییدشدهٔ چلنج منهای بازپرداخت و برگشتی، کمیسیون معاملات و در آینده درآمد لایسنس.')],
  [t('Execution Cost', 'هزینهٔ اجرا'), t('On real capital, the difference between the guaranteed price and the market fill. Openfund bears it; the trader never does.', 'در سرمایهٔ واقعی، اختلاف قیمت تضمین‌شده با اجرای بازار. این هزینه را اوپن‌فاند می‌پردازد، نه معامله‌گر.')],
  [t('Available Capital', 'سرمایهٔ در دسترس'), t('Treasury balance minus every obligation, reserve and existing allocation. Unknown whenever any input is missing.', 'موجودی خزانه منهای همهٔ تعهدات، ذخایر و تخصیص‌های موجود؛ در صورت نبود هر ورودی، نامعلوم.')],
] as const

/* Research: each entry names its publisher, scope and the exact metric definition. */
const SOURCES = [
  { name: t('Topstep — Risk Disclosure (2025 performance statistics, Jan–Dec 2025)', 'Topstep — افشای ریسک (آمار عملکرد ۲۰۲۵، ژانویه تا دسامبر ۲۰۲۵)'), url: 'https://www.topstep.com/risk-disclosure', note: t('Firm-published, not independently audited. 16.8% of Trading Combines started were completed and advanced to the Funded level; 51.8% of individual participants advanced in at least one Combine; 33.3% of Funded-level participants received a payout; 0.71% of Express Funded traders were moved to a Live Funded Account. Futures, one firm; mixes simulated and live stages.', 'منتشرشده توسط خود شرکت، بدون حسابرسی مستقل. ۱۶٫۸٪ از Combineهای آغازشده به سطح فاندد رسیدند؛ ۵۱٫۸٪ از افراد دست‌کم در یک Combine موفق شدند؛ ۳۳٫۳٪ از شرکت‌کنندگان سطح فاندد پرداخت دریافت کردند؛ ۰٫۷۱٪ از معامله‌گران Express Funded به حساب واقعی منتقل شدند. فقط فیوچرز و یک شرکت.') },
  { name: t('Finance Magnates — “Only 7% of 300,000 Prop Trading Accounts Achieved Payouts” (2024, FPFX Tech data)', 'Finance Magnates — «فقط ۷٪ از ۳۰۰٬۰۰۰ حساب پراپ به پرداخت رسیدند» (۲۰۲۴، داده‌های FPFX Tech)'), url: 'https://www.financemagnates.com/forex/analysis/exclusive-only-7-of-300000-prop-trading-accounts-achieved-payouts/', note: t('Aggregate of firms using one technology provider. Reported share of accounts that achieved a payout ≈ 7%; average payout ≈ 4% of plan size. Measures accounts, not unique traders, and is not an industry-wide census.', 'مجموع شرکت‌های مشتری یک ارائه‌دهندهٔ فناوری. سهم حساب‌های دارای پرداخت حدود ۷٪ و میانگین پرداخت حدود ۴٪ اندازهٔ حساب گزارش شده است. واحد سنجش حساب است، نه معامله‌گر یکتا؛ سرشماری کل صنعت نیست.') },
  { name: t('FTMO — company statements as reported by CoinLaw (accessed Nov 2026)', 'FTMO — اظهارات شرکت به نقل از CoinLaw (دسترسی: نوامبر ۲۰۲۶)'), url: 'https://coinlaw.io/ftmo-statistics/', note: t('FTMO publishes cumulative rewards paid (company claim, > $650M) but no pass rate. Any FTMO pass-rate figure seen online is a third-party estimate.', 'FTMO مجموع پاداش‌های پرداخت‌شده را (ادعای شرکت، بیش از ۶۵۰ میلیون دلار) منتشر می‌کند اما نرخ قبولی منتشر نمی‌کند؛ هر نرخ قبولی منتسب به FTMO برآورد اشخاص ثالث است.') },
  { name: t('Payout-to-revenue ratios (secondary estimates)', 'نسبت پرداخت به درآمد (برآوردهای ثانویه)'), url: 'https://alexfirdaus.com/perp-prop-firm-economics/', note: t('Published estimates range widely (e.g. one firm’s monthly books at 65–82%; other estimates of 35–55% for a large firm). No audited industry average exists; Openfund therefore shows this ratio only from its own records on the Transparency page.', 'برآوردهای منتشرشده بسیار پراکنده‌اند (مثلاً دفاتر ماهانهٔ یک شرکت ۶۵ تا ۸۲٪ و برآوردهای دیگر ۳۵ تا ۵۵٪ برای یک شرکت بزرگ). میانگین حسابرسی‌شده‌ای برای صنعت وجود ندارد؛ از این رو اوپن‌فاند این نسبت را فقط از سوابق خود در صفحهٔ شفافیت نشان می‌دهد.') },
]

const ASSUMPTIONS = [
  { label: t('Conservative', 'محافظه‌کارانه'), values: { passRatePct: 6, activationRatePct: 75, firstPayoutRatePct: 20, avgTotalPayoutUsd: 600, attributedIbPct: 10, averageTraderSplitPct: 85 } },
  { label: t('Base', 'پایه'), values: { passRatePct: 10, activationRatePct: 85, firstPayoutRatePct: 33, avgTotalPayoutUsd: 1000, attributedIbPct: 20, averageTraderSplitPct: 85 } },
  { label: t('Stress', 'تنش'), values: { passRatePct: 20, activationRatePct: 95, firstPayoutRatePct: 55, avgTotalPayoutUsd: 1800, attributedIbPct: 70, averageTraderSplitPct: 75 } },
] as const

function Scenario({ locale }: { locale: Locale }) {
  const [inputs, setInputs] = useState<Inputs>({ challengesSold: 1000, mix: { 10000: 40, 25000: 30, 50000: 20, 100000: 10 }, prices: { 10000: 0, 25000: 0, 50000: 0, 100000: 0 },
    ...ASSUMPTIONS[1].values, ambassadorSharePct: 20, operatingCostsUsd: 20000, reservePct: 25, refundRatePct: 2, existingPayoutLiabilitiesUsd: 0 })
  const [priceSource, setPriceSource] = useState<'catalog' | 'manual' | 'loading'>('loading')
  useEffect(() => {
    void apiFetch('/purchases/plans').then(r => {
      const plan = (r.data?.plans || []).find((p: { slug: string }) => p.slug === 'standard')
      if (plan?.priceUsd) { setInputs(v => ({ ...v, prices: Object.fromEntries(SIZES.map(k => [k, Number(plan.priceUsd[k]) || 0])) })); setPriceSource('catalog') } else setPriceSource('manual')
    }).catch(() => setPriceSource('manual'))
  }, [])
  const out = useMemo(() => runScenario(inputs), [inputs])
  const num = (key: keyof Inputs) => ({ type: 'number', min: 0, step: 'any', value: String(inputs[key]), onChange: (e: { target: { value: string } }) => setInputs(v => ({ ...v, [key]: Math.max(0, Number(e.target.value) || 0) })) })
  const rate = (key: keyof Inputs, min = 0, max = 100) => ({ ...num(key), min, max, onChange: (e: { target: { value: string } }) => setInputs(v => ({
    ...v, [key]: Math.max(min, Math.min(max, Number(e.target.value) || 0)),
  })) })
  const nested = (group: 'mix' | 'prices', k: string) => ({ type: 'number', min: 0, step: 'any', value: String(inputs[group][k]), onChange: (e: { target: { value: string } }) => { setInputs(v => ({ ...v, [group]: { ...v[group], [k]: Math.max(0, Number(e.target.value) || 0) } })); if (group === 'prices') setPriceSource('manual') } })
  return <div className="econ-calc">
    <div className="econ-panel">
      <div className="econ-banner" role="note">{t('SCENARIO ONLY. Every input is hypothetical and editable. Results are not company figures, not treasury balances and not forecasts. Defaults for pass and payout rates are illustrative values informed by, but not equal to, the sources below.', 'فقط سناریو. همهٔ ورودی‌ها فرضی و قابل ویرایش‌اند. نتایج، آمار شرکت، موجودی خزانه یا پیش‌بینی نیستند. مقادیر پیش‌فرض نرخ قبولی و پرداخت، نمایشی و الهام‌گرفته از منابع زیرند و با آن‌ها برابر نیستند.')[locale]}</div>
      <div className="econ-form">
        {ASSUMPTIONS.map(preset => <button key={preset.label.en} type="button" className="button" onClick={() =>
          setInputs(previous => ({ ...previous, ...preset.values }))}>{preset.label[locale]}</button>)}
        <Field label={t('Challenges sold', 'تعداد چلنج فروخته‌شده')[locale]}><input {...num('challengesSold')} /></Field>
        <Field label={t('Refunds, % of gross', 'بازپرداخت، ٪ ناخالص')[locale]}><input {...rate('refundRatePct')} /></Field>
        {SIZES.map(k => <Field key={'m' + k} label={`${t('Mix weight', 'وزن ترکیب')[locale]} ${Number(k) / 1000}K`}><input {...nested('mix', k)} /></Field>)}
        {SIZES.map(k => <Field key={'p' + k} label={`${t('Price', 'قیمت')[locale]} ${Number(k) / 1000}K (USD)`} hint={priceSource === 'catalog' ? t('Loaded from the live catalog', 'بارگیری‌شده از کاتالوگ فعلی')[locale] : undefined}><input {...nested('prices', k)} /></Field>)}
        <Field label={t('Pass rate %', 'نرخ قبولی ٪')[locale]}><input {...rate('passRatePct')} /></Field>
        <Field label={t('First payout rate % (of activated accounts)', 'نرخ اولین پاداش ٪ (از حساب‌های فعال‌شده)')[locale]}><input {...rate('firstPayoutRatePct')} /></Field>
        <Field label={t('Average total payout per paid trader (USD)', 'میانگین کل پاداش هر دریافت‌کننده (دلار)')[locale]}><input {...num('avgTotalPayoutUsd')} /></Field>
        <Field label={t('Sales eligible for ambassador commission %', 'فروش مشمول کمیسیون سفیر ٪')[locale]}><input {...rate('ambassadorSharePct')} /></Field>
        <Field label={t('Funded activation rate %', 'نرخ فعال‌سازی حساب فاندد ٪')[locale]}><input {...rate('activationRatePct')} /></Field>
        <Field label={t('IB-attributed share of payouts %', 'سهم پرداخت‌های منتسب به IB ٪')[locale]}><input {...rate('attributedIbPct')} /></Field>
        <Field label={t('Average trader profit share %', 'میانگین سهم سود تریدر ٪')[locale]}><input {...rate('averageTraderSplitPct', 75)} /></Field>
        <Field label={t('Existing payout liabilities (USD)', 'تعهدات پرداخت موجود (دلار)')[locale]}><input {...num('existingPayoutLiabilitiesUsd')} /></Field>
        <Field label={t('Operating costs (USD)', 'هزینه‌های عملیاتی (دلار)')[locale]}><input {...num('operatingCostsUsd')} /></Field>
        <Field label={t('Reserves, % of remaining', 'ذخایر، ٪ از باقی‌مانده')[locale]}><input {...rate('reservePct')} /></Field>
      </div>
    </div>
    <div className="econ-panel" aria-live="polite">
      <h3>{t('Scenario result', 'نتیجهٔ سناریو')[locale]}</h3>
      <div className="econ-list">
        {([['Gross Revenue', out.gross], ['Net Revenue', out.net], ['Trader Payouts', -out.payouts], ['Ambassador Commissions (10%)', -out.commissions], ['Operating Costs', -out.opex], ['Remaining Capital', out.remaining], ['Reserves', -out.reserves]] as const).map(([k, v]) => <div key={k}><span>{k}</span><span>{usd(v, locale)}</span></div>)}
        <div className="total"><span>{t('Available Allocatable Capital', 'سرمایهٔ قابل تخصیص موجود')[locale]} ({t('scenario', 'سناریو')[locale]})</span><span>{usd(out.available, locale)}</span></div>
      </div>
      <dl className="econ-list">
        <div><dt>{t('Expected funded activations', 'فعال‌سازی‌های مورد انتظار')[locale]}</dt><dd>{number(out.funded, locale, { maximumFractionDigits: 1 })}</dd></div>
        <div><dt>{t('Expected payout recipients', 'دریافت‌کنندگان مورد انتظار')[locale]}</dt><dd>{number(out.recipients, locale, { maximumFractionDigits: 1 })}</dd></div>
        <div><dt>{t('Associated IB payout obligations', 'تعهدات پرداخت به IB')[locale]}</dt><dd>{usd(out.ibPayouts, locale)}</dd></div>
        <div><dt>{t('Total payout obligations', 'کل تعهدات پرداخت')[locale]}</dt><dd>{usd(out.payoutLiabilities, locale)}</dd></div>
        <div><dt>{t('Illustrative treasury allocation (59%)', 'تخصیص نمونه به خزانه (۵۹٪)')[locale]}</dt><dd>{usd(out.estimatedTreasuryAllocation, locale)}</dd></div>
        <div><dt>{t('Illustrative operating allocation (41%)', 'تخصیص نمونه به عملیات (۴۱٪)')[locale]}</dt><dd>{usd(out.estimatedOperationsAllocation, locale)}</dd></div>
        <div><dt>{t('Payout coverage from modeled allocation', 'پوشش پرداخت با تخصیص سناریو')[locale]}</dt><dd>{out.payoutCoverage === null ? '—' : number(out.payoutCoverage, locale, { style: 'percent', maximumFractionDigits: 1 })}</dd></div>
      </dl>
      <p className="econ-source">{t('This scenario applies 59/41 to sales net of modeled refunds. The operating policy still requires confirmation of the allocation base. Trader payout estimates multiply sales, pass rate, activation rate, payout rate and average total payout.', 'در این سناریو، تقسیم ۵۹/۴۱ پس از کسر بازپرداخت فرضی اعمال می‌شود. مبنای تخصیص عملیاتی هنوز نیازمند تأیید است. پرداخت تخمینی از ضرب فروش، نرخ قبولی، نرخ فعال‌سازی، نرخ پرداخت و میانگین پرداخت به دست می‌آید.')[locale]}</p>
      <div style={{ marginTop: 14 }}><Kpi label={t('Live program threshold', 'آستانهٔ برنامهٔ بازار واقعی')[locale]} value={usd(500000, locale, 0)} note={t('Real eligibility uses verified treasury data only — see Transparency.', 'احراز واقعی فقط از دادهٔ تأییدشدهٔ خزانه استفاده می‌کند؛ صفحهٔ شفافیت را ببین.')[locale]} /></div>
    </div>
  </div>
}

export default function RevenueModel() {
  const locale = useInformationLocale()
  return <InformationShell page="revenue-model" description={intro[locale]}>
    <Hero locale={locale} page="revenue-model" title={t('How the Openfund', 'اقتصاد اوپن‌فاند')[locale]} accent={t('economy works.', 'چگونه کار می‌کند.')[locale]} intro={intro[locale]}>
      <EconomyNav locale={locale} current="revenue-model" />
    </Hero>
    <div className="container">
      <section className="econ-section" id="model"><div className="section-top"><div><span className="eyebrow">01 / {t('BUSINESS MODEL', 'مدل کسب‌وکار')[locale]}</span><h2>{t('From purchase to capital.', 'از خرید تا سرمایه.')[locale]}</h2></div></div>
        <div className="econ-flow" role="list">{FLOW.map(([title, body], i) => <div role="listitem" key={i}><strong>{title[locale]}</strong>{body[locale]}</div>)}</div>
      </section>
      <section className="econ-section" id="streams"><div className="section-top"><div><span className="eyebrow">02 / {t('REVENUE STREAMS', 'منابع درآمد')[locale]}</span><h2>{t('We earn when traders win.', 'ما وقتی سود می‌کنیم که معامله‌گر ببرد.')[locale]}</h2></div></div>
        <div className="econ-grid three">{STREAMS.map(([title, body]) => <div className="econ-panel" key={title.en}><h3>{title[locale]}</h3><p className="econ-msg">{body[locale]}</p></div>)}</div>
        <p className="econ-source">{t('Marketing programs are acquisition costs, not revenue:', 'برنامه‌های بازاریابی هزینهٔ جذب‌اند، نه درآمد:')[locale]} {PROGRAMS.map(([name, route], i) => <span key={route + i}>{i ? ' · ' : ''}<Link className="text-link" to={`/${locale}/${route}`}>{name[locale]}</Link></span>)}</p>
      </section>
      <section className="econ-section" id="execution"><div className="section-top"><div><span className="eyebrow">03 / {t('EXECUTION GUARANTEE', 'تضمین اجرا')[locale]}</span><h2>{t('Nothing lost to friction.', 'هیچ چیز به خاطر اصطکاک از دست نمی‌رود.')[locale]}</h2></div></div>
        <div className="info-table-wrap"><table><tbody>{GUARANTEE.map(([term, body]) => <tr key={term.en}><th scope="row">{term[locale]}</th><td>{body[locale]}</td></tr>)}</tbody></table></div>
        <p className="econ-source">{t('Approved for every account: Free Trial, challenge, funded and real capital. It is being built into the trading engine and the chart; until it ships, the engine still applies its former fixed spread. The published commission stays and is the only trading charge.', 'برای همهٔ حساب‌ها مصوب است: تست رایگان، چلنج، فاندد و سرمایهٔ واقعی. در حال پیاده‌سازی در موتور معاملات و چارت است و تا انتشار آن، موتور همچنان اسپرد ثابت قبلی را اعمال می‌کند. کمیسیون منتشرشده باقی می‌ماند و تنها هزینهٔ معامله است.')[locale]}</p>
      </section>
      <section className="econ-section" id="terms"><div className="section-top"><div><span className="eyebrow">04 / {t('DEFINITIONS', 'تعاریف')[locale]}</span><h2>{t('Simulated is not real.', 'شبیه‌سازی، واقعی نیست.')[locale]}</h2></div></div>
        <div className="info-table-wrap"><table><tbody>{TERMS.map(([term, body]) => <tr key={term.en}><th scope="row">{term[locale]}</th><td>{body[locale]}</td></tr>)}</tbody></table></div>
      </section>
      <section className="econ-section" id="flows"><div className="section-top"><div><span className="eyebrow">05 / {t('REVENUE, COSTS & RESERVES', 'درآمد، هزینه و ذخایر')[locale]}</span><h2>{t('Where each dollar goes.', 'هر دلار کجا می‌رود.')[locale]}</h2></div></div>
        <div className="econ-grid three">
          <div className="econ-panel"><h3>{t('Inflows', 'ورودی‌ها')[locale]}</h3><p className="econ-msg">{t('Verified challenge payments and commission to the treasury wallet; with Live Market Access, the Openfund share of realized real-capital profit, its main income.', 'پرداخت‌های تأییدشدهٔ چلنج و کمیسیون به کیف پول خزانه؛ با اتصال به بازار، سهم اوپن‌فاند از سود تحقق‌یافتهٔ سرمایهٔ واقعی که درآمد اصلی آن است.')[locale]}</p></div>
          <div className="econ-panel"><h3>{t('Obligations', 'تعهدات')[locale]}</h3><p className="econ-msg">{t('Approved trader rewards, recognized ambassador commissions, unsettled live profit shares, verified expenses payable and recorded liabilities.', 'پاداش‌های تأییدشده، کمیسیون‌های شناسایی‌شدهٔ سفیران، سهم‌های تسویه‌نشدهٔ سود واقعی، هزینه‌های تأییدشدهٔ پرداخت‌نشده و بدهی‌های ثبت‌شده.')[locale]}</p></div>
          <div className="econ-panel"><h3>{t('Reserves & allocation', 'ذخایر و تخصیص')[locale]}</h3><p className="econ-msg">{t('Operational and risk reserves set explicitly by management, then capital already allocated to live traders. What remains is allocatable.', 'ذخایر عملیاتی و ریسک که مدیریت صریحاً تعیین می‌کند و سپس سرمایهٔ قبلاً تخصیص‌یافته به معامله‌گران واقعی. باقی‌مانده قابل تخصیص است.')[locale]}</p></div>
        </div>
        <p className="econ-source">{t('The live figures for each item are on the Transparency page; this page explains the model and never shows them as scenario output.', 'اعداد واقعی هر مورد در صفحهٔ شفافیت است؛ این صفحه مدل را توضیح می‌دهد و آن‌ها را به‌عنوان خروجی سناریو نشان نمی‌دهد.')[locale]} <Link className="text-link" to={`/${locale}/transparency`}>{labels.transparency[locale]} <DirArrow kind="external" /></Link></p>
      </section>
      <section className="econ-section" id="payout-policy">
        <h2>{t('Funded payout policy', 'سیاست پرداخت حساب فاندد')[locale]}</h2>
        <p>{t('These terms describe the planned policy for newly activated accounts. Existing accounts follow their issued terms. Staff review each request and record verified manual settlement.', 'این جدول سیاست برنامه‌ریزی‌شده برای حساب‌های تازه فعال‌شده را نشان می‌دهد. حساب‌های موجود تابع شرایط زمان صدور خود هستند. کارکنان هر درخواست را بررسی و تسویهٔ دستی تأییدشده را ثبت می‌کنند.')[locale]}</p>
        <div className="info-table-wrap"><table>
          <thead><tr>
            <th scope="col">{t('Cycle', 'چرخه')[locale]}</th>
            <th scope="col">{t('Trader', 'معامله‌گر')[locale]}</th>
            <th scope="col">{t('Eligible IB', 'IB واجد شرایط')[locale]}</th>
            <th scope="col">{t('Openfund without eligible IB', 'اوپن‌فاند در نبود IB واجد شرایط')[locale]}</th>
          </tr></thead>
          <tbody>{([
            [t('7 days', '۷ روز'), 75], [t('14 days', '۱۴ روز'), 85],
            [t('21 days', '۲۱ روز'), 90], [t('Monthly', 'ماهانه'), 100],
          ] as const).map(([cycle, trader]) => <tr key={cycle.en}>
            <th scope="row">{cycle[locale]}</th>
            {[trader, 100 - trader, 100 - trader].map((share, index) =>
              <td key={index}>{number(share / 100, locale, { style: 'percent' })}</td>)}
          </tr>)}</tbody>
        </table></div>
        <p>{t('On 1,000 DAI of eligible profit in a 7-day cycle, the trader receives 750 DAI and the eligible IB receives 250 DAI. If there is no eligible IB, Openfund retains 250 DAI. An ordinary referral may earn a purchase commission under its own terms. An IB may qualify separately for funded payout participation after the trader payment is verified.', 'از ۱٬۰۰۰ دای سود واجد شرایط در چرخهٔ ۷روزه، تریدر ۷۵۰ دای و IB واجد شرایط ۲۵۰ دای دریافت می‌کنند. اگر IB واجد شرایط وجود نداشته باشد، ۲۵۰ دای سهم اوپن‌فاند است. معرفی عادی می‌تواند طبق شرایط خودش کمیسیون خرید داشته باشد. سهم IB از پرداخت فاندد تنها پس از تأیید پرداخت تریدر واجد شرایط تسویه می‌شود.')[locale]}</p>
      </section>
      <section className="econ-section" id="research"><div className="section-top"><div><span className="eyebrow">06 / {t('INDUSTRY RESEARCH', 'پژوهش صنعت')[locale]}</span><h2>{t('Single firms, not averages.', 'آمار یک شرکت، نه میانگین صنعت.')[locale]}</h2></div></div>
        <p className="econ-msg">{t('Prop-trading firms rarely publish audited outcome data. Each figure below belongs to one publisher, scope and definition, and must not be read as an industry average.', 'شرکت‌های پراپ به‌ندرت دادهٔ حسابرسی‌شدهٔ نتایج منتشر می‌کنند. هر عدد زیر متعلق به یک ناشر، دامنه و تعریف مشخص است و نباید میانگین صنعت تلقی شود.')[locale]}</p>
        <ol className="econ-sources">{SOURCES.map(s => <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer">{s.name[locale]}</a><br />{s.note[locale]}</li>)}</ol>
      </section>
      <section className="econ-section" id="scenarios"><div className="section-top"><div><span className="eyebrow">07 / {t('ECONOMIC SCENARIOS', 'سناریوهای اقتصادی')[locale]}</span><h2>{t('Change the assumptions.', 'فرض‌ها را تغییر بده.')[locale]}</h2></div></div>
        <Scenario locale={locale} />
      </section>
      <div className="info-end"><img src={`${import.meta.env.BASE_URL}assets/mark-mint.svg`} width="38" height="42" alt="" /><p>{t('Capital reaches live markets only when it is verifiably free.', 'سرمایه فقط وقتی به بازار واقعی می‌رسد که آزاد بودنش قابل اثبات باشد.')[locale]}</p><Link className="button" to={`/${locale}/live-market-access`}>{labels['live-market-access'][locale]} <DirArrow kind="external" /></Link></div>
    </div>
  </InformationShell>
}
