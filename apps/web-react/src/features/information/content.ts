import { intlLocale, pickRecord, type AppLocale } from '../../i18n/locales'
import { interfaceRecord } from '../../i18n/interfaceContent'
import { localizeRecords } from '../../i18n/localize'

/** Page locale — any supported locale (fa, en, ar, ru, zh-CN). */
export type Locale = AppLocale
/** Source languages of bilingual records; added locales are resolved by `tx`. */
export type SourceLocale = 'en' | 'fa'
export type Localized<T = string> = Record<SourceLocale, T>
/** bilingual source record; `record[locale]` also resolves ar / ru / zh-CN (see i18n/localize) */
export const text = (en: string, fa: string): Localized => localizeRecords(interfaceRecord({ en, fa }))
/** `{fa, en}` record → text for `locale` (added locales: reviewed translation of the English source). */
export const tx = (locale: AppLocale, value: Localized | { fa?: string; en?: string } | null | undefined) => pickRecord(locale, value)
export const number = (value: number, locale: Locale, options?: Intl.NumberFormatOptions) =>
  new Intl.NumberFormat(intlLocale(locale), options).format(value)
/** Two-digit section number ("01") in the digits of the page language. */
export const sectionNumber = (value: number, locale: Locale) => number(value, locale, { minimumIntegerDigits: 2 })
/** Public website pages — one authoritative navigation definition (menu order included). */
export type InfoPage = 'news' | 'rulebook' | 'transparency' | 'revenue-model' | 'live-market-access' | 'ambassador' | 'coach' | 'markets' | 'challenges' | 'home' | 'faq' | 'referral' | 'tools' | 'learn' | 'whitepaper' | 'governance' | 'council-nft' | 'checkout' | 'campaign' | 'about' | 'contact' | 'apps' | 'certificate-verification' | 'roadmap' | 'developers' | 'tournament' | 'migrate' | 'search' | 'trading-objectives' | 'labs' | 'bug-bounty' | 'airdrop' | 'open-bot' | 'openchart' | 'bots' | 'charts' | 'trade' | 'smart-contracts' | 'status' | 'terms' | 'privacy'
export const labels = {
  home: text('Openfund', 'اوپن‌فاند'),
  challenges: text('Trading Challenges', 'چلنج‌های معاملاتی'),
  checkout: text('Buy a Challenge', 'خرید چلنج'),
  campaign: text('Openfund Prop Challenges', 'چالش‌های پراپ اوپن‌فاند'),
  news: interfaceRecord({"en": "Economic news", "fa": "اخبار اقتصادی", "ar": "الأخبار الاقتصادية", "ru": "Экономические новости", "zh-CN": "经济新闻", "es": "Noticias económicas", "fr": "Actualités économiques", "de": "Wirtschaftsnachrichten"}),
  markets: text('Markets', 'بازارها'),
  rulebook: text('Trading Rules', 'قوانین معاملاتی'),
  transparency: text('Transparency', 'شفافیت'),
  economy: text('Economy', 'اقتصاد'),
  'revenue-model': text('Revenue Model', 'مدل درآمدی'),
  'live-market-access': text('Live Market Access', 'اتصال به بازار'),
  ambassador: text('Ambassador (IB)', 'سفیر (IB)'),
  brandAmbassador: text('Brand Ambassador', 'سفیر برند'),
  coach: text('Verified Trading Coach', 'کوچ معاملاتی تأییدشده'),
  faq: text('FAQ', 'پرسش‌های متداول'),
  referral: text('Referral & Rewards', 'معرفی و پاداش'),
  tools: text('Tools', 'ابزارها'),
  learn: text('Learn', 'آموزش'),
  governance: text('Governance', 'حاکمیت'),
  'council-nft': text('Council NFT', 'NFT شورا'),
  about: text('About Us', 'دربارهٔ ما'),
  contact: text('Contact Us', 'تماس با ما'),
  whitepaper: text('Whitepaper', 'وایت‌پیپر'),
  apps: text('Applications', 'اپلیکیشن‌ها'),
  roadmap: text('Roadmap', 'نقشه راه'),
  developers: text('Developer docs', 'مستندات توسعه‌دهندگان'),
  tournament: text('Openfund Premium League', 'لیگ برتر اوپن‌فاند'),
  migrate: text('Migration to Openfund', 'مهاجرت به اوپن‌فاند'),
  search: text('Search', 'جستجو'),
  'trading-objectives': text('Trading objectives', 'اهداف معاملاتی'),
  labs: text('Openfund Labs', 'آزمایشگاه اوپن‌فاند'),
  'bug-bounty': text('Bug bounty', 'باگ بانتی'),
  airdrop: text('Airdrop', 'ایردراپ'),
  'open-bot': text('Open Bot', 'اوپن بات'),
  openchart: text('Open Chart', 'اوپن چارت'),
  bots: text('Open Bot', 'اوپن بات'),
  charts: text('Open Chart', 'اوپن چارت'),
  trade: text('Open Trade', 'اوپن ترید'),
  'smart-contracts': text('Smart contracts', 'اسمارت کانترکت‌ها'),
  status: text('Service status', 'وضعیت سرویس‌ها'),
  terms: text('Terms of Use', 'شرایط استفاده'),
  privacy: text('Privacy Policy', 'سیاست حریم خصوصی'),
  'certificate-verification': text('Certificate Verification', 'راستی‌آزمایی گواهی'),
  resources: text('Resources', 'منابع'),
  contents: text('On this page', 'در این صفحه'),
  top: text('Back to top', 'بازگشت به بالا'),
  current: text('Live', 'فعال'),
  skip: text('Skip to content', 'رفتن به محتوا'),
}
