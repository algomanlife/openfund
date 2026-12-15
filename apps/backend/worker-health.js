/* OPS N4 — stopped workers and stale queues, from what each worker records in
 * the database. Read-only: SELECTs only, no lock, no write. Used by the admin
 * metrics (in-app alerts) and by `npm run launch:check`.
 *
 * Every worker answers one state:
 *   running  recent activity within its limit
 *   idle     nothing to do (no due work), so no activity is expected
 *   stale    the worker has not reported within its limit
 *   stalled  work is due and nothing has completed within the limit
 *   unknown  the worker has never reported in this database
 * Limits are several of the worker's own intervals, so one slow pass does not
 * alarm: payment watcher 30 s (limit 15 min), notification relay 30 s
 * (5 min), Forex Factory calendar 15 min (45 min), chain records ~1 s
 * (10 min without a confirmation while records are due), Telegram outbox
 * ~1 s (10 min without a sent message while messages are due). */

export const WORKER_LIMITS = Object.freeze({
  paymentWatcherMs: 15 * 60_000,
  notificationRelayMs: 5 * 60_000,
  calendarMs: 45 * 60_000,
  chainRecordsMs: 10 * 60_000,
  telegramMs: 10 * 60_000,
})

const ageAt = now => v => (v == null ? null : Math.max(0, now - new Date(v).getTime()))

/** Payment watcher: every cursor must have a recent success and no newer error. */
export async function paymentWatcherHealth(q, { chains, now = Date.now(), limitMs = WORKER_LIMITS.paymentWatcherMs } = {}) {
  const age = ageAt(now)
  const { rows: recorded } = await q.query(`SELECT chain_id, receiver, token_address, last_success_at, last_error_at FROM payment_monitor_cursors`)
  const rows = chains ? chains.map(c => recorded.find(r => Number(r.chain_id) === c.chainId &&
    r.receiver === c.receiver && r.token_address === c.token) ?? {}) : recorded
  if (chains && !rows.length) return { worker: 'payment_watcher', state: 'idle', cursors: 0, oldestSuccessAgeMs: null }
  if (!rows.length) return { worker: 'payment_watcher', state: 'unknown', cursors: 0, oldestSuccessAgeMs: null }
  const ages = rows.map(r => age(r.last_success_at))
  const failing = rows.some(r => r.last_error_at && (!r.last_success_at || new Date(r.last_error_at) > new Date(r.last_success_at)))
  const oldest = ages.some(a => a === null) ? null : Math.max(...ages)
  return { worker: 'payment_watcher', cursors: rows.length, oldestSuccessAgeMs: oldest, failing,
    state: failing || (chains && oldest === null) ? 'stale' : oldest === null ? 'unknown' : oldest > limitMs ? 'stale' : 'running' }
}

/** Notification relay: it writes its cursor row on every pass, with or without new events. */
export async function notificationRelayHealth(q, { now = Date.now(), limitMs = WORKER_LIMITS.notificationRelayMs } = {}) {
  const { rows: [r] } = await q.query(`SELECT s.updated_at, s.last_event,
      (SELECT count(*)::int FROM challenge_events e WHERE e.id > s.last_event) AS backlog
    FROM notification_relay_state s WHERE s.relay = 'challenge_events'`)
  if (!r) return { worker: 'notification_relay', state: 'unknown', lastPassAgeMs: null, backlog: null }
  const lastPassAgeMs = ageAt(now)(r.updated_at)
  return { worker: 'notification_relay', lastPassAgeMs, backlog: r.backlog,
    state: lastPassAgeMs > limitMs ? (r.backlog > 0 ? 'stalled' : 'stale') : 'running' }
}

