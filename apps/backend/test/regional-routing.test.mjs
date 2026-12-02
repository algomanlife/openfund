/* ADR 0071: one canonical origin, retired alias compatibility and no
   geography-dependent redirects. Pure policy tests need no database or npm
   dependency; the Express integration remains in geo.test.mjs. */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { runtimeConfigScript } from '../runtime-config.js'
import { canonicalConfig, canonicalRedirect, canonicalHostMiddleware } from '../canonical-host.js'
import { evaluate, canonicalCondition, toCloudflare, PAGE_LOCALES, PAGE_EXACT } from '../redirect-policy.js'
import { defaultLocale } from '../geo-locale.js'
import { trustedCountry } from '../geo-trust.js'
import { routeInventory, sample } from './fixtures/route-inventory.mjs'
import { canonicalRule, DNS, CANONICAL } from '../../../infra/cloudflare/policy.mjs'

const ORIGIN = 'https://openfi.cloud'
const ALIASES = ['openfund.cloud', 'www.openfund.cloud', 'www.openfi.cloud']
/* owner decision (FIX6): the second-region hosts are retired, not aliases */
const RETIRED = ['openfi.live', 'www.openfi.live', 'iran.openfi.cloud', 'iran.openfund.cloud']
const ENV = { PUBLIC_ORIGIN: ORIGIN, CANONICAL_ALIAS_HOSTS: ALIASES.join(',') }
const config = canonicalConfig(ENV)
const HOSTS = ['openfi.cloud', ...ALIASES]
const DOC = { 'sec-fetch-dest': 'document', 'sec-fetch-mode': 'navigate', accept: 'text/html' }
const FETCH = { 'sec-fetch-dest': 'empty', accept: 'application/json' }
const SSE = { 'sec-fetch-dest': 'empty', accept: 'text/event-stream' }
const WS = { 'sec-fetch-dest': 'websocket', upgrade: 'websocket', connection: 'Upgrade' }
const SERVER = { accept: '*/*', 'user-agent': 'probe' }
const PAGE_URLS = ['/', '/fa/challenges?plan=25k&ref=a%2Fb', '/en/home?a=1&b=2', '/terminal?product=prop', '/de', '/fr/markets', '/es/whitepaper']
const redirect = (host, url, extra = {}) => canonicalRedirect(config, { method: 'GET', host, path: url.split('?')[0], url, headers: DOC, ...extra })

const MACHINE = [
  /* API reads and writes */
  ['GET', '/trading/state', FETCH], ['GET', '/portfolio/overview', FETCH], ['GET', '/accounts', FETCH], ['GET', '/accounts', DOC],
  ['POST', '/products/prop/orders', FETCH], ['POST', '/purchases/orders', FETCH], ['DELETE', '/trading/orders/1', FETCH],
  ['GET', '/trading/state', DOC], /* a typed API URL is not a page */
  /* auth: SIWE nonce, verification and session reads */
  ['GET', '/auth/nonce', FETCH], ['POST', '/auth/verify', FETCH], ['GET', '/auth/me', FETCH], ['POST', '/auth/logout', FETCH], ['GET', '/auth/nonce', DOC],
  /* payment provider callbacks and events (server-to-server; a provider may follow a browser-like Accept) */
  ...['/purchases/depay/callback', '/api/payments/depay/callback'].flatMap(p => [['POST', p, SERVER], ['GET', p, DOC]]),
  ...['/purchases/depay/events', '/api/payments/depay/events'].map(p => ['POST', p, SERVER]),
  /* signed regional sync */
  ['POST', '/sync/v1/batches', SERVER], ['GET', '/sync/v1/hello', SERVER], ['GET', '/sync/v1/events', SERVER], ['GET', '/sync/v1/hello', DOC],
  /* event streams and WebSocket upgrades */
  ['GET', '/trading/stream', SSE], ['GET', '/api/footprint/stream', SSE], ['GET', '/trading/stream', WS], ['GET', '/fa/home', WS], ['GET', '/', SSE],
  /* health, readiness, identity and runtime probes */
  ['GET', '/health', SERVER], ['HEAD', '/health', SERVER], ['GET', '/ready', SERVER], ['GET', '/version', SERVER], ['GET', '/version', DOC],
  ['GET', '/runtime/status', SERVER], ['GET', '/runtime/ingress', DOC], ['GET', '/runtime-config.js', { accept: '*/*', 'sec-fetch-dest': 'script' }],
  ['GET', '/robots.txt', DOC], ['GET', '/sitemap.xml', DOC],
  /* static assets, including those requested by a page on an alias */
  ['GET', '/assets/index-abc123.js', { accept: '*/*', 'sec-fetch-dest': 'script' }], ['GET', '/assets/index-abc123.css', { accept: 'text/css,*/*;q=0.1', 'sec-fetch-dest': 'style' }],
  ['GET', '/favicon.ico', { accept: 'image/avif,image/webp,*/*', 'sec-fetch-dest': 'image' }], ['GET', '/brand/logo.svg', DOC],
  ['GET', '/fonts/dastkhat.woff2', { accept: '*/*', 'sec-fetch-dest': 'font' }], ['GET', '/react/assets/index.js', DOC], ['GET', '/cms/items/home_content', FETCH],
  /* a page path is still not a navigation when it is not a top-level document */
  ['GET', '/fa/home', { 'sec-fetch-dest': 'iframe', accept: 'text/html' }], ['GET', '/fa/home', { accept: '*/*' }], ['POST', '/fa/home', DOC], ['OPTIONS', '/fa/home', DOC],
]


