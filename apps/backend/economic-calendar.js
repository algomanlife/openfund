/* Informational calendar boundary. No imports from conduct, payments or the
   engine: this cache never establishes news-rule coverage. The retrieval that
   fills it also feeds the rule tables separately (news-coverage.js). */
import { createHash } from 'node:crypto'
import { calendarTitleTranslations } from './calendar-localization.js'

const DAY = 86_400_000
const TTL = 300_000
/* /ready reports the background refresh (every 15 minutes) as stale only after
   it misses a pass: one interval plus the cache TTL. Reporting only. */
const HEALTH_MAX_AGE = 15 * 60_000 + TTL
const MAX_BYTES = 2 * 1024 * 1024
const MAX_EVENTS = 10_000
const LOCALES = new Set(['fa', 'en', 'ar', 'ru', 'zh-CN', 'es', 'fr', 'de'])
export const CALENDAR_IMPACTS = Object.freeze(['high', 'medium', 'low', 'holiday', 'unknown'])
const fail = code => Object.assign(new Error(code), { code })
const hash = value => createHash('sha256').update(value).digest('hex')

function text(value, max = 500) {
  if (value == null) return null
  if (!['string', 'number'].includes(typeof value) || !Number.isFinite(typeof value === 'number' ? value : 0)) throw fail('calendar_invalid_text')
  const result = String(value).trim()
  if (result.length > max) throw fail('calendar_invalid_text')
  return result || null
}

/** Require an explicit offset: never interpret provider timestamps locally. */
export function calendarInstant(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d{1,3})?)?(?:Z|[+-]\d\d:\d\d)$/.test(value)) throw fail('calendar_invalid_time')
  const clock = value.slice(11, 19).split(':').map(Number)
  if (clock[0] > 23 || clock[1] > 59 || (clock.length === 3 && clock[2] > 59)) throw fail('calendar_invalid_time')
  const time = Date.parse(value)
  if (!Number.isFinite(time)) throw fail('calendar_invalid_time')
  const date = value.slice(0, 10)
  if (new Date(date + 'T00:00:00Z').toISOString().slice(0, 10) !== date) throw fail('calendar_invalid_time')
  return new Date(time).toISOString()
}

export function calendarProviderUrl(value, production = false) {
  if (!value) return null
  const url = new URL(value)
  if (url.username || url.password || url.hash || !(url.protocol === 'https:' || (!production && url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))))
    throw fail('calendar_invalid_provider_url')
  return url.href
}

function translationMap(value) {
  if (value == null) return {}
  if (typeof value !== 'object' || Array.isArray(value)) throw fail('calendar_invalid_translations')
  const entries = Object.entries(value).filter(([locale]) => LOCALES.has(locale)).map(([locale, copy]) => [locale, text(copy, 2000)])
  return Object.fromEntries(entries.filter(([, copy]) => copy !== null))
}

export function normalizeCalendarEvent(raw, source) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw fail('calendar_invalid_event')
  const startsAt = calendarInstant(raw.startsAt ?? raw.datetime_utc ?? raw.datetime_local)
  const currency = text(raw.currency, 3)?.toUpperCase()
  const title = text(raw.title ?? raw.event, 300)
  if (!/^[A-Z]{3}$/.test(currency ?? '') || !title) throw fail('calendar_invalid_event')
  const originalImpact = text(raw.originalImpact ?? raw.impact, 80) ?? ''
  const label = originalImpact.toLowerCase()
  const impact = /^(high|medium|low)( impact expected)?$/.test(label) ? label.split(' ')[0]
    : ['holiday', 'non-economic', 'bank holiday'].includes(label) ? 'holiday' : 'unknown'
  const externalId = text(raw.externalId ?? raw.external_id, 200)
  const id = hash(JSON.stringify([source.name, externalId ? ['external', externalId] : ['event', startsAt, currency, title]]))
  return { id, externalId, startsAt, currency, title, impact, originalImpact,
    actual: text(raw.actual, 100), forecast: text(raw.forecast, 100), previous: text(raw.previous, 100),
    description: text(raw.description, 4000), titles: { ...calendarTitleTranslations(title), ...translationMap(raw.titles) }, descriptions: translationMap(raw.descriptions) }
}

