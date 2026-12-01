/* Read the actual worker output, never a synthetic or checked-in event feed. */
import fs from 'node:fs'
import { normalizeCalendarSnapshot } from '../../apps/backend/economic-calendar.js'
const file = process.argv[2]
if (!file) throw Error('Pass the actual retrieval JSON path')
const raw = JSON.parse(fs.readFileSync(file, 'utf8'))
const data = normalizeCalendarSnapshot(raw)
if (data.source.name !== 'Forex Factory' || !data.events.length) throw Error('No genuine Forex Factory events')
const missing = data.events.filter(event => ['fa','ar','ru','zh-CN','es','fr','de'].some(locale => !event.titles[locale]))
const summary = {
  generatedAt: data.generatedAt, events: data.events.length,
  past: data.events.filter(event => Date.parse(event.startsAt) < Date.now()).length,
  upcoming: data.events.filter(event => Date.parse(event.startsAt) >= Date.now()).length,
  withActual: data.events.filter(event => event.actual !== null).length,
  withForecast: data.events.filter(event => event.forecast !== null).length,
  withPrevious: data.events.filter(event => event.previous !== null).length,
  translatedEvents: data.events.length - missing.length,
  untranslatedTitles: [...new Set(missing.map(event => event.title))],
  retrieval: data.retrieval, coverage: data.coverage,
}
console.log(JSON.stringify(summary, null, 2))
fs.writeFileSync(file.replace(/\.json$/, '-summary.json'), JSON.stringify(summary, null, 2) + '\n')
if (missing.length) throw Error('Real source introduced untranslated economic titles; complete the terminology dictionary')
