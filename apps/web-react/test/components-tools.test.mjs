/* Behavior of a trading calculator page as a visitor uses it: the real
 * route, the real page shell and the real calculator. The position-size tool
 * is the one most traders rely on before a trade, so its numbers, its
 * validation and its Persian rendering are checked end to end in the DOM.
 * The CMS is unreachable (mocked 503): the page must work from its bundled,
 * published copy. */
import test, { afterEach, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { loadPage, cleanup, mockFetch, waitFor, settle, type } from './support/dom.mjs'

const { mount } = await loadPage('../src/features/tools/ToolPage.tsx')

beforeEach(() => { mockFetch([[/./, { status: 503, body: {} }]]) })
afterEach(cleanup)

const page = async (locale, slug = 'position-size') => {
  const view = await mount(`/${locale}/tools/${slug}`, '/:locale/tools/:slug')
  await settle(); await settle()
  return view
}
const results = view => view.container.querySelector('.tool-results')
const field = (view, label) => view.getByLabel(new RegExp(`^${label}`))
const resultText = (view, label) => {
  const row = [...results(view).querySelectorAll('.tool-result-main, dl > div')].find(el => el.textContent.startsWith(label))
  if (!row) throw Error(`no result "${label}" in: ${results(view).textContent}`)
  return row.querySelector('strong, dd').textContent
}

test('the default inputs give the documented position size and money at risk', async () => {
  const view = await page('en')
  await waitFor(() => field(view, 'Account equity'))
  /* 1% of 10,000 = 100 at risk; distance 1,200 + fees 60,000 x 0.035% x 2 = 42 → 100 / 1,242 */
  assert.equal(resultText(view, 'Money at risk'), '$100.00')
  assert.equal(resultText(view, 'Position size'), (100 / 1242).toFixed(6).replace(/0+$/, ''))
  assert.equal(resultText(view, 'Stop distance'), '2%')
  assert.equal(results(view).getAttribute('aria-live'), 'polite', 'results are announced as they change')
})

test('changing an input recalculates immediately; Reset restores the defaults', async () => {
  const view = await page('en')
  await type(await waitFor(() => field(view, 'Risk per trade')), '2')
  assert.equal(resultText(view, 'Money at risk'), '$200.00')
  await view.click(view.getByRole('button', 'Reset inputs'))
  assert.equal(field(view, 'Risk per trade').value, '1')
  assert.equal(resultText(view, 'Money at risk'), '$100.00')
})

test('a stop on the wrong side of the entry is refused at the field, with no numbers shown', async () => {
  const view = await page('en')
  await type(await waitFor(() => field(view, 'Stop price')), '61000')
  const alert = view.getByRole('alert')
  assert.ok(alert.closest('.tool-field').querySelector('#tool-input-stop'), 'the error sits under the stop field')
  assert.ok(!results(view).querySelector('strong'), 'no result is shown for invalid inputs')
  assert.match(results(view).textContent, /Complete the inputs/)
  const short = view.container.querySelector('#tool-input-direction')
  await view.type(short, 'short')
  assert.ok(!view.queryByRole('alert'), 'the same stop is valid for a short')
  assert.equal(resultText(view, 'Money at risk'), '$100.00')
})

test('non-numeric input is an error, never a guessed number', async () => {
  const view = await page('en')
  await type(await waitFor(() => field(view, 'Account equity')), 'ten thousand')
  assert.ok(view.getByRole('alert'))
  assert.ok(!/\$\d/.test(results(view).textContent), 'no dollar figure appears')
})

test('the Persian page is right-to-left with Persian labels and digits', async () => {
  const view = await page('fa')
  const equity = await waitFor(() => field(view, 'ارزش خالص حساب'))
  assert.ok(equity)
  assert.equal(view.container.querySelector('[dir="rtl"]') !== null || document.documentElement.dir === 'rtl', true)
  assert.match(resultText(view, 'مبلغ در ریسک'), /[۰-۹]/, 'Persian digits')
})