test('Render aliases match the declared single-origin redirect configuration', () => {
  const blueprint = readFileSync(new URL('../../../render.yaml', import.meta.url), 'utf8')
  assert.ok(blueprint.includes(`value: "${ENV.CANONICAL_ALIAS_HOSTS}"`))
  for (const host of RETIRED) assert.equal(redirect(host, '/fa/home'), null, `${host} is retired, not an alias`)
  assert.deepEqual(CANONICAL, { GLOBAL: ORIGIN })
  for (const host of ['iran.openfi.cloud', 'iran.openfund.cloud']) {
    assert.equal(DNS[host].content, 'openfund-our6.onrender.com')
    assert.equal(DNS[host].proxied, true)
  }
})

test('every alias reaches the canonical origin in one hop, preserving path and query', () => {
  for (const host of HOSTS) for (const url of PAGE_URLS) for (const method of ['GET', 'HEAD']) {
    const target = redirect(host, url, { method })
    assert.equal(target, host === 'openfi.cloud' ? null : ORIGIN + url, `${method} ${host}${url}`)
    if (target) assert.equal(redirect(new URL(target).hostname, url, { method }), null, 'no loop')
  }
})

test('country, locale, sessions and retired choices cannot change the redirect destination', () => {
  for (const host of HOSTS) for (const country of ['IR', 'RU', 'CN', 'US', null])
    for (const cookie of ['', 'of-region=iran', 'of-region=global', 'openfund_session=synthetic', 'of-language-choice=fa'])
      for (const region of ['iran', 'global']) {
        const url = `/fa/home?region=${region}`
        assert.equal(redirect(host, url, { country, cookie }), host === 'openfi.cloud' ? null : ORIGIN + url)
      }
})

test('API, auth, callbacks, streams, upgrades, probes, assets and non-navigation requests stay in place', () => {
  for (const host of HOSTS) for (const [method, url, headers] of MACHINE)
    assert.equal(redirect(host, url, { method, headers }), null, `${method} ${host}${url}`)
})

test('every actual backend API route stays in place even with browser document headers', () => {
  const routes = routeInventory()
  assert.ok(routes.length > 250)
  for (const route of routes) {
    const path = sample(route.path)
    if (PAGE_EXACT.includes(path)) continue
    for (const host of ALIASES) for (const method of ['GET', 'HEAD', 'POST'])
      assert.equal(redirect(host, path, { method }), null, `${host} ${method} ${path} (${route.file})`)
  }
})

test('all supported locale pages follow the same canonical policy', () => {
  for (const locale of PAGE_LOCALES) for (const host of ALIASES)
    assert.equal(redirect(host, `/${locale}/home`), `${ORIGIN}/${locale}/home`)
})

test('Cloudflare and the application select the same requests on each managed alias', () => {
  const aliases = { 'openfi.cloud': ['www.openfi.cloud', 'iran.openfi.cloud'], 'openfund.cloud': ['openfund.cloud', 'www.openfund.cloud', 'iran.openfund.cloud'] }
  for (const [zone, hosts] of Object.entries(aliases)) {
    const rule = canonicalRule(zone)
    assert.equal(rule.expression, toCloudflare(canonicalCondition(hosts)))
    assert.equal(rule.action_parameters.from_value.status_code, 301)
    assert.equal(rule.action_parameters.from_value.preserve_query_string, true)
    assert.equal(rule.action_parameters.from_value.target_url.expression, `concat("${ORIGIN}", http.request.uri.path)`)
    for (const host of HOSTS) for (const url of PAGE_URLS) {
      const selected = evaluate(canonicalCondition(hosts), { method: 'GET', host, path: url.split('?')[0], headers: DOC })
      assert.equal(selected, hosts.includes(host))
    }
  }
})

test('middleware redirects once with permanent status and leaves retired choices without cookies', () => {
  const middleware = canonicalHostMiddleware(ENV)
  for (const host of HOSTS) for (const region of ['iran', 'global']) {
    const url = `/fa/home?region=${region}`
    let next = 0, result = null
    const headers = {}
    const response = {
      set: (name, value) => { headers[name] = value },
      redirect: (status, location) => { result = { status, location } },
    }
    middleware({ method: 'GET', headers: { host, ...DOC, cookie: 'of-region=iran' }, path: '/fa/home', originalUrl: url, query: { region } }, response, () => { next++ })
    assert.equal(next, host === 'openfi.cloud' ? 1 : 0)
    assert.deepEqual(result, host === 'openfi.cloud' ? null : { status: 301, location: ORIGIN + url })
    assert.equal(headers['Set-Cookie'], undefined)
  }
})

test('trusted country still determines language independently of infrastructure', () => {
  const countries = { IR: 'fa', RU: 'ru', CN: 'zh-CN', SA: 'ar', ES: 'es', FR: 'fr', DE: 'de', US: 'en' }
  for (const [country, locale] of Object.entries(countries)) {
    assert.equal(defaultLocale(trustedCountry({ 'cf-ipcountry': country, 'x-forwarded-for': '172.70.10.20' }, '10.0.0.1')), locale)
    assert.equal(redirect('openfi.cloud', `/${locale}/home`, { country }), null)
  }
  assert.equal(defaultLocale(trustedCountry({ 'cf-ipcountry': 'IR', 'x-forwarded-for': '203.0.113.9' }, '10.0.0.1')), 'en', 'forged country stays untrusted')
})


test('public runtime identity stays GLOBAL even when a retired environment hint is present', () => {
  for (const region of ['GLOBAL', 'IRAN', 'iran', '', undefined]) {
    const context = { window: {} }
    vm.runInNewContext(runtimeConfigScript({ OPENFUND_REGION: region }, false, { geoLocale: 'fa' }), context)
    assert.equal(context.window.__OPENFUND_RUNTIME_CONFIG__.region, 'GLOBAL')
    assert.equal(context.window.__OPENFUND_RUNTIME_CONFIG__.geoLocale, 'fa')
  }
})
