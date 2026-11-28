/* Behavior of the site search palette (ADR 0052): how it opens, keeps focus,
 * finds a page and takes the visitor there. The search index request is
 * mocked; with the backend down the bundled index answers, as in production. */
import test, { afterEach, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { load, render, h, cleanup, mockFetch, waitFor, settle, key, type, importApp } from './support/dom.mjs'

const { MemoryRouter, useLocation } = await importApp('react-router-dom')
const { default: SiteSearch } = await load('../src/features/search/SiteSearch.tsx')

function Where() { return h('output', { 'data-testid': 'where' }, useLocation().pathname) }
const app = (locale = 'en', path = `/${locale}/home`, extra = null) =>
  render(h(MemoryRouter, { initialEntries: [path] }, h(SiteSearch, { locale }), h(Where), extra))
const where = view => view.container.querySelector('[data-testid="where"]').textContent
const dialog = () => document.querySelector('[role="dialog"]')
const opened = () => waitFor(() => { if (!dialog()) throw Error('search dialog is not open'); return dialog() })

let calls
beforeEach(() => { calls = mockFetch([['/search/index', { status: 503, body: {} }], ['/search/events', { body: {} }]]) })
afterEach(cleanup)

test('Ctrl+K opens the palette with focus in the search field; Escape closes it and returns focus', async () => {
  const trigger = document.createElement('button'); trigger.textContent = 'before'; document.body.appendChild(trigger); trigger.focus()
  const view = await app()
  await key(window, 'k', { ctrlKey: true })
  const box = await opened()
  assert.equal(box.getAttribute('aria-modal'), 'true')
  assert.equal(document.activeElement?.getAttribute('role'), 'combobox', 'the search field has focus')
  await key(document.activeElement, 'Escape')
  assert.ok(!dialog(), 'closed')
  await waitFor(() => assert.ok(document.activeElement === trigger, 'focus returns to where it was'))
  assert.equal(where(view), '/en/home')
})

test('"/" opens the palette, except while typing in a text field', async () => {
  const field = document.createElement('input'); document.body.appendChild(field)
  await app()
  await key(field, '/')
  await settle()
  assert.ok(!dialog(), 'typing "/" in a field does not open search')
  await key(document.body, '/')
  assert.ok(await opened())
})

test('header triggers are labelled in the page language and open the palette', async () => {
  const header = document.createElement('button'); header.setAttribute('data-site-search', ''); document.body.appendChild(header)
  await app('fa')
  await settle()
  assert.ok(header.getAttribute('aria-label'), 'labelled'); assert.match(header.getAttribute('aria-label'), /[؀-ۿ]/, 'Persian label on a Persian page')
  assert.equal(header.getAttribute('aria-haspopup'), 'dialog')
  assert.ok(header.querySelector('svg'), 'the icon is drawn')
  header.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }))
  assert.ok(await opened())
})

test('with the backend down the bundled index still finds a page, and Enter opens it', async () => {
  const view = await app()
  await key(window, 'k', { metaKey: true })
  await opened()
  const field = document.querySelector('[role="combobox"]')
  await type(field, 'faq')
  const option = await waitFor(() => { const o = document.querySelector('[role="option"]'); if (!o) throw Error('no result'); return o })
  assert.match(document.querySelector('[role="dialog"]').textContent, /Showing pages only/, 'the fallback is announced')
  assert.equal(option.getAttribute('aria-selected'), 'true', 'the first result is active')
  assert.equal(field.getAttribute('aria-activedescendant'), option.id)
  await key(field, 'Enter')
  await settle()
  assert.ok(!dialog(), 'the palette closes')
  assert.match(where(view), /^\/en\/faq/)
  assert.ok(!calls.some(c => c.url.includes('/search/events')), 'nothing is reported while on the bundled index')
})
