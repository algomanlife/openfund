#!/usr/bin/env node
/* Read-only check that the news-rule calendar keeps the paid plans available
 * (FIX9). It never writes, never retries a refused page, never solves a
 * challenge and never sends cookies.
 *
 *   node scripts/ops/news-coverage-check.mjs --url https://openfi.cloud
 *     public reads only: GET /purchases/plans and GET /api/calendar/events
 *   DATABASE_URL=postgres://… node scripts/ops/news-coverage-check.mjs --db
 *     one READ ONLY transaction: coverage rows, the stored retrieval report and
 *     each paid plan's sales blockers
 *
 * Prints one JSON report. Exit status: 0 when every paid plan is available and
 * the coverage reaches COVERAGE_AHEAD_DAYS ahead, 2 when not, 1 on an error. */
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..')
const { COVERAGE_AHEAD_DAYS, ConductService } = await import(path.join(root, 'apps/backend/conduct.js'))
const args = process.argv.slice(2)
const urlArg = args.includes('--url') ? args[args.indexOf('--url') + 1] : null
const useDb = args.includes('--db')
if (!urlArg === !useDb) { console.error('Use exactly one of --url <origin> or --db'); process.exit(1) }

/* a page Forex Factory refused, or a source that answered nothing usable */
const REFUSED = new Set([401, 403, 429])
const describe = retrieval => (retrieval ?? []).map(r => ({
  source: r.source, status: r.status ?? null, events: r.events ?? null, reason: r.reason ?? null,
  refused: REFUSED.has(r.status) || /access_restricted|upstream_http_4|challenge|blocked|forbidden/i.test(r.reason ?? ''),
  html: /forexfactory\.com\/calendar/.test(r.source ?? ''),
}))

const now = Date.now(), ahead = now + COVERAGE_AHEAD_DAYS * 86_400_000
const report = { checkedAt: new Date(now).toISOString(), mode: useDb ? 'database (read only)' : `public ${urlArg}`, coverageAheadDays: COVERAGE_AHEAD_DAYS }

try {
  if (urlArg) {
    const origin = new URL(urlArg)
    if (origin.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(origin.hostname)) throw Error('Use an https origin or a loopback test server')
    const get = async p => {
      const r = await fetch(new URL(p, origin), { redirect: 'error', signal: AbortSignal.timeout(15_000), headers: { Accept: 'application/json' } })
      return { status: r.status, body: await r.json().catch(() => null) }
    }
    const plans = await get('/purchases/plans')
    const day = d => new Date(d).toISOString().slice(0, 10)
    const calendar = await get(`/api/calendar/events?from=${day(now - 86_400_000)}&to=${day(ahead + 86_400_000)}`)
    report.plans = (plans.body?.plans ?? []).filter(p => !p.free).map(p => ({ slug: p.slug, available: p.available, reasons: p.unavailableReasons }))
    report.calendar = { httpStatus: calendar.status, state: calendar.body?.state ?? null, lastSuccessfulAt: calendar.body?.lastSuccessfulAt ?? null,
      informationalCoverage: calendar.body?.coverage ?? null }
    report.retrieval = describe(calendar.body?.retrieval)
    report.ruleCoverage = 'not public: the rule coverage window is read with --db; plan availability above is computed from it by the server'
    report.reachesAhead = report.plans.length > 0 && report.plans.every(p => p.available) ? true : null
  } else {
    const pg = createRequire(path.join(root, 'apps/backend/package.json'))('pg')
    const client = new pg.Client({ connectionString: process.env.DATABASE_URL })
    await client.connect()
    try {
      await client.query('BEGIN TRANSACTION READ ONLY')
      const coverage = (await client.query(
        `SELECT source, covers_from, covers_to, event_count, actor, imported_at FROM economic_calendar_coverage
          WHERE covers_to >= now() - interval '1 day' ORDER BY covers_to DESC, imported_at DESC LIMIT 10`)).rows
      const covering = coverage.filter(c => new Date(c.covers_from).getTime() <= now - 3_600_000)
      const furthest = covering.reduce((m, c) => Math.max(m, new Date(c.covers_to).getTime()), 0)
      report.ruleCoverage = coverage.map(c => ({ source: c.source, from: c.covers_from, to: c.covers_to, events: c.event_count, actor: c.actor, recordedAt: c.imported_at }))
      report.coveredUntil = furthest ? new Date(furthest).toISOString() : null
      report.reachesAhead = furthest >= ahead
      const cache = (await client.query(`SELECT payload, fetched_at FROM informational_calendar_cache ORDER BY fetched_at DESC LIMIT 1`)).rows[0]
      report.lastRetrieval = cache ? { storedAt: cache.fetched_at, generatedAt: cache.payload?.generatedAt ?? null, requested: cache.payload?.coverage ?? null } : null
      report.retrieval = describe(cache?.payload?.retrieval)
      const conduct = new ConductService(client)
      const plans = (await client.query(`SELECT slug, configuration FROM challenge_plans WHERE status='active' ORDER BY slug`)).rows.filter(p => !p.configuration?.free)
      report.plans = []
      for (const p of plans) { const reasons = await conduct.salesBlockers(p.configuration, client); report.plans.push({ slug: p.slug, available: reasons.length === 0, reasons }) }
      await client.query('ROLLBACK')
    } finally { await client.end() }
  }
  const refused = report.retrieval.filter(r => r.refused)
  report.htmlRefused = refused.some(r => r.html)
  report.notes = [
    ...refused.map(r => `REFUSED: ${r.source} answered ${r.status ?? r.reason}. Not retried, no challenge solved, no cookies sent.`),
    ...(report.retrieval.length ? [] : ['No retrieval report is stored yet.']),
    ...(report.reachesAhead === false ? [`Coverage ends ${report.coveredUntil ?? 'nowhere'}; it must reach ${new Date(ahead).toISOString()} for news-rule plans to be sold.`] : []),
  ]
  report.ok = report.plans.length > 0 && report.plans.every(p => p.available) && report.reachesAhead !== false
  console.log(JSON.stringify(report, null, 2))
  process.exit(report.ok ? 0 : 2)
} catch (error) {
  console.error(JSON.stringify({ ok: false, error: String(error?.message || error) }))
  process.exit(1)
}
