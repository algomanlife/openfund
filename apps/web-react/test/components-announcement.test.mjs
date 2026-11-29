/* Behavior of the announcement bar: which published campaign a visitor sees,
 * in which language, on which pages, and what closing it does. The CMS is
 * replaced by a fetch mock; nothing leaves the process. */
import test, { afterEach, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { load, render, h, cleanup, mockFetch, waitFor, settle, importApp } from './support/dom.mjs'

const { MemoryRouter } = await importApp('react-router-dom')
const [{ default: AnnouncementBar }, { invalidateCmsCache }] = await load('../src/features/campaigns/AnnouncementBar.tsx', '../src/cms/client.ts')

const bar = (over = {}) => ({
  id: 7, placement: 'announcement_bar', style: 'mint', priority: 10, locales: ['fa', 'en'], regions: ['GLOBAL'], pages: ['all'],
  cta_url: '/fa/challenges', frequency: 'session', dismissible: true,
  translations: [
    { language_code: 'fa', headline: 'چلنج تازه منتشر شد', cta_label: 'ببینید' },
    { language_code: 'en', headline: 'A new challenge is live', cta_label: 'See it' },
  ],
  ...over,
})
const beacons = []
let campaigns = [bar()]
let calls
beforeEach(() => {
  campaigns = [bar()]
  beacons.length = 0
  navigator.sendBeacon = (url, body) => { beacons.push({ url, body }); return true }
  calls = mockFetch([['site_campaigns', () => ({ body: { data: campaigns } })]])
})
afterEach(cleanup)

/* each test reads the CMS afresh; the bundled client keeps a short cache per module instance */
const show = async (locale, path) => {
  invalidateCmsCache()
  const view = await render(h(MemoryRouter, { initialEntries: [path] }, h(AnnouncementBar, { locale })))
  await settle(); await settle()
  return view
}

test('a published bar shows in the visitor language with its call to action and direction', async () => {
  const view = await show('fa', '/fa/home')
  const aside = await waitFor(() => view.getByRole('complementary', 'چلنج تازه منتشر شد'))
  assert.equal(aside.getAttribute('dir'), 'rtl'); assert.equal(aside.getAttribute('lang'), 'fa')
  const cta = view.getByRole('link', 'ببینید')
  assert.equal(cta.getAttribute('href'), '/fa/challenges'); assert.equal(cta.hasAttribute('target'), false, 'a same-site link stays in the tab')
  const en = await show('en', '/en/faq')
  assert.ok(await waitFor(() => en.getByRole('complementary', 'A new challenge is live')))
})

test('closing the bar hides it and keeps it hidden for the browser session', async () => {
  const view = await show('en', '/en/home')
  await waitFor(() => view.getByRole('complementary'))
  await view.click(view.getByRole('button', 'Close'))
  assert.ok(!view.queryByRole('complementary'))
  assert.ok(beacons.some(b => /campaigns\/events/.test(b.url)), 'the close is counted anonymously')
  await view.unmount() /* same browser session: storage is kept */
  const again = await show('en', '/en/home')
  assert.ok(!again.queryByRole('complementary'), 'not shown again in this session')
})

test('checkout, purchases and sign-in never show a bar and never ask the CMS', async () => {
  for (const path of ['/en/checkout', '/en/purchases', '/en/auth']) {
    const before = calls.length
    const view = await show('en', path)
    assert.ok(!view.queryByRole('complementary'), path)
    assert.equal(calls.length, before, `${path}: no CMS request`)
    await cleanup()
  }
})

test('no fallback to another language: an fa-only campaign never appears in English', async () => {
  campaigns = [bar({ locales: ['fa'] })]
  const view = await show('en', '/en/home')
  assert.ok(!view.queryByRole('complementary'))
})

test('an unsafe call-to-action address is dropped, the headline still shows', async () => {
  campaigns = [bar({ cta_url: 'javascript:alert(1)' })]
  const view = await show('en', '/en/home')
  await waitFor(() => view.getByRole('complementary'))
  assert.ok(!view.queryByRole('link'))
})

test('a warning bar is announced as an alert', async () => {
  campaigns = [bar({ style: 'warning' })]
  const view = await show('en', '/en/home')
  assert.ok(await waitFor(() => view.getByRole('alert')))
})

test('when no content source answers, only the Persian Iran-access bar is shown', async () => {
  mockFetch([['site_campaigns', () => ({ status: 503, body: {} })]])
  const fa = await show('fa', '/fa/home')
  const aside = await waitFor(() => fa.getByRole('complementary'))
  assert.match(aside.textContent, /ایران/)
  assert.equal(fa.getByRole('link').getAttribute('href'), 'https://openfi.live/')
  assert.equal(fa.getByRole('link').getAttribute('rel'), 'noopener noreferrer')
  await cleanup()
  const en = await show('en', '/en/home')
  assert.ok(!en.queryByRole('complementary'))
})
