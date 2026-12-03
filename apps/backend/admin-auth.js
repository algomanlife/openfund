/* Admin API authentication and operator identity. A leaf module: route
 * modules that need adminAuth or adminActor import it from here, so they
 * do not import admin.js, which mounts some of them (ADR 0068, TD-09).
 * admin.js re-exports both for existing importers. */
import crypto from 'node:crypto'
import { OPERATOR_NAME, operatorsBootstrap, roleAllows, verifyCredential, hasStepUp } from './admin-operators.js'
import { limiter } from './rate-limit-store.js'
import { operatorContext } from './operator-context.js'

/* the admin API is disabled until the operator sets ADMIN_API_TOKEN.
   The token authenticates the Backstage service. The person is proved by a
   short-lived credential that only that operator's own password check issues
   (X-Admin-Operator-Token, FIX8); the service token alone cannot act as any
   operator, and X-Admin-Actor, when sent, must name the same operator. */
async function authenticateAdmin(req, res, next) {
  const expected = process.env.ADMIN_API_TOKEN || null
  if (!expected) return res.status(404).json({ error: 'not_found' })
  const provided = String((req.headers.authorization || '').replace(/^Bearer\s+/i, ''))
  const a = Buffer.from(provided), b = Buffer.from(expected)
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b))
    return res.status(403).json({ error: 'admin_forbidden' })
  if (req.adminOperator) return next()
  /* Express routes case-insensitively: check roles on the lower-cased path */
  const path = (req.originalUrl || req.url).split('?')[0].toLowerCase()
  /* operator password check and sign-out for Backstage: service token only */
  if (path === '/admin/operators/authenticate' || path === '/admin/operators/session/end') return next()
  const name = String(req.headers['x-admin-actor'] || '').trim()
  try {
    /* single-owner bootstrap (no operator created yet): the previous
       behaviour, the actor stays as Backstage named it */
    if (await operatorsBootstrap()) return next()
    const credential = String(req.headers['x-admin-operator-token'] || '')
    if (!credential) return res.status(401).json({ error: 'operator_credential_required' })
    const operator = await verifyCredential(credential)
    if (!operator) return res.status(401).json({ error: 'operator_credential_invalid' })
    if (name && (!OPERATOR_NAME.test(name) || name.toLowerCase() !== operator.username.toLowerCase())) return res.status(403).json({ error: 'operator_actor_mismatch' })
    if (!roleAllows(operator.role, req.method, path)) return res.status(403).json({ error: 'operator_role_forbidden' })
    req.adminOperator = operator
    /* modules that read the header directly see the verified, canonical name */
    req.headers['x-admin-actor'] = operator.username
    /* OPS D5: financial audit rows written during this request carry the proof */
    operatorContext.run({ username: operator.username, session: operator.session }, next)
  } catch (error) { next(error) }
}

/** Audit details with the operator the credential proved (FIX8); bootstrap adds nothing. */
export function auditDetails(req, details = {}) {
  const o = req?.adminOperator
  return o && !o.bootstrap ? { ...details, verifiedOperator: o.username, operatorSession: o.session } : details
}

/* every admin request is rate limited before its credential is looked up
   (FIX8 made the check a database read); Backstage is one client, so the
   ceiling is generous */
const adminLimit = limiter('admin.api', { windowMs: 60_000, limit: 1200, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'rate_limited' } })
export const adminAuth = [adminLimit, authenticateAdmin]

/**
 * Named operator for financial decisions: the operator adminAuth verified
 * against admin_operators (`X-Admin-Actor` outside adminAuth is refused).
 */
export function adminActor(req) {
  const actor = req.adminOperator?.username ?? String(req.headers['x-admin-actor'] || '').trim()
  if (!/^[\w.@ -]{2,60}$/.test(actor)) throw Object.assign(new Error('admin_actor_required'), { status: 400 })
  return `admin:${actor}`
}

/**
 * OPS D3: money-moving admin actions (payout decisions and settlement, refunds,
 * payment settings, operator roles) need a password re-check on the acting
 * session within the last STEP_UP_MS, on top of the operator credential.
 * Backstage obtains it with its existing confirmation (issue:false). The
 * single-owner bootstrap (no operator yet) keeps its FIX8 behaviour.
 */
export function requireStepUp(req, res, next) {
  const o = req.adminOperator
  if (!o) return operatorsBootstrap().then(boot => boot ? next() : res.status(401).json({ error: 'operator_credential_required' })).catch(next)
  return hasStepUp(o.session).then(ok => ok ? next() : res.status(403).json({ error: 'step_up_required' })).catch(next)
}
