/* Server-side documents for the public website: every HTML navigation is
 * answered here instead of a blind SPA fallback.
 *
 *  - Public pages (seo.js PUBLIC_SITE_ROUTES) get their own head before any
 *    JavaScript runs: title, description, canonical, hreflang, robots, Open
 *    Graph and Twitter cards with the page's link-preview banner, and JSON-LD
 *    (Organization and WebSite everywhere, BreadcrumbList per page, Product
 *    on Challenges, Article on the whitepaper and the legal pages). The
 *    page's H1, lead text and a map of every public page are written into
 *    #root, under the boot loader, so crawlers read the main text without
 *    rendering; React replaces it when it mounts.
 *  - Application routes (terminal, checkout, governance workspace…) are served
 *    as the plain app shell with `X-Robots-Tag: noindex`.
 *  - Duplicate addresses collapse onto one URL: trailing slashes, locale
 *    casing, retired aliases (economy, coach) and fa/en-only publications
 *    answer 301; language-dependent entry points (/, /terminal, old section
 *    links) answer 302 to the visitor's default language.
 *  - Anything else is a real 404 with the solar-system error page (errors.js).
 *
 * The page texts come from apps/backend/seo-pages.json, generated from the
 * rendered pages by scripts/seo/extract-pages.mjs.
 */
import fs from 'node:fs'
import { PUBLIC_SITE_ROUTES, SITE_LOCALES, localesFor, siteOrigin } from './seo.js'
import { errorPage } from './errors.js'

const catalog = JSON.parse(fs.readFileSync(new URL('./seo-pages.json', import.meta.url), 'utf8')).pages
const RTL = new Set(['fa', 'ar'])
const OG_LOCALE = { fa: 'fa_IR', en: 'en_US', ar: 'ar_AR', ru: 'ru_RU', 'zh-CN': 'zh_CN', es: 'es_ES', fr: 'fr_FR', de: 'de_DE' }
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
/* JSON inside <script>: no "</script>" break-out, no HTML comment openers */
const jsonLd = obj => JSON.stringify(obj).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')

const BRAND = 'Openfund'
/* titles that carry the search term people type (owner request: one
   distinct, keyword-bearing title per page; the rest come from the pages) */
const TITLE_OVERRIDES = {
  home: {
    fa: 'اوپن‌فاند | پراپ تریدینگ، چلنج معاملاتی و ترمینال معاملات',
    en: 'Openfund | Prop Trading Challenges and Trading Terminal',
    ar: 'Openfund | تحديات التداول الممول ومنصة التداول',
    ru: 'Openfund | Проп-трейдинг: челленджи и торговый терминал',
    'zh-CN': 'Openfund | 自营交易挑战与交易终端',
    es: 'Openfund | Desafíos de trading prop y terminal de trading',
    fr: 'Openfund | Challenges de prop trading et terminal de trading',
    de: 'Openfund | Prop-Trading-Challenges und Trading-Terminal',
  },
  challenges: {
    fa: 'خرید چلنج پراپ تریدینگ با قوانین شفاف | اوپن‌فاند',
    en: 'Buy a Prop Trading Challenge with Transparent Rules | Openfund',
    ar: 'شراء تحدي تداول ممول بقواعد شفافة | Openfund',
    ru: 'Купить проп-челлендж с прозрачными правилами | Openfund',
    'zh-CN': '购买规则透明的自营交易挑战 | Openfund',
    es: 'Compra un desafío de trading prop con reglas transparentes | Openfund',
    fr: 'Achetez un challenge de prop trading aux règles transparentes | Openfund',
    de: 'Prop-Trading-Challenge mit transparenten Regeln kaufen | Openfund',
  },
}

