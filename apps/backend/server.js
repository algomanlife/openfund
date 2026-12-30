/**
 * Openfund backend — wallet identity (SIWE), sessions, users & challenges.
 *
 * Security model:
 *  - Directus stays the ADMIN data interface; this service is the ONLY
 *    authentication and ownership boundary for wallet users.
 *  - Cookies: opaque session id, HttpOnly, SameSite=Lax (Secure in prod),
 *    server-side expiry, hashed at rest. No privileged tokens in the frontend.
 *  - SIWE per EIP-4361: fresh single-use nonce (10 min TTL), domain + chain
 *    validated, signature verified with viem (EIP-1271 where applicable).
 *  - One wallet address (normalized lowercase) = exactly one Openfund user.
 */
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { releaseDiagnostics } from './release.js'
import { runtimeConfigScript, runtimeCmsUrl } from './runtime-config.js'
import { canonicalHostMiddleware, canonicalConfig } from './canonical-host.js'
import { trustedCountryMiddleware, countryResolver, ingressReport, cloudflareClientIpMiddleware } from './geo-trust.js'
import { loadIpDatabase } from './geo-ipdb.js'
import { defaultLocale, fallbackLocale } from './geo-locale.js'
import { staticCacheControl, NO_STORE } from './static-cache.js'
import { seoRoutes } from './seo.js'
import { siteDocuments, sendError } from './site-pages.js'
import { fileURLToPath } from 'node:url'
import express from 'express'
import { createClient, isHex, http, recoverMessageAddress } from 'viem'
import { parseSiweMessage, verifySiweMessage } from 'viem/siwe'
import { arbitrum } from 'viem/chains'
import pg from 'pg'
import { marketData } from './market-data.js'
import { oracleConfig, createOpenOracle, OracleMirror, oracleRoutes, oracleMarketData } from './open-oracle.js'
import { Engine } from './engine.js'
import { Portfolio } from './portfolio.js'
import { productRoutes } from './products.js'
import { accountDirectory } from './accounts.js'
import { purchaseRoutes, cfg as purchaseConfig, confirmPurchase, defaultPaymentVerifier, recoverPendingPayments, reconcileStrandedPayments, paymentReadinessReport, paymentChains, monitoredPaymentChains, watcherSettle, DEPAY_SIGNED_PATHS } from './purchases.js'
import { createPaymentWatcher, escalatePendingPayments, reviewOverduePartialOrders, watcherSettings } from './payment-watcher.js'
import { backstageReads } from './backstage-reads.js'
import { adminRoutes } from './admin.js'
import { auditDetails } from './admin-auth.js'
import { consoleAdminRoutes } from './admin-console.js'
import { fundedAgreementRoutes } from './funded-agreement.js'
import { labRoutes } from './labs.js'
import { verifyMessage as verifyMessageAction } from 'viem/actions'
import { migrationRoutes, migrationAdminRoutes, purgeMigrationFiles } from './migration.js'
import { airdropRoutes, airdropAdminRoutes } from './airdrop.js'
import { createMigrationStorage } from './migration-storage.js'
import { tournamentRoutes, tournamentAdminRoutes, ensureTournamentSeed, provisionAtStart, sampleEquity } from './tournament.js'
import { createPayoutClaimClient } from './payout-claims.js'
import { chartWorkspaceRoutes } from './chart-workspaces.js'
import { supportRoutes, supportAdminRoutes, supportInboxRoutes } from './support.js'
import { notificationRoutes, registerNotificationAdapter, startNotificationRelay } from './notifications.js'
import { createTelegramApi, telegramConfig, telegramRoutes, startTelegram, telegramNotificationAdapter } from './telegram.js'
import { operationsAdminRoutes } from './admin-operations.js'
import { guardPool } from './pool-errors.js'
import { requestContext, log, errorFields, poolHealth, checkDatabase } from './logger.js'
import { recordFailure, recordSuccess, finishWatcherPass } from './observability.js'
import { rewardRoutes, rewardAdminRoutes } from './rewards.js'
import { certificateRoutes, certificateAdminRoutes } from './certificates.js'
import { trialRoutes } from './trials.js'
import { ChainRecorder, chainRecordAdminRoutes, chainRecordRoutes } from './chain-records.js'
import { createRadar, radarRoutes } from './radar.js'
import { ConductService } from './conduct.js'
import { RULE_SOURCE } from './news-coverage.js'
import { informationalCalendarRoutes } from './economic-calendar.js'
import { CommunityNews, communityNewsRoutes } from './community-news.js'
import { forexFactoryCalendar, startForexFactoryRefresh } from './forexfactory.js'
import { createTestClock } from './test-clock.js'
import { createFootprintService } from './footprint/service.js'
import { couponAdminRoutes } from './coupons.js'
import { campaignRoutes } from './campaigns.js'
import { guideRoutes } from './guides.js'
import { paymentAdminRoutes } from './payments-admin.js'
import { governanceRoutes } from './governance-routes.js'
import { partnerRoutes, partnerAdminRoutes, attributeAmbassador } from './partners.js'
import { economyRoutes, economyAdminRoutes } from './economy.js'
import { liveRoutes, liveAdminRoutes, liveConfig, expireSubmittedTrades, processSettlements, settlementAdapter } from './live-funding.js'
import { treasuryConfig, Treasury, TreasuryNetworks, treasuryNetworksConfig } from './treasury.js'
import { createTradingStreamHub } from './trading-stream.js'
import { regionConfig, hasRole, assertDatabaseRegion, httpRoleGate, statusBody, runtimeAdminRoutes, MODE } from './region.js'
import { cmsSnapshotRoutes, cmsSnapshotOrigin } from './cms-snapshot.js'
import { marketFundingRoutes, sampleFunding } from './market-funding.js'
import { adminAuth, adminActor } from './admin.js'
import { requireStepUp } from './admin-auth.js'
import { limiter, routeLimit, configureRateLimitStore, sweepRateLimits } from './rate-limit-store.js'
import { configureAdminOperators, operatorAdminRoutes } from './admin-operators.js'
import { createStatusMonitor, serviceStatusRoutes, httpProbe, backstageResults, ohioProbeResults, statusOrigin, STATUS_COMPONENTS } from './service-status.js'
import { paymentWatcherHealth, notificationRelayHealth, chainRecordsHealth } from './worker-health.js'
import { internalTokenGuard, sweepExpiredAuth } from './auth-hygiene.js'

const cfg = {
  port: Number(process.env.PORT || 8080),
  dbUrl: process.env.DATABASE_URL || 'postgres://openfund_cms:openfund_local_dev@127.0.0.1:5432/openfund_cms',
  /* allowed SIWE domains (frontend builds the message with window.location.host) */
  domains: (process.env.ALLOWED_DOMAINS || 'localhost:5173,localhost:4173,127.0.0.1:5173,127.0.0.1:4173').split(',').map(v => v.trim()).filter(Boolean),
  sessionTtlH: Number(process.env.SESSION_TTL_HOURS || 24 * 7),
  nonceTtlMs: 10 * 60 * 1000,
  prod: process.env.NODE_ENV === 'production',
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173').split(',')
}

const testDatabase = /(?:^|[_-])(test|audit|ci)(?:$|[_-])/.test(new URL(cfg.dbUrl).pathname.slice(1))
const testMode = !cfg.prod && process.env.SIM_TEST_MODE === '1' && testDatabase

/* One global region (ADR 0071). Unset OPENFUND_ROLES = every role. */
const region = regionConfig(process.env)
const pool = guardPool(new pg.Pool({ connectionString: cfg.dbUrl }), 'api')
/* fence: never serve a database claimed for another region */
await assertDatabaseRegion(pool, region.region)
const releaseCommit = () => releaseDiagnostics().commit
/* dedicated connections for the engine monitoring loop (SL/TP, liquidation,
   pending orders, risk sweeps): the loop is serial, so 3 covers its deepest
   nesting; it keeps risk processing out of the API pool's queue */
const loopPool = guardPool(new pg.Pool({ connectionString: cfg.dbUrl, max: 3 }), 'engine-loop')
/* Conduct clock. Production keeps ConductService's default real clock, so the
   daily close, weekend and news restrictions are unchanged. Only test mode
   (SIM_TEST_MODE + test database) gets a pinnable clock, so browser suites
   can cover the close window and the weekend without depending on the time
   they run (see test-clock.js and POST /internal/test-clock below). */
const testClock = testMode ? createTestClock({ initial: process.env.SIM_TEST_CLOCK || null }) : null
const conduct = testClock ? new ConductService(pool, { now: testClock.now }) : undefined
const engine = new Engine(pool, marketData, { loopPool, conduct })
const portfolio = new Portfolio(pool, marketData)
/* checkStreamSessions is a hoisted function declaration (session helpers below) */
const tradingStreams = createTradingStreamHub({ engine, checkSessions: (hashes, userId) => checkStreamSessions(hashes, userId) })
const asyncRoute = fn => (req, res, next) => Promise.resolve(fn(req, res)).catch(next)
const app = express()
app.disable('x-powered-by')
/* OPS N5: a request id on every request and response; 5xx and slow requests logged as JSON */
app.use(requestContext())
app.set('trust proxy', 1)
/* ADR 0071: browser navigation on an alias host → 301 to the single
   canonical origin (machine paths and non-GET methods are never redirected) */
app.use(canonicalHostMiddleware(process.env))
/* The trusted visitor country selects a default language only. The raw
   CF-IPCountry header is removed before routing (ADR 0043 / ADR 0071). */
const geoCountry = countryResolver(process.env, { loadDb: async p => loadIpDatabase(p) })
app.use(trustedCountryMiddleware(geoCountry))
/* GLOBAL behind Cloudflare: the visitor IP from CF-Connecting-IP, only when the
   connecting hop is a Cloudflare address (OF-2026-11-08/-19); before every limiter */
app.use(cloudflareClientIpMiddleware())
/* worker processes (no `http` role) expose only liveness and status */
app.use(httpRoleGate(region))
app.use((req,res,next) => {
  const origin = req.headers.origin
  if (origin && !['GET','HEAD','OPTIONS'].includes(req.method)) {
    const sameOrigin = origin === `${req.protocol}://${req.get('host')}`
    if (!sameOrigin && !cfg.corsOrigins.includes(origin)) return res.status(403).json({ error:'invalid_origin' })
  }
  next()
})

