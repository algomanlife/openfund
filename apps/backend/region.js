/**
 * Runtime region and process roles.
 *
 * Openfund runs one global region (ADR 0071, which supersedes the two-region
 * runtime of ADR 0032 and ADR 0033). This module keeps:
 *  - the region lock: the process serves GLOBAL only, and refuses to start
 *    when OPENFUND_REGION names anything else;
 *  - the database claim: migrate.js records GLOBAL in runtime_region once,
 *    and the server refuses a database claimed for another region. The
 *    account ownership fence in schema.sql keeps working unchanged;
 *  - the process roles (OPENFUND_ROLES), so a worker process can run the
 *    background jobs without the public HTTP surface.
 *
 * The regional mode state machine, the peer synchronization and the account
 * handoff were removed with ADR 0071. Their tables stay in the schema
 * (additive-first migrations) and are no longer written.
 */

export const REGION = 'GLOBAL'
/* Fixed: there is no other mode with one region. Reported for clients that
   read /runtime/status (Backstage system status). */
export const MODE = 'GLOBAL_CONNECTED'

/* Background roles a process may run. `http` is the public API surface. */
export const ROLES = Object.freeze([
  'http',             // public API + web application
  'market-data',      // Gains Network marks (authoritative engine prices)
  'engine',           // prop trading engine loop (SL/TP, liquidation, risk)
  'purchase-expiry',  // pending purchase orders → expired
  'payment-recovery', // on-chain payment re-verification (provisions challenges)
  'settlement',       // live-settlement retries
  'treasury',         // treasury snapshots (external RPC)
  'footprint',        // Hyperliquid order-flow ingestion
])

/* Retired role names (ADR 0071) are accepted and ignored, so an environment
   that still lists them keeps booting. */
const RETIRED_ROLES = new Set(['sync'])

export function regionConfig(env = process.env) {
  const region = String(env.OPENFUND_REGION || REGION).trim().toUpperCase()
  if (region !== REGION) throw new Error(`OPENFUND_REGION must be ${REGION} (ADR 0071: one global region); got ${region}`)
  let roles
  if (env.OPENFUND_ROLES == null || String(env.OPENFUND_ROLES).trim() === '') {
    roles = [...ROLES]
  } else {
    roles = String(env.OPENFUND_ROLES).split(',').map(r => r.trim().toLowerCase()).filter(r => r && !RETIRED_ROLES.has(r))
    const unknown = roles.filter(r => !ROLES.includes(r))
    if (unknown.length) throw new Error(`OPENFUND_ROLES has unknown role(s): ${unknown.join(', ')}`)
  }
  return Object.freeze({ region, roles: Object.freeze([...new Set(roles)]) })
}

export const hasRole = (config, role) => config.roles.includes(role)

/* ---------------------------------------------------------------------
 * Database claim (runtime_region)
 * ------------------------------------------------------------------- */

/** migrate.js: claim the database for GLOBAL once; refuse a mismatch. */
export async function claimDatabaseRegion(pool, region = REGION) {
  await pool.query(`INSERT INTO runtime_region (singleton, region) VALUES (true, $1) ON CONFLICT (singleton) DO NOTHING`, [region])
  await pool.query(`INSERT INTO runtime_mode (singleton, mode, epoch, changed_by, reason) VALUES (true, 'GLOBAL_CONNECTED', 0, 'system:migrate', 'initial state')
                    ON CONFLICT (singleton) DO NOTHING`)
  const owner = (await pool.query(`SELECT region FROM runtime_region WHERE singleton`)).rows[0].region
  if (owner !== region) throw new Error(`database belongs to region ${owner}; this process is configured for ${region} — refusing (ADR 0071)`)
  /* every account belongs to the region that owns the database (idempotent;
     never changes an existing ownership row). The fence triggers read it. */
  await pool.query(`INSERT INTO account_ownership (account_id, home_region, updated_by)
                    SELECT id, $1, 'system:backfill' FROM demo_accounts ON CONFLICT (account_id) DO NOTHING`, [region])
  return owner
}

/** server.js start-up fence. A database migrated before the claim existed
    (no row yet) is accepted; a database claimed for another region is not. */
export async function assertDatabaseRegion(pool, region = REGION) {
  const { rows } = await pool.query(`SELECT to_regclass('public.runtime_region') IS NOT NULL AS present`)
  const owner = rows[0].present ? (await pool.query(`SELECT region FROM runtime_region WHERE singleton`)).rows[0]?.region ?? null : null
  if (owner === null) return null
  if (owner !== region) throw new Error(`database belongs to region ${owner}; this process is configured for ${region} — refusing to start (ADR 0071)`)
  return owner
}

/* ---------------------------------------------------------------------
 * Express wiring
 * ------------------------------------------------------------------- */

/** `http` role off: only liveness and status stay reachable (worker process). */
export function httpRoleGate(config) {
  const open = new Set(['/health', '/ready', '/version', '/runtime/status'])
  return (req, res, next) => hasRole(config, 'http') || open.has(req.path) ? next() : res.status(404).json({ error: 'not_found' })
}

/** Public, read-only runtime status. One region: every operation is served. */
export function statusBody(config) {
  return { region: config.region, mode: MODE, epoch: 0, roles: config.roles }
}

/**
 * Read-only operator status (mounted at /admin/runtime). Kept for the
 * Backstage system page; there are no mode transitions to make.
 */
export function runtimeAdminRoutes({ Router, config, adminAuth }) {
  const router = Router()
  router.use(adminAuth)
  router.get('/', (req, res) => { res.set('Cache-Control', 'no-store').json({ ...statusBody(config), next: [], history: [] }) })
  return router
}
