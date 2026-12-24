/* ADR 0059 attribution update: Directus rows still holding a retired default
   are shown as the current default, and no source still ships a retired one. */
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import assert from 'node:assert/strict'
import { buildSync } from 'esbuild'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const load = path => {
  const { outputFiles } = buildSync({ entryPoints: [fileURLToPath(new URL(path, import.meta.url))], bundle: true, platform: 'node', format: 'cjs', write: false })
  const module = { exports: {} }; new Function('module', 'exports', outputFiles[0].text)(module, module.exports); return module.exports
}
const { RETIRED_COPY, supersedeRetired } = load('../src/cms/retiredCopy.ts')
const files = dir => readdirSync(dir).flatMap(name => { const p = join(dir, name); return statSync(p).isDirectory() ? files(p) : /\.(tsx?|html|json)$/.test(name) && !p.endsWith('retiredCopy.ts') && !p.includes('i18n/content') ? [p] : [] })
const sources = files(fileURLToPath(new URL('../src', import.meta.url))).map(p => readFileSync(p, 'utf8')).join('\n')

test('exact retired defaults are replaced anywhere in a CMS response; edited text is untouched', () => {
  const [old, current] = [...RETIRED_COPY][0]
  assert.deepEqual(supersedeRetired({ data: [{ translations: [{ description: old }, { description: old + ' edited' }] }], n: 1, x: null }),
    { data: [{ translations: [{ description: current }, { description: old + ' edited' }] }], n: 1, x: null })
})

test('no source ships a retired default and every replacement is a current default', () => {
  const stale = [...RETIRED_COPY.keys()].filter(old => sources.includes(old))
  assert.deepEqual(stale, [])
  const flat = sources.replace(/\\'/g, "'")
  /* a current default built from a template (the Rulebook leverage paragraph
     with the ceilings filled in) is checked against the rendered seed */
  const strings = v => typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(strings) : v && typeof v === 'object' ? Object.values(v).flatMap(strings) : []
  /* seeds whose figures are filled in from the catalog are checked as rendered */
  const rendered = new Set(['../src/features/rulebook/content.ts', '../src/cms/seed/learning/pathC.ts', '../src/cms/seed/faqContent.ts', '../src/cms/seed/faqSiteContent.ts'].flatMap(file => Object.values(load(file)).flatMap(strings)))
  const localized = new Set(['ar', 'ru', 'zh-CN', 'es', 'fr', 'de'].flatMap(locale => Object.values(JSON.parse(readFileSync(new URL(`../src/i18n/content/${locale}.json`, import.meta.url), 'utf8')))))
  const missing = [...RETIRED_COPY.values()].filter(current => !flat.includes(current) && !rendered.has(current) && !localized.has(current))
  assert.deepEqual(missing, [])
})

test('ADR 0072: old Rulebook defaults show the model/phase matrix and retain tiered 5x margin', () => {
  const rows = [...RETIRED_COPY.keys()].filter(old => /up to 5×|تا ۵ برابر/.test(old))
  assert.equal(rows.length, 2, 'the English and Persian first-seeded paragraphs')
  const section = load('../src/features/rulebook/content.ts').ruleSections.find(s => s.id === 'leverage')
  for (const [i, old] of rows.entries()) {
    const shown = supersedeRetired({ translations: [{ paragraphs: [old] }] }).translations[0].paragraphs[0]
    assert.equal(shown, section.paragraphs[0][i === 0 ? 'en' : 'fa'])
    assert.doesNotMatch(shown, /plan leverage up to 5×|اهرمِ پلنی تا ۵ برابر/)
  }
})


test('exact stale purchase-open CMS defaults become conditional without overwriting edited content', () => {
  const rows = [...RETIRED_COPY].filter(([old]) => /challenge purchases are open|خرید[ِ ]+چلنج(?:‌ها)? باز است|شراء التحديات مفتوح|покупка челленджей открыта|挑战购买已开放|la compra de desafíos está abierta|l['’]achat de challenges est ouvert|Challenge-Käufe sind geöffnet/i.test(old))
  assert.ok(rows.length >= 8)
  for (const [old, current] of rows) {
    assert.equal(supersedeRetired(old), current)
    assert.notEqual(current, old)
    assert.equal(supersedeRetired(old + ' edited'), old + ' edited')
  }
})

test('no translation dictionary still describes the retired Liara / Iran hosting (ADR 0071)', () => {
  const root = new URL('../', import.meta.url)
  const files = ['public/translations.json',
    ...['ar', 'ru', 'zh-CN', 'es', 'fr', 'de'].flatMap(l => [`src/i18n/content/${l}.json`, `src/i18n/messages/${l}.ts`])]
  for (const file of files) {
    const text = readFileSync(new URL(file, root), 'utf8')
    assert.doesNotMatch(text, /hosted on Liara|on Liara\b|Iran infrastructure|Iranian Cloud Infrastructure|زیرساخت ابری ایران/i, file)
  }
})
