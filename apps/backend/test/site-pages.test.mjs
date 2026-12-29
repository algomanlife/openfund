import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { resolveDocument, renderPage, renderApp, prepareTemplate, pageText, routeTitle, offersFromPlans, wantsDocument, errorResponse } from '../site-pages.js'
import { errorPage, ERROR_STATUSES } from '../errors.js'
import { PUBLIC_SITE_ROUTES, SITE_LOCALES, localesFor } from '../seo.js'

const shell = readFileSync(new URL('../../web-react/index.html', import.meta.url), 'utf8')
const template = prepareTemplate(shell)
const ORIGIN = 'https://openfi.cloud'

test('every client route is a page, an app route or a redirect, never a 404', () => {
  const main = readFileSync(new URL('../../web-react/src/main.tsx', import.meta.url), 'utf8')
  const paths = [...main.matchAll(/path: [`'](\/[^`']*)[`']/g)].map(m => m[1])
    .flatMap(p => p.includes('${product}') ? ['prop', 'perpetual'].map(x => p.replace('${product}', x)) : [p])
    .filter(p => p !== '/:section')
  assert.ok(paths.length > 50)
  for (const p of paths) {
    const sample = p.replace(':locale', 'fa').replace(/:[a-z]+/g, 'sample')
    const doc = resolveDocument(sample, 'en')
    assert.notEqual(doc.kind, 'notfound', `${p} (${sample}) would answer 404`)
  }
  for (const child of ['dashboard', 'trade', 'chart', 'openchart', 'radar', 'heatmap', 'portfolio', 'journal', 'inbox', 'certificates', 'purchases', 'withdrawals'])
    assert.equal(resolveDocument(`/en/prop/${child}`).kind, 'app', child)
})

test('public pages are server-rendered pages; private routes are noindex app shells', () => {
  for (const route of PUBLIC_SITE_ROUTES) for (const locale of localesFor(route)) {
    assert.deepEqual(resolveDocument(`/${locale}/${route}`), { kind: 'page', route, locale })
  }
  for (const p of ['/fa/checkout', '/en/prop/trade', '/en/governance/workspace', '/fa/search', '/en/ref/abc', '/fa/openchart', '/zh-CN/openchart']) {
    const doc = resolveDocument(p)
    assert.equal(doc.kind, 'app', p); assert.equal(doc.indexable, false, p)
  }
  assert.equal(resolveDocument('/en/tools/position-size').indexable, true)
  assert.equal(resolveDocument('/fa/learn/lessons/funding').indexable, true)
})

test('duplicate addresses collapse with 301; language-dependent entries use 302', () => {
  const r = p => resolveDocument(p, 'fa')
  assert.deepEqual(r('/fa/home/'), { kind: 'redirect', status: 301, location: '/fa/home' })
  assert.deepEqual(r('/FA/markets'), { kind: 'redirect', status: 301, location: '/fa/markets' })
  assert.deepEqual(r('/zh-cn/faq'), { kind: 'redirect', status: 301, location: '/zh-CN/faq' })
  assert.deepEqual(r('/en'), { kind: 'redirect', status: 301, location: '/en/home' })
  assert.deepEqual(r('/en/economy'), { kind: 'redirect', status: 301, location: '/en/transparency' })
  assert.deepEqual(r('/fa/coach'), { kind: 'redirect', status: 301, location: '/fa/ambassador#verified-coach' })
  assert.deepEqual(r('/ru/whitepaper'), { kind: 'redirect', status: 301, location: '/en/whitepaper' })
  assert.deepEqual(r('/ar/campaign'), { kind: 'redirect', status: 301, location: '/en/campaign' })
  assert.deepEqual(r('/'), { kind: 'redirect', status: 302, location: '/fa/home' })
  assert.deepEqual(r('/terminal'), { kind: 'redirect', status: 302, location: '/fa/prop/trade' })
  /* Open Chart's short address keeps the visitor's language */
  assert.deepEqual(r('/openchart'), { kind: 'redirect', status: 302, location: '/fa/openchart' })
  assert.deepEqual(r('/markets'), { kind: 'redirect', status: 302, location: '/fa/markets' })
  assert.deepEqual(r('/prop/journal'), { kind: 'redirect', status: 302, location: '/fa/prop/journal' })
})

