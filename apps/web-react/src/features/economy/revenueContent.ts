/* Copy of the Revenue Model page (ADR 0091). `live` streams are on sale today;
   `planned` streams earn nothing yet and must keep that label until
   docs/product/FEATURE_STATUS.md records them as live. No rate, amount or
   forecast belongs here unless it is approved in ECONOMY.md. */
import { text as t } from '../information/content'

export const intro = t('Openfund has two main sources of income: challenge sales, which are live, and high-volume copying of the best traders and strategies, which is not live yet. Chart ads, copy trading of selected traders and bot commission will add to that.', 'اوپن‌فاند دو منبع اصلی درآمد دارد: فروش چلنج که امروز فعال است، و کپی معاملات بهترین معامله‌گران و استراتژی‌ها با حجم بالا که هنوز فعال نشده است. تبلیغات روی چارت، کپی‌ترید معامله‌گران منتخب و کمیسیون ربات هم به آن اضافه خواهند شد.')

export const STATE = { live: t('On sale', 'در حال فروش'), planned: t('Planned', 'برنامه‌ریزی‌شده') } as const
export type StreamState = keyof typeof STATE

export const HERO = {
  title: t('Five sources of income.', 'پنج منبع درآمد،'),
  accent: t('Two main engines.', 'دو موتور اصلی.'),
}

/** the five streams of the hero flow; every node links to its own section */
export const MAIN = [
  { id: 'challenges', state: 'live', name: t('Challenge sales', 'فروش چلنج'), line: t('Traders pay to take the test', 'معامله‌گر هزینهٔ آزمون را می‌پردازد') },
  { id: 'high-volume', state: 'planned', name: t('High-volume copying of the best', 'کپی بهترین‌ها با حجم بالا'), line: t('Top traders and strategies, on our capital', 'معامله‌گران و استراتژی‌های برتر، با سرمایهٔ ما') },
] as const
export const SUPPORT = [
  { id: 'chart-ads', state: 'planned', name: t('Ads on the chart', 'تبلیغات روی چارت') },
  { id: 'copy-trading', state: 'planned', name: t('Copy trading', 'کپی‌ترید') },
  { id: 'bot-services', state: 'planned', name: t('Bot services', 'خدمات ربات') },
] as const

export const FLOW = {
  label: t('How money reaches Openfund', 'پول چگونه به اوپن‌فاند می‌رسد'),
  main: t('Main sources', 'منابع اصلی'),
  support: t('Supporting sources', 'منابع مکمل'),
  note: t('A wider stream matters more to us. Width does not show an amount.', 'جریان پهن‌تر برای ما مهم‌تر است. پهنا مبلغ را نشان نمی‌دهد.'),
  today: t('Today only challenge sales are live. The other four are not live yet and earn nothing.', 'امروز فقط فروش چلنج فعال است. چهار منبع دیگر هنوز فعال نشده‌اند و درآمدی ندارند.'),
  pause: t('Pause the motion', 'توقف حرکت'),
  play: t('Play the motion', 'پخش حرکت'),
}

export const FACTS = { payer: t('Who pays', 'چه کسی می‌پردازد'), earn: t('How we earn', 'درآمد ما'), state: t('Where it stands', 'وضعیت') }
export const CONCEPT = t('Concept drawing, not real results', 'طرح مفهومی، نه نتیجهٔ واقعی')

export const CHALLENGE = {
  eyebrow: t('Main source 1', 'منبع اصلی ۱'),
  title: t('We sell challenges.', 'ما چلنج می‌فروشیم.'),
  body: t('A challenge is a paid test on a simulated account. The trader knows the price, the profit target and the loss limits before paying. Pass it, and the way to a funded account opens.', 'چلنج یک آزمون پولی روی حساب شبیه‌سازی‌شده است. معامله‌گر پیش از پرداخت، قیمت و هدف سود و حد ضرر را می‌داند. اگر قبول شود، راه حساب فاندد برایش باز می‌شود.'),
  payer: t('The trader who buys the challenge', 'معامله‌گری که چلنج را می‌خرد'),
  earn: t('The challenge fee, minus discounts and refunds', 'هزینهٔ چلنج، منهای تخفیف و بازپرداخت'),
  state: t('On sale now. Each payment is verified on the blockchain.', 'همین حالا فروخته می‌شود. هر پرداخت روی بلاکچین تأیید می‌شود.'),
  stance: t('The fee pays for a fair test. We do not need anyone to fail.', 'این هزینه برای آزمونی منصفانه است. ما به شکست کسی نیاز نداریم.'),
  action: t('See the challenges', 'دیدن چلنج‌ها'),
  legend: [t('Profit target', 'هدف سود'), t('Loss limit', 'حد ضرر')],
}

