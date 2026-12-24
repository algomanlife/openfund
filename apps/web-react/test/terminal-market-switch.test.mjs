/* Changing the market, an outage during a Quick Trade preview, and a market
   that left the catalog. The functions run as shipped, on a stub document. */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const src = readFileSync(new URL('../public/legacy/terminal.js', import.meta.url), 'utf8')
const fn = name => { const at = src.indexOf(`function ${name}(`); assert.ok(at > 0, name); return src.slice(at, src.indexOf('\n}', at) + 2) }

function terminal({ marks = {}, preview } = {}) {
  const els = new Map(), timers = []
  const $ = id => { if (!els.has(id)) els.set(id, { value: '', textContent: '' }); return els.get(id) }
  const noop = () => {}
  const ctx = { $, S: { marketId: 'BTC/USD', otype: 'limit', side: 'long' }, SZ: { mode: 'collateral' }, mktTabs: { list: [] }, priceWaits: false,
    QT: { open: true, amount: '100', seq: 0, status: null, preview: null, previewErr: '', previewSig: '', side: 'long', leverage: 5 },
    mark: () => marks[ctx.S.marketId] ?? null, dp: () => 2, meta: () => null, normNum: Number, qtBlocker: () => null, tp: { previewAsync: r => preview(r) },
    qtBuild: () => ({ market: ctx.S.marketId, side: 'long', leverage: 5, collateral: Number(ctx.QT.amount) }),
    setTimeout: (f, ms) => { timers.push({ f, ms }); return timers.length }, clearTimeout: id => { if (timers[id - 1]) timers[id - 1].f = noop },
    velaSaveDrawings: noop, velaPositionsClear: noop, velaClearDrawings: noop, iconHTML: () => '', updateStarBtn: noop, renderFavStrip: noop, applyLeverageCap: noop,
    setChartMarket: noop, mktTabsSync: noop, renderMarketStats: Object.assign(() => {}, {}), loadStats24: noop, renderBook: noop, renderTrades: noop, computeForm: noop,
    velaRestoreDrawings: noop, velaPositionsSync: noop, qtRender: noop, board: { getMeta: m => m === 'BTC/USD' ? { symbol: m, base: 'BTC', pricePrecision: 1, sizePrecision: 5 } : null } }
  vm.createContext(ctx)
  vm.runInContext(['fillTriggerPrice', 'selectMarket', 'qtEdited', 'qtPreview', 'metaOf'].map(fn).join('\n'), ctx)
  /* runs the timers that are waiting now, not the ones they start */
  const tick = async () => { const now = timers.splice(0); const waits = now.filter(x => x.f !== noop).map(x => x.ms); for (const x of now) await x.f(); return waits }
  return { $, ctx, tick }
}

test('prices typed for one market are not carried to the next', () => {
  const { $, ctx } = terminal({ marks: { 'ETH/USD': 2000 } })
  const typed = () => { $('of-sl').value = '90000'; $('of-tp').value = '120000'; $('of-price').value = '100000' }
  typed(); ctx.selectMarket('BTC/USD')
  assert.equal($('of-sl').value, '90000', 'choosing the same market keeps the form')
  typed(); ctx.selectMarket('ETH/USD')
  assert.deepEqual([$('of-sl').value, $('of-tp').value, $('of-price').value], ['', '', '2000.00'])
  typed(); ctx.selectMarket('XAU/USD')
  assert.equal($('of-price').value, '', 'no price yet: the field is empty, not the old price')
  assert.equal(ctx.priceWaits, true)
})

test('a preview answer for the previous market is dropped', async () => {
  let answer
  const { ctx, tick } = terminal({ preview: () => new Promise(r => { answer = r }) })
  ctx.qtEdited(); const running = tick()
  await Promise.resolve()
  ctx.QT.amount = ''; ctx.qtEdited()
  answer({ quantity: '1' }); await running
  assert.equal(ctx.QT.preview, null)
  ctx.QT.status = { text: 'old', ok: false }
  ctx.selectMarket('ETH/USD')
  assert.equal(ctx.QT.status, null)
})

test('an outage is asked again, a refusal waits for an edit', async () => {
  let failure = Object.assign(new Error('offline'), { temporary: true }), asked = 0
  const { ctx, tick } = terminal({ preview: async () => { asked++; if (failure) throw failure; return { quantity: '1' } } })
  ctx.qtEdited(); await tick()
  assert.equal(ctx.QT.previewErr, '', 'an outage says nothing about the order')
  failure = null
  assert.deepEqual(await tick(), [5000]); assert.equal(asked, 2); assert.equal(ctx.QT.preview.quantity, '1')
  failure = new Error('Insufficient margin.')
  ctx.qtEdited(); await tick()
  assert.equal(ctx.QT.previewErr, 'Insufficient margin.')
  assert.deepEqual(await tick(), [], 'no retry')
  failure = Object.assign(new Error('offline'), { temporary: true })
  ctx.qtEdited(); await tick(); ctx.QT.open = false
  asked = 0; await tick(); assert.equal(asked, 0, 'a closed panel asks nothing')
})

test('positions of a market outside the catalog keep a name and their decimals', () => {
  const { ctx } = terminal()
  assert.equal(ctx.metaOf('BTC/USD').sizePrecision, 5)
  assert.deepEqual({ ...ctx.metaOf('OLD/USD', [0.00012, null, 2], 1.5) }, { symbol: 'OLD/USD', base: 'OLD', pricePrecision: 5, sizePrecision: 2, unlisted: true })
  /* no table and no share card drops a row for a missing catalog entry */
  assert.doesNotMatch(src.slice(src.indexOf('function renderBottom()'), src.indexOf('function shareCommon(')), /getMeta\([a-z]+\.market\)/)
})
