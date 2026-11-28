/* Behavior of the terminal's account figures. Metric is shared by the
 * dashboard, the challenge panel and the portfolio (a leaf module since
 * ADR 0068, TD-08): every balance, equity and PnL figure a trader reads goes
 * through it, so its formatting and direction are checked in the DOM. */
import test, { afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { load, render, h, cleanup } from './support/dom.mjs'

const [{ Metric }, dashboard] = await load('../src/features/terminal/Metric.tsx', '../src/features/terminal/Dashboard.tsx')
afterEach(cleanup)

const figure = async props => {
  const view = await render(h(Metric, props))
  const box = view.container.querySelector('.of-metric')
  return { label: box.querySelector('span').textContent, value: box.querySelector('b'), view }
}

test('a figure shows its label and the value as money with two decimals and thousands separators', async () => {
  const { label, value } = await figure({ label: 'Equity · USD', value: 100250.5 })
  assert.equal(label, 'Equity · USD')
  assert.equal(value.textContent, '100,250.50')
})

test('figures stay left-to-right inside Persian pages', async () => {
  const { value } = await figure({ label: 'ارزش حساب', value: -42 })
  assert.equal(value.getAttribute('dir'), 'ltr')
  assert.match(value.textContent, /^-42\.00$|^−42\.00$/)
})

test('a missing or invalid value is a dash, never a guessed zero', async () => {
  for (const missing of [null, undefined, 'n/a', Number.NaN, Infinity]) {
    const { value } = await figure({ label: 'Balance', value: missing })
    assert.equal(value.textContent, '—', String(missing))
    await cleanup()
  }
})

test('a panel can give its own format (percentages, counts)', async () => {
  const { value } = await figure({ label: 'Target', value: 8, format: v => `${v}%` })
  assert.equal(value.textContent, '8%')
})

test('the dashboard keeps exporting Metric for existing importers', () => {
  assert.equal(dashboard.Metric, Metric)
})
