import test from 'node:test'
import assert from 'node:assert/strict'
import { forexFactoryCalendar, startForexFactoryRefresh } from '../forexfactory.js'
const now = Date.parse('2035-03-01T00:00:00Z')
test('actual scraper runs as a bounded separate process without backend credentials', async () => {
  const calendar = forexFactoryCalendar({ pool: { query: async () => ({ rows: [] }) }, now: () => now,
    execute: async (command, args, options) => {
      assert.equal(command, 'python3')
      assert.ok(args[0].endsWith('/scripts/calendar/forexfactory.py'))
      assert.deepEqual(args.slice(1), ['--from', '2035-01-30', '--to', '2035-03-15'])
      assert.equal(options.timeout, 120000)
      assert.equal(options.maxBuffer, 3 * 1024 * 1024)
      assert.equal(options.env.DATABASE_URL, undefined)
      assert.equal(options.env.ADMIN_API_TOKEN, undefined)
      return { stdout: JSON.stringify({ version: 1, source: { name: 'Forex Factory', url: 'https://www.forexfactory.com/calendar' },
        generatedAt: new Date(now).toISOString(), coverage: { from: '2035-01-30T00:00:00Z', to: '2035-03-15T00:00:00Z', complete: false },
        events: [{ title: 'Synthetic fixture', currency: 'USD', startsAt: new Date(now).toISOString(), impact: 'high' }] }) }
    } })
  calendar.persist = async data => { calendar.snapshot = data; calendar.fetchedAt = now }
  const result = await calendar.events()
  assert.equal(result.events[0].title, 'Synthetic fixture')
  assert.equal(result.coverage.verifiedForTrading, false)
  calendar.stop()
})
test('scheduled refresh starts without a visitor and stops its timer and subprocess on shutdown', async () => {
  let calls = 0, stopped = 0, cleared
  const token = { unref() {} }
  const stop = startForexFactoryRefresh({ events: async () => { calls++ }, stop() { stopped++ } },
    { setTimer(callback, interval) { assert.equal(interval, 900000); callback(); return token }, clearTimer(timer) { cleared = timer } })
  assert.equal(calls, 2)
  stop(); assert.equal(stopped, 1); assert.equal(cleared, token)
  startForexFactoryRefresh({ events() { assert.fail('disabled simulation must not contact provider') } }, { enabled: false })()
})
