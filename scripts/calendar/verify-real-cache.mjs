/* Acceptance of freshly retrieved real data on a disposable database only.
   No synthetic events, financial writes, production URL or external message. */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import { forexFactoryCalendar } from '../../apps/backend/forexfactory.js'
import { normalizeCalendarSnapshot } from '../../apps/backend/economic-calendar.js'
const requireBackend = createRequire(new URL('../../apps/backend/package.json', import.meta.url))
const { Pool } = requireBackend('pg')
const { JSDOM } = createRequire(new URL('../../package.json', import.meta.url))('jsdom')
const url = new URL(process.env.DATABASE_URL || 'about:blank')
if (!['localhost','127.0.0.1'].includes(url.hostname) || !/_ci$/.test(url.pathname)) throw Error('Real-cache acceptance requires a disposable loopback *_ci database')
const file = process.argv[2]
if (!file) throw Error('Pass freshly retrieved Forex Factory JSON')
const raw = fs.readFileSync(file, 'utf8'), data = normalizeCalendarSnapshot(JSON.parse(raw))
assert.equal(data.source.name, 'Forex Factory')
assert.ok(data.events.some(e => e.actual !== null), 'Actual observations must be genuinely retrieved for full acceptance')
const pool = new Pool({ connectionString: url.href })
const unchanged = async () => (await pool.query(`SELECT
  (SELECT count(*) FROM economic_events)::text AS news,
  (SELECT count(*) FROM economic_calendar_coverage)::text AS coverage,
  (SELECT count(*) FROM payment_transactions)::text AS payments`)).rows[0]
const locales = ['en','fa','ar','ru','zh-CN','es','fr','de']
let calendar
try {
  const before = await unchanged()
  let executions = 0
  calendar = forexFactoryCalendar({ pool, execute: async () => { executions++; return { stdout: raw } } })
  const range = { from: data.coverage.from, to: data.coverage.to }
  const first = await calendar.events(range)
  assert.equal(first.state, 'ready')
  assert.equal(first.events.length, data.events.length)
  assert.equal(first.coverage.verifiedForTrading, false)
  assert.equal(executions, 1)
  const restored = forexFactoryCalendar({ pool, execute() { assert.fail('Restart must restore the persisted fresh actual observations') } })
  const source = fs.readFileSync(new URL('../../apps/web-react/public/legacy/economic-calendar.js', import.meta.url), 'utf8')
  for (const locale of locales) {
    const response = await restored.events({ ...range, locale })
    assert.equal(response.events.length, first.events.length)
    for (let i = 0; i < response.events.length; i++) {
      const event = response.events[i], original = first.events[i]
      assert.equal(event.originalTitle, original.originalTitle)
      assert.deepEqual([event.actual,event.forecast,event.previous], [original.actual,original.forecast,original.previous])
      if (locale !== 'en') assert.equal(event.titleLocale, locale)
    }
    const dom = new JSDOM('<div id="status" role="status"></div><div id="host"></div>', { runScripts:'outside-only', url:'https://example.test/' + locale + '/prop/trade' })
    try {
      dom.window.eval(source)
      const host = dom.window.document.getElementById('host')
      const panel = dom.window.OpenfundCalendar.mount(host, dom.window.document.getElementById('status'), {
        locale, fetch: async () => ({ ok:true, json:async () => response }), now:() => new Date(data.generatedAt),
      })
      await panel.load()
      assert.equal(host.querySelectorAll('tbody tr').length, response.events.length)
      assert.ok(host.textContent.includes('Forex Factory'))
      assert.ok(host.textContent.includes(response.events[0].title))
      assert.equal(host.querySelector('img'), null)
      panel.destroy()
    } finally { dom.window.close() }
  }
  restored.stop()
  assert.deepEqual(await unchanged(), before, 'Informational acceptance must not write financial or verified-news coverage tables')
  const evidence = { generatedAt:new Date().toISOString(), source:data.source, events:first.events.length,
    actualObservations:first.events.filter(e => e.actual !== null).length, locales,
    persistentRestartVerified:true, terminalDOMVerified:true, numericalValuesPreserved:true,
    verifiedForTrading:false, financialAndCoverageTablesUnchanged:true }
  fs.writeFileSync(file.replace(/\.json$/, '-cache-acceptance.json'), JSON.stringify(evidence,null,2) + '\n')
  console.log(JSON.stringify(evidence,null,2))
} finally { calendar?.stop(); await pool.end() }
