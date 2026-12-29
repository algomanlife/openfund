/**
 * Trading-rule calendar from the Forex Factory retrieval (ADR 0074, ADR 0079).
 * This retrieval is the only rule-calendar source; there is no operator import.
 *
 * Every successful refresh writes the retrieved events into economic_events
 * and the window that was really retrieved into economic_calendar_coverage.
 * Those are the only tables the news rules and the sales gate read (conduct.js);
 * no rule, window or plan changes here.
 *
 *  - restricted = the source marks the event High. Medium and Low never are.
 *  - Coverage is the unbroken run of successfully retrieved windows (the
 *    public JSON export and any HTML week pages) around the retrieval time.
 *    A failed or skipped week ends it. HTML refusal leaves the export window.
 *  - A valid retrieval that proves no window around now (a weekend or quiet
 *    day past the export's last event) still records the retrieval time on
 *    the latest automatic row: sales read feed health, never coverage, and
 *    enforcement outside coverage stays conservative.
 *  - Where a week's HTML page was retrieved only its timed events count: the
 *    JSON export gives tentative and all-day entries an invented clock time.
 *  - One row per event and one coverage row per unbroken history: a repeated
 *    pass changes nothing, a revised time updates the event in place, and an
 *    event the source withdrew keeps its row but is no longer restricted.
 *    The source has no event id, so a retrieved event is matched to the stored
 *    row of the same title and currency with the nearest time. Only a row
 *    inside the retrieved run can move: a past event outside it is history.
 */
import { randomUUID } from 'node:crypto'
import { calendarInstant, normalizeCalendarEvent } from './economic-calendar.js'

export const NEWS_SOURCE = 'Forex Factory'
/* its own name in the rule tables: an operator import is never touched */
export const RULE_SOURCE = 'Forex Factory (automatic)'
const ACTOR = 'system:forexfactory-refresh'
/* a revised time stays within half a week, so a weekly release never takes over last week's row */
const MAX_MOVE = 3.5 * 86_400_000
const iso = t => new Date(t).toISOString()

const WINDOW_SOURCES = new Set(['forexfactory-html', 'forexfactory-export'])

/** The retrieved windows (export and HTML), ordered: [{ html, from, to }] in epoch ms. */
export function retrievedWindows(data) {
  return (Array.isArray(data?.windows) ? data.windows : []).slice(0, 30)
    .filter(w => WINDOW_SOURCES.has(w?.source))
    .map(w => ({ html: w.source === 'forexfactory-html', from: Date.parse(calendarInstant(w.from)), to: Date.parse(calendarInstant(w.to)) }))
    .filter(w => w.from < w.to).sort((a, b) => a.from - b.from || a.to - b.to)
}

/** The unbroken run of windows that contains `at`, or null. */
export function coverageWindow(windows, at) {
  let run = null
  for (const w of windows) {
    if (run && w.from <= run.to) run.to = Math.max(run.to, w.to)
    else {
      if (run && at >= run.from && at < run.to) break
      run = { from: w.from, to: w.to }
    }
  }
  return run && at >= run.from && at < run.to ? run : null
}

/** Rule events of one retrieval inside `run`. */
export function ruleEvents(data, windows, run) {
  const html = windows.filter(w => w.html)
  const rows = new Map()
  for (const raw of data.events) {
    const e = normalizeCalendarEvent(raw, { name: NEWS_SOURCE }), at = Date.parse(e.startsAt)
    if (at < run.from || at >= run.to || !['high', 'medium', 'low'].includes(e.impact)) continue
    if (raw.source !== 'forexfactory-html' && html.some(w => at >= w.from && at < w.to)) continue
    rows.set(e.id, { title: e.title.slice(0, 200), currency: e.currency, impact: e.impact, restricted: e.impact === 'high', startsAt: e.startsAt,
      kind: /\b(speaks|speech|testifies|press conference|hearings?)\b/i.test(e.title) ? 'speech' : 'release' })
  }
  return [...rows.values()].sort((a, b) => a.startsAt.localeCompare(b.startsAt))
}

/** Give each retrieved event the id of its stored row (nearest time first, each row once) or a new id. */
export function matchStored(events, stored) {
  const pairs = []
  events.forEach((e, i) => {
    for (const row of stored) {
      if (row.title !== e.title || row.currency !== e.currency) continue
      const distance = Math.abs(new Date(row.starts_at).getTime() - Date.parse(e.startsAt))
      if (distance <= MAX_MOVE) pairs.push({ i, id: row.external_id, distance })
    }
  })
  pairs.sort((a, b) => a.distance - b.distance || a.i - b.i)
  const ids = new Map(), used = new Set()
  for (const { i, id } of pairs) if (!ids.has(i) && !used.has(id)) { ids.set(i, id); used.add(id) }
  return events.map((e, i) => ({ ...e, externalId: ids.get(i) ?? randomUUID() }))
}