/** page texts for a route and locale, with the brand and a distinct title */
const NATIVE_LANGUAGE = { fa: 'فارسی', ar: 'العربية', ru: 'Русский', 'zh-CN': '简体中文', es: 'Español', fr: 'Français', de: 'Deutsch' }
export function pageText(route, locale) {
  const entry = catalog[route]?.[locale] || catalog[route]?.en
  if (!entry) return null
  let title = TITLE_OVERRIDES[route]?.[locale] || entry.title || BRAND
  /* an untranslated title would repeat the English page's: use the H1 */
  if (locale !== 'en' && title === catalog[route]?.en?.title && entry.h1) title = entry.h1
  if (!/openfund|اوپن‌فاند/i.test(title)) title = `${title} | ${BRAND}`
  /* a page name that stays the same in this language (Airdrop, FAQ, Labs)
     still needs a distinct title per language: name the language */
  const english = locale === 'en' ? null : pageText(route, 'en')
  if (english && (title === english.title || title === english.h1)) title = `${title} · ${NATIVE_LANGUAGE[locale] || locale}`
  /* a description that only repeats the heading gains the lead paragraph
     (CJK text is denser, so its bar is lower) */
  let description = entry.description || entry.lead
  const short = locale === 'zh-CN' ? 15 : 90
  if (description.length < short && entry.lead && !entry.lead.startsWith(description)) description = `${description} ${entry.lead}`
  else if (description.length < short && entry.lead) description = entry.lead
  return { title, description: description.length > 160 ? `${description.slice(0, 157).replace(/\s+\S*$/, '')}…` : description, h1: entry.h1 || title, lead: entry.lead }
}

/* ---- routing ------------------------------------------------------------ */
const LOCALE_BY_LOWER = new Map(SITE_LOCALES.map(l => [l.toLowerCase(), l]))

/** The visitor's explicit language choice (ADR 0043), mirrored from the
 *  client's saved choice into the `of_language` cookie so an address without
 *  a locale (`/`, `/markets`, `/terminal`) is redirected to it by the server.
 *  Only an exact supported locale is accepted; anything else is ignored. */
export const LANGUAGE_COOKIE = 'of_language'
export function choiceLocale(cookieHeader) {
  for (const part of String(cookieHeader || '').split(';')) {
    const [name, ...value] = part.trim().split('=')
    if (name !== LANGUAGE_COOKIE) continue
    let raw = value.join('=')
    try { raw = decodeURIComponent(raw) } catch { return null }
    return SITE_LOCALES.includes(raw) ? raw : null
  }
  return null
}
const PUBLIC = new Set(PUBLIC_SITE_ROUTES)
/* every other document route the React router serves (main.tsx): the
   application and per-item pages. Indexable content pages that are not in
   the sitemap (tools, lessons, glossary terms, FAQ questions) stay
   indexable; private or transactional ones are noindex. */
const APP_ROUTES = [
  [/^checkout$/, false], [/^operations\/payouts$/, false], [/^search$/, false],
  [/^governance\/(?:new|workspace)$/, false], [/^governance\/proposals\/[^/]+$/, true],
  [/^faq\/q\/[^/]+$/, true], [/^tools\/[^/]+$/, true],
  [/^learn\/(?:paths|lessons)\/[^/]+$/, true], [/^learn\/glossary\/[^/]+$/, true],
  [/^ref\/[^/]+$/, false],
  /* Open Chart: the chart application (no page copy to index yet) */
  [/^openchart$/, false],
  [/^(?:prop|perpetual)(?:\/(?:dashboard|trade|chart|openchart|radar|heatmap|portfolio|journal|inbox|certificates|purchases|withdrawals))?$/, false],
  [/^(?:prop|perpetual)\/[^/]+$/, false],
]
const ALIASES = { economy: 'transparency', coach: 'ambassador#verified-coach' }
/* old single-segment section links (pre-gateway landing hashes) */
const LEGACY_SECTIONS = { markets: 'markets', accounts: 'challenges', how: 'challenges', team: 'challenges', rules: 'challenges', plans: 'challenges' }
const APP_ENTRY = { terminal: 'prop/trade', portfolio: 'prop/portfolio', journal: 'prop/journal', openchart: 'openchart' }