test('unknown addresses are real 404s', () => {
  for (const p of ['/fa/nope', '/xx/home', '/en/home/extra', '/wp-admin', '/fa/learn/lessons', '/%E0%A4%A'])
    assert.equal(resolveDocument(p).kind, 'notfound', p)
})

test('a public page carries its own head: one title, description, canonical, hreflang, Open Graph, banner and JSON-LD', () => {
  for (const [route, locale] of [['home', 'fa'], ['challenges', 'en'], ['whitepaper', 'fa'], ['faq', 'ru'], ['tournament/terms', 'en']]) {
    const html = renderPage(template, { origin: ORIGIN, route, locale, offers: { low: 49, high: 599, count: 12 } })
    const text = pageText(route, locale)
    assert.equal((html.match(/<title>/g) || []).length, 1, `${route}: one title`)
    assert.equal((html.match(/<meta name="description"/g) || []).length, 1, `${route}: one description`)
    assert.equal((html.match(/<h1>/g) || []).length, 1, `${route}: one h1`)
    assert.ok(html.includes(`<link rel="canonical" href="${ORIGIN}/${locale}/${route}">`))
    for (const l of localesFor(route)) assert.ok(html.includes(`hreflang="${l}" href="${ORIGIN}/${l}/${route}"`), `${route} ${l}`)
    assert.ok(html.includes('hreflang="x-default"'))
    assert.match(html, new RegExp(`<html lang="${locale}" dir="${locale === 'fa' || locale === 'ar' ? 'rtl' : 'ltr'}">`))
    const banner = `${ORIGIN}/assets/og/${route.replace(/\//g, '-')}-${locale === 'fa' || locale === 'ar' ? 'fa' : 'en'}.jpg`
    assert.ok(html.includes(`<meta property="og:image" content="${banner}">`) && html.includes('summary_large_image'), `${route}: banner`)
    assert.ok(text.title.length > 10 && text.description.length >= (locale === 'zh-CN' ? 15 : 50) && text.description.length <= 160, `${route} ${locale}: title/description length`)
    const ld = [...html.matchAll(/<script type="application\/ld\+json">([^<]*)<\/script>/g)].map(m => JSON.parse(m[1]))
    assert.ok(ld.some(d => d['@type'] === 'Organization') && ld.some(d => d['@type'] === 'BreadcrumbList'), route)
    if (route === 'home') assert.ok(ld.some(d => d['@type'] === 'WebSite' && d.potentialAction), 'WebSite search action')
    if (route === 'challenges') assert.deepEqual(ld.find(d => d['@type'] === 'Product').offers.lowPrice, 49)
    if (route === 'whitepaper' || route === 'tournament/terms') assert.ok(ld.some(d => d['@type'] === 'Article'), `${route}: Article`)
    assert.ok(html.includes(`<a href="/${locale}/faq">`) || route === 'faq', `${route}: links into the site`)
  }
})

test('every public page in every locale has distinct, non-empty texts and a banner file', () => {
  const titles = new Set(), descriptions = new Set()
  for (const route of PUBLIC_SITE_ROUTES) for (const locale of localesFor(route)) {
    const t = pageText(route, locale)
    assert.ok(t && t.h1 && t.description, `${locale}/${route}`)
    assert.ok(!titles.has(t.title), `duplicate title ${t.title}`); titles.add(t.title)
    assert.ok(!descriptions.has(t.description), `duplicate description on ${locale}/${route}`); descriptions.add(t.description)
  }
  for (const route of PUBLIC_SITE_ROUTES) for (const lang of ['fa', 'en'])
    assert.ok(existsSync(new URL(`../../web-react/public/assets/og/${route.replace(/\//g, '-')}-${lang}.jpg`, import.meta.url)), `banner ${route}-${lang}`)
})

test('the server writes nothing a page can break out of', () => {
  const evil = renderApp(template, { locale: 'en', indexable: false, verification: { google: '"><script>x</script>' } })
  assert.ok(!evil.includes('<script>x</script>'))
  assert.match(evil, /<meta name="robots" content="noindex">/)
})

