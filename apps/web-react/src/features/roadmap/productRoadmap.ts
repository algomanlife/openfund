/* The 2027 product roadmap: one source for the website page and whitepaper
   chapter 17. docs/readme/roadmap.json and docs/roadmap/PRODUCT.md repeat the
   titles (test/roadmap.test.mjs compares them). `source: 'owner'` milestones
   come from the owner's plan of 2026-12-24; `source: 'register'` ones were
   added from open work in docs/roadmap/MILESTONES.md and FEATURE_STATUS.md.
   `period` and `paper` are the whitepaper's wording.
   Change a state only with evidence in docs/product/FEATURE_STATUS.md. */
import { text } from '../information/content'

export type GoalState = 'planned' | 'in-progress' | 'completed'

export const PRODUCT_ROADMAP = [
  {
    quarter: 1, id: 'q1', start: '2027-01-01', end: '2027-03-31', status: 'in-progress', updated: '2026-12-24',
    period: 'Q1 · 2027-01-01 – 2027-03-31',
    paper: text('Complete the platform and check it with real wallets and devices. Publish the apps on Google Play and the App Store. Release the first stable version, 1.0.0, with its full source code.', 'تکمیل پلتفرم و بررسی آن با کیف پول و دستگاه واقعی. انتشار اپلیکیشن‌ها در گوگل‌پلی و اپ‌استور. انتشار اولین نسخهٔ پایدار، ۱.۰.۰، با تمام کد منبع.'),
    label: text('Q1 2027', 'سه‌ماههٔ اول ۲۰۲۷'), months: text('January to March', 'ژانویه تا مارس'),
    title: text('Finish and launch', 'تکمیل و انتشار'),
    body: text('We complete the platform, bring it to phones and publish the first stable version.', 'پلتفرم را کامل می‌کنیم، آن را به موبایل می‌آوریم و اولین نسخهٔ پایدار را منتشر می‌کنیم.'),
    goals: [
      { id: 'platform', source: 'owner', state: 'in-progress', to: 'status',
        name: text('Platform complete', 'تکمیل توسعهٔ پلتفرم'), short: text('Platform complete', 'تکمیل پلتفرم'),
        body: text('The open work on the terminal, funded accounts, payouts and support is finished, then checked with real wallets and real devices.', 'کارهای باقی‌ماندهٔ ترمینال، حساب فاندد، پرداخت‌ها و پشتیبانی تمام می‌شود و بعد با کیف پول و دستگاه واقعی بررسی می‌شود.') },
      { id: 'mobile-apps', source: 'owner', state: 'planned', to: 'apps',
        name: text('Apps on Google Play and the App Store', 'اپلیکیشن در گوگل‌پلی و اپ‌استور'), short: text('Apps in both stores', 'اپ در هر دو استور'),
        body: text('Openfund comes to Android and iPhone through the official stores. The publication day depends on each store’s review.', 'اوپن‌فاند از استورهای رسمی به اندروید و آیفون می‌آید. روز انتشار به بررسی هر استور بستگی دارد.') },
      { id: 'stable-release', source: 'owner', state: 'planned', to: 'https://github.com/algomanlife/openfund/releases',
        name: text('Stable version 1.0.0, with its code', 'نسخهٔ پایدار ۱.۰.۰، همراه با کد'), short: text('Version 1.0.0', 'نسخهٔ ۱.۰.۰'),
        body: text('The remaining features are completed and the first stable version is published on GitHub, with its full source code under the Apache 2.0 licence.', 'قابلیت‌های باقی‌مانده کامل می‌شوند و اولین نسخهٔ پایدار با تمام کد منبعش، تحت مجوز Apache 2.0، در GitHub منتشر می‌شود.') },
    ],
    also: [
      text('The first season of the Openfund Premium League starts on 4 January', 'فصل اول لیگ برتر اوپن‌فاند ۴ ژانویه شروع می‌شود'),
      text('Backup and recovery are rehearsed, with alerts on prices, orders and payments', 'تمرین پشتیبان‌گیری و بازیابی، همراه با هشدار برای قیمت‌ها، سفارش‌ها و پرداخت‌ها'),
    ],
    done: text('Version 1.0.0 is published and anyone can install the app from both stores.', 'نسخهٔ ۱.۰.۰ منتشر شده و هر کسی می‌تواند اپ را از هر دو استور نصب کند.'),
  },
  {
    quarter: 2, id: 'q2', start: '2027-04-01', end: '2027-06-30', status: 'planned', updated: '2026-12-24',
    period: 'Q2 · 2027-04-01 – 2027-06-30',
    paper: text('Reach 1,000 active traders in challenges, a target and not today’s number. Hold round two of the Openfund Premium League. Start work with ambassadors and verified coaches.', 'رسیدن به ۱۰۰۰ معامله‌گر فعال در چلنج‌ها؛ این هدف است، نه آمار امروز. برگزاری راند دوم لیگ برتر اوپن‌فاند. شروع همکاری با سفیرها و کوچ‌های تأییدشده.'),
    label: text('Q2 2027', 'سه‌ماههٔ دوم ۲۰۲۷'), months: text('April to June', 'آوریل تا ژوئن'),
    title: text('Grow with traders', 'رشد با معامله‌گران'),
    body: text('With the stable version out, the focus moves to the people who trade on it.', 'بعد از نسخهٔ پایدار، تمرکز ما می‌رود روی کسانی که با آن معامله می‌کنند.'),
    goals: [
      { id: 'active-traders', source: 'owner', state: 'planned', to: 'challenges',
        name: text('1,000 active traders in challenges', '۱۰۰۰ معامله‌گر فعال در چلنج‌ها'), short: text('1,000 active traders', '۱۰۰۰ معامله‌گر فعال'),
        body: text('This is a target, not today’s number. We count people who really trade in a challenge, not sign-ups.', 'این هدف است، نه آمار امروز. کسانی را می‌شماریم که واقعاً در چلنج معامله می‌کنند، نه هر ثبت‌نامی را.') },
      { id: 'league-round-two', source: 'owner', state: 'planned', to: 'tournament',
        name: text('Openfund Premium League, round two', 'راند دوم لیگ برتر اوپن‌فاند'), short: text('League, round two', 'راند دوم لیگ'),
        body: text('A second season with public rules and a public table, improved with what the first season teaches us.', 'فصل دوم با قوانین و جدول عمومی، و با اصلاحاتی که از فصل اول یاد می‌گیریم.') },
    ],
    also: [
      text('Ambassadors and verified coaches start working with us', 'شروع همکاری با سفیرها و کوچ‌های تأییدشده'),
      text('Telegram alerts for trades, loss limits and account news', 'هشدار تلگرام برای معاملات، حد ضرر و خبرهای حساب'),
      text('Native speakers review the site in all eight languages', 'بازبینی متن سایت در هر هشت زبان توسط گویندگان بومی'),
    ],
    done: text('1,000 traders are active in challenges and the results of round two are public.', '۱۰۰۰ معامله‌گر در چلنج‌ها فعال‌اند و نتایج راند دوم عمومی شده است.'),
  },
  {
    quarter: 3, id: 'q3', start: '2027-07-01', end: '2027-09-30', status: 'planned', updated: '2026-12-24',
    period: 'Q3 · 2027-07-01 – 2027-09-30',
    paper: text('Add cTrader and MetaTrader to the supported platforms, under the same published rules. Both need a licence and technical access from the platform’s maker.', 'اضافه‌کردن سی‌تریدر و متاتریدر به پلتفرم‌ها، با همان قوانین منتشرشده. هر دو به مجوز و دسترسی فنی از سازندهٔ پلتفرم نیاز دارند.'),
    label: text('Q3 2027', 'سه‌ماههٔ سوم ۲۰۲۷'), months: text('July to September', 'ژوئیه تا سپتامبر'),
    title: text('Your platform, our challenge', 'پلتفرم خودت، چلنج ما'),
    body: text('Traders who already have a favourite platform will be able to keep it. Both additions need a licence and technical access from the platform’s maker.', 'هر معامله‌گر می‌تواند با پلتفرمی که به آن عادت دارد کار کند. هر دو پلتفرم به مجوز و دسترسی فنی از سازنده‌شان نیاز دارند.'),
    goals: [
      { id: 'ctrader', source: 'owner', state: 'planned', to: 'rulebook',
        name: text('cTrader joins the supported platforms', 'سی‌تریدر به پلتفرم‌ها اضافه می‌شود'), short: text('cTrader', 'سی‌تریدر'),
        body: text('Take an Openfund challenge in cTrader, under the same published rules.', 'چلنج اوپن‌فاند را در سی‌تریدر انجام بده، با همان قوانین منتشرشده.') },
      { id: 'metatrader', source: 'owner', state: 'planned', to: 'trading-objectives',
        name: text('MetaTrader joins the supported platforms', 'متاتریدر به پلتفرم‌ها اضافه می‌شود'), short: text('MetaTrader', 'متاتریدر'),
        body: text('The same choice for traders who work with MetaTrader, with the same targets and loss limits.', 'همین انتخاب برای کسانی که با متاتریدر کار می‌کنند، با همان هدف سود و حد ضرر.') },
    ],
    also: [
      text('One dashboard for your accounts on every platform', 'یک داشبورد برای حساب‌های تو در همهٔ پلتفرم‌ها'),
      text('A trading journal that reads trades from all of them', 'ژورنالی که معاملات همهٔ آن‌ها را می‌خواند'),
      text('A stable, versioned interface for developers', 'رابط پایدار و نسخه‌دار برای توسعه‌دهندگان'),
    ],
    done: text('A challenge can be started, traded and passed on each platform.', 'بتوان چلنج را در هر پلتفرم شروع کرد، معامله کرد و قبول شد.'),
  },
  {
    quarter: 4, id: 'q4', start: '2027-10-01', end: '2027-12-31', status: 'planned', updated: '2026-12-24',
    period: 'Q4 · 2027-10-01 – 2027-12-31',
    paper: text('Pilot the copying of proven traders with Openfund’s own capital, only after the capital, risk and approval gates are passed. Have the smart contracts audited from outside. Open the new sources of income one by one.', 'اجرای آزمایشی کپی معامله‌گران اثبات‌شده با سرمایهٔ خود اوپن‌فاند، فقط بعد از عبور از دروازه‌های سرمایه، ریسک و تأیید. ممیزی مستقل قراردادهای هوشمند. بازکردن منابع درآمد جدید، یکی‌یکی.'),
    label: text('Q4 2027', 'سه‌ماههٔ چهارم ۲۰۲۷'), months: text('October to December', 'اکتبر تا دسامبر'),
    title: text('Toward the real market', 'به سوی بازار واقعی'),
    body: text('We prepare the second engine of our revenue model: copying proven traders with Openfund’s own capital.', 'موتور دوم مدل درآمدی‌مان را آماده می‌کنیم: کپی معامله‌گران اثبات‌شده با سرمایهٔ خود اوپن‌فاند.'),
    goals: [
      { id: 'copy-pilot', source: 'register', state: 'planned', to: 'live-market-access',
        name: text('A first pilot of copying the best', 'اولین اجرای آزمایشی کپی بهترین‌ها'), short: text('Copying pilot', 'کپی آزمایشی'),
        body: text('A small group of proven traders is copied in the real market. It starts only after the capital, risk and approval gates are passed.', 'معاملات گروه کوچکی از معامله‌گران اثبات‌شده در بازار واقعی کپی می‌شود. شروعش فقط بعد از عبور از سه دروازهٔ سرمایه، ریسک و تأیید است.') },
      { id: 'contract-audit', source: 'register', state: 'planned', to: 'smart-contracts',
        name: text('An outside audit of the smart contracts', 'ممیزی مستقل قراردادهای هوشمند'), short: text('Contract audit', 'ممیزی قراردادها'),
        body: text('Independent reviewers check the contracts that record certificates and trades, before any decision to leave the test network.', 'بازبین‌های مستقل قراردادهایی را که گواهی‌ها و معاملات را ثبت می‌کنند بررسی می‌کنند؛ پیش از هر تصمیمی برای خروج از شبکهٔ آزمایشی.') },
      { id: 'new-income', source: 'register', state: 'planned', to: 'revenue-model',
        name: text('New sources of income', 'منابع درآمد جدید'), short: text('New income', 'درآمد جدید'),
        body: text('Chart ads, copy trading of selected traders and bot services open one by one, each when it is ready.', 'تبلیغات روی چارت، کپی‌ترید معامله‌گران منتخب و خدمات ربات یکی‌یکی باز می‌شوند؛ هر کدام وقتی آماده باشد.') },
    ],
    also: [
      text('Regular reserve reports on the transparency page', 'گزارش منظم ذخایر در صفحهٔ شفافیت'),
      text('The roadmap for 2028', 'نقشهٔ راه ۲۰۲۸'),
    ],
    done: text('The pilot’s results and the audit report are public.', 'نتایج اجرای آزمایشی و گزارش ممیزی عمومی شده است.'),
  },
] as const

export type RoadmapQuarter = (typeof PRODUCT_ROADMAP)[number]

/** How far along the route we are: 0 before 2027, 1 when Q1 has ended, up to 4. */
export function routePosition(now: number): number {
  const day = 86_400_000
  for (const [i, q] of PRODUCT_ROADMAP.entries()) {
    const start = Date.parse(q.start), end = Date.parse(q.end) + day
    if (now < end) return i + Math.max(0, (now - start) / (end - start))
  }
  return PRODUCT_ROADMAP.length
}
