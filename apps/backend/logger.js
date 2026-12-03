/* OPS N5 — structured logs, request tracing and connection-pool health.
 *
 * One JSON line per event: {"ts","level","event",...fields}. Field names and
 * values that can carry a secret or a bound credential are redacted before
 * anything is written: keys naming a password, secret, token, key, signature,
 * cookie, authorization or credential, and values that look like a database or
 * RPC URL with credentials, a bearer token, a 64-hex private key or a JWT.
 * Query strings are never logged (they can carry personal data). */
import { randomUUID } from 'node:crypto'

const SECRET_KEY = /pass|secret|token|apikey|api_key|private|signature|cookie|authorization|credential|mnemonic|seed|dsn|database_url|rpc_url/i
const SECRET_VALUE = [
  /\b[a-z][a-z0-9+.-]*:\/\/[^\s/:@]+:[^\s/@]+@[^\s]+/gi, /* scheme://user:password@host */
  /\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/gi,
  /\b0x[0-9a-fA-F]{64}\b/g, /* a private key or a raw 32-byte secret */
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g, /* JWT */
]
const REDACTED = '[redacted]'

export function redact(value, depth = 0) {
  if (value == null || depth > 6) return value
  if (typeof value === 'string') return SECRET_VALUE.reduce((s, re) => s.replace(re, REDACTED), value).slice(0, 2000)
  if (typeof value !== 'object') return value
  if (Array.isArray(value)) return value.slice(0, 50).map(v => redact(v, depth + 1))
  const out = {}
  for (const [k, v] of Object.entries(value)) out[k] = SECRET_KEY.test(k) ? REDACTED : redact(v, depth + 1)
  return out
}

/** Write one structured line. `write` is replaceable for tests. */
export function log(level, event, fields = {}, write = line => (level === 'error' || level === 'warn' ? console.error : console.log)(line)) {
  const line = JSON.stringify({ ts: new Date().toISOString(), level, event, ...redact(fields) })
  write(line)
  return line
}

/** An error as loggable fields: code, constraint, status and a bounded message; no query values. */
export const errorFields = err => ({
  error: String(err?.code || err?.name || 'error').slice(0, 40),
  ...(err?.constraint ? { constraint: String(err.constraint).slice(0, 80) } : {}),
  ...(err?.status ? { status: err.status } : {}),
  message: String(err?.message || '').slice(0, 300),
})

const REQUEST_ID = /^[A-Za-z0-9._-]{8,64}$/

/** Express middleware: keep a well-formed incoming X-Request-Id or create one; echo it. */
export function requestContext({ slowMs = 1000, write } = {}) {
  return (req, res, next) => {
    const incoming = String(req.headers['x-request-id'] || '')
    req.id = REQUEST_ID.test(incoming) ? incoming : randomUUID()
    res.setHeader('X-Request-Id', req.id)
    const started = process.hrtime.bigint()
    res.on('finish', () => {
      const ms = Number(process.hrtime.bigint() - started) / 1e6
      /* only what needs attention: server errors and slow requests */
      if (res.statusCode >= 500 || ms >= slowMs)
        log(res.statusCode >= 500 ? 'error' : 'warn', res.statusCode >= 500 ? 'http_server_error' : 'http_slow_request',
          { requestId: req.id, method: req.method, path: req.path, status: res.statusCode, ms: Math.round(ms) }, write)
    })
    next()
  }
}

/** pg.Pool health: connections in use, idle, requests waiting for one. */
export function poolHealth(pool, max = pool?.options?.max ?? 10) {
  const total = pool?.totalCount ?? 0, idle = pool?.idleCount ?? 0, waiting = pool?.waitingCount ?? 0
  return { max, total, idle, inUse: total - idle, waiting, saturated: waiting > 0 && total >= max }
}

/** A database check bounded in time, shared by /health and /ready. */
export async function checkDatabase(pool, timeoutMs = 3000) {
  let timer
  try {
    await Promise.race([pool.query('SELECT 1'), new Promise((_, reject) => { timer = setTimeout(() => reject(Object.assign(new Error('database_timeout'), { code: 'database_timeout' })), timeoutMs) })])
    return { ok: true }
  } catch (e) { return { ok: false, reason: e?.code === 'database_timeout' ? 'database_timeout' : 'database_unreachable' } }
  finally { clearTimeout(timer) }
}
