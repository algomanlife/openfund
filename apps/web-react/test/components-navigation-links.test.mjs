/* OPS Q1 fast feedback: every header and footer destination the website
 * renders resolves to a mounted route, in all eight locales, and every in-page
 * anchor it links to exists on the target page. The release package gate
 * (test:browser:routes) clicks the same links in Chromium about twenty minutes
 * into a release build; this catches a dead route or anchor in the fast web
 * job. The browser gate stays: it also proves the click behaviour. */
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { installDom, load } from './support/dom.mjs'

installDom('http://localhost/en/home')
const { renderNavigation } = await load('../src/features/information/navigation.ts')
const src = fileURLToPath(new URL('../src/', import.meta.url))
const LOCALES = ['en', 'es', 'fr', 'de', 'ru', 'zh-CN', 'ar', 'fa']

/* the route table: every path literal in main.tsx (nested terminal paths under /:locale/prop) */
const main = readFileSync(join(src, 'main.tsx'), 'utf8')
const patterns = [...main.matchAll(/path: '([^']+)'/g)].map(m => m[1]).filter(p => p.startsWith('/:locale/') || p === '/')
  .map(p => new RegExp('^' + p.replace(/:[a-zA-Z]+/g, '[^/]+') + '$'))

/* every id="…" in the web sources, for anchor targets */
const files = dir => readdirSync(dir).flatMap(n => { const p = join(dir, n); return statSync(p).isDirectory() ? files(p) : /\.(tsx?|html)$/.test(n) ? [p] : [] })
const sources = files(src).map(f => readFileSync(f, 'utf8'))
const ids = new Set(sources.flatMap(t => [...t.matchAll(/\bid=["{`']+([a-z][\w-]*)["`'}]/g)].map(m => m[1])))
/* template ids such as id={`download-${platform}`}: the literal prefix */
const idPrefixes = sources.flatMap(t => [...t.matchAll(/\bid=\{`([a-z][\w-]*)\$\{/g)].map(m => m[1]))
const anchored = id => ids.has(id) || idPrefixes.some(prefix => id.startsWith(prefix) && id.length > prefix.length)

function links(locale, page = 'challenges') {
  document.body.innerHTML = '<header id="navigation"></header><footer></footer>'
  renderNavigation(document.body, locale, `/${locale}/${page}`, null, null)
  return [...document.querySelectorAll('header a[href], footer a[href]')].map(a => a.getAttribute('href'))
}

test('every header and footer destination is a mounted route in every locale', () => {
  const problems = []
  for (const locale of LOCALES) {
    const hrefs = links(locale)
    assert.ok(hrefs.length >= 20, `${locale}: only ${hrefs.length} links rendered`)
    for (const href of hrefs) {
      if (/^(https?:|mailto:)/.test(href) || href.endsWith('.zip')) continue
      assert.ok(!href.startsWith('#') || anchored(href.slice(1)), `${locale}: in-page anchor ${href} has no target`)
      if (href.startsWith('#')) continue
      const url = new URL(href, 'http://localhost')
      if (!patterns.some(re => re.test(url.pathname)))
        problems.push(`${locale}: ${href} matches no route in main.tsx`)
      if (url.hash && !anchored(url.hash.slice(1))) problems.push(`${locale}: ${href} links to #${url.hash.slice(1)}, which no page defines`)
    }
  }
  assert.deepEqual(problems, [])
})

test('the gateway menu is the four Openfund products, each a mounted route', () => {
  for (const locale of LOCALES) {
    document.body.innerHTML = '<header id="navigation"></header><footer></footer>'
    renderNavigation(document.body, locale, `/${locale}/home`, null, null)
    const items = [...document.querySelectorAll('header > a')]
    assert.deepEqual(items.map(a => a.dataset.product), ['openfund-prop', 'open-chart', 'open-trade', 'open-bot'], `${locale}: gateway menu`)
    for (const a of items) {
      assert.ok(a.querySelector('img') && a.textContent.trim(), `${locale}: ${a.dataset.product} has a mark and a name`)
      assert.ok(patterns.some(re => re.test(new URL(a.getAttribute('href'), 'http://localhost').pathname)), `${locale}: ${a.getAttribute('href')} matches no route`)
    }
  }
})
