/* ============================================================
   OPENFUND TERMINAL — UI layer
   Vela chart (LuxAlgo) + verified Gains Network market data
   + simulated demo trading engine on real marks.
   ============================================================ */
(function(){
'use strict';
const { fmt, L, PriceBoard, TradingProvider, WalletProvider, FEE_RATE } = window.OpenfundTerminal;
const G = window.OpenfundGains;

/* ---------- app state ---------- */
const board = new PriceBoard();
const wp = new WalletProvider();
let tp = null; /* created after board boot */

const S = {
  marketId: 'BTC/USD',
  tf: '1m',
  side: 'long',
  otype: 'market',
  leverage: 5,
  grouping: 1,
  dense: false,
  favorites: new Set(),
  btTab: 'positions',
  ddCategory: 'crypto',
  flashOn: true,
  stats: null
};
/* Prop ticket sizing mode: 'collateral' | 'quantity' | 'lots' */
const SZ = { mode: 'collateral' };
const $ = id => document.getElementById(id);
let meta = () => board.getMeta(S.marketId);
let mark = () => board.getMark(S.marketId);
let dp = () => (meta() ? Number(meta().pricePrecision) : 2);
let unit = () => (meta() ? meta().base : '');

/* ============================================================
   ICONS — deterministic initial badges (488 real markets)
   ============================================================ */
const CAT_COLOR = { crypto: '#2f7d5c', forex: '#3D6BE8', stocks: '#8a5cf6', indices: '#B08D3E', commodities: '#c96a1d' };
function iconHTML(symbol){
  /* the market's own logo (react-boot.js __ofSymbolLogo, the Open Chart
     table); a currency pair shows its base flag. Else a lettered disc. */
  const logo = (() => { try { return window.__ofSymbolLogo?.(symbol); } catch(e){ return null; } })();
  if (logo) return `<img class="mkt-logo" src="${esc(String(logo).split('#')[0])}" alt="" width="18" height="18" loading="lazy" decoding="async">`;
  const m = board.getMeta(symbol);
  const base = m ? m.base : symbol.split('/')[0];
  const cat = m ? m.group : 'crypto';
  const letter = (base[0] || '?').toUpperCase();
  return `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="${CAT_COLOR[cat] || '#2f7d5c'}"/><text x="12" y="16.5" text-anchor="middle" font-size="11" font-weight="700" fill="#fff" font-family="Ubuntu,sans-serif">${letter}</text></svg>`;
}

/* ============================================================
   I18N — FA (default, RTL) / EN. Trading terms stay English
   in FA; financial numbers stay Latin LTR.
   ============================================================ */
const I18N = {
  en: {},
  fa: {
    'nav.trade': 'معامله', 'nav.markets': 'بازارها', 'nav.portfolio': 'پرتفوی', 'nav.more': 'بیشتر',
    'nav.notifications': 'اطلاع‌رسانی‌ها',
    'st.last': 'آخرین', 'st.oracle': 'اندیس', 'st.change': 'تغییر ۲۴ساعته',
    'st.high': 'سقف ۲۴ساعته', 'st.low': 'کف ۲۴ساعته',
    'st.vol': 'حجم ۲۴ساعته', 'st.oi': 'موقعیت‌های باز', 'st.funding': 'فاندینگ ۱ساعته', 'st.lev': 'حداکثر اهرم',
    'dd.searchPh': 'جست‌وجوی بازار…', 'dd.market': 'بازار', 'dd.price': 'قیمت', 'dd.24h': '۲۴ساعته',
    'dd.noMatch': 'بازاری با این عبارت پیدا نشد.',
    'dd.funding': 'فاندینگ', 'dd.oil': 'OI لانگ', 'dd.ois': 'OI شورت', 'dd.hol': 'هولدینگ لانگ', 'dd.hos': 'هولدینگ شورت', 'dd.closed': 'بسته',
    'dd.foot': 'بازارها و قیمت‌ها از Open Oracle · بازارهای بسته فقط قابل مشاهده‌اند',
    'cat.crypto': 'رمزارز', 'cat.forex': 'فارکس', 'cat.stocks': 'سهام', 'cat.indices': 'شاخص', 'cat.commodity': 'کالا',
    'book.tab': 'اوردربوک', 'book.tradesTab': 'تریدها', 'book.communityTab': 'اخبار جامعه',
    'book.grouping': 'گروه‌بندی قیمت', 'book.compact': 'فشرده', 'book.simulated': 'شبیه‌سازی‌شده',
    'book.price': 'قیمت', 'book.size': 'اندازه', 'book.total': 'جمع', 'book.time': 'زمان',
    'book.note': 'دفتر سفارش مجازی Open Oracle — نقدینگی شبیه‌سازی‌شده بر پایهٔ مخزن؛ سفارش ثابتی در دفتر نیست.',
    'book.spread': 'اسپرد',
    'trades.note': 'معاملات اجراشده از Open Oracle · اندازه به USD',
    'ac.equity': 'ارزش حساب', 'ac.available': 'قابل استفاده', 'ac.margin': 'مارژین در استفاده',
    'ac.unrealized': 'سود/زیان شناور', 'ac.positions': 'موقعیت‌ها', 'ac.orders': 'سفارش‌ها',
    'ac.mode': 'حالت', 'ac.modeVal': 'Cross · شبیه‌سازی‌شده', 'ac.title': 'خلاصه حساب',
    /* Quick Trade (Chart tab) */
    "qt.aria": "معامله سریع",
    "qt.buy": "خرید",
    "qt.sell": "فروش",
    "qt.amount": "مبلغ (USD)",
    "qt.longTitle": "خرید / Long",
    "qt.shortTitle": "فروش / Short",
    "qt.submitLong": "ثبت خرید / Long",
    "qt.submitShort": "ثبت فروش / Short",
    "qt.sending": "در حال ارسال…",
    "qt.mark": "مارک",
    "qt.stale": "قدیمی",
    "qt.noPrice": "قیمت زنده در دسترس نیست.",
    "qt.invalid": "مبلغ معتبر وارد کنید.",
    "qt.close": "بستن پنل سفارش",
    "qt.note": "قیمت مارک صرفاً راهنماست؛ قیمت اجرا را موتور اجرا تعیین می‌کند.",
    'lev': 'اهرم',
    'of.price': 'قیمت تریگر / لیمیت <em>USD</em>', 'of.collateral': 'کولترال / وثیقه <em>USD</em>', 'of.priceTh': 'تریگر / لیمیت',
    'of.size': 'اندازه', 'of.notional': 'نوشنال',
    'sz.collateral': 'کولترال / وثیقه', 'sz.collateralShort': 'کولترال / وثیقه', 'sz.quantity': 'اندازه نماد', 'sz.lots': 'لاتیج',
    'sz.qtyLabel': 'اندازه نماد', 'sz.lotsLabel': 'لاتیج', 'pos.entry': 'نقطه ورود',
    'ctab.funding': 'فاندینگ', 'ctab.details': 'جزئیات', 'fund.loading': 'در حال بارگذاری دادهٔ بازار…', 'fund.unavailable': 'دادهٔ بازار در دسترس نیست.', 'fund.retry': 'تلاش دوباره', 'fund.long': 'لانگ', 'fund.short': 'شورت', 'fund.borrowing': 'نرخ قرض', 'fund.perHour': 'در ساعت', 'fund.perYear': 'سالانه', 'fund.oi': 'موقعیت‌های باز', 'fund.skew': 'عدم توازن', 'fund.longs': 'لانگ‌ها', 'fund.shorts': 'شورت‌ها', 'fund.range': 'بازهٔ زمانی', 'fund.interval': 'فاصلهٔ نمونه', 'fund.series': 'سمت', 'fund.annualized': 'سالانه‌شده', 'fund.r1d': '۱ روز', 'fund.r1w': '۱ هفته', 'fund.r1m': '۱ ماه', 'fund.r3m': '۳ ماه', 'fund.availableFrom': 'داده از این تاریخ موجود است:', 'fund.noSamples': 'هنوز نمونه‌ای ثبت نشده است؛ تاریخچه با نخستین نمونهٔ ساعتی آغاز می‌شود.', 'fund.source': 'دادهٔ بازار از Open Oracle', 'fund.sampled': 'تاریخچه هر ساعت توسط اوپن‌فاند نمونه‌برداری می‌شود', 'fund.chart': 'نمودار نرخ فاندینگ', 'det.spec': 'مشخصات بازار در Open Oracle', 'det.limits': 'محدودیت‌های حساب اوپن‌فاند شما', 'det.market': 'بازار', 'det.status': 'وضعیت', 'det.open': 'باز', 'det.closed': 'بسته', 'det.minLev': 'کمترین اهرم', 'det.maxLev': 'بیشترین اهرم', 'det.minCollateral': 'کمترین وثیقه', 'det.minPosition': 'کمترین اندازهٔ پوزیشن', 'det.openFee': 'کارمزد باز کردن', 'det.closeFee': 'کارمزد بستن', 'det.spread': 'اسپرد', 'det.collaterals': 'وثیقه‌های پذیرفته', 'det.margin': 'حالت مارجین', 'det.isolated': 'ایزوله', 'det.cross': 'کراس', 'det.propMax': 'سقف اهرم سیاست پراپ', 'det.effective': 'بیشترین اهرم مجاز', 'det.ofSpread': 'اسپرد اوپن‌فاند', 'det.ofSlippage': 'لغزش قیمت (اسلیپیج)', 'det.ofStops': 'حد ضرر و حد سود', 'det.ofStopsValue': 'اجرا دقیقاً در سطح شما', 'det.guarantee': 'تضمین اجرا در همهٔ حساب‌های اوپن‌فاند، حتی هنگام انتشار اخبار.', 'det.planNote': 'پلن چلنج شما می‌تواند سقف پایین‌تری داشته باشد؛ همیشه سخت‌گیرانه‌ترین محدودیت اعمال می‌شود.', 'det.perpNote': 'حساب‌های پرپچوال از محدودیت‌های بازار اعلام‌شده در Open Oracle پیروی می‌کنند.', 'fav.strip': 'علاقه‌مندی‌ها', 'fav.empty': 'با ☆ نمادها را به علاقه‌مندی‌ها اضافه کنید',
    'ctab.chart': 'نمودار', 'ctab.news': 'اخبار و اطلاعات',
    'fav.add': 'افزودن به فهرست پیگیری', 'fav.remove': 'حذف از فهرست پیگیری',
    'mtab.label': 'تب‌های نمودار', 'mtab.new': 'تب نمودار جدید', 'mtab.close': 'بستن',
    'of.sl': 'استاپ‌لاس <em>USD · اختیاری</em>', 'of.tp': 'تیک‌پرافیت <em>USD · اختیاری</em>',
    'rk.entry': 'نقطه ورود تخمینی', 'rk.oracle': 'قیمت اندیس', 'rk.liq': 'لیکوییدیشن تخمینی',
    'rk.margin': 'مارجین تخمینی', 'rk.fee': 'کارمزد تخمینی (اوپن)', 'rk.impact': 'اثر قیمت',
    'rk.impactVal': '—', 'rk.maxloss': 'برآورد سود و زیان در SL',
    'submit.long': 'بررسی سفارش — لانگ', 'submit.short': 'بررسی سفارش — شورت',
    'side.long': 'لانگ', 'side.short': 'شورت',
    'ot.market': 'مارکت', 'ot.limit': 'لیمیت', 'ot.stop': 'استاپ',
    'demoBanner': 'حالت دمو — هیچ سفارش واقعی ثبت نمی‌شود',
    'bt.positions': 'موقعیت‌ها', 'bt.orders': 'سفارش‌های باز', 'bt.history': 'تاریخچهٔ سفارش‌ها',
    'bt.fills': 'فیلز', 'bt.funding': 'فاندینگ',
    'th.entry': 'نقطه ورود', 'th.mark': 'مارک', 'th.liq': 'لیکوییدیشن', 'th.sltp': 'استاپ‌لاس / تیک‌پرافیت', 'th.collateral': 'کولترال', 'th.unrealized': 'سود/زیان شناور',
    'bt.empty': 'فعالیتی در این حساب شبیه‌سازی‌شده ثبت نشده است.',
    'bt.loadDemo': 'بارگذاری سناریوی دمو',
    'bt.hint': 'دو موقعیت، یک سفارش Limit در انتظار و تاریخچه می‌سازد تا ترمینال را کاوش کنی.',
    'th.market': 'بازار', 'th.side': 'سمت', 'th.size': 'اندازه', 'th.lev': 'اهرم',
    'th.actions': 'عملیات', 'th.type': 'نوع', 'th.status': 'وضعیت', 'th.created': 'زمان ایجاد',
    'th.price': 'قیمت', 'th.result': 'نتیجه', 'th.time': 'زمان', 'th.payment': 'پرداخت', 'th.fee':'کارمزد', 'th.role':'نقش', 'th.rate':'نرخ (۱ ساعت)',
    'dlg.review': 'بررسی سفارش', 'dlg.cancel': 'لغو', 'dlg.confirm': 'تأیید',
    'dlg.confirmOrder': 'تأیید سفارش شبیه‌سازی‌شده', 'dlg.save': 'ذخیره', 'dlg.close': 'بستن',
    'rv.market': 'بازار', 'rv.dir': 'جهت', 'rv.otype': 'نوع سفارش', 'rv.lev': 'اهرم',
    'rv.size': 'اندازه', 'rv.notional': 'Notional', 'rv.collateral': 'Collateral',
    'rv.entry': 'نقطه ورود تخمینی', 'rv.oracle': 'اندیس', 'rv.liq': 'لیکوییدیشن تخمینی',
    'rv.fee': 'کارمزد تخمینی (open)', 'rv.sl': 'Stop Loss', 'rv.tp': 'Take Profit',
    'rv.equityAfter': 'ارزش حساب پس از سفارش', 'rv.exec': 'شبیه‌سازی‌شده — موتور محلی',
    'rv.side.long': 'لانگ', 'rv.side.short': 'شورت',
    'cf.close': 'بستن موقعیت', 'cf.closeTxt': 'این موقعیت شبیه‌سازی‌شده در قیمت Mark فعلی بسته شود؟ سود/زیان شناور و کارمزد بستن اعمال می‌شود.',
    'cf.cancel': 'لغو سفارش', 'cf.cancelTxt': 'این سفارش شبیه‌سازی‌شدهٔ در انتظار حذف شود؟',
    'cf.detail': 'جزئیات موقعیت', 'sltp.title': 'مدیریت سود و ضرر',
    'pos.details': ['موقعیت', 'بازار', 'جهت', 'اندازه', 'نقطه ورود', 'قیمت مارک', 'اهرم', 'کولترال', 'لیکوییدیشن تخمینی', 'سود/زیان شناور', 'استاپ‌لاس / تیک‌پرافیت', 'زمان باز شدن', 'کارمزد باز شدن'],
    'act.close': 'بستن', 'act.sltp': 'SL/TP', 'act.details': 'جزئیات', 'act.cancel': 'لغو',
    'act.share': 'اشتراک‌گذاری',
    'act.chain': 'مشاهدهٔ این معامله در Arbiscan', 'act.chainPending': 'ثبت این معامله روی بلاکچین در صف است', 'act.chainFailed': 'ثبت این معامله روی بلاکچین ناموفق بود',
    'share.title': 'اشتراک‌گذاری سود و زیان', 'share.download': 'دانلود PNG', 'share.native': 'اشتراک‌گذاری', 'share.close': 'بستن',
    'share.unrealized': 'سود/زیان شناور', 'share.realized': 'سود/زیان تحقق‌یافته',
    'share.entry': 'قیمت ورود', 'share.mark': 'قیمت فعلی', 'share.exit': 'قیمت بسته شدن', 'share.size': 'اندازه',
    'share.opened': 'زمان باز شدن', 'share.closedAt': 'زمان بسته شدن',
    'share.open': 'باز', 'share.closed': 'بسته‌شده', 'share.buy': 'خرید', 'share.sell': 'فروش',
    'share.live': 'قیمت زنده', 'share.stale': 'قیمت با تأخیر', 'share.gone': 'پوزیشن دیگر باز نیست',
    'share.liveNote': 'سود و زیان این پوزیشن باز با دادهٔ زندهٔ حساب به‌روز می‌شود.', 'share.finalNote': 'نتیجهٔ نهایی ثبت‌شده برای این پوزیشن بسته‌شده.',
    'share.profit': 'سود', 'share.loss': 'زیان', 'share.openAt': 'ورود', 'share.closeAt': 'خروج', 'share.markAt': 'فعلی',
    'share.saved': 'تصویر ذخیره شد.', 'share.failed': 'ساخت تصویر ممکن نشد. دوباره تلاش کنید.', 'share.na': 'نامشخص',
    'tag.pending': 'در انتظار',
    'res.filled': 'انجام‌شده', 'res.cancelled': 'لغو‌شده', 'res.closed-profit': 'بسته با سود', 'res.closed-loss': 'بسته با زیان',
    'res.stop-loss': 'استاپ‌لاس', 'res.take-profit': 'تیک‌پرافیت', 'res.market-close': 'بستن مارکت', 'res.liquidation': 'لیکویید شد',
    'empty.positions': 'موقعیت بازی وجود ندارد. از پنل سفارش یکی باز کن یا سناریوی دمو را بارگذاری کن.',
    'empty.orders': 'سفارش بازی وجود ندارد.',
    'empty.history': 'هنوز تاریخچهٔ سفارشی وجود ندارد.',
    'empty.fills': 'هنوز معامله‌ای انجام نشده است.',
    'empty.funding': 'هنوز پرداخت فاندینگی وجود ندارد — فاندینگ شبیه‌سازی‌شده به موقعیت‌های دمو اعمال می‌شود.',
    'sb.source': 'داده‌ها: Open Oracle',
    'sb.tick': 'قیمت زنده', 'sb.assumptions': 'مفروضات دمو',
    'sb.version': 'ترمینال اوپن‌فاند نسخهٔ ۱٫۰', 'sb.support': 'پشتیبانی',
    'mkt.closed': 'این بازار بسته است — امکان ترید نیست، فقط مشاهدهٔ چارت.',
    'cat.all': 'همه',
    'sb.live': 'زنده', 'sb.reconnecting': 'اتصال مجدد…', 'sb.connecting': 'در حال اتصال…', 'sb.stale': 'قدیمی',
    'asm.title': 'مفروضات دمو',
    'asm.fees': '<b>کارمزد:</b> کمیسیون تابع مدل حساب و ابزار است. مقدار کارمزد در پیش‌نمایش سرور نمایش داده می‌شود.',
    'asm.margin': '<b>Margin:</b> مارجین اولیه = Notional ÷ اهرم. حالت Cross، بدون مارجین جزئی.',
    'asm.liq': '<b>Liquidation:</b> ساده‌شده — Entry × (۱ ∓ (۱/اهرم − ۰٫۵٪ نگهداشت)). صرافی‌های واقعی از نگهداشت پلکانی استفاده می‌کنند.',
    'asm.exec': '<b>اجرا:</b> سفارش Market در قیمت Open Oracle و بدون Slippage انجام می‌شود؛ فقط وقتی منابع قیمت به‌روز و هم‌خوان‌اند. سفارش‌های Limit و Stop با عبور قیمت از قیمت تریگر فعال می‌شوند.',
    'asm.prices': '<b>قیمت‌ها:</b> Open Oracle، سامانهٔ اختصاصی تجمیع و کشف قیمت اوپن‌فاند، از سرورهای ما. قیمت ساختگی نمی‌سازیم.',
    'asm.book': '<b>دفتر سفارش:</b> دفتر مجازی Open Oracle نقدینگی شبیه‌سازی‌شدهٔ مبتنی بر مخزن را نشان می‌دهد، نه سفارش‌های ثابت.',
    'asm.funding': '<b>فاندینگ:</b> نرخ ساعتی واقعی از دادهٔ بازار Open Oracle نمایش داده می‌شود؛ اعمال پرداخت‌ها فقط در سناریوی دمو.',
    'asm.note': 'این قواعد مدل اجرای هیچ سیستم عملیاتی را بازتولید نمی‌کنند.',
    'set.title': 'تنظیمات',
    'set.note': 'ذخیره‌سازی تنظیمات برای فاز بعدی برنامه‌ریزی شده است.',
    'set.tick': 'نمایش قیمت زنده', 'set.flash': 'فلاش قیمت ردیف‌ها', 'set.sound': 'صدای اجرا (غیرفعال)',
    'notif.title': 'اطلاع‌رسانی‌ها',
    'notif.empty': 'هنوز اطلاع‌رسانی‌ای نیست. اجراهای شبیه‌سازی‌شده اینجا نمایش داده می‌شوند.',
    'toast.position': 'موقعیت شبیه‌سازی‌شده باز شد.',
    'toast.order': 'سفارش در انتظارِ شبیه‌سازی‌شده ایجاد شد.',
    'toast.wallet': 'اتصال کیف پول شبیه‌سازی‌شده — فقط دمو.',
    'toast.noPrice': 'قیمت زنده در دسترس نیست.',
    'chart.loading': 'در حال دریافت کندل‌های Open Oracle…',
    'chart.error': 'دریافت کندل ممکن نشد.',
    'chart.retry': 'تلاش دوباره',
    'chart.unavailable': 'چارت در دسترس نیست',
    'chart.msg': 'کتابخانهٔ Vela بارگذاری نشد.',
    'boot.loading': 'در حال اتصال به دادهٔ بازار…',
    'boot.failed': 'دریافت دادهٔ بازار ممکن نشد.',
    'boot.retry': 'تلاش دوباره'
  }
};
const EN = {
  'nav.trade': 'Trade', 'nav.markets': 'Markets', 'nav.portfolio': 'Portfolio', 'nav.more': 'More',
  'nav.notifications': 'Notifications',
  'st.last': 'Last', 'st.oracle': 'Index', 'st.change': '24h Change', 'st.high': '24h High',
  'st.low': '24h Low', 'st.vol': '24h Volume', 'st.oi': 'Open Interest', 'st.funding': 'Funding 1h',
  'st.lev': 'Max Leverage',
  'dd.searchPh': 'Search market…', 'dd.market': 'Market', 'dd.price': 'Price', 'dd.24h': '24h',
  'dd.noMatch': 'No market matches this search.',
  'dd.funding': 'Funding', 'dd.oil': 'OI (L)', 'dd.ois': 'OI (S)', 'dd.hol': 'Holding (L)', 'dd.hos': 'Holding (S)', 'dd.closed': 'CLOSED',
  'dd.foot': 'Markets and prices from Open Oracle · closed markets are view-only',
  'cat.crypto': 'Crypto', 'cat.forex': 'Forex', 'cat.stocks': 'Stocks', 'cat.indices': 'Indices', 'cat.commodity': 'Commodities',
  'book.tab': 'Order Book', 'book.tradesTab': 'Trades', 'book.communityTab': 'Community',
  'book.grouping': 'Grouping', 'book.compact': 'Compact', 'book.simulated': 'simulated',
  'book.price': 'Price', 'book.size': 'Size', 'book.total': 'Total', 'book.time': 'Time',
  'book.note': 'Open Oracle virtual order book — vault-based simulated liquidity; no resting orders.',
  'book.spread': 'spread',
  'trades.note': 'Executed trades from Open Oracle · size in USD',
  'ac.equity': 'Equity', 'ac.available': 'Available', 'ac.margin': 'Margin used',
  'ac.unrealized': 'Unrealized', 'ac.positions': 'Positions', 'ac.orders': 'Orders',
  'ac.mode': 'Mode', 'ac.modeVal': 'Cross · Simulated', 'ac.title': 'Account summary',
  /* Quick Trade (Chart tab); ar/ru/zh-CN live in terminal-locales.js */
  "qt.aria": "Quick trade",
  "qt.buy": "Buy",
  "qt.sell": "Sell",
  "qt.amount": "Amount (USD)",
  "qt.longTitle": "Buy / Long",
  "qt.shortTitle": "Sell / Short",
  "qt.submitLong": "Place Buy / Long",
  "qt.submitShort": "Place Sell / Short",
  "qt.sending": "Sending…",
  "qt.mark": "mark",
  "qt.stale": "stale",
  "qt.noPrice": "Live price unavailable.",
  "qt.invalid": "Enter a valid amount.",
  "qt.close": "Close order panel",
  "qt.note": "Indicative mark price. The fill price is set by the execution engine.",
  'lev': 'Leverage',
  'of.price': 'Trigger / Limit price <em>USD</em>', 'of.collateral': 'Collateral <em>USD</em>',
  'of.size': 'Size', 'of.notional': 'Notional',
  'sz.collateral': 'Collateral', 'sz.collateralShort': 'Collateral', 'sz.quantity': 'Quantity', 'sz.lots': 'Lotage',
  'sz.qtyLabel': 'Quantity', 'sz.lotsLabel': 'Lotage', 'pos.entry': 'Entry Price',
  'ctab.funding': 'Funding', 'ctab.details': 'Details', 'fund.loading': 'Loading market data…', 'fund.unavailable': 'Market data is unavailable.', 'fund.retry': 'Try again', 'fund.long': 'Long', 'fund.short': 'Short', 'fund.borrowing': 'Borrowing', 'fund.perHour': 'per hour', 'fund.perYear': 'per year', 'fund.oi': 'Open interest', 'fund.skew': 'Skew', 'fund.longs': 'Longs', 'fund.shorts': 'Shorts', 'fund.range': 'Range', 'fund.interval': 'Interval', 'fund.series': 'Side', 'fund.annualized': 'Annualized', 'fund.r1d': '1D', 'fund.r1w': '1W', 'fund.r1m': '1M', 'fund.r3m': '3M', 'fund.availableFrom': 'Data available from', 'fund.noSamples': 'No samples yet: the history starts with the first hourly sample.', 'fund.source': 'Market data from Open Oracle', 'fund.sampled': 'history sampled hourly by Openfund', 'fund.chart': 'Funding rate chart', 'det.spec': 'Open Oracle market specification', 'det.limits': 'Your Openfund account limits', 'det.market': 'Market', 'det.status': 'Status', 'det.open': 'Open', 'det.closed': 'Closed', 'det.minLev': 'Minimum leverage', 'det.maxLev': 'Maximum leverage', 'det.minCollateral': 'Minimum collateral', 'det.minPosition': 'Minimum position size', 'det.openFee': 'Opening fee', 'det.closeFee': 'Closing fee', 'det.spread': 'Spread', 'det.collaterals': 'Accepted collateral', 'det.margin': 'Margin mode', 'det.isolated': 'Isolated', 'det.cross': 'Cross', 'det.propMax': 'Prop policy leverage cap', 'det.effective': 'Maximum allowed leverage', 'det.ofSpread': 'Openfund spread', 'det.ofSlippage': 'Slippage', 'det.ofStops': 'Stop-loss and take-profit', 'det.ofStopsValue': 'Filled at your level', 'det.guarantee': 'Execution guarantee on every Openfund account, also during news.', 'det.planNote': 'Your challenge plan can set a lower limit; the strictest limit always applies.', 'det.perpNote': 'Perpetual accounts follow the market limits published by Open Oracle.', 'fav.strip': 'Favorites', 'fav.empty': 'Star a market (☆) to pin it here',
  'ctab.chart': 'Chart', 'ctab.news': 'News & info',
  'fav.add': 'Add to watchlist', 'fav.remove': 'Remove from watchlist',
  'mtab.label': 'Chart tabs', 'mtab.new': 'New chart tab', 'mtab.close': 'Close',
  'of.sl': 'Stop Loss <em>USD · optional</em>', 'of.tp': 'Take Profit <em>USD · optional</em>',
  'rk.entry': 'Est. Entry Price', 'rk.oracle': 'Index price', 'rk.liq': 'Est. liquidation',
  'rk.margin': 'Est. margin', 'rk.fee': 'Est. fee (open)', 'rk.impact': 'Price impact',
  'rk.impactVal': 'N/A', 'rk.maxloss': 'Est. PnL at SL',
  'submit.long': 'Review order — Long', 'submit.short': 'Review order — Short',
  'side.long': 'Long', 'side.short': 'Short',
  'ot.market': 'Market', 'ot.limit': 'Limit', 'ot.stop': 'Stop',
  'of.priceTh': 'Trigger / Limit',
  'th.entry': 'Entry Price', 'th.mark': 'Mark', 'th.liq': 'Liq. price', 'th.sltp': 'SL / TP', 'th.collateral': 'Collateral', 'th.unrealized': 'Unrealized PnL',
  'mkt.closed': 'This market is closed — viewing only, no trading.',
  'cat.all': 'All',
  'demoBanner': 'Demo Mode — No Real Orders Are Submitted',
  'bt.positions': 'Positions', 'bt.orders': 'Open Orders', 'bt.history': 'Order History',
  'bt.fills': 'Fills', 'bt.funding': 'Funding',
  'bt.empty': 'No activity in this simulated account.',
  'bt.loadDemo': 'Load demo scenario',
  'bt.hint': 'Seeds two positions, one pending limit order and history so you can explore the terminal.',
  'th.market': 'Market', 'th.side': 'Side', 'th.size': 'Size', 'th.lev': 'Lev',
  'th.actions': 'Actions', 'th.type': 'Type', 'th.status': 'Status', 'th.created': 'Created',
  'th.price': 'Price', 'th.result': 'Result', 'th.time': 'Time', 'th.payment': 'Payment', 'th.fee':'Fee', 'th.role':'Role', 'th.rate':'Rate (1h)',
  'dlg.review': 'Order review', 'dlg.cancel': 'Cancel', 'dlg.confirm': 'Confirm',
  'dlg.confirmOrder': 'Confirm simulated order', 'dlg.save': 'Save', 'dlg.close': 'Close',
  'rv.market': 'Market', 'rv.dir': 'Direction', 'rv.otype': 'Order type', 'rv.lev': 'Leverage',
  'rv.size': 'Size', 'rv.notional': 'Notional', 'rv.collateral': 'Collateral',
  'rv.entry': 'Est. Entry Price', 'rv.oracle': 'Index', 'rv.liq': 'Est. liquidation',
  'rv.fee': 'Est. fee (open)', 'rv.sl': 'Stop Loss', 'rv.tp': 'Take Profit',
  'rv.equityAfter': 'Equity after', 'rv.exec': 'Simulated — local engine',
  'rv.side.long': 'Long', 'rv.side.short': 'Short',
  'pos.details': ['Position', 'Market', 'Side', 'Size', 'Entry Price', 'Mark', 'Leverage', 'Collateral', 'Est. liquidation', 'Unrealized PnL', 'SL / TP', 'Opened', 'Opening fee'],
  'cf.close': 'Close position', 'cf.closeTxt': 'Close this simulated position at the current mark price? Unrealized PnL and a closing fee will be applied.',
  'cf.cancel': 'Cancel order', 'cf.cancelTxt': 'Remove this pending simulated order?',
  'cf.detail': 'Position details', 'sltp.title': 'Modify risk',
  'act.close': 'Close', 'act.sltp': 'SL/TP', 'act.details': 'Details', 'act.cancel': 'Cancel',
  'act.share': 'Share',
  'act.chain': 'View this trade on Arbiscan', 'act.chainPending': 'This trade is queued for recording on the blockchain', 'act.chainFailed': 'Recording this trade on the blockchain failed',
  'share.title': 'Share P&L', 'share.download': 'Download PNG', 'share.native': 'Share', 'share.close': 'Close',
  'share.unrealized': 'Unrealized P&L', 'share.realized': 'Realized P&L',
  'share.entry': 'Entry price', 'share.mark': 'Current price', 'share.exit': 'Closing price', 'share.size': 'Size',
  'share.opened': 'Opened', 'share.closedAt': 'Closed',
  'share.open': 'OPEN', 'share.closed': 'CLOSED', 'share.buy': 'BUY', 'share.sell': 'SELL',
  'share.live': 'Live price', 'share.stale': 'Price delayed', 'share.gone': 'Position no longer open',
  'share.liveNote': 'P&L for this open position updates from your live account data.', 'share.finalNote': 'Recorded final result for this closed position.',
  'share.profit': 'PROFIT', 'share.loss': 'LOSS', 'share.openAt': 'OPEN', 'share.closeAt': 'CLOSE', 'share.markAt': 'NOW',
  'share.saved': 'Image saved.', 'share.failed': 'Could not create the image. Try again.', 'share.na': 'N/A',
  'tag.pending': 'pending',
  'res.filled': 'filled', 'res.cancelled': 'cancelled', 'res.closed-profit': 'closed-profit',
  'res.closed-loss': 'closed-loss', 'res.stop-loss': 'Stop Loss', 'res.take-profit': 'Take Profit',
  'res.market-close': 'market-close', 'res.liquidation': 'liquidation',
  'empty.positions': 'No open positions. Open one from the order panel or load the demo scenario.',
  'empty.orders': 'No open orders.',
  'empty.history': 'No order history yet.',
  'empty.fills': 'No fills yet.',
  'empty.funding': 'No funding payments yet.',
  'sb.source': 'Data: Open Oracle',
  'sb.tick': 'live', 'sb.assumptions': 'Demo assumptions',
  'sb.version': 'Openfund Terminal v1.0', 'sb.support': 'Support',
  'sb.live': 'Live', 'sb.reconnecting': 'Reconnecting…', 'sb.connecting': 'Connecting…', 'sb.stale': 'stale',
  'asm.title': 'Demo assumptions',
  'asm.fees': '<b>Fees:</b> account model and instrument determine commission. The server preview shows the charge.',
  'asm.margin': '<b>Margin:</b> initial margin = notional / leverage. Cross mode, no partial margin.',
  'asm.liq': '<b>Liquidation:</b> simplified — entry × (1 ∓ (1/leverage − 0.5% maintenance)). Real venues use tiered maintenance margins.',
  'asm.exec': '<b>Execution:</b> market orders fill at the Open Oracle price with zero slippage, only while the price sources are fresh and agree. Limit and stop orders trigger when the price crosses the trigger price.',
  'asm.prices': '<b>Prices:</b> Open Oracle, Openfund’s own price aggregation and discovery, streamed from our servers. We never fabricate prices.',
  'asm.book': '<b>Order book:</b> the Open Oracle virtual book shows vault-based simulated liquidity, not resting orders.',
  'asm.funding': '<b>Funding:</b> real hourly rates from Open Oracle market data; payments only applied in the demo scenario.',
  'asm.note': 'These rules do not reproduce any production execution model.',
  'set.title': 'Settings',
  'set.note': 'Settings persistence is planned for a later phase.',
  'set.tick': 'Live price display', 'set.flash': 'Row price flash', 'set.sound': 'Execution sound (unavailable)',
  'notif.title': 'Notifications',
  'notif.empty': 'No notifications yet. Simulated executions will appear here.',
  'toast.position': 'Simulated position opened.', 'toast.order': 'Simulated pending order created.',
  'toast.wallet': 'Simulated wallet connection — demo only.',
  'toast.noPrice': 'Live price unavailable.',
  'chart.loading': 'Loading Open Oracle candles…', 'chart.error': 'Could not load candles.',
  'chart.retry': 'Retry', 'chart.unavailable': 'Chart unavailable',
  'chart.msg': 'The Vela library failed to load.',
  'boot.loading': 'Connecting to market data…',
  'boot.failed': 'Could not load market data.',
  'boot.retry': 'Retry'
};
Object.assign(I18N.en, EN);
/* added interface locales (legacy/terminal-locales.js): every key falls
   back to English, never to Persian */
const ADDED_LOCALES = window.OpenfundTerminalLocales || {};
for (const __l of ['ar', 'ru', 'zh-CN', 'es', 'fr', 'de']) I18N[__l] = Object.assign({}, EN, ADDED_LOCALES[__l] || {});
for (const [locale, labels] of Object.entries(window.OpenfundCalendar?.labels || {})) Object.assign(I18N[locale], labels);
const RTL_LOCALES = ['fa', 'ar'];
/* CMS overrides keep the shape of the built-in entry. Directus stores every
   translation as text, so list entries (e.g. the position-details labels)
   arrive as a JSON string; indexing that string produced one-character
   labels. Lists are accepted only when they parse to a list of the same
   length, otherwise the built-in labels stay in place. */
function cmsValue(builtIn, value){
  if (value == null || value === '') return undefined;
  if (!Array.isArray(builtIn)) return typeof value === 'string' ? value : undefined;
  let list = value;
  if (typeof list === 'string') { try { list = JSON.parse(list); } catch(e){ return undefined; } }
  return Array.isArray(list) && list.length === builtIn.length && list.every(x => typeof x === 'string' && x) ? list : undefined;
}
if(window.ofCmsTerminal){for(var __k in window.ofCmsTerminal){var __v=window.ofCmsTerminal[__k];if(__v&&typeof __v==='object'){for(var __l in I18N){if(I18N[__l][__k]!==undefined){var __c=cmsValue(I18N[__l][__k],__v[__l]);if(__c!==undefined)I18N[__l][__k]=__c;}}}}}
window.ofLang = I18N[window.ofLang] ? window.ofLang : 'fa';
function t(key){
  const v = (I18N[window.ofLang] && I18N[window.ofLang][key]);
  return v === undefined ? key : v;
}
/* ---------- Vela chart layer: English only, LTR always ----------
   The chart workspace (#chart-host) and everything Vela renders — style,
   indicator, drawing and settings menus, dialogs, tooltips, overlays,
   labels and chart notifications — stay English and LTR in every Openfund
   locale. Only the chart layer: the rest of the terminal keeps the user's
   language. ct(key) reads the English terminal dictionary; CL(fa, en) marks
   a chart-layer string whose Persian source is kept for reference only. */
const CHART_LOCALE = 'en';
function ct(key){ return EN[key] !== undefined ? EN[key] : key; }
function CL(fa, en){ return en; }
const CHART_LAYER = '#chart-host,[class^="vela"],[class*=" vela"]';
/* Openfund controls placed over the chart (quick trade) are marked
   data-openfund-ui and keep the terminal language */
function inChartLayer(el){ try { return !!(el && el.closest && el.closest(CHART_LAYER) && !el.closest('[data-openfund-ui]')); } catch(e){ return false; } }
/* Static English markup without data-i18n keys (aria-labels, titles,
   placeholders, captions): fa uses the reviewed staticFa map, ar/ru/zh-CN
   the app dictionaries through the parent document (misses are reported
   there). Only nodes present in the template are tracked; dynamic text is
   produced by t() and never re-processed. */
const STATIC_TEXT = window.OpenfundTerminalStaticText || {};
const staticText = new Map(), staticAttrs = new Map();
let staticCaptured = false, staticObserver = null;
function staticValue(source){
  const lang = window.ofLang;
  if (lang === 'en' || !/[A-Za-z]{2}/.test(source)) return source;
  const own = STATIC_TEXT[lang] && STATIC_TEXT[lang][source];
  if (own) return own;
  if (lang === 'fa') return source;
  let tx = null;
  try { tx = window.parent && window.parent !== window && window.parent.__ofTranslateText; } catch (e) { tx = null; }
  return typeof tx === 'function' ? tx(lang, source) : source;
}
function translateStaticMarkup(){
  if (!staticCaptured) {
    staticCaptured = true;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      const el = n.parentElement;
      if (!el || el.closest('script,style,[data-i18n],[data-i18n-p],.num,[data-no-static-i18n]') || inChartLayer(el)) continue;
      const v = n.nodeValue.trim();
      if (/[A-Za-z]{2}/.test(v) && !/[\u0600-\u06ff]/.test(v)) staticText.set(n, n.nodeValue);
    }
    document.querySelectorAll('[aria-label],[title],[placeholder]').forEach(el => {
      if (el.closest('[data-i18n-p]') || inChartLayer(el)) return;
      const keep = {};
      for (const a of ['aria-label', 'title', 'placeholder']) {
        const v = el.getAttribute(a);
        if (v && /[A-Za-z]{2}/.test(v) && !/[\u0600-\u06ff]/.test(v)) keep[a] = v;
      }
      if (Object.keys(keep).length) staticAttrs.set(el, keep);
    });
  }
  if (!staticObserver && typeof MutationObserver === 'function') {
    /* chart toolbar tooltips are created later by the chart library */
    staticObserver = new MutationObserver(records => {
      for (const r of records) for (const node of (r.type === 'attributes' ? [r.target] : r.addedNodes)) {
        if (!(node instanceof Element)) continue;
        decorateFootprintBeta(node);
        /* Vela creates its toolbar tooltips, menus and dialogs later: they stay English */
        if (inChartLayer(node)) continue;
        if (r.type !== 'attributes') {
          const tw = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
          let tn;
          while ((tn = tw.nextNode())) {
            const v = tn.nodeValue.trim();
            if (v && STATIC_TEXT.fa && STATIC_TEXT.fa[v] && !staticText.has(tn)) { staticText.set(tn, tn.nodeValue); const out = tn.nodeValue.replace(v, staticValue(v)); if (out !== tn.nodeValue) tn.nodeValue = out; }
          }
        }
        [node, ...node.querySelectorAll('[title],[aria-label]')].forEach(el => {
          if (inChartLayer(el)) return;
          for (const a of ['title', 'aria-label']) {
            const v = el.getAttribute && el.getAttribute(a);
            if (!v || !STATIC_TEXT.fa || !STATIC_TEXT.fa[v]) continue;
            const keep = staticAttrs.get(el) || {}; keep[a] = v; staticAttrs.set(el, keep);
            const out = staticValue(v); if (out !== v) el.setAttribute(a, out);
          }
        });
      }
    });
    staticObserver.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['title', 'aria-label'] });
  }
  staticText.forEach((source, node) => {
    const trimmed = source.trim(), out = source.replace(trimmed, staticValue(trimmed));
    if (node.nodeValue !== out) node.nodeValue = out;
  });
  staticAttrs.forEach((attrs, el) => {
    for (const [a, v] of Object.entries(attrs)) { const out = staticValue(v); if (el.getAttribute(a) !== out) el.setAttribute(a, out); }
  });
}
function applyStaticI18n(){
  document.querySelectorAll('[data-i18n]').forEach(el => { el.innerHTML = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-p]').forEach(el => { el.placeholder = t(el.dataset.i18nP); });
  translateStaticMarkup();
  /* The HEADER follows the language direction (rtl/fa, ltr/en); the main
     workspace is pinned LTR in CSS (.workspace{direction:ltr}) so the trade
     panel is always on the right and the chart stays in its default state. */
  document.documentElement.setAttribute('lang', window.ofLang);
  document.documentElement.setAttribute('dir', RTL_LOCALES.includes(window.ofLang) ? 'rtl' : 'ltr');
  $('lang-label').textContent = window.ofLang === 'fa' ? 'EN' : 'FA';
  /* Support opens the website Contact page for the active locale in the
     top-level window (the workspace runs inside an iframe). */
  const support = $('sb-support');
  if (support) { support.href = '/' + encodeURIComponent(window.ofLang) + '/contact'; support.target = '_top'; }
}
function setLang(lang){
  window.ofLang = lang;
  applyStaticI18n();
  setSide(S.side);
  renderCats();
  renderDropdown(ddOpen ? $('market-search').value : '');
  renderMarketStats();
  renderFavStrip();
  renderBook(); renderTrades();
  computeForm(); renderAccount(); renderBottom();
  renderStatus();
  registerTradingSettings();
  velaPositionsSync();
  if (typeof calendarPanel !== 'undefined') calendarPanel?.setLocale(lang);
}
$('language-toggle').addEventListener('click', () => setLang(window.ofLang === 'fa' ? 'en' : 'fa'));
/* the React shell applies its route locale through this hook */
/* Read-mostly diagnostics for browser acceptance tests and support: the
   live chart controller, the symbol, and which drawings are live position
   overlays (never persisted) vs user drawings (persisted per wallet). */
/* Read-only calendar overlay: chart and account context remain mounted. */
let calendarPanel = null;
function loadNews(){
  if (!calendarPanel) calendarPanel = window.OpenfundCalendar?.mount($('news-host'), $('news-state'), { locale: window.ofLang, t });
  calendarPanel?.load();
}
/* Chart | Funding | Details | News & info: the chart stays mounted; the
   other three are panels over it (legacy/market-funding.js fills Funding
   and Details when their tab opens) */
const CHART_TABS = ['chart', 'funding', 'details', 'news'];
function setChartTab(tab){
  if (!CHART_TABS.includes(tab)) return;
  $('news-panel').hidden = tab !== 'news';
  if ($('funding-panel')) $('funding-panel').hidden = tab !== 'funding';
  if ($('details-panel')) $('details-panel').hidden = tab !== 'details';
  document.querySelectorAll('[data-chart-tab]').forEach(b => {
    const on = b.dataset.chartTab === tab;
    b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1;
  });
  if (tab === 'news') loadNews();
  document.dispatchEvent(new CustomEvent('of:chart-tab', { detail: { tab } }));
}
document.querySelectorAll('[data-chart-tab]').forEach(b => {
  b.addEventListener('click', () => setChartTab(b.dataset.chartTab));
  b.addEventListener('keydown', e => {
    const tabs = [...document.querySelectorAll('[data-chart-tab]')].map(x => x.dataset.chartTab);
    const i = tabs.indexOf(b.dataset.chartTab);
    const rtl = document.documentElement.dir === 'rtl';
    let next = null;
    if (e.key === 'Home') next = tabs[0];
    else if (e.key === 'End') next = tabs[tabs.length - 1];
    else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') next = tabs[(i + ((e.key === 'ArrowRight') !== rtl ? 1 : -1) + tabs.length) % tabs.length];
    if (!next) return;
    e.preventDefault();
    setChartTab(next); document.querySelector(`[data-chart-tab="${next}"]`)?.focus();
  });
});
/* Chart tabs (owner request 2026-12-08): the free part of the chart bar
   holds market tabs as in Open Chart. Each tab is one market and its
   timeframe; choosing a tab switches the terminal (chart, order form, book)
   to it. A signed-in wallet keeps the list ('doc:market-tabs' of this
   workspace, legacy/chart-workspace.js); a guest keeps it for this visit. */
const MKT_TABS_MAX = 8;
const mktTabs = { list: [], active: 0 };
function tfShort(tf){
  const s = String(tf);
  if (s === 'D' || s === '1D') return '1D';
  if (s === 'W') return '1W';
  if (s === 'M') return '1M';
  if (/^\d+D$/.test(s)) return s;
  const n = Number(s);
  if (!Number.isFinite(n)) return s;
  return n % 60 === 0 ? (n / 60) + 'h' : n + 'm';
}
function mktTabsSave(){
  try { window.OpenfundChartWorkspace?.saveDoc?.('market-tabs', { tabs: mktTabs.list, active: mktTabs.active }); } catch(e){}
}
function mktTabsRender(){
  const host = $('mkt-tabs');
  if (!host) return;
  host.setAttribute('aria-label', t('mtab.label'));
  host.replaceChildren();
  mktTabs.list.forEach((tab, i) => {
    const item = document.createElement('div');
    item.className = 'mkt-tab' + (i === mktTabs.active ? ' on' : '');
    const go = document.createElement('button');
    go.type = 'button'; go.className = 'uk-button uk-button-text mkt-tab-go';
    go.setAttribute('aria-pressed', String(i === mktTabs.active));
    go.innerHTML = `<span class="cur-ic">${iconHTML(tab.symbol)}</span><b dir="ltr">${esc(tab.symbol.replace('/', ''))}</b><small dir="ltr">${esc(tfShort(tab.tf))}</small>`;
    go.addEventListener('click', () => mktTabsActivate(i));
    item.append(go);
    if (mktTabs.list.length > 1) {
      const x = document.createElement('button');
      x.type = 'button'; x.className = 'uk-icon-button mkt-tab-x';
      x.setAttribute('aria-label', t('mtab.close') + ' ' + tab.symbol);
      x.innerHTML = '<svg viewBox="0 0 12 12" width="9" height="9" aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
      x.addEventListener('click', e => { e.stopPropagation(); mktTabsClose(i); });
      item.append(x);
    }
    host.append(item);
  });
  if (mktTabs.list.length < MKT_TABS_MAX) {
    const add = document.createElement('button');
    add.type = 'button'; add.className = 'uk-icon-button mkt-tab-add';
    add.setAttribute('aria-label', t('mtab.new'));
    add.title = add.getAttribute('aria-label');
    add.innerHTML = '<svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M6 2v8M2 6h8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
    add.addEventListener('click', mktTabsAdd);
    host.append(add);
  }
}
function mktTabsApply(tab){
  setChartTab('chart');
  /* selectMarket syncs the active tab, and the chart still has the previous
     tab's timeframe then: the sync waits until this tab's own is applied */
  mktTabs.applying = true;
  try { if (tab.symbol !== S.marketId && board.meta.has(tab.symbol)) selectMarket(tab.symbol); }
  finally { mktTabs.applying = false; }
  if (String(tab.tf) !== String(chartTimeframe())) { try { vc && vc.setTimeframe(tab.tf); } catch(e){} }
}
function mktTabsActivate(i){
  if (!mktTabs.list[i]) return;
  /* a timeframe chosen a moment ago may still be loading: keep it on its tab */
  if (vc) mktTabsSync();
  mktTabs.active = i; mktTabsSave(); mktTabsRender(); mktTabsApply(mktTabs.list[i]);
}
function mktTabsAdd(){
  if (mktTabs.list.length >= MKT_TABS_MAX) return;
  mktTabs.list.push({ symbol: S.marketId, tf: String(chartTimeframe()) });
  mktTabs.active = mktTabs.list.length - 1;
  mktTabsSave(); mktTabsRender();
  /* the new tab starts on the current market: open the market search for it */
  $('market-select-btn')?.click();
}
function mktTabsClose(i){
  if (mktTabs.list.length < 2) return;
  const wasActive = i === mktTabs.active;
  mktTabs.list.splice(i, 1);
  if (mktTabs.active >= mktTabs.list.length) mktTabs.active = mktTabs.list.length - 1;
  else if (i < mktTabs.active) mktTabs.active--;
  mktTabsSave(); mktTabsRender();
  if (wasActive) mktTabsApply(mktTabs.list[mktTabs.active]);
}
/* the active tab follows the market and timeframe the terminal shows */
function mktTabsSync(){
  const tab = mktTabs.list[mktTabs.active];
  if (!tab || mktTabs.applying) return;
  const tf = String(chartTimeframe());
  if (tab.symbol === S.marketId && tab.tf === tf) return;
  tab.symbol = S.marketId; tab.tf = tf;
  mktTabsSave(); mktTabsRender();
}
function mktTabsInit(){
  const doc = window.OpenfundChartWorkspace?.getDoc?.('market-tabs');
  const ok = x => x && typeof x.symbol === 'string' && board.meta.has(x.symbol) && typeof x.tf === 'string' && /^[\w]{1,6}$/.test(x.tf);
  const saved = doc && Array.isArray(doc.tabs) ? doc.tabs.filter(ok).slice(0, MKT_TABS_MAX) : [];
  mktTabs.list = saved.length ? saved.map(x => ({ symbol: x.symbol, tf: x.tf })) : [{ symbol: S.marketId, tf: String(S.tf) }];
  mktTabs.active = Math.min(Math.max(0, Number(doc?.active) || 0), mktTabs.list.length - 1);
  /* the terminal opens on its requested market: that tab becomes active */
  const at = mktTabs.list[mktTabs.active].symbol === S.marketId ? mktTabs.active : mktTabs.list.findIndex(x => x.symbol === S.marketId);
  if (at >= 0) mktTabs.active = at; else mktTabs.list[mktTabs.active].symbol = S.marketId;
  mktTabsRender();
}

/* the theme toggle and the compact "News" workspace view drive the panel */
/* Calendar uses workspace CSS tokens and follows theme changes automatically. */
new MutationObserver(() => {
  const v = document.body.dataset.workspaceView;
  if (CHART_TABS.includes(v)) setChartTab(v);
}).observe(document.body, { attributes: true, attributeFilter: ['data-workspace-view'] });

window.OpenfundTerminalInspect = {
  chart: () => vc && vc.chart,
  controller: () => vc,
  symbol: () => S.marketId,
  /* true once the saved drawings of the current identity are restored */
  restored: () => velaRestored,
  positionOverlays: () => { const all = vc?.chart?.drawings?.all?.() || []; return [...posDrawings].map(([positionId, id]) => ({ positionId, drawing: all.find(d => d.id === id) || null })); },
  userDrawings: () => { const ids = managedDrawingIds(); return (vc?.chart?.drawings?.all?.() || []).filter(d => !ids.has(d.id)); },
  entryBoundaries: () => { const all = vc?.chart?.drawings?.all?.() || []; return [...entryDrawings].map(([positionId, e]) => ({ positionId, drawing: all.find(d => d.id === e.id) || null })); },
  executionMarkers: () => { const all = vc?.chart?.drawings?.all?.() || []; return [...execMarkers].map(([key, m]) => ({ key, drawing: all.find(d => d.id === m.id) || null })); },
  /* acceptance hooks: the same paths a drag release / settings toggle take
     (all validation and the server's position-update rules still apply) */
  positionEdited: drawingId => onPositionDrawingEdited(drawingId),
  tradingPrefs: () => tradingPrefs(),
  setTradingPrefs: patch => setTradingPrefs(patch),
};
window.__ofSetLang = lang => { if (I18N[lang] && lang !== window.ofLang) setLang(lang); };
/* the interface dictionary for companion modules (legacy/market-funding.js) */
window.ofT = key => t(key);

/* ============================================================
   THEME — dark (default) / light, synced with Vela
   ============================================================ */
let curTheme = document.documentElement.dataset.theme || 'dark';
function setTheme(theme){
  curTheme = theme;
  document.documentElement.setAttribute('data-theme', theme);
  $('theme-toggle').textContent = theme === 'dark' ? '◐' : '◑';
  try{ localStorage.setItem('of-theme', theme) }catch(e){}
  window.__openfundChart?.setTheme(chartThemeName());
}
/* chart palette: light, or the dark palette picked in Settings → Appearance
   (html[data-palette], legacy/terminal-settings.js) */
function chartThemeName(){
  const root = document.documentElement;
  return root.dataset.theme === 'light' ? 'light' : (root.dataset.palette || 'dark');
}
window.__openfundApplyTheme = setTheme;
$('theme-toggle').addEventListener('click', () => setTheme(curTheme === 'dark' ? 'light' : 'dark'));

/* ============================================================
   VELA CHART
   ============================================================ */
let vc = null;             /* OpenfundCharts controller */
let chartReady = false;

function chartOverlay(html){
  const msg = $('chart-msg');
  if (!msg) return;   /* teardown race guard */
  if (!html){ msg.hidden = true; return; }
  msg.hidden = false;
  msg.innerHTML = '<span>' + html + '</span>';
}

/* The chart's timeframe menu: the same grid as Open Chart (owner request
   2026-12-08; legacy/timeframe-menu.js): presets 1m to 1M plus any typed
   count up to 30 days. Shift+Enter pins a typed timeframe to this wallet's
   menu ('doc:timeframes' of this workspace; memory only for a guest). One
   array, updated in place, so the open menu shows an added value at once. */
const TFM = window.OpenfundTimeframes;
const tfList = TFM ? TFM.PRESETS.slice() : null;
const visitTimeframes = new Set();
function pinnedTimeframes(){
  const d = window.OpenfundChartWorkspace?.getDoc?.('timeframes');
  return d && Array.isArray(d.list) ? d.list.filter(tf => typeof tf === 'string' && TFM.TF_RE.test(tf) && TFM.parseTyped(tf) === tf).slice(0, 20) : [];
}
function chartTimeframes(){
  if (!tfList) return undefined;
  tfList.splice(0, tfList.length, ...TFM.sortTimeframes([...TFM.PRESETS, ...pinnedTimeframes(), ...visitTimeframes, TFM.parseTyped(String(S.tf)) || String(S.tf)].filter(tf => TFM.parseTyped(tf) === tf || TFM.PRESETS.includes(tf))));
  return tfList;
}
if (TFM) TFM.install({ list: tfList, apply(tf, pin){
  const W = window.OpenfundChartWorkspace;
  if (pin && W && !TFM.PRESETS.includes(tf) && !pinnedTimeframes().includes(tf)) {
    W.saveDoc('timeframes', { list: [tf, ...pinnedTimeframes().filter(x => x !== tf)].slice(0, 20) });
    visitTimeframes.delete(tf);
  } else visitTimeframes.add(tf);
  chartTimeframes();
  try { vc && vc.setTimeframe(tf); } catch(e){}
} });

function initChart(){
  if (!window.OpenfundCharts){ chartOverlay(`<b>${ct('chart.unavailable')}</b><br>${ct('chart.msg')}`); return; }
  try{
    /* full Vela workspace: native topbar (symbol / timeframe / style /
       indicators), drawing toolbar, status line, symbol search, keyboard */
    vc = window.OpenfundCharts.mount('#chart-host', {
      symbol: S.marketId, timeframe: S.tf, theme: curTheme, locale: CHART_LOCALE,
      timeframes: chartTimeframes()
    });
  } catch(e){
    chartOverlay(`<b>${ct('chart.unavailable')}</b><br>${esc(String(e.message || e))}`);  /* exception text is data, never markup */
    return;
  }
  const c = () => vc.chart;
  vc.on('load:start', () => chartOverlay(`<b>${ct('chart.loading')}</b>`));
  vc.on('load:end', ev => {
    if (ev && ev.bars > 0){ chartOverlay(null); chartReady = true; }
    else chartOverlay(`<b>${ct('chart.error')}</b>`);
  });
  vc.on('data:unresolved', () => chartOverlay(`<b>${ct('chart.error')}</b>`));
  /* the user can switch markets from Vela's own search — keep the
     terminal chrome in sync with the chart's market */
  vc.on('market:changed', ev => {
    chartOverlay(null);
    if (ev && ev.timeframe) S.tf = ev.timeframe;
    liveBar = null;
    setTimeout(mktTabsSync, 0);
    /* markers and zones re-map to the new timeframe's candle buckets */
    setTimeout(velaPositionsSync, 0);
    if (ev && ev.symbol){
      const sym = String(ev.symbol).replace(/^(?:gains|openoracle):/, '');
      if (sym !== S.marketId && board.meta.has(sym)){
        selectMarket(sym);
        /* selectMarket calls setChartMarket → same market, no loop */
      }
    }
  });
}

function setChartMarket(){
  if (!vc) return;
  Promise.resolve(vc.setSymbol(S.marketId)).catch(() => chartOverlay(`<b>${ct('chart.error')}</b>`));
}

$('chart-full').addEventListener('click', () => {
  const fullscreen = document.documentElement.classList.toggle('fscreen');
  const notice = document.querySelector('.chart-notice');
  if (notice) {
    notice.classList.toggle('chart-notice-full', fullscreen);
    (fullscreen ? $('chart-host') : document.querySelector('.status-bar')).appendChild(notice);
  }
  if (vc) setTimeout(() => { try{ vc.resize(); }catch(e){} }, 60);
});

/* ============================================================
   MARKET SELECTOR + STATS (real Gains metadata + live marks)
   ============================================================ */
function marketSymbols(){
  const out = [];
  for (const m of board.meta.values()){
    if (S.ddCategory === 'all' || m.group === S.ddCategory) out.push(m);
  }
  return out;
}
function renderDropdown(filter){
  const list = $('market-dd-list');
  const f = (filter || '').trim().toLowerCase();
  let items = marketSymbols();
  if (f) items = [...board.meta.values()].filter(m =>
    m.symbol.toLowerCase().includes(f) || m.base.toLowerCase().includes(f));
  S.ddItems = items.slice(0, 60);
  S.ddFocus = Math.max(0, S.ddItems.findIndex(m => m.symbol === S.marketId));
  paintDropdown(true);
  queueStats(S.ddItems);
}

/* DOM painted once per search/category change; live prices update in place */
function paintDropdown(rebuild){
  const list = $('market-dd-list');
  const items = S.ddItems || [];
  if (rebuild || list.children.length !== items.length){
    list.innerHTML = items.map((m, i) => {
      const p = board.getMark(m.symbol);
      const oi = (window.OpenfundGains.openInterestUsd ? window.OpenfundGains.openInterestUsd(m) : null);
      const hol = m.funding ? Number(m.funding.fundingRateLongHourly) : null;
      const hos = m.funding ? Number(m.funding.fundingRateShortHourly) : null;
      const st = S.statsCache && S.statsCache.get(m.symbol);
      const d = Number(m.pricePrecision);
      const closed = m.isOpen === false;
      return `<li role="option" aria-selected="${m.symbol===S.marketId}" data-id="${m.symbol}" data-i="${i}" class="${m.symbol===S.marketId?'selected':''}${i===S.ddFocus?' focused':''}${closed?' closed':''}">
        <span class="mk">${iconHTML(m.symbol)}<b>${m.symbol}</b>${closed ? `<i class="closed-tag">${t('dd.closed')}</i>` : `<small>${t('cat.' + (m.group === 'commodities' ? 'commodity' : m.group))}</small>`}
          <span class="st" data-star="${m.symbol}">${S.favorites.has(m.symbol)?'★':'☆'}</span></span>
        <span class="num r" data-cell="price">${p ? fmt.price(p, d) : '—'}</span>
        <span class="num r ${st ? (st.data.changePct >= 0 ? 'up' : 'down') : ''}" data-cell="chg">${st ? fmt.pct(st.data.changePct) : '·'}</span>
        <span class="num r" data-cell="oil">${oi ? '$'+fmt.compact(oi.long) : '—'}</span>
        <span class="num r" data-cell="ois">${oi ? '$'+fmt.compact(oi.short) : '—'}</span>
        <span class="num r ${hol > 0 ? 'up' : hol < 0 ? 'down' : ''}" data-cell="hol">${Number.isFinite(hol) ? (hol*100).toFixed(3)+'%' : '—'}</span>
        <span class="num r ${hos > 0 ? 'up' : hos < 0 ? 'down' : ''}" data-cell="hos">${Number.isFinite(hos) ? (hos*100).toFixed(3)+'%' : '—'}</span>
      </li>`;
    }).join('') || `<li class="dd-none" style="padding:12px;color:var(--muted)">${t('dd.noMatch')}</li>`;
    [...list.querySelectorAll('[data-star]')].forEach(el => {
      el.addEventListener('click', e => {
        e.stopPropagation();
        toggleFavorite(el.dataset.star);
        paintDropdown(true);
      });
    });
    [...list.querySelectorAll('li[data-id]')].forEach(li => {
      li.addEventListener('click', () => { selectMarket(li.dataset.id); closeDropdown(); });
    });
    return;
  }
  /* in-place live update of price cells */
  for (const li of list.querySelectorAll('li[data-id]')){
    const p = board.getMark(li.dataset.id);
    if (!p) continue;
    const cell = li.querySelector('[data-cell="price"]');
    const d = Number((board.getMeta(li.dataset.id) || {}).pricePrecision ?? 2);
    const txt = fmt.price(p, d);
    if (cell.textContent !== txt){
      cell.classList.remove('flash-up', 'flash-down');
      void cell.offsetWidth;
      const prev = +cell.dataset.v || p;
      cell.classList.add(p >= prev ? 'flash-up' : 'flash-down');
      cell.textContent = txt;
    }
    cell.dataset.v = p;
  }
}

/* lazy 24h stats for the visible rows (cached, low concurrency) */
S.statsCache = new Map();
let statsQueue = [], statsBusy = 0;
function queueStats(items){
  const now = Date.now();
  statsQueue = (items || []).map(m => m.symbol).filter(s => {
    const c = S.statsCache.get(s);
    return !c || now - c.at > 180000;
  });
  pumpStats();
}
async function pumpStats(){
  while (statsBusy < 2 && statsQueue.length){
    const sym = statsQueue.shift();
    statsBusy++;
    board.stats24(sym).then(s => {
      if (s) S.statsCache.set(sym, { data: s, at: Date.now() });
      const li = $('market-dd-list').querySelector(`li[data-id="${sym}"]`);
      if (li){
        const st = S.statsCache.get(sym);
        if (st){
          const cell = li.querySelector('[data-cell="chg"]');
          cell.textContent = fmt.pct(st.data.changePct);
          cell.className = 'num r ' + (st.data.changePct >= 0 ? 'up' : 'down');
        }
      }
    }).catch(() => {}).finally(() => { statsBusy--; pumpStats(); });
  }
}

let ddOpen = false;
function openDropdown(){
  ddOpen = true; renderDropdown('');
  $('market-dropdown').hidden = false;
  $('market-select-btn').setAttribute('aria-expanded', 'true');
  setTimeout(() => $('market-search').focus(), 30);
}
function closeDropdown(){
  ddOpen = false; $('market-dropdown').hidden = true;
  $('market-select-btn').setAttribute('aria-expanded', 'false');
}
function moveDdFocus(delta){
  const n = (S.ddItems || []).length; if (!n) return;
  S.ddFocus = ((S.ddFocus + delta) % n + n) % n;
  const list = $('market-dd-list');
  [...list.querySelectorAll('li')].forEach(li => li.classList.toggle('focused', +li.dataset.i === S.ddFocus));
  const el = list.querySelector(`li[data-i="${S.ddFocus}"]`);
  if (el) el.scrollIntoView({ block: 'nearest' });
}
function pickDdFocus(){
  const m = (S.ddItems || [])[S.ddFocus];
  if (m){ selectMarket(m.symbol); closeDropdown(); }
}
$('market-search').addEventListener('keydown', e => {
  if (e.key === 'ArrowDown'){ moveDdFocus(1); e.preventDefault(); }
  else if (e.key === 'ArrowUp'){ moveDdFocus(-1); e.preventDefault(); }
  else if (e.key === 'Enter'){ pickDdFocus(); e.preventDefault(); }
  else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's'){
    const m = (S.ddItems || [])[S.ddFocus];
    if (m){ toggleFavorite(m.symbol); paintDropdown(true); }
    e.preventDefault();
  }
});
document.addEventListener('keydown', e => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k'){
    e.preventDefault();
    ddOpen ? closeDropdown() : openDropdown();
  }
});
$('market-select-btn').addEventListener('click', () => ddOpen ? closeDropdown() : openDropdown());
$('market-search').addEventListener('input', e => renderDropdown(e.target.value));
document.addEventListener('click', e => { if (ddOpen && e.target.isConnected && !e.target.closest('.market-select, .market-dropdown')) closeDropdown(); });
/* shared terminal popover coordination (workspaceLayout.ts): clicks in the
   parent shell, or opening another popover, close this menu */