/** Apply one successful retrieval; returns what was written, or null when nothing can be proven. */
export async function applyNewsRetrieval(pool, data) {
  if (data?.source?.name !== NEWS_SOURCE || !Array.isArray(data.events)) return null
  const generatedAt = Date.parse(calendarInstant(data.generatedAt))
  if (!Number.isFinite(generatedAt)) return null
  const windows = retrievedWindows(data), run = coverageWindow(windows, generatedAt)
  const retrieved = run ? ruleEvents(data, windows, run) : []
  /* an empty calendar is never proof that nothing is scheduled: no coverage,
     only the retrieval time when the source answered with events */
  if (!run || !retrieved.length) { if (data.events.length) await recordRetrieval(pool, generatedAt); return null }
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', ['openfund:news-coverage'])
    const history = (await client.query(
      `SELECT id, covers_from, covers_to, imported_at FROM economic_calendar_coverage
        WHERE source=$1 AND actor=$2 AND covers_from <= $4 AND covers_to >= $3 ORDER BY covers_from FOR UPDATE`,
      [RULE_SOURCE, ACTOR, iso(run.from), iso(run.to)])).rows
    /* a slower process must not overwrite a newer pass */
    if (history.some(r => new Date(r.imported_at).getTime() > generatedAt)) { await client.query('ROLLBACK'); return null }
    /* a still restricted row first: it is the one the rules read */
    const events = matchStored(retrieved, (await client.query(
      `SELECT external_id, title, currency, starts_at FROM economic_events
        WHERE source=$1 AND starts_at >= $2 AND starts_at < $3 ORDER BY restricted DESC, starts_at, id`,
      [RULE_SOURCE, iso(run.from), iso(run.to)])).rows)
    await client.query(
      `INSERT INTO economic_events AS e (source, external_id, title, currency, kind, impact, restricted, starts_at)
       SELECT $1, x.* FROM jsonb_to_recordset($2::jsonb) AS x("externalId" text, title text, currency text, kind text, impact text, restricted boolean, "startsAt" timestamptz)
       ON CONFLICT (source, external_id) DO UPDATE SET title=EXCLUDED.title, currency=EXCLUDED.currency, kind=EXCLUDED.kind,
         impact=EXCLUDED.impact, restricted=EXCLUDED.restricted, starts_at=EXCLUDED.starts_at, imported_at=now()
       WHERE (e.kind, e.impact, e.restricted, e.starts_at) IS DISTINCT FROM (EXCLUDED.kind, EXCLUDED.impact, EXCLUDED.restricted, EXCLUDED.starts_at)`,
      [RULE_SOURCE, JSON.stringify(events)])
    const withdrawn = (await client.query(
      `UPDATE economic_events SET restricted=false, imported_at=now()
        WHERE source=$1 AND restricted AND starts_at >= $2 AND starts_at < $3 AND NOT external_id = ANY($4)`,
      [RULE_SOURCE, iso(run.from), iso(run.to), events.map(e => e.externalId)])).rowCount
    /* earlier passes keep their proven past; the end is always this pass's */
    const from = Math.min(run.from, ...history.map(r => new Date(r.covers_from).getTime()))
    const total = (await client.query('SELECT count(*)::int AS n FROM economic_events WHERE source=$1 AND starts_at >= $2 AND starts_at < $3',
      [RULE_SOURCE, iso(from), iso(run.to)])).rows[0].n
    if (history.length) {
      await client.query('UPDATE economic_calendar_coverage SET covers_from=$2, covers_to=$3, event_count=$4, imported_at=$5 WHERE id=$1',
        [history[0].id, iso(from), iso(run.to), total, iso(generatedAt)])
      await client.query('DELETE FROM economic_calendar_coverage WHERE id = ANY($1)', [history.slice(1).map(r => r.id)])
    } else {
      await client.query('INSERT INTO economic_calendar_coverage (source, covers_from, covers_to, event_count, actor, imported_at) VALUES ($1,$2,$3,$4,$5,$6)',
        [RULE_SOURCE, iso(from), iso(run.to), total, ACTOR, iso(generatedAt)])
    }
    await client.query('COMMIT')
    return { from: iso(from), to: iso(run.to), events: events.length, restricted: events.filter(e => e.restricted).length, withdrawn }
  } catch (error) { await client.query('ROLLBACK').catch(() => {}); throw error }
  finally { client.release() }
}

/** The feed answered: move the latest automatic row's retrieval time forward (never its coverage). */
export async function recordRetrieval(pool, generatedAt) {
  await pool.query(
    `UPDATE economic_calendar_coverage SET imported_at = $3
      WHERE id = (SELECT id FROM economic_calendar_coverage WHERE source = $1 AND actor = $2 ORDER BY covers_to DESC LIMIT 1)
        AND imported_at < $3`, [RULE_SOURCE, ACTOR, iso(generatedAt)])
}
