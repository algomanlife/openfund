/* Prop position sizing (legacy/position-sizing.js), loaded the way the
   terminal loads it. Conversions are exact decimals and mirror the engine:
   quantity = margin × leverage / entry rounded DOWN to quantity precision. */
import test from 'node:test'
import assert from 'node:assert/strict'
import fs, { readFileSync } from 'node:fs'
import vm from 'node:vm'

const load = (file, name) => { const w = {}; new Function('window', 'globalThis', readFileSync(new URL(file, import.meta.url), 'utf8'))(w, w); return w[name] }
const PS = load('../public/legacy/position-sizing.js', 'OpenfundPositionSizing')
const NI = load('../public/legacy/numeric-input.js', 'OpenfundNumericInput')

test('collateral → quantity mirrors the engine (ROUND_DOWN to precision)', () => {
  assert.equal(PS.quantityFromCollateral({ collateral: '1000', leverage: 10, price: '50002.5', quantityPrecision: 5 }), '0.19999')
  assert.equal(PS.quantityFromCollateral({ collateral: '100', leverage: 20, price: '50000', quantityPrecision: 5 }), '0.04000')
  /* exact decimals: 0.1 × 3 / 0.3 = 1 with no binary floating-point drift */
  assert.equal(PS.quantityFromCollateral({ collateral: '0.1', leverage: 3, price: '0.3', quantityPrecision: 10 }), '1.0000000000')
})

test('quantity → collateral rounds UP to cents so the order never shrinks before engine rounding', () => {
  assert.equal(PS.collateralFromQuantity({ quantity: '0.05', leverage: 20, price: '50000' }), '125.00')
  assert.equal(PS.collateralFromQuantity({ quantity: '0.123', leverage: 7, price: '1.1' }), '0.02')
  assert.equal(PS.collateralFromQuantity({ quantity: '1', leverage: 3, price: '10' }), '3.34')
  /* round trip through the engine rule stays ≥ the requested quantity at the same price */
  const c = PS.collateralFromQuantity({ quantity: '0.12345', leverage: 15, price: '2345.67' })
  const back = PS.quantityFromCollateral({ collateral: c, leverage: 15, price: '2345.67', quantityPrecision: 5 })
  assert.ok(Number(back) >= 0.12345, back)
})

test('large and small values stay exact', () => {
  assert.equal(PS.collateralFromQuantity({ quantity: '123456789.123456789', leverage: 50, price: '1.0001' }), '2469382.70')
  assert.equal(PS.quantityFromCollateral({ collateral: '0.5', leverage: 1, price: '0.0000001234', quantityPrecision: 2 }), '4051863.85')
  assert.equal(PS.quantityFromCollateral({ collateral: 1e-7, leverage: 1, price: '1', quantityPrecision: 10 }), '0.0000001000')
})

test('invalid inputs return null, never a guessed value', () => {
  for (const bad of [{ collateral: '', leverage: 5, price: '1' }, { collateral: '-1', leverage: 5, price: '1' }, { collateral: '1', leverage: 0, price: '1' }, { collateral: '1', leverage: 5, price: '0' }, { collateral: 'abc', leverage: 5, price: '1' }])
    assert.equal(PS.quantityFromCollateral({ ...bad, quantityPrecision: 4 }), null)
  assert.equal(PS.collateralFromQuantity({ quantity: '0', leverage: 5, price: '1' }), null)
})

test('quantity precision grid', () => {
  assert.equal(PS.quantityOnGrid('0.12345', 5), true)
  assert.equal(PS.quantityOnGrid('0.123456', 5), false)
  assert.equal(PS.quantityOnGrid('10', 0), true)
})