window.addEventListener('of-close-popovers', () => { if (ddOpen) closeDropdown(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && ddOpen) closeDropdown(); });
function renderCats(){
  const counts = { all: board.meta.size };
  for (const m of board.meta.values()) counts[m.group] = (counts[m.group] || 0) + 1;
  const cats = [['all','cat.all'],['crypto','cat.crypto'],['forex','cat.forex'],['stocks','cat.stocks'],['indices','cat.indices'],['commodities','cat.commodity']];
  $('dd-cats').innerHTML = cats.map(([id, key]) =>
    `<button type="button" data-cat="${id}" class="uk-button uk-button-default uk-button-small${S.ddCategory === id ? ' active' : ''}">${t(key)}${counts[id] != null ? ' <i>' + counts[id] + '</i>' : ''}</button>`).join('');
}
$('dd-cats').addEventListener('click', e => {
  const b = e.target.closest('[data-cat]'); if (!b) return;
  e.stopPropagation();   /* renderCats re-renders innerHTML — without this the
                            document outside-click handler sees a detached target
                            and closes the dropdown */
  S.ddCategory = b.dataset.cat;
  renderCats();
  renderDropdown('');
});

/* an empty trigger price starts at the mark, also when the first mark of a
   market arrives after the market was selected */
let priceWaits = false;
function fillTriggerPrice(){
  priceWaits = false;
  if (S.otype === 'market') return;
  const p = mark();
  if (p) $('of-price').value = p.toFixed(dp());
  else priceWaits = !$('of-price').value.trim();
}
function selectMarket(id){
  const changed = S.marketId !== id;
  velaSaveDrawings();     /* persist user drawings for the OLD symbol */
  velaPositionsClear();   /* symbol isolation: only the new market's overlays */
  velaClearDrawings();    /* clear user drawings too */
  S.marketId = id;
  S.stats = null;
  renderMarketStats._last = {};   /* no up/down flash across different markets */
  $('cur-icon').outerHTML = `<span id="cur-icon" class="cur-ic">${iconHTML(id)}</span>`;
  $('cur-pair').textContent = id;
  updateStarBtn();
  renderFavStrip();
  /* leverage clamp to the market's real max (and, for Prop, the Prop policy) */
  if (meta()) applyLeverageCap(true);
  /* a quantity is in the previous market's base units — never carry it over */
  if (SZ.mode === 'quantity' && $('of-qty')) $('of-qty').value = '';
  if ($('of-lots')) $('of-lots').value = '';
  /* prices of the previous market mean nothing here: never carry them over */
  if (changed) { $('of-sl').value = ''; $('of-tp').value = ''; $('of-price').value = ''; }
  fillTriggerPrice();
  if (changed) { QT.status = null; qtEdited(); }
  setChartMarket();
  if (mktTabs.list.length) mktTabsSync();
  renderMarketStats();
  loadStats24();
  renderBook(true);
  renderTrades();
  computeForm();
  /* Restore user drawings for the new symbol after the chart updates. */
  setTimeout(() => { velaRestoreDrawings(); velaPositionsSync(); }, 300);
}


