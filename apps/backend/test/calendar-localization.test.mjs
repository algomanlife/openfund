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
