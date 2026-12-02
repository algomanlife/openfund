/* OPS NEW2: Rulebook §16 states the commission the engine charges. The live
 * Directus `fees` row still listed retired percentage tiers; the page now
 * renders the commission from packages/openfund-commission — the module the
 * engine charges from — in every locale, and drops any CMS paragraph or table
 * that states a commission. */
import test, { afterEach, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { load, loadPage, cleanup, mockFetch, waitFor } from './support/dom.mjs'

const { mount } = await loadPage('../src/features/rulebook/Rulebook.tsx')
const { commissionParagraph, legacyCommissionParagraph } = await load('../src/data/commissionCopy.ts')
const { COMMISSION } = await import('../../../packages/openfund-commission/index.mjs')

const STALE = 'Trading fees: 0.035% for BTC and ETH, 0.05% for other crypto, 0.012% for forex and 0.06% for any other market.'
const tr = (language_code, title, paragraphs, table) => ({ language_code, title, paragraphs, table })
const row = (section_key, en, fa, table) => ({ section_key, review_status: 'final', translations: [tr('en', en.title, en.paragraphs, table?.en), tr('fa', fa.title, fa.paragraphs, table?.fa)] })
const rules = [
  row('overview', { title: 'Overview', paragraphs: ['The rulebook describes the challenge.'] }, { title: 'مرور', paragraphs: ['رول‌بوک چلنج را شرح می‌دهد.'] }),
  row('fees', { title: 'Fees and costs', paragraphs: ['Each challenge carries a one-time evaluation fee.', STALE] },
    { title: 'کارمزد و هزینه‌ها', paragraphs: ['هر چلنج هزینهٔ ارزیابی یک‌باره دارد.', 'کارمزد: ۰٫۰۳۵٪ برای BTC و ETH.'] },
    { en: { caption: 'Commission tiers', columns: ['Market', 'Fee'], rows: [['BTC/ETH', '0.035%']] },
      fa: { caption: 'پله‌های کمیسیون', columns: ['بازار', 'کارمزد'], rows: [['BTC/ETH', '۰٫۰۳۵٪']] } }),
]
beforeEach(() => { mockFetch([[/\/items\/trading_rules/, { body: { data: rules } }], [/./, { status: 503, body: {} }]]) })
afterEach(cleanup)

const fees = async locale => {
  const view = await mount(`/${locale}/rulebook`, '/:locale/rulebook')
  await waitFor(() => view.container.querySelector('#fees p'))
  return view.container.querySelector('#fees')
}

test('the fee section states the engine schedule in every locale and drops stale CMS commission text', async () => {
  for (const locale of ['en', 'fa', 'ar', 'ru', 'zh-CN', 'es', 'fr', 'de']) {
    const section = await fees(locale)
    const paragraphs = [...section.querySelectorAll('p')].map(p => p.textContent)
    assert.ok(paragraphs.includes(commissionParagraph[locale]), `${locale}: engine commission paragraph`)
    assert.ok(paragraphs.includes(legacyCommissionParagraph[locale]), `${locale}: frozen-terms paragraph`)
    assert.ok(!section.textContent.includes(STALE) && !section.textContent.includes('۰٫۰۳۵٪ برای'), `${locale}: stale CMS commission paragraph`)
    assert.equal(section.querySelector('table'), null, `${locale}: stale CMS commission table`)
    if (locale === 'en') assert.ok(paragraphs.includes('Each challenge carries a one-time evaluation fee.'), 'CMS challenge-fee paragraph kept')
    await cleanup()
  }
})

test('every figure in the English statement comes from the shared schedule', () => {
  const en = commissionParagraph.en
  for (const usd of [COMMISSION.perLotUsd.standard, COMMISSION.perLotUsd.instant]) assert.match(en, new RegExp(`\\$${usd} per lot`))
  assert.match(en, new RegExp(`× ${COMMISSION.cryptoNotionalPct.replace('.', '\\.')}%`))
  assert.match(en, new RegExp(`${COMMISSION.fallbackPct.other.replace('.', '\\.')}% of the position's notional`))
  assert.match(en, /when a position opens and again when it closes/)
  for (const v of Object.values(COMMISSION.fallbackPct)) assert.match(legacyCommissionParagraph.en, new RegExp(`${v.replace('.', '\\.')}%`))
})

test('the engine charges from the shared schedule and holds no commission literal of its own', () => {
  for (const file of ['fp-policy.js', 'trading-math.js']) {
    const src = readFileSync(new URL(`../../backend/${file}`, import.meta.url), 'utf8')
    assert.match(src, /packages\/openfund-commission\/index\.mjs/, `${file} imports the schedule`)
    assert.doesNotMatch(src, /'0\.0004'|'0\.035'|'0\.012'|'0\.06'|\? 7 : 5/, `${file} keeps a commission literal`)
  }
})