function updateStarBtn(){
  const b = $('cur-star');
  b.textContent = S.favorites.has(S.marketId) ? '★' : '☆';
  b.classList.toggle('on', S.favorites.has(S.marketId));
  b.title = S.favorites.has(S.marketId) ? t('fav.remove') : t('fav.add');
  b.setAttribute('aria-label', b.title);
  b.setAttribute('aria-pressed', String(S.favorites.has(S.marketId)));
}
$('cur-star').addEventListener('click', () => toggleFavorite(S.marketId));

/* ============================================================
   FAVORITES — starred markets, pinned with their live price in the
   market bar. A signed-in wallet's list is saved through the chart
   workspace sync (legacy/chart-workspace.js, scope doc:terminal-favorites)
   so it follows the wallet to every browser; a guest keeps it in this
   browser's localStorage.
   ============================================================ */
const FAV_DOC = 'terminal-favorites', FAV_KEY = 'of-terminal-favorites', FAV_MAX = 50;
const favSync = () => { const W = window.OpenfundChartWorkspace; return W && W.identity ? W : null; };
function loadFavorites(){
  let list = null;
  const W = favSync();
  if (W) { const d = W.getDoc(FAV_DOC); list = d && d.symbols; }
  else { try { list = JSON.parse(localStorage.getItem(FAV_KEY) || 'null'); } catch(e){ list = null; } }
  S.favorites = new Set(Array.isArray(list) ? list.filter(x => typeof x === 'string' && board.meta.has(x)).slice(0, FAV_MAX) : []);
}
function saveFavorites(){
  const symbols = [...S.favorites].slice(0, FAV_MAX);
  const W = favSync();
  if (W) W.saveDoc(FAV_DOC, { symbols });
  else { try { localStorage.setItem(FAV_KEY, JSON.stringify(symbols)); } catch(e){ /* storage full / private mode */ } }
}
function toggleFavorite(id){
  if (!id) return;
  if (S.favorites.has(id)) S.favorites.delete(id);
  else if (S.favorites.size < FAV_MAX) S.favorites.add(id);
  saveFavorites();
  updateStarBtn();
  renderFavStrip();
}
function favPriceText(sym){
  const m = board.getMeta(sym);
  if (m && m.isOpen === false) return t('dd.closed');
  const p = board.getMark(sym);
  return p ? fmt.price(p, m ? Number(m.pricePrecision) : 2) : '—';
}
/* Settings → Favorites Bar (legacy/terminal-settings.js) */
const favCfg = () => (window.ofTerminalSettings ? window.ofTerminalSettings.get() : {});
function favChangeHTML(sym){
  const st = S.statsCache && S.statsCache.get(sym);
  if (!st) return '·';
  return fmt.pct(st.data.changePct);
}
function renderFavStrip(){
  const host = $('fav-strip');
  if (!host) return;
  const cfg = favCfg();
  host.hidden = cfg.favShow === false;
  host.dataset.icon = cfg.favIcon === false ? 'off' : 'on';
  host.dataset.name = cfg.favName === false ? 'off' : 'on';
  host.dataset.price = cfg.favPrice === false ? 'off' : 'on';
  host.dataset.change = cfg.favChange ? 'on' : 'off';
  const syms = [...S.favorites].filter(sym => board.meta.has(sym) && !(cfg.favHideClosed && board.getMeta(sym).isOpen === false));
  host.setAttribute('aria-label', t('fav.strip'));
  host.innerHTML = `<span class="fav-ic" aria-hidden="true">★</span>` + (syms.length
    ? syms.map(sym => {
        const closed = board.getMeta(sym).isOpen === false;
        return `<button type="button" class="uk-button uk-button-text fav-item${sym === S.marketId ? ' on' : ''}${closed ? ' closed' : ''}" data-fav="${esc(sym)}" title="${esc(sym)}" aria-pressed="${sym === S.marketId}">`
          + `<span class="cur-ic">${iconHTML(sym)}</span><b>${esc(sym)}</b><span class="num" data-fav-price>${favPriceText(sym)}</span>`
          + `<span class="num fav-chg" data-fav-chg>${favChangeHTML(sym)}</span></button>`;
      }).join('')
    : `<span class="fav-empty">${esc(t('fav.empty'))}</span>`);
}
/* live ticks patch the price text in place (no rebuild under the pointer) */
function paintFavPrices(){
  const host = $('fav-strip');
  if (!host) return;
  for (const b of host.querySelectorAll('[data-fav]')){
    const cell = b.querySelector('[data-fav-price]');
    const txt = favPriceText(b.dataset.fav);
    if (cell && cell.textContent !== txt) cell.textContent = txt;
    const chg = b.querySelector('[data-fav-chg]'), st = S.statsCache && S.statsCache.get(b.dataset.fav);
    if (chg){ const c = favChangeHTML(b.dataset.fav); if (chg.textContent !== c) chg.textContent = c;
      chg.dataset.sign = st ? (st.data.changePct >= 0 ? 'up' : 'down') : ''; }
  }
}
$('fav-strip')?.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-fav]');
  if (b && b.dataset.fav !== S.marketId) selectMarket(b.dataset.fav);
});
/* another tab of the same wallet saved a newer list */
window.addEventListener('of-chart-workspace-remote', e => {
  if (e.detail && e.detail.scope === 'doc:' + FAV_DOC){ loadFavorites(); updateStarBtn(); renderFavStrip(); }
});

async function loadStats24(){
  const sym = S.marketId;
  try{
    const s = await board.stats24(sym);
    if (sym === S.marketId && s){ S.stats = s; renderMarketStats(); }
  }catch(e){ /* 24h stats unavailable for this symbol */ }
}

/* The browser tab shows the open market and its price: the page owns the title
   (src/titles/documentTitle.ts), this document only reports the quote. Called
   on the tick itself, not from an animation frame: a background tab, where the
   title is what the trader sees, gets no frames. */
function reportQuote(){
  try {
    const p = board.marks.get(S.marketId);
    window.parent.__ofLiveQuote?.({
      symbol: S.marketId, price: p ? fmt.price(p.mark, dp()) : null,
      live: !!p && !p.stale && board.status === 'live' && !board.stale(S.marketId),
    });
  } catch (e) { /* no page around this document */ }
}
function renderMarketStats(){
  reportQuote();
  const m = meta();
  const p = board.marks.get(S.marketId);
  const d = dp();
  /* write only what changed and keep transient flash classes intact;
     resetting className on every tick cut the flash animation short and
     made the values flicker */
  const set = (id, text, cls) => {
    const el = $(id); if (!el) return;
    if (el.textContent !== text) el.textContent = text;
    const want = (cls || 'num').split(' ').filter(Boolean);
    for (const c of ['num', 'up', 'down']) el.classList.toggle(c, want.includes(c));
  };
  const prev = renderMarketStats._last || {};
  const paint = (id, v) => {
    if (!S.flashOn) return;
    if (prev[id] != null && v !== prev[id]){
      const el = $(id);
      if (!el) return;   /* teardown race guard */
      el.classList.remove('flash-up', 'flash-down');
      void el.offsetWidth;
      el.classList.add(v > prev[id] ? 'flash-up' : 'flash-down');
    }
    prev[id] = v;
  };
  const changePct = S.stats ? S.stats.changePct : null;
  set('st-last', p ? fmt.price(p.mark, d) : '—', 'num' + (changePct != null ? (changePct >= 0 ? ' up' : ' down') : ''));
  paint('st-last', p ? p.mark : 0);
  /* the last valid mark stays on screen through brief interruptions, but is
     visibly marked as not live (dimmed + tooltip) instead of passing as live */
  const stLast = $('st-last');
  if (stLast) {
    const notLive = !!p && (board.status !== 'live' || board.stale(S.marketId));
    stLast.classList.toggle('is-stale', notLive);
    const tip = notLive ? t('sb.stale') : '';
    if (stLast.title !== tip) stLast.title = tip;
  }
  set('st-oracle', p && p.index ? fmt.price(p.index, d) : '—');
  set('st-change', changePct == null ? '…' : fmt.pct(changePct), 'num ' + (changePct >= 0 ? 'up' : 'down'));
  set('st-high', S.stats ? fmt.price(S.stats.high, d) : '…');
  set('st-low', S.stats ? fmt.price(S.stats.low, d) : '…');
  set('st-vol', '—');   /* Gains API provides no volume — never fabricated */
  const oi = G.openInterestUsd ? G.openInterestUsd(m) : null;
  set('st-oi', oi ? '$' + fmt.compact(oi.total) : '—');
  if (oi) { const stOi = $('st-oi'); if (stOi) stOi.title = 'Long $' + fmt.compact(oi.long) + ' · Short $' + fmt.compact(oi.short); }
  const f = m && m.funding ? Number(m.funding.fundingRateLongHourly) : null;
  set('st-funding', f != null && Number.isFinite(f) ? (f * 100).toFixed(4) + '%' : '—');
  const stTiers = m ? marginTiers() : null;
  set('st-lev', !m ? '—' : stTiers ? `${stTiers[0][1]}×–${stTiers.at(-1)[1]}×` : (maxLeverage() ?? Number(m.maxLeverage)) + '×');
  renderMarketStats._last = prev;
}

/* ============================================================
   ORDER BOOK + TRADES — presentation views around the real
   mark, explicitly labelled as simulated (Gains offers
   neither an order book nor a trade tape).
   ============================================================ */
document.querySelectorAll('[data-book-tab]').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('[data-book-tab]').forEach(x => { x.classList.toggle('active', x === b); x.setAttribute('aria-selected', String(x === b)); });
  const tab = b.dataset.bookTab;
  $('book-view').hidden = tab !== 'book';
  $('trades-view').hidden = tab !== 'trades';
  if ($('community-view')) $('community-view').hidden = tab !== 'community';
  if (tab === 'book') renderBook(); else if (tab === 'trades') renderTrades();
}));
$('book-group').addEventListener('change', e => { S.grouping = +e.target.value; renderBook(true); });
$('book-dense').addEventListener('change', e => { S.dense = e.target.checked; $('book-view').classList.toggle('dense', S.dense); });