test('every USD-quoted market has an Openfund lot; other quotes have none', () => {
  const spec = meta => PS.lotSpec(meta, meta.symbol)
  const rows = [
    [{ symbol: 'BTC/USD', base: 'BTC', quote: 'USD', group: 'crypto', pricePrecision: 1, sizePrecision: 5 }, '1', 'BTC', '0.01'],
    [{ symbol: 'DOGE/USD', base: 'DOGE', quote: 'USD', group: 'crypto', pricePrecision: 6, sizePrecision: 0 }, '100', 'DOGE', '0.01'],
    [{ symbol: 'PEPE/USD', base: 'PEPE', quote: 'USD', group: 'crypto', pricePrecision: 10, sizePrecision: 0 }, '1000000', 'PEPE', '0.01'],
    [{ symbol: 'AAPL/USD', base: 'AAPL', quote: 'USD', group: 'stocks', sizePrecision: 0 }, '100', 'AAPL', '0.01'],
    [{ symbol: 'SPY/USD', base: 'SPY', quote: 'USD', group: 'indices', sizePrecision: 0 }, '1', 'SPY', '1'],
    [{ symbol: 'SPX/USD', base: 'SPX', quote: 'USD', group: 'indices', sizePrecision: 2 }, '1', 'SPX', '0.01'],
    [{ symbol: 'EUR/USD', base: 'EUR', quote: 'USD', group: 'forex', sizePrecision: 0 }, '100000', 'EUR', '0.01'],
    [{ symbol: 'XAU/USD', base: 'XAU', quote: 'USD', group: 'commodities', sizePrecision: 3 }, '100', 'troy oz', '0.01'],
    [{ symbol: 'XAG/USD', base: 'XAG', quote: 'USD', group: 'commodities', sizePrecision: 2 }, '5000', 'troy oz', '0.01'],
    [{ symbol: 'XPT/USD', base: 'XPT', quote: 'USD', group: 'commodities', sizePrecision: 2 }, '50', 'troy oz', '0.01'],
    [{ symbol: 'WTI/USD', base: 'WTI', quote: 'USD', group: 'commodities', sizePrecision: 2 }, '1000', 'barrels', '0.01'],
    [{ symbol: 'HG/USD', base: 'HG', quote: 'USD', group: 'commodities', sizePrecision: 0 }, '25000', 'lb', '0.01'],
    [{ symbol: 'CORN/USD', base: 'CORN', quote: 'USD', group: 'commodities', sizePrecision: 1 }, '1', 'CORN', '0.1'],
  ]
  /* only a market with a FundingPips class carries a lot ceiling (owner decision D2) */
  const LOT_MAX = m => m.group === 'stocks' || m.base === 'CORN' ? null : m.group === 'crypto' ? '1' : '20'
  for (const [meta, size, unit, step] of rows) {
    const s = spec(meta)
    assert.deepEqual([s.available, s.contractSize, s.baseUnit, s.lotMin, s.lotStep, s.lotMax], [true, size, unit, step, step, LOT_MAX(meta)], meta.symbol)
  }
  assert.deepEqual(spec({ symbol: 'USD/JPY', base: 'USD', quote: 'JPY', group: 'forex', sizePrecision: 3 }), { available: false, reason: 'non_usd_quote' })
  assert.deepEqual(spec({ symbol: 'X/USD', base: 'X', quote: 'USD', group: 'bonds' }), { available: false, reason: 'unsupported_instrument' })
  assert.deepEqual(PS.quantityFromLots('1', spec({ symbol: 'USD/JPY', base: 'USD', quote: 'JPY', group: 'forex' })), { ok: false, reason: 'non_usd_quote' })
})

