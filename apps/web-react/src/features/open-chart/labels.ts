import { text } from '../information/content'

/* Open Chart interface copy (fa/en source; other locales from the reviewed
   dictionaries in src/i18n/content). Tickers and company names stay as
   published by the venue. */
export const OC_LABELS = {
  frame: text('Open Chart workspace', 'فضای اوپن چارت'),
  tabs: text('Chart tabs', 'تب‌های نمودار'),
  add: text('New tab', 'تب جدید'),
  close: text('Close tab', 'بستن تب'),
  change: text('Change symbol', 'تغییر نماد'),
  limit: text('Up to 12 tabs', 'حداکثر ۱۲ تب'),
  seen: text('Last seen', 'آخرین بازدید'),
  guest: text('Not saved. Connect your wallet to save tabs, indicators and drawings.', 'ذخیره نمی‌شود. برای ذخیرهٔ تب‌ها، اندیکاتورها و ترسیم‌ها کیف پولت را وصل کن.'),
  guestShort: text('Not saved', 'ذخیره نمی‌شود'),
  hydrating: text('Loading your charts…', 'در حال بارگذاری نمودارهای تو…'),
  saving: text('Saving…', 'در حال ذخیره…'),
  synced: text('Saved to your wallet', 'در کیف پولت ذخیره شد'),
  offline: text('Offline: changes will be saved when the connection returns.', 'آفلاین: تغییرات پس از برقراری اتصال ذخیره می‌شوند.'),
}

export const PICKER_LABELS = {
  title: text('Symbol search', 'جست‌وجوی نماد'),
  search: text('Search symbol…', 'جست‌وجوی نماد…'),
  all: text('All', 'همه'),
  crypto: text('Crypto', 'رمزارز'),
  forex: text('Forex', 'فارکس'),
  stocks: text('Stocks', 'سهام'),
  indices: text('Indices', 'شاخص‌ها'),
  commodities: text('Commodities', 'کالاها'),
  category: text('Category', 'دسته'),
  source: text('Open Oracle', 'Open Oracle'),
  details: text('Details', 'جزئیات'),
  maxLeverage: text('Max leverage', 'حداکثر اهرم'),
  open247: text('Open 24/7', 'باز ۲۴/۷'),
  marketOpen: text('Market open', 'بازار باز است'),
  marketClosed: text('Market closed', 'بازار بسته است'),
  navigate: text('Navigate', 'جابه‌جایی'),
  open: text('Open chart', 'باز کردن نمودار'),
  switch: text('Switch category', 'تغییر دسته'),
  close: text('Close', 'بستن'),
  none: text('No symbol matches your search.', 'نمادی با این عبارت پیدا نشد.'),
  loading: text('Loading markets…', 'در حال بارگذاری بازارها…'),
  failed: text('Markets are unavailable right now. Try again in a moment.', 'بازارها فعلاً در دسترس نیستند. کمی بعد دوباره امتحان کن.'),
}