/** what the server does with a document request path */
export function resolveDocument(pathname, defaultLocale = 'en') {
  let path = pathname
  try { path = decodeURI(pathname) } catch { return { kind: 'notfound' } }
  /* '//host' or '/\\host' would become a protocol-relative redirect to
     another site: such paths are never pages */
  if (/\/\/|\\/.test(path)) return { kind: 'notfound' }
  if (path !== '/' && path.endsWith('/')) return { kind: 'redirect', status: 301, location: path.replace(/\/+$/, '') || '/' }
  if (path === '/') return { kind: 'redirect', status: 302, location: `/${defaultLocale}/home` }
  const parts = path.slice(1).split('/')
  const first = parts[0], lower = first.toLowerCase()
  const locale = LOCALE_BY_LOWER.get(lower)
  if (!locale) {
    if (parts.length === 1 && LEGACY_SECTIONS[lower]) return { kind: 'redirect', status: 302, location: `/${defaultLocale}/${LEGACY_SECTIONS[lower]}` }
    if (parts.length === 1 && APP_ENTRY[lower]) return { kind: 'redirect', status: 302, location: `/${defaultLocale}/${APP_ENTRY[lower]}` }
    if (parts.length === 2 && (lower === 'prop' || lower === 'perpetual')) return { kind: 'redirect', status: 302, location: `/${defaultLocale}/${lower}/${parts[1]}` }
    return { kind: 'notfound', locale: defaultLocale }
  }
  const rest = parts.slice(1).join('/')
  if (first !== locale) return { kind: 'redirect', status: 301, location: `/${locale}${rest ? `/${rest}` : '/home'}` }
  if (!rest) return { kind: 'redirect', status: 301, location: `/${locale}/home` }
  if (ALIASES[rest]) return { kind: 'redirect', status: 301, location: `/${locale}/${ALIASES[rest]}` }
  if (PUBLIC.has(rest)) {
    const locales = localesFor(rest)
    if (!locales.includes(locale)) return { kind: 'redirect', status: 301, location: `/en/${rest}` }
    return { kind: 'page', route: rest, locale }
  }
  for (const [pattern, indexable] of APP_ROUTES) if (pattern.test(rest)) return { kind: 'app', locale, indexable }
  return { kind: 'notfound', locale }
}

/* ---- head --------------------------------------------------------------- */
const ogLang = locale => (locale === 'fa' || locale === 'ar' ? 'fa' : 'en')
const ogSlug = route => route.replace(/\//g, '-')

function breadcrumbs(origin, route, locale, title) {
  const items = [{ '@type': 'ListItem', position: 1, name: BRAND, item: `${origin}/${locale}/home` }]
  if (route !== 'home') {
    if (route.includes('/')) {
      const parent = route.split('/')[0]
      const p = pageText(parent, locale)
      if (p && PUBLIC.has(parent)) items.push({ '@type': 'ListItem', position: 2, name: p.h1, item: `${origin}/${locale}/${parent}` })
    }
    items.push({ '@type': 'ListItem', position: items.length + 1, name: title, item: `${origin}/${locale}/${route}` })
  }
  return { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items }
}

function structuredData({ origin, route, locale, text, offers, ogImage }) {
  const org = {
    '@context': 'https://schema.org', '@type': 'Organization', '@id': `${origin}/#organization`,
    name: BRAND, alternateName: ['OpenFi', 'اوپن‌فاند'], url: `${origin}/`, logo: `${origin}/assets/og/logo-512.png`,
    sameAs: ['https://github.com/algomanlife/openfund'],
  }
  const out = [org, breadcrumbs(origin, route, locale, text.h1)]
  if (route === 'home') out.push({
    '@context': 'https://schema.org', '@type': 'WebSite', '@id': `${origin}/#website`, name: BRAND, url: `${origin}/`,
    inLanguage: SITE_LOCALES, publisher: { '@id': `${origin}/#organization` },
    potentialAction: { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: `${origin}/${locale}/search?q={search_term_string}` }, 'query-input': 'required name=search_term_string' },
  })
  if (route === 'challenges' && offers) out.push({
    '@context': 'https://schema.org', '@type': 'Product', name: text.h1 || text.title, description: text.description,
    image: ogImage, brand: { '@type': 'Brand', name: BRAND },
    offers: { '@type': 'AggregateOffer', priceCurrency: 'USD', lowPrice: offers.low, highPrice: offers.high, offerCount: offers.count, availability: 'https://schema.org/InStock', url: `${origin}/${locale}/challenges` },
  })
  if (route === 'whitepaper' || route === 'terms' || route === 'privacy' || route === 'tournament/terms') out.push({
    '@context': 'https://schema.org', '@type': 'Article', headline: text.h1, description: text.description, inLanguage: locale,
    image: ogImage, mainEntityOfPage: `${origin}/${locale}/${route}`, author: { '@id': `${origin}/#organization` }, publisher: { '@id': `${origin}/#organization` },
  })
  return out
}

