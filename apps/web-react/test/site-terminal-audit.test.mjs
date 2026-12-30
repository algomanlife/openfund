/* Regressions of the December 30 audit of the website, terminal and Open Chart (issues 664–675). */
import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { buildSync } from 'esbuild'
const require = createRequire(import.meta.url)
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')
const legacy = name => read(`../public/legacy/${name}`)
function load(path) {
  const { outputFiles } = buildSync({ entryPoints: [fileURLToPath(new URL(path, import.meta.url))], bundle: true, platform: 'node', format: 'cjs', packages: 'external', write: false, define: { 'import.meta.env': '{}' }, loader: { '.css': 'empty' } })
  const module = { exports: {} }
  new Function('require', 'module', 'exports', outputFiles[0].text)(require, module, module.exports)
  return module.exports
}
const fn = (source, name) => {
  const at = source.indexOf(`function ${name}(`)
  assert.ok(at >= 0, name)
  return source.slice(at, source.indexOf('\n}', at) + 2)
}
const DAY = 86400000

/* ---------- 664: the fallback demo engine ---------- */
function engine(mark = 100) {
  const window = { OpenfundGains: {} }
  vm.runInNewContext(legacy('terminal-data.js'), { window })
  const board = { price: mark, getMark: () => board.price, getMeta: () => ({ maxLeverage: 100 }) }
  return { board, tp: new window.OpenfundTerminal.TradingProvider(board) }
}
const order = { market: 'BTC/USD', side: 'long', type: 'limit', price: 90, leverage: 5, collateral: 100, sl: null, tp: null }

test('a pending demo order is created with its leverage and fills at its price', () => {
  const { board, tp } = engine()
  assert.equal(tp.submit({ ...order }).ok, true)
  assert.equal(tp.state.orders[0].leverage, 5)
  board.price = 89; tp.checkTriggers()
  assert.deepEqual([tp.state.orders.length, tp.state.positions.length, tp.state.positions[0].leverage], [0, 1, 5])
})

test('opening a demo position costs only its fee, and an unaffordable order ends as cancelled', () => {
  const { board, tp } = engine()
  tp.submit({ ...order, collateral: 20000 })
  assert.equal(tp.submit({ ...order, type: 'market', collateral: 10000 }).ok, true)
  const a = tp.getAccount()
  assert.deepEqual([a.equity, a.available], [25000 - 25, 15000 - 25])
  board.price = 89; tp.checkTriggers()
  assert.equal(tp.state.orders.length, 0)
  assert.equal(tp.state.positions.length, 1)
  assert.equal(tp.state.history.at(-1).result, 'cancelled')
  assert.equal(tp.submit({ ...order, type: 'market', collateral: tp.getAccount().available }).ok, false, 'no room for the fee')
})

/* ---------- 665, 668: candles ---------- */
function adapter({ now }) {
  const window = { addEventListener() {}, performance }
  const ctx = { window, performance, setInterval: () => 0, setTimeout: () => 0, clearTimeout() {}, clearInterval() {}, AbortSignal, URL, fetch: async () => { throw new Error('offline') }, document: { addEventListener() {} },
    Date: class extends Date { constructor(...a) { super(...(a.length ? a : [now])) } static now() { return now } } }
  vm.runInNewContext(legacy('gains-adapter.js'), ctx)
  return window
}
const PO = (() => { const window = {}; vm.runInNewContext(legacy('position-overlay.js'), { window }); return window.OpenfundPositionOverlay })()

test('overlays use the same candles as the chart on every timeframe', () => {
  const G = adapter({ now: 0 }).OpenfundGains
  const at = Date.UTC(2026, 11, 30, 13, 47)
  const start = tf => new Date(G.candleSpec(tf).start(at)).toISOString()
  assert.equal(start('120'), '2026-12-30T12:00:00.000Z')
  assert.equal(start('22'), new Date(Math.floor(at / 1320000) * 1320000).toISOString())
  assert.equal(start('W'), '2026-12-28T00:00:00.000Z')
  assert.equal(start('M'), '2026-12-01T00:00:00.000Z')
  const month = G.candleSpec('M')
  for (let m = 0; m < 12; m++) assert.equal(month.start(Date.UTC(2027, m, 1) + month.ms), Date.UTC(2027, m + 1, 1), 'the next month follows')
  const week = G.candleSpec('W')
  const span = PO.span(at - 10 * DAY, at, week, 12)
  assert.equal(new Date(span.start).toISOString(), '2026-12-14T00:00:00.000Z')
  assert.equal(span.end, Date.UTC(2026, 11, 28) + 12 * 7 * DAY)
  const fills = [{ side: 'long', time: at, price: 1 }, { side: 'long', time: at - DAY, price: 2 }]
  assert.deepEqual([...PO.executionGroups(fills, week).values()].map(g => [g.bucket, g.label]), [[Date.UTC(2026, 11, 28), 'BUY ×2']])
})

test('candles and price ranges follow the server time', () => {
  const real = Date.UTC(2026, 11, 30, 13, 47), window = adapter({ now: real + 10 * 60000 })
  window.OpenfundServerClock.note({ headers: { get: k => k === 'date' ? new Date(real).toUTCString() : null } })
  assert.ok(Math.abs(window.OpenfundServerClock.now() - real) < 5000)
  const source = legacy('gains-adapter.js')
  const provider = source.slice(source.indexOf('function createVelaProvider'))
  assert.doesNotMatch(provider, /Date\.now\(\)/)
  assert.doesNotMatch(fn(source, 'fetchCandles') + fn(source, 'stats24h'), /Date\.now\(\)/)
})

