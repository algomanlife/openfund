/* Synthetic offline observations only. These fixtures establish no provider,
   commercial calendar coverage, production readiness or live functionality. */
import test from 'node:test'
import assert from 'node:assert/strict'
import { calendarInstant, calendarFilters, calendarProviderUrl, normalizeCalendarEvent, normalizeCalendarSnapshot,
  mergeCalendarSnapshots, InformationalCalendar, informationalCalendarRoutes } from '../economic-calendar.js'

const NOW = Date.parse('2035-03-01T00:00:00Z')
const range = { from: '2035-03-01T00:00:00Z', to: '2035-04-01T00:00:00Z' }
const row = extra => ({ external_id: 'synthetic-cpi', datetime_utc: '2035-03-05T12:30:00+00:00', currency: 'USD',
  event: 'Synthetic CPI', impact: 'High Impact Expected', actual: '', forecast: '2.10%', previous: '2.00%', ...extra })
const feed = extra => ({ version: 1, source: { name: 'synthetic-fixture', url: 'https://example.test/calendar' },
  generatedAt: new Date(NOW).toISOString(), coverage: { ...range, complete: true }, events: [row()], ...extra })
const response = data => new Response(JSON.stringify(data), { headers: { 'content-type': 'application/json' } })
function database(initial = null) {
  let stored = initial
  const queries = []
  const query = async (sql, params) => {
    queries.push(sql)
    if (sql.includes('SELECT payload')) return { rows: stored ? [structuredClone(stored)] : [] }
    if (sql.startsWith('INSERT INTO informational_calendar_cache')) {
      stored = { payload: JSON.parse(params[1]), fetched_at: params[2] }
      return { rows: [], rowCount: 1 }
    }
    if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql) || sql.includes('pg_advisory_xact_lock')) return { rows: [] }
    throw Error('unexpected database operation')
  }
  return { query, queries, connect: async () => ({ query, release() {} }), stored: () => structuredClone(stored) }
}

test('timestamps require an explicit offset and reject nonexistent dates and invalid clocks', () => {
  assert.equal(calendarInstant('2035-03-05T08:30:00-04:00'), '2035-03-05T12:30:00.000Z')
  for (const bad of ['2035-03-05T12:30:00', '2035-02-30T12:30:00Z', '2035-03-05T24:00:00Z', '2035-13-01T00:00:00Z', '', null])
    assert.throws(() => calendarInstant(bad), /calendar_invalid_time/, String(bad))
})

test('provider origins are credential-free HTTPS; local HTTP is development-only', () => {
  assert.equal(calendarProviderUrl(null), null)
  assert.equal(calendarProviderUrl('http://127.0.0.1:9000/events'), 'http://127.0.0.1:9000/events')
  for (const bad of ['https://u:password@example.test/feed', 'https://example.test/#x', 'http://external.test/feed', 'file:///tmp/feed'])
    assert.throws(() => calendarProviderUrl(bad), /calendar_invalid_provider_url/)
  assert.throws(() => calendarProviderUrl('http://localhost/feed', true), /calendar_invalid_provider_url/)
})

test('normalization preserves zero and original economic values without floating-point conversion', () => {
  const event = normalizeCalendarEvent(row({ actual: 0, previous: '-1.20M', forecast: '2,345K' }), feed().source)
  assert.equal(event.actual, '0')
  assert.equal(event.previous, '-1.20M')
  assert.equal(event.forecast, '2,345K')
  assert.equal(event.impact, 'high')
  assert.equal(event.originalImpact, 'High Impact Expected')
  assert.equal(event.startsAt, '2035-03-05T12:30:00.000Z')
})

test('stable external identity survives rescheduling; fallback identity normalizes equivalent offsets', () => {
  const source = feed().source
  assert.equal(normalizeCalendarEvent(row(), source).id, normalizeCalendarEvent(row({ datetime_utc: '2035-03-06T12:30:00Z' }), source).id)
  assert.equal(normalizeCalendarEvent(row({ external_id: null }), source).id,
    normalizeCalendarEvent(row({ external_id: null, datetime_utc: '2035-03-05T08:30:00-04:00' }), source).id)
})