/* ---- the document template ---------------------------------------------- */
/** the built app shell split around the parts the server writes */
export function prepareTemplate(html) {
  const stripped = html
    .replace(/<title>[\s\S]*?<\/title>\s*/, '')
    .replace(/\s*<!-- Static fallback branding metadata[\s\S]*?-->/, '')
    .replace(/\s*<meta name="description"[^>]*>/, '')
    .replace(/\s*<meta property="og:[^"]+"[^>]*>/g, '')
    .replace(/\s*<meta name="twitter:[^"]+"[^>]*>/g, '')
  if (!/<div id="root"><\/div>/.test(stripped) || !/<\/head>/.test(stripped) || !/<html lang="[^"]*" dir="[^"]*">/.test(stripped)) throw Error('app shell: unexpected index.html structure')
  return stripped
}

function siteMap(locale) {
  return PUBLIC_SITE_ROUTES.filter(r => localesFor(r).includes(locale) && r !== 'home')
    .map(r => `<li><a href="/${locale}/${r}">${esc(pageText(r, locale)?.h1 || r)}</a></li>`).join('')
}

const MAP_LABEL = { fa: 'صفحه‌های اوپن‌فاند', en: 'Openfund pages', ar: 'صفحات Openfund', ru: 'Страницы Openfund', 'zh-CN': 'Openfund 页面', es: 'Páginas de Openfund', fr: 'Pages Openfund', de: 'Openfund-Seiten' }

