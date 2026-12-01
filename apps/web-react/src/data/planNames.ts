/* One account (plan) name per language. The catalog stores "fa — en"; a reader
 * sees only their own language. A published plan uses the localized catalog
 * name. An operator-authored name (Labs) exists in Persian and English only, so
 * any other language shows the generic label instead of a foreign name. */
import { planHalves } from '../../../../packages/openfund-certificates/plan-name.mjs'
import { pickRecord, type AppLocale } from '../i18n/locales'
import { challengePlans } from './challengePlans'

export const OTHER_PLAN = { en: 'Challenge account', fa: 'حساب چالش' }
export function planDisplayName(locale: AppLocale, plan: { name?: string | null; names?: { en?: string | null; fa?: string | null } | null; slug?: string | null } | string | null | undefined): string {
  const p = typeof plan === 'string' ? { name: plan } : plan ?? {}
  const halves = planHalves(p.name)
  const fa = ('names' in p && p.names?.fa) || halves.fa, en = ('names' in p && p.names?.en) || halves.en
  const published = challengePlans.find(c => ('slug' in p && p.slug ? c.slug === p.slug : c.name.en === en || c.name.fa === fa))
  if (published) return pickRecord(locale, published.name)
  if (locale === 'fa' && fa) return fa
  if (locale === 'en' && en) return en
  return pickRecord(locale, OTHER_PLAN)
}