function renderBook(force){
  if (window.__ofTerminalConfig?.syntheticMarketData === false) {
    const bookMeta = meta();
    window.OpenfundDepth?.select(S.marketId, bookMeta ? Number(bookMeta.pricePrecision) : null);
    window.OpenfundDepth?.renderBook();
    return;
  }
  if (!$('book-asks')) return;   /* teardown race guard */
  if ($('book-view').hidden) return;
  const m = meta(), mid = mark();
  if (!m || !mid){
    $('book-asks').innerHTML = ''; $('book-bids').innerHTML = '';
    $('book-mid-price').textContent = '—';
    return;
  }
  const key = S.marketId + '|' + S.grouping;
  if (force || bookKey !== key){ bookKey = key; buildBook(); return; }
  updateBook();
}
let bookKey = null, bookRefs = null;
function buildBook(){
  const m = meta(); if (!m) return;
  const d = dp(), dps = Number(m.sizePrecision) || 2;
  const asks = [], bids = [];
  for (let i = 0; i < 12; i++){ asks.push({ i }); bids.push({ i }); }
  const row = (l, cls) => `<div class="bk-row ${cls}" data-lvl="${l.i}">
    <span class="depth"></span>
    <span class="num p"></span>
    <span class="num r s"></span>
    <span class="num r c"></span></div>`;
  $('book-asks').innerHTML = asks.map(l => row(l, 'a')).reverse().join('');
  $('book-bids').innerHTML = bids.map(l => row(l, 'b')).join('');
  bookRefs = { asks: [...$('book-asks').querySelectorAll('.bk-row')].reverse(),
               bids: [...$('book-bids').querySelectorAll('.bk-row')] };
  updateBook(true);
}
function updateBook(first){
  const m = meta(), mid = mark(); if (!m || !mid || !bookRefs) return;
  const d = dp(), dps = Number(m.sizePrecision) || 2;
  const tick = Math.pow(10, -d) * S.grouping;
  const depthBase = mid * Number(m.minPositionUsd || 100) / 1000;
  const sides = [['asks', 1, false], ['bids', -1, true]];
  const prevMid = updateBook._mid;
  updateBook._mid = mid;
  for (const [side, dir, ] of sides){
    const rows = bookRefs[side];
    let cum = 0;
    const cums = rows.map((r, idx) => { cum += depthBase * (0.15 + pseudo(idx * 2 + (dir > 0 ? 1 : 2), m.symbol) * 1.2); return cum; });
    const maxT = cums[cums.length - 1];
    rows.forEach((r, idx) => {
      const price = mid + tick * (idx + 1) * dir;
      const size = depthBase * (0.15 + pseudo(idx * 2 + (dir > 0 ? 1 : 2), m.symbol) * 1.2);
      r.querySelector('.p').textContent = fmt.price(price, d);
      r.querySelector('.s').textContent = fmt.num(size, dps);
      r.querySelector('.c').textContent = fmt.compact(cums[idx]);
      r.querySelector('.depth').style.width = Math.min(100, cums[idx] / maxT * 100).toFixed(1) + '%';
    });
  }
  const midEl = $('book-mid-price');
  midEl.textContent = fmt.price(mid, d);
  if (!first && prevMid != null && mid !== prevMid && S.flashOn){
    midEl.classList.remove('flash-up', 'flash-down');
    void midEl.offsetWidth;
    midEl.classList.add(mid > prevMid ? 'flash-up' : 'flash-down');
    midEl.classList.add(mid > prevMid ? 'up' : 'down');
    midEl.classList.remove(mid > prevMid ? 'down' : 'up');
  }
  const spread = 2 * tick;
  $('book-spread').textContent = `${t('book.spread')} ${fmt.price(spread, d)}`;
}

/* tiny deterministic pseudo-random for presentation levels */
function pseudo(i, sym){
  let h = 2166136261 ^ i;
  for (let k = 0; k < sym.length; k++){ h ^= sym.charCodeAt(k); h = Math.imul(h, 16777619); }
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/* presentation trades derived from mark ticks */
const tradeRows = [];
function noteTrade(p){
  if(window.__ofTerminalConfig?.syntheticMarketData === false)return;
  if (p.market !== S.marketId) return;
  const m = meta(); if (!m) return;
  tradeRows.unshift({ price: p.mark, size: pseudo(tradeRows.length, 'sz' + S.marketId) * (Number(m.minPositionUsd) || 50) / 10,
                      side: p.prev != null ? (p.mark >= p.prev ? 'buy' : 'sell') : (pseudo(Date.now() % 97, S.marketId) > .5 ? 'buy' : 'sell'),
                      time: Date.now() });
  if (tradeRows.length > 42) tradeRows.pop();
}
function renderTrades(){
  if(window.__ofTerminalConfig?.syntheticMarketData === false){window.OpenfundDepth?.renderTrades();return;}
  if (!$('trades-rows')) return;   /* teardown race guard */
  if (!$('trades-rows') && !$('.trades-view tbody')) return;   /* teardown race guard */
  if ($('trades-view').hidden) return;
  const m = meta(); if (!m) return;
  const d = dp(), dps = Number(m.sizePrecision) || 2;
  if (!tradeRows.length){
    $('trades-list').innerHTML = `<div class="tr-row" style="color:var(--muted)">${t('trades.note')}</div>`;
    return;
  }
  $('trades-list').innerHTML = tradeRows.map(r =>
    `<div class="tr-row ${r.side}">
      <span class="num">${fmt.price(r.price, d)}</span>
      <span class="num r">${fmt.num(r.size, dps)}</span>
      <span>${new Date(r.time).toLocaleTimeString('en-GB', {hour12: false})}</span></div>`).join('');
}

/* ============================================================
   ORDER ENTRY FORM
   ============================================================ */
$('side-long').addEventListener('click', () => setSide('long'));
$('side-short').addEventListener('click', () => setSide('short'));
function setSide(side){
  S.side = side;
  $('side-long').classList.toggle('active', side === 'long');
  $('side-short').classList.toggle('active', side === 'short');
  $('side-long').setAttribute('aria-pressed', String(side === 'long'));
  $('side-short').setAttribute('aria-pressed', String(side === 'short'));
  $('submit-order').className = 'uk-button uk-button-primary submit ' + side;
  $('submit-order').textContent = t(side === 'long' ? 'submit.long' : 'submit.short');
  computeForm();
}
document.querySelectorAll('.ot').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('.ot').forEach(x => { x.classList.toggle('active', x === b); x.setAttribute('aria-pressed', String(x === b)); });
  S.otype = b.dataset.otype;
  const priceInput = $('of-price');
  priceInput.disabled = S.otype === 'market';
  $('price-field').style.opacity = S.otype === 'market' ? .45 : 1;
  if (!priceInput.value) fillTriggerPrice();
  computeForm();
}));

/* Cumulative Master margin (metals, energies, indices): the margin depends on
   the order size, so no single ratio is ever shown for the whole order. */
function marginTiers(market){
  const PL = window.OpenfundPropLeverage, id = market ?? S.marketId, m = market ? board.getMeta(market) : meta();
  if (!isPropTerminal() || !m || !PL?.marginTiers || !PSZ()?.lotSpec(m, id).available) return null;
  return PL.marginTiers(m, id, (window.__ofServerTP || tp)?.getAccount?.()?.fpTerms);
}
function tierArgs(){
  const tiers = marginTiers();
  return tiers ? { tiers, contractSize: currentLotSpec().contractSize } : {};
}
function tierText(tiers){
  /* one left-to-right isolate: RTL text never reorders the ratios and bounds */
  return '\u2066' + tiers.map(([end, lev], i) => `${lev}× ${end ? '≤' + end : '>' + tiers[i - 1][0]}`).join(' · ') + '\u2069 ' + L('لات', 'lot');
}
/* leverage of a position: what its margin amounts to when the margin is tiered */
function positionLeverage(p){
  if (marginTiers(p.market) && p.margin > 0 && p.size > 0 && p.entry > 0) return (Math.floor(p.size * p.entry / p.margin * 10 + 1e-6) / 10).toFixed(1) + '×';
  return Number.isFinite(Number(p.leverage)) && p.leverage ? p.leverage + '×' : '';
}
function ticketFigures(){
  return PSZ()?.ticketFigures({ mode: SZ.mode, collateral: exactInput('of-collateral') || '', leverage: S.leverage, price: sizingPrice() || '', quantityPrecision: qtyPrecision(),
    quantity: SZ.mode === 'lots' ? PSZ().quantityFromLots(exactInput('of-lots') || '', currentLotSpec()).quantity : exactInput('of-qty') || '', ...tierArgs() }) ?? null;
}
function syncLeverageUI(){
  const tiers = marginTiers();
  $('lev-range').hidden = !!tiers;
  $('lev-range').closest('.lev-box')?.toggleAttribute('data-tiered', !!tiers);
  $('lev-presets').hidden = !!tiers;
  if (tiers){
    const figures = ticketFigures();
    $('lev-val').textContent = figures ? figures.effectiveLeverage + '×' : '—';
    $('lev-val').title = L('اهرم مؤثر این اندازه', 'Effective leverage for this size');
    return;
  }
  $('lev-val').title = '';
  $('lev-val').textContent = S.leverage + '×';
  $('lev-range').value = S.leverage;
  if (typeof paintLevRuler === 'function') paintLevRuler();
}
/* Effective maximum leverage for the selected market. Prop applies the
   Prop-only policy (legacy/prop-leverage.js) together with the market limit
   and any challenge plan limit — the strictest wins, and the backend enforces
   the same ceiling. Perpetual keeps the market's own limit unchanged. */
function isPropTerminal(){ return window.__ofTerminalConfig?.product === 'prop'; }
function maxLeverage(){
  const m = meta();
  if (!m) return null;
  const marketMax = Math.floor(Number(m.maxLeverage));
  if (!isPropTerminal() || !window.OpenfundPropLeverage) return Number.isFinite(marketMax) && marketMax >= 1 ? marketMax : null;
  const plan = (window.__ofServerTP || tp)?.getAccount?.()?.planLeverage ?? null;
  const v = window.OpenfundPropLeverage.maxLeverage(m, S.marketId, plan, (window.__ofServerTP || tp)?.getAccount?.()?.fpTerms);
  return Number.isFinite(v) && v >= 1 ? v : null;
}
function leverageCapNote(max){
  const m = meta();
  if (!isPropTerminal() || !m || !window.OpenfundPropLeverage || max == null) return '';
  const tiers = marginTiers();
  if (tiers) return `${L('مارجین پلکانی', 'Tiered margin')}: ${tierText(tiers)}`;
  const cat = window.OpenfundPropLeverage.category(m, S.marketId);
  const name = cat === 'btc' ? 'BTC' : cat === 'eth' ? 'ETH' : cat ? t('cat.' + (cat === 'commodities' ? 'commodity' : cat)) : '';
  return `${L('حداکثر مجاز پراپ', 'Prop max')} ${max}× · ${name}`;
}
/* Clamp the selected leverage to the effective maximum. A lowered value is
   announced (never silent) so the trader sees the order that will be sent. */
function applyLeverageCap(announce){
  const max = maxLeverage();
  if (max == null) return;
  $('lev-range').max = max;
  const hint = $('lev-cap');
  if (hint) hint.textContent = leverageCapNote(max);
  let changed = false;
  if (S.leverage > max){
    const prev = S.leverage;
    S.leverage = max; changed = true;
    if (announce && $('lev-err')){
      { const e = $('lev-err'); e.textContent = `${L('اهرم به حداکثر مجاز این بازار کاهش یافت', 'Leverage reduced to the market maximum')}: ${prev}× `; const arrowSvg = window.ofArrowSvg || (window.parent !== window && window.parent.ofArrowSvg); /* the React shell owns the arrow primitive */ if (typeof arrowSvg === 'function') e.insertAdjacentHTML('beforeend', arrowSvg('forward')); e.append(` ${max}×`); }
      $('lev-err').hidden = false;
      $('lev-err').classList.add('notice');
    }
  }
  syncLeverageUI();
  renderLevPresets();
  if (changed) computeForm();
}
function renderLevPresets(){
  const maxLev = maxLeverage() ?? 100;
  [...$('lev-presets').querySelectorAll('button')].forEach(b => {
    const v = +b.dataset.lev;
    b.disabled = v > maxLev;
    b.classList.toggle('active', v === S.leverage);
  });
}
/* Graphical leverage ruler (presentation only). The range input above stays
   the control; this paints 41 ticks over 1×..cap (the cap is the range max,
   so values beyond the Prop ceiling are never on the ruler), lights the ticks
   up to the value with a fading ramp, moves the marker and tints the zone. */
const LEV_TICKS = 40;
function paintLevRuler(){
  const r = $('lev-range'), box = $('lev-ruler'), track = $('lev-track');
  if (!r || !box || !track) return;
  const min = Number(r.min) || 1, max = Math.max(min + 1, Number(r.max) || 100);
  const v = Math.min(max, Math.max(min, Number(r.value) || min)), pct = (v - min) / (max - min);
  if (!track.querySelector('.lev-tick')) {
    let html = '';
    for (let i = 0; i <= LEV_TICKS; i++) html += `<i class="lev-tick${i % 10 === 0 ? ' major' : i % 5 === 0 ? ' mid' : ''}" style="--i:${i}"></i>`;
    track.insertAdjacentHTML('afterbegin', html);
  }
  box.style.setProperty('--lev-pct', pct.toFixed(4));
  box.dataset.zone = pct >= 0.75 ? 'high' : pct >= 0.4 ? 'mid' : 'low';
  track.querySelectorAll('.lev-tick').forEach(t => {
    const at = Number(t.style.getPropertyValue('--i')) / LEV_TICKS;
    const on = at <= pct + 1e-6;
    t.classList.toggle('on', on);
    t.style.setProperty('--glow', on && pct > 0 ? (0.25 + 0.75 * (at / pct)).toFixed(3) : '0');
  });
  const scale = $('lev-scale');
  if (scale && scale.dataset.max !== `${min}-${max}`) {
    scale.dataset.max = `${min}-${max}`;
    const stops = [...new Set([min, ...[0.25, 0.5, 0.75].map(f => Math.round(min + (max - min) * f)), max])];
    scale.innerHTML = stops.map(s => `<span style="--at:${((s - min) / (max - min)).toFixed(4)}">${s}×</span>`).join('');
  }
}
/* the mouse wheel over the ruler steps one × at a time */
$('lev-ruler')?.addEventListener('wheel', e => {
  const r = $('lev-range');
  if (r.hidden) return;
  e.preventDefault();
  const next = Math.max(Number(r.min) || 1, Math.min(Number(r.max), Number(r.value) + (e.deltaY < 0 ? 1 : -1)));
  if (String(next) === r.value) return;
  r.value = String(next);
  r.dispatchEvent(new Event('input', { bubbles: true }));
}, { passive: false });
paintLevRuler();
$('lev-range').addEventListener('input', e => {
  S.leverage = Math.max(1, Math.min(maxLeverage() ?? Number($('lev-range').max), +e.target.value));
  if ($('lev-err')?.classList.contains('notice')) $('lev-err').hidden = true;
  syncLeverageUI(); renderLevPresets(); computeForm();
});
$('lev-presets').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  const max = maxLeverage();
  S.leverage = max != null ? Math.min(max, +b.dataset.lev) : +b.dataset.lev;
  if ($('lev-err')?.classList.contains('notice')) $('lev-err').hidden = true;
  syncLeverageUI(); renderLevPresets(); computeForm();
});

$('of-collateral').addEventListener('input', computeForm);
$('of-price').addEventListener('input', computeForm);
$('of-sl').addEventListener('input', computeForm);
$('of-tp').addEventListener('input', computeForm);
document.querySelectorAll('.pct-btns button').forEach(b => b.addEventListener('click', () => {
  if (!tp || tp.canTrade === false) return;
  const avail = tp.getAccount()?.available;
  if (avail == null) return;
  const rate = tp.feeRate?.(S.marketId);
  /* a tiered order never exceeds the first band's ratio: the fee reserve stays sufficient */
  const budget = tp.serverMode && rate != null ? avail / (1 + (marginTiers()?.[0][1] ?? S.leverage) * rate) : avail;
  const v = Math.floor(budget * (+b.dataset.pct) / 100 * 100) / 100;
  $('of-collateral').value = v.toFixed(2);
  if (SZ.mode === 'quantity' && PSZ()){
    /* the largest quantity this budget buys; its collateral (rounded up to
       cents) never exceeds the budget */
    const q = PSZ().quantityFromCollateral({ collateral: v.toFixed(2), leverage: S.leverage, price: sizingPrice() || '', quantityPrecision: qtyPrecision() , ...tierArgs() });
    $('of-qty').value = q && Number(q) > 0 ? q.replace(/\.?0+$/, '') : '';
  }
  if (SZ.mode === 'lots' && PSZ()){
    /* the most lots on the lot grid this budget buys */
    const q = PSZ().quantityFromCollateral({ collateral: v.toFixed(2), leverage: S.leverage, price: sizingPrice() || '', quantityPrecision: qtyPrecision() , ...tierArgs() });
    const lots = q ? PSZ().lotsFloor(q, currentLotSpec()) : null;
    $('of-lots').value = lots && Number(lots) > 0 ? lots : '';
  }
  computeForm();
}));

function marketClosed(){
  const m = meta();
  return !m || m.isOpen === false;
}
function computeForm(){
  if (!$('submit-order')) return;   /* teardown race guard */
  qtRender();
  const m = meta();
  const d = dp();
  const closed = marketClosed();
  $('submit-order').disabled = closed || tp?.canTrade === false;
  if (closed){
    $('of-err').textContent = t('mkt.closed');
    $('of-err').hidden = false;
  }
  renderSizingModes();
  const sizingErr = syncCollateralFromQuantity();
  const collateral = normNum($('of-collateral').value) || 0;
  const price = S.otype === 'market' ? (mark() || 0) : (normNum($('of-price').value) || 0);
  const tiered = marginTiers(), figures = tiered ? ticketFigures() : null;
  const size = tiered ? Number(figures?.quantity || 0) : price > 0 ? collateral * S.leverage / price : 0;
  renderSizeEquivalents(price);
  const notional = tiered ? Number(figures?.notional || 0) : collateral * S.leverage;
  if (tiered) syncLeverageUI();
  const rate = tp?.feeRate ? tp.feeRate(S.marketId) : tp?.readOnly ? null : FEE_RATE;
  $('of-units').textContent = unit() || m ? (m ? m.base : '') : '';
  $('of-size').textContent = size > 0 ? fmt.num(size, m ? Number(m.sizePrecision) || 2 : 2) : '0.000000';
  $('of-notional').textContent = fmt.usd(notional);
  const liq = price > 0 && tp ? tp.liqPrice(S.side, price, S.leverage) : null;
  $('rk-entry').textContent = price > 0 ? fmt.price(price, d) : '—';
  $('rk-entry').className = price > 0 ? 'num' : '';
  $('rk-oracle').textContent = (board.getIndex(S.marketId) || '—');
  $('rk-oracle').className = 'num';
  if (board.getIndex(S.marketId)) $('rk-oracle').textContent = fmt.price(board.getIndex(S.marketId), d);
  $('rk-liq').textContent = liq ? fmt.price(liq, d) : '—';
  $('rk-liq').className = liq ? 'num down' : '';
  $('rk-margin').textContent = tiered ? (figures ? fmt.usd(Number(figures.margin)) : '—') : collateral > 0 ? fmt.usd(collateral) : '—';
  $('rk-fee').textContent = collateral > 0 && rate != null ? fmt.usd(notional * rate) : '—';
  const sl = normNum($('of-sl').value) || null;
  $('rk-maxloss').textContent = rate == null ? '—' : (sl && price > 0)
    ? fmt.usdS((sl - price) * size * (S.side === 'long' ? 1 : -1) - notional * rate * 2)
    : '—';
  $('rk-maxloss').className = 'num down';
  if (!closed && tp){
    const numberErr = ticketNumberError();
    const errs = numberErr ? [numberErr] : sizingErr ? [sizingErr] : tp.validate(buildRequest());
    const errEl = $('of-err');
    if (errs.length){ errEl.textContent = errs[0]; errEl.hidden = false; }
    else errEl.hidden = true;
  }
}

/* one number parser for every field (legacy/numeric-input.js): blank is 0,
   text that is not one clear number is NaN */
function numLang(){ return document.documentElement.lang || window.ofLang; }
function normNum(v){
  const r = window.OpenfundNumericInput.parseDecimal(v, { lang: numLang() });
  return r.ok ? (r.empty ? 0 : r.value) : NaN;
}
function numberError(raw){
  const r = window.OpenfundNumericInput.parseDecimal(raw, { lang: numLang() });
  if (r.ok) return null;
  return r.error === 'ambiguous_number'
    ? L('این عدد دو معنی دارد؛ بدون جداکنندهٔ هزارگان بنویس، مثلاً 1000 یا 1.5.', 'This number can be read two ways. Write it without a thousands separator, for example 1000 or 1.5.')
    : L('مقدار عددی نامعتبر است.', 'Enter a valid number.');
}
/* the first field of the ticket that is not one clear number */
function ticketNumberError(){
  const size = { quantity: 'of-qty', lots: 'of-lots' }[SZ.mode] || 'of-collateral';
  for (const id of [size, ...(S.otype === 'market' ? [] : ['of-price']), 'of-sl', 'of-tp']) {
    const problem = numberError($(id).value);
    if (problem) return problem;
  }
  return null;
}

/* ============================================================
   PROP POSITION SIZING — collateral / quantity / lots
   All modes resolve to the engine's canonical collateral (margin) value in
   #of-collateral; the engine then derives quantity = margin × leverage /
   entry (ROUND_DOWN). Quantity mode keeps the trader's quantity as intent
   and recomputes collateral when price, leverage or market change. Lots
   need an approved contract specification (legacy/position-sizing.js) and
   are shown as unavailable otherwise — no lot size is guessed.
   ============================================================ */