export const COPYING = {
  eyebrow: t('Main source 2', 'منبع اصلی ۲'),
  title: t('We copy the best, at high volume.', 'بهترین‌ها را با حجم بالا کپی می‌کنیم.'),
  body: t('Challenges show us who trades well, again and again. We will copy the trades of those traders and strategies in the real market, with Openfund capital and larger size. The trader and Openfund share the realized profit.', 'چلنج نشان می‌دهد چه کسی بارها و پایدار خوب معامله می‌کند. معاملات همین معامله‌گران و استراتژی‌ها را با سرمایهٔ اوپن‌فاند و حجم بیشتر در بازار واقعی کپی خواهیم کرد. سود تحقق‌یافته بین معامله‌گر و اوپن‌فاند تقسیم می‌شود.'),
  payer: t('The market, when a copied trade closes in profit', 'بازار، وقتی معاملهٔ کپی‌شده با سود بسته شود'),
  earn: t('Our share of the realized profit. The split is not set yet.', 'سهم ما از سود تحقق‌یافته. نسبت تقسیم هنوز تعیین نشده است.'),
  state: t('Planned. It needs more than $500,000 of verified free capital.', 'برنامه‌ریزی‌شده. به بیش از ۵۰۰٬۰۰۰ دلار سرمایهٔ آزاد تأییدشده نیاز دارد.'),
  stance: t('Copied trades can also lose money. We promise no profit.', 'معاملهٔ کپی‌شده ممکن است ضرر هم بدهد. ما هیچ سودی را وعده نمی‌دهیم.'),
  legend: [t('The trader’s trade', 'معاملهٔ معامله‌گر'), t('Openfund’s copy, at larger size', 'کپی اوپن‌فاند با حجم بیشتر')],
}

export const SUPPORTING = {
  title: t('Three more ways to earn.', 'سه راه دیگر برای درآمد.'),
  cards: [
    { id: 'chart-ads', name: t('In-app ads on the chart', 'تبلیغات درون‌برنامه‌ای روی چارت'), body: t('Advertisers pay to be seen in the app, on the chart that traders look at all day.', 'تبلیغ‌دهنده پول می‌دهد تا داخل برنامه و روی چارتی دیده شود که معامله‌گر تمام روز به آن نگاه می‌کند.'), state: t('There are no ads today. Formats and prices are not set.', 'امروز هیچ تبلیغی نیست. قالب و قیمت هنوز تعیین نشده است.') },
    { id: 'copy-trading', name: t('Copy trading of selected traders', 'کپی‌ترید معامله‌گران منتخب'), body: t('Users follow a trader we have selected, and that trader’s trades repeat in their own account. We earn from the service.', 'کاربر یک معامله‌گر منتخب ما را دنبال می‌کند و معاملات او در حساب خود کاربر تکرار می‌شود. درآمد ما از همین خدمت است.'), state: t('Not built yet. The fee is not set.', 'هنوز ساخته نشده است. کارمزد آن تعیین نشده است.') },
    { id: 'bot-services', name: t('Bot services', 'خدمات ربات'), body: t('Open Bot turns an alert into an order on the user’s own exchange account. We earn a commission, taken as a percentage.', 'اوپن بات هشدار را به سفارش در حساب صرافی خود کاربر تبدیل می‌کند. درآمد ما کمیسیونی است که به صورت درصد گرفته می‌شود.'), state: t('Open Bot is in a closed trial. The percentage is not set.', 'اوپن بات در آزمایش محدود است. درصد آن هنوز تعیین نشده است.') },
  ],
} as const

export const AFTER = {
  title: t('What we owe is paid first.', 'اول بدهی‌ها پرداخت می‌شود.'),
  steps: [
    [t('Money comes in', 'پول می‌رسد'), t('Verified challenge payments today, the other sources later.', 'امروز پرداخت‌های تأییدشدهٔ چلنج، بعدها منابع دیگر.')],
    [t('Obligations', 'تعهدات'), t('Trader rewards, ambassador commission and verified expenses.', 'پاداش معامله‌گران، کمیسیون سفیران و هزینه‌های تأییدشده.')],
    [t('Reserves', 'ذخایر'), t('Operating and risk reserves set by management.', 'ذخیرهٔ عملیاتی و ریسک که مدیریت تعیین می‌کند.')],
    [t('Capital for copying', 'سرمایه برای کپی'), t('What is verifiably free can fund the second engine.', 'آنچه آزاد بودنش ثابت شود، می‌تواند موتور دوم را تأمین کند.')],
  ],
  figures: t('Real figures are published only on this page:', 'اعداد واقعی فقط در این صفحه منتشر می‌شوند:'),
} as const

export const DETAILS = {
  title: t('Look closer.', 'دقیق‌تر ببین.'),
  scenarios: t('Try the numbers yourself', 'خودت عددها را امتحان کن'),
  terms: t('What each term means', 'معنی هر اصطلاح'),
  execution: t('Execution guarantee', 'تضمین اجرا'),
  research: t('Industry research', 'پژوهش صنعت'),
}

