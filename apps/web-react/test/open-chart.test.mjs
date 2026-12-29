/* Open Chart (/:locale/openchart, owner request 2026-12-06, phase 1): the
   Openfund chart with symbol tabs, no sign-up, saved to the signed-in
   wallet's account (chart workspace 'openchart'), memory-only for guests. */
import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { buildSync } from 'esbuild'

const require = createRequire(import.meta.url)
const read = path => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8')
function load(path) {
  const { outputFiles } = buildSync({ entryPoints: [fileURLToPath(new URL(path, import.meta.url))], bundle: true, platform: 'node', format: 'cjs', packages: 'external', write: false, loader: { '.css': 'empty', '.zip': 'text' } })
  const module = { exports: {} }
  new Function('require', 'module', 'exports', outputFiles[0].text)(require, module, module.exports)
  return module.exports
}

/** run legacy/chart-workspace.js in a fake terminal iframe */
function workspace({ product = 'openchart', user = null, entries = [], store = new Map(), offline = () => false } = {}) {
  const requests = []
  const events = []
  const window = {
    __ofTerminalConfig: { product },
    parent: { __ofChartIdentity: { user }, __ofBackendUrl: 'https://api.test' },
    localStorage: { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k), key: i => [...store.keys()][i], get length() { return store.size } },
    addEventListener() {},
    dispatchEvent: e => events.push(e.type),
    fetch: async (url, init = {}) => {
      if (offline(init.method || 'GET')) throw new TypeError('Failed to fetch')
      requests.push({ url, method: init.method || 'GET', body: init.body ? JSON.parse(init.body) : null, headers: init.headers })
      if ((init.method || 'GET') === 'GET') return { ok: true, status: 200, json: async () => ({ entries }) }
      return { ok: true, status: 200, json: async () => ({ revision: 1 }) }
    },
  }
  window.parent.parent = window.parent
  const context = vm.createContext({ window, localStorage: window.localStorage, fetch: window.fetch, setTimeout: (...args) => setTimeout(...args).unref() /* the offline retry must not keep the test alive */, clearTimeout, AbortController, CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init?.detail } }, console })
  context.window = window
  vm.runInContext(read('../public/legacy/chart-workspace.js'), context)
  return { W: window.OpenfundChartWorkspace, store, requests, events }
}

test('a guest keeps Open Chart tabs in memory only: nothing is stored or sent', async () => {
  const { W, store, requests } = workspace()
  assert.equal(W.identity, null)
  assert.equal(W.workspace, 'openchart')
  assert.equal(await W.ready, 'guest')
  assert.equal(W.saveDoc('tabs', { tabs: [{ id: 1, symbol: 'ETH/USD', timeframe: '15' }], active: 1 }), true)
  assert.deepEqual(W.getDoc('tabs').tabs[0].symbol, 'ETH/USD')
  await W.flushAll()
  assert.equal(store.size, 0, 'no browser storage for a guest')
  assert.equal(requests.length, 0, 'no request for a guest')
})

test('a signed-in wallet hydrates its tabs and saves each document to its account', async () => {
  const saved = { scope: 'doc:tabs', revision: 4, data: { tabs: [{ id: 1, symbol: 'XAU/USD', timeframe: '240' }, { id: 2, symbol: 'BTC/USD', timeframe: '60' }], active: 2 } }
  const { W, requests } = workspace({ user: 'user-1', entries: [saved, { scope: 'doc:tab-2', revision: 1, data: { state: '{"v":1}' } }] })
  assert.equal(await W.ready, 'synced')
  assert.equal(requests[0].url, 'https://api.test/chart/workspaces/openchart')
  assert.equal(requests[0].headers['X-Openfund-Chart-User'], 'user-1')
  assert.deepEqual(JSON.parse(JSON.stringify(W.getDoc("tabs"))), saved.data)
  assert.equal(W.getDoc('tab-2').state, '{"v":1}')
  W.saveDoc('tabs', { ...saved.data, active: 1 })
  assert.equal(W.status, 'saving')
  await W.flushAll()
  const put = requests.find(r => r.method === 'PUT')
  assert.equal(put.url, 'https://api.test/chart/workspaces/openchart/doc%3Atabs')
  assert.equal(put.body.baseRevision, 4, 'optimistic revision from the server copy')
  assert.equal(put.body.data.active, 1)
  assert.equal(W.status, 'synced')
})

