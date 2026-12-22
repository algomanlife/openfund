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

test('a failed pass runs the scraper once and is retried after the cache time, not at once', async () => {
  let clock = now, runs = 0, down = true
  const calendar = forexFactoryCalendar({ pool: { query: async () => ({ rows: [] }) }, now: () => clock, log: { error() {} },
    execute: async () => {
      runs++
      if (down) throw Object.assign(new Error('Command failed'), { stderr: '{"status":429}' })
      return { stdout: JSON.stringify({ version: 1, source: { name: 'Forex Factory', url: 'https://www.forexfactory.com/calendar' },
        generatedAt: new Date(clock).toISOString(), coverage: { from: '2035-01-30T00:00:00Z', to: '2035-03-15T00:00:00Z', complete: false },
        events: [{ title: 'Synthetic fixture', currency: 'USD', startsAt: new Date(clock).toISOString(), impact: 'high' }] }) }
    } })
  calendar.persist = async data => { calendar.snapshot = data; calendar.fetchedAt = clock }
  const retries = [], cleared = []
  const stop = startForexFactoryRefresh(calendar, { setTimer: () => ({}), clearTimer() {},
    setRetry: (callback, ms) => { const token = { callback, ms }; retries.push(token); return token }, clearRetry: token => cleared.push(token) })
  const settle = () => new Promise(resolve => setImmediate(resolve))
  await settle()
  assert.equal(runs, 1, 'no second run in the same pass')
  assert.equal(retries.length, 1); assert.ok(retries[0].ms > 300_000, 'after the five-minute cache time')
  clock += retries[0].ms; retries[0].callback(); await settle()
  assert.deepEqual([runs, retries.length], [2, 2], 'still failing: one more run, one more retry')
  down = false; clock += retries[1].ms; retries[1].callback(); await settle()
  assert.deepEqual([runs, retries.length, calendar.health().refreshFailed], [3, 2, false], 'recovered: only the regular schedule remains')
  stop(); assert.deepEqual(cleared, [])
})