test('Product offers come from paid, non-lab plan prices', () => {
  assert.deepEqual(offersFromPlans([
    { configuration: { priceUsd: { 5000: 49, 100000: 499 } } },
    { configuration: { free: true, priceUsd: { 5000: 0 } } },
    { configuration: { lab: { number: 1 }, priceUsd: { 5000: 9 } } },
  ]), { low: 49, high: 499, count: 2 })
  assert.equal(offersFromPlans([]), null)
})

test('error pages: real status text in the solar theme, only the same-origin scene script, links back into the site', () => {
  for (const status of ERROR_STATUSES) for (const locale of ['fa', 'en', 'ru']) {
    const html = errorPage(status, locale)
    assert.ok(html.includes(`<p class="code">${status}</p>`), `${status}`)
    /* one script, the live scene by its fixed same-origin path; no inline script */
    assert.equal(html.split(/<script/i).length - 1, 1, 'exactly one script element')
    assert.ok(html.includes('<script type="module" src="/assets/error-scene.js"></script>'), 'only the scene script, with no inline code')
    assert.match(html, /<canvas class="scene-live"><\/canvas>/)
    assert.match(html, /solar-scene-still\.webp/, 'the still frame stays as the fallback')
    assert.match(html, /<meta name="robots" content="noindex">/)
    assert.ok(html.includes(`href="/${locale}/home"`), `${status} ${locale} home link (the logo)`)
    /* each product opens its own landing page (owner request 2026-12-13) */
    for (const page of ['challenges', 'charts', 'trade', 'bots', 'contact']) assert.ok(html.includes(`href="/${locale}/${page}"`), `${status} ${locale} ${page}`)
    assert.match(html, /<img src="\/assets\/mark-mint\.svg"/)
    assert.match(html, /prefers-reduced-motion/)
  }
  assert.match(errorPage(404, 'fa'), /<html lang="fa" dir="rtl">/)
  assert.match(errorPage(999, 'en'), /<p class="code">500<\/p>/)
  /* the title and text are in the language of the address, in one structure */
  for (const status of ERROR_STATUSES) {
    const titles = SITE_LOCALES.map(locale => errorPage(status, locale).match(/<title>(.*)<\/title>/)[1])
    for (const [i, title] of titles.entries()) assert.match(title, new RegExp(`^${status} · \\S.* \\| Openfund$`), `${status} ${SITE_LOCALES[i]}`)
    assert.equal(new Set(titles).size, SITE_LOCALES.length, `${status}: a title per language`)
  }
  assert.match(errorPage(404, 'ar'), /<html lang="ar" dir="rtl">/)
  assert.match(errorPage(404, 'xx'), /<html lang="en" dir="ltr">/)
  /* the error policy admits only same-origin script files: no inline script, eval or network */
  const csp = errorResponse(404, 'en').headers['Content-Security-Policy']
  assert.match(csp, /default-src 'none'/)
  assert.match(csp, /script-src 'self';/)
  assert.ok(!/unsafe-inline'[^;]*;[^;]*$/.test(csp.split('script-src')[1].split(';')[0]) && !/script-src[^;]*unsafe/.test(csp), 'no unsafe script source')
  assert.ok(!/connect-src/.test(csp), 'no network access')
})

test('the catalog covers exactly the public routes and locales', () => {
  const catalog = JSON.parse(readFileSync(new URL('../seo-pages.json', import.meta.url), 'utf8')).pages
  assert.deepEqual(Object.keys(catalog).sort(), [...PUBLIC_SITE_ROUTES].sort())
  for (const route of PUBLIC_SITE_ROUTES) assert.deepEqual(Object.keys(catalog[route]).sort(), [...localesFor(route)].sort(), route)
  assert.deepEqual(SITE_LOCALES.length, 8)
})

test('no open redirect: protocol-relative and backslash paths are 404s, and a Location never leaves the site', async () => {
  for (const p of ['//evil.example/', '//evil.example', '/\\evil.example/', '/fa//evil.example/'])
    assert.equal(resolveDocument(p).kind, 'notfound', p)
  /* an encoded slash stays inside the path: a same-site redirect */
  assert.equal(resolveDocument('/%2F%2Fevil.example/').location, '/%2F%2Fevil.example')
  const { documentResponse } = await import('../site-pages.js')
  const ctx = { shell: () => template, csp: "default-src 'self'" }
  const plan = await documentResponse({ path: '/fa/home/', url: '/fa/home/?a=1', host: 'openfi.cloud', protocol: 'https', locale: 'fa' }, ctx)
  assert.equal(plan.status, 301); assert.equal(plan.headers.Location, '/fa/home?a=1')
  const evil = await documentResponse({ path: '//evil.example/', url: '//evil.example/', host: 'openfi.cloud', protocol: 'https', locale: 'en' }, ctx)
  assert.equal(evil.status, 404); assert.equal(evil.headers.Location, undefined)
  const page = await documentResponse({ path: '/en/faq', url: '/en/faq', host: 'openfi.cloud', protocol: 'https', locale: 'en' }, ctx)
  assert.equal(page.status, 200); assert.match(page.body, /<link rel="canonical" href="https:\/\/openfi\.cloud\/en\/faq">/)
  const forged = await documentResponse({ path: '/en/faq', url: '/en/faq', host: 'evil"><x', protocol: 'https', locale: 'en' }, ctx)
  assert.equal(forged.status, 400, 'a forged Host header never yields a document')
})

test('a saved language choice in the of_language cookie decides addresses without a locale', async () => {
  const { choiceLocale, documentResponse } = await import('../site-pages.js')
  assert.equal(choiceLocale('a=1; of_language=zh-CN; b=2'), 'zh-CN')
  assert.equal(choiceLocale('of_language=zh-CN'), 'zh-CN')
  for (const bad of ['of_language=xx', 'of_language=zh-cn', 'of_language=%E0', 'other=fa', '', undefined]) assert.equal(choiceLocale(bad), null, String(bad))
  const ctx = { shell: () => template, csp: "default-src 'self'" }
  const plan = await documentResponse({ path: '/', url: '/', host: 'openfi.cloud', protocol: 'https', locale: choiceLocale('of_language=ru') || 'fa' }, ctx)
  assert.equal(plan.status, 302); assert.equal(plan.headers.Location, '/ru/home'); assert.match(plan.headers.Vary, /Cookie/)
})

test('pages answer clients that accept anything (link previews, monitors, HEAD probes); API and unknown paths stay JSON', () => {
  const req = (path, accept) => ({ path, headers: accept === undefined ? {} : { accept } })
  assert.equal(wantsDocument(req('/fa/home', 'text/html,application/xhtml+xml')), true)
  assert.equal(wantsDocument(req('/fa/home', '*/*')), true)
  assert.equal(wantsDocument(req('/fa/home')), true)
  assert.equal(wantsDocument(req('/en/prop/trade', '*/*')), true)
  assert.equal(wantsDocument(req('/fa/home', 'application/json')), false)
  assert.equal(wantsDocument(req('/trading/state', '*/*')), false)
  assert.equal(wantsDocument(req('/fa/no-such-page', '*/*')), false)
  assert.equal(wantsDocument(req('/fa/no-such-page', 'text/html')), true)
})

test('no page title stops on a dangling connective', () => {
  const cut = []
  for (const route of PUBLIC_SITE_ROUTES) for (const locale of localesFor(route)) {
    const page = pageText(route, locale)
    if (/(?:^|\s)(?:که|و|را|and|the|who|to)$/u.test(page.title.replace(/\s*\|\s*Openfund$/, '').trim())) cut.push(`${locale}/${route}: ${page.title}`)
  }
  assert.deepEqual(cut, [])
})

test('application routes are served with their own title in the language of the address', () => {
  for (const [path, title] of [
    ['/fa/prop/trade', 'معاملات | Openfund Prop'], ['/en/perpetual/portfolio', 'Portfolio | Openfund Perpetual'],
    ['/de/checkout', 'Challenge kaufen | Openfund'], ['/en/openchart', 'Open Chart | Openfund'],
    ['/ru/governance/workspace', 'Рабочее пространство совета | Openfund'], ['/en/tools/position-size', 'Tools | Openfund'],
    ['/en/prop/no-such-page', 'Openfund'],
  ]) {
    const doc = resolveDocument(path)
    assert.equal(doc.kind, 'app', path)
    assert.ok(renderApp(template, doc).includes(`<title>${title}</title>`), path)
  }
  assert.equal(routeTitle('__proto__', 'en'), 'Openfund')
  assert.equal(routeTitle(undefined, 'en'), 'Openfund')
})
