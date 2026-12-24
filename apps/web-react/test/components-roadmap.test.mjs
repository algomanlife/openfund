/* The Roadmap page: the 2027 route, its four quarters, the links to related
 * pages and the pause button, on every locale route. */
import test, { afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { loadPage, cleanup, mockFetch } from './support/dom.mjs'

const { mount } = await loadPage('../src/features/roadmap/Roadmap.tsx')
afterEach(cleanup)
const open = locale => {
  mockFetch([[/./, { status: 503, body: {} }]])
  return mount(`/${locale}/roadmap`, '/:locale/roadmap')
}
const $$ = (view, selector) => [...view.container.querySelectorAll(selector)]
const QUARTERS = ['q1', 'q2', 'q3', 'q4']

for (const locale of ['fa', 'en', 'ar', 'ru', 'zh-CN', 'es', 'fr', 'de']) test(`${locale}: every station of the route opens its quarter`, async () => {
  const view = await open(locale)
  assert.deepEqual($$(view, '.rd-stop').map(a => a.getAttribute('href')), QUARTERS.map(q => `#${q}`))
  for (const q of QUARTERS) {
    const section = view.container.querySelector(`section[id="${q}"]`)
    assert.ok(section.querySelector('h2').textContent && section.querySelector('.rd-done').textContent)
    assert.ok(section.querySelectorAll('.rd-goals > li .rd-state').length >= 2)
  }
  if (locale === 'fa') assert.doesNotMatch(view.container.querySelector('.rd-page').textContent, /Finish and launch|Planned|Also in this quarter/)
})

test('the page links to the whitepaper chapter and the related pages', async () => {
  const view = await open('fa')
  const links = $$(view, '.rd-more a').map(a => a.getAttribute('href'))
  assert.deepEqual(links, ['whitepaper#roadmap', 'revenue-model', 'live-market-access', 'transparency', 'governance', 'tournament', 'smart-contracts', 'developers'].map(p => `/fa/${p}`))
  assert.equal($$(view, '.rd-phases li').length, 7)
})

test('drawings are decoration and the motion can be paused and resumed', async () => {
  const view = await open('en')
  for (const svg of $$(view, '.rd-page svg:is(.rd-art,.rd-sky,.rd-planet)')) assert.equal(svg.getAttribute('aria-hidden'), 'true')
  const button = view.container.querySelector('.rd-motion'), page = view.container.querySelector('.rd-page')
  await view.click(button)
  assert.equal(page.dataset.paused, 'true')
  assert.equal(button.textContent, 'Play the motion')
  await view.click(button)
  assert.equal(page.dataset.paused, undefined)
})
