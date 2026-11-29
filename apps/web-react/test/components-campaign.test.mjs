/* The sales-campaign landing as a visitor meets it (/fa/campaign,
 * /en/campaign): its sections in order, every purchase call to action
 * leading into the one shared checkout, plan prices taken from the server
 * catalog, the risk statements, and the honest notice when prices cannot be
 * loaded. Replaces the source-text route and section checks of
 * campaign-cta.test.mjs (ADR 0068, TD-04). */
import test, { afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadPage, cleanup, mockFetch, waitFor } from './support/dom.mjs'

const catalog = JSON.parse(readFileSync(new URL('./fixtures/purchase-plans.json', import.meta.url), 'utf8'))
afterEach(cleanup)

const open = async (locale, plans = { body: catalog }) => {
  mockFetch([['/purchases/plans', plans], [/./, { status: 503, body: {} }]])
  const { mount } = await loadPage('../src/features/campaign/Campaign.tsx')
  const view = await mount(`/${locale}/campaign`, '/:locale/campaign')
  await waitFor(() => { if (!view.container.querySelector('#cmp-final')) throw Error('page not rendered') })
  return view
}
const text = el => el.textContent.replace(/\s+/g, ' ')
const sellable = catalog.plans.filter(p => !p.free && p.accountSizesUsd?.length)

test('English and Persian editions set direction and language; the sections come in order', async () => {
  for (const [locale, dir] of [['en', 'ltr'], ['fa', 'rtl']]) {
    const view = await open(locale)
    const root = view.container.querySelector('#cmp-title').closest('[dir]')
    assert.equal(root.getAttribute('dir'), dir); assert.equal(root.getAttribute('lang'), locale)
    const ids = ['cmp-title', 'cmp-why', 'cmp-terminal', 'cmp-plans', 'cmp-steps', 'cmp-trust', 'cmp-faq', 'cmp-final']
    const order = ids.map(id => [...view.container.querySelectorAll('[id]')].findIndex(el => el.id === id))
    assert.ok(order.every((at, i) => at >= 0 && (i === 0 || at > order[i - 1])), `${locale}: ${JSON.stringify(order)}`)
    await cleanup()
  }
})

test('other locales are sent to the English edition', async () => {
  mockFetch([['/purchases/plans', { body: catalog }], [/./, { status: 503, body: {} }]])
  const { mount } = await loadPage('../src/features/campaign/Campaign.tsx')
  const view = await mount('/ru/campaign', '/:locale/campaign', null, { where: true })
  await waitFor(() => assert.equal(view.container.querySelector('[data-where]').textContent, '/en/campaign'))
})

test('every purchase call to action leads into the shared checkout, each plan with its own first size', async () => {
  const view = await open('en')
  const ctas = [...view.container.querySelectorAll('main a, [lang] a')].filter(a => /buy/i.test(a.textContent) && !a.closest('header, footer, nav'))
  assert.ok(ctas.length >= 3)
  for (const a of ctas) assert.match(a.getAttribute('href'), /^\/en\/checkout(\?|$)/, a.textContent)
  for (const plan of sellable) {
    const href = `/en/checkout?plan=${plan.slug}&size=${plan.accountSizesUsd[0]}`
    assert.ok(ctas.some(a => a.getAttribute('href') === href), `a call to action for ${plan.slug}`)
  }
})

test('plan prices come from the server catalog, with the risk statements beside them', async () => {
  const view = await open('en')
  const plans = text(view.container.querySelector('.cmp-plans'))
  for (const plan of sellable) {
    const from = Math.min(...plan.accountSizesUsd.map(s => plan.priceUsd[s]))
    assert.ok(plans.includes(`$${from.toLocaleString('en-US')}`), `${plan.slug}: from $${from}`)
  }
  const page = text(view.container)
  assert.match(page, /Profits are not guaranteed/)
  assert.match(page, /Challenge accounts are simulated/)
})

test('the five onboarding steps appear in order', async () => {
  const view = await open('en')
  const steps = text(view.container.querySelector('#cmp-steps').closest('section'))
  const order = ['Choose a challenge', 'Connect your wallet', 'Create the order', 'Choose how to pay', 'Receive your challenge account'].map(s => steps.indexOf(s))
  assert.ok(order.every((at, i) => at >= 0 && (i === 0 || at > order[i - 1])), JSON.stringify(order))
})

test('when prices cannot be loaded the page says so, and still links to checkout', async () => {
  const view = await open('en', { status: 503, body: {} })
  await waitFor(() => assert.match(text(view.container), /Prices are unavailable right now; the final price is shown in checkout\./))
  assert.ok([...view.container.querySelectorAll('a')].some(a => a.getAttribute('href') === '/en/checkout'))
})
