import type { Location } from 'react-router-dom'
import { LOCALES, normalizeLocale, type AppLocale } from '../../i18n/locales'

/* ---- route-driven SEO head ---------------------------------------------------
   Clean canonical URLs, locale alternates (hreflang) and indexability follow
   the browser-history route. Public translated pages are indexable with
   fa/en alternates; the authenticated product application (terminal,
   portfolio, purchases…) and legacy helper routes are noindex so search
   engines never index private surfaces. Every supported locale renders its
   own translated page, so each one is self-canonical and listed as an
   hreflang alternate. Each serving origin keeps its own canonical domain. */

/* Mirrors PUBLIC_SITE_ROUTES in apps/backend/seo.js (the sitemap); the
   public-content test fails when the two lists disagree. */
const PUBLIC_ROUTES = /^\/(?:fa|en|ar|ru|zh-CN|es|fr|de)\/(?:home|challenges|news|markets|rulebook|transparency|revenue-model|live-market-access|ambassador|governance|council-nft|faq|tools|learn|glossary|referral|campaign|open-bot|bots|charts|trade|about|contact|apps|roadmap|developers|bug-bounty|airdrop|smart-contracts|status|terms|privacy|whitepaper|tournament|trading-objectives|labs|migrate|certificate-verification)(?:\/|$)/

const isPublic = (pathname: string) => PUBLIC_ROUTES.test(pathname)
const routeLocale = (pathname: string) => normalizeLocale(pathname.split('/')[1], 'fa')
const swapLocale = (pathname: string, locale: AppLocale) =>
  pathname.replace(/^\/(?:fa|en|ar|ru|zh-CN|es|fr|de)(\/|$)/, `/${locale}$1`)

const upsertLink = (rel: string, href: string, hreflang?: string) => {
  const selector = hreflang ? `link[rel="${rel}"][hreflang="${hreflang}"]` : `link[rel="${rel}"]:not([hreflang])`
  let link = document.head.querySelector<HTMLLinkElement>(selector)
  if (!link) {
    link = document.createElement('link')
    link.rel = rel
    if (hreflang) link.hreflang = hreflang
    document.head.append(link)
  }
  link.href = href
}

const upsertMeta = (name: string, content: string) => {
  let meta = document.head.querySelector<HTMLMetaElement>(`meta[name="${name}"]`)
  if (!meta) {
    meta = document.createElement('meta')
    meta.name = name
    document.head.append(meta)
  }
  meta.content = content
}

/* Open Graph locale names (language_TERRITORY) for the served locale. */
const OG_LOCALE: Record<AppLocale, string> = { fa: 'fa_IR', en: 'en_US', ar: 'ar_AR', ru: 'ru_RU', 'zh-CN': 'zh_CN', es: 'es_ES', fr: 'fr_FR', de: 'de_DE' }
const upsertProperty = (property: string, content: string) => {
  let meta = document.head.querySelector<HTMLMetaElement>(`meta[property="${property}"]`)
  if (!meta) {
    meta = document.createElement('meta')
    meta.setAttribute('property', property)
    document.head.append(meta)
  }
  meta.content = content
}

export function updateSeoHead(location: Location) {
  const { pathname } = location
  const origin = window.location.origin
  /* canonical: clean path, no query, no hash */
  const current = routeLocale(pathname)
  /* fa/en-only publications: the whitepaper, the sales-campaign landing and Open Bot */
  const whitepaper = /^\/(?:fa|en|ar|ru|zh-CN|es|fr|de)\/(?:whitepaper|campaign|open-bot)(?:\/|$)/.test(pathname)
  const canonical = origin + (pathname === '/' ? '/' : swapLocale(pathname, whitepaper && current !== 'fa' ? 'en' : current))
  const public_ = isPublic(pathname)
  upsertMeta('robots', public_ ? 'index,follow' : 'noindex')
  if (!public_) {
    document.head.querySelectorAll('link[rel="alternate"][hreflang]').forEach(l => l.remove())
    document.head.querySelector('link[rel="canonical"]')?.remove()
    return
  }
  upsertLink('canonical', canonical)
  upsertProperty('og:locale', OG_LOCALE[current])
  document.head.querySelectorAll('link[rel="alternate"][hreflang]').forEach(l => l.remove())
  for (const locale of whitepaper ? (['fa', 'en'] as const) : LOCALES) upsertLink('alternate', origin + swapLocale(pathname, locale), locale)
  /* x-default: English, the Geo-IP language fallback (ADR 0043) */
  upsertLink('alternate', origin + swapLocale(pathname, 'en'), 'x-default')
}