/* ---------- security headers ----------
   CSP allows same-origin scripts/workers/frames (the shared terminal
   runs in a same-origin iframe; its boot logic is the external
   legacy/react-boot.js and its dynamic data a non-executable JSON
   island), the hashed theme pre-paint script in index.html, inline
   styles (Vite + component styles), CMS-hosted images (Directus) and
   wss for the live market stream. CSP_EXTRA_CONNECT (comma-separated
   origins) widens connect-src for non-HTTPS local CMS deployments.
   Nothing cross-origin may script or frame us.

   APPLICATION DOCUMENTS ONLY (the /react/ HTML shell, which the srcDoc
   terminal inherits) additionally allow:
    - 'unsafe-eval' in script-src: the vendored Vela/Pine engine
      (same-origin trusted bundle) compiles indicator scripts with
      `new Function` — a computation path, not an injection surface;
    - sha256 hashes of the LANDING legacy scripts: the landing injects
      them inline (fetch → textContent) so their execution is
      synchronous with the mount check — a route change can never let
      them boot against a removed DOM (a <script src> element has an
      unavoidable fetch→execute gap). The hashes are computed at server
      startup from the exact files that ship in react/legacy/, so the
      policy allows precisely those scripts and nothing else.
   API responses keep the fully strict policy. */
/* Hash the exact inline pre-paint script in the served build. Locale and
   routing changes alter those bytes; a stale literal hash would silently
   block legacy bookmark recovery and the no-flash direction setup. */
const bootScript = fs.readFileSync(new URL('../../react/index.html', import.meta.url), 'utf8').match(/<script>([\s\S]*?)<\/script\s*>/i)?.[1]
if (!bootScript) throw Error('Frontend pre-paint script missing from react/index.html')
const CSP_THEME_BOOT_HASH = "'sha256-" + crypto.createHash('sha256').update(bootScript).digest('base64') + "'"
const legacyScriptHashes = () => {
  const dir = fileURLToPath(new URL('../../react/legacy', import.meta.url))
  const names = ['locale.js', 'app.js', 'features.js', 'market.js', 'motion.js']
  const hashes = []
  for (const name of names) {
    try {
      /* hash the EXACT text the landing injects: file code + the
         deterministic relative sourceURL suffix (Landing.tsx must keep
         this suffix byte-identical) */
      const code = fs.readFileSync(path.join(dir, name))
      const injected = Buffer.concat([code, Buffer.from('\n//# sourceURL=legacy/' + name)])
      hashes.push("'sha256-" + crypto.createHash('sha256').update(injected).digest('base64') + "'")
    } catch { /* file absent from this build — the landing degrades to its error path */ }
  }
  return hashes.join(' ')
}
const CSP_LEGACY_HASHES = legacyScriptHashes()
const cspExtraConnect = (process.env.CSP_EXTRA_CONNECT || '').split(',').map(v => v.trim()).filter(Boolean).join(' ')
/* WalletConnect v2 loads its Verify API in an iframe; allowed only when a
   WalletConnect Cloud project id is configured (remote wallets enabled). */
const cspList = name => (process.env[name] || '').split(',').map(v => v.trim()).filter(v => /^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(v)).join(' ')
/* CSP_EXTRA_SCRIPT_SRC / CSP_EXTRA_FRAME_SRC: https origins (no paths, no
   wildcards) for the approved DePay widget, e.g. https://integrate.depay.com.
   Unset = nothing cross-origin may script or frame the application. */
const cspExtraScript = cspList('CSP_EXTRA_SCRIPT_SRC')
const cspExtraFrame = cspList('CSP_EXTRA_FRAME_SRC')
const cspWalletFrames = process.env.VITE_WALLETCONNECT_PROJECT_ID ? ' https://verify.walletconnect.org https://verify.walletconnect.com' : ''
const buildCsp = (allowEval) =>
  "default-src 'self'; script-src 'self' " + (cspExtraScript ? cspExtraScript + ' ' : '') + CSP_THEME_BOOT_HASH + (allowEval ? " 'unsafe-eval' " + CSP_LEGACY_HASHES : '') + "; style-src 'self' 'unsafe-inline'; " +
  "img-src 'self' data: blob: https:" + (cspExtraConnect ? ' ' + cspExtraConnect : '') + "; connect-src 'self' https: wss:" + (cspExtraConnect ? ' ' + cspExtraConnect : '') + "; " +
  "worker-src 'self' blob:; frame-src 'self'" + (cspExtraFrame ? ' ' + cspExtraFrame : '') + cspWalletFrames + "; frame-ancestors 'self'" + (cspCmsAncestor ? ' ' + cspCmsAncestor : '') + "; " +
  "object-src 'none'; base-uri 'self'; form-action 'self'"
/* Directus Studio visual editing (ADR 0038) frames the site from the
   configured CMS origin. Only that one origin is added to frame-ancestors;
   X-Frame-Options is omitted when it is set, because SAMEORIGIN would
   override the CSP allowance in the browsers that honour both. Without a
   configured CMS origin the policy stays exactly as before. */
let cspCmsAncestor = ''
try { cspCmsAncestor = runtimeCmsUrl(process.env, cfg.prod) } catch { cspCmsAncestor = '' }
/* CSP_EXTRA_FRAME_ANCESTORS: exact origins allowed to frame the site, e.g.
   the Backstage owner console's read-only Content preview. https only in
   production; http loopback only outside it. Paths/wildcards are dropped. */
const extraAncestors = (process.env.CSP_EXTRA_FRAME_ANCESTORS || '').split(',').map(v => v.trim()).filter(v =>
  /^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(v) || (!cfg.prod && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(v)))
if (extraAncestors.length) cspCmsAncestor = [cspCmsAncestor, ...extraAncestors].filter(Boolean).join(' ')
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  if (!cspCmsAncestor) res.setHeader('X-Frame-Options', 'SAMEORIGIN')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  /* browser features the site never uses are switched off for it and every
     frame it embeds (security audit 2026-11; wallets need none of them) */
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), browsing-topics=()')
  res.setHeader('Content-Security-Policy', buildCsp(false))
  if (cfg.prod) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
  next()
})
app.use('/products', express.json({ limit: '2mb' }))
app.use('/auth/profile', express.json({ limit: '512kb' })) /* avatar data URLs */
app.use('/chart/workspaces', express.json({ limit: '256kb' }))
app.use('/admin/migration/firms', express.json({ limit: '300kb' })) /* firm logos (≤ 200 KB, base64) */
/* chart workspace entries (200 KB cap per entry) */
/* the DePay callback is signed over its exact bytes: keep the raw body for that one route */
/* DePay signs the exact request bytes: keep the raw body for its routes */
/* every DePay-signed path (canonical + aliases), from purchases.js */
app.use(express.json({ limit: '32kb', verify: (req, res, buf) => { if (DEPAY_SIGNED_PATHS.has(req.path)) req.rawBody = buf } }))

/* ---------- CORS (credentials for session cookies) ---------- */
app.use((req, res, next) => {
  const origin = req.headers.origin
  if (origin && cfg.corsOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin)
    res.setHeader('Vary', 'Origin')
    res.setHeader('Access-Control-Allow-Credentials', 'true')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Idempotency-Key, X-Openfund-Chart-User')
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS')
  }
  if (req.method === 'OPTIONS') return res.sendStatus(204)
  next()
})

/* ---------- rate limiting (per client IP and route) ----------
   Counters are shared and persistent (rate-limit-store.js, PostgreSQL):
   they survive restarts and hold across instances. Test mode
   (SIM_TEST_MODE + test database, never production) widens this limiter
   and starts each boot with empty counters. */
const limitScale = testMode ? 50 : 1
await configureRateLimitStore(pool, { testMode })
configureAdminOperators(pool)
setInterval(() => sweepRateLimits(pool).catch(e => console.error('[rate-limit] sweep failed', e.message)), 10 * 60_000).unref()
const limit = max => routeLimit(max)

/* audit writes never fail the request, but a failed write is counted and
   logged (observability.js) instead of disappearing silently */
/* an admin action records the operator its credential proved (FIX8) */
const audit = (action, userId = null, req = null, details = {}) =>
  pool.query('INSERT INTO audit_log (action, user_id, ip, details) VALUES ($1,$2,$3,$4)',
    [action, userId, req?.ip || null, JSON.stringify(auditDetails(req, details))]).catch(error => recordFailure('audit_insert_failure', { action, error }))

/* ---------- session helpers ---------- */
const COOKIE = 'openfund_session'
const sha = (v) => crypto.createHash('sha256').update(v).digest('hex')
const newSessionId = () => crypto.randomBytes(32).toString('base64url')

function setSessionCookie(res, sid) {
  res.cookie ??= null;
  // express's res.cookie is set by cookie-parser? no — use manual header
  res.setHeader(
    "Set-Cookie",
    `${COOKIE}=${sid}; HttpOnly; Path=/; Max-Age=${cfg.sessionTtlH * 3600}; SameSite=Lax${cfg.prod ? "; Secure" : ""}`,
  );
}
const clearSessionCookie = (res) =>
  res.setHeader(
    "Set-Cookie",
    `${COOKIE}=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax${cfg.prod ? "; Secure" : ""}`,
  );

function parseCookie(header) {
  const out = {}
  for (const part of String(header || '').split(';')) {
    const [k, ...v] = part.trim().split('=')
    if (k) out[k] = v.join('=')
  }
  return out
}

function sanitizeCookieCode(req) {
  const header = String(req.headers.cookie || '')
  const match = header.match(/(?:^|;\s*)of_ref=([^;]+)/)
  return match ? (sanitizeCode(decodeURIComponent(match[1])) || null) : null
}

/* auth_sessions.last_seen is activity bookkeeping only (nothing reads it for
   authorization or expiry), so it is written at most once per minute per
   session instead of on every authenticated request and stream tick. The
   session itself is still read and validated on every request. */
