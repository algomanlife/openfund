/* The trading objectives page shows every number from the server's
 * published catalog: change the catalog and the page changes with it.
 * Replaces the "no literal percentage in the source" check of
 * trading-objectives.test.mjs with the behavior it stood for (ADR 0068,
 * TD-04). */
import test, { afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadPage, cleanup, mockFetch, waitFor } from './support/dom.mjs'

const base = JSON.parse(readFileSync(new URL('./fixtures/purchase-plans.json', import.meta.url), 'utf8'))
const { mount } = await loadPage('../src/features/objectives/TradingObjectivesPage.tsx')
afterEach(cleanup)

const card = (view, kind) => view.container.querySelector(`.ob-card.is-${kind}`).textContent.replace(/\s+/g, ' ')
const open = async catalog => {
  mockFetch([['/purchases/plans', { body: catalog }], [/./, { status: 503, body: {} }]])
  const view = await mount('/en/trading-objectives', '/:locale/trading-objectives')
  await waitFor(() => { if (!view.container.querySelector('.ob-card.is-target')) throw Error('cards not shown') })
  return view
}
/** the catalog with the first plan's rules changed to unusual values no copy contains */
function altered() {
  const catalog = structuredClone(base)
  const rules = catalog.plans.find(p => p.slug === 'standard').rules
  Object.assign(rules, { phaseTargetsPct: [9, 7], dailyLossPct: 4, maxTotalLossPct: 11, minTradingDays: 6, consistencyPct: 41 })
  return catalog
}

test('every objective shows the published rules for the largest account', async () => {
  const view = await open(base)
  const rules = base.plans.find(p => p.slug === 'standard').rules
  const size = Math.max(...base.plans.find(p => p.slug === 'standard').accountSizesUsd)
  const usd = pct => `$${(size * pct / 100).toLocaleString('en-US')}`
  assert.match(card(view, 'target'), new RegExp(`Reach ${rules.phaseTargetsPct[0]}% \\(\\${usd(rules.phaseTargetsPct[0])}\\)`))
  assert.ok(card(view, 'daily').includes(`${rules.dailyLossPct}% (${usd(rules.dailyLossPct)})`))
  assert.ok(card(view, 'max').includes(`${rules.maxTotalLossPct}% (${usd(rules.maxTotalLossPct)})`))
  assert.ok(card(view, 'days').includes(`at least ${rules.minTradingDays} separate days`))
  assert.ok(card(view, 'consistency').includes(`more than ${rules.consistencyPct}% of total profit`))
})

test('change the catalog and every number on the page follows it', async () => {
  const view = await open(altered())
  assert.match(card(view, 'target'), /Reach 9% .*Reach 7% /)
  assert.match(card(view, 'daily'), /fall 4% /)
  assert.match(card(view, 'max'), /fall 11% /)
  assert.match(card(view, 'days'), /at least 6 separate days/)
  assert.match(card(view, 'consistency'), /more than 41% of total profit/)
  for (const stale of ['Reach 8%', 'fall 5%', 'fall 10%', 'at least 3 ', 'than 35%']) assert.ok(!view.container.textContent.includes(stale), `no stale "${stale}"`)
})