/* ADR 0069: the execution guarantee, for every account */
export const GUARANTEE = [
  [t('Zero spread', 'اسپرد صفر'), t('Market orders open and close at the Open Oracle price. No spread on either side.', 'سفارش‌های بازار با قیمت اوپن اوراکل باز و بسته می‌شوند؛ بدون اسپرد در هیچ سو.')],
  [t('Zero slippage', 'لغزش صفر'), t('A market order fills at the price the server holds when it accepts the order; a pending order at its target.', 'سفارش بازار با قیمتی اجرا می‌شود که سرور هنگام پذیرش سفارش در اختیار دارد؛ سفارش در انتظار با قیمت هدف خودش.')],
  [t('Exact stop-loss and take-profit', 'حد ضرر و حد سود دقیق'), t('A position closes at its level even when the price jumps through it, including around high-impact news.', 'پوزیشن حتی وقتی قیمت از سطح عبور کند، دقیقاً روی همان سطح بسته می‌شود؛ حتی در زمان خبرهای مهم.')],
  [t('Real capital included', 'شامل سرمایهٔ واقعی'), t('On real-capital accounts the trader is credited at the guaranteed price; any difference from the market fill is a cost borne by Openfund.', 'در حساب‌های با سرمایهٔ واقعی، معامله‌گر با قیمت تضمین‌شده تسویه می‌شود و هر اختلاف با اجرای بازار، هزینه‌ای است که اوپن‌فاند می‌پردازد.')],
] as const

/* ADR 0069: marketing programs are acquisition costs, not revenue */
export const PROGRAMS = [
  [t('Openfund Premium League', 'لیگ پریمیوم اوپن‌فاند'), 'tournament'],
  [t('Migration to Openfund', 'مهاجرت به اوپن‌فاند'), 'migrate'],
  [t('Airdrop', 'ایردراپ'), 'airdrop'],
  [t('Free Trial', 'تست رایگان'), 'challenges'],
  [t('Ambassador (IB)', 'سفیر (IB)'), 'ambassador'],
] as const

export const TERMS = [
  [t('Simulated Trading', 'معاملات شبیه‌سازی‌شده'), t('Orders fill at the Open Oracle price inside Openfund. No position exists on any exchange and no market risk is taken by anyone.', 'سفارش‌ها با قیمت اوپن اوراکل داخل اوپن‌فاند اجرا می‌شوند؛ هیچ پوزیشنی روی صرافی وجود ندارد و ریسک بازاری متوجه کسی نیست.')],
  [t('Evaluation Accounts', 'حساب‌های ارزیابی'), t('Simulated accounts used to measure a trader against published targets and loss limits.', 'حساب‌های شبیه‌سازی‌شده برای سنجش معامله‌گر در برابر اهداف و حدود زیان منتشرشده.')],
  [t('Simulated Funded Accounts', 'حساب‌های فاندد شبیه‌سازی‌شده'), t('Still simulated. Rewards are paid by Openfund from its own funds according to the rules — not from market profits.', 'همچنان شبیه‌سازی‌شده‌اند. پاداش را اوپن‌فاند طبق قوانین از منابع خود می‌پردازد، نه از سود بازار.')],
  [t('Real Market Execution', 'اجرا در بازار واقعی'), t('Orders placed with Openfund-owned capital on a real venue (Gains Network). Only in Live Market Access, only after approvals and only when enabled.', 'سفارش با سرمایهٔ متعلق به اوپن‌فاند در بازار واقعی (Gains Network)؛ فقط در اتصال به بازار، پس از تأییدها و تنها در صورت فعال‌سازی.')],
  [t('Realized Trading PnL', 'سود و زیان معاملاتی تحقق‌یافته'), t('Profit or loss of a closed real position, verified from the venue, before costs.', 'سود یا زیان پوزیشن واقعی بسته‌شده، تأییدشده از بازار، پیش از هزینه‌ها.')],
  [t('Trader Reward', 'پاداش معامله‌گر'), t('A payment to a trader: simulated-account rewards, or the trader share of distributable live profit.', 'پرداخت به معامله‌گر: پاداش حساب شبیه‌سازی‌شده یا سهم او از سود قابل‌توزیع واقعی.')],
  [t('Company Revenue', 'درآمد شرکت'), t('Confirmed challenge sales minus refunds and chargebacks, and trading commission. Later: the Openfund share of profit from copied trades, chart ads, copy trading, bot commission and strategy licensing.', 'فروش تأییدشدهٔ چلنج منهای بازپرداخت و برگشتی، و کمیسیون معاملات. در آینده: سهم اوپن‌فاند از سود معاملات کپی‌شده، تبلیغات چارت، کپی‌ترید، کمیسیون ربات و لایسنس استراتژی.')],
  [t('Execution Cost', 'هزینهٔ اجرا'), t('On real capital, the difference between the guaranteed price and the market fill. Openfund bears it; the trader never does.', 'در سرمایهٔ واقعی، اختلاف قیمت تضمین‌شده با اجرای بازار. این هزینه را اوپن‌فاند می‌پردازد، نه معامله‌گر.')],
  [t('Available Capital', 'سرمایهٔ در دسترس'), t('Treasury balance minus every obligation, reserve and existing allocation. Unknown whenever any input is missing.', 'موجودی خزانه منهای همهٔ تعهدات، ذخایر و تخصیص‌های موجود؛ در صورت نبود هر ورودی، نامعلوم.')],
] as const