export function normalizeCalendarSnapshot(raw, now = Date.now()) {
  if (!raw || raw.version !== 1 || !Array.isArray(raw.events) || raw.events.length > MAX_EVENTS) throw fail('calendar_invalid_snapshot')
  const name = text(raw.source?.name, 80), sourceUrl = raw.source?.url
  if (!name || !sourceUrl) throw fail('calendar_missing_attribution')
  const source = { name, url: calendarProviderUrl(sourceUrl, true) }
  const generatedAt = calendarInstant(raw.generatedAt)
  if (Date.parse(generatedAt) > now + 300_000) throw fail('calendar_future_snapshot')
  const from = calendarInstant(raw.coverage?.from), to = calendarInstant(raw.coverage?.to)
  if (from >= to || Date.parse(to) - Date.parse(from) > 370 * DAY || typeof raw.coverage.complete !== 'boolean') throw fail('calendar_invalid_coverage')
  const unique = new Map()
  for (const row of raw.events) {
    const event = normalizeCalendarEvent(row, source)
    if (event.startsAt < from || event.startsAt >= to) throw fail('calendar_event_outside_coverage')
    unique.set(event.id, event)
  }
  return { version: 1, source, generatedAt, coverage: { from, to, complete: raw.coverage.complete },
    retrieval: Array.isArray(raw.retrieval) ? raw.retrieval.slice(0, 20).map(item => ({
      source: text(item.source, 300), status: Number.isInteger(item.status) ? item.status : null,
      reason: text(item.reason, 100), events: Number.isInteger(item.events) ? item.events : null,
    })) : [],
    events: [...unique.values()].sort((a, b) => a.startsAt.localeCompare(b.startsAt) || a.id.localeCompare(b.id)) }
}

/** Later observations update actual/forecast/previous; never a detail-only merge.
    Retain history outside the incoming window. Do not claim union completeness. */
export function mergeCalendarSnapshots(previous, incoming, now = Date.now()) {
  if (!previous || previous.source.name !== incoming.source.name) return incoming
  if (incoming.generatedAt < previous.generatedAt) throw fail('calendar_snapshot_regressed')
  const events = new Map(previous.events.filter(e => Date.parse(e.startsAt) >= now - 365 * DAY
    && (!incoming.coverage.complete || e.startsAt < incoming.coverage.from || e.startsAt >= incoming.coverage.to)).map(e => [e.id, e]))
  for (const event of incoming.events) events.set(event.id, event)
  const merged = [...events.values()].sort((a, b) => a.startsAt.localeCompare(b.startsAt) || a.id.localeCompare(b.id))
  if (merged.length > MAX_EVENTS) throw fail('calendar_cache_capacity')
  return { ...incoming, events: merged }
}

export function calendarFilters(query = {}, now = Date.now()) {
  const from = query.from == null ? new Date(now - 7 * DAY).toISOString() : calendarInstant(query.from)
  const to = query.to == null ? new Date(now + 7 * DAY).toISOString() : calendarInstant(query.to)
  if (from >= to || Date.parse(to) - Date.parse(from) > 93 * DAY) throw fail('calendar_invalid_range')
  const list = (value, valid) => {
    if (value == null || value === '') return []
    if (typeof value !== 'string' || value.length > 100) throw fail('calendar_invalid_filter')
    const values = [...new Set(value.split(',').map(v => v.trim()))]
    if (values.some(v => !valid(v))) throw fail('calendar_invalid_filter')
    return values
  }
  const currencies = list(query.currency, v => /^[A-Z]{3}$/.test(v))
  const impacts = list(query.impact, v => CALENDAR_IMPACTS.includes(v))
  const locale = query.locale ?? 'en'
  if (!LOCALES.has(locale)) throw fail('calendar_invalid_locale')
  return { from, to, currencies, impacts, locale }
}

