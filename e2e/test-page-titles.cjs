/* Browser-tab titles (docs/website/PAGE_TITLES.md): the title changes on every
 * navigation in every locale, the first HTML already carries it, the terminal
 * and Open Chart lead with the open market and its live price (also in a
 * background-style state with no animation frames), and error pages follow the
 * same structure. Self-contained: serves the built app (npm run build:web), the
 * real document renderer and a small Open Oracle feed; no database, no network. */
const { chromium } = require('playwright')
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const root = path.resolve(__dirname, '..'), dist = path.join(root, 'react')
if (!fs.existsSync(path.join(dist, 'index.html'))) { console.error('react/index.html is missing: run npm run build:web first'); process.exit(1) }
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' }
const ok = (name, value, info = '') => { assert.ok(value, `${name} ${info}`); console.log('PASS - ' + name) }

const markets = [['BTC', 1], ['ETH', 2]].map(([base, pricePrecision]) => ({
  symbol: `${base}/USD`, base, quote: 'USD', group: 'crypto', isOpen: true, pricePrecision, sizePrecision: 4, maxLeverage: 100, minLeverage: 1, minPositionUsd: 50, spreadRate: 0,
}))
const price = { 'BTC/USD': 48000, 'ETH/USD': 3000 }
const rows = () => Object.entries(price).map(([market, value]) => ({ market, price: value, at: Date.now(), mode: 'composite', confidence: 1, stale: false }))
const streams = new Set()
const tick = () => { price['BTC/USD'] += 1.5; price['ETH/USD'] += 0.25; for (const s of streams) s.write(`event: prices\ndata: ${JSON.stringify({ data: rows() })}\n\n`) }