/* #609: a drawing made during an outage, then a reload */
const drawing = id => ({ drawings: [{ id }] })
const KEY = 'of-vela-drawings-BTC/USD@user-1.openchart'
async function drawOffline(entries) {
  const store = new Map()
  const { W } = workspace({ user: 'user-1', entries, store, offline: method => method === 'PUT' })
  await W.ready
  W.setLocal('of-vela-drawings-BTC/USD', JSON.stringify(drawing('offline')))
  W.saveSymbol('BTC/USD', drawing('offline'))
  await W.flushAll()
  assert.equal(W.status, 'offline')
  return store
}

test('a drawing the server never received survives a reload and is sent again', async () => {
  const entries = [{ scope: 'BTC/USD', revision: 3, data: drawing('old') }]
  const store = await drawOffline(entries)
  const next = workspace({ user: 'user-1', entries, store })
  assert.equal(await next.W.ready, 'synced')
  assert.equal(JSON.parse(store.get(KEY)).drawings[0].id, 'offline', 'the older server copy does not replace it')
  await next.W.flushAll()
  const put = next.requests.find(r => r.method === 'PUT')
  assert.equal(put.body.data.drawings[0].id, 'offline')
  assert.equal(put.body.baseRevision, 3)
  /* accepted: the next visit follows the server again */
  const last = workspace({ user: 'user-1', entries: [{ scope: 'BTC/USD', revision: 9, data: drawing('newer') }], store })
  await last.W.ready
  assert.equal(JSON.parse(store.get(KEY)).drawings[0].id, 'newer')
  await last.W.flushAll()
  assert.ok(!last.requests.some(r => r.method === 'PUT'), 'nothing left to send')
})

test('a first drawing with no server copy is sent after a reload, also when that load is offline', async () => {
  const store = await drawOffline([])
  let down = true
  const next = workspace({ user: 'user-1', store, offline: () => down })
  assert.equal(await next.W.ready, 'offline')
  down = false
  await next.W.flushAll()
  assert.equal(next.requests.find(r => r.method === 'PUT').body.data.drawings[0].id, 'offline')
})

test('a newer server copy still wins over an unsent drawing', async () => {
  const store = await drawOffline([{ scope: 'BTC/USD', revision: 3, data: drawing('old') }])
  const next = workspace({ user: 'user-1', entries: [{ scope: 'BTC/USD', revision: 4, data: drawing('other device') }], store })
  await next.W.ready
  assert.equal(JSON.parse(store.get(KEY)).drawings[0].id, 'other device')
  await next.W.flushAll()
  assert.ok(!next.requests.some(r => r.method === 'PUT'))
})