export function renderPage(template, { origin, route, locale, offers = null, verification = {} }) {
  const text = pageText(route, locale)
  const url = `${origin}/${locale}/${route}`
  const locales = localesFor(route)
  const ogImage = `${origin}/assets/og/${ogSlug(route)}-${ogLang(locale)}.jpg`
  const head = [
    `<title>${esc(text.title)}</title>`,
    `<meta name="description" content="${esc(text.description)}">`,
    '<meta name="robots" content="index,follow,max-image-preview:large">',
    `<link rel="canonical" href="${esc(url)}">`,
    ...locales.map(l => `<link rel="alternate" hreflang="${l}" href="${esc(`${origin}/${l}/${route}`)}">`),
    `<link rel="alternate" hreflang="x-default" href="${esc(`${origin}/${locales.includes('en') ? 'en' : locales[0]}/${route}`)}">`,
    `<meta property="og:site_name" content="${BRAND}">`,
    `<meta property="og:type" content="${route === 'whitepaper' ? 'article' : 'website'}">`,
    `<meta property="og:title" content="${esc(text.title)}">`,
    `<meta property="og:description" content="${esc(text.description)}">`,
    `<meta property="og:url" content="${esc(url)}">`,
    `<meta property="og:locale" content="${OG_LOCALE[locale]}">`,
    `<meta property="og:image" content="${esc(ogImage)}">`,
    '<meta property="og:image:width" content="1200">', '<meta property="og:image:height" content="630">',
    `<meta property="og:image:alt" content="${esc(text.h1)}">`,
    '<meta name="twitter:card" content="summary_large_image">',
    `<meta name="twitter:title" content="${esc(text.title)}">`,
    `<meta name="twitter:description" content="${esc(text.description)}">`,
    `<meta name="twitter:image" content="${esc(ogImage)}">`,
    ...(verification.google ? [`<meta name="google-site-verification" content="${esc(verification.google)}">`] : []),
    ...(verification.bing ? [`<meta name="msvalidate.01" content="${esc(verification.bing)}">`] : []),
    ...structuredData({ origin, route, locale, text, offers, ogImage }).map(d => `<script type="application/ld+json">${jsonLd(d)}</script>`),
  ].map(line => `  ${line}`).join('\n')
  /* the page's own main text, readable without JavaScript; React replaces
     it on mount and the boot loader covers it until then */
  const body = `<div class="of-ssr" lang="${locale}" dir="${RTL.has(locale) ? 'rtl' : 'ltr'}">` +
    `<header><a href="/${locale}/home">${BRAND}</a></header>` +
    `<main><h1>${esc(text.h1)}</h1>${text.lead ? `<p>${esc(text.lead)}</p>` : ''}${text.description && text.description !== text.lead ? `<p>${esc(text.description)}</p>` : ''}</main>` +
    `<nav aria-label="${esc(MAP_LABEL[locale])}"><ul>${siteMap(locale)}</ul></nav></div>`
  return template
    .replace(/<html lang="[^"]*" dir="[^"]*">/, `<html lang="${locale}" dir="${RTL.has(locale) ? 'rtl' : 'ltr'}">`)
    .replace('</head>', `${head}\n</head>`)
    .replace('<div id="root"></div>', `<div id="root">${body}</div>`)
}

/** app shell for non-indexed application routes and indexable item pages */
export function renderApp(template, { locale, indexable, verification = {} }) {
  const extra = [
    `<title>${BRAND}</title>`,
    `<meta name="robots" content="${indexable ? 'index,follow' : 'noindex'}">`,
    ...(verification.google ? [`<meta name="google-site-verification" content="${esc(verification.google)}">`] : []),
  ].map(line => `  ${line}`).join('\n')
  return template
    .replace(/<html lang="[^"]*" dir="[^"]*">/, `<html lang="${locale}" dir="${RTL.has(locale) ? 'rtl' : 'ltr'}">`)
    .replace('</head>', `${extra}\n</head>`)
}

/* ---- challenge prices for the Product schema (published catalog) -------- */
export function offersFromPlans(rows) {
  const prices = []
  for (const { configuration: c = {} } of rows) {
    if (c.free || c.lab) continue
    for (const v of Object.values(c.priceUsd || {})) { const n = Number(v); if (Number.isFinite(n) && n > 0) prices.push(n) }
  }
  return prices.length ? { low: Math.min(...prices), high: Math.max(...prices), count: prices.length } : null
}

/** a same-site path only: never protocol-relative or absolute */
const safeLocation = location =>
  (location.startsWith('/') && !location.startsWith('//') && !location.startsWith('/\\') ? location : '/')

/** Pure: what to answer for a document request (facts copied from the
 *  request, never the request itself). Returns { status, headers, body }. */
