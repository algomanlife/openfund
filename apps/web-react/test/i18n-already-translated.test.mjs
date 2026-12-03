/* OPS O1: in the Latin-script locales (es, fr, de) a DOM pass that sees text it
 * already translated must not translate it again or report it as untranslated
 * (the trade pages showed the "not yet translated" notice in German). */
import test from 'node:test'
import assert from 'node:assert/strict'
import { load } from './support/dom.mjs'

const { translateSource, ensureLocaleContent, missesFor } = await load('../src/i18n/messages/index.ts')

test('O1 already-translated text is kept and never reported as a miss', async () => {
  for (const [locale, english, translated] of [['de', 'Workspace views', 'Arbeitsbereich-Ansichten'], ['de', 'Refresh account', null], ['es', 'Workspace views', null], ['fr', 'Workspace views', null]]) {
    await ensureLocaleContent(locale)
    const once = translateSource(locale, english)
    assert.notEqual(once, english, `${locale}: "${english}" has a translation`)
    if (translated) assert.equal(once, translated)
    const before = missesFor(locale).length
    assert.equal(translateSource(locale, once), once, `${locale}: translating the translation again changes nothing`)
    assert.equal(missesFor(locale).length, before, `${locale}: "${once}" was reported as untranslated`)
  }
})

test('O1 a genuinely untranslated English sentence is still reported', async () => {
  await ensureLocaleContent('de')
  const source = 'This sentence has no German translation anywhere in the dictionaries'
  assert.equal(translateSource('de', source), source)
  assert.ok(missesFor('de').includes(source))
})

test('O1 composites joined from translated parts are not reported again', async () => {
  for (const locale of ['de', 'fr', 'es']) {
    await ensureLocaleContent(locale)
    const weekly = translateSource(locale, 'Weekly'), crypto = translateSource(locale, 'Crypto'), fee = translateSource(locale, 'Evaluation fee')
    for (const composite of [`${weekly} 60% · ${crypto} 2×`, `${fee}: $80`, `Forex 100× · ${crypto} 2×`]) {
      const before = missesFor(locale).length
      assert.equal(translateSource(locale, composite), composite)
      assert.equal(missesFor(locale).length, before, `${locale}: "${composite}" was reported as untranslated`)
    }
  }
})

test('O1 a composite with an untranslated English part is still reported', async () => {
  await ensureLocaleContent('de')
  const composite = `${translateSource('de', 'Weekly')} 60% · Totally untranslated English words 80%`
  translateSource('de', composite)
  assert.ok(missesFor('de').includes(composite))
})