test('lots → exact quantity, and back', () => {
  const fx = PS.lotSpec({ symbol: 'EUR/USD', base: 'EUR', quote: 'USD', group: 'forex' }, 'EUR/USD')
  assert.deepEqual(PS.quantityFromLots('0.25', fx), { ok: true, quantity: '25000' })   /* 0.25 × 100,000 EUR */
  const xau = PS.lotSpec({ symbol: 'XAU/USD', base: 'XAU', quote: 'USD', group: 'commodities' }, 'XAU/USD')
  assert.deepEqual(PS.quantityFromLots('0.1', xau), { ok: true, quantity: '10' })      /* 0.1 lot gold = 10 oz */
  const btc = PS.lotSpec({ symbol: 'BTC/USD', base: 'BTC', quote: 'USD', group: 'crypto', pricePrecision: 1, sizePrecision: 5 }, 'BTC/USD')
  assert.deepEqual(PS.quantityFromLots('0.37', btc), { ok: true, quantity: '0.37' })
  const aapl = PS.lotSpec({ symbol: 'AAPL/USD', base: 'AAPL', quote: 'USD', group: 'stocks', sizePrecision: 0 }, 'AAPL/USD')
  assert.deepEqual(PS.quantityFromLots('0.05', aapl), { ok: true, quantity: '5' })     /* 5 shares */
  assert.equal(PS.lotsFromQuantity('30000', fx), '0.3')
  assert.equal(PS.lotsFloor('26999', fx), '0.26')
  assert.equal(PS.lotsFloor('999', fx), '0')
  assert.equal(PS.lotsFloor('12.349', xau), '0.12')
  /* the collateral estimate covers the exact quantity at the shown price */
  assert.equal(PS.collateralFromQuantity({ quantity: '10', leverage: 50, price: '2411.37' }), '482.28')
})

test('lotage limits: minimum, step and precision are enforced; no float drift', () => {
  const fx = PS.lotSpec({ symbol: 'GBP/USD', base: 'GBP', quote: 'USD', group: 'forex' }, 'GBP/USD')
  assert.equal(PS.quantityFromLots('0.009', fx).reason, 'below_lot_min')
  assert.equal(PS.quantityFromLots('0.015', fx).reason, 'off_lot_step')
  assert.equal(PS.quantityFromLots('0', fx).reason, 'invalid_lots')
  assert.deepEqual(PS.quantityFromLots('0.3', fx), { ok: true, quantity: '30000' })  /* 0.1 + 0.2 style drift impossible */
  const spy = PS.lotSpec({ symbol: 'SPY/USD', base: 'SPY', quote: 'USD', group: 'indices', sizePrecision: 0 }, 'SPY/USD')
  assert.equal(PS.quantityFromLots('0.5', spy).reason, 'below_lot_min')            /* whole index units only */
  assert.deepEqual(PS.quantityFromLots('3', spy), { ok: true, quantity: '3' })
  assert.equal(PS.quantityOnGrid('30000', 0), true)
  assert.equal(PS.quantityOnGrid('30000.5', 0), false)
})

/* ------------------------------------------------ Master margin tiers (D1, D3) */
const { fpOrderEconomics, FP_TIERS } = await import('../../backend/fp-policy.js')
const { contractSpec } = await import('../../backend/contract-specs.js')
const PL = (() => { const ctx = { window: {} }; vm.runInNewContext(fs.readFileSync(new URL('../public/legacy/prop-leverage.js', import.meta.url), 'utf8'), ctx); return ctx.window.OpenfundPropLeverage })()
const TIERED = [['indices', 'SPX'], ['commodities', 'XAU'], ['commodities', 'WTI']].map(([group, base]) => ({ group, base, quote: 'USD', symbol: `${base}/USD`, sizePrecision: 8, maxLeverage: 1000 }))
const MASTER = [{ fpParityVersion: 1, model: 'standard', funded: true }, { fpParityVersion: 1, model: 'one-step', funded: true }, { fpParityVersion: 1, model: 'instant' }]
const LOTS = ['0.01', '0.03', '0.049', '0.05', '0.051', '0.07', '0.10', '0.11', '0.15', '0.16', '0.25', '0.26', '0.50', '0.51', '1', '1.0', '7.35', '20']
const PRICES = ['30000', '30001', '4321.37', '71.993', '0.333']
const plain = v => JSON.parse(JSON.stringify(v))