async function readJson(response) {
  if (!response.headers.get('content-type')?.toLowerCase().includes('application/json')) {
    await response.body?.cancel()
    throw fail('calendar_provider_format')
  }
  if (Number(response.headers.get('content-length')) > MAX_BYTES) { await response.body?.cancel(); throw fail('calendar_provider_size') }
  let size = 0
  const parts = []
  if (!response.body) throw fail('calendar_provider_empty')
  const reader = response.body.getReader()
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > MAX_BYTES) throw fail('calendar_provider_size')
      parts.push(Buffer.from(value))
    }
  } catch (error) { await reader.cancel().catch(() => {}); throw error }
  finally { reader.releaseLock() }
  return JSON.parse(Buffer.concat(parts).toString('utf8'))
}

export class InformationalCalendar {
  constructor({ pool, url = null, production = false, fetch: fetcher = globalThis.fetch, now = Date.now, log = console, attempts = 2 }) {
    this.pool = pool
    this.log = log
    this.attempts = attempts /* requests per refresh pass */
    this.url = calendarProviderUrl(url, production)
    this.key = this.url ? hash(this.url) : null
    this.fetcher = fetcher
    this.now = now
    this.snapshot = null
    this.fetchedAt = null
    this.pending = null
    this.lastAttempt = null
    this.providerFailed = false
  }

  async restore() {
    if (this.snapshot || !this.key) return
    const { rows } = await this.pool.query('SELECT payload, fetched_at FROM informational_calendar_cache WHERE provider_key=$1', [this.key])
    const row = rows[0]
    if (!row) return
    let snapshot
    try { snapshot = this.normalizeStored(row.payload) } catch { return }
    this.snapshot = snapshot
    this.fetchedAt = new Date(row.fetched_at).getTime()
    if (!Number.isFinite(this.fetchedAt)) { this.snapshot = null; this.fetchedAt = null }
  }

  normalizeStored(snapshot) {
    if (snapshot?.version !== 1 || !Array.isArray(snapshot.events) || snapshot.events.length > MAX_EVENTS) throw fail('calendar_invalid_snapshot')
    const latest = normalizeCalendarSnapshot({ ...snapshot, events: snapshot.events.filter(e => e.startsAt >= snapshot.coverage.from && e.startsAt < snapshot.coverage.to) }, this.now())
    const events = [...new Map(snapshot.events.map(e => {
      const event = normalizeCalendarEvent(e, latest.source)
      return [event.id, event]
    })).values()].sort((a, b) => a.startsAt.localeCompare(b.startsAt) || a.id.localeCompare(b.id))
    return { ...latest, events }
  }