function PSZ(){ return window.OpenfundPositionSizing; }
function exactInput(id){
  const raw = $(id)?.value ?? '';
  const r = window.OpenfundNumericInput.parseDecimal(raw, { lang: numLang() });
  return r.ok ? (r.empty ? '' : r.text) : null;
}
function sizingPrice(){
  const p = S.otype === 'market' ? mark() : normNum($('of-price').value);
  return p > 0 ? String(p) : null;
}
function qtyPrecision(){ const m = meta(); const v = m ? Number(m.sizePrecision) : NaN; return Number.isInteger(v) && v >= 0 && v <= 10 ? v : 10; }
function currentLotSpec(){ return PSZ() ? PSZ().lotSpec(meta(), S.marketId) : { available: false }; }
function setSizeMode(mode){
  if (!isPropTerminal() || !PSZ()) mode = 'collateral';
  if (mode === 'lots' && !currentLotSpec().available) mode = SZ.mode === 'lots' ? 'collateral' : SZ.mode;
  if (mode === 'quantity' && SZ.mode !== 'quantity'){
    /* start from the quantity the current collateral would buy */
    const q = PSZ()?.quantityFromCollateral({ collateral: exactInput('of-collateral') || '', leverage: S.leverage, price: sizingPrice() || '', quantityPrecision: qtyPrecision() , ...tierArgs() });
    $('of-qty').value = q && Number(q) > 0 ? q.replace(/\.?0+$/, '') : '';
  }
  if (mode === 'lots' && SZ.mode !== 'lots'){
    /* start from the lots the current collateral buys (rounded DOWN to the lot step) */
    const q = PSZ()?.quantityFromCollateral({ collateral: exactInput('of-collateral') || '', leverage: S.leverage, price: sizingPrice() || '', quantityPrecision: qtyPrecision() , ...tierArgs() });
    const lots = q ? PSZ().lotsFloor(q, currentLotSpec()) : null;
    $('of-lots').value = lots && Number(lots) > 0 ? lots : '';
  }
  SZ.mode = mode;
  document.querySelectorAll('[data-size-mode]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.sizeMode === mode)));
  $('collateral-field').hidden = mode !== 'collateral';
  $('qty-field').hidden = mode !== 'quantity';
  $('lots-field').hidden = mode !== 'lots';
  computeForm();
}
function renderSizingModes(){
  const box = $('size-mode');
  if (!box) return;
  const on = isPropTerminal() && !!PSZ();
  box.hidden = !on;
  $('size-equiv').hidden = !on;
  if (!on) return;
  const spec = currentLotSpec();
  const lotsBtn = box.querySelector('[data-size-mode="lots"]');
  lotsBtn.disabled = !spec.available;
  lotsBtn.setAttribute('aria-disabled', String(!spec.available));
  lotsBtn.title = spec.available ? '' : lotUnavailableText(spec);
  $('of-lots').disabled = !spec.available;
  if (SZ.mode === 'lots' && !spec.available) setSizeMode('collateral');
  const note = $('size-note');
  if (note){
    /* the lot definition in use is always stated next to the input */
    note.hidden = SZ.mode !== 'lots' || !spec.available;
    if (!note.hidden) note.innerHTML = lotDefinitionHtml(spec);
  }
  $('qty-unit').textContent = meta()?.base || '';
}
/* Lotage texts. The lot is Openfund's own definition per market
   (legacy/position-sizing.js = apps/backend/contract-specs.js, ADR 0064). */
function lotUnavailableText(spec){
  const r = spec && spec.reason;
  if (r === 'non_usd_quote') return L('لاتیج فقط برای بازارهای با ارز مظنهٔ دلار تعریف شده است.', 'Lotage is defined only for USD-quoted markets.');
  return L('برای این بازار لاتیج تعریف نشده است؛ اندازه را با کولترال یا اندازهٔ نماد وارد کنید.', 'No lot is defined for this market; enter the size as collateral or symbol size.');
}
function lotDefinitionText(spec){
  const unit = spec.baseUnit || meta()?.base || '';
  const size = Number(spec.contractSize).toLocaleString('en-US');
  return `${L('هر ۱ لات =', '1 lot =')} ${size} ${unit} (${L('تعریف اوپن‌فاند', 'Openfund definition')}). ${L('حداقل و گام', 'minimum and step')}: ${spec.lotStep} ${L('لات', 'lot')}.`;
}
/* the same definition with the figures isolated for right-to-left text */
function lotDefinitionHtml(spec){
  const unit = spec.baseUnit || meta()?.base || '';
  const size = Number(spec.contractSize).toLocaleString('en-US');
  const amount = `<bdi dir="ltr">${esc(size)} ${esc(unit)}</bdi>`, step = `<bdi dir="ltr">${esc(spec.lotStep)}</bdi>`;
  /* fixed phrases only, so L() can translate them for ar/ru/zh-CN */
  return `${esc(L('هر ۱ لات =', '1 lot ='))} ${amount}<br>${esc(L('تعریف اوپن‌فاند', 'Openfund definition'))} · ${esc(L('حداقل و گام', 'minimum and step'))}: ${step} ${esc(L('لات', 'lot'))}`;
}
/* lots mode: lots → quantity (lots × contract size). The order is sent as
   lots and the engine fills that exact quantity; the collateral shown is the
   estimate at the current price (ADR 0064) */
function syncCollateralFromLots(){
  const spec = currentLotSpec();
  const lots = exactInput('of-lots');
  if (lots === null) return L('لاتیج نامعتبر است.', 'Enter a valid lotage.');
  const price = sizingPrice();
  if (!lots || !price) { $('of-collateral').value = ''; return null; }
  const r = PSZ().quantityFromLots(lots, spec);
  if (!r.ok) return r.reason === 'below_lot_min' ? `${L('حداقل لاتیج', 'Minimum lotage')}: ${spec.lotMin}`
    : r.reason === 'above_lot_max' ? `${L('حداکثر لاتیج', 'Maximum lotage')}: ${spec.lotMax}`
    : r.reason === 'off_lot_step' ? `${L('گام لاتیج', 'Lotage step')}: ${spec.lotStep}` : lotUnavailableText(spec);
  if (!PSZ().quantityOnGrid(r.quantity, qtyPrecision())) return `${L('حداکثر رقم اعشار مجاز برای اندازه', 'Maximum quantity decimals')}: ${qtyPrecision()}`;
  $('of-collateral').value = PSZ().collateralFromQuantity({ quantity: r.quantity, leverage: S.leverage, price, ...tierArgs() }) || '';
  return null;
}
/* quantity mode: the engine fills the exact quantity; the collateral shown
   is the estimate at the current price (rounded UP to cents) */
function syncCollateralFromQuantity(){
  if (SZ.mode === 'lots' && PSZ()) return syncCollateralFromLots();
  if (SZ.mode !== 'quantity' || !PSZ()) return null;
  const q = exactInput('of-qty');
  if (q === null) return L('اندازه نماد نامعتبر است.', 'Enter a valid quantity.');
  const price = sizingPrice();
  if (!q || !price) { $('of-collateral').value = ''; return null; }
  if (!PSZ().quantityOnGrid(q, qtyPrecision())) return `${L('حداکثر رقم اعشار مجاز برای اندازه', 'Maximum quantity decimals')}: ${qtyPrecision()}`;
  const c = PSZ().collateralFromQuantity({ quantity: q, leverage: S.leverage, price, ...tierArgs() });
  $('of-collateral').value = c || '';
  return null;
}
function renderSizeEquivalents(price){
  if ($('size-equiv').hidden || !PSZ()) return;
  const m = meta(), coll = exactInput('of-collateral');
  const q = coll && price ? PSZ().quantityFromCollateral({ collateral: coll, leverage: S.leverage, price: String(price), quantityPrecision: qtyPrecision(), ...tierArgs() }) : null;
  const spec = currentLotSpec();
  const lots = spec.available && q ? PSZ().lotsFromQuantity(q, spec) : null;
  $('eq-lots').textContent = spec.available ? (lots ?? '—') : L('در دسترس نیست', 'Unavailable');
  $('eq-lots').title = spec.available ? lotDefinitionText(spec) : lotUnavailableText(spec);
  $('eq-lots').className = spec.available ? 'num' : 'na';
  $('eq-coll').innerHTML = coll ? `<bdi dir="ltr">${esc(fmt.usd(Number(coll)))}</bdi>` : '—';
}
document.querySelectorAll('[data-size-mode]').forEach(b => b.addEventListener('click', () => { if (!b.disabled) setSizeMode(b.dataset.sizeMode); }));
/* short viewports show the key account row; the toggle reveals the rest */
$('acct-toggle')?.addEventListener('click', () => {
  const open = $('acct-strip').dataset.expanded !== 'true';
  $('acct-strip').dataset.expanded = String(open);
  $('acct-toggle').setAttribute('aria-expanded', String(open));
  $('acct-toggle').setAttribute('aria-label', open ? L('نمایش خلاصهٔ کوتاه حساب', 'Show short account summary') : L('نمایش کامل خلاصهٔ حساب', 'Show full account summary'));
});
$('of-qty')?.addEventListener('input', computeForm);
$('of-lots')?.addEventListener('input', computeForm);

function buildRequest(){
  /* Prop: quantity and lots orders are sent as such and filled exactly */
  const sizeMode = isPropTerminal() && PSZ() ? SZ.mode : 'collateral';
  return {
    market: S.marketId, side: S.side, type: S.otype, leverage: S.leverage,
    sizeMode,
    quantity: sizeMode === 'quantity' ? exactInput('of-qty') || null : null,
    lots: sizeMode === 'lots' ? exactInput('of-lots') || null : null,
    collateral: normNum($('of-collateral').value) || 0,
    price: normNum($('of-price').value) || 0,
    sl: normNum($('of-sl').value) || null, tp: normNum($('of-tp').value) || null
  };
}

$('submit-order').addEventListener('click', async () => {
  if (marketClosed()){ toast(t('mkt.closed'), 'neg'); return; }
  /* quantity and lots first refresh the collateral estimate the request carries */
  const sizingErr = syncCollateralFromQuantity();
  const req = buildRequest();
  const invalid = ticketNumberError();
  const invalidProtection = ['of-sl', 'of-tp'].some(id => $(id).value.trim() && normNum($(id).value) <= 0);
  const errs = invalid ? [invalid] : sizingErr ? [sizingErr] : invalidProtection ? [L('مقدار عددی نامعتبر است.', 'Enter a valid number.')] : tp.validate(req);
  if (errs.length){ $('of-err').textContent = errs[0]; $('of-err').hidden = false; return; }
  const m = meta();
  const d = dp();
  const mk = mark();
  let preview=null;
  if(tp.previewAsync){try{preview=await tp.previewAsync(req)}catch(e){$('of-err').textContent=e.message;$('of-err').hidden=false;return}}
  const entry = preview ? Number(preview.entry_price) : req.type === 'market' ? mk : req.price;
  const figures = marginTiers() ? ticketFigures() : null;
  const size = preview ? Number(preview.quantity) : figures ? Number(figures.quantity) : req.collateral * req.leverage / entry;
  const notional = preview ? Number(preview.notional) : figures ? Number(figures.notional) : req.collateral * req.leverage;
  const liq = preview ? Number(preview.liquidation_price) : tp.liqPrice(req.side, entry, req.leverage);
  const acc = tp.getAccount();
  /* [label, value, technical, extraClass] — presentation only: the values are
     the same ones computed above (nothing is re-rounded here). Technical
     values (symbols, prices, amounts) are isolated LTR so RTL labels never
     reorder them; localized words (direction, order type) keep the page
     direction. One label/value pair per row, so nothing is clipped. */
  const rows = [
    [t('rv.market'), m ? m.symbol : S.marketId, true], [t('rv.dir'), t(req.side === 'long' ? 'rv.side.long' : 'rv.side.short'), false, req.side === 'long' ? 'up' : 'down'],
    [t('rv.otype'), t('ot.' + req.type), false], [t('rv.lev'), marginTiers() ? (figures ? figures.effectiveLeverage + '×' : '—') : req.leverage + '×', true],
    ...(SZ.mode === 'quantity' ? [[L('اندازه درخواستی', 'Requested quantity'), (exactInput('of-qty') || '—') + ' ' + (m ? m.base : ''), true]] : []),
    ...(SZ.mode === 'lots' ? [[L('لاتیج درخواستی', 'Requested lotage'), (exactInput('of-lots') || '—') + ' · ' + lotDefinitionText(currentLotSpec()), true]] : []),
    [preview ? L('اندازه طبق پیش‌نمایش سرور', 'Quantity (server preview)') : t('rv.size'), fmt.num(size, m ? Number(m.sizePrecision) || 2 : 2) + ' ' + (m ? m.base : ''), true],
    [t('rv.notional'), fmt.usd(notional), true],
    [t('rv.collateral'), fmt.usd(preview && marginTiers() ? Number(preview.required_margin) : req.collateral), true], [t('rk.entry'), fmt.price(entry, d), true],
    [t('rv.oracle'), board.getIndex(S.marketId) ? fmt.price(board.getIndex(S.marketId), d) : '—', true],
    [t('rk.liq'), fmt.price(liq, d), true],
    [t('rv.fee'), fmt.usd(preview ? Number(preview.open_fee) : notional * (tp.feeRate?.(S.marketId) ?? FEE_RATE)), true],
    [t('rv.sl'), req.sl ? fmt.price(req.sl, d) : '—', true],
    [t('rv.tp'), req.tp ? fmt.price(req.tp, d) : '—', true],
    [L('مارجین آزاد تخمینی','Estimated free margin'), fmt.usd(preview ? Number(preview.available_margin)-Number(preview.required_margin)-Number(preview.open_fee) : acc.available-req.collateral), true]
  ];
  $('review-body').innerHTML = `<dl class="review-list">` +
    rows.map(([k, v, tech, cls]) => `<div><dt>${esc(k)}</dt><dd class="${tech ? 'num' : ''}${cls ? ' ' + cls : ''}">${tech ? `<bdi dir="ltr">${esc(v)}</bdi>` : esc(v)}</dd></div>`).join('') +
    `</dl>${SZ.mode === 'quantity' && preview && exactInput('of-qty') && Number(preview.quantity) !== Number(exactInput('of-qty')) ? `<p class="review-note size-diff">${esc(L('اندازهٔ نهایی را موتور از کولترال، اهرم و قیمت ورود و دقت نماد محاسبه می‌کند؛ مقدار پیش‌نمایش سرور همان چیزی است که ارسال می‌شود.', 'The engine derives the final quantity from collateral, leverage, entry price and symbol precision; the server-preview quantity is what will be submitted.'))}</p>` : ''}<p class="review-note"><b>${esc(t('rv.exec'))}:</b> ${esc(L('برآورد شبیه‌سازی؛ نتیجهٔ اجرا قطعی نیست','Simulation estimate; execution may differ'))}</p>`;
  $('review-confirm').className = 'uk-button uk-button-primary submit ' + req.side;
  $('review-dialog').showModal();
  pendingOrder = { req, provider: tp };
});
let pendingOrder = null;
$('review-cancel').addEventListener('click', () => { pendingOrder = null; $('review-dialog').close(); });
$('review-dialog').addEventListener('cancel', event => { if ($('review-confirm').disabled) { event.preventDefault(); return; } pendingOrder = null; });
$('review-confirm').addEventListener('click', async () => {
  if (!pendingOrder || $('review-confirm').disabled) return;
  const review = pendingOrder;
  if (review.provider !== tp || tp.canTrade === false) {
    pendingOrder = null; $('review-dialog').close();
    toast(L('وضعیت حساب تغییر کرده است؛ سفارش را دوباره بررسی کنید.', 'Account state changed. Review the order again.'), 'neg');
    return;
  }
  $('review-confirm').disabled = true;
  $('review-cancel').disabled = true;
  try {
    const res = tp.submitAsync ? await tp.submitAsync(review.req) : tp.submit(review.req);
    if (res && res.ok) {
      pendingOrder = null; $('review-dialog').close();
      toast(res.kind === 'position' ? t('toast.position') : t('toast.order'), 'pos');
      renderBottom(); renderAccount();
    } else {
      toast(res && res.errors ? res.errors[0] : 'error', 'neg');
    }
  } catch (error) {
    // Keep the same reviewed request/idempotency identity for an explicit retry.
    toast(L('وضعیت درخواست تأیید نشد؛ پوزیشن‌ها را بررسی کنید یا همین سفارش را دوباره بفرستید.', 'Request status could not be confirmed. Check positions or retry this same review.'), 'neg');
  } finally { $('review-confirm').disabled = false; $('review-cancel').disabled = false; }
});

/* ============================================================
   QUICK TRADE (Chart tab)
   A compact Buy/Sell control over the chart. It owns NO trading logic: it
   builds the same request object as the order form and sends it through the
   active account adapter `tp` (validate → previewAsync → submitAsync), i.e.
   the exact pipeline of the Trading tab. Prices come from the shared
   PriceBoard (no extra subscription). Gains supplies a mark price only, so
   no bid/ask is shown.
   ============================================================ */
const QT = { side: 'long', open: false, amount: '', leverage: null, busy: false,
  req: null, sig: '', status: null, preview: null, previewSig: '', previewErr: '', seq: 0, timer: null, opener: null };
function qtMaxLev(){ return maxLeverage(); }
function qtLeverage(){
  const max = qtMaxLev();
  if (max == null) return null;
  if (QT.leverage == null) QT.leverage = S.leverage;
  QT.leverage = Math.max(1, Math.min(max, Math.floor(Number(QT.leverage)) || 1));
  return QT.leverage;
}
function qtPrice(){
  const p = mark();
  const live = board.status === 'live' && board.markAge(S.marketId) <= 90000;
  return { p, live, ok: !!(p > 0) && live };
}
function qtBuild(){
  return { market: S.marketId, side: QT.side, type: 'market', leverage: qtLeverage() || 1,
    collateral: normNum(QT.amount) || 0, price: 0, sl: null, tp: null };
}
/* one request object (and idempotency key) per distinct intent; an explicit
   retry after an unconfirmed submit reuses it, any edit starts a new one */
function qtRequest(){
  const r = qtBuild(), sig = [r.market, r.side, r.leverage, r.collateral].join('|');
  if (!QT.req || QT.sig !== sig){ QT.req = r; QT.sig = sig; }
  return QT.req;
}
function qtAccountBlocker(){
  if (!tp) return L('حساب در دسترس نیست.', 'Account unavailable.');
  if (marketClosed()) return t('mkt.closed');
  if (tp.canTrade === false) return (tp.validate(qtBuild())[0]) || L('حساب در دسترس نیست.', 'Account unavailable.');
  return null;
}
function qtBlocker(){
  const hard = qtAccountBlocker();
  if (hard) return hard;
  if (!qtPrice().ok || qtLeverage() == null) return t('qt.noPrice');
  const raw = QT.amount.trim();
  if (!raw) return null;
  if (!(normNum(raw) > 0)) return numberError(raw) || t('qt.invalid');
  return tp.validate(qtBuild())[0] || QT.previewErr || null;
}
function qtEdited(){
  /* every edit retires the preview in flight, also one that leaves nothing to preview */
  const seq = ++QT.seq;
  QT.previewErr = ''; QT.preview = null; QT.previewSig = '';
  clearTimeout(QT.timer);
  if (QT.open) qtPreview(seq, 450);
  qtRender();
}
function qtPreview(seq, delay){
  QT.timer = setTimeout(async () => {
    if (seq !== QT.seq || !QT.open) return;
    if (!tp || !tp.previewAsync || qtBlocker() || !(normNum(QT.amount) > 0)) return;
    const req = qtBuild(), sig = [req.market, req.side, req.leverage, req.collateral].join('|');
    try {
      const data = await tp.previewAsync(req);
      if (seq === QT.seq){ QT.preview = data; QT.previewSig = sig; qtRender(); }
    } catch (e) {
      if (seq !== QT.seq) return;
      /* a refusal of this order blocks it until an edit; an outage or an old
         price says nothing about the order, so the preview is asked again */
      if (e && e.temporary) qtPreview(seq, 5000);
      else { QT.previewErr = String(e && e.message || e); qtRender(); }
    }
  }, delay);
}
function qtSetText(id, text){ const el = $(id); if (el && el.textContent !== text) el.textContent = text; }
function qtRender(){
  const root = $('qt-root');
  if (!root || document.body.dataset.layout !== 'chart') return;
  const m = meta(), d = dp(), ps = qtPrice(), lev = qtLeverage(), hard = qtAccountBlocker();
  root.setAttribute('role', 'group'); root.setAttribute('aria-label', t('qt.aria'));
  qtSetText('qt-mode', t('ac.modeVal') + ' · ' + S.marketId);
  const px = $('qt-px');
  px.classList.toggle('stale', !ps.ok);
  px.replaceChildren(document.createTextNode(ps.p > 0 ? fmt.price(ps.p, d) : '—'));
  const tag = document.createElement('small');
  tag.textContent = ps.p > 0 ? t(ps.live ? 'qt.mark' : 'qt.stale') : '';
  px.append(tag);
  for (const id of ['qt-buy', 'qt-sell']){
    const b = $(id); b.disabled = !!hard; b.title = hard || '';
    b.setAttribute('aria-expanded', String(QT.open && QT.side === (id === 'qt-buy' ? 'long' : 'short')));
  }
  const panel = $('qt-panel');
  panel.hidden = !QT.open;
  if (!QT.open) return;
  const title = $('qt-title');
  title.className = 'qt-title ' + QT.side;
  title.textContent = t(QT.side === 'long' ? 'qt.longTitle' : 'qt.shortTitle') + ' · ' + S.marketId;
  $('qt-close').setAttribute('aria-label', t('qt.close'));
  const range = $('qt-lev');
  if (lev != null){ range.max = String(qtMaxLev()); range.value = String(lev); }
  const qtTiers = marginTiers();
  const qtFigures = qtTiers && ps.p > 0 ? PSZ().ticketFigures({ mode: 'collateral', collateral: String(normNum(QT.amount) || ''), leverage: lev || 1, price: String(ps.p), quantityPrecision: qtyPrecision(), ...tierArgs() }) : null;
  range.disabled = lev == null || QT.busy || !!qtTiers;
  range.hidden = !!qtTiers;
  qtSetText('qt-lev-val', qtTiers ? (qtFigures ? qtFigures.effectiveLeverage + '×' : '—') : lev != null ? lev + '×' : '—');
  $('qt-lev-val').title = qtTiers ? `${L('مارجین پلکانی', 'Tiered margin')}: ${tierText(qtTiers)}` : '';
  const acc = tp && tp.getAccount ? tp.getAccount() : null, avail = acc ? acc.available : null;
  qtSetText('qt-avail', avail == null ? '—' : fmt.usd(avail));
  const collateral = normNum(QT.amount) || 0, pv = QT.preview && QT.previewSig === [S.marketId, QT.side, lev || 1, collateral].join('|') ? QT.preview : null;
  const rate = tp && tp.feeRate ? tp.feeRate(S.marketId) : null;
  const notional = qtTiers ? Number(qtFigures?.notional || 0) : collateral * (lev || 0), size = ps.p > 0 ? notional / ps.p : 0;
  const unitTxt = m ? ' ' + m.base : '';
  const q = pv ? Number(pv.quantity) : size;
  qtSetText('qt-size', q > 0 ? fmt.num(q, m ? Number(m.sizePrecision) || 2 : 2) + unitTxt : '—');
  qtSetText('qt-margin', collateral > 0 ? fmt.usd(pv && pv.required_margin != null ? Number(pv.required_margin) : qtFigures ? Number(qtFigures.margin) : collateral) : '—');
  const fee = pv && pv.open_fee != null ? Number(pv.open_fee) : (collateral > 0 && rate != null ? notional * rate : null);
  qtSetText('qt-fee', fee == null ? '—' : fmt.usd(fee));
  const liq = pv && pv.liquidation_price != null ? Number(pv.liquidation_price) : (ps.p > 0 && tp ? tp.liqPrice(QT.side, ps.p, lev || 1) : null);
  qtSetText('qt-liq', liq ? fmt.price(liq, d) : '—');
  document.querySelectorAll('#qt-chips button').forEach(b => { b.disabled = avail == null || !!hard || QT.busy; });
  const err = $('qt-err'), blocker = qtBlocker();
  if (!QT.status && blocker){ err.textContent = blocker; err.className = 'qt-err'; err.hidden = false; }
  else if (QT.status){ err.textContent = QT.status.text; err.className = 'qt-err' + (QT.status.ok ? ' ok' : ''); err.hidden = false; }
  else err.hidden = true;
  const submit = $('qt-submit');
  submit.className = 'uk-button uk-button-primary submit ' + QT.side;
  submit.textContent = QT.busy ? t('qt.sending') : t(QT.side === 'long' ? 'qt.submitLong' : 'qt.submitShort');
  submit.disabled = QT.busy || !!blocker || !(collateral > 0);
  submit.setAttribute('aria-busy', String(QT.busy));
  const input = $('qt-amount');
  if (input.value !== QT.amount) input.value = QT.amount;
  input.disabled = QT.busy;
  input.placeholder = t('qt.amount');
}
function qtOpen(side, opener){
  if (QT.open && QT.side === side){ qtClose(); return; }
  if (QT.side !== side || !QT.open){ QT.req = null; QT.status = null; }
  QT.side = side; QT.open = true; QT.opener = opener;
  qtEdited();
  $('qt-amount').focus();
}
function qtClose(){
  QT.open = false; QT.status = null; clearTimeout(QT.timer); QT.seq++;
  qtRender();
  if (QT.opener && !QT.opener.disabled) QT.opener.focus();
}
async function qtSubmit(){
  if (QT.busy) return;                       /* duplicate-submission guard */
  const blocker = qtBlocker();
  if (blocker || !(normNum(QT.amount) > 0)){ QT.status = { text: blocker || t('qt.invalid'), ok: false }; qtRender(); return; }
  const req = qtRequest(), provider = tp, sig = [req.market, req.side, req.leverage, req.collateral].join('|');
  /* the answer belongs to the market it was sent for */
  const say = text => { if (req.market === S.marketId) QT.status = { text, ok: false }; else toast(req.market + ' · ' + text, 'neg'); };
  QT.busy = true; QT.status = null; qtRender();
  try {
    if (provider.previewAsync && QT.previewSig !== sig){
      try { await provider.previewAsync(req); }
      catch (e) { say(String(e && e.message || e)); return; }
    }
    if (provider !== tp || tp.canTrade === false){
      say(L('وضعیت حساب تغییر کرده است؛ سفارش را دوباره بررسی کنید.', 'Account state changed. Review the order again.'));
      return;
    }
    const res = provider.submitAsync ? await provider.submitAsync(req) : provider.submit(req);
    if (res && res.ok){
      QT.req = null; QT.preview = null; QT.previewSig = '';
      toast(res.kind === 'position' ? t('toast.position') : t('toast.order'), 'pos');
      renderBottom(); renderAccount();
      QT.open = false; QT.status = null;
      if (QT.opener && !QT.opener.disabled) QT.opener.focus();
    } else {
      say(res && res.errors ? res.errors[0] : t('qt.invalid'));
    }
  } catch (error) {
    /* keep QT.req: an explicit retry reuses the same idempotency key */
    say(L('وضعیت درخواست تأیید نشد؛ پوزیشن‌ها را بررسی کنید یا همین سفارش را دوباره بفرستید.', 'Request status could not be confirmed. Check positions or retry this same review.'));
  } finally { QT.busy = false; qtRender(); }
}
if ($('qt-root')){
  $('qt-buy').addEventListener('click', e => qtOpen('long', e.currentTarget));
  $('qt-sell').addEventListener('click', e => qtOpen('short', e.currentTarget));
  $('qt-close').addEventListener('click', qtClose);
  $('qt-amount').addEventListener('input', e => { QT.amount = e.target.value; QT.status = null; qtEdited(); });
  $('qt-amount').addEventListener('keydown', e => { if (e.key === 'Enter'){ e.preventDefault(); qtSubmit(); } });
  $('qt-lev').addEventListener('input', e => { QT.leverage = +e.target.value; QT.status = null; qtEdited(); });
  $('qt-submit').addEventListener('click', qtSubmit);
  $('qt-chips').addEventListener('click', e => {
    const b = e.target.closest('button[data-pct]');
    const avail = tp && tp.getAccount ? tp.getAccount()?.available : null;
    if (!b || b.disabled || avail == null || tp.canTrade === false) return;
    const rate = tp.feeRate?.(S.marketId), lev = qtLeverage() || 1;
    const budget = tp.serverMode && rate != null ? avail / (1 + (marginTiers()?.[0][1] ?? lev) * rate) : avail;
    QT.amount = (Math.floor(budget * (+b.dataset.pct) / 100 * 100) / 100).toFixed(2);
    QT.status = null; qtEdited();
  });
  $('qt-root').addEventListener('keydown', e => { if (e.key === 'Escape' && QT.open){ e.stopPropagation(); qtClose(); } });
  new MutationObserver(qtRender).observe(document.body, { attributes: true, attributeFilter: ['data-layout'] });
}

/* ============================================================
   VELA POSITION OVERLAYS — backend-managed 'position' drawings
   (entry/SL/TP box per open position, symbol-isolated, host-owned:
   user drawings are never touched). Mapping: positionId → drawingId.
   ============================================================ */
const posDrawings = new Map();   /* backend position id → vela drawing id */
const positionEdits = new Map(), positionRiskQueues = new Map();
let syncingPositionDrawings = false;

/* ---------- Chart Settings → Trading ----------
   Per-wallet chart preference, stored with the chart workspace settings
   (legacy/chart-workspace.js: namespaced local cache mirrored to the
   signed-in wallet's server workspace). Display only: hiding markers or an
   information label never touches positions, orders, SL/TP or history. */
const TRADING_PREFS_KEY = 'of-chart-trading';
function tradingPrefs(){
  let v = null;
  try { v = JSON.parse(chartStore.get(TRADING_PREFS_KEY) || 'null'); } catch(e){}
  return {
    showExecMarkers: v?.showExecMarkers !== false,                 /* default: on */
    showPositionInfo: v?.showPositionInfo !== false,               /* default: on */
    hiddenInfo: Array.isArray(v?.hiddenInfo) ? v.hiddenInfo.map(String).slice(0, 200) : []
  };
}
function setTradingPrefs(patch){
  const next = { ...tradingPrefs(), ...patch };
  chartStore.set(TRADING_PREFS_KEY, JSON.stringify(next));
  try { window.OpenfundChartWorkspace?.saveSettings?.(); } catch(e){}
  velaPositionsSync();
  return next;
}
function tradingSettingsSection(){
  return { id: 'trading', title: CL('معاملات', 'Trading'), placement: 'end', rows: [
    { kind: 'heading', id: 'markers', label: CL('نمایش روی نمودار', 'Display on Chart') },
    { kind: 'toggle', id: 'buy-sell-markers', label: CL('نمایش نشانگرهای خرید و فروش', 'Show Buy/Sell Markers'),
      get: () => tradingPrefs().showExecMarkers, set: v => { setTradingPrefs({ showExecMarkers: !!v }); } },
    { kind: 'toggle', id: 'position-info', label: CL('نمایش اطلاعات موقعیت', 'Show Position Information'),
      get: () => tradingPrefs().showPositionInfo, set: v => { setTradingPrefs({ showPositionInfo: !!v, hiddenInfo: [] }); } }
  ] };
}
/* Vela's chart cell pushes its own host sections (status line, advanced,
   timezone, …) and each push replaces the whole list, so the Trading tab is
   appended to every push rather than set once. */
function registerTradingSettings(){
  const r = vc?.chart?.renderer;
  if (!r || typeof r.setSettingsSections !== 'function') return;
  try {
    if (!r.__ofTradingSection){
      const own = r.setSettingsSections.bind(r);
      r.__ofTradingSection = true;
      r.setSettingsSections = sections => {
        r.__ofCellSections = Array.isArray(sections) ? sections.filter(x => x && x.id !== 'trading') : [];
        return own([...r.__ofCellSections, tradingSettingsSection()]);
      };
      /* re-run the cell's own push (it happened before the wrap); an empty
         localization patch changes nothing else */
      vc.workspace?.setLocale?.({});
    } else r.setSettingsSections(r.__ofCellSections || []);
  } catch(e){ /* renderer without a settings dialog */ }
}
/* price → pixel row of the price pane, from Vela's per-frame price-axis hook
   (called on every range/size change: pan, zoom, resize, timeframe). The
   hook returns null, so the built-in axis ticks are unchanged. */
/* Only the release label is decorated; picker handlers and type ids stay Vela-owned. */
function decorateFootprintBeta(root){
  const selector = '.vela-menu-label, .vela-md-row-label';
  for (const label of [root, ...root.querySelectorAll(selector)]) {
    if (!label.matches(selector) || label.textContent !== 'Footprint · Beta' || label.querySelector('.of-chart-beta')) continue;
    const badge = document.createElement('span'); badge.className = 'of-chart-beta'; badge.textContent = 'Beta';
    label.replaceChildren(document.createTextNode('Footprint '), badge);
  }
}
let riskPointer = null, suppressRiskClick = false;
let priceFrame = null, infoLayoutQueued = false;
function installPriceProjection(){
  try {
    vc.chart.renderer.set('priceAxisTicks', ctx => {
      if (ctx && ctx.pane && ctx.pane.kind === 'price' && typeof ctx.priceToY === 'function'){
        priceFrame = { toY: ctx.priceToY, height: ctx.height, min: ctx.min, max: ctx.max, tick: ctx.mintick };
        if (!infoLayoutQueued){ infoLayoutQueued = true; requestAnimationFrame(() => { infoLayoutQueued = false; layoutPositionInfo(); }); }
      }
      return null;
    });
  } catch(e){ priceFrame = null; }
}

function velaPositionsSync(){
  if (!vc || !vc.chart || !vc.chart.drawings) return;
  const dr = vc.chart.drawings;
  const srv = window.__ofServerTP;
  if (!srv){ /* logged out → clear managed overlays only */ velaPositionsClear(); return; }
  const st = srv.state;
  syncingPositionDrawings = true;
  try {
  /* the box spans from the position's open time to "now" */
  const t = Math.floor(serverNow() / 60000) * 60000;
  const want = new Map();  /* positionId → overlay model (positionOverlayModel) */
  for (const p of st.positions){
    if (p.market !== S.marketId) continue;          /* symbol isolation */
    /* A tradable account also gets a box for a position WITHOUT SL/TP: a
       zero-height box (no zones, nothing invented) whose stop/target handles
       sit on the entry so the trader can create a level by dragging. */
    const model = positionOverlayModel(p, { allowEmpty: !!window.__ofServerTP?.canTrade });
    if (model) want.set(p.id, model);               /* read-only and no SL/TP → no box at all */
  }
  /* remove stale/closed (and all when the symbol switched) */
  for (const [pid, did] of [...posDrawings]){
    if (!want.has(pid)){ clearTimeout(positionEdits.get(pid)?.timer); positionEdits.delete(pid); try { dr.remove(did) } catch(e){}; posDrawings.delete(pid); }
  }
  const colors = positionOverlayColors();
  /* a chart rebuild (e.g. a data reload) can drop managed drawings; a
     mapping to a drawing that no longer exists is recreated, not patched */
  const present = new Set((dr.all ? dr.all() : []).filter(d => d.type === 'position' || d.type === 'of-position').map(d => d.id));
  for (const [pid, did] of [...posDrawings]) if (!present.has(did)) posDrawings.delete(pid);
  /* create or update */
  for (const [pid, lv] of want){
    if (positionEdits.has(pid) || riskPointer?.p.id === pid) continue;
    /* The zones start at the candle that contains the confirmed fill
       (openedAt = the engine's fill timestamp) and extend past the latest
       bar into the right-hand region, so a just-opened position is not a
       sliver under the price axis. */
    const { start, end } = positionSpan(lv.openedAt, t);
    /* Vela's position tool is [entry, stop, target]. A missing level sits on
       the entry, so its zone has zero height and is not painted or labelled. */
    const anchors = [
      { time: start, price: lv.entry },
      { time: end, price: lv.stop ?? lv.entry },
      { time: end, price: lv.target ?? lv.entry }
    ];
    /* Labels: only price-distance % and level prices from the real position.
       The tool's own "Loss · Size" line is derived from a hypothetical
       balance × risk % and is never shown; the R:R header only when both
       levels exist (it is then the conventional |TP−E| / |E−SL|). */
    /* Vela applies per-type options only under `props` (DrawingStore.update) */
    /* Both levels are draggable on a tradable account: an existing level
       moves, a missing one (handle on the entry, at the box's right end) is
       created by dragging it off the entry — the dropped price goes to the
       position API and only the confirmed position is drawn afterwards. The
       executed entry and the box itself are fixed (of-position type,
       packages/openfund-charts/src/openfund-drawings.ts). Labels are painted
       only during a drag; the right-hand information label carries them. */
    const editable = window.__ofServerTP?.canTrade ? ['stop', 'target'] : [];
    const missing = [lv.stop == null && 'stop', lv.target == null && 'target'].filter(Boolean);
    const props = {
      anchors,
      locked: !editable.length,
      style: { lineColor: colors.entry, lineWidth: 1, lineStyle: 'solid' },
      props: {
        showText: false, showPrices: true, showLossSize: false,
        showHeader: lv.ratio != null, showStopLabel: lv.stop != null, showTargetLabel: lv.target != null,
        profitColor: colors.profit, lossColor: colors.loss, ofSide: lv.side, ofEditable: editable, ofMissing: missing,
        ofQuantity: st.positions.find(p => p.id === pid)?.size, ofCurrency: st.positions.find(p => p.id === pid)?.currency,
        ofPrecision: Number(board.getMeta(S.marketId)?.pricePrecision ?? 2), ofTick: priceFrame?.tick
      }
    };
    const did = posDrawings.get(pid);
    if (did != null){
      try { dr.update(did, props) } catch(e){ posDrawings.delete(pid); }
    } else {
      try {
        const d = dr.add('of-position', { paneId: 'price', anchors }) || dr.add('position', { paneId: 'price', anchors });
        if (d && d.id){
          posDrawings.set(pid, d.id);
          try { dr.update(d.id, props) } catch(e){}
        }
      } catch(e){ /* renderer without drawing support — table still works */ }
    }
  }
  syncEntryBoundaries(dr, st, t);
  syncExecutionMarkers(dr, st);
  renderPositionInfo(st);
  } finally { syncingPositionDrawings = false; }
}
/* ---------- candle mapping (chart timeframe → bucket) ---------- */
function chartTimeframe(){ return String(vc?.chart?.market?.timeframe ?? S.tf); }
/* the same candles the chart data is built from, so any typed timeframe,
   weeks and months included, has overlays on its own candles */
function chartBar(){
  const tf = chartTimeframe();
  try { return window.OpenfundGains.candleSpec(tf); }
  catch(e){ return { interval: '1m', ms: 60000, start: time => Math.floor(Number(time) / 60000) * 60000 }; }
}
const serverNow = () => window.OpenfundServerClock?.now() ?? Date.now();
/* UTC bucket start of the candle containing `time` (Gains candles are UTC-aligned) */
function positionSpan(openedAt, now){ return window.OpenfundPositionOverlay.span(openedAt, now, chartBar(), 12); }

/* ---------- entry boundary: "نقطه ورود" at the authoritative entry ----------
   One locked horizontal segment per open position on this market, from the
   entry candle to the right edge of the zones. It is drawn for every open
   position (also without SL/TP) and uses the position's own entry price —
   never the current mark. */
const entryDrawings = new Map();   /* positionId → { id, sig } */
function syncEntryBoundaries(dr, st, now){
  const want = new Map();
  for (const p of st.positions) if (p.market === S.marketId && Number(p.entry) > 0) want.set(p.id, p);
  const present = new Set((dr.all ? dr.all() : []).map(d => d.id));
  for (const [pid, e] of [...entryDrawings]){
    if (!want.has(pid) || !present.has(e.id)){ if (present.has(e.id)) try { dr.remove(e.id) } catch(err){}; entryDrawings.delete(pid); }
  }
  const light = document.documentElement.dataset.theme === 'light';
  const color = light ? '#3F4C44' : '#D4E3D8';
  const d = Number(board.getMeta(S.marketId)?.pricePrecision ?? 2);
  for (const [pid, p] of want){
    const { start, end } = positionSpan(p.openedAt, now);
    /* the right-hand information label carries the entry price: the line
       itself stays unlabelled to keep the candles readable */
    const label = '';
    const sig = [start, end, p.entry, label, color].join('|');
    const cur = entryDrawings.get(pid);
    if (cur && cur.sig === sig) continue;
    const patch = { anchors: [{ time: start, price: Number(p.entry) }, { time: end, price: Number(p.entry) }], locked: true,
      style: { lineColor: color, lineWidth: 1, lineStyle: 'dashed' },
      text: { value: label, color, size: 'tiny', bold: false, place: 'start' } };
    if (cur){ try { dr.update(cur.id, patch); cur.sig = sig; continue; } catch(err){ entryDrawings.delete(pid); } }
    try {
      const drw = dr.add('trendline', { paneId: 'price', anchors: patch.anchors });
      if (drw && drw.id){ entryDrawings.set(pid, { id: drw.id, sig }); try { dr.update(drw.id, patch) } catch(err){} }
    } catch(err){ /* renderer without drawing support */ }
  }
}

/* ---------- BUY / SELL execution markers ----------
   Source: confirmed fills only — each Prop position's opened_at is written by
   the engine when the order fills (market, or a triggered limit/stop);
   pending, cancelled and rejected orders never create a position, so they
   never create a marker. Partial closes share the original fill (same root
   position), so they are counted once. Fills are grouped per candle bucket
   and side for the chart's current timeframe: a long fill is a green BUY
   below the candle's low, a short fill a red SELL above its high; several
   fills in one candle show a count (×n). */
const execMarkers = new Map();     /* `${bucket}|${side}` → { id, sig } */
const candleRanges = new Map();    /* `${symbol}|${tf}|${bucket}` → {high, low} | 'pending' | null */
let liveBar = null;
function candleRange(bucket, bar){
  if (liveBar && Number(liveBar.time) === bucket) return { high: Number(liveBar.high), low: Number(liveBar.low) };
  const key = `${S.marketId}|${chartTimeframe()}|${bucket}`;
  const hit = candleRanges.get(key);
  if (hit === 'pending') return undefined;
  if (hit !== undefined) return hit;
  if (!G?.fetchCandles) { candleRanges.set(key, null); return null; }
  candleRanges.set(key, 'pending');
  const market = S.marketId;
  /* a candle the API does not serve itself is the range of its parts */
  G.fetchCandles(market, bar.interval, bucket, bar.start(bucket + bar.ms) - 1).then(parts => {
    const own = parts.filter(b => bar.start(b.time) === bucket);
    candleRanges.set(key, own.length ? { high: Math.max(...own.map(b => b.high)), low: Math.min(...own.map(b => b.low)) } : null);
  }).catch(() => candleRanges.set(key, null)).finally(() => { if (S.marketId === market) velaPositionsSync(); });
  return undefined;
}
function syncExecutionMarkers(dr, st){
  const PO = window.OpenfundPositionOverlay;
  if (!PO?.executionGroups) return;
  /* Chart Settings → Trading → Show Buy / Sell Markers (display only) */
  if (!tradingPrefs().showExecMarkers){
    for (const m of execMarkers.values()) try { dr.remove(m.id) } catch(err){}
    execMarkers.clear();
    syncExecutionMarks(new Map());
    return;
  }
  const bar = chartBar();
  const groups = PO.executionGroups(PO.executionFills([...(st.positions || []), ...(st.history || [])], S.marketId), bar);
  const present = new Set((dr.all ? dr.all() : []).map(d => d.id));
  for (const [key, m] of [...execMarkers]){
    if (!groups.has(key) || !present.has(m.id)){ if (present.has(m.id)) try { dr.remove(m.id) } catch(err){}; execMarkers.delete(key); }
  }
  const light = document.documentElement.dataset.theme === 'light';
  const buy = light ? '#12965D' : '#82E7BD', sell = light ? '#C0453E' : '#E89483';
  for (const [key, g] of groups){
    const range = candleRange(g.bucket, bar);
    if (range === undefined) continue;                 /* candle still loading */
    const long = g.side === 'long';
    const price = PO.markerPrice(g, range), label = g.label;
    const color = long ? buy : sell;
    const sig = [g.bucket, price, label, color].join('|');
    const cur = execMarkers.get(key);
    if (cur && cur.sig === sig) continue;
    /* compact marker: 7px triangle 3px off the wick, 10px label beyond it */
    const patch = { anchors: [{ time: g.bucket, price }], locked: true, style: { lineColor: color, lineWidth: 1, lineStyle: 'solid' },
      text: { value: label, color, size: 'tiny', bold: false } };
    if (cur){ try { dr.update(cur.id, patch); cur.sig = sig; continue; } catch(err){ execMarkers.delete(key); } }
    try {
      const drw = dr.add(long ? 'of-exec-buy' : 'of-exec-sell', { paneId: 'price', anchors: patch.anchors })
        || dr.add(long ? 'arrowmarkup' : 'arrowmarkdown', { paneId: 'price', anchors: patch.anchors });
      if (drw && drw.id){ execMarkers.set(key, { id: drw.id, sig }); try { dr.update(drw.id, patch) } catch(err){} }
    } catch(err){ /* renderer without drawing support */ }
  }
  syncExecutionMarks(groups);
}
/* Execution details: the same fills on Vela's timeline-marks lane, which
   clusters per bar and opens a popup listing every individual fill. */
function syncExecutionMarks(groups){
  const marks = vc?.chart?.marks;
  if (!marks || typeof marks.set !== 'function') return;
  try {
    if (!syncExecutionMarks.defined && typeof marks.defineGroup === 'function'){ marks.defineGroup({ id: 'of-executions', label: CL('اجرای معاملات', 'Executions') }); syncExecutionMarks.defined = true; }
    const d = Number(board.getMeta(S.marketId)?.pricePrecision ?? 2);
    const list = [];
    for (const g of groups.values()) for (const f of g.fills){
      const long = f.side === 'long';
      list.push({ id: 'of-fill-' + f.id, time: f.time, group: 'of-executions', title: long ? 'BUY' : 'SELL',
        glyph: { shape: 'circle', color: long ? '#12965D' : '#C0453E', letter: long ? 'B' : 'S' },
        tooltip: `${long ? 'BUY' : 'SELL'} · ${fmt.price(f.price, d)}`,
        content: { panel: { items: [
          { type: 'field', label: t('rv.market'), value: S.marketId },
          { type: 'field', label: t('pos.entry'), value: fmt.price(f.price, d) },
          { type: 'field', label: CL('زمان اجرا (UTC)', 'Filled (UTC)'), value: new Date(f.time).toISOString().replace('T', ' ').slice(0, 19) },
          { type: 'field', label: CL('شناسه موقعیت', 'Position ID'), value: '#' + f.id }
        ] } } });
    }
    const sig = list.map(m => m.id + m.time).join(',') + '|' + S.marketId;
    if (syncExecutionMarks.sig === sig) return;
    syncExecutionMarks.sig = sig;
    marks.set(list);
  } catch(err){ /* marks surface unavailable — the arrows still show */ }
}
/* every host-managed drawing (never persisted, never a user drawing) */
function managedDrawingIds(){
  return new Set([...posDrawings.values(), ...[...entryDrawings.values()].map(e => e.id), ...[...execMarkers.values()].map(m => m.id)]);
}
function positionOverlayModel(p, opts){ return window.OpenfundPositionOverlay ? window.OpenfundPositionOverlay.model(p, opts) : null; }
function positionOverlayColors(){
  const light = document.documentElement.dataset.theme === 'light';
  return light ? { profit: '#12965D', loss: '#C0453E', entry: '#3F4C44' } : { profit: '#82E7BD', loss: '#E89483', entry: '#D4E3D8' };
}
/* ---------- right-hand position information labels ----------
   One compact label per open position of this market, on the right of the
   plot next to the price axis, at the entry's row (collision-free when
   several positions are open). LONG/SHORT · entry · SL · TP · R from the
   confirmed position; a pending SL/TP drag shows its proposed values marked
   as unconfirmed. The × hides the LABEL only (never closes, cancels or
   edits anything); the restore chip or Chart Settings → Trading brings it
   back. On narrow screens a label shows side + entry and expands on tap. */
let infoExpanded = null;
function renderPositionInfo(st){
  if (riskPointer && window.__ofServerTP === riskPointer.srv) return;
  const host = document.getElementById('chart-host');
  if (!host) return;
  let el = document.getElementById('pos-rr-legend');
  const prefs = tradingPrefs();
  const list = (st?.positions || []).filter(p => p.market === S.marketId && Number(p.entry) > 0);
  if (!list.length || !prefs.showPositionInfo){ if (el) el.remove(); return; }
  if (!el){ el = document.createElement('div'); el.id = 'pos-rr-legend'; el.className = 'pos-rr-legend'; el.setAttribute('aria-label', CL('اطلاعات موقعیت‌ها', 'Position information')); host.appendChild(el); }
  const d = Number(board.getMeta(S.marketId)?.pricePrecision ?? 2);
  const hidden = new Set(prefs.hiddenInfo);
  const items = [];
  for (const p of list){
    const id = String(p.id);
    if (hidden.has(id)) continue;
    const pending = positionEdits.get(p.id);
    const m = positionOverlayModel(pending ? { ...p, sl: pending.sl, tp: pending.tp } : p) || { side: p.side === 'short' ? 'short' : 'long', entry: Number(p.entry), stop: null, target: null, ratio: null };
    const long = m.side === 'long';
    const open = infoExpanded === id;
    items.push({ id, entry: m.entry, html:
      `<div class="pos-rr-chip${pending ? ' pending' : ''}${open ? ' open' : ''}" data-pos-rr="${esc(id)}" role="group" aria-label="${esc((long ? 'LONG' : 'SHORT') + ' #' + id)}">` +
        `<button type="button" class="pos-rr-main" data-pos-rr-toggle="${esc(id)}" aria-expanded="${open}" title="#${esc(id)}">` +
          `<b class="${long ? 'up' : 'down'}">${long ? 'LONG' : 'SHORT'}</b><bdi dir="ltr">${esc(fmt.price(m.entry, d))}</bdi></button>` +
        `<span class="pos-rr-detail">` +
          positionLevelControl(p, 'sl', m.stop, d, pending) + positionLevelControl(p, 'tp', m.target, d, pending) +
          `<span class="pos-rr-ratio" title="R:R"><bdi dir="ltr">${m.ratio != null ? '1:' + m.ratio.toFixed(2) : 'R —'}</bdi></span>` +
          (pending ? `<span class="pos-rr-pending">${esc(CL('در انتظار تأیید', 'Unconfirmed'))}</span>` : '') +
        `</span>` +
        `<button type="button" class="pos-rr-hide" data-pos-rr-hide="${esc(id)}" aria-label="${esc(CL('پنهان کردن این برچسب (موقعیت بسته نمی‌شود)', 'Hide this label (does not close the position)'))}" title="${esc(CL('پنهان کردن برچسب', 'Hide label'))}">×</button>` +
      `</div>` });
  }
  const hiddenHere = list.filter(p => hidden.has(String(p.id))).length;
  const restore = hiddenHere ? `<button type="button" class="pos-rr-restore" data-pos-rr-restore="1">${esc(CL('نمایش اطلاعات موقعیت', 'Show position info'))} <bdi dir="ltr">(${hiddenHere})</bdi></button>` : '';
  const html = items.map(i => i.html).join('') + restore;
  if (el.dataset.html !== html){ el.innerHTML = html; el.dataset.html = html; }
  el._items = items.map(i => ({ id: i.id, entry: i.entry }));
  layoutPositionInfo();
}
/* Separate pointer handles remain discoverable when both anchors coincide.
   Touch capture prevents panning; keyboard/click uses the existing dialog. */
function positionLevelControl(p, level, value, precision, pending){
  const label = level.toUpperCase(), editable = window.__ofServerTP?.canTrade;
  const estimate = value != null ? window.OpenfundPositionOverlay.estimate(p, value) : null;
  const detail = estimate ? `${estimate.gross >= 0 ? '+' : ''}${estimate.gross.toFixed(2)} ${estimate.currency} (${estimate.percent >= 0 ? '+' : ''}${estimate.percent.toFixed(2)}%)` : '';
  const hint = CL('برآورد سود و زیان ناخالص؛ بدون کارمزد، اسپرد و لغزش', 'Estimated gross PnL; excludes fees, spread and slippage');
  return `<span class="pos-risk-level ${level === 'sl' ? 'down' : 'up'}" dir="ltr">` +
    `<button type="button" class="pos-risk-handle" data-risk-drag="${esc(String(p.id))}" data-level="${level}" ${!editable || pending ? 'disabled' : ''} title="${esc(hint)}" aria-label="${esc((value == null ? 'Add ' : 'Move ') + label + ': drag vertically, or press Enter to edit')}">` +
    `<span>${value == null ? '+ ' : '↕ '}${label}</span><bdi dir="ltr">${value != null ? esc(fmt.price(value, precision)) : ''}</bdi>` +
    (detail ? `<small>${esc(detail)}</small>` : '') + `</button>` +
    (value != null && editable ? `<button type="button" class="pos-risk-remove" data-risk-remove="${esc(String(p.id))}" data-level="${level}" aria-label="Remove ${label}" ${pending ? 'disabled' : ''}>×</button>` : '') + `</span>`;
}
document.addEventListener('pointerdown', e => {
  const button = e.target?.closest?.('[data-risk-drag]');
  if (!button || button.disabled || e.button !== 0 || !priceFrame) return;
  const srv = window.__ofServerTP, p = srv?.state.positions.find(p => String(p.id) === button.dataset.riskDrag);
  if (!p || !srv.canTrade || positionEdits.has(p.id)) return;
  e.preventDefault(); e.stopPropagation();
  button.focus({ preventScroll: true });
  button.setPointerCapture(e.pointerId);
  const level = button.dataset.level;
  const base = Number(p[level]) > 0 ? Number(p[level]) : Number(p.entry);
  riskPointer = { button, pointerId: e.pointerId, srv, p, level, startY: e.clientY, baseY: priceFrame.toY(base), frame: priceFrame, moved: false, price: base };
}, true);
document.addEventListener('pointermove', e => {
  const drag = riskPointer;
  if (!drag || e.pointerId !== drag.pointerId) return;
  e.preventDefault(); e.stopPropagation();
  if (!drag.moved && Math.abs(e.clientY - drag.startY) < 6) return;
  drag.moved = true;
  const PO = window.OpenfundPositionOverlay, precision = Number(board.getMeta(drag.p.market)?.pricePrecision ?? 2);
  const raw = PO.priceAtY(drag.frame, drag.baseY + e.clientY - drag.startY);
  drag.price = PO.snapPrice(raw, precision, drag.frame.tick);
  const proposed = { sl: drag.p.sl, tp: drag.p.tp, [drag.level]: drag.price };
  drag.edit = PO.riskEdit(drag.p, proposed, precision, { allowCreate: true });
  let preview = document.getElementById('pos-risk-preview');
  if (!preview){ preview = document.createElement('div'); preview.id = 'pos-risk-preview'; preview.setAttribute('role', 'status'); document.getElementById('chart-host')?.appendChild(preview); }
  const est = PO.estimate(drag.p, drag.price);
  preview.textContent = `${drag.level.toUpperCase()} ${fmt.price(drag.price, precision)} · ${est ? (est.gross >= 0 ? '+' : '') + est.gross.toFixed(2) + ' ' + est.currency + ' (' + est.percent.toFixed(2) + '%)' : ''} · ${drag.edit.error ? 'Invalid level' : 'Estimated gross PnL; excludes fees, spread and slippage'}`;
  const did = posDrawings.get(drag.p.id), drawing = vc?.chart?.drawings?.all().find(d => d.id === did);
  if (drawing && !drag.edit.error){
    const anchors = drawing.anchors.map(a => ({ ...a })); anchors[drag.level === 'sl' ? 1 : 2].price = drag.price;
    syncingPositionDrawings = true;
    try { vc.chart.drawings.update(did, { anchors, style: { lineStyle: 'dashed' } }); } finally { syncingPositionDrawings = false; }
  }
}, { capture: true, passive: false });
function finishRiskPointer(e, cancel){
  const drag = riskPointer;
  if (!drag || (e.pointerId != null && e.pointerId !== drag.pointerId)) return;
  riskPointer = null; suppressRiskClick = drag.moved;
  setTimeout(() => { suppressRiskClick = false; }, 0);
  document.getElementById('pos-risk-preview')?.remove();
  try { drag.button.releasePointerCapture(drag.pointerId); } catch(error){}
  if (!cancel && drag.moved && drag.edit?.changed && !drag.edit.error && window.__ofServerTP === drag.srv && S.marketId === drag.p.market) {
    const latest = drag.srv.state.positions.find(p => p.id === drag.p.id);
    if (latest) submitPositionRisk(drag.p.id, { sl: latest.sl, tp: latest.tp, [drag.level]: drag.edit[drag.level] });
  }
  else { velaPositionsSync(); if (!cancel && drag.edit?.error) toast(CL('قیمت انتخاب‌شده برای این حد معتبر نیست.', 'The selected protection price is invalid.'), 'neg'); }
}
document.addEventListener('pointerup', e => finishRiskPointer(e, false), true);
document.addEventListener('pointercancel', e => finishRiskPointer(e, true), true);
document.addEventListener('lostpointercapture', e => finishRiskPointer(e, true), true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && riskPointer){ e.preventDefault(); e.stopPropagation(); finishRiskPointer(e, true); } }, true);
document.addEventListener('click', e => {
  const button = e.target?.closest?.('[data-risk-remove], [data-risk-drag]');
  if (!button || button.disabled) return;
  e.preventDefault(); e.stopPropagation();
  if (suppressRiskClick){ suppressRiskClick = false; return; }
  const id = button.dataset.riskRemove || button.dataset.riskDrag;
  const p = window.__ofServerTP?.state.positions.find(p => String(p.id) === id);
  if (!p || positionEdits.has(p.id)) return;
  if (button.hasAttribute('data-risk-remove')) submitPositionRisk(p.id, { sl: p.sl, tp: p.tp, [button.dataset.level]: null });
  else openSltpDialog(p);
}, true);
/* place each label at its entry row (Vela's price projection), without overlaps */
function layoutPositionInfo(){
  const el = document.getElementById('pos-rr-legend');
  const host = document.getElementById('chart-host');
  if (!el || !host || !el._items) return;
  const PO = window.OpenfundPositionOverlay;
  const canvas = host.querySelector('canvas');
  const hostRect = host.getBoundingClientRect();
  const paneTop = canvas ? canvas.getBoundingClientRect().top - hostRect.top : 0;
  const chips = new Map([...el.querySelectorAll('.pos-rr-chip')].map(c => [c.dataset.posRr, c]));
  const height = priceFrame?.height || (canvas ? canvas.getBoundingClientRect().height : host.clientHeight);
  const items = el._items.map(i => {
    let y = null;
    if (priceFrame){ try { const v = priceFrame.toY(i.entry); if (Number.isFinite(v) && v >= 0 && v <= height) y = v; } catch(e){} }
    return { id: i.id, y, h: chips.get(i.id)?.offsetHeight || 22 };
  });
  const restore = el.querySelector('.pos-rr-restore');
  const reserve = restore ? restore.offsetHeight + 6 : 0;
  const placed = PO?.stackLabels ? PO.stackLabels(items, { top: 6, bottom: height - 6 - reserve, gap: 4 }) : items.map((it, k) => ({ id: it.id, top: 6 + k * (it.h + 4) }));
  for (const p of placed){ const c = chips.get(p.id); if (c) c.style.top = (paneTop + p.top) + 'px'; }
  if (restore) restore.style.top = (paneTop + Math.max(6, height - restore.offsetHeight - 6)) + 'px';
}
window.addEventListener('resize', () => requestAnimationFrame(layoutPositionInfo));
document.addEventListener('click', e => {
  const target = e.target && e.target.closest ? e.target : null;
  if (!target) return;
  const hide = target.closest('[data-pos-rr-hide]');
  if (hide){
    /* hides the information label only — the position, its orders and SL/TP are untouched */
    const prefs = tradingPrefs();
    setTradingPrefs({ hiddenInfo: [...new Set([...prefs.hiddenInfo, hide.dataset.posRrHide])] });
    return;
  }
  if (target.closest('[data-pos-rr-restore]')){ setTradingPrefs({ hiddenInfo: [] }); return; }
  const toggle = target.closest('[data-pos-rr-toggle]');
  if (toggle){
    const id = toggle.dataset.posRrToggle;
    infoExpanded = infoExpanded === id ? null : id;
    renderPositionInfo(window.__ofServerTP?.state);
    const did = [...posDrawings].find(([pid]) => String(pid) === id)?.[1];
    if (did != null && vc?.chart?.drawings) try { vc.chart.drawings.select(did) } catch(err){}
  }
});
function velaPositionsClear(){
  for (const edit of positionEdits.values()) clearTimeout(edit.timer);
  positionEdits.clear();
  if (!vc || !vc.chart || !vc.chart.drawings) return;
  for (const [, did] of [...posDrawings]){ try { vc.chart.drawings.remove(did) } catch(e){} }
  for (const e of [...entryDrawings.values(), ...execMarkers.values()]){ try { vc.chart.drawings.remove(e.id) } catch(err){} }
  posDrawings.clear(); entryDrawings.clear(); execMarkers.clear();
  try { vc.chart.marks?.set?.([]); syncExecutionMarks.sig = ''; } catch(err){}
  renderPositionInfo(null);
}

