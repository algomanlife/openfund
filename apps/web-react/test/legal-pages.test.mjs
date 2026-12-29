import { fileURLToPath } from 'node:url'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildSync } from 'esbuild'

/* Terms of Use and Privacy Policy (ADR 0065): built-in copy in both source
   locales, routes registered everywhere a public page must be, no KYC. */
const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const load = path => {
  const { outputFiles } = buildSync({ entryPoints: [fileURLToPath(new URL(`../${path}`, import.meta.url))], bundle: true, platform: 'node', format: 'cjs', write: false, logLevel: 'silent', define: { 'import.meta.env': '{}' } })
  const module = { exports: {} }
  new Function('require', 'module', 'exports', outputFiles[0].text)(() => ({}), module, module.exports)
  return module.exports
}
const { terms, privacy } = load('src/features/legal/content.ts')

test('both documents carry Persian and English for every heading and paragraph, with unique anchors', () => {
  for (const doc of [terms, privacy]) {
    const ids = doc.sections.map(s => s.id)
    assert.equal(new Set(ids).size, ids.length, doc.docType)
    for (const v of [doc.title, doc.intro, ...doc.sections.flatMap(s => [s.heading, ...s.paragraphs])]) {
      assert.ok(v.en.trim() && v.fa.trim(), JSON.stringify(v).slice(0, 80))
      assert.match(v.fa, /[؀-ۿ]/)
    }
    assert.match(doc.version, /^\d{4}-\d{2}-\d{2}$/)
  }
})

test('no KYC: the wallet owner is the account owner, no identity documents are asked for', () => {
  const kyc = terms.sections.find(s => s.id === 'no-kyc').paragraphs.map(p => p.en).join(' ')
  assert.match(kyc, /does not run KYC/)
  assert.match(terms.sections.find(s => s.id === 'wallet').paragraphs[0].en, /owner of the wallet is the owner of the account/)
  assert.match(privacy.sections[0].paragraphs[0].en, /never asks for your name, an identity document/)
  assert.match(terms.sections.find(s => s.id === 'ip').paragraphs[0].en, /owned by Openfund and published as open source/)
})

/* The footer links, the contents and the sections as a reader meets them are
   checked by rendering the page: components-legal.test.mjs (ADR 0068, TD-04). */
test('routes are registered in the router, the editorial registry, the SEO head and the sitemap', () => {
  for (const route of ['terms', 'privacy']) {
    assert.ok(read('src/main.tsx').includes(`path: '/:locale/${route}'`), route)
    assert.ok(read('src/cms/editorialRoutes.ts').includes(`'/:locale/${route}'`), route)
    assert.ok(read('../backend/seo.js').includes(`'${route}'`), route)
  }
  assert.match(read('src/features/loading/seoHead.ts'), /\|terms\|privacy/)
})

/* #630 */
test('published legal text keeps every paragraph when the languages differ in length', async t => {
  const real = globalThis.fetch; t.after(() => { globalThis.fetch = real })
  const row = (fa, en) => ({ doc_type: 'terms', version: '1', translations: [{ language_code: 'fa', title: 'شرایط', paragraphs: fa }, { language_code: 'en', title: 'Terms', paragraphs: en }] })
  for (const [fa, en, expected] of [
    [['یک', 'دو'], ['one', 'two', 'three'], [{ fa: 'یک', en: 'one' }, { fa: 'دو', en: 'two' }, { fa: '', en: 'three' }]],
    [['یک', 'دو'], ['one'], [{ fa: 'یک', en: 'one' }, { fa: 'دو', en: '' }]],
  ]) {
    globalThis.fetch = async () => new Response(JSON.stringify({ data: [row(fa, en)] }))
    const client = load('src/cms/client.ts')
    assert.deepEqual((await client.fetchCmsLegal())[0].paragraphs, expected)
    assert.deepEqual((await client.fetchCmsLegalDoc('terms')).paragraphs, expected)
  }
  for (const page of ['src/features/legal/LegalPage.tsx', 'src/features/tournament/TournamentTermsPage.tsx'])
    assert.match(read(page), /locale === 'fa' \? p\.fa : p\.en\) && <p/, 'an empty counterpart is left out')
})
