/** Append-only financial audit trail writer (financial_audit_log). OPS D5: an
 *  'admin:' row written inside a verified operator request also records the
 *  operator and the session its credential proved (FIX8); bootstrap and system
 *  rows leave both null. The table rejects UPDATE, DELETE and TRUNCATE. */
import { verifiedOperator } from './operator-context.js'

export const financialAudit = (db, actor, action, entity, entityId, before, after) => {
  const op = String(actor).startsWith('admin:') ? verifiedOperator() : null
  return db.query('INSERT INTO financial_audit_log (actor, action, entity, entity_id, before, after, verified_operator, operator_session) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
    [actor, action, entity, entityId == null ? null : String(entityId), before == null ? null : JSON.stringify(before), after == null ? null : JSON.stringify(after),
      op?.username ?? null, op?.session ?? null])
}
