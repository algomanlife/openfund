import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join, dirname, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildSync } from 'esbuild'

const src = join(dirname(fileURLToPath(import.meta.url)), '../src')
function load(contents) {
  const code = buildSync({ stdin: { contents, resolveDir: src }, bundle: true, platform: 'node', format: 'cjs', write: false }).outputFiles[0].text
  const module = { exports: {} }
  new Function('module', 'exports', 'require', code)(module, module.exports, () => ({ useEffect() {}, useRef: current => ({ current }), useLocation: () => ({}) }))
  return module.exports
}
const { pageTitle, titleRoute, withQuote, PAGE_NAMES, REDIRECT_VIEWS, EDITORIAL_ROUTES, LOCALES } = load(`
  export * from './titles/pageTitles'
  export { PAGE_NAMES, REDIRECT_VIEWS } from './titles/pageNames'
  export { EDITORIAL_ROUTES } from './cms/editorialRoutes'
  export { LOCALES } from './i18n/locales'`)
const title = (path, locale, detail) => pageTitle(titleRoute(path), locale, detail)

test('every route has a page name in every locale, or is a declared redirect', () => {
  for (const { path, view } of EDITORIAL_ROUTES) {
    if (REDIRECT_VIEWS.includes(view)) { assert.ok(!PAGE_NAMES[view], `${path}: a redirect has no title`); continue }
    for (const locale of LOCALES) assert.ok(PAGE_NAMES[view]?.[locale]?.trim(), `${path} (${view}) has no ${locale} page name`)
  }
  const views = new Set(EDITORIAL_ROUTES.map(r => r.view))
  assert.deepEqual(Object.keys(PAGE_NAMES).filter(v => v !== 'load-error' && !views.has(v)), [], 'unused page names')
})

test('names are written in the language they claim', () => {
  const script = { fa: /[؀-ۿ]/, ar: /[؀-ۿ]/, ru: /[Ѐ-ӿ]/, 'zh-CN': /[㐀-鿿]/ }
  const productNames = ['openchart', 'terminal-openchart'] /* the product name is the page name */
  for (const [view, name] of Object.entries(PAGE_NAMES)) for (const [locale, pattern] of Object.entries(script))
    if (!productNames.includes(view)) assert.match(name[locale], pattern, `${view} ${locale}`)
})

test('one structure: item · page name | brand', () => {
  assert.equal(title('/fa/council-nft', 'fa'), 'NFT شورا | Openfund')
  assert.equal(title('/fa/prop/trade', 'fa'), 'معاملات | Openfund Prop')
  assert.equal(title('/en/perpetual/trade', 'en'), 'Trading | Openfund Perpetual')
  assert.equal(title('/en/trade', 'en'), 'Open Trade: the Openfund trading app for desktop and web | Openfund')
  assert.equal(title('/en/learn/lessons/funding', 'en', { item: ' Funding\n rates ' }), 'Funding rates · Lesson | Openfund')
  assert.equal(title('/en/governance/proposals/OFP-0003', 'en', { item: 'OFP-0003' }), 'OFP-0003 · Governance proposal | Openfund')
  assert.equal(title('/en/governance/new', 'en'), 'New proposal | Openfund')
  assert.equal(title('/en/home', 'en', { published: 'An editor title' }), 'An editor title')
  for (const path of ['/', '/en/nope', '/en/prop', '/en/prop/chart/extra', '/constructor']) assert.ok(/^Openfund(?: Prop)?$/.test(title(path, 'en')), path)
})

test('the open market leads; a price that stopped is marked', () => {
  const base = 'Trading | Openfund Prop'
  assert.equal(withQuote(base, null), base)
  assert.equal(withQuote(base, { symbol: 'BTC/USD', price: null, live: false }), `BTC/USD · ${base}`)
  assert.equal(withQuote(base, { symbol: 'BTC/USD', price: '48,022.2', live: true }), `BTC/USD 48,022.2 · ${base}`)
  assert.equal(withQuote(base, { symbol: 'EUR/USD', price: '1.0834', live: false }), `⏸ EUR/USD 1.0834 · ${base}`)
})

test('navigation, live prices and the error state of the tab title', t => {
  const document = { title: '', head: { querySelector: () => null } }
  globalThis.document = document
  t.after(() => { delete globalThis.document })
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1_000_000 })
  const { setTitleRoute, setTitleFailed, setQuote } = load(`export * from './titles/documentTitle'`)
  const terminal = {}, quote = (symbol, price) => setQuote(terminal, { symbol, price, live: true })

  setTitleRoute('/fa/council-nft', 'fa')
  assert.equal(document.title, 'NFT شورا | Openfund')
  setTitleRoute('/fa/prop/trade', 'fa')
  assert.equal(document.title, 'معاملات | Openfund Prop', 'the previous page never stays')

  quote('BTC/USD', '48,000.0')
  assert.equal(document.title, 'BTC/USD 48,000.0 · معاملات | Openfund Prop', 'the first price shows at once')
  quote('BTC/USD', '48,001.0'); quote('BTC/USD', '48,002.0')
  assert.match(document.title, /48,000\.0/, 'at most one price a second')
  t.mock.timers.tick(1000)
  assert.match(document.title, /48,002\.0/, 'the last price of the second wins')
  t.mock.timers.setTime(Date.now() + 5000)
  quote('BTC/USD', '48,003.0')
  assert.match(document.title, /48,003\.0/, 'a late tick paints without a timer (background tabs)')
  quote('ETH/USD', '3,000.0')
  assert.match(document.title, /^ETH\/USD 3,000\.0/, 'another symbol shows at once')

  setTitleRoute('/fa/prop/portfolio', 'fa')
  assert.equal(document.title, 'پورتفولیو | Openfund Prop', 'the price stays on trading and chart pages')
  setTitleRoute('/fa/openchart', 'fa')
  setQuote({}, null)
  assert.match(document.title, /^ETH\/USD/, 'only the owner clears its quote')
  setQuote(terminal, null)
  assert.equal(document.title, 'اوپن چارت | Openfund')
  setTitleFailed('/de/markets', 'de')
  setTitleRoute('/de/markets', 'de')
  assert.equal(document.title, 'Diese Seite konnte nicht geladen werden | Openfund')
})

test('only titles/documentTitle.ts writes document.title', () => {
  const files = dir => readdirSync(dir, { withFileTypes: true }).flatMap(f => f.isDirectory() ? files(join(dir, f.name)) : [join(dir, f.name)])
  const legacy = join(src, '../public/legacy')
  const writers = [...files(src), ...files(legacy)].filter(f => /\.(?:tsx?|js)$/.test(f) && /\bdocument\.title\s*=[^=]/.test(readFileSync(f, 'utf8')))
  assert.deepEqual(writers.map(f => relative(src, f)), ['titles/documentTitle.ts'])
})