/** Forex Factory refresh: the newest cached fetch. */
export async function calendarHealth(q, { now = Date.now(), limitMs = WORKER_LIMITS.calendarMs } = {}) {
  const { rows: [r] } = await q.query(`SELECT max(fetched_at) AS fetched_at FROM informational_calendar_cache`)
  const lastFetchAgeMs = ageAt(now)(r?.fetched_at)
  return { worker: 'calendar', lastFetchAgeMs, state: lastFetchAgeMs === null ? 'unknown' : lastFetchAgeMs > limitMs ? 'stale' : 'running' }
}

/** Chain records: due records must keep confirming. `kinds` are the kinds the
 *  recorder can send (image and account records wait until their contract
 *  address is set, so they are not "due" before that). */
export async function chainRecordsHealth(q, { now = Date.now(), limitMs = WORKER_LIMITS.chainRecordsMs,
  kinds = ['certificate', 'certificate_status', 'trade', 'certificate_image', 'account'] } = {}) {
  const { rows: [r] } = await q.query(`SELECT
      count(*) FILTER (WHERE status IN ('pending','sending') AND next_attempt_at <= now() AND kind = ANY($1))::int AS due,
      min(created_at) FILTER (WHERE status IN ('pending','sending') AND next_attempt_at <= now() AND kind = ANY($1)) AS oldest_due,
      count(*) FILTER (WHERE status IN ('pending','sending') AND NOT (kind = ANY($1)))::int AS waiting_for_contract,
      count(*) FILTER (WHERE status = 'failed')::int AS failed,
      max(confirmed_at) AS last_confirmed
    FROM chain_records`, [kinds])
  const age = ageAt(now)
  const oldestDueAgeMs = age(r.oldest_due), lastConfirmedAgeMs = age(r.last_confirmed)
  const state = r.due === 0 ? 'idle'
    : oldestDueAgeMs > limitMs && (lastConfirmedAgeMs === null || lastConfirmedAgeMs > limitMs) ? 'stalled' : 'running'
  return { worker: 'chain_records', state, due: r.due, oldestDueAgeMs, lastConfirmedAgeMs, waitingForContract: r.waiting_for_contract, failed: r.failed }
}

/** Telegram outbox (ADR 0088): due messages must keep sending. Idle when the
 *  channel is off or nothing is due; failed/dropped rows are counted only. */
export async function telegramOutboxHealth(q, { now = Date.now(), limitMs = WORKER_LIMITS.telegramMs } = {}) {
  const { rows: [r] } = await q.query(`SELECT
      count(*) FILTER (WHERE status IN ('pending','sending') AND next_attempt_at <= now())::int AS due,
      min(created_at) FILTER (WHERE status IN ('pending','sending') AND next_attempt_at <= now()) AS oldest_due,
      count(*) FILTER (WHERE status = 'failed')::int AS failed,
      max(sent_at) AS last_sent
    FROM telegram_outbox`)
  const age = ageAt(now)
  const oldestDueAgeMs = age(r.oldest_due), lastSentAgeMs = age(r.last_sent)
  const state = r.due === 0 ? 'idle'
    : oldestDueAgeMs > limitMs && (lastSentAgeMs === null || lastSentAgeMs > limitMs) ? 'stalled' : 'running'
  return { worker: 'telegram', state, due: r.due, oldestDueAgeMs, lastSentAgeMs, failed: r.failed }
}

/** All five, each independent: one unreadable source makes only its worker unknown. */
export async function workerHealth(q, options = {}) {
  const checks = [paymentWatcherHealth, notificationRelayHealth, calendarHealth, chainRecordsHealth, telegramOutboxHealth]
  const names = ['payment_watcher', 'notification_relay', 'calendar', 'chain_records', 'telegram']
  const results = []
  for (const [i, check] of checks.entries()) {
    try { results.push(await check(q, options)) } catch { results.push({ worker: names[i], state: 'unknown', error: 'read_failed' }) }
  }
  return results
}

/** Alert codes for the in-app alert list: a stopped worker or a queue that does not drain. */
export const workerAlerts = results => results
  .filter(r => r.state === 'stale' || r.state === 'stalled')
  .map(r => `${r.worker}_${r.state}`)