export async function documentResponse(facts, { shell, publicOrigin = null, verification = {}, loadOffers = async () => null, csp }) {
  const origin = publicOrigin || siteOrigin(facts.host, facts.protocol)
  const doc = resolveDocument(facts.path, facts.locale)
  const headers = { 'Content-Security-Policy': csp }
  if (doc.kind === 'redirect') {
    const queryAt = facts.url.indexOf('?')
    const query = queryAt >= 0 ? facts.url.slice(queryAt) : ''
    const [base, hash = ''] = doc.location.split('#')
    headers['Cache-Control'] = doc.status === 301 ? 'public, max-age=3600' : 'private, no-store'
    if (doc.status === 302) headers.Vary = 'Accept-Language, Cookie'
    headers.Location = safeLocation(`${base}${query}${hash ? `#${hash}` : ''}`)
    return { status: doc.status, headers, body: '' }
  }
  if (doc.kind === 'notfound') return errorResponse(404, doc.locale || facts.locale)
  headers['Content-Type'] = 'text/html; charset=utf-8'
  headers['Cache-Control'] = 'no-cache, must-revalidate'
  if (doc.kind === 'app') {
    if (!doc.indexable) headers['X-Robots-Tag'] = 'noindex'
    return { status: 200, headers, body: renderApp(shell(), { locale: doc.locale, indexable: doc.indexable, verification }) }
  }
  if (!origin) return errorResponse(400, doc.locale)
  const offers = doc.route === 'challenges' ? await loadOffers() : null
  return { status: 200, headers, body: renderPage(shell(), { origin, route: doc.route, locale: doc.locale, offers, verification }) }
}

/** the themed error document with its real status code, as a response plan */
export function errorResponse(status, locale = 'en') {
  return {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex',
      /* error pages run only the same-origin scene script (no inline
         script, no network access): the strictest policy otherwise applies */
      'Content-Security-Policy': "default-src 'none'; script-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; font-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    },
    body: errorPage(status, locale),
  }
}

/** write a response plan (status, headers, escaped body) to the response */
export function writeResponse(out, plan) {
  out.status(plan.status)
  for (const [name, value] of Object.entries(plan.headers)) out.setHeader(name, value)
  return out.end(plan.body)
}

/** Express handler for HTML navigations; mounted after the static assets. */
/* A browser navigation (Accept: text/html) gets every document response.
   Clients that accept anything (no Accept header, or a wildcard: link previews, monitors,
   the wallet SDK's HEAD probe) get the document only for a real page or app
   route; API paths and unknown paths keep their JSON answers. */
export function wantsDocument(req) {
  const accept = req.headers.accept || ''
  if (/text\/html/.test(accept)) return true
  if (accept && !/\*\/\*/.test(accept)) return false
  const { kind } = resolveDocument(req.path)
  return kind === 'page' || kind === 'app'
}

export function siteDocuments({ templatePath, publicOrigin = null, defaultLocale = () => 'en', pool = null, csp, env = process.env }) {
  let template = null, templateAt = 0
  const shell = () => {
    /* re-read when the build changes (local development rebuilds) */
    const at = fs.statSync(templatePath).mtimeMs
    if (!template || at !== templateAt) { template = prepareTemplate(fs.readFileSync(templatePath, 'utf8')); templateAt = at }
    return template
  }
  const verification = { google: env.GOOGLE_SITE_VERIFICATION || '', bing: env.BING_SITE_VERIFICATION || '' }
  let offers = null, offersAt = 0
  const loadOffers = async () => {
    if (!pool || Date.now() - offersAt < 10 * 60_000) return offers
    offersAt = Date.now()
    try { offers = offersFromPlans((await pool.query(`SELECT configuration FROM challenge_plans WHERE status='active'`)).rows) } catch { /* the schema is optional */ }
    return offers
  }
  const context = { shell, publicOrigin, verification, loadOffers, csp }
  return (req, res, next) => {
    if ((req.method !== 'GET' && req.method !== 'HEAD') || !wantsDocument(req)) return next()
    const facts = { path: req.path, url: req.originalUrl, host: req.headers.host, protocol: req.protocol, locale: choiceLocale(req.headers.cookie) || defaultLocale(req) }
    documentResponse(facts, context).then(plan => writeResponse(res, plan), next)
  }
}

/** the themed error document with its real status code */
export function sendError(out, status, locale = 'en') {
  return writeResponse(out, errorResponse(status, locale))
}