/* ============================================================
   VELA DRAWINGS PERSISTENCE — user drawings + tool defaults survive
   page refresh and market switches (per-symbol, localStorage).
   Vela API: chart.drawings.toJSON() / fromJSON(doc),
   chart.renderer.getConfig() / applyConfig(config),
   setToolDefaults(toolDefaults()).
   Position overlays are NOT saved here (rebuilt from backend state).
   ============================================================ */
const VELA_DRAW_KEY = (sym) => 'of-vela-drawings-' + sym;
let velaRestored = false;   /* saves are skipped until the initial restore completes */
const VELA_CONF_KEY = 'of-vela-config';
const VELA_TOOLS_KEY = 'of-vela-tools';
/* per-identity local cache (guest → original keys; signed-in wallet →
   namespaced keys hydrated from its server workspace) */
const chartStore = {
  get(k){ const W = window.OpenfundChartWorkspace; try { return W ? W.getLocal(k) : localStorage.getItem(k); } catch(e){ return null; } },
  set(k, v){ const W = window.OpenfundChartWorkspace; try { if (W) W.setLocal(k, v); else localStorage.setItem(k, v); } catch(e){} }
};
/* a newer save from another tab/device won the revision race: re-apply it
   (only the current symbol's drawings can be applied live) */
window.addEventListener('of-chart-workspace-remote', e => {
  if (!vc?.chart?.drawings || e.detail?.scope !== S.marketId) return;
  velaRestoreDrawings(); posDrawings.clear(); entryDrawings.clear(); execMarkers.clear(); velaPositionsSync();
  toast(CL('نمودار از نشست دیگری به‌روز شد.', 'Chart updated from another session.'), 'info');
});

