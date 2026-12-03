
/** Canonical Home (product gateway) content seed. Seeded into the
 *  `home_content` Directus collection by the backstage seeder.
 *  NOT imported by the app at runtime — Home.tsx renders from Directus. */
export interface HomeSeed {
  status: 'published'
  propCtaDestination: 'challenges' | 'terminal'
  perpetualCtaDestination: 'challenges' | 'terminal'
  translations: Record<'fa' | 'en', {
    headline: string
    sub: string
    note: string
    propTitle: string
    propDescription: string
    propCta: string
    propKicker: string
    perpetualTitle: string
    perpetualDescription: string
    perpetualCta: string
    perpetualKicker: string
    seoTitle: string
    seoDescription: string
  }>
}

export const homeSeed: HomeSeed = {
  status: 'published',
  propCtaDestination: 'challenges',
  perpetualCtaDestination: 'terminal',
  translations: {
    fa: {
      headline: 'همه بازارها در یک پلتفرم معاملاتی',
      sub: '',
      note: 'ساخته شده توسط معامله‌گران برای معامله‌گران',
      propTitle: 'چلنج‌های پراپ',
      propDescription: 'چلنج‌های ارزیابی در محیط معاملاتی شبیه‌سازی‌شده؛ قواعد و هزینهٔ هر مدل پیش از شروع منتشر شده است.',
      propCta: 'چلنج‌های پراپ',
      propKicker: 'محصول الف',
      perpetualTitle: 'معاملات پرپچوال اهرمی',
      perpetualDescription: 'نمای فقط‌خواندنی حساب Gains با قیمت زندهٔ Open Oracle. اجرای سفارش غیرفعال است.',
      perpetualCta: 'معاملات پرپچوال اهرمی',
      perpetualKicker: 'محصول ب',
      seoTitle: 'اوپن‌فاند — همه بازارها در یک پلتفرم معاملاتی',
      seoDescription: 'اوپن‌فاند یک پلتفرم معاملاتی است: چلنج‌های پراپ در محیط شبیه‌سازی‌شده با قیمت زندهٔ Open Oracle، سامانهٔ تجمیع قیمت اختصاصی ما. نمای پرپچوال فقط خواندنی است و اجرای سفارش غیرفعال است.',
    },
    en: {
      headline: 'All markets, one trading platform',
      sub: '',
      note: 'Built by traders, for traders',
      propTitle: 'Prop Trading Challenges',
      propDescription: 'Evaluation challenges in a simulated trading environment, with each model’s rules and fee published before you start.',
      propCta: 'Prop Trading Challenges',
      propKicker: 'Product A',
      perpetualTitle: 'Leveraged Perpetual Trading',
      perpetualDescription: 'A read-only view of a Gains account with live Open Oracle prices. Order execution is disabled.',
      perpetualCta: 'Leveraged Perpetual Trading',
      perpetualKicker: 'Product B',
      seoTitle: 'Openfund — All Markets, One Trading Platform',
      seoDescription: 'Openfund is one trading platform: prop trading challenges in a simulated environment, priced live by Open Oracle, our own price aggregation. The Perpetual view is read-only; order execution is disabled.',
    },
  },
}