test('the browser tiers are the server tiers and apply only to Master metals, energies and indices', () => {
  assert.deepEqual(plain(PL.FP_TIERS), FP_TIERS)
  for (const rules of MASTER) for (const meta of TIERED) assert.deepEqual(plain(PL.marginTiers(meta, meta.symbol, rules)), FP_TIERS)
  const spx = TIERED[0]
  for (const rules of [null, undefined, { model: 'standard', funded: true }, { fpParityVersion: 1, model: 'standard', funded: false }]) assert.equal(PL.marginTiers(spx, spx.symbol, rules), null)
  for (const [group, base] of [['forex', 'EUR'], ['crypto', 'BTC'], ['stocks', 'AAPL'], ['commodities', 'WHEAT']]) assert.equal(PL.marginTiers({ group, base, symbol: `${base}/USD` }, `${base}/USD`, MASTER[0]), null)
})

test('browser and server margin and quantity are identical at every tier boundary', () => {
  for (const meta of TIERED) for (const rules of MASTER) for (const price of PRICES) {
    const { contractSize } = contractSpec(meta, meta.symbol), tiers = PL.marginTiers(meta, meta.symbol, rules)
    for (const lots of LOTS) {
      const quantity = PS.quantityFromLots(lots, { available: true, contractSize, lotMin: '0.001', lotStep: '0.001' }).quantity
      const server = fpOrderEconomics({ meta, market: meta.symbol, rules, price, leverage: 50, quantity })
      const at = `${meta.symbol} ${rules.model} ${lots} @ ${price}`
      assert.equal(PS.requiredMargin({ quantity, leverage: 50, price, tiers, contractSize }), server.margin.toFixed(10), at)
      assert.ok(Number(PS.collateralFromQuantity({ quantity, leverage: 50, price, tiers, contractSize })) >= Number(server.margin.toFixed(10)), at)
      const collateral = server.margin.toFixed(10)
      const back = fpOrderEconomics({ meta, market: meta.symbol, rules, price, leverage: 50, margin: collateral })
      assert.equal(PS.quantityFromCollateral({ collateral, leverage: 50, price, quantityPrecision: 8, tiers, contractSize }), back.quantity.toFixed(8), `${at} (collateral)`)
      for (const leverage of [1, 7, 50]) assert.equal(PS.requiredMargin({ quantity, leverage, price, tiers, contractSize }), server.margin.toFixed(10), 'the leverage control does not change a tiered margin')
    }
  }
  assert.equal(PS.collateralFromQuantity({ quantity: '1', leverage: 50, price: '30000' }), '600.00', 'one ratio everywhere else')
})

