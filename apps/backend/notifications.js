/**
 * Openfund — in-app notifications (operational records, never financial).
 *
 * One additive table feeds three consumers:
 *  - trader API: list / unread count / mark read (session auth, poll
 *    delivery; the terminal polls alongside its existing streams);
 *  - emitters: payout decisions (admin review flow) and operator support
 *    replies call `notify` directly; every insert carries a dedupe key, so
 *    retries and replays cannot double-notify;
 *  - challenge relay: a read-only poller translates recorded
 *    `challenge_events` (passed / violation / expired / stage_passed, and
 *    account_provisioned of a paid purchase order → purchase_paid) into
 *    notifications. It reads the append-only event table and a cursor row;
 *    it never calls, samples or mutates the engine or evaluation state.
 *
 * Outbound delivery is an abstraction: the built-in adapter is this in-app
 * store. An external adapter receives the same row and the caller's `db`
 * (pool or open transaction) and MUST tolerate being absent (no-op default).
 * The Telegram adapter (telegram.js, ADR 0088) is registered as a default
 * adapter, so every kind reaches a linked chat; it queues inside the same
 * transaction (committed with the notification) and never sends from here.
 */
import { Router } from 'express'

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const fail = (status, error) => Object.assign(new Error(error), { status })
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res)).catch(next)

export const NOTIFICATION_KINDS = [
  'payout_approved', 'payout_rejected', 'payout_paid', 'payout_simulated',
  'support_reply', 'challenge_passed', 'challenge_failed', 'challenge_expired', 'challenge_stage_passed',
  'purchase_paid', 'tournament_registered', 'tournament_started',
]

/** Idempotent insert; `db` may be a pool or an open transaction client.
 * Returns the row, or null when the dedupe key already delivered it. */
/* Outbound adapters every notify() call delivers to unless the caller passes
   its own list; server.js registers the Telegram adapter when it is configured. */
const DEFAULT_ADAPTERS = []
export function registerNotificationAdapter(adapter) {
  if (adapter && !DEFAULT_ADAPTERS.includes(adapter)) DEFAULT_ADAPTERS.push(adapter)
}

export async function notify(db, { userId, kind, payload = {}, dedupeKey = null, adapters = DEFAULT_ADAPTERS }) {
  if (!NOTIFICATION_KINDS.includes(kind)) throw Error(`unknown notification kind: ${kind}`)
  const { rows: [row] } = await db.query(
    `INSERT INTO notifications (user_id, kind, payload, dedupe_key) VALUES ($1,$2,$3,$4)
     ON CONFLICT (dedupe_key) DO NOTHING RETURNING *`,
    [userId, kind, JSON.stringify(payload), dedupeKey])
  if (row) for (const adapter of adapters) {
    try { await adapter.deliver(row, db) } catch { /* outbound adapters must never break the operation */ }
  }
  return row ?? null
}

/** Local/no-op outbound adapter: in-app rows ARE the delivery. External
 * providers implement { name, deliver(row, db) } and are owner-configured. */
export const localNotificationAdapter = { name: 'in-app', deliver: async () => {} }

const EVENT_KINDS = {
  passed: 'challenge_passed',
  violation: 'challenge_failed',
  expired: 'challenge_expired',
  stage_passed: 'challenge_stage_passed',
  /* recorded when a paid purchase order provisions its challenge account */
  account_provisioned: 'purchase_paid',
}

const RELAY_BATCH = 500
/* longer than any transaction that records a challenge event */
const RELAY_OVERLAP_SECONDS = 600

/** One relay pass: translate new recorded challenge events into
 * notifications. Reads only `challenge_events` + the cursor row. */