;(async () => {
  const { resolveDocument, renderPage, renderApp, prepareTemplate, errorResponse } = await import(pathToFileURL(path.join(root, 'apps/backend/site-pages.js')))
  const template = prepareTemplate(fs.readFileSync(path.join(dist, 'index.html'), 'utf8'))
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost'), send = (type, body, status = 200) => { res.writeHead(status, { 'content-type': type }); res.end(body) }
    const json = (body, status) => send('application/json', JSON.stringify(body), status)
    if (url.pathname.endsWith('runtime-config.js')) return send('text/javascript', 'window.__OPENFUND_RUNTIME_CONFIG__={cmsUrl:"http://127.0.0.1:9"}')
    if (url.pathname === '/api/oracle/stream') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' })
      res.write(`event: snapshot\ndata: ${JSON.stringify({ data: rows() })}\n\n`)
      streams.add(res); req.on('close', () => streams.delete(res)); return
    }
    if (url.pathname === '/api/oracle/prices') return json({ data: rows() })
    if (url.pathname === '/api/oracle/markets' || url.pathname === '/api/oracle/overview') return json({ data: markets.map(m => ({ ...m, price: price[m.symbol] })) })
    if (url.pathname.endsWith('/candles')) {
      const now = Math.floor(Date.now() / 3600000) * 3600000
      return json({ data: Array.from({ length: 48 }, (_, i) => ({ time: now - (47 - i) * 3600000, open: 100, high: 110, low: 90, close: 105 })) })
    }
    const file = path.resolve(dist, `.${path.posix.normalize(`/${decodeURIComponent(url.pathname)}`)}`)
    if (file.startsWith(dist + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) return send(TYPES[path.extname(file)] || 'application/octet-stream', fs.readFileSync(file))
    if (!(req.headers.accept || '').includes('text/html')) return json({ error: 'not_found' }, 404)
    const doc = resolveDocument(url.pathname, 'en')
    if (doc.kind === 'redirect') { res.writeHead(302, { location: doc.location }); return res.end() }
    if (doc.kind === 'notfound') return send('text/html; charset=utf-8', errorResponse(404, doc.locale).body, 404)
    send('text/html; charset=utf-8', doc.kind === 'app' ? renderApp(template, doc) : renderPage(template, { origin: `http://${req.headers.host}`, ...doc }))
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const BASE = `http://127.0.0.1:${server.address().port}`
  const ticking = setInterval(tick, 400)
  const browser = await chromium.launch()
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort())
    /* the guide and notices are not under test */
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', e => errors.push(String(e)))
    const titled = async (name, expected) => {
      const re = expected instanceof RegExp
      await page.waitForFunction(([source, plain]) => plain ? document.title === source : new RegExp(source).test(document.title), [re ? expected.source : expected, !re], { timeout: 30000, polling: 100 })
        .catch(() => {})
      const title = await page.title()
      ok(name, re ? expected.test(title) : title === expected, title)
      return title
    }
    /* in-app navigation, like a click on a menu link */
    const go = href => page.evaluate(to => {
      const a = document.createElement('a'); a.href = to; document.body.append(a); a.click(); a.remove()
    }, href)

    /* the reported bug: the terminal kept the previous page's title */
    await page.goto(`${BASE}/fa/council-nft`)
    await titled('council NFT page', 'NFT شورا | Openfund')
    await go('/fa/prop/trade')
    const first = await titled('terminal: the open market with its price, not the previous page', /^BTC\/USD 48,\d{3}\.\d · معاملات \| Openfund Prop$/)
    await page.waitForFunction(before => document.title !== before && /^BTC\/USD 48,/.test(document.title), first, { timeout: 10000, polling: 100 })
    ok('terminal: the price in the title is live', true)
    /* a background tab gets no animation frames */
    const frame = await (await page.waitForSelector('iframe.of-trading-workspace')).contentFrame()
    await frame.evaluate(() => { window.requestAnimationFrame = () => 0 })
    const still = await page.title()
    await page.waitForFunction(before => document.title !== before, still, { timeout: 10000, polling: 100 })
    ok('terminal: the price keeps moving without animation frames (background tab)', true)

    for (const [href, title] of [
      ['/fa/prop/portfolio', 'پورتفولیو | Openfund Prop'], ['/fa/prop/journal', 'ژورنال | Openfund Prop'],
      ['/en/prop/journal', 'Journal | Openfund Prop'], ['/en/perpetual/leaderboard', 'Leaderboard | Openfund Perpetual'],
      ['/en/markets', 'Markets | Openfund'], ['/en/governance/new', 'New proposal | Openfund'], ['/en/checkout', 'Buy a Challenge | Openfund'],
    ]) { await go(href); await titled(`navigation: ${href}`, title) }
    await page.goBack(); await titled('Back restores the page\'s own title', 'New proposal | Openfund')

    /* every locale: the HTML the server sends and the running page agree */
    const probe = await context.newPage()
    for (const [locale, title] of Object.entries({
      en: 'Markets', fa: 'بازارها', ar: 'الأسواق', ru: 'Рынки', 'zh-CN': '市场', es: 'Mercados', fr: 'Marchés', de: 'Märkte',
    })) {
      const html = await (await context.request.get(`${BASE}/${locale}/markets`, { headers: { accept: 'text/html' } })).text()
      ok(`${locale}: server title`, html.includes(`<title>${title} | Openfund</title>`))
      await probe.goto(`${BASE}/${locale}/markets`, { waitUntil: 'load' })
      await probe.waitForSelector('main#main h1')
      ok(`${locale}: page title`, await probe.title() === `${title} | Openfund`, await probe.title())
    }

    /* Open Chart: the active symbol tab decides */
    await page.goto(`${BASE}/en/openchart`)
    await titled('Open Chart: the active tab\'s market and price', /^BTC\/USD 48,\d{3}\.\d · Open Chart \| Openfund$/)
    await page.waitForFunction(() => document.querySelector('iframe.oc-frame')?.contentWindow?.__openChart, null, { timeout: 30000 })
    await page.evaluate(() => document.querySelector('iframe.oc-frame').contentWindow.__openChart.add('ETH/USD'))
    await titled('Open Chart: a new symbol tab changes the title', /^ETH\/USD 3,\d{3}\.\d{2} · Open Chart \| Openfund$/)
    await page.locator('.oc-tab-main[data-tab="1"]').click()
    await titled('Open Chart: switching back follows the tab', /^BTC\/USD 48,/)
    if (process.env.OUTPUT_DIR) { fs.mkdirSync(process.env.OUTPUT_DIR, { recursive: true }); await page.screenshot({ path: path.join(process.env.OUTPUT_DIR, 'openchart.png') }) }
    clearInterval(ticking); for (const s of streams) s.write(`event: prices\ndata: ${JSON.stringify({ data: rows().map(r => ({ ...r, stale: true })) })}\n\n`)
    await titled('Open Chart: a price that stopped is marked', /^⏸ BTC\/USD 48,/)
    await go('/en/prop/openchart')
    await titled('Open Chart inside the terminal', /BTC\/USD.* · Open Chart \| Openfund Prop$/)

    for (const [locale, title] of [['en', 'This page fell into a black hole'], ['de', 'Diese Seite ist in ein schwarzes Loch gefallen'], ['fa', 'این صفحه در سیاه‌چاله گم شد']]) {
      const response = await page.goto(`${BASE}/${locale}/no-such-page`)
      ok(`${locale}: 404 page`, response.status() === 404 && await page.title() === `404 · ${title} | Openfund`, await page.title())
    }
    ok('no page error', errors.length === 0, errors.join('\n'))
  } finally { clearInterval(ticking); await browser.close(); server.closeAllConnections(); server.close() }
})().catch(e => { console.error(e); process.exit(1) })