/* #629: Prop, Perpetual and Open Chart have separate server workspaces */
test('another product neither replaces nor receives an unsent drawing', async () => {
  const store = new Map(), user = 'user-1'
  const perp = [{ scope: 'BTC/USD', revision: 5, data: drawing('perp-old') }], prop = [{ scope: 'BTC/USD', revision: 5, data: drawing('prop-old') }]
  const first = workspace({ product: 'perpetual', user, entries: perp, store, offline: method => method === 'PUT' })
  await first.W.ready
  first.W.setLocal('of-vela-drawings-BTC/USD', JSON.stringify(drawing('perp-offline')))
  first.W.saveSymbol('BTC/USD', drawing('perp-offline')); await first.W.flushAll()
  const other = workspace({ product: 'prop', user, entries: prop, store })
  await other.W.ready; await other.W.flushAll()
  assert.equal(JSON.parse(other.W.getLocal('of-vela-drawings-BTC/USD')).drawings[0].id, 'prop-old')
  assert.ok(!other.requests.some(r => r.method === 'PUT'))
  const back = workspace({ product: 'perpetual', user, entries: perp, store })
  await back.W.ready; await back.W.flushAll()
  const put = back.requests.find(r => r.method === 'PUT')
  assert.match(put.url, /workspaces\/perpetual\//)
  assert.deepEqual([put.body.data.drawings[0].id, put.body.baseRevision], ['perp-offline', 5])
})

test('unsent drawings from the shared cache move once; a server copy still wins', async () => {
  const old = () => new Map([['of-chart-unsent-perpetual@user-1', '["BTC/USD"]'], ['of-vela-drawings-BTC/USD@user-1', JSON.stringify(drawing('before'))], ['of-chart-sync-rev@user-1', '{"BTC/USD":5}']])
  const store = old(), alone = workspace({ product: 'perpetual', user: 'user-1', store })
  await alone.W.ready; await alone.W.flushAll()
  assert.equal(alone.requests.find(r => r.method === 'PUT').body.data.drawings[0].id, 'before')
  assert.ok(!store.has('of-chart-unsent-perpetual@user-1'))
  const kept = workspace({ product: 'perpetual', user: 'user-1', store: old(), entries: [{ scope: 'BTC/USD', revision: 5, data: drawing('server') }] })
  await kept.W.ready; await kept.W.flushAll()
  assert.ok(!kept.requests.some(r => r.method === 'PUT'))
  assert.equal(JSON.parse(kept.W.getLocal('of-vela-drawings-BTC/USD')).drawings[0].id, 'server')
})

test('document names are validated before anything is stored', () => {
  const { W } = workspace({ user: 'user-1' })
  assert.equal(W.saveDoc('../x', { a: 1 }), false)
  assert.equal(W.saveDoc('tabs', ['not', 'an', 'object']), false)
  assert.equal(W.getDoc('bad name'), null)
})

test('the bridge lets a host replace storage and the toolbar; the terminal keeps its own', () => {
  for (const file of ['../public/legacy/vela-bridge.js', '../../../packages/openfund-charts/src/vela-bridge.js']) {
    const bridge = read(file)
    assert.match(bridge, /storage: opts\.storage \|\| \{/)
    assert.match(bridge, /topbar: opts\.topbar \|\| \{/)
  }
  assert.equal(read('../public/legacy/vela-bridge.js'), read('../../../packages/openfund-charts/src/vela-bridge.js'), 'public copy matches the package source')
})

test('the chart document loads the chart chain in order and keeps data in a JSON island', () => {
  const page = read('../src/features/open-chart/OpenChartWorkspace.tsx')
  const order = ['legacy/open-chart-boot.js', 'legacy/gains-adapter.js', 'legacy/chart-workspace.js', 'assets/vela-workspace.global.min.js', 'legacy/vela-bridge.js', 'legacy/timeframe-menu.js', 'legacy/open-chart.js']
  const scripts = page.match(/const SCRIPTS = \[([^\]]+)\]/)[1]
  assert.deepEqual(scripts.match(/'[^']+'/g).map(s => s.slice(1, -1)), order)
  assert.match(page, /replaceAll\('<', '\\\\u003c'\)/, 'the island cannot close its script tag')
  assert.match(page, /id="oc-chart" class="oc-chart" dir="ltr"/, 'the chart stays LTR like the terminal chart')
  assert.match(page, /key=\{`\$\{locale\}:\$\{chartUser \|\| 'guest'\}`\}/, 'sign-in remounts the chart with that wallet')
  const app = read('../public/legacy/open-chart.js')
  assert.match(app, /MAX_TABS = 12/)
  assert.match(app, /left: \['timeframes', 'layout', 'style', 'indicators', 'undo-redo'\]/, "Vela's symbol chip gives way to the page's symbol search; the layout picker is offered")
  assert.match(app, /__ofOpenChartHost/, 'the page draws the tab bar from the document snapshot')
  assert.match(app, /vela-mb-symbol/, "Vela's mobile symbol button opens the page's search")
  assert.doesNotMatch(app, /localStorage/, 'storage goes through chart-workspace.js only')
  assert.match(read('../public/legacy/open-chart-boot.js'), /product: 'openchart'/)
})

test('one compact app bar with the Open Chart logo, the terminal day/night switch and no extra credit link', () => {
  const page = read('../src/features/open-chart/OpenChartPage.tsx')
  assert.match(page, /header=\{false\}/, 'no site header above the chart')
  assert.match(page, /productMark\('open-chart'\)/, 'the Open Chart logo leads the bar')
  assert.match(page, /className="of-daynight"[\s\S]*DAY_NIGHT_MARKUP/, 'the same day/night switch as the terminal')
  const doc = read('../src/features/open-chart/OpenChartWorkspace.tsx')
  assert.match(doc, /class="chart-brand" id="chart-brand"/, 'the Openfund chart mark sits in the plot as in the terminal')
  assert.match(read('../public/legacy/open-chart.css'), /\.chart-brand\.in-plot\{/)
  assert.match(page, /<RainbowConnect \/>/)
  assert.doesNotMatch(read('../src/features/open-chart/OpenChartWorkspace.tsx'), /github\.com\/LuxAlgo/)
})

test('the terminal Chart tab is replaced by Open Chart; Radar and Heatmap open symbols in it', () => {
  assert.match(read('../src/main.tsx'), /path: 'openchart', element: <Suspense fallback=\{null\}><TerminalOpenChart \/>/)
  assert.match(read('../src/main.tsx'), /path: 'chart', element: <Navigate to="\.\.\/openchart" replace \/>/)
  for (const page of ['RadarPage', 'HeatmapPage']) assert.match(read(`../src/features/radar/${page}.tsx`), /navigate\(route\(locale, product, 'openchart'\)\)/)
  const js = read('../public/legacy/open-chart.js')
  assert.match(js, /sessionStorage\.getItem\('of-terminal-symbol'\)/)
  assert.match(js, /function open\(symbol\)/)
  assert.match(read('../src/features/terminal/model.ts'), /\["openchart", "اوپن چارت", "Open Chart"\]/)
})

test('symbol search: ranking, categories and descriptions', () => {
  const s = load('../src/features/open-chart/symbols.ts')
  const rows = s.toRows([
    { symbol: 'BTC/USD', base: 'BTC', quote: 'USD', group: 'crypto', isOpen: true, price: 46000, change: 0.05 },
    { symbol: 'BTCDEGEN/USD', base: 'BTCDEGEN', quote: 'USD', group: 'crypto', isOpen: true, price: 1 },
    { symbol: 'EUR/USD', base: 'EUR', quote: 'USD', group: 'forex', isOpen: false, price: 0 },
    { symbol: 'AAPL/USD', base: 'AAPL', quote: 'USD', group: 'stocks', isOpen: false, price: '190.5' },
    { symbol: 'XAU/USD', base: 'XAU', quote: 'USD', group: 'commodities', isOpen: true, price: 3790 },
    { bad: true },
  ])
  assert.equal(rows.length, 5)
  assert.equal(rows.find(r => r.base === 'EUR').price, null, 'a closed market reporting 0 has no price')
  assert.equal(rows.find(r => r.base === 'AAPL').price, 190.5)
  assert.deepEqual(s.search(rows, 'btc', 'all').map(r => r.base), ['BTC', 'BTCDEGEN'], 'exact ticker first')
  assert.deepEqual(s.search(rows, 'eur/usd', 'all').map(r => r.base), ['EUR'])
  assert.deepEqual(s.search(rows, 'apple', 'all').map(r => r.base), ['AAPL'], 'company names are searchable')
  assert.deepEqual(s.search(rows, '', 'forex').map(r => r.base), ['EUR'])
  assert.equal(s.describe(rows[2]), 'Euro / U.S. Dollar')
  assert.equal(s.displayTicker(rows[0]), 'BTCUSD')
  assert.equal(s.displayTicker(rows[3]), 'AAPL')
})

test('real symbol logos are shipped with their licences', () => {
  const logos = JSON.parse(read('../src/features/open-chart/symbol-logos.json'))
  assert.ok(Object.keys(logos.crypto).length >= 210, 'coin logos')
  assert.equal(Object.keys(logos.flags).length, 18, 'every forex currency has its flag')
  assert.ok(Object.keys(logos.brands).length >= 30, 'company marks')
  for (const file of [...Object.values(logos.crypto), ...Object.values(logos.flags), ...Object.values(logos.brands)])
    assert.match(read(`../public/assets/symbols/${file}`), /<svg/, file)
  const notice = read('../public/assets/symbols/NOTICE.txt')
  for (const name of ['cryptocurrency-icons', 'flag-icons', 'simple-icons', '@web3icons/core']) assert.match(notice, new RegExp(name))
  assert.match(read('../public/assets/notices/flag-icons-MIT.txt'), /Panayiotis Lipiridis/)
  assert.match(read('../public/assets/notices/cryptocurrency-icons-CC0.txt'), /CC0/)
  assert.match(read('../public/assets/notices/web3icons-MIT.txt'), /MIT License[\s\S]*0xa3k5/)
})

test('Open Chart is routed in every locale and reachable from the switcher and the Resources menu', () => {
  assert.match(read('../src/main.tsx'), /path: '\/:locale\/openchart'/)
  assert.match(read('../src/main.tsx'), /path: '\/openchart'/)
  assert.match(read('../src/cms/editorialRoutes.ts'), /path: '\/:locale\/openchart', view: 'openchart'/)
  const menu = load('../src/features/navigation/megaMenu.ts')
  const resources = menu.MEGA_BANNERS['website-resources']
  assert.ok(Array.isArray(resources))
  assert.deepEqual(resources.map(b => [b.kind, b.route]), [['desktop', 'apps'], ['chart', 'openchart']])
  assert.ok(menu.MEGA_BANNER_STACK.has('website-resources'), 'the two boxes stack in one column')
  assert.ok(!menu.MEGA_BANNER_STACK.has('website-economy'), 'Economy keeps its side-by-side pair')
  for (const b of resources) assert.ok(b.title.fa && b.title.en && b.body.fa && b.body.en && b.cta.fa && b.cta.en)
})

test('timeframes: the reference grid, any typed count, pinned per wallet', () => {
  /* one menu for Open Chart and the terminal chart (owner reports 2026-12-08) */
  const open = read('../public/legacy/open-chart.js'), app = read('../public/legacy/timeframe-menu.js'), terminal = read('../public/legacy/terminal.js')
  /* owner reference 2026-12-07: MINUTES 1m 5m 15m 30m · HOURS 1h 2h 4h · DAYS AND UP 1D 1W 1M */
  assert.match(app, /const PRESETS = \['1', '5', '15', '30', '60', '120', '240', 'D', 'W', 'M'\]/)
  for (const host of [open, terminal]) {
    assert.match(host, /W\.saveDoc\('timeframes'/, "Shift+Enter pins a typed timeframe to the wallet's menu")
    assert.match(host, /(OpenfundTimeframes|TFM)\.install\(\{/, 'both charts install the shared menu')
  }
  assert.match(app, /closeThenApply\(list, \(\) => apply\(tf, pin\)\)/, 'the menu closes before the value is charted')
  assert.match(app, /chart it[\s\S]*chart and pin[\s\S]*move/, 'the key hints under the grid')
  assert.match(read('../public/legacy/chart-shared.css'), /ul\.vela-menu\.oc-tf-grid\{display:grid;grid-template-columns:repeat\(4,/)
  assert.match(app, /Type any timeframe: 22m, 3h, 2D/)
  const adapter = read('../public/legacy/gains-adapter.js')
  assert.match(adapter, /minutes > 30 \* 1440/, 'typed timeframes stop at 30 days')
  const parse = new Function(`${app.match(/const tfMinutes[\s\S]*?\n  \};/)[0]}\n${app.match(/function parseTyped[\s\S]*?\n  \}/)[0]}\nreturn parseTyped`)()
  assert.equal(parse('22m'), '22'); assert.equal(parse('3h'), '180'); assert.equal(parse('2D'), '2D')
  assert.equal(parse('1d'), 'D'); assert.equal(parse('W'), 'W'); assert.equal(parse('1M'), 'M')
  assert.equal(parse('48h'), '2D'); assert.equal(parse('31D'), null); assert.equal(parse('abc'), null); assert.equal(parse('0'), null)
})

test('layout mode and tab previews', () => {
  const bridge = read('../public/legacy/vela-bridge.js')
  assert.match(bridge, /layout: opts\.layout \? '1' : false/, 'Open Chart starts on one chart; the terminal stays single-chart')
  assert.equal(bridge, read('../../../packages/openfund-charts/src/vela-bridge.js'))
  assert.match(read('../public/legacy/open-chart.js'), /layout: true/)
  const page = read('../src/features/open-chart/OpenChartWorkspace.tsx')
  assert.match(page, /<TabPreview /, 'hovering another tab shows its preview')
  assert.match(read('../public/legacy/open-chart.js'), /controller\.chart\.renderer[\s\S]*?screenshotCanvas\(\)/)
})

test('tabs reorder by drag and drop (and Alt+arrows), saved with the tab order', () => {
  const doc = read('../public/legacy/open-chart.js')
  assert.match(doc, /function move\(id, toIndex\)/)
  assert.match(doc, /add, open, close, move, activate/)
  const page = read('../src/features/open-chart/OpenChartWorkspace.tsx')
  assert.match(page, /onPointerDown=/)
  assert.match(page, /api\(\)\?\.move\(from\.id, drag\.over\)/)
  assert.match(page, /e\.altKey/)
})

test('the Volume indicator draws Open Oracle venue volume; nothing is derived from prices', () => {
  const adapter = read('../public/legacy/gains-adapter.js')
  assert.equal(adapter, read('../../../packages/openfund-gains-adapter/src/gains-adapter.js'))
  assert.match(adapter, /capabilities: \{ history: true, live: true, volume: true \}/)
  assert.match(adapter, /Number\.isFinite\(Number\(c\.volume\)\) && c\.volume != null \? \{ volume: Number\(c\.volume\) \}/, 'a candle without venue volume carries none')
  assert.match(adapter, /last\.volume = \(last\.volume \|\| 0\) \+ bar\.volume/, 'longer timeframes add up the volume of their candles')
})

test('side panels: watchlist, economic calendar and Pine editor, saved to the wallet', () => {
  const panels = read('../src/features/open-chart/panels/SidePanels.tsx')
  for (const id of ['watchlist', 'calendar', 'pine']) assert.match(panels, new RegExp(`'${id}'`))
  assert.match(read('../src/features/open-chart/OpenChartPage.tsx'), /<OpenChartWorkspace [^>]*\bpanels\b/)
  const shared = read('../src/features/open-chart/panels/shared.ts')
  assert.match(shared, /\/api\/calendar\/events\?locale=/, 'the calendar is the Openfund news calendar in the page language')
  assert.match(shared, /if \(!w\?\.identity\) return null/, 'documents are read only for a signed-in wallet')
  assert.match(read('../src/features/open-chart/panels/WatchlistPanel.tsx'), /writeDoc\(chart\(\), 'watchlist', next\)/)
  const pine = read('../src/features/open-chart/panels/PinePanel.tsx')
  assert.match(pine, /writeDoc\(chart\(\), 'scripts', \{ list \}\)/)
  assert.match(pine, /runScript\('pine-' \+ draft\.id, draft\.source, draft\.name\)/)
  const doc = read('../public/legacy/open-chart.js')
  assert.match(doc, /chart\.runIndicator\(String\(source\), opts\)/)
  assert.match(doc, /const opts = \{ id, language: 'pine' \}/)
  /* both document names pass the chart workspace's validation */
  const { W } = workspace({ user: 'u-1' })
  assert.equal(W.saveDoc('watchlist', { lists: [] }), true)
  assert.equal(W.saveDoc('scripts', { list: [] }), true)
})

test('Open Chart: Vela theme under the app bar, English chart side, theme messages accepted in the srcdoc frame', () => {
  const bridge = read('../public/legacy/vela-bridge.js')
  assert.match(bridge, /background: '#151619', textColor: '#B2B5BE', gridColor: '#20222C'/, "Vela's own dark palette")
  assert.match(read('../public/legacy/open-chart.js'), /palette: 'vela'/)
  /* a srcdoc document's location.origin is "null": the theme message is matched on self.origin */
  assert.match(read('../public/legacy/open-chart.js'), /e\.origin !== global\.origin/)
  const ws = read('../src/features/open-chart/OpenChartWorkspace.tsx')
  assert.match(ws, /tx\('en', v\)/, 'panel labels stay English in every locale')
  assert.match(ws, /className="oc-body" dir="ltr" lang="en"/, 'the panel rail stays on the right in RTL locales')
  assert.match(read('../src/features/open-chart/panels/SidePanels.tsx'), /role="separator" aria-orientation="vertical"/, 'panels resize from their edge')
})

test('Open Chart: legend logos from the market logo set; currency pairs as two flags', () => {
  const boot = read('../public/legacy/open-chart-boot.js')
  const g = {}
  const doc = { getElementById: () => ({ textContent: JSON.stringify({ locale: 'en', logos: { crypto: { BTC: 'crypto/btc.svg' }, flags: { EUR: 'flags/eu.svg', USD: 'flags/us.svg' }, brands: { AAPL: 'brands/apple.svg' } } }) }) }
  new Function('window', 'document', boot)(g, doc)
  assert.equal(g.__ofSymbolLogo('BTC/USD'), 'assets/symbols/crypto/btc.svg')
  assert.equal(g.__ofSymbolLogo('openoracle:EUR/USD'), 'assets/symbols/flags/eu.svg#pair=flags/us.svg')
  assert.equal(g.__ofSymbolLogo('AAPL/USD'), 'assets/symbols/brands/apple.svg')
  assert.equal(g.__ofSymbolLogo('XAU/USD'), undefined)
  assert.match(read('../public/legacy/gains-adapter.js'), /resolveSymbolIcon\(symbol\)/)
})

test('Open Chart app bar: web-only controls, app detection and reviewed download links', async () => {
  const page = read('../src/features/open-chart/OpenChartPage.tsx')
  assert.match(page, /\{!app && <AppDownloadMenu/)
  assert.match(page, /\{!app && <Link className="oc-bar-btn is-primary"/, 'no Enter Terminal inside the app')
  assert.match(page, /byline: text\('by Openfund', 'محصولی از اوپن‌فاند'\)/)
  const src = read('../src/features/open-chart/appDownloads.ts').replace(/^import manifest.*$/m, 'const manifest = { releases: [] }')
  /* Node strips the (erasable) types of a .ts module */
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path')
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'oc-dl-')), 'appDownloads.ts')
  fs.writeFileSync(file, src)
  const m = await import(file)
  assert.equal(m.inOpenChartApp('Mozilla/5.0 Chrome/140 Electron/45 OpenChartDesktop/0.1.0'), true)
  assert.equal(m.inOpenChartApp('Mozilla/5.0 (Macintosh) Chrome/140'), false)
  assert.equal(m.detectPlatform('Mozilla/5.0 (Linux; Android 15) Chrome/140'), 'android')
  assert.equal(m.detectPlatform('Mozilla/5.0 (Windows NT 10.0; Win64; x64)'), 'windows')
  const ok = { platform: 'android', version: '0.1.0', architecture: 'universal', format: 'apk', bytes: 10, tag: 'open-chart-v0.1.0', file: 'Open-Chart-0.1.0.apk', sha256: 'a'.repeat(64), downloadUrl: 'https://github.com/algomanlife/openfund/releases/download/open-chart-v0.1.0/Open-Chart-0.1.0.apk' }
  assert.ok(m.validatedAppRelease(ok))
  assert.equal(m.validatedAppRelease({ ...ok, downloadUrl: 'https://example.com/Open-Chart-0.1.0.apk' }), null, 'only Openfund release assets')
  assert.equal(m.validatedAppRelease({ ...ok, platform: 'ios', format: 'ipa', file: 'x.ipa' }), null, 'iOS is coming soon')
})
