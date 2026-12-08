/* The Openfund product switcher beside the header logo, the Open Bot landing
   page and the deployed-build stamp under the slogan (owner request
   2026-12-06). */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { buildSync } from 'esbuild'

const require = createRequire(import.meta.url)
function load(path) {
  const { outputFiles } = buildSync({ entryPoints: [fileURLToPath(new URL(path, import.meta.url))], bundle: true, platform: 'node', format: 'cjs', packages: 'external', write: false, loader: { '.css': 'empty', '.zip': 'text' } })
  const module = { exports: {} }
  new Function('require', 'module', 'exports', outputFiles[0].text)(require, module, module.exports)
  return module.exports
}
const read = path => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8')
const products = load('../src/features/navigation/products.ts')

test('the switcher lists Openfund Prop, Open Chart, Open Trade and Open Bot, each with its own mark', () => {
  assert.deepEqual(products.OPENFUND_PRODUCTS.map(p => p.name), ['Openfund Prop', 'Open Chart', 'Open Trade', 'Open Bot'])
  for (const p of products.OPENFUND_PRODUCTS) {
    assert.ok(existsSync(new URL(`../public/assets/products/${p.id}.svg`, import.meta.url)), p.id)
    assert.ok(p.description.en && p.description.fa, `${p.id} copy`)
  }
})

test('each product opens its page on this site', () => {
  const [prop, chart, trade, bot] = products.OPENFUND_PRODUCTS
  assert.equal(products.productHref(prop, 'fa'), '/fa/challenges', 'Prop opens the challenges page')
  assert.equal(products.productHref(bot, 'fa'), '/fa/open-bot')
  assert.equal(products.productHref(bot, 'en'), '/en/open-bot')
  assert.equal(products.productHref(bot, 'ar'), '/en/open-bot', 'a fa/en publication')
  assert.equal(products.productHref(trade, 'ru'), '/ru/apps', 'Open Trade keeps the downloads page')
  assert.equal(products.productHref(chart, 'en'), '/en/openchart')
  assert.equal(products.productHref(chart, 'ar'), '/ar/openchart', 'Open Chart opens in every language')
})

test('the Open Bot page is routed, registered and links to bot.openfi.cloud', () => {
  assert.match(read('../src/main.tsx'), /path: '\/:locale\/open-bot'/)
  assert.match(read('../src/cms/editorialRoutes.ts'), /path: '\/:locale\/open-bot', view: 'open-bot'/)
  const page = read('../src/features/open-bot/OpenBotPage.tsx')
  assert.match(page, /OPEN_BOT_URL = 'https:\/\/bot\.openfi\.cloud'/)
  assert.match(page, /owner wallets only/)
})

test('the stamp names the deployed commit, and the bundle commit until the server answers', async () => {
  assert.equal(products.buildLabel({ version: '0.9.4', commit: 'e6b2ca68e454254beca4058aca3eed5189f6371a' }), 'v0.9.4 · e6b2ca6')
  assert.equal(products.buildLabel({ version: 'development', commit: 'abc1234def' }), 'dev · abc1234')
  assert.equal(products.currentBuild().source, 'bundle')
  const calls = []
  const original = globalThis.fetch
  globalThis.fetch = async url => {
    calls.push(String(url))
    return new Response(JSON.stringify({ version: '0.9.4', commit: 'e6b2ca68e454254beca4058aca3eed5189f6371a', manifest: { builtAt: '2026-12-04T08:04:47.856Z' } }))
  }
  try {
    const build = await products.loadDeployedBuild('https://api.example')
    assert.deepEqual(calls, ['https://api.example/version'])
    assert.equal(build.source, 'server')
    assert.equal(products.currentBuild().commit, 'e6b2ca68e454254beca4058aca3eed5189f6371a')
    assert.equal(products.commitUrl(build.commit), 'https://github.com/algomanlife/openfund/commit/e6b2ca68e454254beca4058aca3eed5189f6371a')
    await products.loadDeployedBuild('https://api.example')
    assert.equal(calls.length, 1, 'fetched once per page load')
  } finally { globalThis.fetch = original }
})

test('a missing or malformed commit never becomes a link', () => {
  assert.equal(products.commitUrl('unknown'), null)
  assert.equal(products.commitUrl('javascript:alert(1)'), null)
})
