import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { buildSync } from 'esbuild'
import { render, h, cleanup } from './support/dom.mjs'

test('GainsAnalytics groups valid mixed timestamps by the same UTC day for net and count', async t => {
  t.after(cleanup)
  const require = createRequire(import.meta.url)
  const history = [1793577600000, '2026-11-02T12:00:00Z', '2026-11-01T20:00:00-04:00', 'bad', null, 1e18, '2026-02-30']
    .map(date => ({ date, currency: 'DAI', action: 'TradeClosed', pnl: 2 }))
  let calendar, curve
  const mocks = {
    './TerminalContext': { useTerminal: () => ({ locale: 'en', t: (_, en) => en }) },
    '../../i18n/locales': { intlLocale: () => 'en' },
    './model': { useResource: () => ({ data: { history, collaterals: [{ index: 1, symbol: 'DAI' }] } }) },
    './Analytics': { Curve: props => { curve = props.points; return null }, PnlCalendar: props => { calendar = props.days; return null } },
  }
  const { outputFiles } = buildSync({
    entryPoints: [fileURLToPath(new URL('../src/features/terminal/GainsPortfolio.tsx', import.meta.url))],
    bundle: true, write: false, platform: 'node', format: 'cjs', jsx: 'automatic', packages: 'external',
    external: [...Object.keys(mocks), './Metric', '../../session/useOpenfundSession', './gainsView', '../../ui/DirArrow'],
  })
  const mod = { exports: {} }
  new Function('require', 'module', 'exports', outputFiles[0].text)(
    name => mocks[name] ?? (name.startsWith('.') ? {} : require(name)), mod, mod.exports)
  const view = await render(h(mod.exports.GainsAnalytics))
  assert.match(view.container.textContent, /6 DAI/)
  assert.deepEqual(calendar, [{ date: '2026-11-02', netPnl: 6, trades: 3 }])
  assert.deepEqual(curve, [{ t: '2026-11-02', cumNetPnl: 6 }])
})

/* #635, #636 */
test('the history shows words for side and action, and analytics open on the collateral last closed in', async t => {
  t.after(cleanup)
  const require = createRequire(import.meta.url)
  const row = (action, currency, date, side = 'long') => ({ key: action + date, action, currency, date, side, pnl: 3, price: 1, market: 'BTC/USD' })
  const history = [row('TradeClosedTP', 'USDC', '2026-11-03T00:00:00Z', 'short'), row('TradeOpenedMarket', 'DAI', '2026-11-04T00:00:00Z'), row('TradeClosedLIQ', 'DAI', '2026-11-01T00:00:00Z'), row('NewVenueEvent', 'DAI', '2026-11-01T00:00:00Z')]
  const mocks = {
    './TerminalContext': { useTerminal: () => ({ locale: 'en', t: (_, en) => en }) },
    '../../i18n/locales': { intlLocale: () => 'en' },
    '../../session/useOpenfundSession': { useSession: () => ({ status: 'authenticated' }) },
    './Metric': { Metric: () => null }, './Analytics': { Curve: () => null, PnlCalendar: () => null }, '../../ui/DirArrow': { default: () => null },
    './model': { useResource: () => ({ data: { history, positions: [], orders: [], collaterals: [{ index: 1, symbol: 'DAI' }, { index: 3, symbol: 'USDC' }] } }), route: () => '/', routeQuery: () => '/', download() {}, csvCell: String },
    './gainsView': { gainsFeedState: () => 'live', feedSeverity: () => 'ok', snapshotTime: () => null, arbiscanTx: () => null },
  }
  const { outputFiles } = buildSync({ entryPoints: [fileURLToPath(new URL('../src/features/terminal/GainsPortfolio.tsx', import.meta.url))],
    bundle: true, write: false, platform: 'node', format: 'cjs', jsx: 'automatic', packages: 'external', external: Object.keys(mocks) })
  const mod = { exports: {} }
  new Function('require', 'module', 'exports', outputFiles[0].text)(name => mocks[name] ?? (name.startsWith('.') ? {} : require(name)), mod, mod.exports)
  const analytics = await render(h(mod.exports.GainsAnalytics))
  assert.equal(analytics.container.querySelector('select').value, 'USDC')
  assert.equal(mod.exports.actionLabel('TradeClosedTP', (_, en) => en), 'Closed · Take profit')
  assert.equal(mod.exports.actionLabel('TradeOpenedMarket', (_, en) => en), 'Opened · Market')
  assert.equal(mod.exports.actionLabel('TradeClosedLIQ', (_, en) => en), 'Liquidated')
  assert.equal(mod.exports.actionLabel('PositionSizeDecrease', (_, en) => en), 'Position size reduced')
  assert.equal(mod.exports.actionLabel('NewVenueEvent', (_, en) => en), 'NewVenueEvent', 'an unknown code stays visible')
  assert.equal(mod.exports.sideLabel('short', (_, en) => en), 'Short')
})
