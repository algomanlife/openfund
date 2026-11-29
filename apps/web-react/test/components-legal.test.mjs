/* Terms of Use and Privacy Policy as a reader meets them (ADR 0065): one
 * title, a table of contents whose links reach every section, the no-KYC
 * terms in the reader's language, and the footer links that lead to both
 * documents. The CMS is unreachable: the built-in, reviewed copy is shown. */
import test, { afterEach, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { load, loadPage, cleanup, mockFetch, waitFor } from './support/dom.mjs'

const { mount } = await loadPage('../src/features/legal/LegalPage.tsx')
const { terms, privacy } = await load('../src/features/legal/content.ts')
beforeEach(() => { mockFetch([[/./, { status: 503, body: {} }]]) })
afterEach(cleanup)

const open = async (locale, doc) => {
  const view = await mount(`/${locale}/${doc}`, `/:locale/${doc}`, { doc })
  await waitFor(() => view.getByRole('heading', doc === 'terms' ? terms.title[locale === 'fa' ? 'fa' : 'en'] : privacy.title[locale === 'fa' ? 'fa' : 'en']))
  return view
}

test('one title, and every contents link reaches its section', async () => {
  for (const [doc, data] of [['terms', terms], ['privacy', privacy]]) {
    const view = await open('en', doc)
    const article = view.container.querySelector(`[data-legal-doc="${doc}"]`)
    assert.equal(article.querySelectorAll('h1').length, 1, `${doc}: one h1`)
    const toc = view.getByRole('navigation', 'Contents')
    const targets = [...toc.querySelectorAll('a')].map(a => a.getAttribute('href'))
    assert.deepEqual(targets, data.sections.map(s => `#${s.id}`), `${doc}: contents in order`)
    for (const s of data.sections) {
      const section = article.querySelector(`#${s.id}`)
      assert.ok(section, `${doc}: #${s.id} exists`)
      assert.equal(section.querySelector('h2').textContent, s.heading.en)
    }
    await cleanup()
  }
})

test('the no-KYC terms are what an English reader sees', async () => {
  const view = await open('en', 'terms')
  const text = view.container.querySelector('#no-kyc').textContent
  assert.match(text, /does not run KYC/)
  assert.match(view.container.querySelector('#wallet').textContent, /owner of the wallet is the owner of the account/)
})

test('the Persian edition is right-to-left with the Persian text', async () => {
  const view = await open('fa', 'privacy')
  assert.equal(view.container.querySelector('[data-legal-doc="privacy"]').closest('[dir]')?.getAttribute('dir') ?? document.documentElement.dir, 'rtl')
  assert.equal(view.getByRole('heading', privacy.title.fa).tagName, 'H1')
  assert.ok(view.container.textContent.includes(privacy.sections[0].paragraphs[0].fa), 'Persian paragraphs')
})

test('the site footer leads to both documents in the reader language and marks the current one', async () => {
  for (const locale of ['en', 'fa']) {
    const view = await open(locale, 'terms')
    const footer = await waitFor(() => {
      const found = [...document.querySelectorAll('footer')].find(f => f.querySelector(`a[href="/${locale}/privacy"]`) && f.querySelector(`a[href="/${locale}/about"]`))
      if (!found) throw Error('site footer not rendered')
      return found
    })
    const termsLink = footer.querySelector(`a[href="/${locale}/terms"]`)
    assert.ok(termsLink, `${locale}: footer links Terms`)
    assert.equal(termsLink.getAttribute('aria-current'), 'page', `${locale}: Terms is marked as the current page`)
    assert.equal(footer.querySelector(`a[href="/${locale}/privacy"]`).getAttribute('aria-current'), null)
    await cleanup()
  }
})
