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
    "Pick the model that fits and read its terms in full; challenge purchases are open. You can also connect a wallet and request the 14-day Free Trial from the Prop dashboard to rehearse the challenge path under its real rules."
  ],
  [
    "مدل مناسب را انتخاب کن و شرایطش را کامل بخوان. فعال‌سازی خرید در این نسخه فراهم نیست؛ تا آن زمان می‌توانی با اتصال کیف پول، حساب دموی ۱۰۰٬۰۰۰ دای را در ترمینال تجربه کنی یا با تست رایگان مسیر چلنج را تمرین کنی.",
    "مدل مناسب را انتخاب کن و شرایطش را کامل بخوان؛ خرید چلنج باز است. همچنین می‌توانی کیف پول را وصل کنی و از داشبورد Prop تست رایگان ۱۴ روزه بگیری تا مسیر چلنج را با قواعد واقعی‌اش تمرین کنی."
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
    "Openfund accounts are server-side simulated accounts priced from live Open Oracle prices: a Free Trial or challenge account starts at its chosen size, with no deposits, withdrawals, refills or resets — and a simulated profit is not money owed to anyone. Challenge accounts use the Openfund leverage ceilings — BTC and ETH 20x, other crypto 15x, forex, stocks, indices and commodities 50x — and a lower limit of the market itself always applies, so read each market’s maximum in the terminal."
  ],
  [
    "دموی اوپن‌فاند یک حساب شبیه‌سازی‌شدهٔ سمت سرور است: برای هر کاربر یکی، با ۱۰۰٬۰۰۰ دای مجازی که یک‌بار تخصیص می‌یابد، قیمت‌گذاری‌شده با قیمت زندهٔ Open Oracle، بدون واریز، برداشت، شارژ یا بازنشانی — و سود دمو طلبِ مالی هیچ‌کس نیست. حساب‌های چلنج از سقف‌های اهرم اوپن‌فاند پیروی می‌کنند — بیت‌کوین و اتریوم ۲۰×، سایر رمزارزها ۱۵×، فارکس، سهام، شاخص‌ها و کالاها ۵۰× — و سقفِ کمترِ خودِ بازار همیشه اعمال می‌شود؛ پس سقف هر بازار را در ترمینال بخوانید.",
    "حساب‌های اوپن‌فاند حساب‌های شبیه‌سازی‌شدهٔ سمت سرورند که با قیمت زندهٔ Open Oracle قیمت‌گذاری می‌شوند: حساب تست رایگان یا چلنج با اندازهٔ انتخاب‌شده شروع می‌شود، بدون واریز، برداشت، شارژ یا بازنشانی — و سود شبیه‌سازی‌شده طلبِ مالی هیچ‌کس نیست. حساب‌های چلنج از سقف‌های اهرم اوپن‌فاند پیروی می‌کنند — بیت‌کوین و اتریوم ۲۰×، سایر رمزارزها ۱۵×، فارکس، سهام، شاخص‌ها و کالاها ۵۰× — و سقفِ کمترِ خودِ بازار همیشه اعمال می‌شود؛ پس سقف هر بازار را در ترمینال بخوانید."
  ],
  [
    "Each market’s maximum leverage comes from the Gains Network market feed and is capped by Openfund’s ceilings: BTC and ETH 20×, other crypto 15×, forex, stocks, commodities and indices 50×. The lower of the two applies. Challenges sold before these terms keep the limit recorded in their rules.",
    "Each market’s maximum leverage comes from the Gains Network market feed and is capped by Openfund’s ceilings: BTC and ETH 20×, other crypto 15×, forex, stocks, commodities and indices 50×. The lower of the two applies. These ceilings apply to every challenge account, including challenges sold before these terms."
  ],
  [
    "The Openfund demo is a server-side simulated account: one per user, 100,000 virtual DAI allocated once, priced from live Open Oracle prices, with no deposits, withdrawals, refills or resets — and a demo profit is not money owed to anyone. Challenge plans publish a reference leverage of 5x; the real per-market maximum comes from the market feed, so read it in the terminal rather than assuming a ceiling.",
    "Openfund accounts are server-side simulated accounts priced from live Open Oracle prices: a Free Trial or challenge account starts at its chosen size, with no deposits, withdrawals, refills or resets — and a simulated profit is not money owed to anyone. Challenge accounts use the Openfund leverage ceilings — BTC and ETH 20x, other crypto 15x, forex, stocks, indices and commodities 50x — and a lower limit of the market itself always applies, so read each market’s maximum in the terminal."
  ],
  [
    "حداکثر اهرمِ هر بازار از خوراکِ بازارِ Gains Network می‌آید و سقف‌های اوپن‌فاند بر آن اعمال می‌شود: بیت‌کوین و اتریوم ۲۰ برابر، سایر رمزارزها ۱۵ برابر، فارکس، سهام، کالاها و شاخص‌ها ۵۰ برابر. مقدار کمتر اعمال می‌شود. چلنج‌هایی که پیش از این شرایط فروخته شده‌اند، سقف ثبت‌شده در قوانین خود را نگه می‌دارند.",
    "حداکثر اهرمِ هر بازار از خوراکِ بازارِ Gains Network می‌آید و سقف‌های اوپن‌فاند بر آن اعمال می‌شود: بیت‌کوین و اتریوم ۲۰ برابر، سایر رمزارزها ۱۵ برابر، فارکس، سهام، کالاها و شاخص‌ها ۵۰ برابر. مقدار کمتر اعمال می‌شود. این سقف‌ها برای همهٔ حساب‌های چلنج اعمال می‌شود، از جمله چلنج‌هایی که پیش از این شرایط فروخته شده‌اند."
  ],
  [
    "دموی اوپن‌فاند یک حساب شبیه‌سازی‌شدهٔ سمت سرور است: برای هر کاربر یکی، با ۱۰۰٬۰۰۰ دای مجازی که یک‌بار تخصیص می‌یابد، قیمت‌گذاری‌شده با قیمت زندهٔ Open Oracle، بدون واریز، برداشت، شارژ یا بازنشانی — و سود دمو طلبِ مالی هیچ‌کس نیست. پلن‌های چلنج اهرم مرجع ۵× را منتشر می‌کنند، اما سقف واقعیِ هر بازار از فید می‌آید؛ پس به‌جای فرض کردنِ سقفی، آن را در ترمینال بخوانید.",
    "حساب‌های اوپن‌فاند حساب‌های شبیه‌سازی‌شدهٔ سمت سرورند که با قیمت زندهٔ Open Oracle قیمت‌گذاری می‌شوند: حساب تست رایگان یا چلنج با اندازهٔ انتخاب‌شده شروع می‌شود، بدون واریز، برداشت، شارژ یا بازنشانی — و سود شبیه‌سازی‌شده طلبِ مالی هیچ‌کس نیست. حساب‌های چلنج از سقف‌های اهرم اوپن‌فاند پیروی می‌کنند — بیت‌کوین و اتریوم ۲۰×، سایر رمزارزها ۱۵×، فارکس، سهام، شاخص‌ها و کالاها ۵۰× — و سقفِ کمترِ خودِ بازار همیشه اعمال می‌شود؛ پس سقف هر بازار را در ترمینال بخوانید."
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
    "Openfund status: challenge purchases are open, funded-account payouts are not enabled in this release, and a final versioned agreement will be published before launch. What runs today is a single server-side simulated free_demo account per user, funded once with 100,000 virtual DAI and priced from live Open Oracle prices, with no deposits, withdrawals, refills or resets. Demo profit is not money owed to the trader, and trading the demo does not establish eligibility for a funded account. Every figure in this path is a published term of record."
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
    "Openfund accounts are server-side simulated accounts priced from live Open Oracle prices: a Free Trial or challenge account starts at its chosen size, with no deposits, withdrawals, refills or resets — and a simulated profit is not money owed to anyone. Challenge accounts use the Openfund leverage ceilings — BTC and ETH 20x, other crypto 15x, forex, stocks, indices and commodities 50x — and a lower limit of the market itself always applies, so read each market’s maximum in the terminal."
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
    "دامنه مهم است. در این نسخه معاملهٔ perpetual فقط‌خواندنی است و اجرای آن‌چین فعال نیست، پس سیستمِ خودکار اینجا یعنی تحلیل، پایش و backtest روی سوابق — نه سفارشِ زنده. محیطِ معاملهٔ پراپ یک دموی شبیه‌سازی‌شدهٔ سروری است که یک‌بار با ۱۰۰٬۰۰۰ دای مجازی تأمین و از قیمت زندهٔ Open Oracle قیمت‌گذاری می‌شود؛ خریدِ چلنج باز است، اما برداشتِ حساب فاندشده فعال نیست. هر backtestی را تمرین بدان، و تحلیل‌گرِ ژورنالِ CSV و داشبوردِ پرتفوی — تغذیه‌شده از سوابقِ حساب — را ابزارِ سنجشِ فرآیند بخوان، نه مدرکِ نتیجه‌ها."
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
    "حساب‌های اوپن‌فاند حساب‌های شبیه‌سازی‌شدهٔ سمت سرورند که با قیمت زندهٔ Open Oracle قیمت‌گذاری می‌شوند: حساب تست رایگان یا چلنج با اندازهٔ انتخاب‌شده شروع می‌شود، بدون واریز، برداشت، شارژ یا بازنشانی — و سود شبیه‌سازی‌شده طلبِ مالی هیچ‌کس نیست. حساب‌های چلنج از سقف‌های اهرم اوپن‌فاند پیروی می‌کنند — بیت‌کوین و اتریوم ۲۰×، سایر رمزارزها ۱۵×، فارکس، سهام، شاخص‌ها و کالاها ۵۰× — و سقفِ کمترِ خودِ بازار همیشه اعمال می‌شود؛ پس سقف هر بازار را در ترمینال بخوانید."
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
    "وضعیت اوپن‌فاند: خریدِ چلنج باز است، برداشتِ حساب فاندشده در این نسخه فعال نیست و پیش از عرضه، قراردادِ نهاییِ نسخه‌دار منتشر خواهد شد. آنچه امروز کار می‌کند یک حسابِ شبیه‌سازی‌شدهٔ free_demo در سمت سرور است، به ازای هر کاربر یکی، یک‌بار با ۱۰۰٬۰۰۰ دای مجازی تأمین شده و از قیمت زندهٔ Open Oracle قیمت‌گذاری می‌شود؛ بدون واریز، برداشت، شارژِ مجدد یا بازنشانی. سودِ دمو پولی نیست که به معامله‌گر بدهکار باشند، و معاملهٔ دمو واجدِ شرایط شدن برای حساب فاندشده را اثبات نمی‌کند. هر عددی در این مسیر، شرطِ منتشرشده و مرجع است."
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
    "Challenge accounts use the Openfund leverage ceilings: BTC and ETH up to 20×, other crypto up to 15×, forex up to 50×, stocks up to 50×, commodities up to 50× and indices up to 50×. A lower limit of the market itself always applies. These ceilings apply to every challenge account, including challenges sold before these terms."
  ],
  [
    "حساب‌های چلنج اهرمِ پلنی تا ۵ برابر منتشر می‌کنند. دمو اهرم صحیح را با سقف مشخصات بازار می‌سنجد و در نبود آن از مقدار جایگزین استفاده می‌کند — پس ترمینال می‌تواند سقف‌های بالاتری برای هر بازار نسبت به تنظیم پلن نشان دهد.",
    "حساب‌های چلنج از سقف‌های اهرم اوپن‌فاند پیروی می‌کنند: بیت‌کوین و اتریوم تا 20 برابر، سایر رمزارزها تا 15 برابر، فارکس تا 50 برابر، سهام تا 50 برابر، کالاها تا 50 برابر و شاخص‌ها تا 50 برابر. سقفِ کمترِ خودِ بازار همیشه اعمال می‌شود. این سقف‌ها برای همهٔ حساب‌های چلنج اعمال می‌شود، از جمله چلنج‌هایی که پیش از این شرایط فروخته شده‌اند."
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
    "Where the document is silent, this path says so. Nothing here is a contract: a final versioned agreement will be published before launch. Challenge purchases are open, and funded-account payouts are not enabled in this release. Identity is one wallet to one identity, and a wallet can hold more than one challenge record; Openfund runs no KYC."
  ],
  [
    "هر جا سند ساکت است، این مسیر همان را می‌گوید. هیچ‌چیز اینجا قرارداد نیست: فعال‌سازیِ خرید، حساب فاندشده و برداشت در این نسخه فعال نیست و پیش از عرضه قراردادِ نهاییِ نسخه‌دار منتشر خواهد شد. هویت یعنی یک کیف پول و یک هویت، و یک کیف پول می‌تواند چند سابقهٔ چلنج داشته باشد؛ الزاماتِ KYC، سن و شرایطِ جغرافیایی نهایی نشده‌اند.",
    "هر جا سند ساکت است، این مسیر همان را می‌گوید. هیچ‌چیز اینجا قرارداد نیست: پیش از عرضه قراردادِ نهاییِ نسخه‌دار منتشر خواهد شد. خریدِ چلنج باز است و برداشتِ حساب فاندشده در این نسخه فعال نیست. هویت یعنی یک کیف پول و یک هویت، و یک کیف پول می‌تواند چند سابقهٔ چلنج داشته باشد؛ اوپن‌فاند احرازِ هویت (KYC) ندارد."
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
    "Openfund status: challenge purchases are open, funded-account payouts are not enabled in this release, and a final versioned agreement will be published before launch. What runs today is a single server-side simulated free_demo account per user, funded once with 100,000 virtual DAI and priced from live Open Oracle prices, with no deposits, withdrawals, refills or resets. Demo profit is not money owed to the trader, and trading the demo does not establish eligibility for a funded account. Every figure in this path is a published term of record."
  ],
  [
    "وضعیت اوپن‌فاند: فعال‌سازیِ خرید، حساب فاندشده و برداشت در این نسخه فعال نیست و پیش از عرضه، قراردادِ نهاییِ نسخه‌دار منتشر خواهد شد. آنچه امروز کار می‌کند یک حسابِ شبیه‌سازی‌شدهٔ free_demo در سمت سرور است، به ازای هر کاربر یکی، یک‌بار با ۱۰۰٬۰۰۰ دای مجازی تأمین شده و از قیمت زندهٔ Open Oracle قیمت‌گذاری می‌شود؛ بدون واریز، برداشت، شارژِ مجدد یا بازنشانی. سودِ دمو پولی نیست که به معامله‌گر بدهکار باشند، و معاملهٔ دمو واجدِ شرایط شدن برای حساب فاندشده را اثبات نمی‌کند. هر عددی در این مسیر، شرطِ منتشرشده و مرجع است.",
    "وضعیت اوپن‌فاند: خریدِ چلنج باز است، برداشتِ حساب فاندشده در این نسخه فعال نیست و پیش از عرضه، قراردادِ نهاییِ نسخه‌دار منتشر خواهد شد. آنچه امروز کار می‌کند یک حسابِ شبیه‌سازی‌شدهٔ free_demo در سمت سرور است، به ازای هر کاربر یکی، یک‌بار با ۱۰۰٬۰۰۰ دای مجازی تأمین شده و از قیمت زندهٔ Open Oracle قیمت‌گذاری می‌شود؛ بدون واریز، برداشت، شارژِ مجدد یا بازنشانی. سودِ دمو پولی نیست که به معامله‌گر بدهکار باشند، و معاملهٔ دمو واجدِ شرایط شدن برای حساب فاندشده را اثبات نمی‌کند. هر عددی در این مسیر، شرطِ منتشرشده و مرجع است."
  ],
  [
    "All four structures above are published terms of record for Openfund; purchase activation, funded accounts and payouts are not enabled in this release, so nothing here is purchasable or enforced today. Independent review of the product is planned and not yet performed. News-trading and weekend rules for funded stages, a scaling plan and the reset and appeal process are not finalized.",
    "All four structures above are published terms of record for Openfund; challenge purchases are open, while funded-account payouts are not enabled in this release. Independent review of the product is planned and not yet performed. News-trading and weekend rules for funded stages, a scaling plan and the reset and appeal process are not finalized."
  ],
  [
    "همهٔ ساختارهایِ بالا شرایطِ منتشرشده و مرجعِ اوپن‌فاند است؛ فعال‌سازیِ خرید، حساب فاندشده و برداشت در این نسخه فعال نیست، پس هیچ‌یک از این‌ها امروز قابلِ خرید یا قابلِ اجرا نیست. بررسیِ مستقلِ محصول در برنامه است و هنوز انجام نشده. قواعدِ معاملهٔ خبری و آخرِ هفته برای مرحلهٔ فاندشده، طرحِ scaling و فرایندِ بازنشانی و اعتراض نهایی نشده‌اند.",
    "همهٔ ساختارهایِ بالا شرایطِ منتشرشده و مرجعِ اوپن‌فاند است؛ خریدِ چلنج باز است، اما برداشتِ حساب فاندشده در این نسخه فعال نیست. بررسیِ مستقلِ محصول در برنامه است و هنوز انجام نشده. قواعدِ معاملهٔ خبری و آخرِ هفته برای مرحلهٔ فاندشده، طرحِ scaling و فرایندِ بازنشانی و اعتراض نهایی نشده‌اند."
  ],
  [
    "Where the document is silent, this path says so. Nothing here is a contract: purchase activation, funded accounts and payouts are not enabled in this release, and a final versioned agreement will be published before launch. Identity is one wallet to one identity, and a wallet can hold more than one challenge record; Openfund runs no KYC.",
    "Where the document is silent, this path says so. Nothing here is a contract: a final versioned agreement will be published before launch. Challenge purchases are open, and funded-account payouts are not enabled in this release. Identity is one wallet to one identity, and a wallet can hold more than one challenge record; Openfund runs no KYC."
  ],
  [
    "هر جا سند ساکت است، این مسیر همان را می‌گوید. هیچ‌چیز اینجا قرارداد نیست: فعال‌سازیِ خرید، حساب فاندشده و برداشت در این نسخه فعال نیست و پیش از عرضه قراردادِ نهاییِ نسخه‌دار منتشر خواهد شد. هویت یعنی یک کیف پول و یک هویت، و یک کیف پول می‌تواند چند سابقهٔ چلنج داشته باشد؛ اوپن‌فاند احرازِ هویت (KYC) ندارد.",
    "هر جا سند ساکت است، این مسیر همان را می‌گوید. هیچ‌چیز اینجا قرارداد نیست: پیش از عرضه قراردادِ نهاییِ نسخه‌دار منتشر خواهد شد. خریدِ چلنج باز است و برداشتِ حساب فاندشده در این نسخه فعال نیست. هویت یعنی یک کیف پول و یک هویت، و یک کیف پول می‌تواند چند سابقهٔ چلنج داشته باشد؛ اوپن‌فاند احرازِ هویت (KYC) ندارد."
  ],
  [
    "Nothing in this lesson is active in the current release: purchase activation, funded accounts and payouts are not enabled, and a final versioned agreement will be published before launch. The payout rails, payout fees, taxes and the settlement currency and network are not finalized. What is described here is the published terms of record - conditions you can plan against, not money you can request. The Free Trial pays nothing and never converts into a funded account.",
    "Nothing in this lesson is active in the current release: challenge purchases are open, but funded-account payouts are not enabled, and a final versioned agreement will be published before launch. The payout rails, payout fees, taxes and the settlement currency and network are not finalized. What is described here is the published terms of record - conditions you can plan against, not money you can request. The Free Trial pays nothing and never converts into a funded account."
  ],
  [
    "هیچ‌چیز در این درس در نسخهٔ فعلی فعال نیست: فعال‌سازیِ خرید، حساب فاندشده و برداشت فعال نیستند و پیش از عرضه قراردادِ نهاییِ نسخه‌دار منتشر خواهد شد. مسیرهایِ برداشت، کارمزدِ برداشت، مالیات و ارز و شبکهٔ تسویه نهایی نشده‌اند. آنچه اینجا آمده شرایطِ منتشرشده و مرجع است — شرایطی که می‌توانی بر مبنای‌شان برنامه بریزی، نه پولی که بتوانی درخواست کنی. تستِ رایگان هیچ پرداختی ندارد و هرگز به حساب فاندشده تبدیل نمی‌شود.",
    "هیچ‌چیز در این درس در نسخهٔ فعلی فعال نیست: خریدِ چلنج باز است، اما برداشتِ حساب فاندشده فعال نیست و پیش از عرضه قراردادِ نهاییِ نسخه‌دار منتشر خواهد شد. مسیرهایِ برداشت، کارمزدِ برداشت، مالیات و ارز و شبکهٔ تسویه نهایی نشده‌اند. آنچه اینجا آمده شرایطِ منتشرشده و مرجع است — شرایطی که می‌توانی بر مبنای‌شان برنامه بریزی، نه پولی که بتوانی درخواست کنی. تستِ رایگان هیچ پرداختی ندارد و هرگز به حساب فاندشده تبدیل نمی‌شود."
  ],
  [
    "Openfund context: a checklist is most valuable where the account has hard boundaries. On the simulated Prop Trading demo a daily loss is measured against the higher of the day-start balance or day-start equity and resets at 00:00 UTC+3, and touching a limit is a breach - so writing the size and the stop before the order is how you keep a single decision from reaching that line. A checklist and journal are process, not a shortcut: purchase activation, funded accounts and payouts are not enabled in this release, and nothing here is investment advice or a promise that discipline produces profit or passes an evaluation.",
    "Openfund context: a checklist is most valuable where the account has hard boundaries. On the simulated Prop Trading demo a daily loss is measured against the higher of the day-start balance or day-start equity and resets at 00:00 UTC+3, and touching a limit is a breach - so writing the size and the stop before the order is how you keep a single decision from reaching that line. A checklist and journal are process, not a shortcut: challenge purchases are open, but funded-account payouts are not enabled in this release, and nothing here is investment advice or a promise that discipline produces profit or passes an evaluation."
  ],
  [
    "زمینهٔ اوپن‌فاند: چک‌لیست آن‌جا بیشترین ارزش را دارد که حساب مرزهای سخت دارد. در دموی شبیه‌سازی‌شدهٔ معامله‌گری پراپ، ضررِ روزانه با بزرگ‌ترِ موجودی یا ارزش خالصِ ابتدای روز سنجیده می‌شود و ساعت ۰۰:۰۰ (UTC+3) بازنشانی می‌گردد، و یک بار لمسِ سقف نقض است — پس نوشتنِ اندازه و حد ضرر پیش از سفارش، راهِ این است که یک تصمیمِ تنها به آن خط نرسد. چک‌لیست و ژورنال فرآیندند، نه میان‌بر: فعال‌سازیِ خرید، حساب فاندشده و برداشت در این نسخه فعال نیست و هیچ‌چیز اینجا توصیهٔ سرمایه‌گذاری یا این وعده نیست که نظم سود می‌سازد یا ارزیابی را قبول می‌کند.",
    "زمینهٔ اوپن‌فاند: چک‌لیست آن‌جا بیشترین ارزش را دارد که حساب مرزهای سخت دارد. در دموی شبیه‌سازی‌شدهٔ معامله‌گری پراپ، ضررِ روزانه با بزرگ‌ترِ موجودی یا ارزش خالصِ ابتدای روز سنجیده می‌شود و ساعت ۰۰:۰۰ (UTC+3) بازنشانی می‌گردد، و یک بار لمسِ سقف نقض است — پس نوشتنِ اندازه و حد ضرر پیش از سفارش، راهِ این است که یک تصمیمِ تنها به آن خط نرسد. چک‌لیست و ژورنال فرآیندند، نه میان‌بر: خریدِ چلنج باز است، اما برداشتِ حساب فاندشده در این نسخه فعال نیست و هیچ‌چیز اینجا توصیهٔ سرمایه‌گذاری یا این وعده نیست که نظم سود می‌سازد یا ارزیابی را قبول می‌کند."
  ],
  [
    "Scope matters. This release is read-only on perpetual markets and cannot execute on-chain, so an automated system here means analysis, monitoring and backtesting over the records, not live orders. The Prop Trading environment is a single server-side simulated demo funded once with 100,000 virtual DAI at live Open Oracle prices, with purchase activation, funded accounts and payouts not enabled. Treat each backtest as a rehearsal, and the CSV journal analyzer and portfolio dashboard - fed by the account records - as tools for measuring a process, not evidence about results.",
    "Scope matters. This release is read-only on perpetual markets and cannot execute on-chain, so an automated system here means analysis, monitoring and backtesting over the records, not live orders. The Prop Trading environment is a single server-side simulated demo funded once with 100,000 virtual DAI at live Open Oracle prices, with challenge purchases open and funded-account payouts not enabled. Treat each backtest as a rehearsal, and the CSV journal analyzer and portfolio dashboard - fed by the account records - as tools for measuring a process, not evidence about results."
  ],
  [
    "دامنه مهم است. در این نسخه معاملهٔ perpetual فقط‌خواندنی است و اجرای آن‌چین فعال نیست، پس سیستمِ خودکار اینجا یعنی تحلیل، پایش و backtest روی سوابق — نه سفارشِ زنده. محیطِ معاملهٔ پراپ یک دموی شبیه‌سازی‌شدهٔ سروری است که یک‌بار با ۱۰۰٬۰۰۰ دای مجازی تأمین و از قیمت زندهٔ Open Oracle قیمت‌گذاری می‌شود، و فعال‌سازیِ خرید، حساب فاندشده و برداشت فعال نیستند. هر backtestی را تمرین بدان، و تحلیل‌گرِ ژورنالِ CSV و داشبوردِ پرتفوی — تغذیه‌شده از سوابقِ حساب — را ابزارِ سنجشِ فرآیند بخوان، نه مدرکِ نتیجه‌ها.",
    "دامنه مهم است. در این نسخه معاملهٔ perpetual فقط‌خواندنی است و اجرای آن‌چین فعال نیست، پس سیستمِ خودکار اینجا یعنی تحلیل، پایش و backtest روی سوابق — نه سفارشِ زنده. محیطِ معاملهٔ پراپ یک دموی شبیه‌سازی‌شدهٔ سروری است که یک‌بار با ۱۰۰٬۰۰۰ دای مجازی تأمین و از قیمت زندهٔ Open Oracle قیمت‌گذاری می‌شود؛ خریدِ چلنج باز است، اما برداشتِ حساب فاندشده فعال نیست. هر backtestی را تمرین بدان، و تحلیل‌گرِ ژورنالِ CSV و داشبوردِ پرتفوی — تغذیه‌شده از سوابقِ حساب — را ابزارِ سنجشِ فرآیند بخوان، نه مدرکِ نتیجه‌ها."
  ],
  [
    "If you trade an evaluation, the stop is not your only boundary. Under the published Openfund terms of record — not purchasable or enforced in this release — the daily loss limit is measured against the higher of day-start balance or day-start equity, resets at 00:00 UTC+3, and touching it once is a breach. Standard: 5% daily (a 3% option) and 10% static total. One-phase: 3% daily (a 2% option) and 12% static total. Instant: a 5% trailing total drawdown that locks at breakeven once the account is 5% in profit. A stop that saves the position but reaches the daily limit still costs you the account.",
    "If you trade an evaluation, the stop is not your only boundary. Under the published Openfund terms of record — challenge purchases are open; funded-account payouts are not enabled in this release — the daily loss limit is measured against the higher of day-start balance or day-start equity, resets at 00:00 UTC+3, and touching it once is a breach. Standard: 5% daily (a 3% option) and 10% static total. One-phase: 3% daily (a 2% option) and 12% static total. Instant: a 5% trailing total drawdown that locks at breakeven once the account is 5% in profit. A stop that saves the position but reaches the daily limit still costs you the account."
  ],
  [
    "اگر در یک ارزیابی معامله می‌کنید، حد ضرر تنها مرزِ شما نیست. طبق شرایط منتشرشده و مرجعِ اوپن‌فاند — که در این نسخه قابل خرید یا اجرا نیست — سقف ضرر روزانه با بزرگ‌ترِ موجودی یا ارزش خالصِ ابتدای روز سنجیده می‌شود، ساعت ۰۰:۰۰ (UTC+3) بازنشانی می‌شود و یک بار لمسِ آن نقض است. «استاندارد»: روزانه ۵٪ (با گزینهٔ ۳٪) و سقف کل ۱۰٪ ثابت. «تک‌مرحله‌ای»: روزانه ۳٪ (یا ۲٪) و سقف کل ۱۲٪ ثابت. «آنی»: دراودان کل ۵٪ شناور که وقتی حساب ۵٪ سود کرد در نقطهٔ سربه‌سر قفل می‌شود. حد ضرری که پوزیشن را نجات دهد اما شما را به سقف روزانه برساند، باز هم حساب را از شما گرفته است.",
    "اگر در یک ارزیابی معامله می‌کنید، حد ضرر تنها مرزِ شما نیست. طبق شرایط منتشرشده و مرجعِ اوپن‌فاند — خرید چلنج باز است و برداشت از حساب فاندشده در این نسخه فعال نیست — سقف ضرر روزانه با بزرگ‌ترِ موجودی یا ارزش خالصِ ابتدای روز سنجیده می‌شود، ساعت ۰۰:۰۰ (UTC+3) بازنشانی می‌شود و یک بار لمسِ آن نقض است. «استاندارد»: روزانه ۵٪ (با گزینهٔ ۳٪) و سقف کل ۱۰٪ ثابت. «تک‌مرحله‌ای»: روزانه ۳٪ (یا ۲٪) و سقف کل ۱۲٪ ثابت. «آنی»: دراودان کل ۵٪ شناور که وقتی حساب ۵٪ سود کرد در نقطهٔ سربه‌سر قفل می‌شود. حد ضرری که پوزیشن را نجات دهد اما شما را به سقف روزانه برساند، باز هم حساب را از شما گرفته است."
  ],
  [
    "A consistency rule caps the share of total profit that a single best day may account for, so a result cannot rest on one lucky spike. It is usually written as a percentage: if the cap were 35%, no day could exceed 35% of cumulative profit. The exact percentage differs by firm and by plan; Openfund publishes its own challenge conditions on its rulebook page, and paid activation, funded accounts and payouts are not enabled in this release.",
    "A consistency rule caps the share of total profit that a single best day may account for, so a result cannot rest on one lucky spike. It is usually written as a percentage: if the cap were 35%, no day could exceed 35% of cumulative profit. The exact percentage differs by firm and by plan; Openfund publishes its own challenge conditions on its rulebook page; challenge purchases are open, and funded-account payouts are not enabled in this release."
  ],
  [
    "قانون تداوم سهمِ بزرگ‌ترین روزِ سود را از مجموعِ سود محدود می‌کند تا نتیجه به یک اوجِ خوش‌یام وابسته نشود. این قانون معمولاً درصدی بیان می‌شود: اگر سقف ۳۵٪ باشد، هیچ روزی نباید از ۳۵٪ سودِ انباشته بیشتر شود. این درصد بر اساس شرکت و پلن فرق می‌کند؛ اوپن‌فاند شرایطِ چلنجِ خودش را در صفحهٔ قوانین منتشر می‌کند و فعال‌سازیِ پولی، حساب فاندشده و برداشت در این نسخه فعال نیستند.",
    "قانون تداوم سهمِ بزرگ‌ترین روزِ سود را از مجموعِ سود محدود می‌کند تا نتیجه به یک اوجِ خوش‌یام وابسته نشود. این قانون معمولاً درصدی بیان می‌شود: اگر سقف ۳۵٪ باشد، هیچ روزی نباید از ۳۵٪ سودِ انباشته بیشتر شود. این درصد بر اساس شرکت و پلن فرق می‌کند؛ اوپن‌فاند شرایطِ چلنجِ خودش را در صفحهٔ قوانین منتشر می‌کند؛ خریدِ چلنج باز است و برداشتِ حساب فاندشده در این نسخه فعال نیست."
  ],
  [
    "Purchase activation, funded accounts and payouts are not enabled in this release.",
    "Challenge purchases are open; funded-account payouts are not enabled in this release."
  ],
  [
    "فعال‌سازی خرید، حساب فاندشده و برداشت در این نسخه فعال نیست.",
    "خرید چلنج باز است؛ برداشت از حساب فاندشده در این نسخه فعال نیست."
  ],
  [
    "Pick the model that fits and read its terms in full. Purchase activation is not available in this release; until then, connect a wallet and request the 14-day Free Trial from the Prop dashboard to rehearse the challenge path under its real rules.",
    "Pick the model that fits and read its terms in full; challenge purchases are open. You can also connect a wallet and request the 14-day Free Trial from the Prop dashboard to rehearse the challenge path under its real rules."
  ],
  [
    "مدل مناسب را انتخاب کن و شرایطش را کامل بخوان. فعال‌سازی خرید در این نسخه فراهم نیست؛ تا آن زمان می‌توانی کیف پول را وصل کنی و از داشبورد Prop تست رایگان ۱۴ روزه بگیری تا مسیر چلنج را با قواعد واقعی‌اش تمرین کنی.",
    "مدل مناسب را انتخاب کن و شرایطش را کامل بخوان؛ خرید چلنج باز است. همچنین می‌توانی کیف پول را وصل کنی و از داشبورد Prop تست رایگان ۱۴ روزه بگیری تا مسیر چلنج را با قواعد واقعی‌اش تمرین کنی."
  ],
  [
    "Four published models: Standard (two phases), One-phase (a single target), Instant (no evaluation, funded stage from day one) and a 14-day Free Trial that rehearses Standard rules. These are the terms of record; purchasing them is not enabled in this release.",
    "Four published models: Standard (two phases), One-phase (a single target), Instant (no evaluation, funded stage from day one) and a 14-day Free Trial that rehearses Standard rules. These are the terms of record, and challenge purchases are open."
  ],
  [
    "چهار مدلِ منتشرشده: استاندارد (دومرحله‌ای)، تک‌مرحله‌ای (یک هدف)، آنی (بدون ارزیابی، از روز اول در مرحلهٔ فاندشده) و تست رایگان ۱۴روزه که قواعد استاندارد را تمرین می‌کند. این‌ها شرایطِ مرجع‌اند؛ خرید آن‌ها در این نسخه فعال نیست.",
    "چهار مدلِ منتشرشده: استاندارد (دومرحله‌ای)، تک‌مرحله‌ای (یک هدف)، آنی (بدون ارزیابی، از روز اول در مرحلهٔ فاندشده) و تست رایگان ۱۴روزه که قواعد استاندارد را تمرین می‌کند. این‌ها شرایطِ مرجع‌اند و خرید چلنج‌ها باز است."
  ],
  [
    "Purchase activation is not enabled in this release, so there is no checkout to use and we do not publish payment methods. Until it is live, connect a wallet and use the simulated demo. Final commercial terms will be published with the versioned agreement before launch.",
    "Challenge purchases are open: choose a challenge and an account size, then complete checkout; the challenge activates after the payment is verified. Final commercial terms will be published with the versioned agreement before launch."
  ],
  [
    "فعال‌سازی خرید در این نسخه فعال نیست؛ بنابراین درگاه خریدی وجود ندارد و روش پرداختی منتشر نمی‌کنیم. تا زمان فعال شدن، کیف پول را وصل کن و از دموی شبیه‌سازی‌شده استفاده کن. شرایط نهاییِ تجاری پیش از عرضه، همراه قرارداد نسخه‌دار منتشر خواهد شد.",
    "خرید چلنج باز است: چلنج و اندازهٔ حساب را انتخاب کن و پرداخت را کامل کن؛ پس از تأیید پرداخت، چلنج فعال می‌شود. شرایط نهاییِ تجاری پیش از عرضه، همراه قرارداد نسخه‌دار منتشر خواهد شد."
  ],
  [
    "The Transparency page uses a separate, explicitly labelled sample dataset to demonstrate a future reporting interface. It is not live reserves, verified performance or an audit. Public verification and independent review remain planned.",
    "The Transparency page publishes sales, challenge outcomes, trader payouts, the treasury wallet, financial obligations and verified expenses, computed from Openfund records and the public chain. It is not an audit; independent review remains planned."
  ],
  [
    "صفحهٔ شفافیت برای نمایش رابط گزارش‌دهی آینده، مجموعه‌دادهٔ مستقل و صریحاً نمونه به کار می‌برد. این داده، ذخایر زنده، عملکرد راستی‌آزمایی‌شده یا حسابرسی نیست. راستی‌آزمایی عمومی و بررسی مستقل همچنان در برنامه است.",
    "صفحهٔ شفافیت فروش، نتیجهٔ چالش‌ها، پرداخت به معامله‌گران، کیف پول خزانه، تعهدات مالی و هزینه‌های تأییدشده را منتشر می‌کند که از سوابق اوپن‌فاند و زنجیرهٔ عمومی محاسبه می‌شوند. این صفحه حسابرسی نیست؛ بررسی مستقل همچنان در برنامه است."
  ]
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
