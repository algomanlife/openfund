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
 * Semantics (ADR 0079): the automatic Forex Factory retrieval is the only
 * rule-calendar source. Paid plans sell while that feed is fresh (last
 * retrieval within NEWS_CALENDAR_MAX_AGE_MINUTES, default 1440, ADR 0089); enforcement
 * uses the coverage the retrieval proved. This reports today's coverage and
 * the last retrieval age (no 7-day horizon).
 *
 * Prints one JSON report. Exit status: 0 when every paid plan is available and
 * the feed is fresh, 2 when not, 1 on an error. */
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..')
const { ConductService, RULE_SOURCE, NEWS_CALENDAR_MAX_AGE_MINUTES } = await import(path.join(root, 'apps/backend/conduct.js'))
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

const now = Date.now()
const maxAgeMinutes = Number(process.env.NEWS_CALENDAR_MAX_AGE_MINUTES) || NEWS_CALENDAR_MAX_AGE_MINUTES
const dayStart = Math.floor(now / 86_400_000) * 86_400_000, dayEnd = dayStart + 86_400_000
const report = { checkedAt: new Date(now).toISOString(), mode: useDb ? 'database (read only)' : `public ${urlArg}`, source: RULE_SOURCE, maxAgeMinutes }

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
    const calendar = await get(`/api/calendar/events?from=${day(now - 86_400_000)}&to=${day(now + 86_400_000)}`)
    report.plans = (plans.body?.plans ?? []).filter(p => !p.free).map(p => ({ slug: p.slug, available: p.available, reasons: p.unavailableReasons }))
    report.calendar = { httpStatus: calendar.status, state: calendar.body?.state ?? null, lastSuccessfulAt: calendar.body?.lastSuccessfulAt ?? null,
      informationalCoverage: calendar.body?.coverage ?? null }
    report.retrieval = describe(calendar.body?.retrieval)
    report.ruleCoverage = 'not public: the rule coverage window is read with --db; plan availability above is computed from it by the server'
    const last = Date.parse(calendar.body?.lastSuccessfulAt ?? '')
    report.lastRetrievalAgeMinutes = Number.isFinite(last) ? Math.round((now - last) / 60_000) : null
    report.todayCovered = null /* the rule coverage is read with --db */
    report.feedFresh = report.plans.length > 0 && report.plans.every(p => p.available) ? true : null
  } else {
    const pg = createRequire(path.join(root, 'apps/backend/package.json'))('pg')
    const client = new pg.Client({ connectionString: process.env.DATABASE_URL })
    await client.connect()
    try {
      await client.query('BEGIN TRANSACTION READ ONLY')
      const coverage = (await client.query(
        `SELECT source, covers_from, covers_to, event_count, actor, imported_at FROM economic_calendar_coverage
          WHERE source = $1 AND covers_to >= now() - interval '1 day' ORDER BY covers_to DESC, imported_at DESC LIMIT 10`, [RULE_SOURCE])).rows
      const last = (await client.query(`SELECT max(imported_at) AS last FROM economic_calendar_coverage WHERE source = $1`, [RULE_SOURCE])).rows[0]?.last
      report.ruleCoverage = coverage.map(c => ({ source: c.source, from: c.covers_from, to: c.covers_to, events: c.event_count, actor: c.actor, recordedAt: c.imported_at }))
      /* today's UTC day: the part the retrieval proved (weekends and quiet days may be partial) */
      const today = coverage.filter(c => new Date(c.covers_from).getTime() < dayEnd && new Date(c.covers_to).getTime() > dayStart)
      report.todayCovered = today.some(c => new Date(c.covers_from).getTime() <= now && new Date(c.covers_to).getTime() >= now)
      report.coveredUntil = coverage.length ? new Date(Math.max(...coverage.map(c => new Date(c.covers_to).getTime()))).toISOString() : null
      report.lastRetrievalAt = last ? new Date(last).toISOString() : null
      report.lastRetrievalAgeMinutes = last ? Math.round((now - new Date(last).getTime()) / 60_000) : null
      report.feedFresh = report.lastRetrievalAgeMinutes != null && report.lastRetrievalAgeMinutes <= maxAgeMinutes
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
    ...(report.feedFresh === false ? [`${report.lastRetrievalAgeMinutes == null ? 'No automatic retrieval is recorded' : `The last automatic retrieval is ${report.lastRetrievalAgeMinutes} minutes old`} (limit ${maxAgeMinutes} minutes); news-rule plans are not sold until the refresh succeeds.`] : []),
    ...(report.todayCovered === false ? ['No proven coverage at this moment: news rules refuse/mark unverified until the next retrieval proves it (expected on weekends).'] : []),
  ]
  report.ok = report.plans.length > 0 && report.plans.every(p => p.available) && report.feedFresh !== false
  console.log(JSON.stringify(report, null, 2))
  process.exit(report.ok ? 0 : 2)
} catch (error) {
  console.error(JSON.stringify({ ok: false, error: String(error?.message || error) }))
  process.exit(1)
}
