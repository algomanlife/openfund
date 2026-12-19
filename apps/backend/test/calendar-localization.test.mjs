import test from 'node:test'
import assert from 'node:assert/strict'
import { calendarTitleTranslations } from '../calendar-localization.js'
import { normalizeCalendarEvent } from '../economic-calendar.js'

test('economic title translations cover seven added locales without rewriting original values or proper names', () => {
  const title = 'German Prelim CPI m/m'
  const translated = calendarTitleTranslations(title)
  assert.deepEqual(Object.keys(translated), ['fa','ar','ru','zh-CN','es','fr','de'])
  for (const value of Object.values(translated)) {
    assert.notEqual(value, title)
    assert.ok(value.includes('(m/m)'))
  }
  assert.match(translated.fa, /شاخص قیمت مصرف‌کننده/)
  const speech = calendarTitleTranslations('ECB President Lagarde Speaks')
  assert.ok(Object.values(speech).every(value => value.includes('Lagarde') && value.includes('ECB')))
  const flash = calendarTitleTranslations('Core CPI Flash Estimate y/y')
  assert.match(flash.fa, /برآورد اولیه/)
  const election = calendarTitleTranslations('Spanish Parliamentary Election')
  assert.equal(Object.keys(election).length, 7)
  assert.match(election.fa, /انتخابات پارلمانی/)
  assert.match(election.es, /Elecciones parlamentarias/)
})
test('editor-provided event translations override terminology; unknown text remains explicit original', () => {
  const event = normalizeCalendarEvent({ startsAt: '2035-03-01T00:00:00Z', currency: 'USD', title: 'CPI m/m',
    actual: '0', forecast: '2.10%', previous: '-1K', titles: { fa: 'عنوان بازبینی‌شده' } }, { name: 'Synthetic only' })
  assert.equal(event.title, 'CPI m/m')
  assert.equal(event.titles.fa, 'عنوان بازبینی‌شده')
  assert.ok(event.titles.de.includes('Verbraucherpreisindex'))
  assert.deepEqual([event.actual, event.forecast, event.previous], ['0', '2.10%', '-1K'])
  assert.deepEqual(calendarTitleTranslations('Unrecognized synthetic indicator'), {})
})
test('observed historical title forms translate across every supported added locale', () => {
  for (const title of ['BOJ Core CPI y/y', 'German ifo Business Climate', 'S&P/CS Composite-20 HPI y/y',
    'RBA Deputy Gov Hauser Speaks', 'Gov Council Member Gravelle Speaks', 'President Trump Speaks',
    'Treasury Sec Bessent Speaks',
    'Revised UoM Inflation Expectations', 'German 30-y Bond Auction', '5-y Loan Prime Rate',
    'Index of Services 3m/3m', 'Fixed Asset Investment ytd/y', 'Trimmed Mean CPI m/m', 'SNB Quarterly Bulletin']) {
    const translations = calendarTitleTranslations(title)
    assert.equal(Object.keys(translations).length, 7, title)
    assert.ok(Object.values(translations).every(v => v.trim() && v !== title), title)
  }
  assert.match(calendarTitleTranslations('RBA Deputy Gov Hauser Speaks').fa, /Hauser/)
  assert.match(calendarTitleTranslations('Treasury Sec Bessent Speaks').fa, /وزیر خزانه‌داری · Bessent/)
  assert.match(calendarTitleTranslations('BOJ Core CPI y/y').fa, /BOJ/)
})

test('titles first seen in the 2026-12-06 Forex Factory week are covered in every locale', () => {
  for (const title of ['ECB President-Designate Hernandez de Cos Speaks', 'Italian Bank Holiday', 'Eurogroup Meetings', 'ECOFIN Meetings']) {
    const translations = calendarTitleTranslations(title)
    assert.deepEqual(Object.keys(translations).sort(), ['ar', 'de', 'es', 'fa', 'fr', 'ru', 'zh-CN'], title)
    assert.ok(Object.values(translations).every(v => v.trim() && v !== title), title)
  }
  assert.match(calendarTitleTranslations('ECB President-Designate Hernandez de Cos Speaks').fa, /Hernandez de Cos/)
  assert.doesNotMatch(calendarTitleTranslations('ECB President Lagarde Speaks').de, /Designiert/)
})

test('titles first seen in the 2026-12-16 Forex Factory week are covered in every locale', () => {
  for (const title of ['G20 Meetings', 'EU Economic Summit', 'BOE Inflation Letter']) {
    const translations = calendarTitleTranslations(title)
    assert.deepEqual(Object.keys(translations).sort(), ['ar', 'de', 'es', 'fa', 'fr', 'ru', 'zh-CN'], title)
    assert.ok(Object.values(translations).every(v => v.trim() && v !== title), title)
  }
  assert.equal(calendarTitleTranslations('G20 Meetings').de, 'G20 · Sitzungen')
  assert.equal(calendarTitleTranslations('EU Economic Summit').fr, 'EU · Sommet économique')
  assert.equal(calendarTitleTranslations('BOE Inflation Letter').fa, 'BOE · نامه تورمی')
})