  async persist(incoming) {
    const client = await this.pool.connect()
    try {
      await client.query('BEGIN')
      // Serialize only this informational feed. Fetching never holds a DB lock.
      await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [this.key])
      const { rows } = await client.query('SELECT payload FROM informational_calendar_cache WHERE provider_key=$1 FOR UPDATE', [this.key])
      let previous = this.snapshot
      if (rows[0]) { try { previous = this.normalizeStored(rows[0].payload) } catch { previous = null } }
      const snapshot = mergeCalendarSnapshots(previous, incoming, this.now())
      const fetchedAt = this.now()
      await client.query(`INSERT INTO informational_calendar_cache (provider_key,payload,fetched_at) VALUES ($1,$2,$3)
        ON CONFLICT (provider_key) DO UPDATE SET payload=EXCLUDED.payload,fetched_at=EXCLUDED.fetched_at`,
      [this.key, JSON.stringify(snapshot), new Date(fetchedAt).toISOString()])
      await client.query('COMMIT')
      this.snapshot = snapshot
      this.fetchedAt = fetchedAt
    } catch (error) { await client.query('ROLLBACK').catch(() => {}); throw error }
    finally { client.release() }
  }

  async refresh() {
    this.lastAttempt = this.now()
    for (let attempt = 0; attempt < this.attempts; attempt++) {
      let response
      try { response = await this.fetcher(this.url, { redirect: 'error', signal: AbortSignal.timeout(5000), headers: { Accept: 'application/json' } }) }
      catch (error) { if (attempt + 1 < this.attempts) continue; throw error }
      if (!response.ok) {
        await response.body?.cancel()
        // Access restrictions stop immediately; no challenge solving or fallback scraping.
        if (attempt + 1 < this.attempts && (response.status === 429 || response.status >= 500)) continue
        throw fail('calendar_provider_unavailable')
      }
      const incoming = normalizeCalendarSnapshot(await readJson(response), this.now())
      await this.persist(incoming)
      this.providerFailed = false
      return
    }
  }

  /** One line per failed pass: the reason and how old the last success is.
      A child process error carries its own stderr, which names the HTTP status. */
  reportFailure(error) {
    const reason = String(error?.stderr || error?.message || error).trim().replace(/\s+/g, ' ').slice(-600)
    const ageMinutes = this.fetchedAt === null ? null : Math.round((this.now() - this.fetchedAt) / 60_000)
    this.log.error(`[economic-calendar] refresh failed: ${reason} (last success ${ageMinutes === null ? 'never' : `${ageMinutes} min ago`}; plans with a news rule cannot be sold while it is too old)`)
  }

  async events(query = {}) {
    const filters = calendarFilters(query, this.now())
    if (!this.url) return this.view(filters)
    if (!this.pending) {
      this.pending = (async () => {
        try {
          await this.restore()
          if ((!this.snapshot || this.now() - this.fetchedAt >= TTL) && (this.lastAttempt === null || this.now() - this.lastAttempt >= TTL)) await this.refresh()
        } catch (error) { this.providerFailed = true; this.lastAttempt = this.now(); this.reportFailure(error) }
      })().finally(() => { this.pending = null })
    }
    await this.pending
    return this.view(filters)
  }

  health() {
    const ageMs = this.snapshot ? Math.max(0, this.now() - Math.min(this.fetchedAt, Date.parse(this.snapshot.generatedAt))) : null
    return {
      scope: 'informational', configured: Boolean(this.url), pending: Boolean(this.pending),
      state: !this.snapshot ? 'unavailable' : this.providerFailed || ageMs >= HEALTH_MAX_AGE ? 'stale' : 'ready',
      events: this.snapshot?.events.length ?? 0, ageMs,
      lastSuccessfulAt: this.fetchedAt === null ? null : new Date(this.fetchedAt).toISOString(),
      lastAttemptAt: this.lastAttempt === null ? null : new Date(this.lastAttempt).toISOString(),
      refreshFailed: this.providerFailed,
    }
  }

  view(filters) {
    const snapshot = this.snapshot
    if (!snapshot) return { state: 'unavailable', scope: 'informational', events: [], coverage: null, source: null, lastSuccessfulAt: null, ageMs: null }
    const ageMs = Math.max(0, this.now() - Math.min(this.fetchedAt, Date.parse(snapshot.generatedAt)))
    const selected = snapshot.events.filter(e => e.startsAt >= filters.from && e.startsAt < filters.to
      && (!filters.currencies.length || filters.currencies.includes(e.currency)) && (!filters.impacts.length || filters.impacts.includes(e.impact)))
    const events = selected.slice(0, 1000).map(e => ({ ...e, originalTitle: e.title, title: e.titles[filters.locale] ?? e.title,
        description: e.descriptions[filters.locale] ?? e.description, titleLocale: e.titles[filters.locale] ? filters.locale : 'original' }))
    return { state: this.providerFailed || ageMs >= TTL ? 'stale' : 'ready', scope: 'informational', events, ageMs,
      source: snapshot.source, generatedAt: snapshot.generatedAt, lastSuccessfulAt: new Date(this.fetchedAt).toISOString(),
      retrieval: snapshot.retrieval,
      coverage: { ...snapshot.coverage, verifiedForTrading: false,
        requestedRangeCovered: filters.from >= snapshot.coverage.from && filters.to <= snapshot.coverage.to && snapshot.coverage.complete },
      truncated: selected.length > 1000 }
  }
}

export function informationalCalendarRoutes({ Router, service: calendar }) {
  if (!calendar) throw Error('calendar_service_required')
  const router = Router()
  router.get('/events', async (req, res) => {
    try {
      const result = await calendar.events(req.query)
      res.set('Cache-Control', 'no-store').status(result.state === 'unavailable' ? 503 : 200).json(result)
    } catch (error) {
      if (error.code?.startsWith('calendar_invalid')) return res.status(400).json({ error: error.code })
      res.status(503).json({ error: 'calendar_unavailable' })
    }
  })
  return router
}
