/* The Prop dashboard turns the evaluation engine's figures into progress.
 * These tests check the states a trader acts on: near a limit, breached,
 * reached, waiting for a price, and a trailing floor. */
import test, { afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { load, render, h, cleanup } from './support/dom.mjs'

const [{ Objectives }, { TerminalContext }] = await load('../src/features/terminal/Objectives.tsx', '../src/features/terminal/TerminalContext.ts')
afterEach(cleanup)

const base = {
  status: 'started', stage: 1, startingBalance: '10000.00', violations: [], rules: { minTradingDays: 3, dailyLossPct: 5 },
  metrics: { equity: '9900.00', starting: '10000.00', realizedProfit: '-50.00', tradingDays: 1, daily: { limit: '500.00', threshold: '9500.00' },
    day: { dailyDrawdown: '100.00' }, maximum: { threshold: '9000.00' }, target: { amount: '800.00', reached: false } },
}
const show = async view => {
  const { container } = await render(h(TerminalContext.Provider, { value: { locale: 'en', t: (fa, en) => en } }, h(Objectives, { view, unit: 'USD' })))
  return key => { const li = container.querySelector(`[data-objective="${key}"]`); return li && { state: li.dataset.state, text: li.textContent, value: li.querySelector('progress').value } }
}
const withMetrics = metrics => ({ ...base, metrics: { ...base.metrics, ...metrics } })

test('limits show what is used, what must hold, and the minimum days', async () => {
  const get = await show(base)
  assert.equal(get('daily').state, 'ok'); assert.equal(get('daily').value, 20)
  assert.match(get('maximum').text, /100\.00 \/ 1,000\.00 USD/); assert.match(get('maximum').text, /9,000\.00/)
  assert.match(get('days').text, /min trading days: 1\/3/)
  assert.equal(get('target').value, 0, 'a loss is no progress towards the target')
})

test('a limit is flagged at 80 percent and when it is broken', async () => {
  assert.equal((await show(withMetrics({ day: { dailyDrawdown: '400.00' } })))('daily').state, 'near'); await cleanup()
  assert.equal((await show({ ...withMetrics({ equity: '8990.00' }), violations: [{ rule: 'maximum_loss_breach' }] }))('maximum').state, 'breached')
})

test('a reached target and complete trading days are done', async () => {
  const get = await show(withMetrics({ realizedProfit: '820.00', tradingDays: 4, target: { amount: '800.00', reached: true } }))
  assert.equal(get('target').state, 'done'); assert.equal(get('days').state, 'done')
})

test('a trailing drawdown is measured from its peak to its floor', async () => {
  const get = await show(withMetrics({ maximum: undefined, trailing: { peak: '10500.00', floor: '9900.00' }, equity: '10200.00' }))
  assert.match(get('maximum').text, /300\.00 \/ 600\.00 USD/); assert.equal(get('maximum').value, 50)
})

test('without a fresh price no loss usage is guessed', async () => {
  const get = await show({ ...base, metrics: { reason: 'stale_marks', tradingDays: 1 } })
  assert.equal(get('daily').state, 'waiting'); assert.doesNotMatch(get('daily').text, /0\.00/)
})
