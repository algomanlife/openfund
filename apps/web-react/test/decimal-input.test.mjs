/* One rule for reading a typed number: the terminal script and its website
   twin must agree on every input (issues 582 and 583). */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { buildSync } from 'esbuild'

const w = {}
new Function('window', 'globalThis', readFileSync(new URL('../public/legacy/numeric-input.js', import.meta.url), 'utf8'))(w, w)
const bundle = path => {
  const { outputFiles } = buildSync({ entryPoints: [fileURLToPath(new URL(path, import.meta.url))], bundle: true, platform: 'node', format: 'cjs', write: false })
  const module = { exports: {} }
  new Function('module', 'exports', outputFiles[0].text)(module, module.exports)
  return module.exports
}
const { parseDecimal } = bundle('../src/data/decimalInput.ts')
const { parseUserNumber, consistencyRule, perpPnl } = bundle('../src/data/calculators.ts')
const legacy = w.OpenfundNumericInput.parseDecimal
const COMMA = ['ru', 'es', 'fr', 'de'], POINT = ['en', 'fa', 'ar', 'zh-CN']
const read = (raw, lang) => {
  const a = legacy(raw, { lang }), b = parseDecimal(raw, { lang })
  assert.deepEqual({ ...a }, { ...b }, `${lang} ${JSON.stringify(raw)}`)
  return a.ok ? (a.empty ? '' : a.text) : a.error
}

test('the decimal comma languages read a comma as the decimal separator', () => {
  for (const lang of COMMA) {
    assert.equal(read('1,5', lang), '1.5')
    assert.equal(read('0,125', lang), '0.125')
    assert.equal(read('1.5', lang), '1.5')
    assert.equal(read('1.234,56', lang), '1234.56')
    assert.equal(read('1 234,56', lang), '1234.56')
    assert.equal(read('1.234.567', lang), '1234567')
    assert.equal(read('1,000', lang), 'ambiguous_number')
    assert.equal(read('1,2,3', lang), 'invalid_number')
  }
})

test('elsewhere a comma only groups complete thousands and 1,5 never becomes 15', () => {
  for (const lang of POINT) {
    assert.equal(read('1,000', lang), '1000')
    assert.equal(read('1,234,567.8', lang), '1234567.8')
    assert.equal(read('۱٬۲۳۴٫۵', lang), '1234.5')
    assert.equal(read('1,5', lang), 'invalid_number')
    assert.equal(read('0,125', lang), 'invalid_number')
    assert.equal(read('1.2.3', lang), 'invalid_number')
  }
})

test('both parsers agree on every separator pattern', () => {
  const parts = ['', '0', '5', '12', '123', '1234', '000'], seps = ['.', ',', '٬', '٫', ' ', '،']
  for (const lang of [...COMMA, ...POINT]) {
    for (const a of parts) for (const s of seps) for (const b of parts) {
      read(a + s + b, lang)
      for (const s2 of seps) read(a + s + b + s2 + '456', lang)
    }
    for (const raw of ['', '  ', null, '-1', '+1', '1e5', 'abc', '\u200e12\u200f', '٣٫٥', '5.', '.5']) read(raw, lang)
  }
})

test('the calculators read the visitor language', () => {
  assert.equal(parseUserNumber('0,5', 'de'), 0.5)
  assert.equal(parseUserNumber('0,5', 'en'), null)
  assert.equal(parseUserNumber('-1,5 %', 'fr'), -1.5)
  assert.equal(parseUserNumber('−$1,200'), -1200)
  assert.equal(parseUserNumber('$-1,200'), -1200)
  assert.equal(parseUserNumber('--1'), null)
  assert.equal(parseUserNumber('$'), null)
  const base = { direction: 'long', entry: '100', exit: '110', qty: '1,000', contractSize: 1, leverage: 1, openFeePct: 0, closeFeePct: 0, fundingPct: 0 }
  assert.deepEqual(perpPnl(base, 'es').errors, [{ field: 'qty', code: 'ambiguous' }])
  assert.equal(perpPnl(base, 'en').values.netPnl, 10000)
})

test('a list in a decimal comma language is split by semicolon, space or line', () => {
  const days = raw => consistencyRule({ dailyProfits: raw, consistencyPct: 80 }, 'de')
  const a = days('120,5; -40; 260'), b = days('120,5 -40\n260'), c = days('120,5, -40, 260')
  assert.equal(a.ok, true, JSON.stringify(a))
  assert.deepEqual(a.values, b.values); assert.deepEqual(a.values, c.values)
})

test('each fee is charged on the notional at its own price', () => {
  const out = perpPnl({ direction: 'long', entry: 100, exit: 200, qty: 1, contractSize: 1, leverage: 1, openFeePct: 1, closeFeePct: 0, fundingPct: 0 })
  assert.ok(Math.abs(out.values.netPnl - 99) < 1e-9, String(out.values.netPnl))
})
