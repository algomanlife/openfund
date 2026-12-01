/* Retired editorial defaults (ADR 0059: prices come from Open Oracle;
 * ADR 0060: Apache-2.0 license; ADR 0061: final leverage ceilings; ADR 0062: request-based Free Trial;
 * ADR 0065: no KYC; owner decision 2026-11-30: purchases open, payouts not enabled).
 *
 * Directus rows seeded from an earlier default keep that text until an
 * editor changes it, and seeds never overwrite editor values. A published
 * value that is still EXACTLY a retired default is shown as its current
 * default instead; any edited value is left untouched. Generated from the
 * seed changes of the Open Oracle attribution update and of the later
 * decisions listed above. */
export const RETIRED_COPY: ReadonlyMap<string, string> = new Map([
  [
    "قیمت‌ها حاصل تجمیع Open Oracle از Gains، Hyperliquid و GMX است: بازارهای رمزارز تا سه منبع و سایر بازارها یک منبع دارند. مشخصات بازار از Gains Network می‌آید؛ اهرم و شرایط حساب‌های اوپن‌فاند مستقل است. تنها فیلدهای موجود در منابع نمایش داده می‌شود.",
    "قیمت‌ها، کندل‌ها و مشخصات بازار از Open Oracle، سامانهٔ قیمت اختصاصی اوپن‌فاند، می‌آیند: بازارهای رمزارز تا سه منبع مستقل و سایر بازارها یک منبع دارند. اهرم و شرایط حساب‌های اوپن‌فاند مستقل است. تنها فیلدهایی که این سامانه ارائه می‌دهد نمایش داده می‌شود."
  ],
  [
    "Prices are Open Oracle composites of Gains, Hyperliquid and GMX: crypto markets combine up to three sources, other markets use one. Market specifications come from Gains Network; leverage and Openfund account terms are independent. Only fields provided by the sources are shown.",
    "Prices, candles and market specifications come from Open Oracle, Openfund’s own price service: crypto markets combine up to three independent sources, other markets use one. Leverage and Openfund account terms are independent. Only fields the service provides are shown."
  ],
  [
    "همهٔ کلاس‌های دارایی که اکوسیستم معاملاتی اوپن‌فاند پوشش می‌دهد، با قیمت زندهٔ Open Oracle؛ سامانهٔ اختصاصی ما برای تجمیع قیمت از Gains، Hyperliquid و GMX. بازار را انتخاب کن و مستقیم به ترمینال ببر.",
    "همهٔ کلاس‌های دارایی که اکوسیستم معاملاتی اوپن‌فاند پوشش می‌دهد، با قیمت زندهٔ Open Oracle؛ سامانهٔ اختصاصی اوپن‌فاند برای تجمیع و کشف قیمت. بازار را انتخاب کن و مستقیم به ترمینال ببر."
  ],
  [
    "Every asset class the Openfund trading ecosystem tracks, priced live by Open Oracle — our own aggregation of Gains, Hyperliquid and GMX. Pick a market and take it straight into the terminal.",
    "Every asset class the Openfund trading ecosystem tracks, priced live by Open Oracle — Openfund’s own price aggregation and discovery. Pick a market and take it straight into the terminal."
  ],
  [
    "14 calendar days per phase, free, with Standard challenge rules (8% and 5% targets, 5% daily and 10% total loss limits). You can hold only one active trial at a time, and an active paid account blocks starting one. Trial profits cannot be requested and the trial does not convert to a funded account — it exists to rehearse the real path.",
    "14 calendar days per phase, free, with the rules of the challenge you choose — Standard (8% and 5% targets, 5% daily and 10% total loss limits) or One-phase (12% target, 3% daily and 12% total loss limits). Request it from the Prop dashboard. Only one account can run at a time, and a new trial is available 72 hours after the previous one ends. Trial profits cannot be requested and the trial does not convert to a funded account — it exists to rehearse the real path."
  ],
  [
    "۱۴ روز تقویمی برای هر مرحله، بدون هزینه و با قواعد چلنج استاندارد (اهداف ۸٪ و ۵٪، سقف‌های ۵٪ روزانه و ۱۰٪ کل). هم‌زمان فقط یک تست فعال می‌تواند داشته باشی و داشتن حساب خریدنی فعال، امکان شروع تست را می‌بندد. سود تست قابل درخواست نیست و تست به حساب فاندشده تبدیل نمی‌شود — هدف آن، تمرین مسیر واقعی است.",
    "۱۴ روز تقویمی برای هر مرحله، بدون هزینه و با قواعد چلنجی که انتخاب می‌کنی — استاندارد (اهداف ۸٪ و ۵٪، سقف‌های ۵٪ روزانه و ۱۰٪ کل) یا تک‌مرحله‌ای (هدف ۱۲٪، سقف‌های ۳٪ روزانه و ۱۲٪ کل). آن را از داشبورد Prop درخواست کن. هم‌زمان فقط یک حساب می‌تواند فعال باشد و تست بعدی ۷۲ ساعت پس از پایان تست قبلی در دسترس است. سود تست قابل درخواست نیست و تست به حساب فاندشده تبدیل نمی‌شود — هدف آن، تمرین مسیر واقعی است."
  ],
  [
    "Pick the model that fits and read its terms in full. Purchase activation is not available in this release; until then, connect a wallet and explore the 100,000 DAI demo account in the terminal, or rehearse the challenge path with the Free Trial.",
    "Pick the model that fits and read its terms in full; purchase availability is checked per plan in checkout. You can also connect a wallet and request the 14-day Free Trial from the Prop dashboard to rehearse the challenge path under its real rules."
  ],
  [
    "مدل مناسب را انتخاب کن و شرایطش را کامل بخوان. فعال‌سازی خرید در این نسخه فراهم نیست؛ تا آن زمان می‌توانی با اتصال کیف پول، حساب دموی ۱۰۰٬۰۰۰ دای را در ترمینال تجربه کنی یا با تست رایگان مسیر چلنج را تمرین کنی.",
    "مدل مناسب را انتخاب کن و شرایطش را کامل بخوان؛ دسترسی خرید هر پلن در صفحهٔ خرید بررسی می‌شود. همچنین می‌توانی کیف پول را وصل کنی و از داشبورد Prop تست رایگان ۱۴ روزه بگیری تا مسیر چلنج را با قواعد واقعی‌اش تمرین کنی."
  ],
  [
    "No. The Free Trial rehearses the two-step rules for fourteen days per phase and carries no reward and no conversion.",
    "No. The Free Trial applies the Standard or One-phase rules for fourteen days per phase and carries no reward and no conversion."
  ],
  [
    "خیر. تست رایگان قوانین دومرحله‌ای را چهارده روز در هر مرحله تمرین می‌کند و پاداش یا امکان تبدیل ندارد.",
    "خیر. تست رایگان قوانین «استاندارد» یا «تک‌مرحله‌ای» را چهارده روز در هر مرحله اعمال می‌کند و پاداش یا امکان تبدیل ندارد."
  ],
  [
    "One free_demo account per user, 100,000 virtual DAI.",
    "No account at sign-in; a Free Trial or challenge account starts at its chosen size."
  ],
  [
    "یک حساب free_demo برای هر کاربر، ۱۰۰٬۰۰۰ دای مجازی.",
    "ورود به حساب، حسابی نمی‌سازد؛ حساب تست رایگان یا چلنج با اندازهٔ انتخاب‌شده شروع می‌شود."
  ],
  [
    "Standard rules, 14 days per phase, no fee.",
    "Standard or One-phase rules, 14 days per phase, no fee."
  ],
  [
    "قواعدِ «استاندارد»، ۱۴ روز در هر مرحله، بدون هزینه.",
    "قواعدِ «استاندارد» یا «تک‌مرحله‌ای»، ۱۴ روز در هر مرحله، بدون هزینه."
  ],
  [
    "The Free Trial sits outside that arithmetic. It applies the Standard rules - 8% then 5%, a 5% daily limit and a 10% static total - for fourteen days per phase, costs nothing, allows only one active trial, pays no reward and never converts into a funded account. Its value is entirely informational: it shows you how you behave when limits are live.",
    "The Free Trial sits outside that arithmetic. It applies the rules of the challenge you choose - Standard (8% then 5%, a 5% daily limit and a 10% static total) or One-phase - for fourteen days per phase, costs nothing, allows only one running account, pays no reward and never converts into a funded account. Its value is entirely informational: it shows you how you behave when limits are live."
  ],
  [
    "تستِ رایگان بیرونِ این حساب‌وکتاب است. قواعدِ «استاندارد» را اعمال می‌کند — ۸٪ سپس ۵٪، سقفِ روزانه ۵٪ و سقفِ کل ۱۰٪ ثابت — برای ۱۴ روز در هر مرحله، هیچ هزینه‌ای ندارد، فقط یک تستِ فعال را می‌پذیرد، پاداشی نمی‌دهد و هرگز به حساب فاندشده تبدیل نمی‌شود. ارزشش کاملاً اطلاعاتی است: نشان می‌دهد وقتی سقف‌ها فعال‌اند چگونه رفتار می‌کنی.",
    "تستِ رایگان بیرونِ این حساب‌وکتاب است. قواعدِ چلنجی را که انتخاب می‌کنی اعمال می‌کند — «استاندارد» (۸٪ سپس ۵٪، سقفِ روزانه ۵٪ و سقفِ کل ۱۰٪ ثابت) یا «تک‌مرحله‌ای» — برای ۱۴ روز در هر مرحله، هیچ هزینه‌ای ندارد، فقط یک حسابِ فعال را می‌پذیرد، پاداشی نمی‌دهد و هرگز به حساب فاندشده تبدیل نمی‌شود. ارزشش کاملاً اطلاعاتی است: نشان می‌دهد وقتی سقف‌ها فعال‌اند چگونه رفتار می‌کنی."
  ],
  [
    "The simulated demo is the only trading environment active today: one free_demo account per user, 100,000 virtual DAI allocated once, priced from live Open Oracle prices, with no deposits, withdrawals, refills or resets. Demo activity does not create a right to capital, a reward share or a withdrawal, and passing demo trading does not establish eligibility for a funded account. News-trading and weekend rules for funded stages, the scaling plan and the reset and appeal process are not finalized; the exact funded-stage conditions follow the final versioned agreement to be published before launch.",
    "The Free Trial is the trading environment open to everyone today: requested from the Prop dashboard, simulated and priced from live Open Oracle prices, with no deposits, withdrawals, refills or resets. Trial activity does not create a right to capital, a reward share or a withdrawal, and passing a trial does not establish eligibility for a funded account. News-trading and weekend rules for funded stages, the scaling plan and the reset and appeal process are not finalized; the exact funded-stage conditions follow the final versioned agreement to be published before launch."
  ],
  [
    "دموی شبیه‌سازی‌شده تنها محیطِ معاملاتیِ فعالِ امروز است: یک حساب free_demo برای هر کاربر، ۱۰۰٬۰۰۰ دای مجازی که یک‌بار تخصیص می‌یابد، قیمت‌گذاری از قیمت زندهٔ Open Oracle، بدون واریز، برداشت، شارژِ مجدد یا بازنشانی. فعالیتِ دمو حقِ سرمایه، سهمِ پاداش یا برداشت ایجاد نمی‌کند و قبولی در معاملهٔ دمو واجدِ شرایط شدن برای حساب فاندشده را اثبات نمی‌کند. قواعدِ معاملهٔ خبری و آخرِ هفته برای مرحلهٔ فاندشده، طرحِ scaling و فرایندِ بازنشانی و اعتراض نهایی نشده‌اند؛ شرایطِ دقیقِ مرحلهٔ فاندشده تابعِ قراردادِ نهاییِ نسخه‌داری است که پیش از عرضه منتشر می‌شود.",
    "تست رایگان محیطِ معاملاتیِ در دسترسِ همه در امروز است: از داشبورد Prop درخواست می‌شود، شبیه‌سازی‌شده است و با قیمت زندهٔ Open Oracle قیمت‌گذاری می‌شود، بدون واریز، برداشت، شارژِ مجدد یا بازنشانی. فعالیتِ تست حقِ سرمایه، سهمِ پاداش یا برداشت ایجاد نمی‌کند و قبولی در تست واجدِ شرایط شدن برای حساب فاندشده را اثبات نمی‌کند. قواعدِ معاملهٔ خبری و آخرِ هفته برای مرحلهٔ فاندشده، طرحِ scaling و فرایندِ بازنشانی و اعتراض نهایی نشده‌اند؛ شرایطِ دقیقِ مرحلهٔ فاندشده تابعِ قراردادِ نهاییِ نسخه‌داری است که پیش از عرضه منتشر می‌شود."
  ],
  [
    "The Openfund demo is a server-side simulated account: one per user, 100,000 virtual DAI allocated once, priced from live Open Oracle prices, with no deposits, withdrawals, refills or resets — and a demo profit is not money owed to anyone. Challenge accounts use the Openfund leverage ceilings — BTC and ETH 20x, other crypto 15x, forex, stocks, indices and commodities 50x — and a lower limit of the market itself always applies, so read each market’s maximum in the terminal.",
    "New Standard and One-phase evaluations: forex 100×, metals 30×, energies 10×, indices 20×, crypto 2×. Instant base: forex 50×, metals/energies/indices 10×, crypto 2×. Standard and One-phase Master crypto is 1×. Master metals, energies and indices use cumulative lot tiers: 50/30/25/20/10/5×. Previously issued accounts retain their frozen terms."
  ],
  [
    "دموی اوپن‌فاند یک حساب شبیه‌سازی‌شدهٔ سمت سرور است: برای هر کاربر یکی، با ۱۰۰٬۰۰۰ دای مجازی که یک‌بار تخصیص می‌یابد، قیمت‌گذاری‌شده با قیمت زندهٔ Open Oracle، بدون واریز، برداشت، شارژ یا بازنشانی — و سود دمو طلبِ مالی هیچ‌کس نیست. حساب‌های چلنج از سقف‌های اهرم اوپن‌فاند پیروی می‌کنند — بیت‌کوین و اتریوم ۲۰×، سایر رمزارزها ۱۵×، فارکس، سهام، شاخص‌ها و کالاها ۵۰× — و سقفِ کمترِ خودِ بازار همیشه اعمال می‌شود؛ پس سقف هر بازار را در ترمینال بخوانید.",
    "ارزیابی جدید استاندارد و تک‌مرحله‌ای: فارکس ۱۰۰، فلزات ۳۰، انرژی ۱۰، شاخص ۲۰ و رمزارز ۲ برابر. پایهٔ آنی: فارکس ۵۰، فلزات و انرژی و شاخص ۱۰ و رمزارز ۲ برابر. رمزارز مستر استاندارد و تک‌مرحله‌ای ۱ برابر است. مارجین فلزات و انرژی و شاخص مستر با پله‌های تجمعی ۵۰/۳۰/۲۵/۲۰/۱۰/۵ محاسبه می‌شود. حساب‌های قبلی تابع شرایط ثابت زمان صدور هستند."
  ],
  [
    "Each market’s maximum leverage comes from the Gains Network market feed and is capped by Openfund’s ceilings: BTC and ETH 20×, other crypto 15×, forex, stocks, commodities and indices 50×. The lower of the two applies. Challenges sold before these terms keep the limit recorded in their rules.",
    "New Standard and One-phase evaluations: forex 100×, metals 30×, energies 10×, indices 20×, crypto 2×. Instant base: forex 50×, metals/energies/indices 10×, crypto 2×. Standard and One-phase Master crypto is 1×. Master metals, energies and indices use cumulative lot tiers: 50/30/25/20/10/5×. Previously issued accounts retain their frozen terms."
  ],
  [
    "The Openfund demo is a server-side simulated account: one per user, 100,000 virtual DAI allocated once, priced from live Open Oracle prices, with no deposits, withdrawals, refills or resets — and a demo profit is not money owed to anyone. Challenge plans publish a reference leverage of 5x; the real per-market maximum comes from the market feed, so read it in the terminal rather than assuming a ceiling.",
    "New Standard and One-phase evaluations: forex 100×, metals 30×, energies 10×, indices 20×, crypto 2×. Instant base: forex 50×, metals/energies/indices 10×, crypto 2×. Standard and One-phase Master crypto is 1×. Master metals, energies and indices use cumulative lot tiers: 50/30/25/20/10/5×. Previously issued accounts retain their frozen terms."
  ],
  [
    "حداکثر اهرمِ هر بازار از خوراکِ بازارِ Gains Network می‌آید و سقف‌های اوپن‌فاند بر آن اعمال می‌شود: بیت‌کوین و اتریوم ۲۰ برابر، سایر رمزارزها ۱۵ برابر، فارکس، سهام، کالاها و شاخص‌ها ۵۰ برابر. مقدار کمتر اعمال می‌شود. چلنج‌هایی که پیش از این شرایط فروخته شده‌اند، سقف ثبت‌شده در قوانین خود را نگه می‌دارند.",
    "ارزیابی جدید استاندارد و تک‌مرحله‌ای: فارکس ۱۰۰، فلزات ۳۰، انرژی ۱۰، شاخص ۲۰ و رمزارز ۲ برابر. پایهٔ آنی: فارکس ۵۰، فلزات و انرژی و شاخص ۱۰ و رمزارز ۲ برابر. رمزارز مستر استاندارد و تک‌مرحله‌ای ۱ برابر است. مارجین فلزات و انرژی و شاخص مستر با پله‌های تجمعی ۵۰/۳۰/۲۵/۲۰/۱۰/۵ محاسبه می‌شود. حساب‌های قبلی تابع شرایط ثابت زمان صدور هستند."
  ],
  [
    "دموی اوپن‌فاند یک حساب شبیه‌سازی‌شدهٔ سمت سرور است: برای هر کاربر یکی، با ۱۰۰٬۰۰۰ دای مجازی که یک‌بار تخصیص می‌یابد، قیمت‌گذاری‌شده با قیمت زندهٔ Open Oracle، بدون واریز، برداشت، شارژ یا بازنشانی — و سود دمو طلبِ مالی هیچ‌کس نیست. پلن‌های چلنج اهرم مرجع ۵× را منتشر می‌کنند، اما سقف واقعیِ هر بازار از فید می‌آید؛ پس به‌جای فرض کردنِ سقفی، آن را در ترمینال بخوانید.",
    "ارزیابی جدید استاندارد و تک‌مرحله‌ای: فارکس ۱۰۰، فلزات ۳۰، انرژی ۱۰، شاخص ۲۰ و رمزارز ۲ برابر. پایهٔ آنی: فارکس ۵۰، فلزات و انرژی و شاخص ۱۰ و رمزارز ۲ برابر. رمزارز مستر استاندارد و تک‌مرحله‌ای ۱ برابر است. مارجین فلزات و انرژی و شاخص مستر با پله‌های تجمعی ۵۰/۳۰/۲۵/۲۰/۱۰/۵ محاسبه می‌شود. حساب‌های قبلی تابع شرایط ثابت زمان صدور هستند."
  ],
  [
    "A dedicated trading terminal on live Gains Network market data: crypto, forex, stocks, indices and commodities.",
    "A dedicated trading terminal with live Open Oracle prices: crypto, forex, stocks, indices and commodities."
  ],
  [
    "Could not reach Gains Network. Check your connection and retry.",
    "Could not load market data. Check your connection and retry."
  ],
  [
    "Every asset class the Openfund trading ecosystem tracks, with live mark prices straight from Gains Network. Pick a market and take it straight into the terminal.",
    "Every asset class the Openfund trading ecosystem tracks, priced live by Open Oracle — Openfund’s own price aggregation and discovery. Pick a market and take it straight into the terminal."
  ],
  [
    "Explore every Openfund market — crypto, forex, stocks, indices and commodities — with live Gains Network prices.",
    "Explore every Openfund market — crypto, forex, stocks, indices and commodities — with live prices from Open Oracle, Openfund’s own price aggregation."
  ],
  [
    "Gains Network supplies market metadata and prices over REST and WebSocket. Vela displays charts. Market prices are not evidence of orders being executed on-chain.",
    "Open Oracle, Openfund’s own price service, combines Gains, Hyperliquid and GMX prices into one composite per market and streams it from our servers; Gains Network supplies market metadata. Vela displays charts. Market prices are not evidence of orders being executed on-chain."
  ],
  [
    "Gains Network مشخصات بازار و قیمت را با REST و WebSocket تأمین می‌کند. Vela نمودار را نمایش می‌دهد. قیمت بازار، مدرک اجرای سفارش آن‌چین نیست.",
    "Open Oracle، سرویس قیمت اختصاصی اوپن‌فاند، قیمت‌های Gains، Hyperliquid و GMX را برای هر بازار به یک قیمت ترکیبی تبدیل می‌کند و از سرورهای ما پخش می‌کند؛ مشخصات بازار را Gains Network تأمین می‌کند. Vela نمودار را نمایش می‌دهد. قیمت بازار، مدرک اجرای سفارش آن‌چین نیست."
  ],
  [
    "In Openfund the prices you see are Gains Network mark prices, consumed from the public Gains deployment on Arbitrum One and drawn on a Vela (LuxAlgo) chart. Openfund reports these marks as they are published by that feed; it does not compute a separate mark of its own.",
    "In Openfund the prices you see are Open Oracle prices: Openfund’s own composite of Gains, Hyperliquid and GMX, drawn on a Vela (LuxAlgo) chart. When the sources disagree, Openfund flags the price instead of publishing a misleading one."
  ],
  [
    "In Openfund, Prop Trading is a server-side simulated demo: margin and forced closes are handled inside that simulation, priced from live Gains Network mark prices, and no demo result creates a claim on capital. Perpetual Trading is read-only today — on-chain execution is not enabled — so it is a place to study prices, not to test margin modes.",
    "In Openfund, Prop Trading is a server-side simulated demo: margin and forced closes are handled inside that simulation, priced from live Open Oracle prices, and no demo result creates a claim on capital. Perpetual Trading is read-only today — on-chain execution is not enabled — so it is a place to study prices, not to test margin modes."
  ],
  [
    "Mark prices and market specs come from Gains Network (the data source); leverage and Openfund account terms are independent. Only fields provided by the source are shown.",
    "Prices, candles and market specifications come from Open Oracle, Openfund’s own price service: crypto markets combine up to three independent sources, other markets use one. Leverage and Openfund account terms are independent. Only fields the service provides are shown."
  ],
  [
    "Markets come from Gains Network metadata and are grouped into crypto, forex, stocks, indices and commodities — around 488 symbols. Prices are Gains Network mark prices, not an independent index feed. The available list and each market’s status can change, so check the terminal.",
    "Markets come from Gains Network metadata and are grouped into crypto, forex, stocks, indices and commodities — around 488 symbols. Prices are Open Oracle composites: crypto markets combine Gains, Hyperliquid and GMX, other markets use Gains. The available list and each market’s status can change, so check the terminal."
  ],
  [
    "No root licence (all rights reserved by default)",
    "Apache-2.0 with NOTICE (credit Openfund)"
  ],
  [
    "Openfund context: the demo is a server-side simulated account — 100,000 virtual DAI once per user, no deposits, withdrawals, refills or resets, priced from live Gains Network mark prices. Demo profit is not money owed, and demo trading does not establish eligibility for a funded account. The loss limits quoted here are published terms of record, not enforced in this release.",
    "Openfund context: the demo is a server-side simulated account — 100,000 virtual DAI once per user, no deposits, withdrawals, refills or resets, priced from live Open Oracle prices. Demo profit is not money owed, and demo trading does not establish eligibility for a funded account. The loss limits quoted here are published terms of record, not enforced in this release."
  ],
  [
    "Openfund is a trading platform with two products on one terminal: Prop Trading and Perpetual Trading. Today Prop Trading runs a simulated demo account — one per user, funded once with 100,000 virtual DAI and priced from live Gains Network mark prices — while Perpetual Trading shows read-only data from the public Gains Network deployment on Arbitrum One.",
    "Openfund is a trading platform with two products on one terminal: Prop Trading and Perpetual Trading. Today Prop Trading runs a simulated demo account — one per user, funded once with 100,000 virtual DAI and priced from live Open Oracle prices — while Perpetual Trading shows read-only data from the public Gains Network deployment on Arbitrum One."
  ],
  [
    "Openfund is one trading platform with two paths: prop trading challenges and leveraged perpetual trading on live Gains Network market data.",
    "Openfund is one trading platform with two paths: prop trading challenges and leveraged perpetual trading, priced live by Open Oracle, our own price aggregation."
  ],
  [
    "Openfund status: purchase activation, funded accounts and payouts are not enabled in this release, and a final versioned agreement will be published before launch. What runs today is a single server-side simulated free_demo account per user, funded once with 100,000 virtual DAI and priced from live Gains Network mark prices, with no deposits, withdrawals, refills or resets. Demo profit is not money owed to the trader, and trading the demo does not establish eligibility for a funded account. Every figure in this path is a published term of record.",
    "Openfund status: purchase availability is checked per plan in checkout, funded-account payouts are not enabled in this release, and a final versioned agreement will be published before launch. What runs today is a single server-side simulated free_demo account per user, funded once with 100,000 virtual DAI and priced from live Open Oracle prices, with no deposits, withdrawals, refills or resets. Demo profit is not money owed to the trader, and trading the demo does not establish eligibility for a funded account. Every figure in this path is a published term of record."
  ],
  [
    "Prices are live Gains Network mark prices. The data source does not provide order-book depth, open interest or a trade tape, and the terminal shows those as unavailable rather than inventing values for them.",
    "Prices are live Open Oracle composites of Gains, Hyperliquid and GMX. The price sources do not provide order-book depth, open interest or a trade tape, and the terminal shows those as unavailable rather than inventing values for them."
  ],
  [
    "Prices come from Gains Network: crypto, forex, stocks, indices and commodities.",
    "Prices come from Open Oracle, our own aggregation of Gains, Hyperliquid and GMX: crypto, forex, stocks, indices and commodities."
  ],
  [
    "Prices, candles and market metadata come from Gains Network, a decentralized leveraged-trading protocol. Openfund reads this data; it does not execute trades on Gains.",
    "Candles and market metadata come from Gains Network, a decentralized leveraged-trading protocol, which is also one of the three price sources of Open Oracle. Openfund reads this data; it does not execute trades on Gains."
  ],
  [
    "Scope matters. This release is read-only on perpetual markets and cannot execute on-chain, so an automated system here means analysis, monitoring and backtesting over the records, not live orders. The Prop Trading environment is a single server-side simulated demo funded once with 100,000 virtual DAI at live Gains Network mark prices, with purchase activation, funded accounts and payouts not enabled. Treat each backtest as a rehearsal, and the CSV journal analyzer and portfolio dashboard - fed by the account records - as tools for measuring a process, not evidence about results.",
    "Scope matters. This release is read-only on perpetual markets and cannot execute on-chain, so an automated system here means analysis, monitoring and backtesting over the records, not live orders. The Prop Trading environment is a single server-side simulated demo funded once with 100,000 virtual DAI at live Open Oracle prices, with challenge purchases open and funded-account payouts not enabled. Treat each backtest as a rehearsal, and the CSV journal analyzer and portfolio dashboard - fed by the account records - as tools for measuring a process, not evidence about results."
  ],
  [
    "Source-available, not a blanket licence",
    "Open source under Apache-2.0"
  ],
  [
    "The Gains Network feed that Openfund reads today supplies no open interest, no order-book depth and no trade tape, so Openfund shows those as unavailable instead of estimating or fabricating them. To measure slippage or read depth, use the venue you trade on directly. Openfund’s Perpetual Trading view is read-only and Prop Trading runs a simulated demo priced on live Gains mark prices.",
    "The price feeds Openfund reads today supply no open interest, no order-book depth and no trade tape, so Openfund shows those as unavailable instead of estimating or fabricating them. To measure slippage or read depth, use the venue you trade on directly. Openfund’s Perpetual Trading view is read-only and Prop Trading runs a simulated demo priced on live Open Oracle prices."
  ],
  [
    "The Openfund demo is a server-side simulated account: one per user, 100,000 virtual DAI allocated once, priced from live Gains Network mark prices, with no deposits, withdrawals, refills or resets — and a demo profit is not money owed to anyone. Challenge plans publish a reference leverage of 5x; the real per-market maximum comes from the market feed, so read it in the terminal rather than assuming a ceiling.",
    "New Standard and One-phase evaluations: forex 100×, metals 30×, energies 10×, indices 20×, crypto 2×. Instant base: forex 50×, metals/energies/indices 10×, crypto 2×. Standard and One-phase Master crypto is 1×. Master metals, energies and indices use cumulative lot tiers: 50/30/25/20/10/5×. Previously issued accounts retain their frozen terms."
  ],
  [
    "The application loads market metadata and marks from Gains Network. Instruments are grouped into crypto, forex, stocks, indices and commodities — browse the full directory on the Markets page. The available list and each market’s status can change.",
    "The application loads market metadata from Gains Network and reference prices from Open Oracle, Openfund’s aggregation of Gains, Hyperliquid and GMX. Instruments are grouped into crypto, forex, stocks, indices and commodities — browse the full directory on the Markets page. The available list and each market’s status can change."
  ],
  [
    "The repository has no root licence. Public source availability is not a grant to copy, redistribute or reuse Openfund’s own code commercially; that requires agreement with the maintainers. Third-party components keep their own licences, listed below.",
    "Openfund’s own code is licensed under Apache-2.0: anyone may use, modify and redistribute it, including commercially, provided the NOTICE that credits Openfund is kept. The Openfund name and logos are not licensed. Third-party components keep their own licences, listed below."
  ],
  [
    "The simulated demo is the only trading environment active today: one free_demo account per user, 100,000 virtual DAI allocated once, priced from live Gains Network mark prices, with no deposits, withdrawals, refills or resets. Demo activity does not create a right to capital, a reward share or a withdrawal, and passing demo trading does not establish eligibility for a funded account. News-trading and weekend rules for funded stages, the scaling plan and the reset and appeal process are not finalized; the exact funded-stage conditions follow the final versioned agreement to be published before launch.",
    "The Free Trial is the trading environment open to everyone today: requested from the Prop dashboard, simulated and priced from live Open Oracle prices, with no deposits, withdrawals, refills or resets. Trial activity does not create a right to capital, a reward share or a withdrawal, and passing a trial does not establish eligibility for a funded account. News-trading and weekend rules for funded stages, the scaling plan and the reset and appeal process are not finalized; the exact funded-stage conditions follow the final versioned agreement to be published before launch."
  ],
  [
    "The simulated demo lowers the stakes but not the pattern: it runs on 100,000 virtual DAI at live Gains Network mark prices, so a losing streak costs you nothing withdrawable, yet still shows how you behave under the feeling - the only thing this lesson is about. Nothing here is investment advice, and staying calm or journalling a loss is no route to profit or to a funded account.",
    "The simulated demo lowers the stakes but not the pattern: it runs on 100,000 virtual DAI at live Open Oracle prices, so a losing streak costs you nothing withdrawable, yet still shows how you behave under the feeling - the only thing this lesson is about. Nothing here is investment advice, and staying calm or journalling a loss is no route to profit or to a funded account."
  ],
  [
    "The terminal pairs the Vela charting engine by LuxAlgo with market data from Gains Network. Both products — Prop Trading and Perpetual Trading — run on this one interface, so you chart and view the same markets in one place.",
    "The terminal pairs the Vela charting engine by LuxAlgo with live Open Oracle prices and Gains Network market data. Both products — Prop Trading and Perpetual Trading — run on this one interface, so you chart and view the same markets in one place."
  ],
  [
    "This lesson describes how perpetual venues work in general. In Openfund, Perpetual Trading is currently read-only market and account information — on-chain order execution is not enabled — and the prices shown are Gains Network mark prices consumed from the public deployment on Arbitrum One, rendered on a Vela (LuxAlgo) chart.",
    "This lesson describes how perpetual venues work in general. In Openfund, Perpetual Trading is currently read-only market and account information — on-chain order execution is not enabled — and the prices shown are Open Oracle prices, Openfund’s own aggregation of Gains, Hyperliquid and GMX, rendered on a Vela (LuxAlgo) chart."
  ],
  [
    "Today the demo drives fills from fresh server-side Gains Network mark prices and records them on your account, so execution is simulated and not routed to any venue. Because it is a simulation, demo results do not prove live execution quality, and any fairness guarantees for live trading belong to the final agreement.",
    "Today the demo drives fills from fresh server-side Open Oracle prices — only when the sources agree — and records them on your account, so execution is simulated and not routed to any venue. Because it is a simulation, demo results do not prove live execution quality, and any fairness guarantees for live trading belong to the final agreement."
  ],
  [
    "Today there is no customer capital to custody: the demo holds only virtual funds — one 100,000 DAI simulated account per user, priced from live Gains Network mark prices, with no deposits or withdrawals. Real funded capital is a planned stage that arrives with the commercial launch and the final agreement.",
    "Today there is no customer capital to custody: the demo holds only virtual funds — one 100,000 DAI simulated account per user, priced from live Open Oracle prices, with no deposits or withdrawals. Real funded capital is a planned stage that arrives with the commercial launch and the final agreement."
  ],
  [
    "ارتباط با Gains Network برقرار نشد. اتصال خود را بررسی کن و دوباره تلاش کن.",
    "دریافت دادهٔ بازار ممکن نشد. اتصال خود را بررسی کن و دوباره تلاش کن."
  ],
  [
    "امروز دمو اجرا را از قیمت مرجع تازهٔ سروریِ Gains Network می‌سازد و در حساب تو ثبتش می‌کند؛ پس اجرا شبیه‌سازی‌شده است و به هیچ بازاری هدایت نمی‌شود. چون شبیه‌سازی است، نتیجهٔ دمو کیفیت اجرای زنده را اثبات نمی‌کند و هر تضمینِ انصاف برای معاملهٔ زنده، به قرارداد نهایی تعلق دارد.",
    "امروز دمو اجرا را از قیمت تازهٔ سروریِ Open Oracle — فقط وقتی منابع هم‌خوان‌اند — می‌سازد و در حساب تو ثبتش می‌کند؛ پس اجرا شبیه‌سازی‌شده است و به هیچ بازاری هدایت نمی‌شود. چون شبیه‌سازی است، نتیجهٔ دمو کیفیت اجرای زنده را اثبات نمی‌کند و هر تضمینِ انصاف برای معاملهٔ زنده، به قرارداد نهایی تعلق دارد."
  ],
  [
    "امروز سپردهٔ مشتری‌ای برای امانت گرفتن وجود ندارد: دمو تنها وجه مجازی نگه می‌دارد — یک حساب شبیه‌سازی‌شدهٔ ۱۰۰٬۰۰۰ دای برای هر کاربر، قیمت‌گذاری‌شده از قیمت مرجع زندهٔ Gains Network، بدون واریز یا برداشت. سرمایهٔ واقعیِ فاندشده مرحله‌ای برنامه‌ریزی‌شده است که با عرضهٔ تجاری و قرارداد نهایی می‌آید.",
    "امروز سپردهٔ مشتری‌ای برای امانت گرفتن وجود ندارد: دمو تنها وجه مجازی نگه می‌دارد — یک حساب شبیه‌سازی‌شدهٔ ۱۰۰٬۰۰۰ دای برای هر کاربر، قیمت‌گذاری‌شده از قیمت زندهٔ Open Oracle، بدون واریز یا برداشت. سرمایهٔ واقعیِ فاندشده مرحله‌ای برنامه‌ریزی‌شده است که با عرضهٔ تجاری و قرارداد نهایی می‌آید."
  ],
  [
    "اوپن‌فاند یک پلتفرم معاملاتی است که دو محصول را روی یک ترمینال دارد: معاملهٔ چلنجی (Prop Trading) و معاملهٔ دائمی (Perpetual Trading). امروز محصول چلنجی یک حساب دموی شبیه‌سازی‌شده اجرا می‌کند — یک حساب برای هر کاربر، یک‌بار با ۱۰۰٬۰۰۰ دای مجازی، قیمت‌گذاری‌شده از قیمت مرجع زندهٔ Gains Network — و محصول دائمی فقط دادهٔ خواندنی از استقرار عمومی Gains Network بر بستر Arbitrum One نشان می‌دهد.",
    "اوپن‌فاند یک پلتفرم معاملاتی است که دو محصول را روی یک ترمینال دارد: معاملهٔ چلنجی (Prop Trading) و معاملهٔ دائمی (Perpetual Trading). امروز محصول چلنجی یک حساب دموی شبیه‌سازی‌شده اجرا می‌کند — یک حساب برای هر کاربر، یک‌بار با ۱۰۰٬۰۰۰ دای مجازی، قیمت‌گذاری‌شده از قیمت زندهٔ Open Oracle — و محصول دائمی فقط دادهٔ خواندنی از استقرار عمومی Gains Network بر بستر Arbitrum One نشان می‌دهد."
  ],
  [
    "اوپن‌فاند یک پلتفرم معاملاتی با دو مسیر است: چلنج‌های پراپ و معاملات پرپچوال اهرمی با دادهٔ زندهٔ بازار از Gains Network.",
    "اوپن‌فاند یک پلتفرم معاملاتی با دو مسیر است: چلنج‌های پراپ و معاملات پرپچوال اهرمی با قیمت زندهٔ Open Oracle، سامانهٔ تجمیع قیمت اختصاصی اوپن‌فاند."
  ],
  [
    "این درس مکانیک عمومی صرافی‌های پرپچوآل را توضیح می‌دهد. در اوپن‌فاند، بخش «معاملات آنی» فعلاً فقط دادهٔ خواندنیِ بازار و حساب است — اجرای آن‌چینیِ سفارش فعال نیست — و قیمت‌های نمایش‌داده‌شده، مارک پرایس‌های Gains Network هستند که از استقرار عمومی آن روی Arbitrum One خوانده و روی نمودار Vela (LuxAlgo) رسم می‌شوند.",
    "این درس مکانیک عمومی صرافی‌های پرپچوآل را توضیح می‌دهد. در اوپن‌فاند، بخش «معاملات آنی» فعلاً فقط دادهٔ خواندنیِ بازار و حساب است — اجرای آن‌چینیِ سفارش فعال نیست — و قیمت‌های نمایش‌داده‌شده، قیمت‌های Open Oracle، سامانهٔ تجمیع قیمت اختصاصی اوپن‌فاند از Gains، Hyperliquid و GMX، هستند که روی نمودار Vela (LuxAlgo) رسم می‌شوند."
  ],
  [
    "بازارها از مشخصات Gains Network می‌آیند و در دسته‌های رمزارز، فارکس، سهام، شاخص و کالا گروه‌بندی می‌شوند — حدود ۴۸۸ نماد. قیمت‌ها، قیمت مرجعِ Gains Network است نه یک خوراکِ مستقلِ شاخص. فهرستِ در دسترس و وضعیت هر بازار می‌تواند تغییر کند، پس در ترمینال بررسی کن.",
    "بازارها از مشخصات Gains Network می‌آیند و در دسته‌های رمزارز، فارکس، سهام، شاخص و کالا گروه‌بندی می‌شوند — حدود ۴۸۸ نماد. قیمت‌ها، قیمت ترکیبی Open Oracle است: بازارهای رمزارز از Gains، Hyperliquid و GMX تجمیع می‌شوند و سایر بازارها از Gains. فهرستِ در دسترس و وضعیت هر بازار می‌تواند تغییر کند، پس در ترمینال بررسی کن."
  ],
  [
    "بافتِ اوپن‌فاند: دمو یک حسابِ شبیه‌سازی‌شدهٔ سمت سرور است — ۱۰۰٬۰۰۰ دای مجازی یک‌بار برای هر کاربر، بدون واریز، برداشت، شارژ یا بازنشانی، با قیمت‌گذاری از مارک پرایس زندهٔ Gains Network. سودِ دمو طلبِ مالی نیست و معاملهٔ دمو واجدِ شرایط شدن برای حساب فاندشده را اثبات نمی‌کند. سقف‌های ضرری که اینجا آمده، شرایط منتشرشده و مرجع است و در این نسخه اجرا نمی‌شود.",
    "بافتِ اوپن‌فاند: دمو یک حسابِ شبیه‌سازی‌شدهٔ سمت سرور است — ۱۰۰٬۰۰۰ دای مجازی یک‌بار برای هر کاربر، بدون واریز، برداشت، شارژ یا بازنشانی، با قیمت‌گذاری از قیمت زندهٔ Open Oracle. سودِ دمو طلبِ مالی نیست و معاملهٔ دمو واجدِ شرایط شدن برای حساب فاندشده را اثبات نمی‌کند. سقف‌های ضرری که اینجا آمده، شرایط منتشرشده و مرجع است و در این نسخه اجرا نمی‌شود."
  ],
  [
    "بدون مجوز ریشه (به‌طور پیش‌فرض همهٔ حقوق محفوظ)",
    "Apache-2.0 همراه NOTICE (ذکر نام اوپن‌فاند)"
  ],
  [
    "برنامه مشخصات بازار و قیمت مرجع را از Gains Network می‌خواند. ابزارها به رمزارز، فارکس، سهام، شاخص و کالا دسته‌بندی می‌شوند — فهرست کامل را در صفحهٔ «بازارها» ببین. فهرست در دسترس و وضعیت هر بازار می‌تواند تغییر کند.",
    "برنامه مشخصات بازار را از Gains Network و قیمت مرجع را از Open Oracle، سامانهٔ تجمیع قیمت اوپن‌فاند از Gains، Hyperliquid و GMX، می‌خواند. ابزارها به رمزارز، فارکس، سهام، شاخص و کالا دسته‌بندی می‌شوند — فهرست کامل را در صفحهٔ «بازارها» ببین. فهرست در دسترس و وضعیت هر بازار می‌تواند تغییر کند."
  ],
  [
    "ترمینال، موتور نمودار Vela محصول LuxAlgo را با دادهٔ بازار Gains Network جفت کرده است. هر دو محصول — چلنجی و دائمی — روی همین یک رابط اجرا می‌شوند، پس نمودار و بازارها را در یک جا می‌بینی.",
    "ترمینال، موتور نمودار Vela محصول LuxAlgo را با قیمت زندهٔ Open Oracle و دادهٔ بازار Gains Network جفت کرده است. هر دو محصول — چلنجی و دائمی — روی همین یک رابط اجرا می‌شوند، پس نمودار و بازارها را در یک جا می‌بینی."
  ],
  [
    "دامنه مهم است. در این نسخه معاملهٔ perpetual فقط‌خواندنی است و اجرای آن‌چین فعال نیست، پس سیستمِ خودکار اینجا یعنی تحلیل، پایش و backtest روی سوابق — نه سفارشِ زنده. محیطِ معاملهٔ پراپ یک دموی شبیه‌سازی‌شدهٔ سروری است که یک‌بار با ۱۰۰٬۰۰۰ دای مجازی تأمین و از مارک پرایسِ زندهٔ Gains Network قیمت‌گذاری می‌شود، و فعال‌سازیِ خرید، حساب فاندشده و برداشت فعال نیستند. هر backtestی را تمرین بدان، و تحلیل‌گرِ ژورنالِ CSV و داشبوردِ پرتفوی — تغذیه‌شده از سوابقِ حساب — را ابزارِ سنجشِ فرآیند بخوان، نه مدرکِ نتیجه‌ها.",
    "دامنه مهم است. در این نسخه معاملهٔ perpetual فقط‌خواندنی است و اجرای آن‌چین فعال نیست، پس سیستمِ خودکار اینجا یعنی تحلیل، پایش و backtest روی سوابق — نه سفارشِ زنده. محیطِ معاملهٔ پراپ یک دموی شبیه‌سازی‌شدهٔ سروری است که یک‌بار با ۱۰۰٬۰۰۰ دای مجازی تأمین و از قیمت زندهٔ Open Oracle قیمت‌گذاری می‌شود؛ دسترسی خرید هر پلن در صفحهٔ خرید بررسی می‌شود، اما برداشتِ حساب فاندشده فعال نیست. هر backtestی را تمرین بدان، و تحلیل‌گرِ ژورنالِ CSV و داشبوردِ پرتفوی — تغذیه‌شده از سوابقِ حساب — را ابزارِ سنجشِ فرآیند بخوان، نه مدرکِ نتیجه‌ها."
  ],
  [
    "در اوپن‌فاند قیمت‌هایی که می‌بینید، مارک پرایس‌های Gains Network‌اند که از استقرار عمومی Gains روی Arbitrum One خوانده و روی نمودار Vela (LuxAlgo) رسم می‌شوند. اوپن‌فاند این مارک‌ها را همان‌طور که فید منتشر می‌کند گزارش می‌دهد و مارک مستقلِ خودش را نمی‌سازد.",
    "در اوپن‌فاند قیمت‌هایی که می‌بینید، قیمت‌های Open Oracle‌اند: قیمت ترکیبی اختصاصی اوپن‌فاند از Gains، Hyperliquid و GMX که روی نمودار Vela (LuxAlgo) رسم می‌شود. وقتی منابع با هم اختلاف دارند، اوپن‌فاند قیمت را علامت‌گذاری می‌کند و قیمت گمراه‌کننده منتشر نمی‌کند."
  ],
  [
    "در اوپن‌فاند، «معاملات حرفه‌ای» یک دموی شبیه‌سازی‌شدهٔ سمت سرور است: وجه تضمین و بسته‌شدن‌های اجباری درون همان شبیه‌سازی و با مارک پرایس زندهٔ Gains Network مدیریت می‌شوند، و هیچ نتیجهٔ دموی حقِ مالکیت سرمایه ایجاد نمی‌کند. بخش «معاملات آنی» امروز خواندنی است — اجرای آن‌چینی فعال نیست — پس جای بررسیِ قیمت است، نه آزمودنِ حالت‌های وجه تضمین.",
    "در اوپن‌فاند، «معاملات حرفه‌ای» یک دموی شبیه‌سازی‌شدهٔ سمت سرور است: وجه تضمین و بسته‌شدن‌های اجباری درون همان شبیه‌سازی و با قیمت زندهٔ Open Oracle مدیریت می‌شوند، و هیچ نتیجهٔ دموی حقِ مالکیت سرمایه ایجاد نمی‌کند. بخش «معاملات آنی» امروز خواندنی است — اجرای آن‌چینی فعال نیست — پس جای بررسیِ قیمت است، نه آزمودنِ حالت‌های وجه تضمین."
  ],
  [
    "دموی اوپن‌فاند یک حساب شبیه‌سازی‌شدهٔ سمت سرور است: برای هر کاربر یکی، با ۱۰۰٬۰۰۰ دای مجازی که یک‌بار تخصیص می‌یابد، قیمت‌گذاری‌شده با مارک پرایس زندهٔ Gains Network، بدون واریز، برداشت، شارژ یا بازنشانی — و سود دمو طلبِ مالی هیچ‌کس نیست. پلن‌های چلنج اهرم مرجع ۵× را منتشر می‌کنند، اما سقف واقعیِ هر بازار از فید می‌آید؛ پس به‌جای فرض کردنِ سقفی، آن را در ترمینال بخوانید.",
    "ارزیابی جدید استاندارد و تک‌مرحله‌ای: فارکس ۱۰۰، فلزات ۳۰، انرژی ۱۰، شاخص ۲۰ و رمزارز ۲ برابر. پایهٔ آنی: فارکس ۵۰، فلزات و انرژی و شاخص ۱۰ و رمزارز ۲ برابر. رمزارز مستر استاندارد و تک‌مرحله‌ای ۱ برابر است. مارجین فلزات و انرژی و شاخص مستر با پله‌های تجمعی ۵۰/۳۰/۲۵/۲۰/۱۰/۵ محاسبه می‌شود. حساب‌های قبلی تابع شرایط ثابت زمان صدور هستند."
  ],
  [
    "دموی شبیه‌سازی‌شده تنها محیطِ معاملاتیِ فعالِ امروز است: یک حساب free_demo برای هر کاربر، ۱۰۰٬۰۰۰ دای مجازی که یک‌بار تخصیص می‌یابد، قیمت‌گذاری از مارک پرایسِ زندهٔ Gains Network، بدون واریز، برداشت، شارژِ مجدد یا بازنشانی. فعالیتِ دمو حقِ سرمایه، سهمِ پاداش یا برداشت ایجاد نمی‌کند و قبولی در معاملهٔ دمو واجدِ شرایط شدن برای حساب فاندشده را اثبات نمی‌کند. قواعدِ معاملهٔ خبری و آخرِ هفته برای مرحلهٔ فاندشده، طرحِ scaling و فرایندِ بازنشانی و اعتراض نهایی نشده‌اند؛ شرایطِ دقیقِ مرحلهٔ فاندشده تابعِ قراردادِ نهاییِ نسخه‌داری است که پیش از عرضه منتشر می‌شود.",
    "تست رایگان محیطِ معاملاتیِ در دسترسِ همه در امروز است: از داشبورد Prop درخواست می‌شود، شبیه‌سازی‌شده است و با قیمت زندهٔ Open Oracle قیمت‌گذاری می‌شود، بدون واریز، برداشت، شارژِ مجدد یا بازنشانی. فعالیتِ تست حقِ سرمایه، سهمِ پاداش یا برداشت ایجاد نمی‌کند و قبولی در تست واجدِ شرایط شدن برای حساب فاندشده را اثبات نمی‌کند. قواعدِ معاملهٔ خبری و آخرِ هفته برای مرحلهٔ فاندشده، طرحِ scaling و فرایندِ بازنشانی و اعتراض نهایی نشده‌اند؛ شرایطِ دقیقِ مرحلهٔ فاندشده تابعِ قراردادِ نهاییِ نسخه‌داری است که پیش از عرضه منتشر می‌شود."
  ],
  [
    "دموی شبیه‌سازی‌شده شرط را پایین می‌آورد ولی الگو را نه: روی ۱۰۰٬۰۰۰ دای مجازی با مارک پرایسِ زندهٔ Gains Network اجرا می‌شود، پس رگبارِ ضرر چیزی قابلِ برداشت از تو نمی‌گیرد، اما همچنان نشان می‌دهد زیرِ آن حس چگونه رفتار می‌کنی — و تنها موضوعِ همین درس است. هیچ‌چیز اینجا توصیهٔ سرمایه‌گذاری نیست، و آرام ماندن یا ژورنال کردنِ یک ضرر نه راهِ سود است و نه راهِ حساب فاندشده.",
    "دموی شبیه‌سازی‌شده شرط را پایین می‌آورد ولی الگو را نه: روی ۱۰۰٬۰۰۰ دای مجازی با قیمت زندهٔ Open Oracle اجرا می‌شود، پس رگبارِ ضرر چیزی قابلِ برداشت از تو نمی‌گیرد، اما همچنان نشان می‌دهد زیرِ آن حس چگونه رفتار می‌کنی — و تنها موضوعِ همین درس است. هیچ‌چیز اینجا توصیهٔ سرمایه‌گذاری نیست، و آرام ماندن یا ژورنال کردنِ یک ضرر نه راهِ سود است و نه راهِ حساب فاندشده."
  ],
  [
    "فیدِ Gains Network که امروز اوپن‌فاند از آن می‌خواند، نه اوپن اینترست دارد، نه عمق دفتر سفارش و نه نوار معاملات؛ پس اوپن‌فاند به‌جای تخمین یا ساختن، این‌ها را «در دسترس نیست» نشان می‌دهد. برای سنجش اسلیپیج یا خواندن عمق، مستقیم به همان صرافی مراجعه کنید. نمای «معاملات آنی» اوپن‌فاند خواندنی است و «معاملات حرفه‌ای» یک دموی شبیه‌سازی‌شده است که با مارک پرایس زندهٔ Gains قیمت‌گذاری می‌شود.",
    "فیدِ Gains Network که امروز اوپن‌فاند از آن می‌خواند، نه اوپن اینترست دارد، نه عمق دفتر سفارش و نه نوار معاملات؛ پس اوپن‌فاند به‌جای تخمین یا ساختن، این‌ها را «در دسترس نیست» نشان می‌دهد. برای سنجش اسلیپیج یا خواندن عمق، مستقیم به همان صرافی مراجعه کنید. نمای «معاملات آنی» اوپن‌فاند خواندنی است و «معاملات حرفه‌ای» یک دموی شبیه‌سازی‌شده است که با قیمت زندهٔ Open Oracle قیمت‌گذاری می‌شود."
  ],
  [
    "قیمت Mark و مشخصات بازار مربوط به منبع دادهٔ Gains Network است؛ اهرم و شرایط حساب‌های اوپن‌فاند مستقل است. تنها فیلدهای موجود در منبع نمایش داده می‌شود.",
    "قیمت‌ها، کندل‌ها و مشخصات بازار از Open Oracle، سامانهٔ قیمت اختصاصی اوپن‌فاند، می‌آیند: بازارهای رمزارز تا سه منبع مستقل و سایر بازارها یک منبع دارند. اهرم و شرایط حساب‌های اوپن‌فاند مستقل است. تنها فیلدهایی که این سامانه ارائه می‌دهد نمایش داده می‌شود."
  ],
  [
    "قیمت‌ها از Gains Network می‌آیند: رمزارز، فارکس، سهام، شاخص و کالا.",
    "قیمت‌ها از Open Oracle، سامانهٔ تجمیع قیمت اختصاصی ما از Gains، Hyperliquid و GMX، می‌آیند: رمزارز، فارکس، سهام، شاخص و کالا."
  ],
  [
    "قیمت‌ها، قیمت مرجعِ زندهٔ Gains Network است. منبع داده، عمق دفتر سفارش، بهرهٔ باز و نوار معاملات را فراهم نمی‌کند و ترمینال این‌ها را «در دسترس نیست» نشان می‌دهد و برایشان مقدارِ ساختگی نمی‌سازد.",
    "قیمت‌ها، قیمت ترکیبی زندهٔ Open Oracle از Gains، Hyperliquid و GMX است. منابع قیمت، عمق دفتر سفارش، بهرهٔ باز و نوار معاملات را فراهم نمی‌کند و ترمینال این‌ها را «در دسترس نیست» نشان می‌دهد و برایشان مقدارِ ساختگی نمی‌سازد."
  ],
  [
    "قیمت‌ها، کندل‌ها و مشخصات بازار از Gains Network، یک پروتکل غیرمتمرکز معاملات اهرمی، می‌آیند. اوپن‌فاند این داده را می‌خواند؛ روی Gains معامله اجرا نمی‌کند.",
    "کندل‌ها و مشخصات بازار از Gains Network، یک پروتکل غیرمتمرکز معاملات اهرمی، می‌آیند که یکی از سه منبع قیمت Open Oracle هم هست. اوپن‌فاند این داده را می‌خواند؛ روی Gains معامله اجرا نمی‌کند."
  ],
  [
    "مخزن مجوز ریشه ندارد. در دسترس بودن عمومی کد به معنای اجازهٔ کپی، توزیع مجدد یا استفادهٔ تجاری از کد خود اوپن‌فاند نیست و این کار نیازمند توافق با نگهدارندگان است. اجزای ثالث مجوزهای خود را حفظ می‌کنند که در ادامه آمده‌اند.",
    "کد خود اوپن‌فاند با مجوز Apache-2.0 منتشر می‌شود: هر کسی می‌تواند آن را، حتی به‌صورت تجاری، استفاده، تغییر و بازتوزیع کند، به شرط آنکه فایل NOTICE با نام اوپن‌فاند حفظ شود. نام و لوگوهای اوپن‌فاند مشمول این مجوز نیستند. اجزای ثالث مجوزهای خود را حفظ می‌کنند که در ادامه آمده‌اند."
  ],
  [
    "همهٔ بازارهای اوپن‌فاند را با قیمت زندهٔ Gains Network ببینید: رمزارز، فارکس، سهام، شاخص و کالا.",
    "همهٔ بازارهای اوپن‌فاند را با قیمت زندهٔ Open Oracle، سامانهٔ تجمیع قیمت اختصاصی اوپن‌فاند، ببینید: رمزارز، فارکس، سهام، شاخص و کالا."
  ],
  [
    "همهٔ کلاس‌های دارایی که اکوسیستم معاملاتی اوپن‌فاند پوشش می‌دهد، با قیمت Mark مستقیم از Gains Network. بازار را انتخاب کن و مستقیم به ترمینال ببر.",
    "همهٔ کلاس‌های دارایی که اکوسیستم معاملاتی اوپن‌فاند پوشش می‌دهد، با قیمت زندهٔ Open Oracle؛ سامانهٔ اختصاصی اوپن‌فاند برای تجمیع و کشف قیمت. بازار را انتخاب کن و مستقیم به ترمینال ببر."
  ],
  [
    "وضعیت اوپن‌فاند: فعال‌سازیِ خرید، حساب فاندشده و برداشت در این نسخه فعال نیست و پیش از عرضه، قراردادِ نهاییِ نسخه‌دار منتشر خواهد شد. آنچه امروز کار می‌کند یک حسابِ شبیه‌سازی‌شدهٔ free_demo در سمت سرور است، به ازای هر کاربر یکی، یک‌بار با ۱۰۰٬۰۰۰ دای مجازی تأمین شده و از مارک پرایسِ زندهٔ Gains Network قیمت‌گذاری می‌شود؛ بدون واریز، برداشت، شارژِ مجدد یا بازنشانی. سودِ دمو پولی نیست که به معامله‌گر بدهکار باشند، و معاملهٔ دمو واجدِ شرایط شدن برای حساب فاندشده را اثبات نمی‌کند. هر عددی در این مسیر، شرطِ منتشرشده و مرجع است.",
    "وضعیت اوپن‌فاند: دسترسی خرید هر پلن در صفحهٔ خرید بررسی می‌شود، برداشتِ حساب فاندشده در این نسخه فعال نیست و پیش از عرضه، قراردادِ نهاییِ نسخه‌دار منتشر خواهد شد. آنچه امروز کار می‌کند یک حسابِ شبیه‌سازی‌شدهٔ free_demo در سمت سرور است، به ازای هر کاربر یکی، یک‌بار با ۱۰۰٬۰۰۰ دای مجازی تأمین شده و از قیمت زندهٔ Open Oracle قیمت‌گذاری می‌شود؛ بدون واریز، برداشت، شارژِ مجدد یا بازنشانی. سودِ دمو پولی نیست که به معامله‌گر بدهکار باشند، و معاملهٔ دمو واجدِ شرایط شدن برای حساب فاندشده را اثبات نمی‌کند. هر عددی در این مسیر، شرطِ منتشرشده و مرجع است."
  ],
  [
    "پلتفرم معاملاتی اختصاصی با دادهٔ زندهٔ بازار از Gains Network؛ رمزارز، فارکس، سهام، شاخص و کالا.",
    "پلتفرم معاملاتی اختصاصی با قیمت زندهٔ Open Oracle؛ رمزارز، فارکس، سهام، شاخص و کالا."
  ],
  [
    "کد در دسترس، نه مجوز فراگیر",
    "متن‌باز با مجوز Apache-2.0"
  ],
  /* ADR 0061: the Rulebook leverage paragraph as first seeded (2026-11-13,
     5× plan leverage), still published on production Directus rows. */
  [
    "Challenge accounts publish plan leverage up to 5×. The demo validates whole-number leverage against the market metadata limit, with a configured fallback when metadata is absent — the terminal can therefore show higher per-market limits than the plan setting.",
    "New Standard and One-phase evaluations: forex 100×, metals 30×, energies 10×, indices 20×, crypto 2×. Instant base: forex 50×, metals/energies/indices 10×, crypto 2×. Standard and One-phase Master crypto is 1×. Master metals, energies and indices use cumulative lot tiers: 50/30/25/20/10/5×. Previously issued accounts retain their frozen terms."
  ],
  [
    "حساب‌های چلنج اهرمِ پلنی تا ۵ برابر منتشر می‌کنند. دمو اهرم صحیح را با سقف مشخصات بازار می‌سنجد و در نبود آن از مقدار جایگزین استفاده می‌کند — پس ترمینال می‌تواند سقف‌های بالاتری برای هر بازار نسبت به تنظیم پلن نشان دهد.",
    "ارزیابی جدید استاندارد و تک‌مرحله‌ای: فارکس ۱۰۰، فلزات ۳۰، انرژی ۱۰، شاخص ۲۰ و رمزارز ۲ برابر. پایهٔ آنی: فارکس ۵۰، فلزات و انرژی و شاخص ۱۰ و رمزارز ۲ برابر. رمزارز مستر استاندارد و تک‌مرحله‌ای ۱ برابر است. مارجین فلزات و انرژی و شاخص مستر با پله‌های تجمعی ۵۰/۳۰/۲۵/۲۰/۱۰/۵ محاسبه می‌شود. حساب‌های قبلی تابع شرایط ثابت زمان صدور هستند."
  ],
  /* ADR 0065 (no KYC): Premium League terms §10, the Rulebook identity
     paragraph, the learning path and the "Who can join" FAQ as first seeded,
     still published on Directus rows that predate the no-KYC decision. */
  [
    "10. Payment and identity. Cash and physical prizes are delivered after the winner passes identity verification (KYC) and sanctions screening, and within the law. Where delivery or payment is not possible, Openfund may offer a cash equivalent. Taxes are the winner’s responsibility.",
    "10. Payment and delivery. Openfund runs no KYC: the wallet that holds the entry owns it. Cash prizes are paid only to that wallet; a physical prize is shipped to the address the winner gives for delivery, used for nothing else. Openfund may refuse a payment to a wallet on a public sanctions list where the law requires it. Where delivery or payment is not possible, Openfund may offer a cash equivalent. Taxes are the winner’s responsibility."
  ],
  [
    "۱۰. پرداخت و احراز هویت. جوایز نقدی و فیزیکی پس از احراز هویت (KYC) و بررسی تحریم‌ها و در چارچوب قانون تحویل می‌شوند. اگر ارسال یا پرداخت ممکن نباشد، اوپن‌فاند می‌تواند معادل نقدی پیشنهاد کند. مالیات بر عهدهٔ برنده است.",
    "۱۰. پرداخت و تحویل. اوپن‌فاند احراز هویت (KYC) ندارد: کیف پولی که شرکت‌کننده با آن ثبت‌نام کرده مالک آن است. جایزهٔ نقدی فقط به همان کیف پول پرداخت می‌شود و جایزهٔ فیزیکی به نشانی‌ای ارسال می‌شود که برنده فقط برای تحویل اعلام می‌کند. اوپن‌فاند می‌تواند هر جا قانون الزام کند، از پرداخت به کیف پولی که در فهرست‌های عمومی تحریم آمده خودداری کند. اگر ارسال یا پرداخت ممکن نباشد، اوپن‌فاند می‌تواند معادل نقدی پیشنهاد کند. مالیات بر عهدهٔ برنده است."
  ],
  [
    "KYC requirements, provider, accepted documents, age, geography, deadlines and appeal paths have not been finalized. Do not send identity documents to an unannounced channel or infer eligibility from demo access.",
    "Openfund runs no KYC and never asks for identity documents: the wallet that signs in owns the account, and rewards go only to that wallet. The age limit (18+) and the laws of your country still apply, as the Terms of Use describe. Never send identity documents to anyone claiming to be Openfund."
  ],
  [
    "الزامات احراز هویت، ارائه‌دهنده، مدارک پذیرفته‌شده، سن، جغرافیا، مهلت و مسیر اعتراض نهایی نشده‌اند. مدارک هویتی را به مسیر اعلام‌نشده نفرست و از دسترسی دمو، واجدشرایط‌بودن را نتیجه نگیر.",
    "اوپن‌فاند احراز هویت (KYC) ندارد و هرگز مدرک هویتی نمی‌خواهد: کیف پولی که با آن وارد می‌شوی مالک حساب است و پاداش فقط به همان کیف پول می‌رود. حداقل سن (۱۸ سال) و قوانین کشور تو همچنان طبق شرایط استفاده برقرار است. مدرک هویتی را برای هیچ‌کسی که خود را اوپن‌فاند معرفی می‌کند نفرست."
  ],
  [
    "Access starts with a wallet connection and an EIP-4361 signature that creates a first-party session. One wallet maps to one identity, while a single wallet can hold more than one challenge record. Signing a login message is not a transfer and never requires a token approval; it is also not identity-document verification. KYC, minimum age and geographic eligibility are not finalized in this release, so nothing about access should be read as a statement that you qualify for a funded stage.",
    "Access starts with a wallet connection and an EIP-4361 signature that creates a first-party session. One wallet maps to one identity, while a single wallet can hold more than one challenge record. Signing a login message is not a transfer and never requires a token approval. Openfund runs no KYC: the wallet owner is the account owner, and rewards go only to that wallet. Access to a demo account is not by itself a statement that you qualify for a funded stage; the trading rules decide that."
  ],
  [
    "دسترسی با اتصالِ کیف پول و امضای EIP-4361 شروع می‌شود که یک نشستِ first-party می‌سازد. هر کیف پول به یک هویت نگارش می‌شود، ولی یک کیف پول می‌تواند بیش از یک سابقهٔ چلنج داشته باشد. امضای پیامِ ورود انتقالِ دارایی نیست و هرگز به اجازهٔ برداشتِ توکن نیاز ندارد؛ احرازِ هویت با مدرکِ شناسایی هم نیست. الزامات KYC، حداقلِ سن و شرایط جغرافیایی در این نسخه نهایی نشده‌اند، پس نباید هیچ بخشی از دسترسی را به معنایِ واجدِ شرایط بودن برای مرحلهٔ فاندشده خواند.",
    "دسترسی با اتصالِ کیف پول و امضای EIP-4361 شروع می‌شود که یک نشستِ first-party می‌سازد. هر کیف پول به یک هویت نگارش می‌شود، ولی یک کیف پول می‌تواند بیش از یک سابقهٔ چلنج داشته باشد. امضای پیامِ ورود انتقالِ دارایی نیست و هرگز به اجازهٔ برداشتِ توکن نیاز ندارد؛ اوپن‌فاند احرازِ هویت (KYC) ندارد: مالکِ کیف پول، مالکِ حساب است و پاداش فقط به همان کیف پول می‌رود. دسترسی به حسابِ دمو به‌تنهایی به معنایِ واجدِ شرایط بودن برای مرحلهٔ فاندشده نیست؛ این را قوانینِ معاملاتی تعیین می‌کند."
  ],
  [
    "Where the document is silent, this path says so. Nothing here is a contract: purchase activation, funded accounts and payouts are not enabled in this release, and a final versioned agreement will be published before launch. Identity is one wallet to one identity, and a wallet can hold more than one challenge record; KYC, age and geographic eligibility are not finalized.",
    "Where the document is silent, this path says so. Nothing here is a contract: a final versioned agreement will be published before launch. Purchase availability is checked per plan in checkout, and funded-account payouts are not enabled in this release. Identity is one wallet to one identity, and a wallet can hold more than one challenge record; Openfund runs no KYC."
  ],
  [
    "هر جا سند ساکت است، این مسیر همان را می‌گوید. هیچ‌چیز اینجا قرارداد نیست: فعال‌سازیِ خرید، حساب فاندشده و برداشت در این نسخه فعال نیست و پیش از عرضه قراردادِ نهاییِ نسخه‌دار منتشر خواهد شد. هویت یعنی یک کیف پول و یک هویت، و یک کیف پول می‌تواند چند سابقهٔ چلنج داشته باشد؛ الزاماتِ KYC، سن و شرایطِ جغرافیایی نهایی نشده‌اند.",
    "هر جا سند ساکت است، این مسیر همان را می‌گوید. هیچ‌چیز اینجا قرارداد نیست: پیش از عرضه قراردادِ نهاییِ نسخه‌دار منتشر خواهد شد. دسترسی خرید هر پلن در صفحهٔ خرید بررسی می‌شود و برداشتِ حساب فاندشده در این نسخه فعال نیست. هویت یعنی یک کیف پول و یک هویت، و یک کیف پول می‌تواند چند سابقهٔ چلنج داشته باشد؛ اوپن‌فاند احرازِ هویت (KYC) ندارد."
  ],
  [
    "Eligibility rules — age, geography and identity checks — are not finalized yet, so we do not state them here. Connecting a wallet proves you control it for this session; it does not confirm you meet any future requirement. Final eligibility terms will be published with the versioned agreement before launch.",
    "You must be at least 18 and allowed by the laws of the place where you live to use Openfund; checking those laws is your responsibility. Openfund runs no KYC and never asks for identity documents: the wallet that signs in owns the account. The Terms of Use set out the full conditions."
  ],
  [
    "قواعد واجدشرایط‌بودن — سن، جغرافیا و بررسی هویت — هنوز نهایی نشده‌اند، پس اینجا آن‌ها را بیان نمی‌کنیم. اتصال کیف پول فقط مالکیت آن را برای همین نشست ثابت می‌کند و تأیید نمی‌کند که شرایط آینده را داری. شرایط نهاییِ دسترسی، همراه قرارداد نسخه‌دار پیش از عرضه منتشر خواهد شد.",
    "باید دست‌کم ۱۸ سال داشته باشی و قوانین محل زندگی‌ات استفاده از اوپن‌فاند را مجاز بداند؛ بررسی این قوانین با خودت است. اوپن‌فاند احراز هویت (KYC) ندارد و هرگز مدرک هویتی نمی‌خواهد: کیف پولی که با آن وارد می‌شوی مالک حساب است. شرایط کامل در شرایط استفاده آمده است."
  ],
  [
    "Openfund’s registration details, service entity, verification requirements and geographic restrictions are not finalized and will be announced before launch. No other company’s license, registration number or address is attributed to Openfund.",
    "Openfund’s registration details, service entity and geographic restrictions are not finalized and will be announced before launch. Openfund runs no KYC and never asks for identity documents. No other company’s license, registration number or address is attributed to Openfund."
  ],
  [
    "اطلاعات ثبت، شخصیت حقوقی ارائه‌دهنده، شرایط احراز هویت و محدودیت‌های جغرافیایی اوپن‌فاند هنوز نهایی نشده‌اند و پیش از ارائهٔ خدمات اعلام خواهند شد. مجوز، شمارهٔ ثبت یا نشانی شرکت دیگری به اوپن‌فاند نسبت داده نمی‌شود.",
    "اطلاعات ثبت، شخصیت حقوقی ارائه‌دهنده و محدودیت‌های جغرافیایی اوپن‌فاند هنوز نهایی نشده‌اند و پیش از ارائهٔ خدمات اعلام خواهند شد. اوپن‌فاند احراز هویت (KYC) ندارد و هرگز مدرک هویتی نمی‌خواهد. مجوز، شمارهٔ ثبت یا نشانی شرکت دیگری به اوپن‌فاند نسبت داده نمی‌شود."
  ],
  [
    "Openfund status: purchase activation, funded accounts and payouts are not enabled in this release, and a final versioned agreement will be published before launch. What runs today is a single server-side simulated free_demo account per user, funded once with 100,000 virtual DAI and priced from live Open Oracle prices, with no deposits, withdrawals, refills or resets. Demo profit is not money owed to the trader, and trading the demo does not establish eligibility for a funded account. Every figure in this path is a published term of record.",
    "Openfund status: purchase availability is checked per plan in checkout, funded-account payouts are not enabled in this release, and a final versioned agreement will be published before launch. What runs today is a single server-side simulated free_demo account per user, funded once with 100,000 virtual DAI and priced from live Open Oracle prices, with no deposits, withdrawals, refills or resets. Demo profit is not money owed to the trader, and trading the demo does not establish eligibility for a funded account. Every figure in this path is a published term of record."
  ],
  [
    "وضعیت اوپن‌فاند: فعال‌سازیِ خرید، حساب فاندشده و برداشت در این نسخه فعال نیست و پیش از عرضه، قراردادِ نهاییِ نسخه‌دار منتشر خواهد شد. آنچه امروز کار می‌کند یک حسابِ شبیه‌سازی‌شدهٔ free_demo در سمت سرور است، به ازای هر کاربر یکی، یک‌بار با ۱۰۰٬۰۰۰ دای مجازی تأمین شده و از قیمت زندهٔ Open Oracle قیمت‌گذاری می‌شود؛ بدون واریز، برداشت، شارژِ مجدد یا بازنشانی. سودِ دمو پولی نیست که به معامله‌گر بدهکار باشند، و معاملهٔ دمو واجدِ شرایط شدن برای حساب فاندشده را اثبات نمی‌کند. هر عددی در این مسیر، شرطِ منتشرشده و مرجع است.",
    "وضعیت اوپن‌فاند: دسترسی خرید هر پلن در صفحهٔ خرید بررسی می‌شود، برداشتِ حساب فاندشده در این نسخه فعال نیست و پیش از عرضه، قراردادِ نهاییِ نسخه‌دار منتشر خواهد شد. آنچه امروز کار می‌کند یک حسابِ شبیه‌سازی‌شدهٔ free_demo در سمت سرور است، به ازای هر کاربر یکی، یک‌بار با ۱۰۰٬۰۰۰ دای مجازی تأمین شده و از قیمت زندهٔ Open Oracle قیمت‌گذاری می‌شود؛ بدون واریز، برداشت، شارژِ مجدد یا بازنشانی. سودِ دمو پولی نیست که به معامله‌گر بدهکار باشند، و معاملهٔ دمو واجدِ شرایط شدن برای حساب فاندشده را اثبات نمی‌کند. هر عددی در این مسیر، شرطِ منتشرشده و مرجع است."
  ],
  [
    "All four structures above are published terms of record for Openfund; purchase activation, funded accounts and payouts are not enabled in this release, so nothing here is purchasable or enforced today. Independent review of the product is planned and not yet performed. News-trading and weekend rules for funded stages, a scaling plan and the reset and appeal process are not finalized.",
    "All four structures above are published terms of record for Openfund; purchase availability is checked per plan in checkout, while funded-account payouts are not enabled in this release. Independent review of the product is planned and not yet performed. News-trading and weekend rules for funded stages, a scaling plan and the reset and appeal process are not finalized."
  ],
  [
    "همهٔ ساختارهایِ بالا شرایطِ منتشرشده و مرجعِ اوپن‌فاند است؛ فعال‌سازیِ خرید، حساب فاندشده و برداشت در این نسخه فعال نیست، پس هیچ‌یک از این‌ها امروز قابلِ خرید یا قابلِ اجرا نیست. بررسیِ مستقلِ محصول در برنامه است و هنوز انجام نشده. قواعدِ معاملهٔ خبری و آخرِ هفته برای مرحلهٔ فاندشده، طرحِ scaling و فرایندِ بازنشانی و اعتراض نهایی نشده‌اند.",
    "همهٔ ساختارهایِ بالا شرایطِ منتشرشده و مرجعِ اوپن‌فاند است؛ دسترسی خرید هر پلن در صفحهٔ خرید بررسی می‌شود، اما برداشتِ حساب فاندشده در این نسخه فعال نیست. بررسیِ مستقلِ محصول در برنامه است و هنوز انجام نشده. قواعدِ معاملهٔ خبری و آخرِ هفته برای مرحلهٔ فاندشده، طرحِ scaling و فرایندِ بازنشانی و اعتراض نهایی نشده‌اند."
  ],
  [
    "Where the document is silent, this path says so. Nothing here is a contract: purchase activation, funded accounts and payouts are not enabled in this release, and a final versioned agreement will be published before launch. Identity is one wallet to one identity, and a wallet can hold more than one challenge record; Openfund runs no KYC.",
    "Where the document is silent, this path says so. Nothing here is a contract: a final versioned agreement will be published before launch. Purchase availability is checked per plan in checkout, and funded-account payouts are not enabled in this release. Identity is one wallet to one identity, and a wallet can hold more than one challenge record; Openfund runs no KYC."
  ],
  [
    "هر جا سند ساکت است، این مسیر همان را می‌گوید. هیچ‌چیز اینجا قرارداد نیست: فعال‌سازیِ خرید، حساب فاندشده و برداشت در این نسخه فعال نیست و پیش از عرضه قراردادِ نهاییِ نسخه‌دار منتشر خواهد شد. هویت یعنی یک کیف پول و یک هویت، و یک کیف پول می‌تواند چند سابقهٔ چلنج داشته باشد؛ اوپن‌فاند احرازِ هویت (KYC) ندارد.",
    "هر جا سند ساکت است، این مسیر همان را می‌گوید. هیچ‌چیز اینجا قرارداد نیست: پیش از عرضه قراردادِ نهاییِ نسخه‌دار منتشر خواهد شد. دسترسی خرید هر پلن در صفحهٔ خرید بررسی می‌شود و برداشتِ حساب فاندشده در این نسخه فعال نیست. هویت یعنی یک کیف پول و یک هویت، و یک کیف پول می‌تواند چند سابقهٔ چلنج داشته باشد؛ اوپن‌فاند احرازِ هویت (KYC) ندارد."
  ],
  [
    "Nothing in this lesson is active in the current release: purchase activation, funded accounts and payouts are not enabled, and a final versioned agreement will be published before launch. The payout rails, payout fees, taxes and the settlement currency and network are not finalized. What is described here is the published terms of record - conditions you can plan against, not money you can request. The Free Trial pays nothing and never converts into a funded account.",
    "Nothing in this lesson is active in the current release: purchase availability is checked per plan in checkout, but funded-account payouts are not enabled, and a final versioned agreement will be published before launch. The payout rails, payout fees, taxes and the settlement currency and network are not finalized. What is described here is the published terms of record - conditions you can plan against, not money you can request. The Free Trial pays nothing and never converts into a funded account."
  ],
  [
    "هیچ‌چیز در این درس در نسخهٔ فعلی فعال نیست: فعال‌سازیِ خرید، حساب فاندشده و برداشت فعال نیستند و پیش از عرضه قراردادِ نهاییِ نسخه‌دار منتشر خواهد شد. مسیرهایِ برداشت، کارمزدِ برداشت، مالیات و ارز و شبکهٔ تسویه نهایی نشده‌اند. آنچه اینجا آمده شرایطِ منتشرشده و مرجع است — شرایطی که می‌توانی بر مبنای‌شان برنامه بریزی، نه پولی که بتوانی درخواست کنی. تستِ رایگان هیچ پرداختی ندارد و هرگز به حساب فاندشده تبدیل نمی‌شود.",
    "هیچ‌چیز در این درس در نسخهٔ فعلی فعال نیست: دسترسی خرید هر پلن در صفحهٔ خرید بررسی می‌شود، اما برداشتِ حساب فاندشده فعال نیست و پیش از عرضه قراردادِ نهاییِ نسخه‌دار منتشر خواهد شد. مسیرهایِ برداشت، کارمزدِ برداشت، مالیات و ارز و شبکهٔ تسویه نهایی نشده‌اند. آنچه اینجا آمده شرایطِ منتشرشده و مرجع است — شرایطی که می‌توانی بر مبنای‌شان برنامه بریزی، نه پولی که بتوانی درخواست کنی. تستِ رایگان هیچ پرداختی ندارد و هرگز به حساب فاندشده تبدیل نمی‌شود."
  ],
  [
    "Openfund context: a checklist is most valuable where the account has hard boundaries. On the simulated Prop Trading demo a daily loss is measured against the higher of the day-start balance or day-start equity and resets at 00:00 UTC+3, and touching a limit is a breach - so writing the size and the stop before the order is how you keep a single decision from reaching that line. A checklist and journal are process, not a shortcut: purchase activation, funded accounts and payouts are not enabled in this release, and nothing here is investment advice or a promise that discipline produces profit or passes an evaluation.",
    "Openfund context: a checklist is most valuable where the account has hard boundaries. On the simulated Prop Trading demo a daily loss is measured against the higher of the day-start balance or day-start equity and resets at 00:00 UTC+3, and touching a limit is a breach - so writing the size and the stop before the order is how you keep a single decision from reaching that line. A checklist and journal are process, not a shortcut: purchase availability is checked per plan in checkout, but funded-account payouts are not enabled in this release, and nothing here is investment advice or a promise that discipline produces profit or passes an evaluation."
  ],
  [
    "زمینهٔ اوپن‌فاند: چک‌لیست آن‌جا بیشترین ارزش را دارد که حساب مرزهای سخت دارد. در دموی شبیه‌سازی‌شدهٔ معامله‌گری پراپ، ضررِ روزانه با بزرگ‌ترِ موجودی یا ارزش خالصِ ابتدای روز سنجیده می‌شود و ساعت ۰۰:۰۰ (UTC+3) بازنشانی می‌گردد، و یک بار لمسِ سقف نقض است — پس نوشتنِ اندازه و حد ضرر پیش از سفارش، راهِ این است که یک تصمیمِ تنها به آن خط نرسد. چک‌لیست و ژورنال فرآیندند، نه میان‌بر: فعال‌سازیِ خرید، حساب فاندشده و برداشت در این نسخه فعال نیست و هیچ‌چیز اینجا توصیهٔ سرمایه‌گذاری یا این وعده نیست که نظم سود می‌سازد یا ارزیابی را قبول می‌کند.",
    "زمینهٔ اوپن‌فاند: چک‌لیست آن‌جا بیشترین ارزش را دارد که حساب مرزهای سخت دارد. در دموی شبیه‌سازی‌شدهٔ معامله‌گری پراپ، ضررِ روزانه با بزرگ‌ترِ موجودی یا ارزش خالصِ ابتدای روز سنجیده می‌شود و ساعت ۰۰:۰۰ (UTC+3) بازنشانی می‌گردد، و یک بار لمسِ سقف نقض است — پس نوشتنِ اندازه و حد ضرر پیش از سفارش، راهِ این است که یک تصمیمِ تنها به آن خط نرسد. چک‌لیست و ژورنال فرآیندند، نه میان‌بر: دسترسی خرید هر پلن در صفحهٔ خرید بررسی می‌شود، اما برداشتِ حساب فاندشده در این نسخه فعال نیست و هیچ‌چیز اینجا توصیهٔ سرمایه‌گذاری یا این وعده نیست که نظم سود می‌سازد یا ارزیابی را قبول می‌کند."
  ],
  [
    "Scope matters. This release is read-only on perpetual markets and cannot execute on-chain, so an automated system here means analysis, monitoring and backtesting over the records, not live orders. The Prop Trading environment is a single server-side simulated demo funded once with 100,000 virtual DAI at live Open Oracle prices, with purchase activation, funded accounts and payouts not enabled. Treat each backtest as a rehearsal, and the CSV journal analyzer and portfolio dashboard - fed by the account records - as tools for measuring a process, not evidence about results.",
    "Scope matters. This release is read-only on perpetual markets and cannot execute on-chain, so an automated system here means analysis, monitoring and backtesting over the records, not live orders. The Prop Trading environment is a single server-side simulated demo funded once with 100,000 virtual DAI at live Open Oracle prices, with challenge purchases open and funded-account payouts not enabled. Treat each backtest as a rehearsal, and the CSV journal analyzer and portfolio dashboard - fed by the account records - as tools for measuring a process, not evidence about results."
  ],
  [
    "دامنه مهم است. در این نسخه معاملهٔ perpetual فقط‌خواندنی است و اجرای آن‌چین فعال نیست، پس سیستمِ خودکار اینجا یعنی تحلیل، پایش و backtest روی سوابق — نه سفارشِ زنده. محیطِ معاملهٔ پراپ یک دموی شبیه‌سازی‌شدهٔ سروری است که یک‌بار با ۱۰۰٬۰۰۰ دای مجازی تأمین و از قیمت زندهٔ Open Oracle قیمت‌گذاری می‌شود، و فعال‌سازیِ خرید، حساب فاندشده و برداشت فعال نیستند. هر backtestی را تمرین بدان، و تحلیل‌گرِ ژورنالِ CSV و داشبوردِ پرتفوی — تغذیه‌شده از سوابقِ حساب — را ابزارِ سنجشِ فرآیند بخوان، نه مدرکِ نتیجه‌ها.",
    "دامنه مهم است. در این نسخه معاملهٔ perpetual فقط‌خواندنی است و اجرای آن‌چین فعال نیست، پس سیستمِ خودکار اینجا یعنی تحلیل، پایش و backtest روی سوابق — نه سفارشِ زنده. محیطِ معاملهٔ پراپ یک دموی شبیه‌سازی‌شدهٔ سروری است که یک‌بار با ۱۰۰٬۰۰۰ دای مجازی تأمین و از قیمت زندهٔ Open Oracle قیمت‌گذاری می‌شود؛ دسترسی خرید هر پلن در صفحهٔ خرید بررسی می‌شود، اما برداشتِ حساب فاندشده فعال نیست. هر backtestی را تمرین بدان، و تحلیل‌گرِ ژورنالِ CSV و داشبوردِ پرتفوی — تغذیه‌شده از سوابقِ حساب — را ابزارِ سنجشِ فرآیند بخوان، نه مدرکِ نتیجه‌ها."
  ],
  [
    "If you trade an evaluation, the stop is not your only boundary. Under the published Openfund terms of record — not purchasable or enforced in this release — the daily loss limit is measured against the higher of day-start balance or day-start equity, resets at 00:00 UTC+3, and touching it once is a breach. Standard: 5% daily (a 3% option) and 10% static total. One-phase: 3% daily (a 2% option) and 12% static total. Instant: a 5% trailing total drawdown that locks at breakeven once the account is 5% in profit. A stop that saves the position but reaches the daily limit still costs you the account.",
    "If you trade an evaluation, the stop is not your only boundary. Under the published Openfund terms of record — purchase availability is checked per plan in checkout; funded-account payouts are not enabled in this release — the daily loss limit is measured against the higher of day-start balance or day-start equity, resets at 00:00 UTC+3, and touching it once is a breach. Standard: 5% daily (a 3% option) and 10% static total. One-phase: 3% daily (a 2% option) and 12% static total. Instant: a 5% trailing total drawdown that locks at breakeven once the account is 5% in profit. A stop that saves the position but reaches the daily limit still costs you the account."
  ],
  [
    "اگر در یک ارزیابی معامله می‌کنید، حد ضرر تنها مرزِ شما نیست. طبق شرایط منتشرشده و مرجعِ اوپن‌فاند — که در این نسخه قابل خرید یا اجرا نیست — سقف ضرر روزانه با بزرگ‌ترِ موجودی یا ارزش خالصِ ابتدای روز سنجیده می‌شود، ساعت ۰۰:۰۰ (UTC+3) بازنشانی می‌شود و یک بار لمسِ آن نقض است. «استاندارد»: روزانه ۵٪ (با گزینهٔ ۳٪) و سقف کل ۱۰٪ ثابت. «تک‌مرحله‌ای»: روزانه ۳٪ (یا ۲٪) و سقف کل ۱۲٪ ثابت. «آنی»: دراودان کل ۵٪ شناور که وقتی حساب ۵٪ سود کرد در نقطهٔ سربه‌سر قفل می‌شود. حد ضرری که پوزیشن را نجات دهد اما شما را به سقف روزانه برساند، باز هم حساب را از شما گرفته است.",
    "اگر در یک ارزیابی معامله می‌کنید، حد ضرر تنها مرزِ شما نیست. طبق شرایط منتشرشده و مرجعِ اوپن‌فاند — دسترسی خرید هر پلن در صفحهٔ خرید بررسی می‌شود و برداشت از حساب فاندشده در این نسخه فعال نیست — سقف ضرر روزانه با بزرگ‌ترِ موجودی یا ارزش خالصِ ابتدای روز سنجیده می‌شود، ساعت ۰۰:۰۰ (UTC+3) بازنشانی می‌شود و یک بار لمسِ آن نقض است. «استاندارد»: روزانه ۵٪ (با گزینهٔ ۳٪) و سقف کل ۱۰٪ ثابت. «تک‌مرحله‌ای»: روزانه ۳٪ (یا ۲٪) و سقف کل ۱۲٪ ثابت. «آنی»: دراودان کل ۵٪ شناور که وقتی حساب ۵٪ سود کرد در نقطهٔ سربه‌سر قفل می‌شود. حد ضرری که پوزیشن را نجات دهد اما شما را به سقف روزانه برساند، باز هم حساب را از شما گرفته است."
  ],
  [
    "A consistency rule caps the share of total profit that a single best day may account for, so a result cannot rest on one lucky spike. It is usually written as a percentage: if the cap were 35%, no day could exceed 35% of cumulative profit. The exact percentage differs by firm and by plan; Openfund publishes its own challenge conditions on its rulebook page, and paid activation, funded accounts and payouts are not enabled in this release.",
    "A consistency rule caps the share of total profit that a single best day may account for, so a result cannot rest on one lucky spike. It is usually written as a percentage: if the cap were 35%, no day could exceed 35% of cumulative profit. The exact percentage differs by firm and by plan; Openfund publishes its own challenge conditions on its rulebook page; purchase availability is checked per plan in checkout, and funded-account payouts are not enabled in this release."
  ],
  [
    "قانون تداوم سهمِ بزرگ‌ترین روزِ سود را از مجموعِ سود محدود می‌کند تا نتیجه به یک اوجِ خوش‌یام وابسته نشود. این قانون معمولاً درصدی بیان می‌شود: اگر سقف ۳۵٪ باشد، هیچ روزی نباید از ۳۵٪ سودِ انباشته بیشتر شود. این درصد بر اساس شرکت و پلن فرق می‌کند؛ اوپن‌فاند شرایطِ چلنجِ خودش را در صفحهٔ قوانین منتشر می‌کند و فعال‌سازیِ پولی، حساب فاندشده و برداشت در این نسخه فعال نیستند.",
    "قانون تداوم سهمِ بزرگ‌ترین روزِ سود را از مجموعِ سود محدود می‌کند تا نتیجه به یک اوجِ خوش‌یام وابسته نشود. این قانون معمولاً درصدی بیان می‌شود: اگر سقف ۳۵٪ باشد، هیچ روزی نباید از ۳۵٪ سودِ انباشته بیشتر شود. این درصد بر اساس شرکت و پلن فرق می‌کند؛ اوپن‌فاند شرایطِ چلنجِ خودش را در صفحهٔ قوانین منتشر می‌کند؛ دسترسی خرید هر پلن در صفحهٔ خرید بررسی می‌شود و برداشتِ حساب فاندشده در این نسخه فعال نیست."
  ],
  [
    "Purchase activation, funded accounts and payouts are not enabled in this release.",
    "Purchase availability is checked per plan in checkout; funded-account payouts are not enabled in this release."
  ],
  [
    "فعال‌سازی خرید، حساب فاندشده و برداشت در این نسخه فعال نیست.",
    "دسترسی خرید هر پلن در صفحهٔ خرید بررسی می‌شود؛ برداشت از حساب فاندشده در این نسخه فعال نیست."
  ],
  [
    "Pick the model that fits and read its terms in full. Purchase activation is not available in this release; until then, connect a wallet and request the 14-day Free Trial from the Prop dashboard to rehearse the challenge path under its real rules.",
    "Pick the model that fits and read its terms in full; purchase availability is checked per plan in checkout. You can also connect a wallet and request the 14-day Free Trial from the Prop dashboard to rehearse the challenge path under its real rules."
  ],
  [
    "مدل مناسب را انتخاب کن و شرایطش را کامل بخوان. فعال‌سازی خرید در این نسخه فراهم نیست؛ تا آن زمان می‌توانی کیف پول را وصل کنی و از داشبورد Prop تست رایگان ۱۴ روزه بگیری تا مسیر چلنج را با قواعد واقعی‌اش تمرین کنی.",
    "مدل مناسب را انتخاب کن و شرایطش را کامل بخوان؛ دسترسی خرید هر پلن در صفحهٔ خرید بررسی می‌شود. همچنین می‌توانی کیف پول را وصل کنی و از داشبورد Prop تست رایگان ۱۴ روزه بگیری تا مسیر چلنج را با قواعد واقعی‌اش تمرین کنی."
  ],
  [
    "Four published models: Standard (two phases), One-phase (a single target), Instant (no evaluation, funded stage from day one) and a 14-day Free Trial that rehearses Standard rules. These are the terms of record; purchasing them is not enabled in this release.",
    "Four published models: Standard (two phases), One-phase (a single target), Instant (no evaluation, funded stage from day one) and a 14-day Free Trial that rehearses Standard rules. These are the terms of record, and purchase availability is checked per plan in checkout."
  ],
  [
    "چهار مدلِ منتشرشده: استاندارد (دومرحله‌ای)، تک‌مرحله‌ای (یک هدف)، آنی (بدون ارزیابی، از روز اول در مرحلهٔ فاندشده) و تست رایگان ۱۴روزه که قواعد استاندارد را تمرین می‌کند. این‌ها شرایطِ مرجع‌اند؛ خرید آن‌ها در این نسخه فعال نیست.",
    "چهار مدلِ منتشرشده: استاندارد (دومرحله‌ای)، تک‌مرحله‌ای (یک هدف)، آنی (بدون ارزیابی، از روز اول در مرحلهٔ فاندشده) و تست رایگان ۱۴روزه که قواعد استاندارد را تمرین می‌کند. این‌ها شرایطِ مرجع‌اند و دسترسی خرید هر پلن در صفحهٔ خرید بررسی می‌شود."
  ],
  [
    "Purchase activation is not enabled in this release, so there is no checkout to use and we do not publish payment methods. Until it is live, connect a wallet and use the simulated demo. Final commercial terms will be published with the versioned agreement before launch.",
    "Purchase availability is checked per plan in checkout: choose a challenge and an account size, then complete checkout; the challenge activates after the payment is verified. Final commercial terms will be published with the versioned agreement before launch."
  ],
  [
    "فعال‌سازی خرید در این نسخه فعال نیست؛ بنابراین درگاه خریدی وجود ندارد و روش پرداختی منتشر نمی‌کنیم. تا زمان فعال شدن، کیف پول را وصل کن و از دموی شبیه‌سازی‌شده استفاده کن. شرایط نهاییِ تجاری پیش از عرضه، همراه قرارداد نسخه‌دار منتشر خواهد شد.",
    "دسترسی خرید هر پلن در صفحهٔ خرید بررسی می‌شود: چلنج و اندازهٔ حساب را انتخاب کن و پرداخت را کامل کن؛ پس از تأیید پرداخت، چلنج فعال می‌شود. شرایط نهاییِ تجاری پیش از عرضه، همراه قرارداد نسخه‌دار منتشر خواهد شد."
  ],
  [
    "The Transparency page uses a separate, explicitly labelled sample dataset to demonstrate a future reporting interface. It is not live reserves, verified performance or an audit. Public verification and independent review remain planned.",
    "The Transparency page publishes sales, challenge outcomes, trader payouts, the treasury wallet, financial obligations and verified expenses, computed from Openfund records and the public chain. It is not an audit; independent review remains planned."
  ],
  [
    "صفحهٔ شفافیت برای نمایش رابط گزارش‌دهی آینده، مجموعه‌دادهٔ مستقل و صریحاً نمونه به کار می‌برد. این داده، ذخایر زنده، عملکرد راستی‌آزمایی‌شده یا حسابرسی نیست. راستی‌آزمایی عمومی و بررسی مستقل همچنان در برنامه است.",
    "صفحهٔ شفافیت فروش، نتیجهٔ چالش‌ها، پرداخت به معامله‌گران، کیف پول خزانه، تعهدات مالی و هزینه‌های تأییدشده را منتشر می‌کند که از سوابق اوپن‌فاند و زنجیرهٔ عمومی محاسبه می‌شوند. این صفحه حسابرسی نیست؛ بررسی مستقل همچنان در برنامه است."
  ],
  [
    "قاعدة الاتساق تحدّ من الحصة التي يمكن أن يشكّلها أفضل يوم واحد من إجمالي الربح، حتى لا تقوم النتيجة على قفزة محظوظة واحدة. وتُكتب عادةً كنسبة مئوية: إذا كان السقف 35%، فلا يجوز لأي يوم أن يتجاوز 35% من الربح التراكمي. تختلف النسبة الدقيقة باختلاف الشركة والخطة؛ وتنشر Openfund شروط تحدياتها في صفحة دليل القواعد؛ وشراء التحديات مفتوح، ومدفوعات الحسابات الممولة غير مفعّلة في هذا الإصدار.",
    "قاعدة الاتساق تحدّ من الحصة التي يمكن أن يشكّلها أفضل يوم واحد من إجمالي الربح، حتى لا تقوم النتيجة على قفزة محظوظة واحدة. وتُكتب عادةً كنسبة مئوية: إذا كان السقف 35%، فلا يجوز لأي يوم أن يتجاوز 35% من الربح التراكمي. تختلف النسبة الدقيقة باختلاف الشركة والخطة؛ وتنشر Openfund شروط تحدياتها في صفحة دليل القواعد؛ وتُراجع أهلية شراء كل خطة في صفحة الشراء، ومدفوعات الحسابات الممولة غير مفعّلة في هذا الإصدار."
  ],
  [
    "الهياكل الأربعة أعلاه كلها شروط مرجعية منشورة لـ Openfund؛ وشراء التحديات مفتوح، بينما مدفوعات الحسابات الممولة غير مفعّلة في هذا الإصدار. المراجعة المستقلة للمنتج مخطط لها ولم تُجرَ بعد. لم تُحسم بعد قواعد التداول وقت الأخبار وعطلات نهاية الأسبوع للمراحل الممولة، ولا خطة التوسّع، ولا إجراءات إعادة الضبط والتظلم.",
    "الهياكل الأربعة أعلاه كلها شروط مرجعية منشورة لـ Openfund؛ وتُراجع أهلية شراء كل خطة في صفحة الشراء، بينما مدفوعات الحسابات الممولة غير مفعّلة في هذا الإصدار. المراجعة المستقلة للمنتج مخطط لها ولم تُجرَ بعد. لم تُحسم بعد قواعد التداول وقت الأخبار وعطلات نهاية الأسبوع للمراحل الممولة، ولا خطة التوسّع، ولا إجراءات إعادة الضبط والتظلم."
  ],
  [
    "أربعة نماذج منشورة: القياسي (مرحلتان)، وأحادي المرحلة (هدف واحد)، والفوري (بلا تقييم، مرحلة ممولة من اليوم الأول)، وتجربة مجانية لمدة 14 يومًا تتمرّن على قواعد القياسي. هذه هي الشروط المرجعية، وشراء التحديات مفتوح.",
    "أربعة نماذج منشورة: القياسي (مرحلتان)، وأحادي المرحلة (هدف واحد)، والفوري (بلا تقييم، مرحلة ممولة من اليوم الأول)، وتجربة مجانية لمدة 14 يومًا تتمرّن على قواعد القياسي. هذه هي الشروط المرجعية، وتُراجع أهلية شراء كل خطة في صفحة الشراء."
  ],
  [
    "إذا كنت تتداول في تقييم، فالإيقاف ليس حدّك الوحيد. وفق الشروط المرجعية المنشورة لـ Openfund — شراء التحديات مفتوح، ومدفوعات الحسابات الممولة غير مفعّلة في هذا الإصدار — يُقاس حد الخسارة اليومية مقابل الأعلى بين رصيد بداية اليوم وحقوق ملكية بداية اليوم، ويُعاد ضبطه عند 00:00 بتوقيت UTC+3، ولمسه مرة واحدة مخالفة. القياسي: 5% يوميًا (مع خيار 3%) و10% كلي ثابت. أحادي المرحلة: 3% يوميًا (مع خيار 2%) و12% كلي ثابت. الفوري: تراجع كلي متحرك بنسبة 5% يُثبَّت عند التعادل بمجرد أن يكون الحساب رابحًا بنسبة 5%. الإيقاف الذي ينقذ المركز لكنه يبلغ الحد اليومي يكلّفك الحساب رغم ذلك.",
    "إذا كنت تتداول في تقييم، فالإيقاف ليس حدّك الوحيد. وفق الشروط المرجعية المنشورة لـ Openfund — تُراجع أهلية شراء كل خطة في صفحة الشراء، ومدفوعات الحسابات الممولة غير مفعّلة في هذا الإصدار — يُقاس حد الخسارة اليومية مقابل الأعلى بين رصيد بداية اليوم وحقوق ملكية بداية اليوم، ويُعاد ضبطه عند 00:00 بتوقيت UTC+3، ولمسه مرة واحدة مخالفة. القياسي: 5% يوميًا (مع خيار 3%) و10% كلي ثابت. أحادي المرحلة: 3% يوميًا (مع خيار 2%) و12% كلي ثابت. الفوري: تراجع كلي متحرك بنسبة 5% يُثبَّت عند التعادل بمجرد أن يكون الحساب رابحًا بنسبة 5%. الإيقاف الذي ينقذ المركز لكنه يبلغ الحد اليومي يكلّفك الحساب رغم ذلك."
  ],
  [
    "لا شيء في هذا الدرس مفعّل في الإصدار الحالي: شراء التحديات مفتوح، لكن مدفوعات الحسابات الممولة غير مفعّلة، وستُنشر اتفاقية نهائية ذات إصدار قبل الإطلاق. لم تُحسم بعد مسارات الدفع ورسومه والضرائب وعملة التسوية وشبكتها. ما يوصف هنا هو الشروط المرجعية المنشورة - شروط يمكنك التخطيط وفقها، لا أموال يمكنك طلبها. التجربة المجانية لا تدفع شيئًا ولا تتحول أبدًا إلى حساب ممول.",
    "لا شيء في هذا الدرس مفعّل في الإصدار الحالي: تُراجع أهلية شراء كل خطة في صفحة الشراء، لكن مدفوعات الحسابات الممولة غير مفعّلة، وستُنشر اتفاقية نهائية ذات إصدار قبل الإطلاق. لم تُحسم بعد مسارات الدفع ورسومه والضرائب وعملة التسوية وشبكتها. ما يوصف هنا هو الشروط المرجعية المنشورة - شروط يمكنك التخطيط وفقها، لا أموال يمكنك طلبها. التجربة المجانية لا تدفع شيئًا ولا تتحول أبدًا إلى حساب ممول."
  ],
  [
    "الأرقام التي تظهر في الإجابات هي الشروط المرجعية المنشورة للتحديات. شراء التحديات مفتوح؛ ومدفوعات الحسابات الممولة غير مفعّلة في هذا الإصدار — وحيث لم يُحسم شيء بعد، تقول الإجابة ذلك.",
    "الأرقام التي تظهر في الإجابات هي الشروط المرجعية المنشورة للتحديات. تُراجع أهلية شراء كل خطة في صفحة الشراء؛ ومدفوعات الحسابات الممولة غير مفعّلة في هذا الإصدار — وحيث لم يُحسم شيء بعد، تقول الإجابة ذلك."
  ],
  [
    "سياق Openfund: قائمة التحقق أكثر قيمة حيث يملك الحساب حدودًا صارمة. في العرض التجريبي المحاكى لتداول Prop تُقاس الخسارة اليومية مقابل الأعلى بين رصيد بداية اليوم وحقوق ملكية بداية اليوم وتُعاد ضبطها عند 00:00 بتوقيت UTC+3، ولمس الحد مخالفة - لذا فكتابة الحجم والإيقاف قبل الأمر هي طريقتك لمنع قرار واحد من بلوغ ذلك الخط. قائمة التحقق والسجل عملية لا طريق مختصر: شراء التحديات مفتوح، لكن مدفوعات الحسابات الممولة غير مفعّلة في هذا الإصدار، ولا شيء هنا نصيحة استثمارية أو وعد بأن الانضباط ينتج ربحًا أو ينجح في تقييم.",
    "سياق Openfund: قائمة التحقق أكثر قيمة حيث يملك الحساب حدودًا صارمة. في العرض التجريبي المحاكى لتداول Prop تُقاس الخسارة اليومية مقابل الأعلى بين رصيد بداية اليوم وحقوق ملكية بداية اليوم وتُعاد ضبطها عند 00:00 بتوقيت UTC+3، ولمس الحد مخالفة - لذا فكتابة الحجم والإيقاف قبل الأمر هي طريقتك لمنع قرار واحد من بلوغ ذلك الخط. قائمة التحقق والسجل عملية لا طريق مختصر: تُراجع أهلية شراء كل خطة في صفحة الشراء، لكن مدفوعات الحسابات الممولة غير مفعّلة في هذا الإصدار، ولا شيء هنا نصيحة استثمارية أو وعد بأن الانضباط ينتج ربحًا أو ينجح في تقييم."
  ],
  [
    "اختر النموذج المناسب واقرأ شروطه كاملة؛ شراء التحديات مفتوح. ويمكنك أيضًا ربط محفظتك وطلب النسخة التجريبية المجانية لمدة 14 يومًا من لوحة Prop للتمرّن على مسار التحدي بقواعده الحقيقية.",
    "اختر النموذج المناسب واقرأ شروطه كاملة؛ تُراجع أهلية شراء كل خطة في صفحة الشراء. ويمكنك أيضًا ربط محفظتك وطلب النسخة التجريبية المجانية لمدة 14 يومًا من لوحة Prop للتمرّن على مسار التحدي بقواعده الحقيقية."
  ],
  [
    "شروط مرجعية منشورة — شراء التحديات مفتوح.",
    "شروط مرجعية منشورة — تُراجع أهلية شراء كل خطة في صفحة الشراء."
  ],
  [
    "شراء التحديات مفتوح: اختر تحديًا وحجم الحساب، ثم أكمل الدفع؛ يُفعَّل التحدي بعد التحقق من الدفع. ستُنشر الشروط التجارية النهائية مع الاتفاقية ذات الإصدار قبل الإطلاق.",
    "تُراجع أهلية شراء كل خطة في صفحة الشراء: اختر تحديًا وحجم الحساب، ثم أكمل الدفع؛ يُفعَّل التحدي بعد التحقق من الدفع. ستُنشر الشروط التجارية النهائية مع الاتفاقية ذات الإصدار قبل الإطلاق."
  ],
  [
    "شراء التحديات مفتوح؛ ومدفوعات الحسابات الممولة غير مفعّلة في هذا الإصدار.",
    "تُراجع أهلية شراء كل خطة في صفحة الشراء؛ ومدفوعات الحسابات الممولة غير مفعّلة في هذا الإصدار."
  ],
  [
    "هذه أدوات مساعدة للتخطيط، لا نصيحة تداول، وهي غير متصلة بأي أمر أو محفظة أو منصة. حيث تعكس الأداة قاعدة تحدٍّ، فالشروط هي الشروط المرجعية المنشورة — شراء التحديات مفتوح، ومدفوعات الحسابات الممولة غير مفعّلة في هذا الإصدار.",
    "هذه أدوات مساعدة للتخطيط، لا نصيحة تداول، وهي غير متصلة بأي أمر أو محفظة أو منصة. حيث تعكس الأداة قاعدة تحدٍّ، فالشروط هي الشروط المرجعية المنشورة — تُراجع أهلية شراء كل خطة في صفحة الشراء، ومدفوعات الحسابات الممولة غير مفعّلة في هذا الإصدار."
  ],
  [
    "حالة Openfund: شراء التحديات مفتوح، ومدفوعات الحسابات الممولة غير مفعّلة في هذا الإصدار، وستُنشر اتفاقية نهائية ذات إصدار قبل الإطلاق. ما يعمل اليوم حساب free_demo محاكى واحد على الخادم لكل مستخدم، يُموَّل مرة واحدة بـ 100,000 DAI افتراضي ومسعّر من أسعار Open Oracle الحية، بلا إيداعات أو سحوبات أو إعادة تعبئة أو إعادة ضبط. الربح التجريبي ليس مالًا مستحقًا للمتداول، وتداول العرض التجريبي لا يثبت الأهلية لحساب ممول. كل رقم في هذا المسار شرط مرجعي منشور.",
    "حالة Openfund: تُراجع أهلية شراء كل خطة في صفحة الشراء، ومدفوعات الحسابات الممولة غير مفعّلة في هذا الإصدار، وستُنشر اتفاقية نهائية ذات إصدار قبل الإطلاق. ما يعمل اليوم حساب free_demo محاكى واحد على الخادم لكل مستخدم، يُموَّل مرة واحدة بـ 100,000 DAI افتراضي ومسعّر من أسعار Open Oracle الحية، بلا إيداعات أو سحوبات أو إعادة تعبئة أو إعادة ضبط. الربح التجريبي ليس مالًا مستحقًا للمتداول، وتداول العرض التجريبي لا يثبت الأهلية لحساب ممول. كل رقم في هذا المسار شرط مرجعي منشور."
  ],
  [
    "حيث يصمت المستند، يقول هذا المسار ذلك. لا شيء هنا عقد: ستُنشر اتفاقية نهائية بإصدار مرقّم قبل الإطلاق. شراء التحديات مفتوح، والسحوبات من الحسابات الممولة غير مفعّلة في هذا الإصدار. الهوية تعني محفظة واحدة لهوية واحدة، ويمكن لمحفظة واحدة أن تحمل أكثر من سجل تحدٍّ؛ ولا تُجري Openfund أي تحقق من الهوية (KYC).",
    "حيث يصمت المستند، يقول هذا المسار ذلك. لا شيء هنا عقد: ستُنشر اتفاقية نهائية بإصدار مرقّم قبل الإطلاق. تُراجع أهلية شراء كل خطة في صفحة الشراء، والسحوبات من الحسابات الممولة غير مفعّلة في هذا الإصدار. الهوية تعني محفظة واحدة لهوية واحدة، ويمكن لمحفظة واحدة أن تحمل أكثر من سجل تحدٍّ؛ ولا تُجري Openfund أي تحقق من الهوية (KYC)."
  ],
  [
    "Правило последовательности ограничивает долю общей прибыли, которую может дать один лучший день, чтобы результат не держался на одном удачном всплеске. Обычно оно записывается в процентах: при пороге 35% ни один день не может превысить 35% накопленной прибыли. Точный процент зависит от компании и плана; Openfund публикует собственные условия челленджей на странице свода правил; покупка челленджей открыта, а выплаты по финансируемым счетам в этом выпуске не включены.",
    "Правило последовательности ограничивает долю общей прибыли, которую может дать один лучший день, чтобы результат не держался на одном удачном всплеске. Обычно оно записывается в процентах: при пороге 35% ни один день не может превысить 35% накопленной прибыли. Точный процент зависит от компании и плана; Openfund публикует собственные условия челленджей на странице свода правил; доступность покупки каждого плана проверяется при оформлении, а выплаты по финансируемым счетам в этом выпуске не включены."
  ],
  [
    "Все четыре структуры выше — опубликованные действующие условия Openfund; покупка челленджей открыта, а выплаты по финансируемым счетам в этом выпуске не включены. Независимая проверка продукта запланирована и ещё не проведена. Правила торговли на новостях и в выходные для финансируемых этапов, план масштабирования и процесс сброса и апелляции не окончательны.",
    "Все четыре структуры выше — опубликованные действующие условия Openfund; доступность покупки каждого плана проверяется при оформлении, а выплаты по финансируемым счетам в этом выпуске не включены. Независимая проверка продукта запланирована и ещё не проведена. Правила торговли на новостях и в выходные для финансируемых этапов, план масштабирования и процесс сброса и апелляции не окончательны."
  ],
  [
    "Четыре опубликованные модели: Standard (два этапа), One-phase (одна цель), Instant (без оценки, финансируемый этап с первого дня) и 14-дневный бесплатный пробный, повторяющий правила Standard. Это действующие условия, и покупка челленджей открыта.",
    "Четыре опубликованные модели: Standard (два этапа), One-phase (одна цель), Instant (без оценки, финансируемый этап с первого дня) и 14-дневный бесплатный пробный, повторяющий правила Standard. Это действующие условия, и доступность покупки каждого плана проверяется при оформлении."
  ],
  [
    "Если вы торгуете на оценке, стоп — не единственная граница. По опубликованным действующим условиям Openfund — покупка челленджей открыта, а выплаты по финансируемым счетам в этом выпуске не включены — дневной лимит убытка измеряется от большего из баланса или эквити на начало дня, сбрасывается в 00:00 UTC+3, и одно касание — нарушение. Standard: 5% в день (вариант 3%) и 10% статический общий. One-phase: 3% в день (вариант 2%) и 12% статический общий. Instant: трейлинговая общая просадка 5%, которая фиксируется в безубытке, как только счёт в прибыли на 5%. Стоп, который спасает позицию, но достигает дневного лимита, всё равно стоит вам счёта.",
    "Если вы торгуете на оценке, стоп — не единственная граница. По опубликованным действующим условиям Openfund — доступность покупки каждого плана проверяется при оформлении, а выплаты по финансируемым счетам в этом выпуске не включены — дневной лимит убытка измеряется от большего из баланса или эквити на начало дня, сбрасывается в 00:00 UTC+3, и одно касание — нарушение. Standard: 5% в день (вариант 3%) и 10% статический общий. One-phase: 3% в день (вариант 2%) и 12% статический общий. Instant: трейлинговая общая просадка 5%, которая фиксируется в безубытке, как только счёт в прибыли на 5%. Стоп, который спасает позицию, но достигает дневного лимита, всё равно стоит вам счёта."
  ],
  [
    "Ничто в этом уроке не активно в текущем выпуске: покупка челленджей открыта, но выплаты по финансируемым счетам не включены, а итоговое версионированное соглашение будет опубликовано до запуска. Платёжные каналы, комиссии за выплаты, налоги, валюта и сеть расчётов не окончательны. Здесь описаны опубликованные действующие условия — условия, на которые можно опираться в планировании, а не деньги, которые можно запросить. Бесплатный пробный счёт ничего не выплачивает и никогда не превращается в финансируемый.",
    "Ничто в этом уроке не активно в текущем выпуске: доступность покупки каждого плана проверяется при оформлении, но выплаты по финансируемым счетам не включены, а итоговое версионированное соглашение будет опубликовано до запуска. Платёжные каналы, комиссии за выплаты, налоги, валюта и сеть расчётов не окончательны. Здесь описаны опубликованные действующие условия — условия, на которые можно опираться в планировании, а не деньги, которые можно запросить. Бесплатный пробный счёт ничего не выплачивает и никогда не превращается в финансируемый."
  ],
  [
    "Цифры в ответах — опубликованные действующие условия челленджей. Покупка челленджей открыта; выплаты по финансируемым счетам в этом выпуске не включены — если что-то ещё не решено, ответ так и говорит.",
    "Цифры в ответах — опубликованные действующие условия челленджей. доступность покупки каждого плана проверяется при оформлении; выплаты по финансируемым счетам в этом выпуске не включены — если что-то ещё не решено, ответ так и говорит."
  ],
  [
    "Контекст Openfund: чек-лист ценнее всего там, где у счёта жёсткие границы. В симулированном демо Prop-трейдинга дневной убыток измеряется от большего из баланса или эквити на начало дня и сбрасывается в 00:00 UTC+3, а касание лимита — нарушение, поэтому запись размера и стопа до ордера — способ не дать одному решению дойти до этой черты. Чек-лист и журнал — это процесс, а не короткий путь: покупка челленджей открыта, но выплаты по финансируемым счетам в этом выпуске не включены, и ничто здесь не является инвестиционным советом или обещанием, что дисциплина приносит прибыль или проходит оценку.",
    "Контекст Openfund: чек-лист ценнее всего там, где у счёта жёсткие границы. В симулированном демо Prop-трейдинга дневной убыток измеряется от большего из баланса или эквити на начало дня и сбрасывается в 00:00 UTC+3, а касание лимита — нарушение, поэтому запись размера и стопа до ордера — способ не дать одному решению дойти до этой черты. Чек-лист и журнал — это процесс, а не короткий путь: доступность покупки каждого плана проверяется при оформлении, но выплаты по финансируемым счетам в этом выпуске не включены, и ничто здесь не является инвестиционным советом или обещанием, что дисциплина приносит прибыль или проходит оценку."
  ],
  [
    "Выберите подходящую модель и полностью прочитайте её условия; покупка челленджей открыта. Вы также можете подключить кошелёк и запросить 14-дневный бесплатный пробный период в панели Prop, чтобы отрепетировать путь челленджа по его настоящим правилам.",
    "Выберите подходящую модель и полностью прочитайте её условия; доступность покупки каждого плана проверяется при оформлении. Вы также можете подключить кошелёк и запросить 14-дневный бесплатный пробный период в панели Prop, чтобы отрепетировать путь челленджа по его настоящим правилам."
  ],
  [
    "Опубликованные действующие условия — покупка челленджей открыта.",
    "Опубликованные действующие условия — доступность покупки каждого плана проверяется при оформлении."
  ],
  [
    "Покупка челленджей открыта: выберите челлендж и размер счёта, затем оформите заказ; челлендж активируется после подтверждения оплаты. Итоговые коммерческие условия будут опубликованы вместе с версионированным соглашением до запуска.",
    "доступность покупки каждого плана проверяется при оформлении: выберите челлендж и размер счёта, затем оформите заказ; челлендж активируется после подтверждения оплаты. Итоговые коммерческие условия будут опубликованы вместе с версионированным соглашением до запуска."
  ],
  [
    "Покупка челленджей открыта; выплаты по финансируемым счетам в этом выпуске не включены.",
    "доступность покупки каждого плана проверяется при оформлении; выплаты по финансируемым счетам в этом выпуске не включены."
  ],
  [
    "Это помощники в планировании, а не торговые советы, и они не связаны ни с каким ордером, кошельком или площадкой. Где инструмент повторяет правило челленджа, условия — опубликованные действующие; покупка челленджей открыта, а выплаты по финансируемым счетам в этом выпуске не включены.",
    "Это помощники в планировании, а не торговые советы, и они не связаны ни с каким ордером, кошельком или площадкой. Где инструмент повторяет правило челленджа, условия — опубликованные действующие; доступность покупки каждого плана проверяется при оформлении, а выплаты по финансируемым счетам в этом выпуске не включены."
  ],
  [
    "Статус Openfund: покупка челленджей открыта, выплаты по финансируемым счетам в этом выпуске не включены, а итоговое версионированное соглашение будет опубликовано до запуска. Сегодня работает один серверный симулированный счёт free_demo на пользователя, пополняемый один раз на 100,000 виртуальных DAI и оцениваемый по живым ценам Open Oracle, без депозитов, выводов, пополнений и сбросов. Демо-прибыль — не деньги, которые должны трейдеру, и торговля на демо не даёт права на финансируемый счёт. Каждая цифра в этом пути — опубликованное действующее условие.",
    "Статус Openfund: доступность покупки каждого плана проверяется при оформлении, выплаты по финансируемым счетам в этом выпуске не включены, а итоговое версионированное соглашение будет опубликовано до запуска. Сегодня работает один серверный симулированный счёт free_demo на пользователя, пополняемый один раз на 100,000 виртуальных DAI и оцениваемый по живым ценам Open Oracle, без депозитов, выводов, пополнений и сбросов. Демо-прибыль — не деньги, которые должны трейдеру, и торговля на демо не даёт права на финансируемый счёт. Каждая цифра в этом пути — опубликованное действующее условие."
  ],
  [
    "Там, где документ молчит, этот курс так и говорит. Ничто здесь не является договором: окончательное версионированное соглашение будет опубликовано до запуска. Покупка челленджей открыта, а выплаты по финансируемым счетам в этом выпуске не включены. Одному кошельку соответствует одна личность, и на одном кошельке может быть несколько челленджей; Openfund не проводит KYC.",
    "Там, где документ молчит, этот курс так и говорит. Ничто здесь не является договором: окончательное версионированное соглашение будет опубликовано до запуска. доступность покупки каждого плана проверяется при оформлении, а выплаты по финансируемым счетам в этом выпуске не включены. Одному кошельку соответствует одна личность, и на одном кошельке может быть несколько челленджей; Openfund не проводит KYC."
  ],
  [
    "一致性规则限制单个最佳交易日在总利润中所占的份额，使结果不能依赖一次幸运的冲高。它通常以百分比表示：如果上限是 35%，任何一天都不能超过累计利润的 35%。具体比例因公司和计划而异；Openfund 在规则手册页面公布自己的挑战条件；挑战购买已开放，本版本未启用资助账户支付。",
    "一致性规则限制单个最佳交易日在总利润中所占的份额，使结果不能依赖一次幸运的冲高。它通常以百分比表示：如果上限是 35%，任何一天都不能超过累计利润的 35%。具体比例因公司和计划而异；Openfund 在规则手册页面公布自己的挑战条件；每个方案的购买资格在结账时核实，本版本未启用资助账户支付。"
  ],
  [
    "以上四种结构均为 Openfund 已发布的正式条款；挑战购买已开放，但本版本未启用资助账户支付。产品的独立审查已在计划中，尚未进行。资助阶段的新闻交易和周末规则、扩展计划以及重置和申诉流程均未最终确定。",
    "以上四种结构均为 Openfund 已发布的正式条款；每个方案的购买资格在结账时核实，但本版本未启用资助账户支付。产品的独立审查已在计划中，尚未进行。资助阶段的新闻交易和周末规则、扩展计划以及重置和申诉流程均未最终确定。"
  ],
  [
    "四种已发布的模式：标准（两个阶段）、单阶段（一个目标）、即时（无评估，从第一天起即为资助阶段），以及演练标准规则的 14 天免费试用。这些是正式条款，挑战购买已开放。",
    "四种已发布的模式：标准（两个阶段）、单阶段（一个目标）、即时（无评估，从第一天起即为资助阶段），以及演练标准规则的 14 天免费试用。这些是正式条款，每个方案的购买资格在结账时核实。"
  ],
  [
    "如果你在评估中交易，止损不是你唯一的边界。根据 Openfund 已发布的正式条款——挑战购买已开放；本版本未启用资助账户支付——每日亏损限额以日初余额与日初净值中较高者为基准计量，在 UTC+3 时间 00:00 重置，触及一次即为违规。标准：每日 5%（可选 3%），总额 10% 静态。单阶段：每日 3%（可选 2%），总额 12% 静态。即时：总回撤 5% 追踪式，账户盈利 5% 后锁定在保本位置。保住了仓位却触及每日限额的止损，仍会让你失去账户。",
    "如果你在评估中交易，止损不是你唯一的边界。根据 Openfund 已发布的正式条款——每个方案的购买资格在结账时核实；本版本未启用资助账户支付——每日亏损限额以日初余额与日初净值中较高者为基准计量，在 UTC+3 时间 00:00 重置，触及一次即为违规。标准：每日 5%（可选 3%），总额 10% 静态。单阶段：每日 3%（可选 2%），总额 12% 静态。即时：总回撤 5% 追踪式，账户盈利 5% 后锁定在保本位置。保住了仓位却触及每日限额的止损，仍会让你失去账户。"
  ],
  [
    "本课内容在当前版本中均未启用：挑战购买已开放，但资助账户支付未启用，最终的带版本号协议将在上线前发布。支付通道、支付费用、税费以及结算币种和网络都尚未最终确定。这里描述的是已发布的正式条款——你可以据以规划的条件，而不是可以申请的钱。免费试用不支付任何款项，也永远不会转为资助账户。",
    "本课内容在当前版本中均未启用：每个方案的购买资格在结账时核实，但资助账户支付未启用，最终的带版本号协议将在上线前发布。支付通道、支付费用、税费以及结算币种和网络都尚未最终确定。这里描述的是已发布的正式条款——你可以据以规划的条件，而不是可以申请的钱。免费试用不支付任何款项，也永远不会转为资助账户。"
  ],
  [
    "答案中出现的数字是已发布的挑战正式条款。挑战购买已开放；本版本未启用资助账户支付——尚未决定的事项，答案会明确说明。",
    "答案中出现的数字是已发布的挑战正式条款。每个方案的购买资格在结账时核实；本版本未启用资助账户支付——尚未决定的事项，答案会明确说明。"
  ],
  [
    "Openfund 背景：在账户有硬性边界的地方，检查清单最有价值。在模拟的 Prop 交易演示中，每日亏损以日初余额或日初净值中较高者为基准计量，并在 UTC+3 时间 00:00 重置，触及限额即为违规——所以在下单前写下仓位和止损，是防止单个决定触及那条线的方法。检查清单和日志是一种流程，而不是捷径：挑战购买已开放，但本版本未启用资助账户支付，这里的任何内容都不构成投资建议，也不承诺纪律会带来盈利或通过评估。",
    "Openfund 背景：在账户有硬性边界的地方，检查清单最有价值。在模拟的 Prop 交易演示中，每日亏损以日初余额或日初净值中较高者为基准计量，并在 UTC+3 时间 00:00 重置，触及限额即为违规——所以在下单前写下仓位和止损，是防止单个决定触及那条线的方法。检查清单和日志是一种流程，而不是捷径：每个方案的购买资格在结账时核实，但本版本未启用资助账户支付，这里的任何内容都不构成投资建议，也不承诺纪律会带来盈利或通过评估。"
  ],
  [
    "选择适合的模式并完整阅读其条款；挑战购买已开放。你也可以连接钱包并在 Prop 仪表板申请 14 天免费试用，按真实规则演练挑战流程。",
    "选择适合的模式并完整阅读其条款；每个方案的购买资格在结账时核实。你也可以连接钱包并在 Prop 仪表板申请 14 天免费试用，按真实规则演练挑战流程。"
  ],
  [
    "已发布的正式条款——挑战购买已开放。",
    "已发布的正式条款——每个方案的购买资格在结账时核实。"
  ],
  [
    "挑战购买已开放：选择挑战和账户规模，然后完成结账；付款验证后挑战即会激活。最终商业条款将在上线前随带版本号的协议一同发布。",
    "每个方案的购买资格在结账时核实：选择挑战和账户规模，然后完成结账；付款验证后挑战即会激活。最终商业条款将在上线前随带版本号的协议一同发布。"
  ],
  [
    "挑战购买已开放；本版本未启用资助账户支付。",
    "每个方案的购买资格在结账时核实；本版本未启用资助账户支付。"
  ],
  [
    "这些是规划辅助工具，不是交易建议，也不连接任何订单、钱包或交易场所。工具中复现挑战规则之处，条款均为已发布的正式条款——挑战购买已开放，本版本未启用资助账户支付。",
    "这些是规划辅助工具，不是交易建议，也不连接任何订单、钱包或交易场所。工具中复现挑战规则之处，条款均为已发布的正式条款——每个方案的购买资格在结账时核实，本版本未启用资助账户支付。"
  ],
  [
    "Openfund 现状：挑战购买已开放，本版本未启用资助账户支付，最终的带版本号协议将在上线前发布。目前运行的是每位用户一个服务器端模拟 free_demo 账户，一次性注入 100,000 虚拟 DAI，价格取自 Open Oracle 实时价格，不能存款、提现、补充或重置。演示利润不是欠交易者的钱，在演示中交易也不构成获得资助账户的资格。本路径中的每个数字都是已发布的正式条款。",
    "Openfund 现状：每个方案的购买资格在结账时核实，本版本未启用资助账户支付，最终的带版本号协议将在上线前发布。目前运行的是每位用户一个服务器端模拟 free_demo 账户，一次性注入 100,000 虚拟 DAI，价格取自 Open Oracle 实时价格，不能存款、提现、补充或重置。演示利润不是欠交易者的钱，在演示中交易也不构成获得资助账户的资格。本路径中的每个数字都是已发布的正式条款。"
  ],
  [
    "文档未作说明之处，本路径也会如实说明。此处内容均不构成合同：正式的版本化协议将在上线前发布。挑战购买已开放，本版本未启用资助账户提款。身份即一个钱包对应一个身份，一个钱包可以拥有多条挑战记录；Openfund 不进行 KYC。",
    "文档未作说明之处，本路径也会如实说明。此处内容均不构成合同：正式的版本化协议将在上线前发布。每个方案的购买资格在结账时核实，本版本未启用资助账户提款。身份即一个钱包对应一个身份，一个钱包可以拥有多条挑战记录；Openfund 不进行 KYC。"
  ],
  [
    "Una regla de consistencia limita la parte de la ganancia total que puede representar un solo mejor día, para que un resultado no dependa de un único pico de suerte. Suele expresarse como porcentaje: si el tope fuera del 35%, ningún día podría superar el 35% de la ganancia acumulada. El porcentaje exacto varía según la empresa y el plan; Openfund publica sus propias condiciones de desafío en su página del reglamento; la compra de desafíos está abierta, y los pagos de las cuentas fondeadas no están habilitados en esta versión.",
    "Una regla de consistencia limita la parte de la ganancia total que puede representar un solo mejor día, para que un resultado no dependa de un único pico de suerte. Suele expresarse como porcentaje: si el tope fuera del 35%, ningún día podría superar el 35% de la ganancia acumulada. El porcentaje exacto varía según la empresa y el plan; Openfund publica sus propias condiciones de desafío en su página del reglamento; la disponibilidad de compra de cada plan se comprueba en el checkout, y los pagos de las cuentas fondeadas no están habilitados en esta versión."
  ],
  [
    "Las cuatro estructuras anteriores son términos publicados y registrados de Openfund; la compra de desafíos está abierta, mientras que los pagos de las cuentas fondeadas no están habilitados en esta versión. La revisión independiente del producto está planificada y aún no se ha realizado. Las reglas de trading con noticias y de fin de semana para las etapas fondeadas, un plan de escalado y el proceso de reinicio y apelación no están finalizados.",
    "Las cuatro estructuras anteriores son términos publicados y registrados de Openfund; la disponibilidad de compra de cada plan se comprueba en el checkout, mientras que los pagos de las cuentas fondeadas no están habilitados en esta versión. La revisión independiente del producto está planificada y aún no se ha realizado. Las reglas de trading con noticias y de fin de semana para las etapas fondeadas, un plan de escalado y el proceso de reinicio y apelación no están finalizados."
  ],
  [
    "Cuatro modelos publicados: Standard (dos fases), One-phase (un solo objetivo), Instant (sin evaluación, etapa fondeada desde el primer día) y una prueba gratuita de 14 días que ensaya las reglas de Standard. Estas son las condiciones oficiales, y la compra de desafíos está abierta.",
    "Cuatro modelos publicados: Standard (dos fases), One-phase (un solo objetivo), Instant (sin evaluación, etapa fondeada desde el primer día) y una prueba gratuita de 14 días que ensaya las reglas de Standard. Estas son las condiciones oficiales, y la disponibilidad de compra de cada plan se comprueba en el checkout."
  ],
  [
    "Si operas una evaluación, el stop no es tu único límite. Según las condiciones oficiales publicadas de Openfund (la compra de desafíos está abierta; los pagos de las cuentas fondeadas no están habilitados en esta versión), el límite de pérdida diaria se mide contra el mayor entre el saldo y el patrimonio al inicio del día, se reinicia a las 00:00 UTC+3, y tocarlo una sola vez es un incumplimiento. Standard: 5% diario (opción del 3%) y 10% total estático. One-phase: 3% diario (opción del 2%) y 12% total estático. Instant: un drawdown total dinámico del 5% que se fija en el punto de equilibrio cuando la cuenta está un 5% en beneficio. Un stop que salva la posición pero alcanza el límite diario te cuesta igualmente la cuenta.",
    "Si operas una evaluación, el stop no es tu único límite. Según las condiciones oficiales publicadas de Openfund (la disponibilidad de compra de cada plan se comprueba en el checkout; los pagos de las cuentas fondeadas no están habilitados en esta versión), el límite de pérdida diaria se mide contra el mayor entre el saldo y el patrimonio al inicio del día, se reinicia a las 00:00 UTC+3, y tocarlo una sola vez es un incumplimiento. Standard: 5% diario (opción del 3%) y 10% total estático. One-phase: 3% diario (opción del 2%) y 12% total estático. Instant: un drawdown total dinámico del 5% que se fija en el punto de equilibrio cuando la cuenta está un 5% en beneficio. Un stop que salva la posición pero alcanza el límite diario te cuesta igualmente la cuenta."
  ],
  [
    "Nada de esta lección está activo en la versión actual: la compra de desafíos está abierta, pero los pagos de las cuentas fondeadas no están habilitados, y se publicará un acuerdo final versionado antes del lanzamiento. Los canales de pago, las comisiones de pago, los impuestos y la moneda y red de liquidación no están definidos. Lo que se describe aquí son los términos publicados de referencia: condiciones con las que puedes planificar, no dinero que puedas solicitar. La Prueba gratuita no paga nada y nunca se convierte en una cuenta fondeada.",
    "Nada de esta lección está activo en la versión actual: la disponibilidad de compra de cada plan se comprueba en el checkout, pero los pagos de las cuentas fondeadas no están habilitados, y se publicará un acuerdo final versionado antes del lanzamiento. Los canales de pago, las comisiones de pago, los impuestos y la moneda y red de liquidación no están definidos. Lo que se describe aquí son los términos publicados de referencia: condiciones con las que puedes planificar, no dinero que puedas solicitar. La Prueba gratuita no paga nada y nunca se convierte en una cuenta fondeada."
  ],
  [
    "Los números que aparecen en las respuestas son los términos de desafío publicados de referencia. La compra de desafíos está abierta y los pagos de las cuentas fondeadas no están habilitados en esta versión; cuando algo aún no está decidido, la respuesta lo dice.",
    "Los números que aparecen en las respuestas son los términos de desafío publicados de referencia. la disponibilidad de compra de cada plan se comprueba en el checkout y los pagos de las cuentas fondeadas no están habilitados en esta versión; cuando algo aún no está decidido, la respuesta lo dice."
  ],
  [
    "Contexto de Openfund: una lista de verificación es más valiosa donde la cuenta tiene fronteras estrictas. En la demo simulada de Prop Trading, la pérdida diaria se mide contra el mayor entre el saldo y el patrimonio al inicio del día y se reinicia a las 00:00 UTC+3, y tocar un límite es un incumplimiento; por eso, escribir el tamaño y el stop antes de la orden es la forma de evitar que una sola decisión llegue a esa línea. Una lista de verificación y un diario son proceso, no un atajo: la compra de desafíos está abierta, pero los pagos de las cuentas fondeadas no están habilitados en esta versión, y nada de esto es asesoramiento de inversión ni una promesa de que la disciplina genere beneficios o permita aprobar una evaluación.",
    "Contexto de Openfund: una lista de verificación es más valiosa donde la cuenta tiene fronteras estrictas. En la demo simulada de Prop Trading, la pérdida diaria se mide contra el mayor entre el saldo y el patrimonio al inicio del día y se reinicia a las 00:00 UTC+3, y tocar un límite es un incumplimiento; por eso, escribir el tamaño y el stop antes de la orden es la forma de evitar que una sola decisión llegue a esa línea. Una lista de verificación y un diario son proceso, no un atajo: la disponibilidad de compra de cada plan se comprueba en el checkout, pero los pagos de las cuentas fondeadas no están habilitados en esta versión, y nada de esto es asesoramiento de inversión ni una promesa de que la disciplina genere beneficios o permita aprobar una evaluación."
  ],
  [
    "Estado de Openfund: la compra de desafíos está abierta, los pagos de las cuentas fondeadas no están habilitados en esta versión, y se publicará un acuerdo final versionado antes del lanzamiento. Lo que funciona hoy es una única cuenta simulada free_demo del lado del servidor por usuario, fondeada una sola vez con 100,000 DAI virtuales y valorada con precios en vivo de Open Oracle, sin depósitos, retiros, recargas ni reinicios. El beneficio demo no es dinero que se le deba al trader, y operar en la demo no establece elegibilidad para una cuenta fondeada. Cada cifra de esta ruta es un término publicado de referencia.",
    "Estado de Openfund: la disponibilidad de compra de cada plan se comprueba en el checkout, los pagos de las cuentas fondeadas no están habilitados en esta versión, y se publicará un acuerdo final versionado antes del lanzamiento. Lo que funciona hoy es una única cuenta simulada free_demo del lado del servidor por usuario, fondeada una sola vez con 100,000 DAI virtuales y valorada con precios en vivo de Open Oracle, sin depósitos, retiros, recargas ni reinicios. El beneficio demo no es dinero que se le deba al trader, y operar en la demo no establece elegibilidad para una cuenta fondeada. Cada cifra de esta ruta es un término publicado de referencia."
  ],
  [
    "Elige el modelo que te encaje y lee sus términos completos; la compra de desafíos está abierta. También puedes conectar una billetera y solicitar la Free Trial de 14 días desde el panel Prop para ensayar la ruta del desafío con sus reglas reales.",
    "Elige el modelo que te encaje y lee sus términos completos; la disponibilidad de compra de cada plan se comprueba en el checkout. También puedes conectar una billetera y solicitar la Free Trial de 14 días desde el panel Prop para ensayar la ruta del desafío con sus reglas reales."
  ],
  [
    "Términos vigentes publicados: la compra de desafíos está abierta.",
    "Términos vigentes publicados: la disponibilidad de compra de cada plan se comprueba en el checkout."
  ],
  [
    "La compra de desafíos está abierta: elige un desafío y un tamaño de cuenta y completa el checkout; el desafío se activa cuando se verifica el pago. Los términos comerciales finales se publicarán con el acuerdo versionado antes del lanzamiento.",
    "la disponibilidad de compra de cada plan se comprueba en el checkout: elige un desafío y un tamaño de cuenta y completa el checkout; el desafío se activa cuando se verifica el pago. Los términos comerciales finales se publicarán con el acuerdo versionado antes del lanzamiento."
  ],
  [
    "La compra de desafíos está abierta; los pagos de las cuentas fondeadas no están habilitados en esta versión.",
    "la disponibilidad de compra de cada plan se comprueba en el checkout; los pagos de las cuentas fondeadas no están habilitados en esta versión."
  ],
  [
    "Son ayudas para planificar, no asesoramiento de trading, y no están conectadas a ninguna orden, billetera ni venue. Cuando una herramienta refleja una regla del desafío, los términos son los términos publicados de referencia — la compra de desafíos está abierta, y los pagos de las cuentas fondeadas no están habilitados en esta versión.",
    "Son ayudas para planificar, no asesoramiento de trading, y no están conectadas a ninguna orden, billetera ni venue. Cuando una herramienta refleja una regla del desafío, los términos son los términos publicados de referencia — la disponibilidad de compra de cada plan se comprueba en el checkout, y los pagos de las cuentas fondeadas no están habilitados en esta versión."
  ],
  [
    "Donde el documento no dice nada, esta ruta lo indica. Nada aquí es un contrato: se publicará un acuerdo final versionado antes del lanzamiento. La compra de desafíos está abierta, y los pagos de las cuentas fondeadas no están habilitados en esta versión. La identidad es una billetera por identidad, y una billetera puede tener más de un registro de desafío; Openfund no realiza KYC.",
    "Donde el documento no dice nada, esta ruta lo indica. Nada aquí es un contrato: se publicará un acuerdo final versionado antes del lanzamiento. la disponibilidad de compra de cada plan se comprueba en el checkout, y los pagos de las cuentas fondeadas no están habilitados en esta versión. La identidad es una billetera por identidad, y una billetera puede tener más de un registro de desafío; Openfund no realiza KYC."
  ],
  [
    "Une règle de régularité plafonne la part du bénéfice total que peut représenter la meilleure journée, afin qu’un résultat ne repose pas sur un seul pic chanceux. Elle s’exprime généralement en pourcentage : si le plafond était de 35 %, aucune journée ne pourrait dépasser 35 % du bénéfice cumulé. Le pourcentage exact varie selon la société et le plan ; Openfund publie ses propres conditions de challenge sur sa page de règlement ; l’achat de challenges est ouvert, et les paiements des comptes financés ne sont pas activés dans cette version.",
    "Une règle de régularité plafonne la part du bénéfice total que peut représenter la meilleure journée, afin qu’un résultat ne repose pas sur un seul pic chanceux. Elle s’exprime généralement en pourcentage : si le plafond était de 35 %, aucune journée ne pourrait dépasser 35 % du bénéfice cumulé. Le pourcentage exact varie selon la société et le plan ; Openfund publie ses propres conditions de challenge sur sa page de règlement ; la disponibilité de chaque offre est vérifiée à la commande, et les paiements des comptes financés ne sont pas activés dans cette version."
  ],
  [
    "Les quatre structures ci-dessus sont des conditions publiées et en vigueur chez Openfund ; l’achat de challenges est ouvert, tandis que les paiements des comptes financés ne sont pas activés dans cette version. Un examen indépendant du produit est prévu mais n’a pas encore été réalisé. Les règles de trading pendant les annonces et le week-end pour les stades financés, un plan de croissance et la procédure de réinitialisation et de recours ne sont pas finalisés.",
    "Les quatre structures ci-dessus sont des conditions publiées et en vigueur chez Openfund ; la disponibilité de chaque offre est vérifiée à la commande, tandis que les paiements des comptes financés ne sont pas activés dans cette version. Un examen indépendant du produit est prévu mais n’a pas encore été réalisé. Les règles de trading pendant les annonces et le week-end pour les stades financés, un plan de croissance et la procédure de réinitialisation et de recours ne sont pas finalisés."
  ],
  [
    "Quatre modèles publiés : Standard (deux phases), One-phase (un objectif unique), Instant (sans évaluation, étape financée dès le premier jour) et un essai gratuit de 14 jours qui reproduit les règles Standard. Ce sont les conditions de référence, et l’achat de challenges est ouvert.",
    "Quatre modèles publiés : Standard (deux phases), One-phase (un objectif unique), Instant (sans évaluation, étape financée dès le premier jour) et un essai gratuit de 14 jours qui reproduit les règles Standard. Ce sont les conditions de référence, et la disponibilité de chaque offre est vérifiée à la commande."
  ],
  [
    "Si vous tradez une évaluation, le stop n’est pas votre seule limite. Selon les conditions de référence publiées d’Openfund — l’achat de challenges est ouvert ; les paiements des comptes financés ne sont pas activés dans cette version — la limite de perte journalière est mesurée par rapport au plus élevé du solde ou des fonds propres en début de journée, se réinitialise à 00:00 UTC+3, et la toucher une seule fois constitue une infraction. Standard : 5 % par jour (option à 3 %) et 10 % au total en statique. One-phase : 3 % par jour (option à 2 %) et 12 % au total en statique. Instant : un drawdown total glissant de 5 % qui se bloque au point mort une fois le compte à 5 % de profit. Un stop qui sauve la position mais atteint la limite journalière vous coûte quand même le compte.",
    "Si vous tradez une évaluation, le stop n’est pas votre seule limite. Selon les conditions de référence publiées d’Openfund — la disponibilité de chaque offre est vérifiée à la commande ; les paiements des comptes financés ne sont pas activés dans cette version — la limite de perte journalière est mesurée par rapport au plus élevé du solde ou des fonds propres en début de journée, se réinitialise à 00:00 UTC+3, et la toucher une seule fois constitue une infraction. Standard : 5 % par jour (option à 3 %) et 10 % au total en statique. One-phase : 3 % par jour (option à 2 %) et 12 % au total en statique. Instant : un drawdown total glissant de 5 % qui se bloque au point mort une fois le compte à 5 % de profit. Un stop qui sauve la position mais atteint la limite journalière vous coûte quand même le compte."
  ],
  [
    "Rien de ce qui est décrit dans cette leçon n'est actif dans la version actuelle : l'achat de challenges est ouvert, mais les paiements des comptes financés ne sont pas activés, et un accord final versionné sera publié avant le lancement. Les circuits de paiement, les frais de paiement, la fiscalité ainsi que la devise et le réseau de règlement ne sont pas finalisés. Ce qui est décrit ici, ce sont les conditions de référence publiées — des conditions sur lesquelles vous pouvez vous appuyer pour planifier, pas de l'argent que vous pouvez demander. Le Free Trial ne rapporte rien et n'est jamais converti en compte financé.",
    "Rien de ce qui est décrit dans cette leçon n'est actif dans la version actuelle : la disponibilité de chaque offre est vérifiée à la commande, mais les paiements des comptes financés ne sont pas activés, et un accord final versionné sera publié avant le lancement. Les circuits de paiement, les frais de paiement, la fiscalité ainsi que la devise et le réseau de règlement ne sont pas finalisés. Ce qui est décrit ici, ce sont les conditions de référence publiées — des conditions sur lesquelles vous pouvez vous appuyer pour planifier, pas de l'argent que vous pouvez demander. Le Free Trial ne rapporte rien et n'est jamais converti en compte financé."
  ],
  [
    "Les chiffres qui apparaissent dans les réponses sont les conditions de référence publiées des challenges. L'achat de challenges est ouvert ; les paiements des comptes financés ne sont pas activés dans cette version — lorsque quelque chose n'est pas encore décidé, la réponse le dit.",
    "Les chiffres qui apparaissent dans les réponses sont les conditions de référence publiées des challenges. la disponibilité de chaque offre est vérifiée à la commande ; les paiements des comptes financés ne sont pas activés dans cette version — lorsque quelque chose n'est pas encore décidé, la réponse le dit."
  ],
  [
    "Contexte Openfund : une checklist est la plus utile là où le compte a des limites strictes. Sur la démo simulée Prop Trading, une perte journalière est mesurée par rapport au plus élevé entre le solde ou les capitaux propres de début de journée et se réinitialise à 00:00 UTC+3, et toucher une limite constitue une violation — écrire la taille et le stop avant l'ordre est donc la manière d'empêcher une seule décision d'atteindre cette ligne. Une checklist et un journal sont un processus, pas un raccourci : l'achat de challenges est ouvert, mais les paiements des comptes financés ne sont pas activés dans cette version, et rien ici n'est un conseil en investissement ni une promesse que la discipline produit un bénéfice ou permet de réussir une évaluation.",
    "Contexte Openfund : une checklist est la plus utile là où le compte a des limites strictes. Sur la démo simulée Prop Trading, une perte journalière est mesurée par rapport au plus élevé entre le solde ou les capitaux propres de début de journée et se réinitialise à 00:00 UTC+3, et toucher une limite constitue une violation — écrire la taille et le stop avant l'ordre est donc la manière d'empêcher une seule décision d'atteindre cette ligne. Une checklist et un journal sont un processus, pas un raccourci : la disponibilité de chaque offre est vérifiée à la commande, mais les paiements des comptes financés ne sont pas activés dans cette version, et rien ici n'est un conseil en investissement ni une promesse que la discipline produit un bénéfice ou permet de réussir une évaluation."
  ],
  [
    "Statut d'Openfund : l'achat de challenges est ouvert, les paiements des comptes financés ne sont pas activés dans cette version, et un accord final versionné sera publié avant le lancement. Ce qui fonctionne aujourd'hui est un unique compte free_demo simulé côté serveur par utilisateur, approvisionné une seule fois avec 100,000 DAI virtuels et dont les prix proviennent des prix Open Oracle en direct, sans dépôts, retraits, recharges ni réinitialisations. Les bénéfices de démo ne sont pas de l'argent dû au trader, et trader la démo n'établit pas l'éligibilité à un compte financé. Chaque chiffre de ce parcours est une condition de référence publiée.",
    "Statut d'Openfund : la disponibilité de chaque offre est vérifiée à la commande, les paiements des comptes financés ne sont pas activés dans cette version, et un accord final versionné sera publié avant le lancement. Ce qui fonctionne aujourd'hui est un unique compte free_demo simulé côté serveur par utilisateur, approvisionné une seule fois avec 100,000 DAI virtuels et dont les prix proviennent des prix Open Oracle en direct, sans dépôts, retraits, recharges ni réinitialisations. Les bénéfices de démo ne sont pas de l'argent dû au trader, et trader la démo n'établit pas l'éligibilité à un compte financé. Chaque chiffre de ce parcours est une condition de référence publiée."
  ],
  [
    "Choisissez le modèle qui vous convient et lisez ses conditions en entier ; l'achat de challenges est ouvert. Vous pouvez aussi connecter un portefeuille et demander l'essai gratuit de 14 jours depuis le tableau de bord Prop pour répéter le parcours du challenge selon ses règles réelles.",
    "Choisissez le modèle qui vous convient et lisez ses conditions en entier ; la disponibilité de chaque offre est vérifiée à la commande. Vous pouvez aussi connecter un portefeuille et demander l'essai gratuit de 14 jours depuis le tableau de bord Prop pour répéter le parcours du challenge selon ses règles réelles."
  ],
  [
    "Conditions de référence publiées — l'achat de challenges est ouvert.",
    "Conditions de référence publiées — la disponibilité de chaque offre est vérifiée à la commande."
  ],
  [
    "L'achat de challenges est ouvert : choisissez un challenge et une taille de compte, puis finalisez le paiement ; le challenge est activé une fois le paiement vérifié. Les conditions commerciales définitives seront publiées avec le contrat versionné avant le lancement.",
    "la disponibilité de chaque offre est vérifiée à la commande : choisissez un challenge et une taille de compte, puis finalisez le paiement ; le challenge est activé une fois le paiement vérifié. Les conditions commerciales définitives seront publiées avec le contrat versionné avant le lancement."
  ],
  [
    "L’achat de challenges est ouvert ; les paiements des comptes financés ne sont pas activés dans cette version.",
    "la disponibilité de chaque offre est vérifiée à la commande ; les paiements des comptes financés ne sont pas activés dans cette version."
  ],
  [
    "Ce sont des aides à la planification, pas des conseils de trading, et elles ne sont reliées à aucun ordre, portefeuille ni plateforme. Lorsqu’un outil reflète une règle de challenge, les conditions sont les conditions de référence publiées — l’achat de challenges est ouvert, et les paiements des comptes financés ne sont pas activés dans cette version.",
    "Ce sont des aides à la planification, pas des conseils de trading, et elles ne sont reliées à aucun ordre, portefeuille ni plateforme. Lorsqu’un outil reflète une règle de challenge, les conditions sont les conditions de référence publiées — la disponibilité de chaque offre est vérifiée à la commande, et les paiements des comptes financés ne sont pas activés dans cette version."
  ],
  [
    "Lorsque le document est muet, ce parcours le dit. Rien ici n’est un contrat : un accord final versionné sera publié avant le lancement. L’achat de challenges est ouvert, et les paiements des comptes financés ne sont pas activés dans cette version. L’identité suit la règle un portefeuille pour une identité, et un portefeuille peut détenir plusieurs enregistrements de challenge ; Openfund ne pratique aucun KYC.",
    "Lorsque le document est muet, ce parcours le dit. Rien ici n’est un contrat : un accord final versionné sera publié avant le lancement. la disponibilité de chaque offre est vérifiée à la commande, et les paiements des comptes financés ne sont pas activés dans cette version. L’identité suit la règle un portefeuille pour une identité, et un portefeuille peut détenir plusieurs enregistrements de challenge ; Openfund ne pratique aucun KYC."
  ],
  [
    "Eine Konsistenzregel begrenzt den Anteil des Gesamtgewinns, den ein einzelner bester Tag ausmachen darf, damit ein Ergebnis nicht auf einer einzigen glücklichen Spitze beruht. Sie wird meist als Prozentsatz angegeben: Läge die Grenze bei 35 %, dürfte kein Tag mehr als 35 % des kumulierten Gewinns ausmachen. Der genaue Prozentsatz unterscheidet sich je nach Anbieter und Plan; Openfund veröffentlicht seine eigenen Challenge-Bedingungen auf der Seite zum Regelwerk; Challenge-Käufe sind geöffnet, und Auszahlungen aus finanzierten Konten sind in dieser Version nicht aktiviert.",
    "Eine Konsistenzregel begrenzt den Anteil des Gesamtgewinns, den ein einzelner bester Tag ausmachen darf, damit ein Ergebnis nicht auf einer einzigen glücklichen Spitze beruht. Sie wird meist als Prozentsatz angegeben: Läge die Grenze bei 35 %, dürfte kein Tag mehr als 35 % des kumulierten Gewinns ausmachen. Der genaue Prozentsatz unterscheidet sich je nach Anbieter und Plan; Openfund veröffentlicht seine eigenen Challenge-Bedingungen auf der Seite zum Regelwerk; die Kaufverfügbarkeit jedes Plans wird im Checkout geprüft, und Auszahlungen aus finanzierten Konten sind in dieser Version nicht aktiviert."
  ],
  [
    "Alle vier oben genannten Strukturen sind geltende veröffentlichte Bedingungen von Openfund; Challenge-Käufe sind geöffnet, während Auszahlungen aus finanzierten Konten in dieser Version nicht aktiviert sind. Eine unabhängige Prüfung des Produkts ist geplant und noch nicht erfolgt. Regeln zum News-Trading und zum Wochenende für finanzierte Phasen, ein Skalierungsplan sowie der Ablauf für Resets und Einsprüche sind nicht endgültig festgelegt.",
    "Alle vier oben genannten Strukturen sind geltende veröffentlichte Bedingungen von Openfund; die Kaufverfügbarkeit jedes Plans wird im Checkout geprüft, während Auszahlungen aus finanzierten Konten in dieser Version nicht aktiviert sind. Eine unabhängige Prüfung des Produkts ist geplant und noch nicht erfolgt. Regeln zum News-Trading und zum Wochenende für finanzierte Phasen, ein Skalierungsplan sowie der Ablauf für Resets und Einsprüche sind nicht endgültig festgelegt."
  ],
  [
    "Vier veröffentlichte Modelle: Standard (zwei Phasen), One-phase (ein einziges Ziel), Instant (keine Bewertung, finanzierte Stufe ab dem ersten Tag) und ein 14-tägiger Free Trial, der die Standard-Regeln probt. Dies sind die maßgeblichen Bedingungen, und Challenge-Käufe sind geöffnet.",
    "Vier veröffentlichte Modelle: Standard (zwei Phasen), One-phase (ein einziges Ziel), Instant (keine Bewertung, finanzierte Stufe ab dem ersten Tag) und ein 14-tägiger Free Trial, der die Standard-Regeln probt. Dies sind die maßgeblichen Bedingungen, und die Kaufverfügbarkeit jedes Plans wird im Checkout geprüft."
  ],
  [
    "Wenn Sie eine Bewertung handeln, ist der Stopp nicht Ihre einzige Grenze. Nach den veröffentlichten maßgeblichen Bedingungen von Openfund – Challenge-Käufe sind geöffnet; Auszahlungen aus finanzierten Konten sind in dieser Version nicht aktiviert – wird das tägliche Verlustlimit am höheren Wert aus Tagesanfangsguthaben oder Tagesanfangs-Eigenkapital gemessen, um 00:00 UTC+3 zurückgesetzt, und bereits eine einmalige Berührung ist ein Verstoß. Standard: 5% täglich (Option mit 3%) und 10% statisch insgesamt. One-phase: 3% täglich (Option mit 2%) und 12% statisch insgesamt. Instant: ein nachlaufender Gesamt-Drawdown von 5%, der bei Break-even fixiert wird, sobald das Konto 5% im Gewinn ist. Ein Stopp, der die Position rettet, aber das Tageslimit erreicht, kostet Sie trotzdem das Konto.",
    "Wenn Sie eine Bewertung handeln, ist der Stopp nicht Ihre einzige Grenze. Nach den veröffentlichten maßgeblichen Bedingungen von Openfund – die Kaufverfügbarkeit jedes Plans wird im Checkout geprüft; Auszahlungen aus finanzierten Konten sind in dieser Version nicht aktiviert – wird das tägliche Verlustlimit am höheren Wert aus Tagesanfangsguthaben oder Tagesanfangs-Eigenkapital gemessen, um 00:00 UTC+3 zurückgesetzt, und bereits eine einmalige Berührung ist ein Verstoß. Standard: 5% täglich (Option mit 3%) und 10% statisch insgesamt. One-phase: 3% täglich (Option mit 2%) und 12% statisch insgesamt. Instant: ein nachlaufender Gesamt-Drawdown von 5%, der bei Break-even fixiert wird, sobald das Konto 5% im Gewinn ist. Ein Stopp, der die Position rettet, aber das Tageslimit erreicht, kostet Sie trotzdem das Konto."
  ],
  [
    "Nichts in dieser Lektion ist in der aktuellen Version aktiv: Challenge-Käufe sind geöffnet, aber Auszahlungen aus finanzierten Konten sind nicht aktiviert, und vor dem Start wird eine endgültige versionierte Vereinbarung veröffentlicht. Die Auszahlungswege, Auszahlungsgebühren, Steuern sowie Abrechnungswährung und -netzwerk sind nicht festgelegt. Was hier beschrieben wird, sind die veröffentlichten maßgeblichen Bedingungen – Bedingungen, mit denen Sie planen können, kein Geld, das Sie anfordern können. Die kostenlose Testphase zahlt nichts aus und wird niemals in ein finanziertes Konto umgewandelt.",
    "Nichts in dieser Lektion ist in der aktuellen Version aktiv: die Kaufverfügbarkeit jedes Plans wird im Checkout geprüft, aber Auszahlungen aus finanzierten Konten sind nicht aktiviert, und vor dem Start wird eine endgültige versionierte Vereinbarung veröffentlicht. Die Auszahlungswege, Auszahlungsgebühren, Steuern sowie Abrechnungswährung und -netzwerk sind nicht festgelegt. Was hier beschrieben wird, sind die veröffentlichten maßgeblichen Bedingungen – Bedingungen, mit denen Sie planen können, kein Geld, das Sie anfordern können. Die kostenlose Testphase zahlt nichts aus und wird niemals in ein finanziertes Konto umgewandelt."
  ],
  [
    "Zahlen in den Antworten sind die veröffentlichten maßgeblichen Challenge-Bedingungen. Challenge-Käufe sind geöffnet; Auszahlungen aus finanzierten Konten sind in dieser Version nicht aktiviert — wo etwas noch nicht entschieden ist, sagt die Antwort das.",
    "Zahlen in den Antworten sind die veröffentlichten maßgeblichen Challenge-Bedingungen. die Kaufverfügbarkeit jedes Plans wird im Checkout geprüft; Auszahlungen aus finanzierten Konten sind in dieser Version nicht aktiviert — wo etwas noch nicht entschieden ist, sagt die Antwort das."
  ],
  [
    "Openfund-Kontext: Eine Checkliste ist dort am wertvollsten, wo das Konto harte Grenzen hat. In der simulierten Prop-Trading-Demo wird ein Tagesverlust am höheren Wert aus Guthaben oder Equity zu Tagesbeginn gemessen und um 00:00 UTC+3 zurückgesetzt, und das Berühren eines Limits ist ein Verstoß – daher verhindern Sie, indem Sie Größe und Stop vor der Order aufschreiben, dass eine einzelne Entscheidung diese Linie erreicht. Checkliste und Journal sind Prozess, keine Abkürzung: Challenge-Käufe sind geöffnet, aber Auszahlungen aus finanzierten Konten sind in dieser Version nicht aktiviert, und nichts hiervon ist eine Anlageberatung oder ein Versprechen, dass Disziplin Gewinn bringt oder eine Bewertung bestehen lässt.",
    "Openfund-Kontext: Eine Checkliste ist dort am wertvollsten, wo das Konto harte Grenzen hat. In der simulierten Prop-Trading-Demo wird ein Tagesverlust am höheren Wert aus Guthaben oder Equity zu Tagesbeginn gemessen und um 00:00 UTC+3 zurückgesetzt, und das Berühren eines Limits ist ein Verstoß – daher verhindern Sie, indem Sie Größe und Stop vor der Order aufschreiben, dass eine einzelne Entscheidung diese Linie erreicht. Checkliste und Journal sind Prozess, keine Abkürzung: die Kaufverfügbarkeit jedes Plans wird im Checkout geprüft, aber Auszahlungen aus finanzierten Konten sind in dieser Version nicht aktiviert, und nichts hiervon ist eine Anlageberatung oder ein Versprechen, dass Disziplin Gewinn bringt oder eine Bewertung bestehen lässt."
  ],
  [
    "Openfund-Status: Challenge-Käufe sind geöffnet, Auszahlungen aus finanzierten Konten sind in dieser Version nicht aktiviert, und vor dem Start wird eine endgültige versionierte Vereinbarung veröffentlicht. Heute läuft ein einziges serverseitig simuliertes free_demo-Konto pro Nutzer, einmalig mit 100.000 virtuellen DAI ausgestattet und bepreist anhand von Live-Preisen von Open Oracle, ohne Einzahlungen, Abhebungen, Aufstockungen oder Resets. Demo-Gewinn ist kein Geld, das dem Trader geschuldet wird, und das Trading in der Demo begründet keine Berechtigung für ein finanziertes Konto. Jede Zahl in diesem Pfad ist eine veröffentlichte maßgebliche Bedingung.",
    "Openfund-Status: die Kaufverfügbarkeit jedes Plans wird im Checkout geprüft, Auszahlungen aus finanzierten Konten sind in dieser Version nicht aktiviert, und vor dem Start wird eine endgültige versionierte Vereinbarung veröffentlicht. Heute läuft ein einziges serverseitig simuliertes free_demo-Konto pro Nutzer, einmalig mit 100.000 virtuellen DAI ausgestattet und bepreist anhand von Live-Preisen von Open Oracle, ohne Einzahlungen, Abhebungen, Aufstockungen oder Resets. Demo-Gewinn ist kein Geld, das dem Trader geschuldet wird, und das Trading in der Demo begründet keine Berechtigung für ein finanziertes Konto. Jede Zahl in diesem Pfad ist eine veröffentlichte maßgebliche Bedingung."
  ],
  [
    "Wählen Sie das passende Modell und lesen Sie die Bedingungen vollständig; Challenge-Käufe sind geöffnet. Sie können auch eine Wallet verbinden und im Prop-Dashboard den 14-tägigen Free Trial beantragen, um den Challenge-Ablauf unter den echten Regeln zu proben.",
    "Wählen Sie das passende Modell und lesen Sie die Bedingungen vollständig; die Kaufverfügbarkeit jedes Plans wird im Checkout geprüft. Sie können auch eine Wallet verbinden und im Prop-Dashboard den 14-tägigen Free Trial beantragen, um den Challenge-Ablauf unter den echten Regeln zu proben."
  ],
  [
    "Veröffentlichte maßgebliche Bedingungen — Challenge-Käufe sind geöffnet.",
    "Veröffentlichte maßgebliche Bedingungen — die Kaufverfügbarkeit jedes Plans wird im Checkout geprüft."
  ],
  [
    "Challenge-Käufe sind geöffnet: Wählen Sie eine Challenge und eine Kontogröße und schließen Sie den Checkout ab; die Challenge wird aktiviert, sobald die Zahlung verifiziert ist. Die endgültigen kommerziellen Bedingungen werden vor dem Start mit der versionierten Vereinbarung veröffentlicht.",
    "die Kaufverfügbarkeit jedes Plans wird im Checkout geprüft: Wählen Sie eine Challenge und eine Kontogröße und schließen Sie den Checkout ab; die Challenge wird aktiviert, sobald die Zahlung verifiziert ist. Die endgültigen kommerziellen Bedingungen werden vor dem Start mit der versionierten Vereinbarung veröffentlicht."
  ],
  [
    "Challenge-Käufe sind geöffnet; Auszahlungen aus finanzierten Konten sind in diesem Release nicht freigeschaltet.",
    "die Kaufverfügbarkeit jedes Plans wird im Checkout geprüft; Auszahlungen aus finanzierten Konten sind in diesem Release nicht freigeschaltet."
  ],
  [
    "Dies sind Planungshilfen, keine Handelsberatung, und sie sind mit keiner Order, Wallet und keinem Handelsplatz verbunden. Wo ein Tool eine Challenge-Regel abbildet, gelten die veröffentlichten maßgeblichen Bedingungen – Challenge-Käufe sind geöffnet, und Auszahlungen aus finanzierten Konten sind in dieser Version nicht aktiviert.",
    "Dies sind Planungshilfen, keine Handelsberatung, und sie sind mit keiner Order, Wallet und keinem Handelsplatz verbunden. Wo ein Tool eine Challenge-Regel abbildet, gelten die veröffentlichten maßgeblichen Bedingungen – die Kaufverfügbarkeit jedes Plans wird im Checkout geprüft, und Auszahlungen aus finanzierten Konten sind in dieser Version nicht aktiviert."
  ],
  [
    "Wo das Dokument schweigt, sagt dieser Lernpfad das. Nichts hier ist ein Vertrag: Eine endgültige versionierte Vereinbarung wird vor dem Start veröffentlicht. Challenge-Käufe sind geöffnet, und Auszahlungen aus finanzierten Konten sind in dieser Version nicht aktiviert. Die Identität folgt dem Grundsatz eine Wallet, eine Identität, und eine Wallet kann mehr als einen Challenge-Datensatz halten; Openfund führt kein KYC durch.",
    "Wo das Dokument schweigt, sagt dieser Lernpfad das. Nichts hier ist ein Vertrag: Eine endgültige versionierte Vereinbarung wird vor dem Start veröffentlicht. die Kaufverfügbarkeit jedes Plans wird im Checkout geprüft, und Auszahlungen aus finanzierten Konten sind in dieser Version nicht aktiviert. Die Identität folgt dem Grundsatz eine Wallet, eine Identität, und eine Wallet kann mehr als einen Challenge-Datensatz halten; Openfund führt kein KYC durch."
  ],
  [
    "مدل مناسب را انتخاب کن و شرایطش را کامل بخوان؛ خرید چلنج باز است. همچنین می‌توانی کیف پول را وصل کنی و از داشبورد Prop تست رایگان ۱۴ روزه بگیری تا مسیر چلنج را با قواعد واقعی‌اش تمرین کنی.",
    "مدل مناسب را انتخاب کن و شرایطش را کامل بخوان؛ دسترسی خرید هر پلن در صفحهٔ خرید بررسی می‌شود. همچنین می‌توانی کیف پول را وصل کنی و از داشبورد Prop تست رایگان ۱۴ روزه بگیری تا مسیر چلنج را با قواعد واقعی‌اش تمرین کنی."
  ],
  [
    "Pick the model that fits and read its terms in full; challenge purchases are open. You can also connect a wallet and request the 14-day Free Trial from the Prop dashboard to rehearse the challenge path under its real rules.",
    "Pick the model that fits and read its terms in full; purchase availability is checked per plan in checkout. You can also connect a wallet and request the 14-day Free Trial from the Prop dashboard to rehearse the challenge path under its real rules."
  ],
  [
    "Openfund status: challenge purchases are open, funded-account payouts are not enabled in this release, and a final versioned agreement will be published before launch. What runs today is a single server-side simulated free_demo account per user, funded once with 100,000 virtual DAI and priced from live Open Oracle prices, with no deposits, withdrawals, refills or resets. Demo profit is not money owed to the trader, and trading the demo does not establish eligibility for a funded account. Every figure in this path is a published term of record.",
    "Openfund status: purchase availability is checked per plan in checkout, funded-account payouts are not enabled in this release, and a final versioned agreement will be published before launch. What runs today is a single server-side simulated free_demo account per user, funded once with 100,000 virtual DAI and priced from live Open Oracle prices, with no deposits, withdrawals, refills or resets. Demo profit is not money owed to the trader, and trading the demo does not establish eligibility for a funded account. Every figure in this path is a published term of record."
  ],
  [
    "دامنه مهم است. در این نسخه معاملهٔ perpetual فقط‌خواندنی است و اجرای آن‌چین فعال نیست، پس سیستمِ خودکار اینجا یعنی تحلیل، پایش و backtest روی سوابق — نه سفارشِ زنده. محیطِ معاملهٔ پراپ یک دموی شبیه‌سازی‌شدهٔ سروری است که یک‌بار با ۱۰۰٬۰۰۰ دای مجازی تأمین و از قیمت زندهٔ Open Oracle قیمت‌گذاری می‌شود؛ خریدِ چلنج باز است، اما برداشتِ حساب فاندشده فعال نیست. هر backtestی را تمرین بدان، و تحلیل‌گرِ ژورنالِ CSV و داشبوردِ پرتفوی — تغذیه‌شده از سوابقِ حساب — را ابزارِ سنجشِ فرآیند بخوان، نه مدرکِ نتیجه‌ها.",
    "دامنه مهم است. در این نسخه معاملهٔ perpetual فقط‌خواندنی است و اجرای آن‌چین فعال نیست، پس سیستمِ خودکار اینجا یعنی تحلیل، پایش و backtest روی سوابق — نه سفارشِ زنده. محیطِ معاملهٔ پراپ یک دموی شبیه‌سازی‌شدهٔ سروری است که یک‌بار با ۱۰۰٬۰۰۰ دای مجازی تأمین و از قیمت زندهٔ Open Oracle قیمت‌گذاری می‌شود؛ دسترسی خرید هر پلن در صفحهٔ خرید بررسی می‌شود، اما برداشتِ حساب فاندشده فعال نیست. هر backtestی را تمرین بدان، و تحلیل‌گرِ ژورنالِ CSV و داشبوردِ پرتفوی — تغذیه‌شده از سوابقِ حساب — را ابزارِ سنجشِ فرآیند بخوان، نه مدرکِ نتیجه‌ها."
  ],
  [
    "وضعیت اوپن‌فاند: خریدِ چلنج باز است، برداشتِ حساب فاندشده در این نسخه فعال نیست و پیش از عرضه، قراردادِ نهاییِ نسخه‌دار منتشر خواهد شد. آنچه امروز کار می‌کند یک حسابِ شبیه‌سازی‌شدهٔ free_demo در سمت سرور است، به ازای هر کاربر یکی، یک‌بار با ۱۰۰٬۰۰۰ دای مجازی تأمین شده و از قیمت زندهٔ Open Oracle قیمت‌گذاری می‌شود؛ بدون واریز، برداشت، شارژِ مجدد یا بازنشانی. سودِ دمو پولی نیست که به معامله‌گر بدهکار باشند، و معاملهٔ دمو واجدِ شرایط شدن برای حساب فاندشده را اثبات نمی‌کند. هر عددی در این مسیر، شرطِ منتشرشده و مرجع است.",
    "وضعیت اوپن‌فاند: دسترسی خرید هر پلن در صفحهٔ خرید بررسی می‌شود، برداشتِ حساب فاندشده در این نسخه فعال نیست و پیش از عرضه، قراردادِ نهاییِ نسخه‌دار منتشر خواهد شد. آنچه امروز کار می‌کند یک حسابِ شبیه‌سازی‌شدهٔ free_demo در سمت سرور است، به ازای هر کاربر یکی، یک‌بار با ۱۰۰٬۰۰۰ دای مجازی تأمین شده و از قیمت زندهٔ Open Oracle قیمت‌گذاری می‌شود؛ بدون واریز، برداشت، شارژِ مجدد یا بازنشانی. سودِ دمو پولی نیست که به معامله‌گر بدهکار باشند، و معاملهٔ دمو واجدِ شرایط شدن برای حساب فاندشده را اثبات نمی‌کند. هر عددی در این مسیر، شرطِ منتشرشده و مرجع است."
  ],
  [
    "Where the document is silent, this path says so. Nothing here is a contract: a final versioned agreement will be published before launch. Challenge purchases are open, and funded-account payouts are not enabled in this release. Identity is one wallet to one identity, and a wallet can hold more than one challenge record; Openfund runs no KYC.",
    "Where the document is silent, this path says so. Nothing here is a contract: a final versioned agreement will be published before launch. Purchase availability is checked per plan in checkout, and funded-account payouts are not enabled in this release. Identity is one wallet to one identity, and a wallet can hold more than one challenge record; Openfund runs no KYC."
  ],
  [
    "هر جا سند ساکت است، این مسیر همان را می‌گوید. هیچ‌چیز اینجا قرارداد نیست: پیش از عرضه قراردادِ نهاییِ نسخه‌دار منتشر خواهد شد. خریدِ چلنج باز است و برداشتِ حساب فاندشده در این نسخه فعال نیست. هویت یعنی یک کیف پول و یک هویت، و یک کیف پول می‌تواند چند سابقهٔ چلنج داشته باشد؛ اوپن‌فاند احرازِ هویت (KYC) ندارد.",
    "هر جا سند ساکت است، این مسیر همان را می‌گوید. هیچ‌چیز اینجا قرارداد نیست: پیش از عرضه قراردادِ نهاییِ نسخه‌دار منتشر خواهد شد. دسترسی خرید هر پلن در صفحهٔ خرید بررسی می‌شود و برداشتِ حساب فاندشده در این نسخه فعال نیست. هویت یعنی یک کیف پول و یک هویت، و یک کیف پول می‌تواند چند سابقهٔ چلنج داشته باشد؛ اوپن‌فاند احرازِ هویت (KYC) ندارد."
  ],
  [
    "All four structures above are published terms of record for Openfund; challenge purchases are open, while funded-account payouts are not enabled in this release. Independent review of the product is planned and not yet performed. News-trading and weekend rules for funded stages, a scaling plan and the reset and appeal process are not finalized.",
    "All four structures above are published terms of record for Openfund; purchase availability is checked per plan in checkout, while funded-account payouts are not enabled in this release. Independent review of the product is planned and not yet performed. News-trading and weekend rules for funded stages, a scaling plan and the reset and appeal process are not finalized."
  ],
  [
    "همهٔ ساختارهایِ بالا شرایطِ منتشرشده و مرجعِ اوپن‌فاند است؛ خریدِ چلنج باز است، اما برداشتِ حساب فاندشده در این نسخه فعال نیست. بررسیِ مستقلِ محصول در برنامه است و هنوز انجام نشده. قواعدِ معاملهٔ خبری و آخرِ هفته برای مرحلهٔ فاندشده، طرحِ scaling و فرایندِ بازنشانی و اعتراض نهایی نشده‌اند.",
    "همهٔ ساختارهایِ بالا شرایطِ منتشرشده و مرجعِ اوپن‌فاند است؛ دسترسی خرید هر پلن در صفحهٔ خرید بررسی می‌شود، اما برداشتِ حساب فاندشده در این نسخه فعال نیست. بررسیِ مستقلِ محصول در برنامه است و هنوز انجام نشده. قواعدِ معاملهٔ خبری و آخرِ هفته برای مرحلهٔ فاندشده، طرحِ scaling و فرایندِ بازنشانی و اعتراض نهایی نشده‌اند."
  ],
  [
    "Nothing in this lesson is active in the current release: challenge purchases are open, but funded-account payouts are not enabled, and a final versioned agreement will be published before launch. The payout rails, payout fees, taxes and the settlement currency and network are not finalized. What is described here is the published terms of record - conditions you can plan against, not money you can request. The Free Trial pays nothing and never converts into a funded account.",
    "Nothing in this lesson is active in the current release: purchase availability is checked per plan in checkout, but funded-account payouts are not enabled, and a final versioned agreement will be published before launch. The payout rails, payout fees, taxes and the settlement currency and network are not finalized. What is described here is the published terms of record - conditions you can plan against, not money you can request. The Free Trial pays nothing and never converts into a funded account."
  ],
  [
    "هیچ‌چیز در این درس در نسخهٔ فعلی فعال نیست: خریدِ چلنج باز است، اما برداشتِ حساب فاندشده فعال نیست و پیش از عرضه قراردادِ نهاییِ نسخه‌دار منتشر خواهد شد. مسیرهایِ برداشت، کارمزدِ برداشت، مالیات و ارز و شبکهٔ تسویه نهایی نشده‌اند. آنچه اینجا آمده شرایطِ منتشرشده و مرجع است — شرایطی که می‌توانی بر مبنای‌شان برنامه بریزی، نه پولی که بتوانی درخواست کنی. تستِ رایگان هیچ پرداختی ندارد و هرگز به حساب فاندشده تبدیل نمی‌شود.",
    "هیچ‌چیز در این درس در نسخهٔ فعلی فعال نیست: دسترسی خرید هر پلن در صفحهٔ خرید بررسی می‌شود، اما برداشتِ حساب فاندشده فعال نیست و پیش از عرضه قراردادِ نهاییِ نسخه‌دار منتشر خواهد شد. مسیرهایِ برداشت، کارمزدِ برداشت، مالیات و ارز و شبکهٔ تسویه نهایی نشده‌اند. آنچه اینجا آمده شرایطِ منتشرشده و مرجع است — شرایطی که می‌توانی بر مبنای‌شان برنامه بریزی، نه پولی که بتوانی درخواست کنی. تستِ رایگان هیچ پرداختی ندارد و هرگز به حساب فاندشده تبدیل نمی‌شود."
  ],
  [
    "Openfund context: a checklist is most valuable where the account has hard boundaries. On the simulated Prop Trading demo a daily loss is measured against the higher of the day-start balance or day-start equity and resets at 00:00 UTC+3, and touching a limit is a breach - so writing the size and the stop before the order is how you keep a single decision from reaching that line. A checklist and journal are process, not a shortcut: challenge purchases are open, but funded-account payouts are not enabled in this release, and nothing here is investment advice or a promise that discipline produces profit or passes an evaluation.",
    "Openfund context: a checklist is most valuable where the account has hard boundaries. On the simulated Prop Trading demo a daily loss is measured against the higher of the day-start balance or day-start equity and resets at 00:00 UTC+3, and touching a limit is a breach - so writing the size and the stop before the order is how you keep a single decision from reaching that line. A checklist and journal are process, not a shortcut: purchase availability is checked per plan in checkout, but funded-account payouts are not enabled in this release, and nothing here is investment advice or a promise that discipline produces profit or passes an evaluation."
  ],
  [
    "زمینهٔ اوپن‌فاند: چک‌لیست آن‌جا بیشترین ارزش را دارد که حساب مرزهای سخت دارد. در دموی شبیه‌سازی‌شدهٔ معامله‌گری پراپ، ضررِ روزانه با بزرگ‌ترِ موجودی یا ارزش خالصِ ابتدای روز سنجیده می‌شود و ساعت ۰۰:۰۰ (UTC+3) بازنشانی می‌گردد، و یک بار لمسِ سقف نقض است — پس نوشتنِ اندازه و حد ضرر پیش از سفارش، راهِ این است که یک تصمیمِ تنها به آن خط نرسد. چک‌لیست و ژورنال فرآیندند، نه میان‌بر: خریدِ چلنج باز است، اما برداشتِ حساب فاندشده در این نسخه فعال نیست و هیچ‌چیز اینجا توصیهٔ سرمایه‌گذاری یا این وعده نیست که نظم سود می‌سازد یا ارزیابی را قبول می‌کند.",
    "زمینهٔ اوپن‌فاند: چک‌لیست آن‌جا بیشترین ارزش را دارد که حساب مرزهای سخت دارد. در دموی شبیه‌سازی‌شدهٔ معامله‌گری پراپ، ضررِ روزانه با بزرگ‌ترِ موجودی یا ارزش خالصِ ابتدای روز سنجیده می‌شود و ساعت ۰۰:۰۰ (UTC+3) بازنشانی می‌گردد، و یک بار لمسِ سقف نقض است — پس نوشتنِ اندازه و حد ضرر پیش از سفارش، راهِ این است که یک تصمیمِ تنها به آن خط نرسد. چک‌لیست و ژورنال فرآیندند، نه میان‌بر: دسترسی خرید هر پلن در صفحهٔ خرید بررسی می‌شود، اما برداشتِ حساب فاندشده در این نسخه فعال نیست و هیچ‌چیز اینجا توصیهٔ سرمایه‌گذاری یا این وعده نیست که نظم سود می‌سازد یا ارزیابی را قبول می‌کند."
  ],
  [
    "If you trade an evaluation, the stop is not your only boundary. Under the published Openfund terms of record — challenge purchases are open; funded-account payouts are not enabled in this release — the daily loss limit is measured against the higher of day-start balance or day-start equity, resets at 00:00 UTC+3, and touching it once is a breach. Standard: 5% daily (a 3% option) and 10% static total. One-phase: 3% daily (a 2% option) and 12% static total. Instant: a 5% trailing total drawdown that locks at breakeven once the account is 5% in profit. A stop that saves the position but reaches the daily limit still costs you the account.",
    "If you trade an evaluation, the stop is not your only boundary. Under the published Openfund terms of record — purchase availability is checked per plan in checkout; funded-account payouts are not enabled in this release — the daily loss limit is measured against the higher of day-start balance or day-start equity, resets at 00:00 UTC+3, and touching it once is a breach. Standard: 5% daily (a 3% option) and 10% static total. One-phase: 3% daily (a 2% option) and 12% static total. Instant: a 5% trailing total drawdown that locks at breakeven once the account is 5% in profit. A stop that saves the position but reaches the daily limit still costs you the account."
  ],
  [
    "اگر در یک ارزیابی معامله می‌کنید، حد ضرر تنها مرزِ شما نیست. طبق شرایط منتشرشده و مرجعِ اوپن‌فاند — خرید چلنج باز است و برداشت از حساب فاندشده در این نسخه فعال نیست — سقف ضرر روزانه با بزرگ‌ترِ موجودی یا ارزش خالصِ ابتدای روز سنجیده می‌شود، ساعت ۰۰:۰۰ (UTC+3) بازنشانی می‌شود و یک بار لمسِ آن نقض است. «استاندارد»: روزانه ۵٪ (با گزینهٔ ۳٪) و سقف کل ۱۰٪ ثابت. «تک‌مرحله‌ای»: روزانه ۳٪ (یا ۲٪) و سقف کل ۱۲٪ ثابت. «آنی»: دراودان کل ۵٪ شناور که وقتی حساب ۵٪ سود کرد در نقطهٔ سربه‌سر قفل می‌شود. حد ضرری که پوزیشن را نجات دهد اما شما را به سقف روزانه برساند، باز هم حساب را از شما گرفته است.",
    "اگر در یک ارزیابی معامله می‌کنید، حد ضرر تنها مرزِ شما نیست. طبق شرایط منتشرشده و مرجعِ اوپن‌فاند — دسترسی خرید هر پلن در صفحهٔ خرید بررسی می‌شود و برداشت از حساب فاندشده در این نسخه فعال نیست — سقف ضرر روزانه با بزرگ‌ترِ موجودی یا ارزش خالصِ ابتدای روز سنجیده می‌شود، ساعت ۰۰:۰۰ (UTC+3) بازنشانی می‌شود و یک بار لمسِ آن نقض است. «استاندارد»: روزانه ۵٪ (با گزینهٔ ۳٪) و سقف کل ۱۰٪ ثابت. «تک‌مرحله‌ای»: روزانه ۳٪ (یا ۲٪) و سقف کل ۱۲٪ ثابت. «آنی»: دراودان کل ۵٪ شناور که وقتی حساب ۵٪ سود کرد در نقطهٔ سربه‌سر قفل می‌شود. حد ضرری که پوزیشن را نجات دهد اما شما را به سقف روزانه برساند، باز هم حساب را از شما گرفته است."
  ],
  [
    "A consistency rule caps the share of total profit that a single best day may account for, so a result cannot rest on one lucky spike. It is usually written as a percentage: if the cap were 35%, no day could exceed 35% of cumulative profit. The exact percentage differs by firm and by plan; Openfund publishes its own challenge conditions on its rulebook page; challenge purchases are open, and funded-account payouts are not enabled in this release.",
    "A consistency rule caps the share of total profit that a single best day may account for, so a result cannot rest on one lucky spike. It is usually written as a percentage: if the cap were 35%, no day could exceed 35% of cumulative profit. The exact percentage differs by firm and by plan; Openfund publishes its own challenge conditions on its rulebook page; purchase availability is checked per plan in checkout, and funded-account payouts are not enabled in this release."
  ],
  [
    "قانون تداوم سهمِ بزرگ‌ترین روزِ سود را از مجموعِ سود محدود می‌کند تا نتیجه به یک اوجِ خوش‌یام وابسته نشود. این قانون معمولاً درصدی بیان می‌شود: اگر سقف ۳۵٪ باشد، هیچ روزی نباید از ۳۵٪ سودِ انباشته بیشتر شود. این درصد بر اساس شرکت و پلن فرق می‌کند؛ اوپن‌فاند شرایطِ چلنجِ خودش را در صفحهٔ قوانین منتشر می‌کند؛ خریدِ چلنج باز است و برداشتِ حساب فاندشده در این نسخه فعال نیست.",
    "قانون تداوم سهمِ بزرگ‌ترین روزِ سود را از مجموعِ سود محدود می‌کند تا نتیجه به یک اوجِ خوش‌یام وابسته نشود. این قانون معمولاً درصدی بیان می‌شود: اگر سقف ۳۵٪ باشد، هیچ روزی نباید از ۳۵٪ سودِ انباشته بیشتر شود. این درصد بر اساس شرکت و پلن فرق می‌کند؛ اوپن‌فاند شرایطِ چلنجِ خودش را در صفحهٔ قوانین منتشر می‌کند؛ دسترسی خرید هر پلن در صفحهٔ خرید بررسی می‌شود و برداشتِ حساب فاندشده در این نسخه فعال نیست."
  ],
  [
    "Challenge purchases are open; funded-account payouts are not enabled in this release.",
    "Purchase availability is checked per plan in checkout; funded-account payouts are not enabled in this release."
  ],
  [
    "خرید چلنج باز است؛ برداشت از حساب فاندشده در این نسخه فعال نیست.",
    "دسترسی خرید هر پلن در صفحهٔ خرید بررسی می‌شود؛ برداشت از حساب فاندشده در این نسخه فعال نیست."
  ],
  [
    "Four published models: Standard (two phases), One-phase (a single target), Instant (no evaluation, funded stage from day one) and a 14-day Free Trial that rehearses Standard rules. These are the terms of record, and challenge purchases are open.",
    "Four published models: Standard (two phases), One-phase (a single target), Instant (no evaluation, funded stage from day one) and a 14-day Free Trial that rehearses Standard rules. These are the terms of record, and purchase availability is checked per plan in checkout."
  ],
  [
    "چهار مدلِ منتشرشده: استاندارد (دومرحله‌ای)، تک‌مرحله‌ای (یک هدف)، آنی (بدون ارزیابی، از روز اول در مرحلهٔ فاندشده) و تست رایگان ۱۴روزه که قواعد استاندارد را تمرین می‌کند. این‌ها شرایطِ مرجع‌اند و خرید چلنج‌ها باز است.",
    "چهار مدلِ منتشرشده: استاندارد (دومرحله‌ای)، تک‌مرحله‌ای (یک هدف)، آنی (بدون ارزیابی، از روز اول در مرحلهٔ فاندشده) و تست رایگان ۱۴روزه که قواعد استاندارد را تمرین می‌کند. این‌ها شرایطِ مرجع‌اند و دسترسی خرید هر پلن در صفحهٔ خرید بررسی می‌شود."
  ],
  [
    "Challenge purchases are open: choose a challenge and an account size, then complete checkout; the challenge activates after the payment is verified. Final commercial terms will be published with the versioned agreement before launch.",
    "Purchase availability is checked per plan in checkout: choose a challenge and an account size, then complete checkout; the challenge activates after the payment is verified. Final commercial terms will be published with the versioned agreement before launch."
  ],
  [
    "خرید چلنج باز است: چلنج و اندازهٔ حساب را انتخاب کن و پرداخت را کامل کن؛ پس از تأیید پرداخت، چلنج فعال می‌شود. شرایط نهاییِ تجاری پیش از عرضه، همراه قرارداد نسخه‌دار منتشر خواهد شد.",
    "دسترسی خرید هر پلن در صفحهٔ خرید بررسی می‌شود: چلنج و اندازهٔ حساب را انتخاب کن و پرداخت را کامل کن؛ پس از تأیید پرداخت، چلنج فعال می‌شود. شرایط نهاییِ تجاری پیش از عرضه، همراه قرارداد نسخه‌دار منتشر خواهد شد."
  ],
  ["Openfund accounts are server-side simulated accounts priced from live Open Oracle prices: a Free Trial or challenge account starts at its chosen size, with no deposits, withdrawals, refills or resets — and a simulated profit is not money owed to anyone. Challenge accounts use the Openfund leverage ceilings — BTC and ETH 20x, other crypto 15x, forex, stocks, indices and commodities 50x — and a lower limit of the market itself always applies, so read each market’s maximum in the terminal.", "New Standard and One-phase evaluations: forex 100×, metals 30×, energies 10×, indices 20×, crypto 2×. Instant base: forex 50×, metals/energies/indices 10×, crypto 2×. Standard and One-phase Master crypto is 1×. Master metals, energies and indices use cumulative lot tiers: 50/30/25/20/10/5×. Previously issued accounts retain their frozen terms."],
  ["حساب‌های اوپن‌فاند حساب‌های شبیه‌سازی‌شدهٔ سمت سرورند که با قیمت زندهٔ Open Oracle قیمت‌گذاری می‌شوند: حساب تست رایگان یا چلنج با اندازهٔ انتخاب‌شده شروع می‌شود، بدون واریز، برداشت، شارژ یا بازنشانی — و سود شبیه‌سازی‌شده طلبِ مالی هیچ‌کس نیست. حساب‌های چلنج از سقف‌های اهرم اوپن‌فاند پیروی می‌کنند — بیت‌کوین و اتریوم ۲۰×، سایر رمزارزها ۱۵×، فارکس، سهام، شاخص‌ها و کالاها ۵۰× — و سقفِ کمترِ خودِ بازار همیشه اعمال می‌شود؛ پس سقف هر بازار را در ترمینال بخوانید.", "ارزیابی جدید استاندارد و تک‌مرحله‌ای: فارکس ۱۰۰، فلزات ۳۰، انرژی ۱۰، شاخص ۲۰ و رمزارز ۲ برابر. پایهٔ آنی: فارکس ۵۰، فلزات و انرژی و شاخص ۱۰ و رمزارز ۲ برابر. رمزارز مستر استاندارد و تک‌مرحله‌ای ۱ برابر است. مارجین فلزات و انرژی و شاخص مستر با پله‌های تجمعی ۵۰/۳۰/۲۵/۲۰/۱۰/۵ محاسبه می‌شود. حساب‌های قبلی تابع شرایط ثابت زمان صدور هستند."],
  ["Each market’s maximum leverage comes from the Gains Network market feed and is capped by Openfund’s ceilings: BTC and ETH 20×, other crypto 15×, forex, stocks, commodities and indices 50×. The lower of the two applies. These ceilings apply to every challenge account, including challenges sold before these terms.", "New Standard and One-phase evaluations: forex 100×, metals 30×, energies 10×, indices 20×, crypto 2×. Instant base: forex 50×, metals/energies/indices 10×, crypto 2×. Standard and One-phase Master crypto is 1×. Master metals, energies and indices use cumulative lot tiers: 50/30/25/20/10/5×. Previously issued accounts retain their frozen terms."],
  ["حداکثر اهرمِ هر بازار از خوراکِ بازارِ Gains Network می‌آید و سقف‌های اوپن‌فاند بر آن اعمال می‌شود: بیت‌کوین و اتریوم ۲۰ برابر، سایر رمزارزها ۱۵ برابر، فارکس، سهام، کالاها و شاخص‌ها ۵۰ برابر. مقدار کمتر اعمال می‌شود. این سقف‌ها برای همهٔ حساب‌های چلنج اعمال می‌شود، از جمله چلنج‌هایی که پیش از این شرایط فروخته شده‌اند.", "ارزیابی جدید استاندارد و تک‌مرحله‌ای: فارکس ۱۰۰، فلزات ۳۰، انرژی ۱۰، شاخص ۲۰ و رمزارز ۲ برابر. پایهٔ آنی: فارکس ۵۰، فلزات و انرژی و شاخص ۱۰ و رمزارز ۲ برابر. رمزارز مستر استاندارد و تک‌مرحله‌ای ۱ برابر است. مارجین فلزات و انرژی و شاخص مستر با پله‌های تجمعی ۵۰/۳۰/۲۵/۲۰/۱۰/۵ محاسبه می‌شود. حساب‌های قبلی تابع شرایط ثابت زمان صدور هستند."],
  ["Challenge accounts use the Openfund leverage ceilings: BTC and ETH up to 20×, other crypto up to 15×, forex up to 50×, stocks up to 50×, commodities up to 50× and indices up to 50×. A lower limit of the market itself always applies. These ceilings apply to every challenge account, including challenges sold before these terms.", "New Standard and One-phase evaluations: forex 100×, metals 30×, energies 10×, indices 20×, crypto 2×. Instant base: forex 50×, metals/energies/indices 10×, crypto 2×. Standard and One-phase Master crypto is 1×. Master metals, energies and indices use cumulative lot tiers: 50/30/25/20/10/5×. Previously issued accounts retain their frozen terms."],
  ["حساب‌های چلنج از سقف‌های اهرم اوپن‌فاند پیروی می‌کنند: بیت‌کوین و اتریوم تا 20 برابر، سایر رمزارزها تا 15 برابر، فارکس تا 50 برابر، سهام تا 50 برابر، کالاها تا 50 برابر و شاخص‌ها تا 50 برابر. سقفِ کمترِ خودِ بازار همیشه اعمال می‌شود. این سقف‌ها برای همهٔ حساب‌های چلنج اعمال می‌شود، از جمله چلنج‌هایی که پیش از این شرایط فروخته شده‌اند.", "ارزیابی جدید استاندارد و تک‌مرحله‌ای: فارکس ۱۰۰، فلزات ۳۰، انرژی ۱۰، شاخص ۲۰ و رمزارز ۲ برابر. پایهٔ آنی: فارکس ۵۰، فلزات و انرژی و شاخص ۱۰ و رمزارز ۲ برابر. رمزارز مستر استاندارد و تک‌مرحله‌ای ۱ برابر است. مارجین فلزات و انرژی و شاخص مستر با پله‌های تجمعی ۵۰/۳۰/۲۵/۲۰/۱۰/۵ محاسبه می‌شود. حساب‌های قبلی تابع شرایط ثابت زمان صدور هستند."],
  ["اصطکاک باید پیش از قابل‌قبول شدنِ یک روز کم شود، پس ارزش دارد دقیق باشی که این اعداد متعلق به چه چیزی‌اند. محیطِ معاملاتیِ شبیه‌سازی‌شدهٔ این نسخه از مقادیرِ مستندِ شبیه‌سازی استفاده می‌کند: ۰٫۰۳۵٪ برای taker، ۰٫۰۵٪ برای maker، ۰٫۰۱۲٪ برای funding و اسپرد ۰٫۰۰۵٪ تا ۰٫۰۲٪ بسته به بازار. این‌ها شبیه‌ساز را توصیف می‌کنند، نه تعرفهٔ یک صرافی، و کارمزدِ تجاری نیستند.", "استاندارد و تک‌مرحله‌ای: فارکس و فلزات ۵ دلار در هر لات. آنی: ۷ دلار در هر لات. انرژی و شاخص‌ها: بدون کمیسیون. رمزارز: لات × قیمت × ۰٫۰۴٪. حساب‌های قبلی تابع شرایط ثابت زمان صدور هستند."],
  [
    "Test network: its ETH has no value.",
    "Records are written to Arbitrum Sepolia."
  ],
  [
    "شبکهٔ آزمایشی: اتر آن ارزشی ندارد.",
    "رکوردها روی Arbitrum Sepolia ثبت می‌شوند."
  ],
  [
    "Through the configured adapter. Real Gains execution requires an approved signer, testnet validation and explicit activation.",
    "Through the configured adapter. Real Gains execution requires an approved signer, validation on Arbitrum Sepolia and explicit activation."
  ],
  [
    "از طریق آداپتر پیکربندی‌شده. اجرای واقعی در Gains به امضاکنندهٔ مجاز، اعتبارسنجی تست‌نت و فعال‌سازی صریح نیاز دارد.",
    "از طریق آداپتر پیکربندی‌شده. اجرای واقعی در Gains به امضاکنندهٔ مجاز، اعتبارسنجی روی Arbitrum Sepolia و فعال‌سازی صریح نیاز دارد."
  ],
  [
    "چهار جهت طراحی که برای پروتکل اوپن‌فاند بررسی می‌شوند. هیچ‌کدام در این نسخه فعال نیست و راه‌اندازی هرکدام به تأیید محصول، ممیزی امنیتی و آزمون در شبکهٔ آزمایشی بستگی دارد.",
    "چهار جهت طراحی که برای پروتکل اوپن‌فاند بررسی می‌شوند. هیچ‌کدام در این نسخه فعال نیست و راه‌اندازی هرکدام به تأیید محصول، ممیزی امنیتی و آزمون در Arbitrum Sepolia بستگی دارد."
  ],
  [
    "Openfund is an example of exactly this split, said plainly. Its Perpetual Trading surface reads the public data of the Gains Network deployment on Arbitrum One and is read-only: on-chain order execution is not enabled in this release and Gains transaction execution is deliberately disabled by project policy until testnet contracts, simulation and validation exist. Inside the repository, the openfund-protocol module is a dormant, imported third-party contract foundation (upstream MUX, GPL-2.0) kept for study - not compiled at its imported HEAD, not deployed, not used by the app and not Openfund's live settlement layer. The Certik report shipped inside it is an upstream document about that third-party code, not an audit of Openfund, which has no independent security audit yet. None of this means the perpetual view is dishonest about its source - it is honest about reading Gains data - but honest data displayed is not the same as Openfund itself being on-chain-settled, and it is not.",
    "Openfund is an example of exactly this split, said plainly. Its Perpetual Trading surface reads the public data of the Gains Network deployment on Arbitrum One and is read-only: on-chain order execution is not enabled in this release and Gains transaction execution is deliberately disabled by project policy until Arbitrum Sepolia contracts, simulation and validation exist. Inside the repository, the openfund-protocol module is a dormant, imported third-party contract foundation (upstream MUX, GPL-2.0) kept for study - not compiled at its imported HEAD, not deployed, not used by the app and not Openfund's live settlement layer. The Certik report shipped inside it is an upstream document about that third-party code, not an audit of Openfund, which has no independent security audit yet. None of this means the perpetual view is dishonest about its source - it is honest about reading Gains data - but honest data displayed is not the same as Openfund itself being on-chain-settled, and it is not."
  ],
  [
    "اوپن‌فاند نمونهٔ دقیقاً همین تفکیک است، صریح گفته‌شده. نمایِ معاملاتِ دائمِ اوپن‌فاند دادهٔ عمومیِ استقرارِ Gains Network روی Arbitrum One را می‌خواند و فقط‌خواندنی است: اجرایِ سفارشِ آن‌چین در این نسخه فعال نیست و اجرایِ تراکنشِ Gains به‌قصدِ سیاستِ پروژه تا یافتنِ قراردادهای testnet، شبیه‌سازی و راستی‌آزمایی غیرفعال نگه داشته شده. درونِ مخزن، مدولِ openfund-protocol یک زیرساختِ قراردادیِ ثالثِ وارداتی و خاموش (MUXِ بالادستی، GPL-2.0) است که برای مطالعه نگه داشته شده — در HEADِ وارداتی‌اش کامپایل نشده، مستقر نشده، توسط برنامه استفاده نمی‌شود و لایهٔ تسویهٔ زندهٔ اوپن‌فاند نیست. گزارش Certikِ داخلِ آن سندِ بالادستی دربارهٔ همان کدِ ثالث است، نه حسابرسیِ خودِ اوپن‌فاند که هنوز هیچ حسابرسیِ مستقلِ امنیتی ندارد. هیچ‌یک از این‌ها به این معنا نیست که نمایِ دائمی دربارهٔ مبدأِ داده‌اش ناکروست — در خواندنِ دادهٔ Gains کروست — اما نمایشِ دادهٔ صادق همانِ آن‌چین‌تسویه‌بودنِ خودِ اوپن‌فاند نیست، و اوپن‌فاند چنین نیست.",
    "اوپن‌فاند نمونهٔ دقیقاً همین تفکیک است، صریح گفته‌شده. نمایِ معاملاتِ دائمِ اوپن‌فاند دادهٔ عمومیِ استقرارِ Gains Network روی Arbitrum One را می‌خواند و فقط‌خواندنی است: اجرایِ سفارشِ آن‌چین در این نسخه فعال نیست و اجرایِ تراکنشِ Gains به‌قصدِ سیاستِ پروژه تا یافتنِ قراردادهای Arbitrum Sepolia، شبیه‌سازی و راستی‌آزمایی غیرفعال نگه داشته شده. درونِ مخزن، مدولِ openfund-protocol یک زیرساختِ قراردادیِ ثالثِ وارداتی و خاموش (MUXِ بالادستی، GPL-2.0) است که برای مطالعه نگه داشته شده — در HEADِ وارداتی‌اش کامپایل نشده، مستقر نشده، توسط برنامه استفاده نمی‌شود و لایهٔ تسویهٔ زندهٔ اوپن‌فاند نیست. گزارش Certikِ داخلِ آن سندِ بالادستی دربارهٔ همان کدِ ثالث است، نه حسابرسیِ خودِ اوپن‌فاند که هنوز هیچ حسابرسیِ مستقلِ امنیتی ندارد. هیچ‌یک از این‌ها به این معنا نیست که نمایِ دائمی دربارهٔ مبدأِ داده‌اش ناکروست — در خواندنِ دادهٔ Gains کروست — اما نمایشِ دادهٔ صادق همانِ آن‌چین‌تسویه‌بودنِ خودِ اوپن‌فاند نیست، و اوپن‌فاند چنین نیست."
  ],
  [
    "Submitting real orders to Gains Network from the terminal is not enabled. It depends on supported testnet contracts, simulation and a security review.",
    "Submitting real orders to Gains Network from the terminal is not enabled. It depends on supported Arbitrum Sepolia contracts, simulation and a security review."
  ],
  [
    "ارسال سفارش واقعی از ترمینال به Gains Network فعال نیست و به قراردادهای آزمایشی پشتیبانی‌شده، شبیه‌سازی تراکنش و بازبینی امنیتی وابسته است.",
    "ارسال سفارش واقعی از ترمینال به Gains Network فعال نیست و به قراردادهای پشتیبانی‌شدهٔ Arbitrum Sepolia، شبیه‌سازی تراکنش و بازبینی امنیتی وابسته است."
  ],
])

/** Replaces retired default strings anywhere in a CMS response (exact matches only). */
export function supersedeRetired<T>(value: T): T {
  if (typeof value === 'string') return (RETIRED_COPY.get(value) ?? value) as T
  if (Array.isArray(value)) return value.map(supersedeRetired) as T
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value)) out[k] = supersedeRetired(v)
    return out as T
  }
  return value
}