test('duplicate observations update actual, forecast and previous; history outside a new window remains', () => {
  const first = normalizeCalendarSnapshot(feed({ events: [row(), row({ actual: '2.20%', previous: '1.90%' })] }), NOW)
  assert.equal(first.events.length, 1)
  assert.equal(first.events[0].actual, '2.20%')
  const incoming = normalizeCalendarSnapshot(feed({ coverage: { from: '2035-03-10T00:00:00Z', to: range.to, complete: true },
    events: [row({ external_id: 'another', datetime_utc: '2035-03-15T12:30:00Z' })] }), NOW)
  const merged = mergeCalendarSnapshots(first, incoming, NOW)
  assert.equal(merged.events.length, 2)
  assert.deepEqual(merged.coverage, incoming.coverage, 'do not invent complete union coverage')
  const update = normalizeCalendarSnapshot(feed({ events: [row({ actual: '2.30%', forecast: '2.25%', previous: '2.00%' })] }), NOW)
  const changed = mergeCalendarSnapshots(first, update, NOW)
  assert.equal(changed.events[0].actual, '2.30%')
  assert.equal(changed.events[0].forecast, '2.25%')
})

test('bad attribution, future snapshots and out-of-window rows are refused as a whole', () => {
  assert.throws(() => normalizeCalendarSnapshot(feed({ source: {} }), NOW), /missing_attribution/)
  assert.throws(() => normalizeCalendarSnapshot(feed({ generatedAt: '2036-01-01T00:00:00Z' }), NOW), /future_snapshot/)
  assert.throws(() => normalizeCalendarSnapshot(feed({ events: [row({ datetime_utc: '2035-05-01T00:00:00Z' })] }), NOW), /outside_coverage/)
  assert.throws(() => normalizeCalendarSnapshot(feed({ events: [row({ currency: 'US' })] }), NOW), /invalid_event/)
})

test('filters are bounded and validate locale, impact and currency without SQL interpolation', () => {
  const filter = calendarFilters({ ...range, currency: 'USD,EUR,USD', impact: 'high,low', locale: 'fa' }, NOW)
  assert.deepEqual(filter.currencies, ['USD', 'EUR'])
  for (const query of [{ currency: "USD'); DROP TABLE x" }, { impact: 'critical' }, { locale: 'xx' }, { from: range.to, to: range.from }, { from: range.from, to: '2036-04-01T00:00:00Z' }])
    assert.throws(() => calendarFilters(query, NOW), /calendar_invalid/)
})

test('disabled default never requests a provider or opens the database', async () => {
  const service = new InformationalCalendar({ pool: { query() { assert.fail('database accessed') } }, now: () => NOW, fetch() { assert.fail('provider accessed') } })
  const result = await service.events(range)
  assert.equal(result.state, 'unavailable')
  assert.equal(result.coverage, null)
  assert.deepEqual(result.events, [])
})

test('concurrent requests share one fetch; a process restart restores genuine cached observations', async () => {
  const pool = database()
  let calls = 0
  const settings = { pool, url: 'https://example.test/feed', now: () => NOW,
    fetch: async () => { calls++; return response(feed()) } }
  const service = new InformationalCalendar(settings)
  const results = await Promise.all(Array.from({ length: 20 }, () => service.events(range)))
  assert.equal(calls, 1)
  assert.ok(results.every(r => r.state === 'ready' && r.events.length === 1 && r.coverage.verifiedForTrading === false))
  const restarted = new InformationalCalendar({ ...settings, fetch() { assert.fail('fresh persistent cache should be restored') } })
  const result = await restarted.events(range)
  assert.equal(result.events[0].title, 'Synthetic CPI')
  assert.equal(result.source.url, 'https://example.test/calendar')
  assert.ok(pool.queries.every(sql => !/economic_events|economic_calendar_coverage/.test(sql)), 'informational cache never reads or changes commercial coverage')
})

test('provider failure retains stale data, reports age and bounds retries across callers', async () => {
  let clock = NOW, calls = 0
  const pool = database()
  const service = new InformationalCalendar({ pool, url: 'https://example.test/feed', now: () => clock,
    fetch: async () => { calls++; return calls === 1 ? response(feed()) : new Response('', { status: 503 }) } })
  await service.events(range)
  clock += 600_000
  const stale = await service.events(range)
  assert.equal(stale.state, 'stale')
  assert.equal(stale.events.length, 1)
  assert.equal(stale.ageMs, 600_000)
  assert.equal(calls, 3, 'one initial call, then at most two attempts')
  await service.events(range)
  assert.equal(calls, 3, 'a failure cannot start an unbounded caller retry storm')
})

test('403 verification responses stop immediately and never produce event or coverage claims', async () => {
  let calls = 0
  const service = new InformationalCalendar({ pool: database(), url: 'https://example.test/feed', now: () => NOW,
    fetch: async (_, options) => { calls++; assert.equal(options.redirect, 'error'); return new Response('CAPTCHA', { status: 403 }) } })
  const result = await service.events(range)
  assert.equal(calls, 1)
  assert.equal(result.state, 'unavailable')
  assert.equal(result.coverage, null)
})

