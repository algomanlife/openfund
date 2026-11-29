/* Labs (item M) as a visitor meets it: every drop figure comes from GET
 * /labs (proven with unusual values no copy contains), the gauges compare
 * the drop with the standard plans, the drop checks out through the shared
 * checkout, and with nothing published the page says so honestly. Replaces
 * the source regexes of labs.test.mjs (ADR 0068, TD-04). */
import test, { afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadPage, cleanup, mockFetch, waitFor } from './support/dom.mjs'

const plans = JSON.parse(readFileSync(new URL('./fixtures/purchase-plans.json', import.meta.url), 'utf8'))
const { mount } = await loadPage('../src/features/labs/LabsPage.tsx')
afterEach(cleanup)

const reference = [{ slug: 'standard', name: 'Standard', dailyLossPct: 5, maxTotalLossPct: 10, phase1TargetPct: 8, profitSplitPct: 80, consistencyPct: 35 }]
const drop = {
  slug: 'lab-7', name: 'Lab Seven', number: 7, status: 'open', inventory: 37, sold: 12, reserved: 3, available: 22, perWalletCap: 2,
  saleStartsAt: '2026-11-20T00:00:00Z', saleEndsAt: '2099-12-20T00:00:00Z', accountSizesUsd: [10000], priceUsd: { 10000: 123 },
  rules: { ...plans.plans[0].rules, phases: 1, phaseTargetsPct: [11], dailyLossPct: 4, maxTotalLossPct: 7 },
}
const open = async (labs, locale = 'en') => {
  mockFetch([['/labs', { body: { current: [], previous: [], reference, serverTime: new Date().toISOString(), ...labs } }], [/./, { status: 503, body: {} }]])
  const view = await mount(`/${locale}/labs`, '/:locale/labs')
  await waitFor(() => { if (!/Drop #|No drop is published yet/.test(view.container.textContent)) throw Error('labs not loaded') })
  return view
}
const text = el => el.textContent.replace(/\s+/g, ' ')

test('an open drop shows its own number, price, stock and wallet cap from GET /labs', async () => {
  const view = await open({ current: [drop] })
  const capsule = text(view.container.querySelector('.lb-capsule'))
  for (const fact of ['Drop #7', 'Lab Seven', 'Account size$10,000', 'Price$123', '22 of 37 accounts left', '12 sold', '3 reserved', 'Up to 2 per wallet'])
    assert.ok(capsule.includes(fact), `shows "${fact}"`)
})

test('the gauges compare the drop with the standard plans', async () => {
  const capsule = text((await open({ current: [drop] })).container.querySelector('.lb-capsule'))
  assert.match(capsule, /Daily loss limit\s*4%\s*Tighter\s*Standard plans: 5%/)
  assert.match(capsule, /Maximum loss\s*7%\s*Tighter\s*Standard plans: 10%/)
  assert.match(capsule, /Phase 1 target\s*11%\s*Tighter\s*Standard plans: 8%/)
  assert.match(capsule, /Reach 11% \(\$1,100\)/, 'the rules use the drop size')
})

test('the drop checks out through the shared checkout, as a lab order', async () => {
  const view = await open({ current: [drop] })
  const hrefs = [...view.container.querySelectorAll('.lb-capsule a')].map(a => a.getAttribute('href'))
  assert.ok(hrefs.includes('/en/checkout?plan=lab-7&size=10000&lab=lab-7&qty=1'), JSON.stringify(hrefs))
})

test('with no drop published the page says so, and shows no price', async () => {
  const view = await open({})
  assert.match(text(view.container), /No drop is published yet/)
  assert.ok(!view.container.querySelector('.lb-capsule'))
  assert.match(text(view.container), /simulated demo accounts/i, 'the disclaimer is there')
})
