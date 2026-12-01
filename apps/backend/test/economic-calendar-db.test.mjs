/* Isolated PostgreSQL contract; never accepts a nonlocal or production URL. */
import test from 'node:test'
import assert from 'node:assert/strict'
import pg from 'pg'
import { randomUUID } from 'node:crypto'
import { InformationalCalendar } from '../economic-calendar.js'

const raw = process.env.DATABASE_URL
const url = raw ? new URL(raw) : null
if (!url || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) || !/_(test|ci)$/.test(url.pathname))
  throw Error('Calendar integration requires a loopback *_test or *_ci DATABASE_URL')

test('persistent cache survives a new service instance, serializes updates and never grants conduct coverage', async () => {
  const pool = new pg.Pool({ connectionString: raw })
  const provider = 'https://example.test/' + randomUUID()
  const now = Date.now(), from = new Date(now - 3600000).toISOString(), to = new Date(now + 3600000).toISOString()
  const feed = { version: 1, source: { name: 'synthetic-postgres-fixture', url: 'https://example.test/calendar' },
    generatedAt: new Date(now).toISOString(), coverage: { from, to, complete: true },
    events: [{ externalId: 'synthetic', startsAt: new Date(now).toISOString(), currency: 'USD', title: 'Synthetic only', impact: 'high', actual: '0' }] }
  const opts = { pool, url: provider, now: () => now,
    fetch: async () => new Response(JSON.stringify(feed), { headers: { 'content-type': 'application/json' } }) }
  const service = new InformationalCalendar(opts)
  try {
    await Promise.all([service.events({ from, to }), new InformationalCalendar(opts).events({ from, to })])
    const restored = new InformationalCalendar({ ...opts, fetch() { assert.fail('fresh stored observation should be used') } })
    const result = await restored.events({ from, to })
    assert.equal(result.state, 'ready')
    assert.equal(result.events.length, 1)
    assert.equal(result.events[0].actual, '0')
    assert.equal(result.coverage.verifiedForTrading, false)
    assert.equal((await pool.query('SELECT count(*)::int AS n FROM informational_calendar_cache WHERE provider_key=$1', [service.key])).rows[0].n, 1)
    assert.equal((await pool.query("SELECT count(*)::int AS n FROM economic_calendar_coverage WHERE source=$1", [feed.source.name])).rows[0].n, 0)
    assert.equal((await pool.query("SELECT count(*)::int AS n FROM economic_events WHERE source=$1", [feed.source.name])).rows[0].n, 0)
  } finally {
    await pool.query('DELETE FROM informational_calendar_cache WHERE provider_key=$1', [service.key])
    await pool.end()
  }
})