test('HTML challenges and oversized provider bodies are refused without poisoning the cache', async () => {
  for (const make of [() => new Response('<html>verification</html>', { headers: { 'content-type': 'text/html' } }),
    () => new Response('x'.repeat(2 * 1024 * 1024 + 1), { headers: { 'content-type': 'application/json' } })]) {
    const pool = database()
    const service = new InformationalCalendar({ pool, url: 'https://example.test/feed', now: () => NOW, fetch: async () => make() })
    assert.equal((await service.events(range)).state, 'unavailable')
    assert.equal(pool.stored(), null)
  }
})

test('frozen feed timestamps remain stale after a successful fetch', async () => {
  const service = new InformationalCalendar({ pool: database(), url: 'https://example.test/feed', now: () => NOW + 600_000, fetch: async () => response(feed()) })
  assert.equal((await service.events(range)).state, 'stale')
})

test('readiness diagnostics distinguish cold start, pending refresh, success and outage without credentials', async () => {
  let clock = NOW, release, available = true
  const service = new InformationalCalendar({ pool: database(), url: 'https://example.test/private-feed?key=synthetic-secret', now: () => clock,
    fetch: async () => {
      if (!available) return new Response('', { status: 503 })
      await new Promise(resolve => { release = resolve })
      return response(feed())
    } })
  assert.equal(service.health().state, 'unavailable')
  const pending = service.events(range)
  while (!release) await new Promise(resolve => setImmediate(resolve))
  assert.equal(service.health().pending, true)
  release(); await pending
  assert.equal(service.health().state, 'ready')
  assert.equal(service.health().events, 1)
  clock += 600000; available = false; await service.events(range)
  const health = service.health()
  assert.equal(health.state, 'stale')
  assert.equal(health.refreshFailed, true)
  assert.equal(health.ageMs, 600000)
  assert.equal(health.pending, false)
  assert.ok(!JSON.stringify(health).includes('synthetic-secret'))
  assert.equal(health.scope, 'informational')
})

test('readiness reports a healthy 15-minute refresh as ready between passes, stale after a missed pass', async () => {
  let clock = NOW
  const service = new InformationalCalendar({ pool: database(), url: 'https://example.test/feed', now: () => clock, fetch: async () => response(feed()) })
  await service.events(range)
  clock += 14 * 60_000
  assert.equal(service.health().state, 'ready')
  clock += 7 * 60_000
  assert.equal(service.health().state, 'stale')
})

test('approved event translations are selected while original text and numerical values remain available', async () => {
  const service = new InformationalCalendar({ pool: database(), url: 'https://example.test/feed', now: () => NOW,
    fetch: async () => response(feed({ events: [row({ titles: { fa: 'شاخص آزمایشی' }, descriptions: { fa: 'شرح آزمایشی' } })] })) })
  const result = await service.events({ ...range, locale: 'fa' })
  assert.equal(result.events[0].title, 'شاخص آزمایشی')
  assert.equal(result.events[0].originalTitle, 'Synthetic CPI')
  assert.equal(result.events[0].forecast, '2.10%')
  const untranslated = await service.events({ ...range, locale: 'de' })
  assert.equal(untranslated.events[0].titleLocale, 'original')
  assert.equal(untranslated.events[0].title, 'Synthetic CPI')
})

test('route distinguishes invalid requests, unavailable data and available informational data', async () => {
  let handler
  const Router = () => ({ get: (path, fn) => { assert.equal(path, '/events'); handler = fn } })
  informationalCalendarRoutes({ Router, service: { events: async query => { calendarFilters(query, NOW); return { state: 'unavailable', scope: 'informational' } } } })
  const invoke = async query => {
    const output = { headers: {}, status: 200, body: null }
    const res = { set: (key, value) => { output.headers[key] = value; return res }, status: code => { output.status = code; return res }, json: value => { output.body = value; return res } }
    await handler({ query }, res)
    return output
  }
  assert.equal((await invoke(range)).status, 503)
  assert.equal((await invoke({ currency: 'INVALID' })).status, 400)
  informationalCalendarRoutes({ Router, service: { events: async () => ({ state: 'ready', scope: 'informational', events: [] }) } })
  const ready = await invoke(range)
  assert.equal(ready.status, 200)
  assert.equal(ready.headers['Cache-Control'], 'no-store')
})