/* runs the real ticket code of terminal.js on a stub document */
function ticket({ meta, rules, price }) {
  const src = fs.readFileSync(new URL('../public/legacy/terminal.js', import.meta.url), 'utf8')
  const fn = name => { const at = src.indexOf(`function ${name}(`); assert.ok(at > 0, name); return src.slice(at, src.indexOf('\n}', at) + 2) }
  const line = name => src.match(new RegExp(`^function ${name}\\(.*\\}$`, 'm'))[0]
  const els = new Map()
  const $ = id => { if (!els.has(id)) els.set(id, { id, value: '', textContent: '', hidden: false, title: '', dataset: {}, classList: { contains: () => false, add() {}, toggle() {} }, closest: () => ({ toggleAttribute(name, on) { els.get(id)[name] = on } }), querySelectorAll: () => [], querySelector: () => ({ setAttribute() {} }), setAttribute() {} }); return els.get(id) }
  const account = { fpTerms: rules, available: 1e9 }
  const ctx = { $, window: { OpenfundPropLeverage: PL, OpenfundPositionSizing: PS, OpenfundNumericInput: NI }, document: { documentElement: { lang: 'en' }, querySelectorAll: () => [] }, S: { marketId: meta.symbol, leverage: 50, otype: 'market', side: 'long' }, SZ: { mode: 'lots' },
    tp: { getAccount: () => account, validate: () => [], liqPrice: () => null, feeRate: () => null }, board: { getMeta: () => meta, getIndex: () => null }, meta: () => meta, mark: () => Number(price), dp: () => 2, unit: () => '', t: k => k, L: (fa, en) => en, esc: String,
    isPropTerminal: () => true, marketClosed: () => false, qtRender() {}, renderSizingModes() {}, FE: null, FEE_RATE: 0, fmt: { usd: v => Number(v).toFixed(2), num: String, price: String, usdS: String } }
  ctx.global = ctx
  vm.createContext(ctx)
  vm.runInContext([line('PSZ'), line('currentLotSpec'), line('qtyPrecision'), line('numLang'), ...['normNum', 'numberError', 'ticketNumberError', 'exactInput', 'sizingPrice', 'marginTiers', 'tierArgs', 'tierText', 'positionLeverage', 'ticketFigures', 'syncLeverageUI', 'maxLeverage', 'leverageCapNote', 'syncCollateralFromLots', 'syncCollateralFromQuantity', 'renderSizeEquivalents', 'lotDefinitionText', 'buildRequest', 'computeForm'].map(fn)].join('\n'), ctx)
  return { $, ctx, show(mode, value) { ctx.SZ.mode = mode; $({ lots: 'of-lots', quantity: 'of-qty', collateral: 'of-collateral' }[mode]).value = value; vm.runInContext('computeForm()', ctx); return { margin: $('rk-margin').textContent, leverage: $('lev-val').textContent, collateral: $('of-collateral').value } } }
}

test('D1: the margin shown in the ticket equals the engine margin at 0.05 / 0.10 / 0.50 / 1.0 lots in every size mode', () => {
  for (const meta of TIERED) for (const rules of MASTER) {
    const price = '30000', { contractSize } = contractSpec(meta, meta.symbol)
    for (const lots of ['0.05', '0.10', '0.50', '1.0']) {
      const quantity = String(Number(lots) * Number(contractSize))
      const server = fpOrderEconomics({ meta, market: meta.symbol, rules, price, leverage: 50, quantity })
      const want = server.margin.toFixed(2)
      for (const [mode, value] of [['lots', lots], ['quantity', quantity], ['collateral', want]]) {
        const ui = ticket({ meta, rules, price }), shown = ui.show(mode, value)
        assert.equal(shown.margin, want, `${meta.symbol} ${rules.model} ${lots} ${mode}`)
        assert.equal(shown.collateral, want, 'the collateral sent is the margin required')
        assert.equal(Number(shown.leverage.replace('\u00d7', '')), Math.floor(Number(server.notional.div(server.margin).toFixed(6)) * 10) / 10)
        assert.ok(ui.$('lev-range').hidden && ui.$('lev-presets').hidden, 'no flat ratio control')
        assert.equal(ui.$('lev-range')['data-tiered'], true)
        assert.match(vm.runInContext('leverageCapNote(maxLeverage())', ui.ctx), /^Tiered margin: \u206650\u00d7 \u22640\.05 .*5\u00d7 >0\.50\u2069 lot$/)
      }
    }
  }
  const spx = ticket({ meta: TIERED[0], rules: MASTER[0], price: '30000' })
  assert.deepEqual(spx.show('lots', '1'), { margin: '4040.00', leverage: '7.4\u00d7', collateral: '4040.00' }, 'the reported case')
  const evaluation = ticket({ meta: TIERED[0], rules: { fpParityVersion: 1, model: 'standard', funded: false }, price: '30000' })
  assert.equal(evaluation.show('lots', '1').margin, '600.00', 'evaluation accounts keep one ratio')
  vm.runInContext('syncLeverageUI()', evaluation.ctx)
  assert.equal(evaluation.$('lev-val').textContent, '50\u00d7'); assert.equal(evaluation.$('lev-range').hidden, false)
})
