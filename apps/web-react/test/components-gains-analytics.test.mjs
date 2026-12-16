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