function velaSaveDrawings(){
  if (!vc || !vc.chart || !vc.chart.drawings) return;
  if (!velaRestored) return;   /* don't overwrite saved drawings before restore */
  try {
    const fullDoc = vc.chart.drawings.toJSON();
    const posIds = managedDrawingIds();
    if (fullDoc && Array.isArray(fullDoc.drawings)){
      fullDoc.drawings = fullDoc.drawings.filter(d => !posIds.has(d.id));
    }
    chartStore.set(VELA_DRAW_KEY(S.marketId), JSON.stringify(fullDoc));
    /* renderer config + tool defaults (once, not per symbol) */
    const conf = vc.chart.renderer.getConfig ? vc.chart.renderer.getConfig() : null;
    if (conf) chartStore.set(VELA_CONF_KEY, JSON.stringify(conf));
    const tools = vc.chart.drawings.toolDefaults ? vc.chart.drawings.toolDefaults() : null;
    if (tools) chartStore.set(VELA_TOOLS_KEY, JSON.stringify(tools));
    /* mirror to the signed-in wallet's server workspace (debounced) */
    const W = window.OpenfundChartWorkspace;
    if (W) { W.saveSymbol(S.marketId, fullDoc); W.saveSettings(); }
  } catch(e){ /* storage full or private mode — silently skip */ }
}

function velaRestoreDrawings(){
  if (!vc || !vc.chart || !vc.chart.drawings) return;
  try {
    const raw = chartStore.get(VELA_DRAW_KEY(S.marketId));
    const doc = JSON.parse(raw || 'null');
    if (doc && doc.drawings) {
      vc.chart.drawings.fromJSON(doc);
      /* fromJSON replaced every drawing (overlays included) and Vela may
         reuse their ids: forget every managed mapping so a user drawing is
         never mistaken for an overlay; the next sync rebuilds them */
      posDrawings.clear();
      entryDrawings.clear();
      execMarkers.clear();
      }
    velaRestored = true;   /* allow saves from now on */
    const conf = JSON.parse(chartStore.get(VELA_CONF_KEY) || 'null');
    if (conf && vc.chart.renderer.applyConfig) vc.chart.renderer.applyConfig(conf);
    // Restore user cosmetics first, then enforce the app-owned canvas palette.
    vc.setTheme(chartThemeName());
    const tools = JSON.parse(chartStore.get(VELA_TOOLS_KEY) || 'null');
    if (tools && vc.chart.drawings.setToolDefaults) vc.chart.drawings.setToolDefaults(tools);
  } catch(e){ /* corrupted JSON — start fresh */ }
}

function velaClearDrawings(){
  if (!vc || !vc.chart || !vc.chart.drawings) return;
  try { vc.chart.drawings.fromJSON({ drawings: [] }) } catch(e){}
  posDrawings.clear();
  entryDrawings.clear();
  execMarkers.clear();
}

/* ============================================================
   SL/TP DRAG-EDIT on chart — when the user drags the stop or target
   handle of a backend position overlay, update the backend protection.
   Vela events: drawing:edited → check if it's one of our position
   drawings → extract stop/target prices → PUT /trading/positions/:id/protection
   Reverts the chart position if the backend rejects.
   ============================================================ */
function onPositionDrawingEdited(drawingId){
  if (syncingPositionDrawings || !vc?.chart?.drawings) return;
  const pair = [...posDrawings].find(([, id]) => id === drawingId);
  if (!pair) return;
  const srv = window.__ofServerTP;
  const posId = pair[0], p = srv?.state.positions.find(p => p.id === posId);
  if (positionEdits.has(posId)) return;
  const d = vc.chart.drawings.all().find(d => d.id === drawingId);
  /* anything that is not a valid SL/TP edit is put back to the confirmed state */
  const restore = msg => { if (msg) toast(msg, 'neg'); positionEdits.delete(posId); velaPositionsSync(); };
  if (!srv?.canTrade || !p || !d?.anchors || d.anchors.length < 3) return restore();
  /* the executed entry (price and candle) is immutable */
  const entry = Number(p.entry);
  if (Math.abs(Number(d.anchors[0].price) - entry) > Math.abs(entry) * 1e-9)
    return restore(CL('نقطهٔ ورود ثابت است؛ فقط حد ضرر و حد سود قابل جابه‌جایی‌اند.', 'The entry is fixed — only SL and TP can be moved.'));
  const precision = Number(board.getMeta(p.market)?.pricePrecision ?? 2);
  /* allowCreate: a missing level dragged off the entry becomes a new SL/TP */
  const edit = window.OpenfundPositionOverlay.riskEdit(p, { sl: d.anchors[1]?.price, tp: d.anchors[2]?.price }, precision, { allowCreate: true });
  clearTimeout(positionEdits.get(posId)?.timer);
  if (edit.error) return restore(edit.error.startsWith('sl')
    ? CL('حد ضرر باید در سمت زیان نقطهٔ ورود بماند.', 'The stop loss must stay on the loss side of the entry.')
    : CL('حد سود باید در سمت سود نقطهٔ ورود بماند.', 'The take profit must stay on the profit side of the entry.'));
  if (!edit.changed) return restore();
  submitPositionRisk(posId, edit);
}
function submitPositionRisk(posId, edit){
  const srv = window.__ofServerTP, p = srv?.state.positions.find(p => p.id === posId);
  if (!srv?.canTrade || !p || positionEdits.has(posId)) return;
  const drawingId = posDrawings.get(posId);
  // Capture the user intent now. SSE redraws must not overwrite a pending drag.
  const intent = { srv, market:p.market, sl: edit.sl, tp: edit.tp, timer:null };
  positionEdits.set(posId, intent);
  /* unconfirmed preview: dashed lines + "Unconfirmed" on the information label */
  syncingPositionDrawings = true;
  try { vc.chart.drawings.update(drawingId, { locked: true, style: { lineColor: positionOverlayColors().entry, lineWidth: 1, lineStyle: 'dashed' } }) } catch(e){}
  finally { syncingPositionDrawings = false; }
  renderPositionInfo(srv.state);
  intent.timer = setTimeout(() => {
    const previous = positionRiskQueues.get(posId) || Promise.resolve();
    const write = previous.catch(() => {}).then(async () => {
      if (positionEdits.get(posId) !== intent) return;
      if (window.__ofServerTP !== srv || !srv.canTrade || S.marketId !== intent.market) { positionEdits.delete(posId); velaPositionsSync(); return; }
      try {
        /* the existing position-update service; the engine re-validates every rule */
        const result = await srv.modifyRisk(posId, intent.sl, intent.tp);
        toast(result.ok ? CL('حد ضرر و سود به‌روز شد.', 'SL/TP updated.') : result.errors?.[0] || CL('تغییر حد ضرر و سود رد شد.', 'SL/TP update rejected.'), result.ok ? 'pos' : 'neg');
      } catch(error) { toast(CL('به‌روزرسانی حد ضرر و سود ناموفق بود.', 'SL/TP update failed.'), 'neg'); }
      finally {
        /* confirmed → the server state now holds the new level; rejected or
           failed → the last confirmed level is redrawn */
        if (positionEdits.get(posId) === intent) positionEdits.delete(posId);
        velaPositionsSync();
      }
    });
    positionRiskQueues.set(posId, write);
    const cleanup = () => { if (positionRiskQueues.get(posId) === write) positionRiskQueues.delete(posId); };
    void write.then(cleanup, cleanup);
  }, 0);
}

/* save drawings whenever the user modifies them (debounced) */
let velaSaveTimer = null;
function velaScheduleSave(){
  clearTimeout(velaSaveTimer);
  velaSaveTimer = setTimeout(velaSaveDrawings, 500);
}

/* lifecycle hooks: every state change, every market switch, boot, logout */
window.addEventListener('of-trading-update', velaPositionsSync);
window.addEventListener('of-trading-ready', velaPositionsSync);
window.addEventListener('of-trading-off', velaPositionsClear);

/* ============================================================
   POSITIONS / ORDERS WORKSPACE
   ============================================================ */
document.querySelectorAll('[data-bt]').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('[data-bt]').forEach(x => { x.classList.toggle('active', x === b); x.setAttribute('aria-selected', String(x === b)); });
  S.btTab = b.dataset.bt;
  renderBottom();
}));
$('load-demo').addEventListener('click', () => { tp.loadDemoScenario(); renderBottom(); renderAccount(); });

/* Patch a table body in place: unchanged renders are skipped entirely and,
   when the rows are the same records, only changed cells are rewritten.
   Rebuilding whole tables every tick made rows flicker, reset hover state
   and swallowed clicks on buttons replaced mid-click. */
const __rowTpl = document.createElement('template');
function patchBody(tb, html){
  if (!tb || tb.__ofHtml === html) return;
  tb.__ofHtml = html;
  __rowTpl.innerHTML = '<table class="uk-table"><tbody>' + html + '</tbody></table>';
  const next = __rowTpl.content.querySelector('tbody').rows, cur = tb.rows;
  const same = cur.length === next.length && Array.prototype.every.call(next, (r, i) =>
    r.dataset.key && cur[i].dataset.key === r.dataset.key && cur[i].cells.length === r.cells.length);
  if (!same) { tb.innerHTML = html; return; }
  for (let i = 0; i < next.length; i++){
    const a = cur[i].cells, b = next[i].cells;
    for (let j = 0; j < b.length; j++){
      if (a[j].innerHTML !== b[j].innerHTML) a[j].innerHTML = b[j].innerHTML;
      if (a[j].className !== b[j].className) a[j].className = b[j].className;
      if (a[j].title !== b[j].title) a[j].title = b[j].title;
    }
  }
}
/* a market the catalog no longer lists (or has not loaded yet) still has the
   trader's positions and history: its name and stored numbers are enough */
function metaOf(market, prices, size){
  const m = board.getMeta(market);
  if (m) return m;
  const decimals = v => { const n = Number(v); return n > 0 ? Math.min(10, (n.toFixed(10).replace(/0+$/, '').split('.')[1] || '').length) : 0; };
  return { symbol: market, base: String(market).split('/')[0], pricePrecision: Math.max(2, ...(prices || []).map(decimals)), sizePrecision: Math.max(2, decimals(size)), unlisted: true };
}
function renderBottom(){
  if (!tp || !$('bt-empty')) return;   /* teardown race guard */
  const st = tp.state;
  const feedState = $('account-feed-state');
  if (feedState) { feedState.hidden = tp.status === 'ready' && !tp.readOnly; feedState.textContent = tp.readOnly && tp.status === 'ready' ? L('حساب Gains فقط خواندنی است؛ اجرای سفارش فعال نیست.', 'Gains account is read-only; order execution is not enabled.') : tp.status === 'disconnected' ? L('اتصال حساب قطع است؛ اطلاعات ممکن است قدیمی باشد.', 'Account disconnected; displayed data may be stale.') : tp.status === 'stale' ? L('قیمت حساب به‌روز نیست.', 'Account prices are stale.') : tp.status === 'error' ? L('دریافت حساب ناموفق بود.', 'Account could not be loaded.') : tp.status === 'unavailable' ? L('معاملات این چالش فعال نشده است؛ فقط حساب تمرینی فعال امکان معامله دارد.', 'Challenge execution is not activated; select an active Free Trial to trade.') : tp.status === 'signedout' ? L('برای مشاهده حساب وارد شوید.', 'Sign in to view your account.') : L('در حال دریافت حساب…', 'Loading account…'); }
  if(window.__ofTerminalConfig){
    const ready=tp.status === undefined || tp.status === 'ready';
    const walletState=tp.walletState;
    const message=ready?t('bt.empty'):tp.status==='error'?L('دریافت اطلاعات حساب ناموفق بود. دوباره تلاش کنید.','Account activity could not be retrieved. Retry.'):tp.status==='signedout'&&walletState!=='checking'?L('برای مشاهدهٔ حساب وارد شوید.','Sign in to view your account.'):L('در حال دریافت اطلاعات حساب…','Loading account activity…');
    $('bt-empty').querySelector('p').textContent=message;
    $('cnt-positions').textContent=ready?st.positions.length:'—';$('cnt-orders').textContent=ready?st.orders.length:'—';
  }
  const hasActivity = st.positions.length || st.orders.length || st.history.length || st.fills.length || st.funding.length;
  /* signed-out empty state (one element shared by all tabs); shown only once
     the wallet state is known, so it never flashes during reconnect/restore */
  const walletEmpty = $('bt-wallet-empty');
  const signedOut = !!window.__ofTerminalConfig && tp.status === 'signedout' && (tp.walletState === 'disconnected' || tp.walletState === 'connected');
  if (walletEmpty) {
    walletEmpty.hidden = !signedOut;
    if (signedOut) {
      const connected = tp.walletState === 'connected';
      const text = connected ? L('برای مشاهدهٔ موقعیت‌ها و سفارش‌ها، وارد اوپن‌فاند شوید.', 'Sign in to Openfund to view positions and orders.') : L('برای مشاهده موقعیت‌ها و سفارش‌ها، کیف پول خود را متصل کنید.', 'Connect your wallet to view positions and orders.');
      const label = connected ? L('ورود به اوپن‌فاند', 'Sign in') : L('اتصال کیف پول', 'Connect wallet');
      if ($('bt-wallet-empty-text').textContent !== text) $('bt-wallet-empty-text').textContent = text;
      if ($('bt-wallet-connect').textContent !== label) $('bt-wallet-connect').textContent = label;
    }
  }
  $('bt-empty').hidden = !!hasActivity || signedOut;
  document.querySelectorAll('.bt-table').forEach(el => el.hidden = el.dataset.t !== S.btTab || !hasActivity);
  if(!window.__ofTerminalConfig || tp.status===undefined || tp.status==='ready') $('cnt-positions').textContent = st.positions.length;
  if(!window.__ofTerminalConfig || tp.status===undefined || tp.status==='ready') $('cnt-orders').textContent = st.orders.length;
  patchBody($('tb-positions'), st.positions.map(p => {
    const m = metaOf(p.market, [p.entry, p.sl, p.tp], p.size);
    const d = Number(m.pricePrecision), dps = Number(m.sizePrecision) || 2;
    const mk = tp.serverMode ? p.srvMark ?? null : board.getMark(p.market) || p.entry;
    const pnl = tp.readOnly ? null : tp.serverMode ? p.srvPnl ?? null : (mk - p.entry) * p.size * (p.side === 'long' ? 1 : -1);
    const roe = tp.serverMode ? p.srvRoi ?? null : pnl == null ? null : pnl / p.margin * 100;
    return `<tr data-key="p:${esc(p.id)}">
      <td>${iconHTML(p.market)} <b>${esc(m.symbol)}</b></td>
      <td class="side-${p.side === 'long' ? 'l' : 's'}">${t(p.side === 'long' ? 'rv.side.long' : 'rv.side.short')}</td>
      <td class="r num">${fmt.num(p.size, dps)} ${m.base}</td>
      <td class="r num">${fmt.price(p.entry, d)}</td>
      <td class="r num">${fmt.price(mk, d)}</td>
      <td>${positionLeverage(p)}</td>
      <td class="r num">${p.currency ? fmt.num(p.margin,2)+' '+p.currency : fmt.usd(p.margin)}</td>
      <td class="r num ${pnl >= 0 ? 'up' : 'down'}">${fmt.usdS(pnl)}</td>
      <td class="r num ${roe >= 0 ? 'up' : 'down'}">${fmt.pct(roe)}</td>
      <td class="r num down" title="Simplified estimate">${fmt.price(p.liq, d)}</td>
      <td class="r num">${p.sl ? fmt.price(p.sl, d) : '—'} / ${p.tp ? fmt.price(p.tp, d) : '—'}</td>
      <td>
        <button class="uk-button uk-button-default uk-button-small act-btn" ${tp.canTrade===false?'disabled':''} data-close="${p.id}">${t('act.close')}</button>
        <button class="uk-button uk-button-default uk-button-small act-btn" ${tp.canTrade===false?'disabled':''} data-sltp="${p.id}">${t('act.sltp')}</button>
        <button class="uk-button uk-button-default uk-button-small act-btn" data-detail="${p.id}">${t('act.details')}</button>
        ${chainBtn(p)}
        <button class="uk-button uk-button-default uk-button-small act-btn act-share" data-share="${p.id}">${t('act.share')}</button>
      </td></tr>`;
  }).join('') || emptyRow(12, t('empty.positions')));
  patchBody($('tb-orders'), st.orders.map(o => {
    const m = metaOf(o.market, [o.trigger], o.size);
    const d = Number(m.pricePrecision), dps = Number(m.sizePrecision) || 2;
    return `<tr data-key="o:${esc(o.id)}">
      <td>${iconHTML(o.market)} <b>${esc(m.symbol)}</b></td>
      <td><span class="tag">${t('ot.' + o.type)}</span></td>
      <td class="side-${o.side === 'long' ? 'l' : 's'}">${t(o.side === 'long' ? 'rv.side.long' : 'rv.side.short')}</td>
      <td class="r num">${fmt.num(o.size, dps)} ${m.base}</td>
      <td class="r num">${fmt.price(o.trigger, d)}</td>
      <td><span class="tag lime">${t('tag.pending')}</span></td>
      <td class="num">${fmt.dt(o.createdAt / 1000)}</td>
      <td><button class="uk-button uk-button-danger uk-button-small act-btn danger" ${tp.canTrade===false?'disabled':''} data-cancel="${o.id}">${t('act.cancel')}</button></td>
    </tr>`;
  }).join('') || emptyRow(8, t('empty.orders')));
  patchBody($('tb-history'), st.history.map(h => {
    const m = metaOf(h.market, [h.price, h.entry], h.size);
    const d = Number(m.pricePrecision);
    const cls = h.result.includes('profit') ? 'pos' : h.result.includes('loss') ? 'neg' : '';
    return `<tr data-key="h:${esc(h.id)}">
      <td>${iconHTML(h.market)} <b>${esc(m.symbol)}</b></td>
      <td><span class="tag">${tp.readOnly ? h.type : h.type.includes('-') ? t('res.' + h.type) : t('ot.' + h.type)}</span></td>
      <td class="side-${h.side === 'long' ? 'l' : 's'}">${t(h.side === 'long' ? 'rv.side.long' : 'rv.side.short')}</td>
      <td class="r num">${fmt.num(h.size, Number(m.sizePrecision) || 2)}</td>
      <td class="r num">${fmt.price(h.price, d)}</td>
      <td><span class="tag ${cls}">${tp.readOnly ? h.result : t('res.' + h.result)}</span></td>
      <td class="num">${fmt.dt(h.time / 1000)}</td>
      <td>${h.realized != null && Number.isFinite(h.realized) ? `<button class="uk-button uk-button-default uk-button-small act-btn act-share" data-share-history="${h.id}">${t('act.share')}</button>` : ''}${chainBtn(h)}</td>
    </tr>`;
  }).join('') || emptyRow(8, t('empty.history')));
  patchBody($('tb-fills'), st.fills.map(f => {
    const m = metaOf(f.market, [f.price], f.size);
    const d = Number(m.pricePrecision);
    return `<tr>
      <td>${iconHTML(f.market)} <b>${esc(m.symbol)}</b></td>
      <td class="side-${f.side === 'long' || f.side === 'buy' ? 'l' : 's'}">${t({ buy: 'share.buy', sell: 'share.sell', long: 'rv.side.long' }[f.side] || 'rv.side.short')}</td>
      <td class="r num">${fmt.num(f.size, Number(m.sizePrecision) || 2)}</td>
      <td class="r num">${fmt.price(f.price, d)}</td>
      <td class="r num">${fmt.usd(f.fee)}</td>
      <td><span class="tag">${f.role}</span></td>
      <td class="num">${fmt.dt(f.time / 1000)}</td>
    </tr>`;
  }).join('') || emptyRow(7, t('empty.fills')));
  patchBody($('tb-funding'), st.funding.map(f => {
    const m = metaOf(f.market);
    return `<tr>
      <td>${iconHTML(f.market)} <b>${esc(m.symbol)}</b></td>
      <td class="r num">${(f.rate * 100).toFixed(4)}%</td>
      <td class="r num ${f.pay >= 0 ? 'up' : 'down'}">${fmt.usdS(f.pay)}</td>
      <td class="num">${fmt.dt(f.time / 1000)}</td>
    </tr>`;
  }).join('') || emptyRow(4, t('empty.funding')));
  wireRowActions();
  window.OpenfundShareCard?.refresh();
}
/* ADR 0063: the trade's Arbitrum Sepolia record (server provider only; the
   demo engine and untracked trades have no chainState and show nothing) */
function chainBtn(x){
  if (!x || !x.chainState) return '';
  const icon = '<img src="/assets/arbitrum-logo.svg" alt="" width="16" height="18" decoding="async">';
  if (x.chainUrl && /^https:\/\//.test(x.chainUrl)) {
    const label = esc(t('act.chain'));
    return `<a class="uk-icon-button act-btn act-chain" href="${esc(x.chainUrl)}" target="_blank" rel="noopener noreferrer" title="${label}" aria-label="${label}">${icon}</a>`;
  }
  const label = esc(t(x.chainState === 'failed' ? 'act.chainFailed' : 'act.chainPending'));
  return `<button type="button" class="uk-icon-button act-btn act-chain" disabled data-chain-state="${esc(x.chainState)}" title="${label}" aria-label="${label}">${icon}</button>`;
}
function emptyRow(cols, text){
  return `<tr class="empty-tr"><td colspan="${cols}" style="color:var(--muted);padding:22px 18px;white-space:normal">${text}</td></tr>`;
}

/* Built-in position-detail labels per language, used whenever a CMS value
   is missing or malformed so a label can never collapse to one character. */
