/* The Open Bot, Open Chart and Open Trade landing pages (/bots, /charts,
   /trade), laid out like the Prop page, and the first header menu that
   follows the product (owner request 2026-12-13). */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { buildSync } from 'esbuild'

const require = createRequire(import.meta.url)
function load(path) {
  const { outputFiles } = buildSync({ entryPoints: [fileURLToPath(new URL(path, import.meta.url))], bundle: true, platform: 'node', format: 'cjs', packages: 'external', write: false, loader: { '.css': 'empty', '.zip': 'text' }, define: { 'import.meta.env': '{}' }, logLevel: 'silent' })
  const module = { exports: {} }
  new Function('require', 'module', 'exports', outputFiles[0].text)(require, module, module.exports)
  return module.exports
}
const read = path => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8')
const nav = load('../src/features/information/navigation.ts')
const { PRODUCT_PAGES } = load('../src/features/products/productPages.ts')

test('the three pages are routed and registered for the editor, the head and the sitemap', () => {
  const main = read('../src/main.tsx'), routes = read('../src/cms/editorialRoutes.ts'), head = read('../src/features/loading/seoHead.ts'), seo = read('../../backend/seo.js')
  for (const page of ['bots', 'charts', 'trade']) {
    assert.match(main, new RegExp(`path: '/:locale/${page}', element: <Suspense fallback=\\{null\\}><ProductLanding page="${page}"`))
    assert.match(routes, new RegExp(`path: '/:locale/${page}'`))
    assert.match(head, new RegExp(`\\|${page}\\|`))
    assert.match(seo, new RegExp(`'${page}'`))
  }
})

test('the first menu follows the product; the other menus stay', () => {
  const groups = path => nav.navigationModel('fa', path, null).groups.map(g => g.id)
  assert.deepEqual(groups('/fa/challenges'), ['website-challenges', 'website-economy', 'website-resources'])
  assert.deepEqual(groups('/fa/markets'), ['website-challenges', 'website-economy', 'website-resources'])
  assert.deepEqual(groups('/fa/bots'), ['website-bots', 'website-economy', 'website-resources'])
  assert.deepEqual(groups('/en/charts'), ['website-charts', 'website-economy', 'website-resources'])
  assert.deepEqual(groups('/ar/trade'), ['website-trade', 'website-economy', 'website-resources'])
  assert.deepEqual(groups('/fa/apps'), ['website-trade', 'website-economy', 'website-resources'], 'the downloads page belongs to Open Trade')
  assert.equal(nav.productMenuFor('/fa/prop/trade'), null, 'the terminal is not the Open Trade page')
  const bot = nav.navigationModel('fa', '/fa/bots', null).groups[0]
  assert.equal(bot.links[0].current, true)
  /* the bot itself is the Open Bot menu's featured banner (owner request 2026-12-14) */
  assert.equal(bot.banner?.href, 'https://bot.openfi.cloud')
  for (const path of ['/fa/bots', '/fa/charts', '/fa/trade']) {
    const first = nav.navigationModel('fa', path, null).groups[0]
    assert.equal(first.links.length, 6, `${path}: six tiles in two columns`)
    assert.ok(first.banner, `${path}: a featured banner`)
  }
  const primary = nav.navigationModel('fa', '/fa/bots', null).primary.map(l => l.route)
  /* Trading rules are a Prop menu only (owner request 2026-12-14) */
  assert.deepEqual(primary, ['markets', 'news'])
  for (const path of ['/en/charts', '/ar/trade', '/fa/apps', '/fa/open-bot']) assert.deepEqual(nav.navigationModel('fa', path, null).primary.map(l => l.route), ['markets', 'news'], path)
  assert.deepEqual(nav.navigationModel('fa', '/fa/challenges', null).primary.map(l => l.route), ['markets', 'news', 'rulebook'])
})

test('each page has a picker with real options and its own hero art', () => {
  const arts = new Set()
  for (const page of Object.values(PRODUCT_PAGES)) {
    arts.add(page.art)
    assert.ok(page.picker.options.length >= 2, page.id)
    for (const o of page.picker.options) {
      assert.equal(o.stats.length, 4, `${page.id}/${o.id} stats`)
      assert.ok(o.rows.length >= 4, `${page.id}/${o.id} rows`)
      assert.ok(o.name.fa && o.name.en, `${page.id}/${o.id} copy`)
    }
    assert.equal(page.features.items.length, 4)
    assert.equal(page.steps.items.length, 3)
  }
  assert.equal(arts.size, 3, 'one hero piece per product')
  assert.doesNotMatch(read('../src/features/products/productPages.ts'), /\$\s?\d/, 'no prices on the product pages')
})

test('the Prop builder keeps every id the legacy script writes, with one primary action', () => {
  const body = read('../src/pages/landing-body.html')
  for (const id of ['builder', 'builder-sizes', 'target', 'max-loss', 'profit-split', 'cap', 'fact-leverage', 'fact-daily', 'builder-price', 'review-selection', 'evaluation-rules', 'funded-rules', 'challenge-order', 'detail-review', 'challenge-comparison', 'account-value', 'card-preset', 'split-ring', 'phase-two'])
    assert.match(body, new RegExp(`id="${id}"`), id)
  assert.match(body, /id="detail-review"/)
  assert.match(body, /class="uk-button uk-button-default[^"]*" id="detail-review"/, 'the second action is secondary')
})

test('the hero scene runs in the light theme too', () => {
  assert.doesNotMatch(read('../src/features/home/heroSolar.ts'), /canvas\.hidden = current === 'light'/)
  assert.doesNotMatch(read('../src/features/home/heroSolar.css'), /html\[data-theme='light'\] \.hero > canvas\.hero-solar[^{]*\{ display: none/)
})