const SESSION_TOUCH_MS = 60_000
const sessionTouched = new Map()   /* id_hash → last last_seen write (ms) */
setInterval(() => {
  const cutoff = Date.now() - SESSION_TOUCH_MS
  for (const [h, t] of sessionTouched) if (t < cutoff) sessionTouched.delete(h)
}, SESSION_TOUCH_MS).unref()
function touchSessions(hashes) {
  const now = Date.now(), due = []
  for (const h of hashes) {
    if (now - (sessionTouched.get(h) ?? 0) < SESSION_TOUCH_MS) continue
    sessionTouched.set(h, now); due.push(h)
  }
  if (!due.length) return Promise.resolve()
  return pool.query('UPDATE auth_sessions SET last_seen = now() WHERE id_hash = ANY($1)', [due]).catch(() => {
    for (const h of due) sessionTouched.delete(h)   /* retry on the next request */
  })
}

async function userFromSession(req) {
  const sid = parseCookie(req.headers.cookie)[COOKIE]
  if (!sid) return null
  const hash = sha(sid)
  const { rows } = await pool.query(
    `SELECT s.user_id, u.wallet_address, u.display_name, u.avatar_url, u.status, u.created_at, u.last_login_at,
            (s.expires_at > now()) AS valid
       FROM auth_sessions s JOIN openfund_users u ON u.id = s.user_id
      WHERE s.id_hash = $1`, [hash])
  const row = rows[0]
  if (!row || !row.valid) return null
  await touchSessions([hash])
  return row
}

/* stream session check: the same validity rule as userFromSession followed
   by the stream's `status === 'active'` gate, for every open stream of one
   trading scope in a single query. Returns the set of still-valid hashes. */
async function checkStreamSessions(hashes, userId) {
  const { rows } = await pool.query(
    `SELECT s.id_hash FROM auth_sessions s JOIN openfund_users u ON u.id = s.user_id
      WHERE s.id_hash = ANY($1) AND s.user_id = $2 AND s.expires_at > now() AND u.status = 'active'`,
    [hashes, userId])
  const valid = new Set(rows.map(r => r.id_hash))
  await touchSessions(valid)
  return valid
}

const requireAuth = async (req, res, next) => {
  try {
    const user = await userFromSession(req)
    if (!user) return res.status(401).json({ error: 'unauthenticated' })
    if (user.status === 'suspended') {
      clearSessionCookie(res)
      return res.status(403).json({ error: 'account_suspended' })
    }
    req.user = user
    next()
  } catch (e) {
    res.status(500).json({ error: 'internal' })
  }
}

/* Wallet authentication is Arbitrum One only (chain 42161). The map keeps
   the multi-chain shape for future networks, but only chains listed here
   are accepted: a SIWE message for any other chain id is rejected with
   `invalid_chain` before any signature work. The public client is used
   for EIP-1271 / ERC-6492 contract-wallet checks; AUTH_RPC_URL optionally
   points it at a dedicated Arbitrum endpoint. */
const AUTH_CHAINS = [arbitrum]
const clients = new Map(AUTH_CHAINS.map(chain => [chain.id, createClient({ chain, transport: http(process.env.AUTH_RPC_URL || undefined, { timeout: 5000, retryCount: 0 }) })]))

import { referralRoutes, attributeReferral, sanitizeCode } from './referrals.js'
import { siteSearchRoutes, siteSearchAdminRoutes, pruneSearchStats } from './site-search.js'

/* =================  AUTH  ================= */

/* 1 — nonce */
app.post("/auth/nonce", limit(60), async (req, res) => {
  try {
    const address = String(req.body?.address || "").toLowerCase();
    if (!isHex(address) || address.length !== 42)
      return res.status(400).json({ error: "invalid_address" });
    const nonce = crypto
      .randomBytes(16)
      .toString("hex"); /* alphanumeric per EIP-4361 */
    await pool.query(
      "INSERT INTO auth_nonces (nonce, address, expires_at) VALUES ($1,$2, now() + $3::interval)",
      [nonce, address, `${cfg.nonceTtlMs} milliseconds`],
    );
    res.json({ nonce, expiresInMs: cfg.nonceTtlMs });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "internal" });
  }
});

/* 2 — verify SIWE */
app.post("/auth/verify", limit(60), async (req, res) => {
  try {
    const { message, signature } = req.body || {};
    if (typeof message !== "string" || !isHex(signature))
      return res.status(400).json({ error: "invalid_payload" });

    const parsed = parseSiweMessage(message);
    if (!parsed.address)
      return res.status(400).json({ error: "invalid_message" });
    if (!parsed.nonce) return res.status(400).json({ error: "missing_nonce" });
    if (!cfg.domains.includes(parsed.domain))
      return res.status(400).json({ error: "invalid_domain" });
    const client = clients.get(Number(parsed.chainId));
    if (!client) return res.status(400).json({ error: "invalid_chain" });
    let uri;
    try {
      uri = new URL(parsed.uri);
    } catch {
      return res.status(400).json({ error: "invalid_uri" });
    }
    if (
      uri.host !== parsed.domain ||
      !["http:", "https:"].includes(uri.protocol) ||
      (cfg.prod && uri.protocol !== "https:")
    )
      return res.status(400).json({ error: "invalid_uri" });
    const now = Date.now();
    if (
      parsed.version !== "1" ||
      !parsed.issuedAt ||
      !Number.isFinite(+parsed.issuedAt) ||
      +parsed.issuedAt > now + 60000 ||
      now - +parsed.issuedAt > cfg.nonceTtlMs ||
      (parsed.expirationTime && +parsed.expirationTime <= now) ||
      (parsed.notBefore && +parsed.notBefore > now)
    )
      return res.status(400).json({ error: "invalid_message_time" });

    /* nonce must exist, belong to this address, be fresh and unused */
    const { rows: nonceRows } = await pool.query(
      "SELECT address, used_at, expires_at FROM auth_nonces WHERE nonce = $1",
      [parsed.nonce],
    );
    const nonceRow = nonceRows[0];
    if (!nonceRow) return res.status(400).json({ error: "unknown_nonce" });
    if (nonceRow.used_at)
      return res.status(400).json({ error: "nonce_reused" });
    if (new Date(nonceRow.expires_at) < new Date())
      return res.status(400).json({ error: "nonce_expired" });
    if (nonceRow.address !== parsed.address.toLowerCase())
      return res.status(400).json({ error: "nonce_address_mismatch" });

    /* cryptographic verification (viem handles EIP-1271 for contract wallets via client) */
    let ok = false;
    /* EOA signatures (EIP-191) are verified locally by ECDSA recovery, so an
       RPC outage never blocks ordinary wallet sign-in. Domain, URI, chain,
       times and nonce were validated above. Only when recovery does not match
       (contract wallets: EIP-1271 / ERC-6492) is the Arbitrum RPC consulted. */
    try {
      ok = (await recoverMessageAddress({ message, signature })).toLowerCase() === parsed.address.toLowerCase();
    } catch {
      ok = false;
    }
    if (!ok) try {
      ok = await verifySiweMessage(client, {
        address: parsed.address,
        message,
        signature,
        domain: parsed.domain,
        nonce: parsed.nonce,
      });
    } catch {
      ok = false;
    } /* malformed signature → invalid */
    if (!ok) {
      await audit("auth_failed", null, req, { address: parsed.address });
      return res.status(401).json({ error: "invalid_signature" });
    }

    /* burn the nonce */
    const consumed = await pool.query(
      "UPDATE auth_nonces SET used_at=now() WHERE nonce=$1 AND used_at IS NULL AND expires_at > now() AND address=$2 RETURNING nonce",
      [parsed.nonce, parsed.address.toLowerCase()],
    );
    if (!consumed.rowCount)
      return res.status(400).json({ error: "nonce_reused" });

    /* one wallet = one user (normalized lowercase, unique constraint is the final guard) */
    const address = parsed.address.toLowerCase();
    /* referral attribution only applies to a FIRST-TIME account: check existence
       before the upsert so a later sign-in can never re-attribute */
    const knownUser = await pool.query('SELECT id FROM openfund_users WHERE wallet_address = $1', [address])
    const { rows } = await pool.query(
      `INSERT INTO openfund_users (wallet_address, wallet_chain, last_login_at)
       VALUES ($1, $2, now())
       ON CONFLICT (wallet_address)
       DO UPDATE SET last_login_at = now(), updated_at = now(), wallet_chain = EXCLUDED.wallet_chain
       RETURNING id, wallet_address, status, display_name, created_at, last_login_at`,
      [address, parsed.chainId],
    );
    const user = rows[0];
    if (user.status === "suspended") {
      await audit("auth_blocked_suspended", user.id, req, {});
      return res.status(403).json({ error: "account_suspended" });
    }

    /* ADR 0062: signing in no longer creates a trading account. A trader
       requests a Free Trial (POST /trials) or buys a challenge. Only test mode
       (SIM_TEST_MODE + test database) keeps provisioning the engine's internal
       practice account, the fixture the backend and browser suites trade on. */
    if (testMode) {
      const demo = await engine.ensureDemoAccount(user.id).catch((e) => {
        console.error(e);
        return null;
      });
      if (!demo) return res.status(500).json({ error: "internal" });
    }

    /* Growth Partner attribution: recorded once, server-side, from the of_ref
       cookie; self-referral and repeat attribution are impossible (see referrals.js) */
    if (knownUser.rowCount === 0) {
      const attributed = await attributeReferral(pool, req, { newUserId: user.id, walletAddress: address });
      if (attributed) await audit('referral_attributed', user.id, req, { code: sanitizeCookieCode(req) });
      /* Brand Ambassador attribution (approved ambassador codes only) */
      if (await attributeAmbassador(pool, req, { newUserId: user.id }))
        await audit('ambassador_attributed', user.id, req, { code: sanitizeCookieCode(req) });
    }

    const sid = newSessionId();
    await pool.query(
      "INSERT INTO auth_sessions (id_hash, user_id, expires_at, user_agent, ip) VALUES ($1,$2, now() + $3::interval, $4, $5)",
      [
        sha(sid),
        user.id,
        `${cfg.sessionTtlH} hours`,
        String(req.headers["user-agent"] || "").slice(0, 200),
        req.ip || null,
      ],
    );
    setSessionCookie(res, sid);
    await audit("auth_login", user.id, req, { address });
    res.json({
      user: {
        id: user.id,
        walletAddress: user.wallet_address,
        displayName: user.display_name,
        createdAt: user.created_at,
      },
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "internal" });
  }
});