const DETAIL_LABELS = {};
for (const __l in I18N) DETAIL_LABELS[__l] = Array.isArray(I18N[__l]['pos.details']) ? I18N[__l]['pos.details'] : null;
function detailLabels(){
  const v = t('pos.details');
  if (Array.isArray(v) && v.length === 13) return v;
  return DETAIL_LABELS[window.ofLang] || DETAIL_LABELS.en || EN['pos.details'];
}
function esc(v){
  return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
/* ============================================================
   SHARE P&L — builds the share-card model from the same authoritative
   values the positions/history tables show (server snapshot in server
   mode, the live board otherwise). No P&L is computed here beyond what
   the table already displays; unavailable fields render as N/A.
   ============================================================ */
function shareCategory(m){
  const g = m && m.group;
  if (!g) return '';
  for (const k of ['cat.' + g, 'cat.' + g.replace(/s$/, '')]) { const v = t(k); if (v !== k) return v; }
  return '';
}
function shareCommon(market, prices, size){
  const m = metaOf(market, prices, size);
  const product = window.__ofTerminalConfig && window.__ofTerminalConfig.product === 'perpetual' ? 'PERPETUAL' : 'PROP';
  return { m, rtl: document.documentElement.dir === 'rtl', productLabel: 'OPENFUND ' + product };
}
function shareResult(v){ return v == null || !Number.isFinite(v) ? t('share.unrealized') : t(v >= 0 ? 'share.profit' : 'share.loss'); }
function shareTime(ms){
  const d = new Date(ms), z = n => String(n).padStart(2, '0');
  return d.getFullYear() + '/' + z(d.getMonth() + 1) + '/' + z(d.getDate()) + ' ' + z(d.getHours()) + ':' + z(d.getMinutes()) + ':' + z(d.getSeconds());
}
function shareGenerated(){
  return new Date().toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
}
function shareOpenModel(id){
  const p = tp && tp.getPosition(id);
  if (!p) return null;
  const { m, rtl, productLabel } = shareCommon(p.market, [p.entry], p.size);
  const d = Number(m.pricePrecision), dps = Number(m.sizePrecision) || 2, na = t('share.na');
  /* identical expressions to the positions table */
  const mk = tp.serverMode ? p.srvMark ?? null : board.getMark(p.market) || p.entry;
  const pnl = tp.readOnly ? null : tp.serverMode ? p.srvPnl ?? null : (mk - p.entry) * p.size * (p.side === 'long' ? 1 : -1);
  const roe = tp.serverMode ? p.srvRoi ?? null : pnl == null ? null : pnl / p.margin * 100;
  const stale = tp.serverMode ? (tp.status === 'stale' || tp.status === 'disconnected' || mk == null) : (board.status !== 'live' || board.stale(p.market));
  return {
    rtl, productLabel, status: 'open', statusLabel: t('share.open'),
    symbol: m.symbol, instrument: shareCategory(m), long: p.side === 'long',
    sideLabel: t(p.side === 'long' ? 'share.buy' : 'share.sell'),
    leverageLabel: positionLeverage(p),
    pnl: pnl == null || !Number.isFinite(pnl) ? null : pnl,
    pnlLabel: t('share.unrealized'),
    pnlText: pnl == null || !Number.isFinite(pnl) ? na : fmt.usdS(pnl),
    roiText: roe == null || !Number.isFinite(roe) ? '' : fmt.pct(roe),
    resultLabel: shareResult(pnl),
    sizeText: p.size != null && Number.isFinite(p.size) ? fmt.num(p.size, dps) + ' ' + m.base : '',
    openLabel: t('share.openAt'), openPrice: Number.isFinite(p.entry) ? fmt.price(p.entry, d) : na,
    openTime: p.openedAt ? shareTime(p.openedAt) : na,
    endLabel: t('share.markAt'), endPrice: mk != null && Number.isFinite(mk) ? fmt.price(mk, d) : na,
    endTime: shareTime(Date.now()),
    stale, feedLabel: t(stale ? 'share.stale' : 'share.live'),
    generatedText: shareGenerated()
  };
}
function shareClosedModel(id){
  const h = tp && tp.state.history.find(x => String(x.id) === String(id));
  if (!h || h.realized == null || !Number.isFinite(h.realized)) return null;
  const { m, rtl, productLabel } = shareCommon(h.market, [h.price, h.entry], h.size);
  const d = Number(m.pricePrecision), dps = Number(m.sizePrecision) || 2, na = t('share.na');
  return {
    rtl, productLabel, status: 'closed', statusLabel: t('share.closed'),
    symbol: m.symbol, instrument: shareCategory(m), long: h.side === 'long',
    sideLabel: t(h.side === 'long' ? 'share.buy' : 'share.sell'),
    leverageLabel: positionLeverage(h),
    pnl: h.realized, pnlLabel: t('share.realized'), pnlText: fmt.usdS(h.realized),
    roiText: h.roi != null && Number.isFinite(h.roi) ? fmt.pct(h.roi) : '',
    resultLabel: shareResult(h.realized),
    sizeText: Number.isFinite(h.size) ? fmt.num(h.size, dps) + ' ' + m.base : '',
    openLabel: t('share.openAt'), openPrice: h.entry != null && Number.isFinite(h.entry) ? fmt.price(h.entry, d) : na,
    openTime: h.openedAt ? shareTime(h.openedAt) : na,
    endLabel: t('share.closeAt'), endPrice: Number.isFinite(h.price) ? fmt.price(h.price, d) : na,
    endTime: h.time ? shareTime(h.time) : na,
    stale: false, feedLabel: '', generatedText: shareGenerated()
  };
}
function shareLabels(){
  return { title: t('share.title'), download: t('share.download'), share: t('share.native'), close: t('share.close'),
    liveNote: t('share.liveNote'), finalNote: t('share.finalNote'), saved: t('share.saved'), failed: t('share.failed'), gone: t('share.gone') };
}
function openShare(kind, id){
  if (!window.OpenfundShareCard) return;
  const getter = kind === 'history' ? () => shareClosedModel(id) : () => shareOpenModel(id);
  if (!window.OpenfundShareCard.open(getter, shareLabels())) toast(t('share.failed'), 'error');
}
/* Row actions are delegated once: rows are patched in place on every
   data update, so per-render listeners would either duplicate or be lost
   (a click landing while a row was being replaced used to do nothing). */
let rowActionsWired = false;
function wireRowActions(){
  if (rowActionsWired) return;
  rowActionsWired = true;
  document.addEventListener('click', e => {
    const b = e.target && e.target.closest && e.target.closest('[data-close],[data-cancel],[data-sltp],[data-detail],[data-share],[data-share-history]');
    if (!b || b.disabled || !b.closest('.bt-table')) return;
    if (b.matches('[data-share]')) {
    openShare('position', b.dataset.share);
      return;
    }
    if (b.matches('[data-share-history]')) {
    openShare('history', b.dataset.shareHistory);
      return;
    }
    if (b.matches('[data-close]')) {
    const partial = tp.serverMode && !tp.readOnly;
    confirmDialog(t('cf.close'), t('cf.closeTxt'), () => {
      const fraction = partial ? Number($('close-fraction').value) : 1;
      (async () => { try { await tp.closePosition(b.dataset.close, fraction); } catch(e){ toast(String(e.message || e), 'error'); } renderBottom(); renderAccount(); })();
    }, null, partial ? `<label>${L('مقدار بستن پوزیشن', 'Position to close')} <select class="uk-select uk-form-small" id="close-fraction"><option value="1">100%</option><option value="0.5">50%</option><option value="0.25">25%</option></select></label>` : null);
      return;
    }
    if (b.matches('[data-cancel]')) {
    confirmDialog(t('cf.cancel'), t('cf.cancelTxt'), () => {
      (async () => { try { await tp.cancelOrder(b.dataset.cancel); } catch(e){ toast(String(e.message || e), 'error'); } renderBottom(); renderAccount(); })();
    });
      return;
    }
    if (b.matches('[data-sltp]')) {
    const p = tp.getPosition(b.dataset.sltp);
    if (!p) return;
    openSltpDialog(p);
      return;
    }
    if (b.matches('[data-detail]')) {
    const p = tp.getPosition(b.dataset.detail);
    if (!p) return;
    const m = metaOf(p.market, [p.entry, p.sl, p.tp], p.size);
    const d = Number(m.pricePrecision);
    const srv = p.mark_price != null ? p.mark_price : (p.srvMark != null ? p.srvMark : null);
    const mk = srv != null ? Number(srv) : (board.getMark(p.market) || p.entry);
    const pnl = tp.readOnly ? null : tp.serverMode ? p.srvPnl ?? p.realized ?? null : p.realized != null ? p.realized : (mk - p.entry) * p.size * (p.side === 'long' ? 1 : -1);
    const D = detailLabels();
    /* [label, value, isTechnical] — technical values (ids, symbols, numbers,
       dates) are isolated LTR so they keep their reading order in RTL. */
    const rows = [
      [D[0], '#' + p.id, true], [D[1], m.symbol, true], [D[2], t(p.side === 'long' ? 'rv.side.long' : 'rv.side.short'), false],
      [D[3], fmt.num(p.size, Number(m.sizePrecision) || 2) + ' ' + m.base, true], [D[4], fmt.price(p.entry, d), true],
      [D[5], fmt.price(mk, d), true], [D[6], positionLeverage(p), true],
      [D[7], p.currency ? fmt.num(p.margin,2)+' '+p.currency : fmt.usd(p.margin), true], [D[8], fmt.price(p.liq, d), true],
      [D[9], fmt.usdS(pnl), true], [D[10], (p.sl ? fmt.price(p.sl, d) : '—') + ' / ' + (p.tp ? fmt.price(p.tp, d) : '—'), true],
      [D[11], fmt.dt(p.openedAt / 1000), true], [D[12], fmt.usd(p.feePaid), true]
    ];
    const pnlCls = pnl == null ? '' : pnl > 0 ? ' up' : pnl < 0 ? ' down' : '';
    confirmDialog(t('cf.detail'), null, null, () => {},
      `<dl class="pos-detail-grid">${rows.map(([k, v, tech], i) => `<div><dt>${esc(k)}</dt><dd class="${tech ? 'num' : ''}${i === 9 ? pnlCls : ''}">${tech ? `<bdi dir="ltr">${esc(v)}</bdi>` : esc(v)}</dd></div>`).join('')}</dl>`);
      return;
    }
  });
}
/* SL/TP dialog. Input is normalized at the UI boundary only
   (OpenfundNumericInput: English, Persian and Arabic-Indic digits, locale
   decimal separators); the parsed number goes to the SAME provider
   modifyRisk() as before, which keeps every price rule. A blank field
   clears that level; an unreadable field is reported and never sent (it
   used to become NaN → null and silently REMOVE the level). The dialog
   closes only after the provider confirms; the server provider refreshes
   positions (and with them the chart overlay) from the backend first. */
let sltpTarget = null, sltpBusy = false;
const shortId = id => { const s = String(id); return s.length > 12 ? s.slice(0, 6) + '…' + s.slice(-4) : s; };
function sltpError(msg, field){
  $('sltp-err').textContent = msg; $('sltp-err').hidden = !msg;
  for (const id of ['sltp-sl', 'sltp-tp']) {
    $(id).closest('.field').classList.toggle('invalid', id === field);
    $(id).setAttribute('aria-invalid', String(id === field));
  }
}
function openSltpDialog(p){
  const m = board.getMeta(p.market) || {};
  const d = Number(m.pricePrecision ?? 2);
  sltpTarget = p.id;
  $('sltp-title').textContent = t('sltp.title');
  const side = p.side === 'long' ? 'long' : 'short';
  $('sltp-meta').innerHTML =
    `<bdi dir="ltr" class="sltp-sym">${esc(m.symbol || p.market)}</bdi>` +
    `<span class="sltp-side ${side === 'long' ? 'up' : 'down'}">${esc(t(side === 'long' ? 'rv.side.long' : 'rv.side.short'))}</span>` +
    `<button type="button" class="uk-button uk-button-text sltp-id" id="sltp-copy-id" title="${esc(String(p.id))}" aria-label="${esc(L('کپی شناسهٔ موقعیت', 'Copy position ID') + ' ' + p.id)}"><bdi dir="ltr">#${esc(shortId(p.id))}</bdi></button>`;
  $('sltp-hint').innerHTML = `${esc(t('rk.entry'))}: <bdi dir="ltr" class="num">${esc(fmt.price(p.entry, d))}</bdi>`;
  /* show stored levels exactly as stored (no reformatting / rounding) */
  $('sltp-sl').value = p.sl != null && p.sl !== '' ? String(p.sl) : '';
  $('sltp-tp').value = p.tp != null && p.tp !== '' ? String(p.tp) : '';
  sltpError('');
  sltpBusy = false; $('sltp-save').disabled = false; $('sltp-save').removeAttribute('aria-busy');
  $('sltp-dialog').showModal();
}
document.addEventListener('click', e => {
  const b = e.target && e.target.closest && e.target.closest('#sltp-copy-id');
  if (!b) return;
  const full = b.getAttribute('title') || '';
  try { navigator.clipboard?.writeText(full).then(() => toast(L('شناسه کپی شد.', 'ID copied.'), 'pos'), () => {}); } catch(err){}
});
$('sltp-cancel').addEventListener('click', () => { if (!sltpBusy) $('sltp-dialog').close(); });
$('sltp-dialog').addEventListener('cancel', e => { if (sltpBusy) e.preventDefault(); });
$('sltp-save').addEventListener('click', async () => {
  if (sltpTarget == null || sltpBusy) return;
  const read = id => {
    const r = window.OpenfundNumericInput.parseDecimal($(id).value, { lang: numLang() });
    if (r.ok && !r.empty && !(r.value > 0)) return { ok: false };
    return r;
  };
  const sl = read('sltp-sl'), tpv = read('sltp-tp');
  if (!sl.ok) { sltpError(sl.error === 'ambiguous_number' ? numberError($('sltp-sl').value) : L('قیمت حد ضرر معتبر نیست.', 'Enter a valid Stop Loss price.'), 'sltp-sl'); $('sltp-sl').focus(); return; }
  if (!tpv.ok) { sltpError(tpv.error === 'ambiguous_number' ? numberError($('sltp-tp').value) : L('قیمت حد سود معتبر نیست.', 'Enter a valid Take Profit price.'), 'sltp-tp'); $('sltp-tp').focus(); return; }
  sltpError('');
  sltpBusy = true; $('sltp-save').disabled = true; $('sltp-save').setAttribute('aria-busy', 'true');
  const target = sltpTarget, provider = tp;
  try {
    const res = await Promise.resolve(provider.modifyRisk(target, sl.empty ? null : sl.value, tpv.empty ? null : tpv.value));
    if (!res || !res.ok) { sltpError((res && res.errors && res.errors[0]) || L('تغییر حد ضرر و سود رد شد.', 'SL/TP update rejected.')); return; }
    $('sltp-dialog').close();
    toast(L('حد ضرر و سود به‌روز شد.', 'SL/TP updated.'), 'pos');
    renderBottom(); velaPositionsSync();
  } catch (err) {
    sltpError(String((err && err.message) || L('به‌روزرسانی حد ضرر و سود ناموفق بود.', 'SL/TP update failed.')));
  } finally {
    sltpBusy = false; $('sltp-save').disabled = false; $('sltp-save').removeAttribute('aria-busy');
  }
});

let confirmCb = null;
function confirmDialog(title, text, cb, extraCb, html){
  $('confirm-title').textContent = title;
  $('confirm-text').innerHTML = html || text || '';
  $('confirm-text').className = html ? 'review-body' : '';
  $('confirm-ok').hidden = !cb;
  $('confirm-cancel').textContent = cb ? t('dlg.cancel') : t('dlg.close');
  confirmCb = cb;
  $('confirm-dialog').showModal();
}
$('confirm-cancel').addEventListener('click', () => $('confirm-dialog').close());
$('confirm-ok').addEventListener('click', () => { $('confirm-dialog').close(); if (confirmCb) confirmCb(); confirmCb = null; });

/* ============================================================
   ACCOUNT + WALLET + DIALOGS
   ============================================================ */
function renderAccount(){
  if (!tp || !$('ac-equity')) return;   /* teardown race guard */
  const a = tp.getAccount();
  if (!a) { for (const id of ['ac-equity','ac-available','ac-margin','ac-upnl','ac-pos','ac-ord']) $(id).textContent='—'; return; }
  $('ac-equity').textContent = fmt.usd(a.equity);
  $('ac-available').textContent = fmt.usd(a.available);
  $('ac-margin').textContent = fmt.usd(a.marginUsed);
  $('ac-upnl').textContent = fmt.usdS(a.upnl);
  $('ac-upnl').className = 'num ' + (a.upnl > 0 ? 'up' : a.upnl < 0 ? 'down' : '');
  $('ac-pos').textContent = a.positionCount ?? '—';
  $('ac-ord').textContent = a.orderCount ?? '—';
  if (isPropTerminal() && meta()) applyLeverageCap(true);
}
/* the empty-state button runs the shell's existing wallet flow (connect,
   or Openfund sign-in when a wallet is already connected) */
$('bt-wallet-connect')?.addEventListener('click', () => { try { window.parent.__ofOpenConnect?.(); } catch (e) { /* shell unavailable */ } });
$('wallet-btn').addEventListener('click', () => {
  if (!wp.connected){
    wp.connectDemo();
    $('wallet-btn').innerHTML = `${wp.address} <em class="demo-flag">DEMO</em>`;
    toast(t('toast.wallet'), 'info');
  } else {
    wp.disconnect();
    $('wallet-btn').innerHTML = `Connect Wallet <em class="demo-flag">DEMO</em>`;
  }
});
$('settings-btn').addEventListener('click', () => $('settings-dialog').showModal());
$('set-flash').addEventListener('change', e => S.flashOn = e.target.checked);
$('assumptions-btn').addEventListener('click', () => $('assumptions-dialog').showModal());
$('notifications-btn').addEventListener('click', () => {
  const list = tp.state.notifications;
  $('notif-list').innerHTML = list.length
    ? list.map(n => `<li>${n.text}<time>${fmt.dt(n.time / 1000)}</time></li>`).join('')
    : `<li class="notif-empty">${t('notif.empty')}</li>`;
  $('notif-dot').classList.remove('on');
  $('notifications-dialog').showModal();
});
document.querySelectorAll('.dlg-close').forEach(b => b.addEventListener('click', e => e.target.closest('dialog').close()));

tp = null; /* assigned after boot */
let toastTimer = null;
function toast(text, kind){
  let el = document.querySelector('.toast');
  if (!el){
    el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  el.textContent = text;
  el.className = 'toast show ' + (kind || '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
  /* Settings → Sounds follows trade outcomes (legacy/terminal-settings.js) */
  try { window.__ofToastHook?.(text, kind); } catch(e){}
}

/* ============================================================
   BOTTOM PANEL RESIZE
   ============================================================ */
(function(){
  const handle = $('bottom-resize'), panel = document.querySelector('.bottom-panel');
  let dragging = false, startY = 0, startH = 0;
  function begin(e){
    dragging = true; startY = e.clientY; startH = panel.offsetHeight;
    handle.classList.add('active');
    document.body.style.userSelect = 'none';
    e.preventDefault();
  }
  function move(e){
    if (!dragging) return;
    const h = Math.max(120, Math.min(innerHeight - 260, startH + (startY - e.clientY)));
    panel.style.height = h + 'px';
    if (vc) { try { vc.resize(); } catch(err){} }
  }
  function end(){
    dragging = false; handle.classList.remove('active');
    document.body.style.userSelect = '';
  }
  handle.addEventListener('pointerdown', begin);
  addEventListener('pointermove', move, {passive: true});
  addEventListener('pointerup', end);
  handle.addEventListener('keydown', e => {
    const h = panel.offsetHeight;
    if (e.key === 'ArrowUp'){ panel.style.height = Math.min(innerHeight - 260, h + 24) + 'px'; e.preventDefault(); }
    if (e.key === 'ArrowDown'){ panel.style.height = Math.max(120, h - 24) + 'px'; e.preventDefault(); }
    if (vc) { try { vc.resize(); } catch(err){} }
  });
})();

/* ============================================================
   STATUS BAR (real feed state)
   ============================================================ */
function renderStatus(){
  const s = board.status;
  const stale = board.markAge(S.marketId) > 90000;
  let txt, live = s === 'live' && !stale;
  if (live) txt = t('sb.live');
  else if (s === 'reconnecting') txt = t('sb.reconnecting');
  else txt = t('sb.connecting');
  if (stale && s === 'live') txt = t('sb.stale');
  const tick = $('sb-tick'); if (tick) tick.innerHTML = `<i class="dot ${live ? 'dot-live' : 'dot-info'}"></i> ${txt}`;
}
function clock(){
  const el = $('sb-clock'); if (!el) return;   /* teardown race guard */
  const off = -new Date().getTimezoneOffset();
  const sign = off >= 0 ? '+' : '−';
  const h = Math.floor(Math.abs(off) / 60), m = Math.abs(off) % 60;
  const tz = 'UTC' + sign + h + (m ? ':' + String(m).padStart(2, '0') : '');
  $('sb-clock').textContent = new Date().toLocaleTimeString('en-GB', {hour12: false}) + ' · ' + tz;
}
setInterval(clock, 1000); clock();

/* ============================================================
   BOOT — connect to Gains, then build the UI
   ============================================================ */
function boot(){
  $('market-select-btn').disabled = true;
  $('submit-order').disabled = true;
  chartOverlay(`<b>${ct('boot.loading')}</b>`);
  /* the signed-in wallet's chart workspace is hydrated BEFORE the chart
     mounts, so default initialization never overwrites a restored state */
  Promise.all([board.boot(), window.OpenfundChartWorkspace ? window.OpenfundChartWorkspace.ready : null]).then(() => {
    let requestedSymbol = null;
    /* market deep-link from the Markets page (sessionStorage handshake;
       applied once at boot, only when the symbol exists in Gains metadata) */
    try {
      const want = sessionStorage.getItem('of-terminal-symbol');
      if (want) { sessionStorage.removeItem('of-terminal-symbol');
        if (board.meta.has(want)) { S.marketId = want; requestedSymbol = want;
          const g = board.meta.get(want).group;
          if (g) S.ddCategory = g; } }
    } catch(e){}
    loadFavorites(); updateStarBtn(); renderFavStrip();
    tp = window.__ofProductAdapter || window.__ofServerTP || new TradingProvider(board);
    /* server trading bridge (authenticated users): swap provider + live updates */
    window.addEventListener('of-trading-ready', () => {
      tp = window.__ofProductAdapter || window.__ofServerTP;
      $('load-demo').style.display = 'none';
      renderAccount(); renderBottom(); computeForm();
    });
    window.addEventListener('of-trading-update', () => {
      tp = window.__ofProductAdapter || window.__ofServerTP || tp;
      renderAccount(); computeForm();
      if (['positions','orders','history'].includes(S.btTab) || S.btTab == null) renderBottom();
    });
    window.addEventListener('of-trading-off', () => {
      tp = window.__ofProductAdapter || new TradingProvider(board);
      renderAccount(); renderBottom(); computeForm();
    });
    tp.subscribe(() => {
      if (document.querySelector('dialog[open]') !== $('notifications-dialog')) $('notif-dot').classList.add('on');
    });
    /* live board → UI + demo triggers (throttled) */
    let lastTrig = 0, lastBook = 0, renderQ = false;
    let selectedDirty = true;
    board.on((_, changed) => {
      if (!changed || changed.market === S.marketId) { selectedDirty = true; reportQuote(); }
      if (renderQ) return;
      renderQ = true;
      requestAnimationFrame(() => {
        renderQ = false;
        const now = Date.now();
        /* other markets' ticks only matter to the open dropdown, positions
           and the throttled blocks below */
        if (selectedDirty) { selectedDirty = false; if (priceWaits && mark()) { if ($('of-price').value.trim()) priceWaits = false; else fillTriggerPrice(); } renderMarketStats(); renderStatus(); computeForm(); }
        /* live ticks patch price cells in place; rebuilding the list here
           detached the row under the pointer, so a click was lost or read
           as an outside click that closed the menu */
        if (ddOpen) paintDropdown(false);
        paintFavPrices();
        if (now - lastBook > 1500){ lastBook = now; renderBook(); noteTrade(board.marks.get(S.marketId)); renderTrades(); }
        if (now - lastTrig > 1500){ lastTrig = now; tp.checkTriggers(); renderAccount(); velaPositionsSync(); if (S.btTab === 'positions' && tp.state.positions.length) renderBottom(); else window.OpenfundShareCard?.refresh(); }
      });
    });
    board.on(p => { if (p && p.market === S.marketId) { /* nothing extra */ } });
    applyStaticI18n();
    initChart();
    mktTabsInit();
    /* restore user drawings + settings after the chart is ready */
    vc?.chart?.ready ? vc.chart.ready().then(() => {
      velaRestoreDrawings();
      /* save on any drawing change */
      try { vc.chart.on('drawing:created', velaScheduleSave) } catch(e){}
      try { vc.chart.on('drawing:edited', velaScheduleSave) } catch(e){}
      try { vc.chart.on('drawing:removed', velaScheduleSave) } catch(e){}
      /* SL/TP drag-edit on position overlays */
      try { vc.chart.on('drawing:edited', (ev) => { if (ev && ev.id) onPositionDrawingEdited(ev.id) }) } catch(e){}
      /* the forming candle's high/low anchors a marker placed on it */
      try { vc.chart.on('bar', b => { if (b && Number.isFinite(Number(b.time))) liveBar = b; }) } catch(e){}
      registerTradingSettings();
      installPriceProjection();
      velaPositionsSync();
    }) : setTimeout(() => { velaRestoreDrawings(); velaPositionsSync(); }, 1000);
    $('market-select-btn').disabled = false;
    $('submit-order').disabled = false;
    const restoredSymbol = vc?.chart?.market?.symbol?.replace(/^(?:gains|openoracle):/, '');
    const initialSymbol = requestedSymbol || restoredSymbol || S.marketId;
    selectMarket(board.meta.has(initialSymbol) ? initialSymbol : [...board.meta.keys()][0]);
    renderCats();
    syncLeverageUI();
    renderLevPresets();
    computeForm();
    renderAccount();
    renderBottom();
    renderStatus();
    /* refresh 24h stats periodically */
    setInterval(() => { if (S.marketId) loadStats24(); }, 60000);
  }).catch(err => {
    chartOverlay(`<b>${t('boot.failed')}</b><br>${esc(String(err && err.message || err))}<br><button class="uk-button uk-button-default ghost-btn" onclick="location.reload()">${t('boot.retry')}</button>`);
    $('sb-tick').innerHTML = `<i class="dot dot-info"></i> ${t('sb.reconnecting')}`;
    setTimeout(() => boot(), 8000);
  });
}

/* The React shell stamps the current theme on srcdoc. Do not replace it with
   an older stored value while a newly mounted workspace is booting. */
let __initTheme = document.documentElement.dataset.theme;
if(__initTheme !== 'light' && __initTheme !== 'dark'){
  try{ __initTheme = localStorage.getItem('of-theme') || 'dark' }catch(e){ __initTheme = 'dark' }
}
document.documentElement.setAttribute('data-theme', __initTheme);
curTheme = __initTheme;
$('theme-toggle').textContent = __initTheme === 'dark' ? '◐' : '◑';

/* narrow bridge for legacy/terminal-settings.js (this file is an IIFE):
   display state and renderers only — no trading provider or wallet access */
window.__ofTerminalBridge = {
  S, board, I18N, t, toast: (text, kind) => toast(text, kind), setTheme, setLang, chartThemeName,
  renderFavStrip, paintFavPrices, tradingPrefs, setTradingPrefs, get chart(){ return vc; }
};

applyStaticI18n();
boot();
})();