/* Research: each entry names its publisher, scope and the exact metric definition. */
export const SOURCES = [
  { name: t('Topstep — Risk Disclosure (2025 performance statistics, Jan–Dec 2025)', 'Topstep — افشای ریسک (آمار عملکرد ۲۰۲۵، ژانویه تا دسامبر ۲۰۲۵)'), url: 'https://www.topstep.com/risk-disclosure', note: t('Firm-published, not independently audited. 16.8% of Trading Combines started were completed and advanced to the Funded level; 51.8% of individual participants advanced in at least one Combine; 33.3% of Funded-level participants received a payout; 0.71% of Express Funded traders were moved to a Live Funded Account. Futures, one firm; mixes simulated and live stages.', 'منتشرشده توسط خود شرکت، بدون حسابرسی مستقل. ۱۶٫۸٪ از Combineهای آغازشده به سطح فاندد رسیدند؛ ۵۱٫۸٪ از افراد دست‌کم در یک Combine موفق شدند؛ ۳۳٫۳٪ از شرکت‌کنندگان سطح فاندد پرداخت دریافت کردند؛ ۰٫۷۱٪ از معامله‌گران Express Funded به حساب واقعی منتقل شدند. فقط فیوچرز و یک شرکت.') },
  { name: t('Finance Magnates — “Only 7% of 300,000 Prop Trading Accounts Achieved Payouts” (2024, FPFX Tech data)', 'Finance Magnates — «فقط ۷٪ از ۳۰۰٬۰۰۰ حساب پراپ به پرداخت رسیدند» (۲۰۲۴، داده‌های FPFX Tech)'), url: 'https://www.financemagnates.com/forex/analysis/exclusive-only-7-of-300000-prop-trading-accounts-achieved-payouts/', note: t('Aggregate of firms using one technology provider. Reported share of accounts that achieved a payout ≈ 7%; average payout ≈ 4% of plan size. Measures accounts, not unique traders, and is not an industry-wide census.', 'مجموع شرکت‌های مشتری یک ارائه‌دهندهٔ فناوری. سهم حساب‌های دارای پرداخت حدود ۷٪ و میانگین پرداخت حدود ۴٪ اندازهٔ حساب گزارش شده است. واحد سنجش حساب است، نه معامله‌گر یکتا؛ سرشماری کل صنعت نیست.') },
  { name: t('FTMO — company statements as reported by CoinLaw (accessed Nov 2026)', 'FTMO — اظهارات شرکت به نقل از CoinLaw (دسترسی: نوامبر ۲۰۲۶)'), url: 'https://coinlaw.io/ftmo-statistics/', note: t('FTMO publishes cumulative rewards paid (company claim, > $650M) but no pass rate. Any FTMO pass-rate figure seen online is a third-party estimate.', 'FTMO مجموع پاداش‌های پرداخت‌شده را (ادعای شرکت، بیش از ۶۵۰ میلیون دلار) منتشر می‌کند اما نرخ قبولی منتشر نمی‌کند؛ هر نرخ قبولی منتسب به FTMO برآورد اشخاص ثالث است.') },
  { name: t('Payout-to-revenue ratios (secondary estimates)', 'نسبت پرداخت به درآمد (برآوردهای ثانویه)'), url: 'https://alexfirdaus.com/perp-prop-firm-economics/', note: t('Published estimates range widely (e.g. one firm’s monthly books at 65–82%; other estimates of 35–55% for a large firm). No audited industry average exists; Openfund therefore shows this ratio only from its own records on the Transparency page.', 'برآوردهای منتشرشده بسیار پراکنده‌اند (مثلاً دفاتر ماهانهٔ یک شرکت ۶۵ تا ۸۲٪ و برآوردهای دیگر ۳۵ تا ۵۵٪ برای یک شرکت بزرگ). میانگین حسابرسی‌شده‌ای برای صنعت وجود ندارد؛ از این رو اوپن‌فاند این نسبت را فقط از سوابق خود در صفحهٔ شفافیت نشان می‌دهد.') },
]
