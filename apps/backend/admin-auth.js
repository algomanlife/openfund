/* Admin API authentication and operator identity. A leaf module: route
 * modules that need adminAuth or adminActor import it from here, so they
 * do not import admin.js, which mounts some of them (ADR 0068, TD-09).
 * admin.js re-exports both for existing importers. */
import crypto from 'node:crypto'
import { OPERATOR_NAME, operatorsBootstrap, resolveOperator, roleAllows } from './admin-operators.js'

/* the admin API is disabled until the operator sets ADMIN_API_TOKEN.
   The token authenticates the Backstage service; the person is the named
   operator in X-Admin-Actor, resolved against admin_operators with its
   role checked for this path (admin-operators.js). */
export async function adminAuth(req, res, next) {
  const expected = process.env.ADMIN_API_TOKEN || null
  if (!expected) return res.status(404).json({ error: 'not_found' })
  const provided = String((req.headers.authorization || '').replace(/^Bearer\s+/i, ''))
  const a = Buffer.from(provided), b = Buffer.from(expected)
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b))
    return res.status(403).json({ error: 'admin_forbidden' })
  if (req.adminOperator) return next()
  /* Express routes case-insensitively: check roles on the lower-cased path */
  const path = (req.originalUrl || req.url).split('?')[0].toLowerCase()
  /* operator password check for Backstage sign-in: service token only */
  if (path === '/admin/operators/authenticate') return next()
  const name = String(req.headers['x-admin-actor'] || '').trim()
  try {
    /* single-owner bootstrap (no operator created yet): the previous
       behaviour, the actor stays as Backstage named it */
    if (await operatorsBootstrap()) return next()
    if (!OPERATOR_NAME.test(name)) return res.status(400).json({ error: 'admin_actor_required' })
    const operator = await resolveOperator(name)
    if (!operator) return res.status(403).json({ error: 'operator_unknown_or_disabled' })
    if (!roleAllows(operator.role, req.method, path)) return res.status(403).json({ error: 'operator_role_forbidden' })
    req.adminOperator = operator
    /* modules that read the header directly see the verified, canonical name */
    req.headers['x-admin-actor'] = operator.username
    next()
  } catch (error) { next(error) }
}

/**
 * Named operator for financial decisions: the operator adminAuth verified
 * against admin_operators (`X-Admin-Actor` outside adminAuth is refused).
 */
export function adminActor(req) {
  const actor = req.adminOperator?.username ?? String(req.headers['x-admin-actor'] || '').trim()
  if (!/^[\w.@ -]{2,60}$/.test(actor)) throw Object.assign(new Error('admin_actor_required'), { status: 400 })
  return `admin:${actor}`
}
