/* The Revenue Model page (ADR 0091): the five sources, their order and their
 * honest state, on every locale route (added-locale dictionaries are checked by test:i18n); the flow links to its sections; the motion
 * can be paused; the reference material stays reachable. */
import test, { afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { loadPage, cleanup, mockFetch } from './support/dom.mjs'

const { mount } = await loadPage('../src/features/economy/RevenueModel.tsx')
afterEach(cleanup)
const open = locale => {
  mockFetch([[/./, { status: 503, body: {} }]])
  return mount(`/${locale}/revenue-model`, '/:locale/revenue-model')
}
const $$ = (view, selector) => [...view.container.querySelectorAll(selector)]
const ORDER = ['challenges', 'high-volume', 'chart-ads', 'copy-trading', 'bot-services']

for (const locale of ['fa', 'en', 'ar', 'ru', 'zh-CN', 'es', 'fr', 'de']) test(`${locale}: two main sources first, only challenge sales live`, async () => {
  const view = await open(locale)
  const nodes = $$(view, '.rm-node')
  assert.deepEqual(nodes.map(a => a.getAttribute('href')), ORDER.map(id => `#${id}`))
  assert.deepEqual(nodes.map(a => a.dataset.state), ['live', 'planned', 'planned', 'planned', 'planned'])
  assert.equal($$(view, '.is-main .rm-node').length, 2)
  for (const id of ORDER) {
    const target = $$(view, `[id="${id}"]`)
    assert.equal(target.length, 1, `#${id} is one section`)
    assert.equal(target[0].querySelector('.rm-chip').dataset.state, id === 'challenges' ? 'live' : 'planned')
  }
  /* no rate is decided, so none may appear in the five sources */
  for (const el of $$(view, '.rm-stage, .rm-engine, .rm-support')) assert.doesNotMatch(el.textContent, /[%٪]/)
  if (locale === 'fa') assert.doesNotMatch($$(view, '.rm-page')[0].textContent, /We sell challenges|Bot services|Who pays|Look closer/)
})

test('drawings are decoration and the motion can be paused and resumed', async () => {
  const view = await open('en')
  for (const svg of $$(view, '.rm-page svg.rm-drawing')) assert.equal(svg.getAttribute('aria-hidden'), 'true')
  const button = view.container.querySelector('.rm-motion'), page = view.container.querySelector('.rm-page')
  assert.equal(button.textContent, 'Pause the motion')
  await view.click(button)
  assert.equal(page.dataset.paused, 'true')
  assert.equal(button.textContent, 'Play the motion')
  await view.click(button)
  assert.equal(page.dataset.paused, undefined)
})

test('scenario, definitions, guarantee and research stay on the page', async () => {
  const view = await open('en')
  for (const id of ['scenarios', 'terms', 'execution', 'research']) assert.ok(view.container.querySelector(`details[id="${id}"] summary`), id)
  assert.match(view.container.querySelector('#scenarios').textContent, /SCENARIO ONLY/)
  assert.match(view.container.querySelector('#high-volume').textContent, /can also lose money/)
})
