/* The bug bounty page as a visitor sees it: every reward amount is the
 * published figure, never negative or partial, in every locale. Browsers give
 * animation frames a timestamp that can be earlier than performance.now(), and
 * a visitor can scroll the cards away mid-animation; both once produced large
 * negative amounts (for example −$496,165 for a $2,000 tier). */
import test, { afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { loadPage, cleanup, mockFetch, waitFor, act } from './support/dom.mjs'

afterEach(cleanup)
const { mount } = await loadPage('../src/features/bounty/BugBountyPage.tsx')

/* Browser-like frames: a frame's timestamp can lag performance.now() by
   seconds (for example the first frame of a restored background tab). The
   observers are captured so a test can scroll the cards into and out of
   view. On the old count-up this reproduced the public bug (-$550,223). */
function browserLikeFrames() {
  const observers = []
  window.requestAnimationFrame = globalThis.requestAnimationFrame = cb => setTimeout(() => cb(performance.now() - 5000), 16)
  window.cancelAnimationFrame = globalThis.cancelAnimationFrame = id => clearTimeout(id)
  class IO { constructor(cb) { this.cb = cb; this.els = []; observers.push(this) } observe(el) { this.els.push(el) } unobserve() {} disconnect() {} takeRecords() { return [] } }
  window.IntersectionObserver = globalThis.IntersectionObserver = IO
  return async visible => { await act(async () => { for (const o of observers) o.cb(o.els.map(target => ({ target, isIntersecting: visible }))) }) }
}

const amounts = view => [...view.container.querySelectorAll('.bb-amount [aria-hidden]')].map(el => el.textContent)
const numbers = raw => { const text = raw.replace(/(?<=[\d٠-٩۰-۹])[\s\u00a0\u202f](?=[\d٠-٩۰-۹])/g, ''); return (text.match(/[\d٠-٩۰-۹][\d٠-٩۰-۹,٬.]*/g) || []).map(n => Number(n.replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 0x6f0).replace(/[,٬]/g, ''))) }
const PUBLISHED = ['$2,000', '$1,000', '$1,500', '$500', '$800', '$300']

for (const locale of ['en', 'fa', 'ar', 'ru', 'zh-CN']) {
  test(`${locale}: reward amounts are never negative and settle on the published figures`, async () => {
    mockFetch([[/./, { status: 503, body: {} }]])
    const scroll = browserLikeFrames()
    const view = await mount(`/${locale}/bug-bounty`, '/:locale/bug-bounty')
    await waitFor(() => assert.ok(view.container.querySelector('.bb-amount')))
    const seen = []
    const sample = () => { for (const a of amounts(view)) { assert.doesNotMatch(a, /[-−]/, `${locale}: no minus sign in "${a}"`); seen.push(...numbers(a)) } }
    await scroll(true)
    for (let i = 0; i < 20; i++) { sample(); await act(() => new Promise(r => setTimeout(r, 25))) }
    await scroll(false); sample()
    await scroll(true)
    await waitFor(() => { const all = amounts(view).flatMap(numbers); assert.deepEqual(all, [2000, 1000, 1500, 500, 800, 300]) }, { timeout: 3000 })
    assert.ok(seen.every(n => n >= 0 && n <= 2000), `${locale}: every value seen stays within 0..2000: ${[...new Set(seen)].filter(n => n < 0 || n > 2000)}`)
    if (locale === 'en') assert.deepEqual(amounts(view).join(' ').match(/\$[\d,]+/g), PUBLISHED)
  })
}

test('scrolling away mid-animation leaves the real amounts, not a partial count', async () => {
  mockFetch([[/./, { status: 503, body: {} }]])
  const scroll = browserLikeFrames()
  const view = await mount('/en/bug-bounty', '/:locale/bug-bounty')
  await waitFor(() => assert.ok(view.container.querySelector('.bb-amount')))
  await scroll(true)
  await act(() => new Promise(r => setTimeout(r, 60)))
  await scroll(false)
  assert.deepEqual(amounts(view).join(' ').match(/\$[\d,]+/g), PUBLISHED)
})
