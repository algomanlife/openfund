/* A certificate is in one language: the reader's. This runs the real drawing
 * code on a recording canvas for every kind and locale and checks every string
 * actually printed, plus the account (plan) name in each language. */
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { build } from 'esbuild'
import { PALETTES, drawCertificate } from '../../../packages/openfund-certificates/paint.mjs'
import { planHalves } from '../../../packages/openfund-certificates/plan-name.mjs'
import { certificateCopy as copy } from '../src/features/certificates/content.ts'

const read = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8')
const LOCALES = ['fa', 'en', 'ar', 'ru', 'zh-CN', 'es', 'fr', 'de']
const dictionary = Object.fromEntries(LOCALES.slice(2).map(l => [l, JSON.parse(read(`../src/i18n/content/${l}.json`))]))
const say = (locale, v) => locale === 'fa' ? v.fa : locale === 'en' ? v.en : dictionary[locale][v.en]
/* the real helper, with the dictionaries in place of the runtime i18n module */
const bundle = await build({ entryPoints: [fileURLToPath(new URL('../src/data/planNames.ts', import.meta.url))], bundle: true, write: false, format: 'cjs', platform: 'node', logLevel: 'silent', define: { 'import.meta.env': '{}' },
  plugins: [{ name: 'i18n', setup(b) { b.onResolve({ filter: /i18n\/locales$/ }, () => ({ path: 'i18n', namespace: 'stub' })); b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export const pickRecord = (l, v) => globalThis.__say(l, v); export const pick = (l, fa, en) => globalThis.__say(l, { fa, en }); export const localizeRecords = v => v; export const currentLocale = () => "en"; export const intlLocale = l => l' })) } }] })
globalThis.__say = say
const mod = { exports: {} }; new Function('module', 'exports', 'require', bundle.outputFiles[0].text)(mod, mod.exports, () => ({}))
const { planDisplayName } = mod.exports

const CATALOG = ['استاندارد — Standard', 'تک‌مرحله‌ای — One-phase', 'آنی — Instant', 'تست رایگان — Free Trial']
const LABS = 'دراپ پاییزی — Autumn Drop'
const HOLDER = '★holder★', SERIAL = '0123456789abcdef0123456789abcdef'
/* printed text that is not language: identifiers, the brand, the domain and the QR acronym */
const NEUTRAL = new RegExp(`${HOLDER}|${SERIAL}|^[0-9A-F]( [0-9A-F]){7}$|openfund\\.cloud|Openfund|QR|USD`, 'gi')
const ARABIC = /[؀-ۿ]/, LATIN = /[A-Za-z]{2,}/, CYRILLIC = /[Ѐ-ӿ]/, HAN = /[一-鿿]/
const SCRIPT = { fa: ARABIC, ar: ARABIC, ru: CYRILLIC, 'zh-CN': HAN, en: LATIN, es: LATIN, fr: LATIN, de: LATIN }

function printed(kind, locale, plan, status = 'valid') {
  const out = []
  const gradient = { addColorStop() {} }
  const ctx = new Proxy({ measureText: s => ({ width: s.length * 10 }), createLinearGradient: () => gradient, createRadialGradient: () => gradient, fillText: s => out.push(s) },
    { get: (t, k) => k in t ? t[k] : () => {}, set: (t, k, v) => { t[k] = v; return true } })
  const canvas = () => ({ width: 0, height: 0, getContext: () => ctx })
  drawCertificate({ canvas: canvas(), createCanvas: canvas, mark: {}, qr: {}, kind, locale, t: k => say(locale, copy[k]), fontStack: () => 'x',
    certificate: { serial: SERIAL, kind, status, holder: HOLDER, plan: planDisplayName(locale, plan), amount: '25000.50', currency: 'USD', issuedAt: '2026-11-28T10:00:00Z' } })
  return out
}

for (const locale of LOCALES) test(`${locale}: every string printed on every certificate is in one language`, () => {
  for (const kind of Object.keys(PALETTES)) for (const plan of [...CATALOG, LABS]) for (const status of ['valid', 'revoked']) {
    const lines = printed(kind, locale, plan, status)
    assert.ok(lines.length > 6)
    assert.ok(lines.some(l => SCRIPT[locale].test(l)), `${locale} ${kind} prints its own script`)
    for (const line of lines) {
      const rest = line.replace(NEUTRAL, '')
      if (locale !== 'fa' && locale !== 'ar') assert.doesNotMatch(rest, ARABIC, `${locale} ${kind}: ${line}`)
      if (locale !== 'ru') assert.doesNotMatch(rest, CYRILLIC, `${locale} ${kind}: ${line}`)
      if (locale !== 'zh-CN') assert.doesNotMatch(rest, HAN, `${locale} ${kind}: ${line}`)
      if (['fa', 'ar', 'ru', 'zh-CN'].includes(locale)) assert.doesNotMatch(rest, LATIN, `${locale} ${kind}: ${line}`)
      /* one set of digits: amount and date agree */
      if (locale === 'fa' && line !== SERIAL && !/^[0-9A-F] /.test(line)) assert.doesNotMatch(rest.replace(/openfund\.cloud/, ''), /[0-9]/, `${locale} ${kind}: ${line}`)
      assert.doesNotMatch(line, /undefined|null/)
    }
  }
})

test('es, fr and de print their own copy, not English', () => {
  for (const locale of ['es', 'fr', 'de']) for (const key of Object.keys(PALETTES).flatMap(k => [`${k}Title`, `${k}Body`]).concat('lead', 'legal', 'totalPayout', 'accountSize', 'issueDate', 'revoked'))
    assert.notEqual(say(locale, copy[key]), copy[key].en, `${locale} ${key}`)
})

test('account names: one language each, and an untranslated name never appears in another language', () => {
  for (const locale of LOCALES) for (const name of [...CATALOG, LABS, 'Operator name', 'نام اپراتور', '', null]) {
    const shown = planDisplayName(locale, name)
    assert.ok(shown, `${locale} ${name}`)
    assert.doesNotMatch(shown, /—/, 'never the joined form')
    assert.ok(SCRIPT[locale].test(shown), `${locale}: ${shown}`)
    if (['fa', 'ar', 'ru', 'zh-CN'].includes(locale)) assert.doesNotMatch(shown, LATIN, `${locale}: ${shown}`)
    else assert.doesNotMatch(shown, ARABIC, `${locale}: ${shown}`)
  }
  assert.deepEqual(LOCALES.map(l => planDisplayName(l, CATALOG[1])), ['تک‌مرحله‌ای', 'One-phase', 'أحادي المرحلة', 'Однофазный', '单阶段', 'Una fase', 'Une phase', 'Einphasig'])
  assert.equal(planDisplayName('en', LABS), 'Autumn Drop'); assert.equal(planDisplayName('fa', LABS), 'دراپ پاییزی')
  assert.equal(planDisplayName('de', LABS), 'Challenge-Konto')
  assert.equal(planDisplayName('ru', { slug: 'instant', name: 'x' }), 'Мгновенный')
  assert.equal(planHalves('Alpha \u2014 Beta').en, 'Alpha \u2014 Beta')
  assert.deepEqual(planHalves('One-phase'), { fa: '', en: 'One-phase' }, 'a hyphenated name is not split')
})

test('no page shows a stored plan name as it is', () => {
  const files = fs.readdirSync(new URL('../src', import.meta.url), { recursive: true }).filter(f => /\.tsx$/.test(f))
  for (const f of files) {
    const s = read(`../src/${f}`)
    assert.doesNotMatch(s, /\{\s*\w+\.(?:planName|plan_name)\s*[}|]|split\(' — '\)/, f)
  }
})