export async function relayChallengeEvents(pool, { adapters = [] } = {}) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const { rows: [cursor] } = await client.query(
      `INSERT INTO notification_relay_state (relay) VALUES ('challenge_events')
       ON CONFLICT (relay) DO UPDATE SET relay=EXCLUDED.relay
       RETURNING last_event`)
    const { rows: events } = await client.query(
      `SELECT e.id, e.challenge_id, e.kind, e.ts, c.user_id, c.stage, p.slug AS plan_slug,
              o.id AS order_id, o.price_usd, o.payment_required
         FROM challenge_events e
         JOIN openfund_challenges c ON c.id = e.challenge_id
         JOIN challenge_plans p ON p.id = c.challenge_plan_id
         LEFT JOIN purchase_orders o ON o.id = c.purchase_order_id AND o.status = 'paid'
        WHERE e.id > $1
          AND (e.kind IN ('passed','violation','expired','stage_passed') OR (e.kind = 'account_provisioned' AND o.id IS NOT NULL))
          AND NOT coalesce(c.rules_snapshot ? 'controlledTest', false)
          AND NOT EXISTS (SELECT 1 FROM notifications n WHERE n.dedupe_key = 'challenge_event:' || e.id)
        ORDER BY e.id LIMIT ${RELAY_BATCH}`, [cursor.last_event])
    for (const event of events) {
      await notify(client, {
        userId: event.user_id,
        kind: EVENT_KINDS[event.kind],
        payload: { challengeId: event.challenge_id, planSlug: event.plan_slug, stage: event.stage, at: event.ts,
          ...(event.order_id ? { orderId: event.order_id, priceUsd: event.price_usd, paymentRequired: event.payment_required } : {}) },
        dedupeKey: `challenge_event:${event.id}`,
        adapters,
      })
    }
    /* Ids are taken at insert and become visible at commit, so a lower id can
       appear after a higher one. The cursor therefore stays behind recent
       events; the overlap is re-read and already relayed events are excluded. */
    const { rows: [tip] } = await client.query(
      `SELECT coalesce(max(id),0) AS id FROM challenge_events WHERE id > $1 AND ts < now() - make_interval(secs => $2)`,
      [cursor.last_event, RELAY_OVERLAP_SECONDS])
    const settled = Math.max(Number(cursor.last_event), Number(tip.id))
    /* a full batch may leave older events unread: never pass the last one read */
    const last = events.length === RELAY_BATCH ? Math.min(settled, Number(events.at(-1).id)) : settled
    await client.query(`UPDATE notification_relay_state SET last_event=$1, updated_at=now() WHERE relay='challenge_events'`, [last])
    await client.query('COMMIT')
    return events.length
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {})
    throw error
  } finally { client.release() }
}

export function startNotificationRelay(pool, { intervalMs = 30_000, adapters = DEFAULT_ADAPTERS } = {}) {
  const timer = setInterval(() => relayChallengeEvents(pool, { adapters }).catch(error => console.error('[notifications]', error.message)), intervalMs)
  timer.unref?.()
  return () => clearInterval(timer)
}

/** Trader-facing API (session auth): poll list + read receipts. */
export function notificationRoutes({ pool, requireAuth, limit = () => (req, res, next) => next() }) {
  const router = Router()
  router.get('/notifications', limit(60), requireAuth, wrap(async (req, res) => {
    const before = uuid.test(String(req.query.before || '')) ? req.query.before : null
    const { rows } = await pool.query(
      `SELECT id, kind, payload, read_at, created_at FROM notifications
        WHERE user_id=$1 AND ($2::uuid IS NULL OR (created_at, id) <
          (SELECT created_at, id FROM notifications WHERE id=$2 AND user_id=$1))
        ORDER BY created_at DESC, id DESC LIMIT 30`, [req.user.user_id, before])
    const { rows: [{ unread }] } = await pool.query(
      `SELECT count(*)::int AS unread FROM notifications WHERE user_id=$1 AND read_at IS NULL`, [req.user.user_id])
    res.set('Cache-Control', 'no-store').json({ notifications: rows, unread })
  }))
  router.post('/notifications/read', limit(60), requireAuth, wrap(async (req, res) => {
    const ids = req.body?.ids
    if (ids !== undefined && (!Array.isArray(ids) || ids.length > 100 || ids.some(id => !uuid.test(String(id)))))
      throw fail(400, 'invalid_ids')
    const { rowCount } = ids
      ? await pool.query(`UPDATE notifications SET read_at=now() WHERE user_id=$1 AND read_at IS NULL AND id = ANY($2::uuid[])`, [req.user.user_id, ids])
      : await pool.query(`UPDATE notifications SET read_at=now() WHERE user_id=$1 AND read_at IS NULL`, [req.user.user_id])
    res.set('Cache-Control', 'no-store').json({ ok: true, marked: rowCount })
  }))
  return router
}