/* ---------- 666: terminal market tabs ---------- */
function tabs(doc, marketId = 'BTC/USD') {
  const source = legacy('terminal.js'), applied = []
  const ctx = { S: { marketId, tf: '1' }, MKT_TABS_MAX: 8, mktTabs: { list: [], active: 0 }, board: { meta: new Map([['BTC/USD', {}], ['ETH/USD', {}]]) },
    window: { OpenfundChartWorkspace: { getDoc: () => doc } }, chartTimeframe: () => '1', mktTabsRender() {}, mktTabsSave() {}, mktTabsApply: t => applied.push(t) }
  vm.createContext(ctx)
  vm.runInContext(['mktTabsInit', 'mktTabsClose'].map(n => fn(source, n)).join('\n'), ctx)
  return { ctx, applied }
}
const two = [{ symbol: 'BTC/USD', tf: '1' }, { symbol: 'BTC/USD', tf: '60' }, { symbol: 'ETH/USD', tf: '5' }]

test('the saved active tab comes back when another tab has the same market', () => {
  const { ctx } = tabs({ tabs: two, active: 1 }); ctx.mktTabsInit()
  assert.equal(ctx.mktTabs.active, 1)
  const other = tabs({ tabs: two, active: 1 }, 'ETH/USD'); other.ctx.mktTabsInit()
  assert.equal(other.ctx.mktTabs.active, 2)
})

test('only closing the active tab switches the view', () => {
  for (const [active, close, next, switches] of [[1, 0, 0, 0], [1, 2, 1, 0], [1, 1, 1, 1], [2, 2, 1, 1]]) {
    const { ctx, applied } = tabs({ tabs: two, active }); ctx.mktTabsInit(); ctx.mktTabs.active = active
    ctx.mktTabsClose(close)
    assert.deepEqual([ctx.mktTabs.active, applied.length], [next, switches], `active ${active}, close ${close}`)
  }
})

/* ---------- 667: Open Chart ---------- */
test('a remote change of the shown tab mounts its chart again', () => {
  const source = legacy('open-chart.js')
  const handler = source.slice(source.indexOf("'of-chart-workspace-remote'"))
  assert.match(handler, /mountedId !== tab\.id \|\| mounted !== chartOf\(tab\)/)
  assert.match(source, /mounted = chartOf\(t\)/, "the user's own change is not a remote one")
})

/* ---------- 668, 669: markets page ---------- */
test('market prices: retired markets, newest price and server clock', () => {
  const m = load('../src/features/markets/marketsData.ts')
  assert.equal(m.isTradable({ maxLeverage: '0.001' }), false)
  assert.equal(m.isTradable({ maxLeverage: '50' }), true)
  assert.equal(m.isTradable({}), true)
  assert.equal(m.isNewer(5, { updatedAt: 6 }), false)
  assert.equal(m.isNewer(6, { updatedAt: 5 }), true)
  assert.equal(m.isNewer(1, undefined), true)
  const real = Date.now() - 600_000
  globalThis.window = { OpenfundServerClock: { now: () => real } }
  try { assert.equal(m.isStale({ mark: 1, updatedAt: real - 1000 }), false) } finally { delete globalThis.window }
  assert.match(read('../src/features/markets/useGainsMarkets.ts'), /setFailed\(!valid\.length\)/)
})

/* ---------- 670, 672, 674, 675: pages and text ---------- */
test('the economy menu brings its own styles', () => {
  assert.match(read('../src/features/economy/EconomyNav.tsx'), /import '\.\/economy\.css'/)
  assert.doesNotMatch(read('../src/features/governance/Governance.tsx'), /initialCouncilNote/)
})

test('terminal and in-terminal chart pages have a main heading', () => {
  for (const f of ['terminal/TradingPages.tsx', 'open-chart/TerminalOpenChart.tsx']) assert.match(read(`../src/features/${f}`), /<h1 className="sr-only">/)
})

test('capital words with a translation are not taken for tickers', async () => {
  const { ensureLocaleContent, translateSource } = load('../src/i18n/messages/index.ts')
  for (const locale of ['ar', 'ru', 'zh-CN', 'es', 'fr', 'de']) {
    await ensureLocaleContent(locale)
    for (const word of ['COUNCIL', 'VOTING', 'PROPOSALS', 'DECISIONS']) assert.notEqual(translateSource(locale, word), word, `${locale} ${word}`)
    for (const word of ['Buy', 'Register', 'Rules', 'Request', 'Review', 'from', 'open long', 'Our point of view']) assert.notEqual(translateSource(locale, word), word, `${locale} ${word}`)
    for (const ticker of ['LINK', 'NEAR', 'BTC', 'GAS']) assert.equal(translateSource(locale, ticker), ticker)
  }
})

test('Persian text has no Arabic kaf, and terminal keys are defined once', () => {
  for (const f of ['learn/Learn', 'learn/PathPage', 'learn/LessonPage', 'tools/Tools', 'tools/ToolPage']) assert.doesNotMatch(read(`../src/features/${f}.tsx`), /\u0643/)
  const fa = legacy('terminal.js').split("'mtab.label': 'Chart tabs'")[0]
  for (const key of ['res.filled', 'res.cancelled']) assert.equal(fa.split(`'${key}':`).length - 1, 1, key)
})

test('the status headline claims every service only when every one is up', () => {
  assert.match(read('../src/features/status/StatusPage.tsx'), /summary\.up < summary\.total \? c\.overallMeasured : overall/)
})