/* 3 — me (+ challenges, ownership enforced by session join) */
app.get('/auth/me', requireAuth, asyncRoute(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT c.id, c.status, c.stage, c.account_size_usd, c.demo_account_id, c.purchase_order_id,
            c.created_at, c.started_at, c.completed_at, c.expires_at, c.rules_snapshot,
            p.slug AS plan_slug, p.name AS plan_name, p.configuration AS plan_configuration
       FROM openfund_challenges c JOIN challenge_plans p ON p.id = c.challenge_plan_id
      WHERE c.user_id = $1 ORDER BY c.created_at DESC`, [req.user.user_id])
  res.json({
    user: {
      id: req.user.user_id,
      walletAddress: req.user.wallet_address,
      displayName: req.user.display_name,
      avatarUrl: req.user.avatar_url,
      status: req.user.status,
      createdAt: req.user.created_at,
      lastLoginAt: req.user.last_login_at
    },
    challenges: rows
  })
}))

/* 3b — profile editing (display name + avatar; wallet identity is immutable) */
const AVATAR_MAX_BYTES = 256 * 1024
const isValidAvatar = (v) =>
  typeof v === 'string' &&
  (v.startsWith('https://') && v.length <= 500 ||
   /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(v) && Buffer.byteLength(v, 'utf8') <= AVATAR_MAX_BYTES + 64)
app.patch('/auth/profile', limit(30), requireAuth, asyncRoute(async (req, res) => {
  const { displayName, avatarUrl } = req.body || {}
  const sets = []
  const params = [req.user.user_id]
  if (displayName !== undefined) {
    if (displayName !== null && (typeof displayName !== 'string' || displayName.trim().length === 0 || displayName.trim().length > 60))
      return res.status(400).json({ error: 'invalid_display_name' })
    params.push(displayName === null ? null : displayName.trim())
    sets.push(`display_name=$${params.length}`)
  }
  if (avatarUrl !== undefined) {
    if (avatarUrl !== null && !isValidAvatar(avatarUrl)) return res.status(400).json({ error: 'invalid_avatar' })
    params.push(avatarUrl)
    sets.push(`avatar_url=$${params.length}`)
  }
  if (!sets.length) return res.status(400).json({ error: 'nothing_to_update' })
  await pool.query(`UPDATE openfund_users SET ${sets.join(', ')}, updated_at=now() WHERE id=$1`, params)
  await audit('profile_updated', req.user.user_id, req, { fields: { displayName: displayName !== undefined, avatarUrl: avatarUrl !== undefined } })
  const { rows: [u] } = await pool.query('SELECT display_name, avatar_url FROM openfund_users WHERE id=$1', [req.user.user_id])
  res.json({ displayName: u.display_name, avatarUrl: u.avatar_url })
}))

/* 4 — logout */
app.post('/auth/logout', asyncRoute(async (req, res) => {
  const sid = parseCookie(req.headers.cookie)[COOKIE]
  if (sid) {
    const { rows } = await pool.query('DELETE FROM auth_sessions WHERE id_hash = $1 RETURNING user_id', [sha(sid)])
    sessionTouched.delete(sha(sid))
    tradingStreams.revokeSession(sha(sid))   /* open streams of this session end now */
    if (rows[0]) await audit('auth_logout', rows[0].user_id, req, {})
  }
  clearSessionCookie(res)
  res.json({ ok: true })
}))

/* =================  TRADING (auth-guarded, server-authoritative)  ================ */

/* position/order ids are uuids: anything else is not found, never a cast error */
/* per-client ceiling for object-scoped trading/portfolio routes (each call
   reads or locks rows): generous for a human trader, bounded for scripts.
   express-rate-limit keyed by the same req.ip as limit(); widened in test mode */
const objectRouteLimit = limiter('object-route', { windowMs: 60_000, limit: 240 * limitScale, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'rate_limited' } })
const uuidParam = (req, res, next) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(req.params.id) ? next() : res.status(404).json({ error: 'not_found' })
const tradingAuth = async (req, res, next) => {
  try {
    const user = await userFromSession(req)
    if (!user) return res.status(401).json({ error: 'unauthenticated' })
    if (user.status === 'suspended') return res.status(403).json({ error: 'account_suspended' })
    if(req.path.startsWith('/trading')) {
      const refs = [req.query.account, req.body?.accountId, req.body?.account_id].filter(x => x != null)
      if (refs.some(x => typeof x !== 'string' || !x || x !== refs[0])) return res.status(400).json({error:'invalid_account'})
      const accountRef = refs[0]
      if(req.body?.product && req.body.product!=='prop')return res.status(403).json({error:'wrong_product_context'});
      /* a malformed account reference is not found (never a uuid cast error / 500) */
      if(accountRef && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(accountRef))) return res.status(404).json({error:'account_not_found'})
      if(accountRef && (await engine.getAccount(user.user_id))?.id!==accountRef){
        /* account references resolve in two shapes: the demo trading
           account id, or the openfund_challenges id the UI carries in
           its URL (journal/evaluation scope) — both must be owned */
        const ownedAccount = await pool.query(
          `SELECT 1 FROM demo_accounts a JOIN openfund_challenges c ON c.demo_account_id=a.id
            WHERE a.id=$1 AND c.user_id=$2 AND a.account_type='challenge'`, [accountRef, user.user_id])
        if (ownedAccount.rowCount) { req.accountId = accountRef }
        else {
          const challenge = (await pool.query(
            `SELECT demo_account_id FROM openfund_challenges WHERE id=$1 AND user_id=$2`,
            [accountRef, user.user_id])).rows[0]
          if (challenge?.demo_account_id) req.accountId = challenge.demo_account_id
          else return res.status(404).json({error:'account_not_found'})
        }
      }
      // Explicit default demo references must also constrain object writes.
      req.expectedAccount = req.accountId ?? accountRef ?? null
    }
    req.user = user
    next()
  } catch { res.status(500).json({ error: 'internal' }) }
}

app.get('/accounts', limit(240), tradingAuth, asyncRoute(async (req,res) => {
  res.json(await accountDirectory(pool,engine,req.user))
}))

/* ============== CHALLENGES (evaluation lifecycle, session-scoped) ============== */

app.get('/challenges', limit(240), tradingAuth, asyncRoute(async (req, res) => {
  const list = await engine.challenges.listForUser(req.user.user_id)
  const views = []
  for (const c of list) {
    const state = c.demo_account_id ? await engine.state(req.user.user_id, c.demo_account_id) : null
    views.push(await engine.challenges.view(c, state))
  }
  res.json({ challenges: views })
}))

app.get('/challenges/:id', objectRouteLimit, tradingAuth, uuidParam, asyncRoute(async (req, res) => {
  const c = await engine.challenges.byId(req.params.id, req.user.user_id)
  if (!c) return res.status(404).json({ error: 'challenge_not_found' })
  const state = c.demo_account_id ? await engine.state(req.user.user_id, c.demo_account_id) : null
  res.json(await engine.challenges.view(c, state))
}))

/* created → started: provisions the trading account on first start,
   freezes the rules snapshot, sets the time limit (if any). Idempotent. */
app.post('/challenges/:id/start', objectRouteLimit, tradingAuth, uuidParam, limit(30), asyncRoute(async (req, res) => {
  const started = await engine.challenges.start(req.user.user_id, req.params.id)
  await audit('challenge_started', req.user.user_id, req, { challengeId: req.params.id, stage: started.stage })
  res.json({ ok: true, challenge: {
    id: started.id, status: started.status, stage: started.stage,
    accountId: started.demo_account_id, startedAt: started.started_at, expiresAt: started.expires_at } })
}))

app.post('/trading/preview', limit(240), tradingAuth, asyncRoute(async (req,res) => {
  res.json(await engine.previewOrder(req.user.user_id, req.body || {}, req.accountId || null))
}))

app.get('/trading/state', limit(240), tradingAuth, asyncRoute(async (req, res) => {
  const state = await engine.state(req.user.user_id, req.accountId || null)
  res.json(state)
}))

app.post('/trading/order', limit(30), tradingAuth, async (req, res) => {
  try {
    const key = req.headers['idempotency-key'] || null
    const out = await engine.submitOrder(req.user.user_id, req.body || {}, key, req.accountId || null)
    if (!out.ok) return res.status(400).json({ error: out.reason, order: out.order })
    res.json(out)
  } catch (e) {
    if (e.status) return res.status(e.status).json({ error: e.message })
    console.error(e)
    res.status(500).json({ error: 'internal' })
  }
})

app.post('/trading/positions/:id/close', objectRouteLimit, tradingAuth, uuidParam, async (req, res) => {
  try {
    const out = await engine.closePosition(req.user.user_id, req.params.id, { fraction:req.body?.fraction ?? 1, expectedAccount:req.expectedAccount, idempotencyKey:req.headers['idempotency-key'] || null })
    res.json(out)
  } catch (e) {
    if (e.status) return res.status(e.status).json({ error: e.message })
    res.status(500).json({ error: 'internal' })
  }
})

app.post('/trading/positions/:id/protection', objectRouteLimit, tradingAuth, uuidParam, async (req, res) => {
  try {
    const { sl, tp } = req.body || {}
    res.json(await engine.updateProtection(req.user.user_id, req.params.id, { sl, tp }, req.expectedAccount))
  } catch (e) {
    if (e.status) return res.status(e.status).json({ error: e.message })
    res.status(500).json({ error: 'internal' })
  }
})

// Read-only recovery after a cancellation response was lost. Scope by both owner and account.
app.get('/trading/orders/:id', objectRouteLimit, tradingAuth, uuidParam, asyncRoute(async (req, res) => {
  const account = req.accountId ?? (await engine.getAccount(req.user.user_id))?.id
  const { rows: [order] } = await pool.query(
    'SELECT id, account_id, status FROM trading_orders WHERE id=$1 AND user_id=$2 AND account_id=$3',
    [req.params.id, req.user.user_id, account])
  if (!order) return res.status(404).json({ error: 'order_not_found' })
  res.set('Cache-Control', 'no-store').json(order)
}))

app.post('/trading/orders/:id/cancel', objectRouteLimit, tradingAuth, uuidParam, async (req, res) => {
  try {
    res.json(await engine.cancelOrder(req.user.user_id, req.params.id, req.expectedAccount))
  } catch (e) {
    if (e.status) return res.status(e.status).json({ error: e.message })
    res.status(500).json({ error: 'internal' })
  }
})

/* SSE live stream: account + positions + orders pushed on change (1 s heartbeat) */
app.get("/trading/stream", limit(60), tradingAuth, async (req, res) => {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  res.write("retry: 3000\n\n");
  /* one state computation per account scope per tick, shared by every tab
     of that scope; session re-checked before each push (trading-stream.js) */
  tradingStreams.attach(req, res, {
    sidHash: sha(parseCookie(req.headers.cookie)[COOKIE]),
    userId: req.user.user_id,
    accountId: req.accountId || null,
  });
});

/* test-only price injection seam — enabled ONLY with SIM_TEST_MODE=1
   (never active in production): lets engine tests drive deterministic marks.
   INTERNAL_API_TOKEN (optional) adds defense-in-depth auth to the seam
   even in test deployments (constant-time compare; see auth-hygiene.js). */
const internalAuth = internalTokenGuard()
if (testMode) {
  /* test-mode calendar fixture (ADR 0079): automatic-source coverage with no
     events, so disposable test databases keep selling news-dependent plans.
     SIM_TEST_MODE + test database only (the refresh never runs there); a
     production server never reaches this block. Its retrieval time stays
     fresh while the test server runs. */
  const coverTest = (at = null) => pool.query(`INSERT INTO economic_calendar_coverage (source, covers_from, covers_to, event_count, actor, imported_at)
              SELECT $1, coalesce($2::timestamptz, now()) - interval '1 day', coalesce($2::timestamptz, now()) + interval '60 days', 0, 'sim-test-mode', coalesce($2::timestamptz, now())
               WHERE NOT EXISTS (SELECT 1 FROM economic_calendar_coverage WHERE source = $1
                                    AND covers_from <= coalesce($2::timestamptz, now()) - interval '2 hours'
                                    AND covers_to >= coalesce($2::timestamptz, now()) + interval '30 days')`, [RULE_SOURCE, at == null ? null : new Date(at).toISOString()])
  const freshenTest = () => pool.query(`UPDATE economic_calendar_coverage SET imported_at = greatest(imported_at, now()) WHERE source = $1 AND actor = 'sim-test-mode'`, [RULE_SOURCE])
  coverTest().then(freshenTest).catch(e => console.error('[test-mode] calendar fixture failed', e.message))
  setInterval(() => freshenTest().catch(() => {}), 5 * 60_000).unref()
  /* the same empty test-mode coverage, around the pinned conduct clock */
  const coverPinned = at => coverTest(at)
  if (testClock.state().pinned) coverPinned(testClock.now()).catch(e => console.error('[test-mode] clock coverage failed', e.message))
  /* test-only conduct clock seam: { at: ISO | epoch ms } pins the conduct
     clock (frozen), { at: null } returns it to its start-up state */
  app.post('/internal/test-clock', internalAuth, asyncRoute(async (req, res) => {
    let state
    try { state = testClock.set(req.body?.at ?? null) } catch { return res.status(400).json({ error: 'invalid_instant' }) }
    if (state.pinned) await coverPinned(testClock.now())
    res.json(state)
  }))
  app.post('/internal/inject-price', internalAuth, (req, res) => {
    const { symbol, price, metadata } = req.body || {}
    if (typeof symbol !== 'string' || price == null) return res.status(400).json({ error: 'invalid' })
    if (metadata) marketData.markets.set(symbol, { symbol, base: metadata.base, group: metadata.group, maxLeverage: metadata.maxLeverage, isOpen: true })
    marketData.injectPrice(symbol, String(price))
    res.json({ ok: true })
  })
  /* test-only purchase confirmation seam — SIM_TEST_MODE=1 + test database,
     never active in production: lets browser/E2E tests drive the full
     purchase lifecycle without a real chain (same gate as inject-price) */
  app.post('/internal/confirm-order', internalAuth, asyncRoute(async (req, res) => {
    const { orderId, txHash } = req.body || {}
    if (!orderId || !txHash) return res.status(400).json({ error: 'invalid' })
    const user = await userFromSession(req)
    if (!user) return res.status(401).json({ error: 'unauthenticated' })
    const result = await confirmPurchase(pool, {
      orderId, userId: user.user_id,
      evidence: {
        txHash, chainId: Number(process.env.PURCHASE_PAYMENT_CHAIN || 42161),
        blockNumber: 1, fromAddress: user.wallet_address, toAddress: null,
        amount: null, tokenAddress: null, blockTimestamp: new Date().toISOString(),
      },
      source: 'test_seam',
    })
    res.json(result)
  }))
}

/* ============== PORTFOLIO (journal-core analytics, ownership-scoped) ============== */

app.get('/portfolio/overview', limit(240), tradingAuth, asyncRoute(async (req, res) => {
  const ov = await portfolio.overview(req.user.user_id)
  if (!ov) return res.status(404).json({ error: 'account_not_found' })
  res.json(ov)
}))

app.get('/portfolio/buckets', limit(240), tradingAuth, asyncRoute(async (req, res) => {
  res.json(await portfolio.buckets(req.user.user_id))
}))

app.get('/portfolio/trades', limit(240), tradingAuth, asyncRoute(async (req, res) => {
  const q = req.query
  res.json(await portfolio.history(req.user.user_id, {
    limit: Math.min(Math.max(Math.trunc(Number(q.limit)) || 25, 1), 100),
    offset: Math.min(Math.max(Math.trunc(Number(q.offset)) || 0, 0), 1_000_000),
    side: ['long', 'short'].includes(q.side) ? q.side : null,
    market: q.market || null,
    status: ['open', 'closed', 'liquidated'].includes(q.status) ? q.status : null,
    from: q.from || null, to: q.to || null,
    sort: ['closed_desc', 'opened_asc', 'pnl_desc', 'pnl_asc'].includes(q.sort) ? q.sort : 'closed_desc'
  }))
}))

app.get('/portfolio/trades/:id', objectRouteLimit, tradingAuth, uuidParam, asyncRoute(async (req, res) => {
  const d = await portfolio.details(req.user.user_id, req.params.id)
  if (!d) return res.status(404).json({ error: 'not_found' })
  res.json(d)
}))

app.put('/portfolio/notes', limit(60), tradingAuth, asyncRoute(async (req, res) => {
  const { tradeKey, notes, tags } = req.body || {}
  if (typeof tradeKey !== 'string' || !tradeKey.includes('|')) return res.status(400).json({ error: 'invalid_key' })
  res.json(await portfolio.upsertNote(req.user.user_id, tradeKey, notes, tags))
}))

app.use('/products/:product', productRoutes({ pool, portfolio, engine, auth: tradingAuth }))
app.use(referralRoutes({ pool, requireAuth, audit }))
app.use(purchaseRoutes({ pool, requireAuth, audit, limit, conduct }))
/* Labs: limited drops (ADR 0055); public counts only */
app.use(labRoutes({ pool, graceMinutes: () => purchaseConfig().lateGraceMinutes }))
app.use(rewardRoutes({ pool, requireAuth, audit, limit, md: marketData }))
app.use(certificateRoutes({ pool, requireAuth }))
app.use(trialRoutes({ pool, requireAuth, audit }))
/* ADR 0063: public on-chain certificates and trade records (Arbitrum Sepolia) */
const chainRecorder = new ChainRecorder({ pool })
app.use(chainRecordRoutes({ pool, recorder: chainRecorder }))
/* Trade Radar + heatmap: read-only public Hyperliquid data, one shared cache and socket */
const radar = createRadar()
app.use(radarRoutes({ radar, gainsMarkets: () => marketData.markets, marks: () => marketData.marks }))
app.use(chartWorkspaceRoutes({ pool, requireAuth, limit }))
/* Public Contact Us submissions (write-only; operators read via /admin/support or Directus) */
app.use(supportRoutes({ pool, limit, optionalUser: async req => (await userFromSession(req))?.user_id ?? null }))
app.use(supportInboxRoutes({ pool, requireAuth, limit }))
app.use(notificationRoutes({ pool, requireAuth, limit }))
/* Telegram channel (ADR 0088): link/unlink/preferences + the bot webhook; off without a token */
const telegram = telegramConfig(process.env)
/* every in-app notification (payouts, support, purchases, tournaments,
   challenge results) is also queued for a linked Telegram chat */
if (telegram.configured) registerNotificationAdapter(telegramNotificationAdapter)
/* /status, /positions and the daily summary read the same server state as the terminal */
const telegramDashboard = (userId, accountId) => engine.state(userId, accountId)
app.use(telegramRoutes({ pool, requireAuth, limit, config: telegram, dashboard: telegramDashboard, api: telegram.configured ? createTelegramApi({ token: telegram.token }) : null }))
/* Footprint (Hyperliquid order-flow analytics for the chart only). Read-only,
   isolated from the engine/accounts/payments; inert unless FOOTPRINT_ENABLED=1. */
const footprint = createFootprintService({ mainPool: pool })
app.use(footprint.router)
app.use('/governance', governanceRoutes({ pool, requireAuth, limit }))
/* Economy, Brand Ambassador, Verified Coach and Live Market Access */
const treasurySettings = treasuryConfig()
const treasury = new Treasury(pool, { config: treasurySettings,
  receivers: paymentChains().filter(c => c.chainId === treasurySettings.chainId).map(c => c.receiver).filter(Boolean) })
const live = liveConfig()
/* treasury wallets per network = the payment settlement receivers (one configuration) */
const treasuryNetworks = new TreasuryNetworks({ networks: treasuryNetworksConfig(paymentChains()) })
const economy = economyRoutes({ pool, treasury, treasuryNetworks, limit })
app.use(economy)
app.use(partnerRoutes({ pool, requireAuth, audit, limit }))
app.use(liveRoutes({ pool, requireAuth, treasury, marketData, limit, config: live }))
app.use('/admin/economy', economyAdminRoutes({ pool, treasury, onChange: () => economy.invalidate() }))
app.use('/admin/partners', partnerAdminRoutes({ pool }))
app.use('/admin/live', liveAdminRoutes({ pool, treasury, config: live }))
app.use('/admin/coupons', couponAdminRoutes({ pool }))
app.use(campaignRoutes({ pool, limit }))
app.use(guideRoutes({ pool, limit }))
app.use('/admin/payments', paymentAdminRoutes({ pool, verifier: (...a) => defaultPaymentVerifier()(...a) }))
app.use('/admin/support', supportAdminRoutes({ pool }))
app.use('/admin/operations', operationsAdminRoutes({ pool, engine, marketData,
  /* the refresh runs only with the market-data role and never in test mode */
  calendar: () => (hasRole(region, 'market-data') && process.env.SIM_TEST_MODE !== '1' ? informationalCalendar.health() : null),
  pools: () => ({ api: poolHealth(pool), loop: poolHealth(loopPool, 3) }) }))
app.use('/admin/certificates', certificateAdminRoutes({ pool }))
app.use('/admin/console', consoleAdminRoutes({ pool, engine, audit }))
app.use('/admin/chain-records', chainRecordAdminRoutes({ pool }))
/* funded-trader agreement: EOA signatures by local recovery, contract wallets via the RPC client (EIP-1271) */
app.use(fundedAgreementRoutes({ pool, requireAuth, limit, audit, verify: async ({ address, message, signature }) => {
  try { if ((await recoverMessageAddress({ message, signature })).toLowerCase() === String(address).toLowerCase()) return true } catch { /* fall through */ }
  const chainClient = clients.get(42161) ?? [...clients.values()][0]
  return verifyMessageAction(chainClient, { address, message, signature })
} }))
/* Migration to Openfund (ADR 0051): each region keeps its own requests and
   files (MIGRATION_STORAGE_* per runtime); evidence is deleted after retention */
const migrationStorage = createMigrationStorage(process.env)
app.use(migrationRoutes({ pool, requireAuth, limit, storage: migrationStorage, audit, raw: express.raw }))
app.use('/admin/migration', migrationAdminRoutes({ pool, storage: migrationStorage, audit }))
/* Openfund airdrop: certificate-based missions for challenge buyers, reviewed claims */
app.use(airdropRoutes({ pool, requireAuth, limit, audit }))
app.use('/admin/airdrop', airdropAdminRoutes({ pool, audit }))
const migrationPurgeTimer = setInterval(() => { purgeMigrationFiles(pool, migrationStorage).catch(e => console.error('[migration] purge', e.message)) }, 3_600_000)
migrationPurgeTimer.unref()
/* Openfund Premium League on the single global runtime. */
await ensureTournamentSeed(pool).catch(e => console.error('[tournament] seed', e.message))
app.use(tournamentRoutes({ pool, requireAuth, limit, audit }))
app.use('/admin/tournaments', tournamentAdminRoutes({ pool, audit }))
app.use('/admin/rewards', rewardAdminRoutes({ pool }))
const informationalCalendar = forexFactoryCalendar({ pool })
app.use('/api/calendar', limit(120), informationalCalendarRoutes({ Router: express.Router, pool, service: informationalCalendar }))
/* community news (ADR 0090): off until the owner sets X_BEARER_TOKEN */
const communityNews = new CommunityNews({ pool, token: process.env.X_BEARER_TOKEN, dailyPosts: process.env.X_DAILY_POSTS, markets: () => marketData.markets })
app.use('/api/community-news', limit(60), communityNewsRoutes({ Router: express.Router, service: communityNews }))
app.use('/admin/operators', express.json({ limit: '4kb' }))
app.use('/admin/operators', operatorAdminRoutes({ Router: express.Router, adminAuth, adminActor, audit, limiter, requireStepUp }))
app.use('/admin/runtime', runtimeAdminRoutes({ Router: express.Router, config: region, adminAuth }))
/* same-origin public CMS content with a last-known-good snapshot on the single runtime */
const cmsSnapshot = cmsSnapshotRoutes({ pool, origin: cmsSnapshotOrigin(process.env) })
app.use('/cms', limit(240), cmsSnapshot)
/* Open Oracle (ADR 0059, ADR 0080): Openfund's own composite prices from Gains, Hyperliquid, GMX, dYdX and Lighter.
   The market-data role runs the pricing service and executes on its usable
   composites; a process without that role can mirror another region's
   public stream (OPEN_ORACLE_UPSTREAM). MARKET_PRICE_SOURCE=gains restores
   Gains-only marks without a deploy of code. */
const oracleSettings = oracleConfig(process.env)
let oracle = null
if (oracleSettings.source === 'open-oracle') {
  if (hasRole(region, 'market-data')) marketData.attachOracle(oracle = createOpenOracle())
  else if (oracleSettings.upstream) oracle = new OracleMirror({ upstream: oracleSettings.upstream })
}
/* The market data routes are off on the simulation test server: its catalog is
   whatever the suites inject, and the browser suites pin the venue fixtures
   (the pages then use their fallback, as before). */
const oracleApi = oracleRoutes({ Router: express.Router, oracle: () => oracle, limit,
  marketApi: testMode ? null : oracleMarketData({ markets: () => marketData.markets, oracle: () => oracle, upstream: oracleSettings.upstream }) })
app.use(oracleApi)
/* site search: one published-only index and anonymous counts */
app.use(siteSearchRoutes({ pool, cms: cmsSnapshot, marketData, limit }))
app.use('/admin/search', siteSearchAdminRoutes({ pool }))
/* terminal Funding and Details tabs: documented Gains reads plus our own hourly funding samples */
app.use(marketFundingRoutes({ pool, marketData, limit }))
app.use('/admin/backstage', backstageReads({ pool }))
app.use('/admin', adminRoutes({ pool, audit, claimPayout: createPayoutClaimClient(), md: marketData }))

/* Public, read-only service status (ADR 0085); the monitor is set up after listen */
app.use(serviceStatusRoutes({ Router: express.Router, pool, limit, monitored: () => statusMonitored }))

/* Public, read-only: region, fixed mode and this process's roles. */
app.get('/runtime/status', (req, res) => { res.set('Cache-Control', 'no-store').json(statusBody(region)) })

/* Ingress diagnostics (ADR 0043): the caller's own forwarded hops, used once
   per platform to measure GEO_CLIENT_HOP. Never cached. */
app.get('/runtime/ingress', (req, res) => { res.set('Cache-Control', 'no-store').json(ingressReport(req, geoCountry)) })

/* Public release identity contains build metadata only, never runtime secrets. */
app.get('/version', (req, res) => {
  const release = releaseDiagnostics();
  res.set('Cache-Control','no-store').status(release.status === 'mismatch' ? 503 : 200).json(release);
});

/* Public sitemap and robots policy for the indexable website routes. */
seoRoutes(app, { publicOrigin: canonicalConfig(process.env)?.origin ?? null })

/* Public non-secret configuration is supplied at runtime, outside the
   immutable release payload. The HTML loads it before the React module.
   Both the clean root path and the legacy /react/ path serve it (cached
   legacy shells still request the old URL). */
/* geoLocale (ADR 0043) is the first-visit default from the trusted country,
   so the document is per visitor: private, never stored by a shared cache. */
const geoFallback = fallbackLocale(process.env)
runtimeConfigScript(process.env, cfg.prod) /* validates the configuration at boot */
const sendRuntimeConfig = (req, res) => {
  res.set('Cache-Control', 'private, no-store').type('application/javascript')
    .send(runtimeConfigScript(process.env, cfg.prod, { geoLocale: defaultLocale(req.trustedCountry, geoFallback) }))
}
app.get('/react/runtime-config.js', sendRuntimeConfig)
app.get('/runtime-config.js', sendRuntimeConfig)

/* health */
/* OPS N5: /health (Render's health check) and /ready share one bounded database
   check, so they always agree on the database; /live is process liveness only. */
app.get('/health', asyncRoute(async (req, res) => {
  const db = await checkDatabase(pool)
  res.set('Cache-Control', 'no-store').status(db.ok ? 200 : 503).json({ ok: db.ok, ts: Date.now(), ...(db.ok ? {} : { reason: db.reason }) })
}))
app.get('/live', (req, res) => res.set('Cache-Control', 'no-store').json({ ok: true, uptimeSeconds: Math.round(process.uptime()) }))
/* Readiness: database. Market data is reported, not required: without fresh
   authoritative marks execution is suspended, which is a valid serving state. */
async function readiness() {
  const dbCheck = await checkDatabase(pool), db = dbCheck.ok
  const now = Date.now()
  let fresh = 0, newest = null
  for (const [, m] of marketData.marks) { if (now - m.at < 5000) fresh++; newest = Math.max(newest ?? 0, m.at) }
  return {
    release: releaseCommit(),
    api: { ok: true }, database: { ok: db, ...(db ? {} : { reason: dbCheck.reason }) },
    pools: { api: poolHealth(pool), loop: poolHealth(loopPool, 3) },
    informationalCalendar: informationalCalendar.health(),
    engine: { role: hasRole(region, 'engine'), running: !!engine.running, lastPassAgeMs: engine.lastPassAt ? now - engine.lastPassAt : null },
    marketData: { role: hasRole(region, 'market-data'), markets: marketData.markets.size, freshMarks: fresh, newestMarkAgeMs: newest ? now - newest : null,
                  execution: fresh > 0 ? 'available_for_fresh_markets' : 'suspended_no_authoritative_marks',
                  priceSource: oracleSettings.source, oracle: oracle ? (({ running, markets, modes, mirror }) => ({ running, markets, modes, ...(mirror ? { mirror } : {}) }))(oracle.status()) : null },
  }
}
app.get('/ready', asyncRoute(async (req, res) => {
  const h = await readiness()
  res.set('Cache-Control', 'no-store').status(h.database.ok ? 200 : 503).json({ ok: h.database.ok, region: region.region, mode: MODE, ...h })
}))
app.get('/trading/health', limit(120), tradingAuth, async (req, res) => {
  const st = await engine.state(req.user.user_id)
  res.json({ ok: true, account: st.account != null, markets: marketData.markets.size })
})

/* Same-origin static hosting for Render.
   Clean public URLs: the app shell and its assets are served from the site
   root ('/assets/…', '/legacy/…', '/' → index.html) with a browser-history
   SPA fallback for deep routes. The legacy '/react' document prefix is
   permanently redirected to the clean root — the '#/…' route hash never
   reaches the server, so old bookmarks are recovered client-side by the
   pre-paint normalizer in the app shell. The '/react' static mount stays so
   assets referenced by already-cached legacy shells keep loading.
   HTML documents and the Pine computation worker get the application CSP
   (the engine compiles indicator scripts with `new Function`); every other
   asset and all API responses keep the fully strict policy. */
const reactDir = fileURLToPath(new URL('../../react', import.meta.url))
const reactStaticHeaders = (res, file) => {
  res.set('Cache-Control', staticCacheControl(file))
  if (file.endsWith('.html') || file.endsWith('openfund-pine-worker.min.js')) res.setHeader('Content-Security-Policy', buildCsp(true))
  /* static HTML files are app shells or legacy documents, never search results */
  if (file.endsWith('.html')) res.setHeader('X-Robots-Tag', 'noindex')
}
app.get(['/react', '/react/', '/react/index.html'], (req, res) => {
  /* the target is always this origin's root: '/' followed by the query (which
     starts with '?'), never a value that could start with '//' or a scheme */
  const queryAt = req.url.indexOf('?')
  res.redirect(308, '/' + (queryAt >= 0 ? req.url.slice(queryAt) : ''))
})
/* `index: false`: the root document is the site-document router's (a 302 to
   the visitor's language), never the bare app shell. /index.html stays the
   static shell (no-cache, so a release is picked up at once) and carries
   X-Robots-Tag: noindex, so it is never a duplicate in search results */
app.use('/react', express.static(reactDir, { setHeaders: reactStaticHeaders, index: false }))
app.use(express.static(reactDir, { setHeaders: reactStaticHeaders, index: false }))
/* Document navigations (GET/HEAD that accept HTML) are answered by the
   site-document router (site-pages.js): public pages with their own
   server-written head and main text, application routes as the app shell
   with noindex, duplicate addresses as redirects and anything else as a real
   404 in the solar-system theme. APIs, websockets and assets are matched
   earlier; non-HTML clients keep the strict JSON 404 below. */
app.use(siteDocuments({
  templatePath: path.join(reactDir, 'index.html'),
  publicOrigin: canonicalConfig(process.env)?.origin ?? null,
  defaultLocale: req => defaultLocale(req.trustedCountry, geoFallback),
  pool, csp: buildCsp(true),
}))

/* 404 + error safety (no stack leaks) */
/* no-store: a miss (e.g. a new asset hash requested from the old instance
   during deploy cutover) must never be cached by Cloudflare or the browser */
app.use((req, res) => res.set('Cache-Control', NO_STORE).status(404).json({ error: 'not_found' }))
app.use((err, req, res, next) => {
  /* ADR 0033 ownership fence: the account belongs to another region, or is fenced/quarantined */
  if (err.message === "account_not_writable_in_region") err.status = 409;
  if (err.code === "23514" && err.message === "account_permanently_disabled")
    err.status = 403;
  /* PostgreSQL class 22 (data exception: a malformed uuid, timestamp, byte
     sequence or numeric value from the request) is a client error, never a
     500; the message is replaced, so nothing about the query leaks */
  if (typeof err.code === "string" && err.code.startsWith("22") && !err.status) {
    log('warn', 'request_data_exception', { requestId: req.id, method: req.method, path: req.path, error: err.code });
    err.status = 400; err.message = "invalid_request";
  }
  /* safety net: a value decimal.js cannot read is a client error as well; the
     warning keeps an internal cause visible */
  if (!err.status && /^\[DecimalError\]/.test(String(err.message))) {
    log('warn', 'request_decimal_exception', { requestId: req.id, method: req.method, path: req.path });
    err.status = 400; err.message = "invalid_amount";
  }
  /* OPS N5: one structured, redacted line with the request id; no query values */
  if (!err.status) log('error', 'unhandled_error', { requestId: req.id, method: req.method, path: req.path, ...errorFields(err) });
  /* a browser navigation gets the themed error page with the same status */
  if (!res.headersSent && (req.method === 'GET' || req.method === 'HEAD') && /text\/html/.test(req.headers.accept || '')) {
    return sendError(res, err.status || 500, req.path.split('/')[1] || 'en');
  }
  res
    .status(err.status || 500)
    .json({ error: err.status ? err.message : "internal", ...(err.status && Array.isArray(err.reasons) ? { reasons: err.reasons } : {}) });
});

const server = app.listen(cfg.port, () =>
  console.log(`openfund-backend :${cfg.port}`),
);
/* payment readiness (names and missing fields only, never secret values):
   makes a disabled checkout diagnosable from the service log */
try {
  const r = paymentReadinessReport()
  console.log(`[payments] readiness: paymentsEnabled=${r.paymentsEnabled} depayEndpoints=${r.depayEndpoints} depayConfiguration=${r.depayConfiguration}`)
  for (const c of r.chains) console.log(`[payments] chain ${c.blockchain}: ${c.ready ? 'ready' : 'NOT ready, missing ' + c.missing.join(', ')}${c.warnings.length ? ' — ' + c.warnings.join('; ') : ''}`)
  for (const p of r.problems) console.warn(`[payments] ${p}`)
} catch (e) { console.error('[payments] readiness report failed', e.message) }
/* market data (authoritative server-side marks) + trading engine loop */
/* Each background job runs only when its role is enabled (ADR 0032). The
   GLOBAL default enables every role, so Render starts exactly what it did. */
console.log(`[region] ${region.region}, roles: ${region.roles.join(', ') || '(none)'}`)
if (hasRole(region, 'market-data')) marketData.bootstrap().catch(e => console.error('[market-data] bootstrap failed', e.message))
communityNews.start()
const stopCalendarRefresh = startForexFactoryRefresh(informationalCalendar, {
  enabled: hasRole(region, 'market-data') && process.env.SIM_TEST_MODE !== '1',
})
if (oracle) { oracle.start(); console.log(`[open-oracle] ${oracle instanceof OracleMirror ? `mirroring ${oracleSettings.upstream}` : 'pricing service started'}`) }
else console.log(`[open-oracle] not running (price source: ${oracleSettings.source}${hasRole(region, 'market-data') ? '' : ', no market-data role and no OPEN_ORACLE_UPSTREAM'})`)
if (hasRole(region, 'engine')) engine.start(1000)
/* the chain-records worker sends this region's queued records (one operator key per region) */
if (hasRole(region, 'engine')) chainRecorder.start()
/* challenge-event → notification relay: reads recorded events only */
if (hasRole(region, 'engine')) startNotificationRelay(pool)
/* Telegram relay, near-fail scan and rate-limited sender: committed rows only, never the trade transaction */
if (hasRole(region, 'engine')) startTelegram(pool, { config: telegram, dashboard: telegramDashboard })
console.log(`[telegram] ${telegram.configured ? `configured (${telegram.mode})` : 'not configured: TELEGRAM_BOT_TOKEN and TELEGRAM_BOT_USERNAME unset'}`)
if (hasRole(region, 'footprint')) footprint.start().catch(e => console.error('[footprint] start failed', e.message))
/* pending purchase orders past their expiry are swept to 'expired'
   (verified late payments are still accepted inside the grace window —
   see purchases.js confirmPurchase) */
const purchaseExpiryTimer = hasRole(region, 'purchase-expiry') ? setInterval(() => {
  /* a partially paid order (any confirmed allocation) never expires: it has
     its own balance deadline (payment-watcher.js reviewOverduePartialOrders) */
  pool.query(`UPDATE purchase_orders o SET status='expired' WHERE o.status='pending' AND o.expires_at < now()
                AND o.lifecycle_state NOT IN ('partially_paid','manual_review')
                AND NOT EXISTS (SELECT 1 FROM payment_allocations a WHERE a.purchase_order_id=o.id)`)
    .then(r => { if (r.rowCount) console.log(`[purchases] ${r.rowCount} pending order(s) expired`) })
    .catch(() => {})
}, 60_000) : null
purchaseExpiryTimer?.unref()
/* payment recovery: a payment that is mined but was never provisioned
   (frontend request lost, RPC down, not yet final) is re-verified on the
   chain until it provisions or becomes a reviewable rejection */
/* interval / minimum age are operator-tunable only to shorten test runs */
const recoveryEvery = Math.max(Number(process.env.PAYMENT_RECOVERY_INTERVAL_MS) || 60_000, 1000)
const recoveryMinAge = Math.max(Number(process.env.PAYMENT_RECOVERY_MIN_AGE_S) || 45, 1)
let recoveryRunning = false
const paymentRecoveryTimer = hasRole(region, 'payment-recovery') ? setInterval(async () => {
  if (recoveryRunning) return
  recoveryRunning = true
  let recoveryFailed = false
  try {
    const results = await Promise.allSettled([
      recoverPendingPayments({ pool, minAgeSeconds: recoveryMinAge, log: (order, err) => {
        recoveryFailed = true
        console.log('[payments] recovery', order, err)
        recordFailure('payment_recovery_failure', { action: 'reverify_order', error: { code: String(err || 'error').slice(0, 40) } })
      } }).then(r => { if (r.recovered) console.log('[payments] recovered ' + r.recovered + ' order(s)') }),
      reconcileStrandedPayments({ pool, log: (order, err) => {
        recoveryFailed = true
        recordFailure('payment_recovery_failure', { action: 'reconcile_stranded', error: err })
        console.log('[payments] reconcile', order, err)
      } }).then(r => { if (r.reconciled) console.log('[payments] reconciled ' + r.reconciled + ' stranded payment(s)') }),
      escalatePendingPayments(pool).then(r => { if (r.escalated) console.log('[payments] ' + r.escalated + ' payment(s) escalated to review after 20 minutes') }),
      reviewOverduePartialOrders(pool),
    ])
    const actions = ['sweep', 'reconcile_stranded', 'escalate', 'partial_deadline']
    results.forEach((result, index) => {
      if (result.status === 'rejected') recordFailure(index < 2 ? 'payment_recovery_failure' : 'payment_escalation_failure',
        { action: actions[index], error: result.reason })
    })
    if (!recoveryFailed && results.slice(0, 2).every(r => r.status === 'fulfilled')) recordSuccess('payment_recovery')
    if (results.slice(2).every(r => r.status === 'fulfilled')) recordSuccess('payment_escalation')
  } finally { recoveryRunning = false }
}, recoveryEvery) : null
paymentRecoveryTimer?.unref()
/* Openfund Pay treasury watcher: discovers inbound settlement-token
   transfers without a customer-submitted hash (ADR 0046). Leased per chain,
   so a second instance never scans the same cursor concurrently. */
let watcherScanFailed = false
const watcherConfig = watcherSettings()
const paymentWatcher = hasRole(region, 'payment-recovery') && watcherConfig.enabled
  ? createPaymentWatcher({ pool, chains: monitoredPaymentChains, settle: watcherSettle({ pool }), settings: watcherConfig,
      lateGraceMinutes: Number(process.env.PURCHASE_LATE_GRACE_MINUTES ?? 60) || 0,
      log: (level, ...a) => {
        if (level !== 'error') return console.log('[payments] watcher', level, ...a)
        watcherScanFailed = true
        recordFailure('payment_watcher_failure', { action: 'scan', error: { code: `chain ${a[0]}` } })
        /* the whole cause, secret-free (rpcErrorDetail): HTTP status, RPC code and the provider's message */
        log('error', 'payment_watcher_scan_failed', { chainId: a[0], detail: String(a[1] || 'error') })
      } })
  : null
let watcherRunning = false
const paymentWatcherTimer = paymentWatcher ? setInterval(() => {
  if (watcherRunning) return
  watcherRunning = true
  watcherScanFailed = false
  paymentWatcher.runOnce({ scheduled: true }).then(r => { finishWatcherPass(r, watcherScanFailed); const m = r.reduce((n, x) => n + (x.matched || 0), 0); if (m) console.log('[payments] watcher matched ' + m + ' transaction(s)') })
    .catch(e => recordFailure('payment_watcher_failure', { action: 'run', error: e }))
    .finally(() => { watcherRunning = false })
}, Math.max(Number(process.env.PAYMENT_WATCHER_INTERVAL_MS) || 30_000, 1000)) : null
paymentWatcherTimer?.unref()
/* treasury snapshots (60–120 min schedule) and live settlement retries */
if (hasRole(region, 'treasury')) treasury.start()
/* Premium League: provision accounts at the start, sample equity for the
   leaderboard every 5 minutes, and mark the competition finished once every
   account has been settled by the engine at the end */
const tournamentTimer = hasRole(region, 'engine') ? setInterval(() => {
  provisionAtStart(pool).then(() => sampleEquity(pool, marketData)).catch(e => console.error('[tournament]', e.message))
}, Math.max(Number(process.env.TOURNAMENT_SAMPLE_INTERVAL_MS) || 300_000, 5_000)) : null
tournamentTimer?.unref()
/* funding history: one sample per market per hour from the in-memory /markets list (400-day retention) */
const fundingSampleTimer = setInterval(() => { sampleFunding(pool, marketData).catch(e => console.error('[funding] sample', e.message)) }, 300_000)
fundingSampleTimer.unref()
const settlementTimer = hasRole(region, 'settlement') ? setInterval(() => {
  expireSubmittedTrades(pool).catch(e => console.error('[live] submitted trades', e.message))
  const adapter = settlementAdapter(live.settlement)
  if (adapter) processSettlements(pool, adapter).catch(e => console.error('[settlements]', e.message))
}, 60_000) : null
settlementTimer?.unref()
/* replay-protection nonces older than a day can never validate again (±5 min window) */
/* expired SIWE nonces and sessions can never validate again either (auth-hygiene.js) */
const nonceSweep = setInterval(() => {
  pool.query(`DELETE FROM region_sync_nonces WHERE seen_at < now() - interval '1 day'`).catch(() => {})
  sweepExpiredAuth(pool).catch(e => console.error('[auth-sweep]', e.message))
}, 3_600_000)
nonceSweep.unref()
/* public service status (ADR 0085): this process checks every component it
   can see once a minute; the public website as seen from outside comes from
   Backstage. STATUS_MONITOR=off disables the monitor (the page then shows no data). */
const statusProbes = {}
{
  const self = `http://127.0.0.1:${cfg.port}`
  /* background workers report on their own interval: right after a start or
     deploy their last report is older than the gap, so they are not judged
     during the first two minutes (no data, never a false outage) */
  const warm = () => process.uptime() > 120
  const timed = async fn => { const t = Date.now(); const s = await fn(); return { ...s, latencyMs: s.latencyMs ?? Date.now() - t } }
  statusProbes.website = () => httpProbe(`${self}/en/home`)
  statusProbes.api = () => httpProbe(`${self}/live`)
  statusProbes.database = () => timed(async () => { const d = await checkDatabase(pool); return d.ok ? { state: 'up' } : { state: 'down', reason: d.reason } })
  const cmsOrigin = (() => { try { return cmsSnapshotOrigin(process.env) } catch { return null } })()
  if (cmsOrigin) statusProbes.cms = () => httpProbe(new URL('/server/ping', cmsOrigin))
  const backstageOrigin = statusOrigin(process.env.STATUS_BACKSTAGE_ORIGIN, 'STATUS_BACKSTAGE_ORIGIN')
  if (backstageOrigin) statusProbes.backstage = () => httpProbe(new URL('/health', backstageOrigin))
  if (hasRole(region, 'market-data')) statusProbes['market-data'] = async () => {
    const t = Date.now(); let fresh = 0
    for (const [, m] of marketData.marks) if (t - m.at < 5000) fresh++
    return !marketData.markets.size ? { state: 'down', reason: 'no_markets' } : fresh ? { state: 'up' } : { state: 'down', reason: 'no_fresh_prices' }
  }
  if (oracle) statusProbes['open-oracle'] = async () => {
    const s = oracle.status()
    if (!s.running) return { state: 'down', reason: 'stopped' }
    if (s.mirror && !s.mirror.connected) return { state: 'down', reason: 'upstream_disconnected' }
    return s.markets > 0 ? { state: 'up' } : { state: 'degraded', reason: 'no_markets' }
  }
  if (hasRole(region, 'engine')) {
    statusProbes['trading-engine'] = async () => {
      const age = engine.lastPassAt ? Date.now() - engine.lastPassAt : null
      return !engine.running ? { state: 'down', reason: 'stopped' } : age === null || age > 60_000 ? { state: 'down', reason: 'stalled' }
        : engine.consecutivePassFailures > 0 || age > 10_000 ? { state: 'degraded', reason: 'slow' } : { state: 'up' }
    }
    statusProbes.notifications = async () => {
      if (!warm()) return null
      const h = await notificationRelayHealth(pool)
      return h.state === 'running' ? { state: 'up' } : h.state === 'unknown' ? null : { state: 'down', reason: h.state }
    }
    /* only while chain recording is configured: with it off, due records wait by design */
    if (chainRecorder.enabled) statusProbes['chain-records'] = async () => {
      if (!warm()) return null
      const h = await chainRecordsHealth(pool)
      return h.state === 'stalled' ? { state: 'down', reason: 'stalled' } : { state: 'up' }
    }
  }
  if (hasRole(region, 'market-data') && process.env.SIM_TEST_MODE !== '1') statusProbes['economic-calendar'] = async () => {
    if (!warm()) return null
    const h = informationalCalendar.health()
    return h.state === 'ready' ? { state: 'up' } : h.state === 'stale' ? { state: 'degraded', reason: 'stale' } : { state: 'down', reason: 'unavailable' }
  }
  if (paymentWatcher) statusProbes['payment-monitor'] = async () => {
    if (!warm()) return null
    const h = await paymentWatcherHealth(pool, { chains: monitoredPaymentChains() })
    return h.state === 'running' ? { state: 'up' } : h.state === 'idle' ? null : { state: 'down', reason: h.failing ? 'failing' : 'stale' }
  }
}
/* outside checks: Backstage (Frankfurt) and the status probe service (Ohio, ADR 0086) */
const statusExternal = {
  backstage: backstageResults({ origin: statusOrigin(process.env.STATUS_BACKSTAGE_ORIGIN, 'STATUS_BACKSTAGE_ORIGIN'), token: process.env.ADMIN_API_TOKEN || null }),
  ohio: ohioProbeResults({ host: process.env.STATUS_PROBE_HOST || null, token: process.env.STATUS_PROBE_TOKEN || null }),
}
const statusMonitored = new Set([...Object.keys(statusProbes),
  ...STATUS_COMPONENTS.filter(c => c.source === 'external' && statusExternal[c.from]).map(c => c.id),
  ...STATUS_COMPONENTS.filter(c => c.deps?.every(d => d in statusProbes)).map(c => c.id)])
const statusMonitor = hasRole(region, 'http') && process.env.STATUS_MONITOR !== 'off'
  ? createStatusMonitor({ pool, probes: statusProbes, external: statusExternal }) : null
statusMonitor?.start()
let shuttingDown=false
/* bounded graceful shutdown: idle keep-alive sockets close at once; if anything still holds the
   process after 10 s (a long-lived peer or proxy connection), every socket is closed and it exits */
/* site search analytics: twelve-month retention, checked daily */
const searchPruneTimer = setInterval(() => { pruneSearchStats(pool).catch(e => console.error('[search] prune', e.message)) }, 86_400_000)
searchPruneTimer.unref()
const shutdown = () => { if(shuttingDown)return;shuttingDown=true;server.closeIdleConnections?.();setTimeout(()=>{console.warn('[shutdown] forced after 10 s');server.closeAllConnections?.();process.exit(0)},10_000).unref();stopCalendarRefresh();const enginePass=engine.stop();tradingStreams.close();oracleApi.close();oracle?.stop();marketData.stop();radar.close();treasury.stop();clearInterval(settlementTimer);clearInterval(searchPruneTimer);clearInterval(migrationPurgeTimer);clearInterval(tournamentTimer);clearInterval(fundingSampleTimer);clearInterval(paymentRecoveryTimer);clearInterval(paymentWatcherTimer);clearInterval(purchaseExpiryTimer);clearInterval(nonceSweep);Promise.all([enginePass.catch(()=>{}),statusMonitor?.stop(),footprint.stop().catch(()=>{})]).finally(()=>server.close(()=>Promise.all([pool.end(),loopPool.end()]))) }
process.on('SIGTERM', shutdown)
process.on('SIGINT', shutdown)
