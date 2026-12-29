/**
 * Public SEO documents: /sitemap.xml and /robots.txt.
 *
 * The indexable website routes are listed once here and mirrored by the
 * client-side head manager (apps/web-react/src/features/loading/seoHead.ts);
 * apps/web-react/test/public-content.test.mjs fails when the two disagree.
 * Absolute URLs use the region's canonical origin (PUBLIC_ORIGIN, ADR 0043);
 * without it, each serving domain is self-canonical (the request origin). The host is validated and responses vary by Host, so a forged Host
 * header cannot produce a document for another domain from a shared cache.
 * Authenticated product routes (terminal, portfolio, purchases) are excluded
 * and stay noindex.
 */
export const SITE_LOCALES = ['en', 'es', 'fr', 'de', 'ru', 'zh-CN', 'ar', 'fa']

/** route → locales that publish it (the whitepaper is a fa/en publication) */
export const PUBLIC_SITE_ROUTES = [
  'home', 'challenges', 'news', 'markets', 'rulebook', 'transparency', 'revenue-model', 'live-market-access',
  'ambassador', 'governance', 'council-nft', 'faq', 'tools', 'learn', 'learn/glossary', 'referral', 'whitepaper', 'campaign', 'about', 'contact', 'apps', 'roadmap', 'developers', 'bug-bounty', 'airdrop', 'open-bot', 'bots', 'charts', 'trade', 'smart-contracts', 'status', 'terms', 'privacy',
  'tournament', 'tournament/terms', 'trading-objectives', 'labs', 'migrate', 'certificate-verification',
]
/* the whitepaper and the sales-campaign landing are fa/en publications; the
   Open Bot landing is fa/en until its other locales have reviewed copy */
const ROUTE_LOCALES = { whitepaper: ['fa', 'en'], campaign: ['fa', 'en'], 'open-bot': ['fa', 'en'] }
export const localesFor = route => ROUTE_LOCALES[route] || SITE_LOCALES

const HOST = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$|^localhost$|^127\.0\.0\.1$/i
const escapeXml = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** https origin for a validated public host; null for anything else */
export function siteOrigin(hostHeader, protocol = 'https') {
  const raw = String(hostHeader || '').trim().toLowerCase()
  const [host, port, extra] = raw.split(':')
  if (extra !== undefined || !HOST.test(host || '')) return null
  if (port !== undefined && !/^\d{2,5}$/.test(port)) return null
  const local = host === 'localhost' || host === '127.0.0.1'
  return `${local ? protocol : 'https'}://${host}${port ? `:${port}` : ''}`
}

export function sitemapXml(origin) {
  const urls = []
  for (const route of PUBLIC_SITE_ROUTES) {
    const locales = localesFor(route)
    for (const locale of locales) {
      const alternates = locales.map(l => `    <xhtml:link rel="alternate" hreflang="${l}" href="${escapeXml(`${origin}/${l}/${route}`)}"/>`)
      /* x-default: English, the fallback of the Geo-IP language policy (ADR 0043) */
      alternates.push(`    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(`${origin}/${locales.includes('en') ? 'en' : locales[0]}/${route}`)}"/>`)
      urls.push(`  <url>\n    <loc>${escapeXml(`${origin}/${locale}/${route}`)}</loc>\n${alternates.join('\n')}\n  </url>`)
    }
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`
}

export function robotsTxt(origin) {
  return [
    'User-agent: *',
    'Allow: /',
    ...SITE_LOCALES.flatMap(l => [`Disallow: /${l}/prop/`, `Disallow: /${l}/perpetual/`]),
    'Disallow: /terminal', 'Disallow: /portfolio', 'Disallow: /admin', 'Disallow: /purchases/', 'Disallow: /invoices/',
    '',
    `Sitemap: ${origin}/sitemap.xml`,
    '',
  ].join('\n')
}

/* RFC 9116 security.txt (ADR 0057). Expires is a fixed date that the
   release gate checks (test/seo.test.mjs fails when fewer than 60 days are
   left), so the file is renewed deliberately, never silently. */
export const SECURITY_TXT_EXPIRES = '2027-10-31T23:59:59.000Z'
export const SECURITY_ADVISORY_URL = 'https://github.com/algomanlife/openfund/security/advisories/new'
export function securityTxt(origin) {
  return [
    `Contact: ${SECURITY_ADVISORY_URL}`,
    `Expires: ${SECURITY_TXT_EXPIRES}`,
    `Policy: ${origin}/en/bug-bounty`,
    'Policy: https://github.com/algomanlife/openfund/blob/main/SECURITY.md',
    `Acknowledgments: ${origin}/en/bug-bounty#bb-hall`,
    'Preferred-Languages: en, fa',
    `Canonical: ${origin}/.well-known/security.txt`,
    '',
  ].join('\n')
}

/** Express routes; registered before the static mount and the SPA fallback. */
export function seoRoutes(app, { publicOrigin = null } = {}) {
  const send = (type, render) => (req, res) => {
    /* a region's canonical origin (PUBLIC_ORIGIN) wins over the request host */
    const origin = publicOrigin || siteOrigin(req.headers.host, req.protocol)
    if (!origin) return res.set('Cache-Control', 'no-store').status(400).type('text/plain').send('invalid host')
    res.set('Cache-Control', 'public, max-age=3600').vary('Host').type(type).send(render(origin))
  }
  app.get('/sitemap.xml', send('application/xml', sitemapXml))
  app.get('/robots.txt', send('text/plain', robotsTxt))
  app.get(['/.well-known/security.txt', '/security.txt'], send('text/plain', securityTxt))
}
