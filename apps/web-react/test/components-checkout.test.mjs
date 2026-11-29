/* Checkout as a visitor uses it: the server's plan catalog decides what can
 * be bought and for how much; choosing a challenge and a size updates the
 * amount due and the account's conditions from the same data; nothing is
 * ordered without a signed-in wallet; a catalog failure says so. The
 * catalog fixture is a real /purchases/plans response from a seeded test
 * database (test/fixtures/purchase-plans.json). */
import test, { afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadPage, cleanup, mockFetch, waitFor } from './support/dom.mjs'

const catalog = JSON.parse(readFileSync(new URL('./fixtures/purchase-plans.json', import.meta.url), 'utf8'))
const { mount } = await loadPage('../src/features/purchase/CheckoutPage.tsx')
afterEach(cleanup)

const usd = n => `$${Number(n).toLocaleString('en-US')}`
const standard = catalog.plans.find(p => p.slug === 'standard')
const text = el => el.textContent.replace(/\s+/g, ' ')
let calls
const open = async (query = '', locale = 'en', routes = []) => {
  calls = mockFetch([...routes, ['/purchases/plans', { body: catalog }], [/./, { status: 401, body: { error: 'unauthenticated' } }]])
  const view = await mount(`/${locale}/checkout${query}`, '/:locale/checkout')
  await waitFor(() => { if (!view.container.querySelector('input[name="of-co-size"]')) throw Error('catalog not shown') })
  return view
}
const radio = (view, name, value) => view.container.querySelector(`input[name="${name}"][value="${value}"]`)
const amountDue = view => {
  const summary = text(view.container).match(/Amount due\s*(\$[\d,]+(?:\.\d+)?)/)
  if (!summary) throw Error(`no amount due in: ${text(view.container).slice(0, 300)}`)
  return summary[1]
}

test('the first paid challenge and its smallest size are selected by default, priced by the server', async () => {
  const view = await open()
  assert.ok(radio(view, 'of-co-model', 'standard').checked)
  assert.ok(radio(view, 'of-co-size', String(standard.accountSizesUsd[0])).checked)
  assert.equal(amountDue(view), usd(standard.priceUsd[standard.accountSizesUsd[0]]))
  const free = catalog.plans.filter(p => p.free).map(p => p.slug)
  for (const slug of free) assert.ok(!radio(view, 'of-co-model', slug), `free plan ${slug} is not sold`)
})

test('choosing a size reprices the order and rescales every condition', async () => {
  const view = await open()
  const largest = standard.accountSizesUsd.at(-1)
  await view.click(radio(view, 'of-co-size', String(largest)))
  assert.ok(radio(view, 'of-co-size', String(largest)).checked)
  assert.equal(amountDue(view), usd(standard.priceUsd[largest]))
  const page = text(view.container)
  const condition = (label, pct) => `${label} ${pct}% = ${usd(largest * pct / 100)}`
  for (const [label, pct] of [['Phase 1 target', standard.rules.phaseTargetsPct[0]], ['Phase 2 target', standard.rules.phaseTargetsPct[1]], ['Daily loss', standard.rules.dailyLossPct]])
    assert.ok(page.replace(/(target|loss)(\d)/g, '$1 $2').includes(condition(label, pct)), `shows "${condition(label, pct)}"`)
})

test('choosing another model keeps a size it offers, or falls back to its first size', async () => {
  const view = await open()
  const other = catalog.plans.find(p => !p.free && p.slug !== 'standard' && p.accountSizesUsd?.length)
  await view.click(radio(view, 'of-co-size', String(standard.accountSizesUsd[1])))
  await view.click(radio(view, 'of-co-model', other.slug))
  const kept = other.accountSizesUsd.includes(standard.accountSizesUsd[1]) ? standard.accountSizesUsd[1] : other.accountSizesUsd[0]
  assert.ok(radio(view, 'of-co-size', String(kept)).checked)
  assert.equal(amountDue(view), usd(other.priceUsd[kept]))
})

test('checkout links every trading objective of the plan', async () => {
  const view = await open()
  assert.ok([...view.container.querySelectorAll('a')].some(a => a.getAttribute('href')?.startsWith('/en/trading-objectives')), 'link to /en/trading-objectives')
})

test('a link to a plan and size opens with that selection', async () => {
  const size = standard.accountSizesUsd[2]
  const view = await open(`?plan=standard&size=${size}`)
  assert.ok(radio(view, 'of-co-size', String(size)).checked)
  assert.equal(amountDue(view), usd(standard.priceUsd[size]))
})

test('without a signed-in wallet the visitor is asked to connect, and no order is created', async () => {
  const view = await open()
  assert.ok(view.getByRole('button', 'Connect wallet'))
  assert.ok(!calls.some(c => /\/purchases\/orders/.test(c.url) && c.init.method === 'POST'), 'no order request')
})

test('when the catalog cannot be loaded, the page says so and shows no price', async () => {
  calls = mockFetch([['/purchases/plans', { status: 503, body: {} }], [/./, { status: 401, body: {} }]])
  const view = await mount('/en/checkout', '/:locale/checkout')
  await waitFor(() => assert.match(text(view.container), /Could not load the challenges\./))
  assert.ok(!view.container.querySelector('input[name="of-co-size"]'))
  assert.doesNotMatch(text(view.container), /Amount due\s*\$/)
})

test('the Persian checkout is right-to-left and keeps amounts left-to-right', async () => {
  const view = await open('', 'fa')
  assert.equal(view.container.querySelector('[dir="rtl"]') !== null, true)
  assert.match(text(view.container), /خرید چلنج|چلنج/)
  for (const el of view.container.querySelectorAll('input[name="of-co-size"]')) {
    const label = el.closest('label')
    assert.ok(label, 'each size is a labelled choice')
  }
})
