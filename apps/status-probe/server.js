/* Openfund status probe (ADR 0086).
 *
 * A small service in a different Render region (Ohio) from the rest of
 * Openfund (Frankfurt). Once a minute it requests the public website's
 * /health from outside, so an outage of the whole Frankfurt region is still
 * measured. The Openfund backend imports the last 24 hours from GET /probes
 * with the shared service token; nothing else is served. No dependencies,
 * no database: the results live in memory. */
import { createServer } from 'node:http'
import { pathToFileURL } from 'node:url'
import { createSiteProbe, authorized } from '../../packages/status-probe/index.mjs'

export const COMPONENT = 'public-access-us'
export const MIN_TOKEN_LENGTH = 32

/** A credential-free https origin (http only for a local host). */
export function probeTarget(value) {
  if (!value) throw new Error('STATUS_PROBE_TARGET is required')
  const url = new URL(value)
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  if (url.href !== url.origin + '/' || url.username || url.password || (url.protocol !== 'https:' && !(local && url.protocol === 'http:')))
    throw new Error('STATUS_PROBE_TARGET must be a bare https origin')
  return url.origin
}

export function configFromEnv(env = process.env) {
  const token = String(env.STATUS_PROBE_TOKEN || '')
  if (token.length < MIN_TOKEN_LENGTH) throw new Error(`STATUS_PROBE_TOKEN must have at least ${MIN_TOKEN_LENGTH} characters`)
  return { target: probeTarget(env.STATUS_PROBE_TARGET), token, port: Number(env.PORT || 8500) }
}

const HEADERS = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' }
const send = (res, status, body) => { res.writeHead(status, HEADERS).end(JSON.stringify(body)) }

/** GET /health for Render; GET /probes only with the service token. */
export function createProbeServer({ token }, { probe }) {
  return createServer((req, res) => {
    const path = new URL(req.url || '/', 'http://probe.local').pathname
    if (req.method === 'GET' && path === '/health') return send(res, 200, { ok: true })
    if (req.method === 'GET' && path === '/probes' && authorized(req.headers.authorization, token))
      return send(res, 200, { probes: probe.results() })
    return send(res, 404, { error: 'not_found' })
  })
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const config = configFromEnv()
  const probe = createSiteProbe({ target: config.target, path: '/health', component: COMPONENT })
  probe.start()
  const server = createProbeServer(config, { probe }).listen(config.port, '0.0.0.0', () => console.log('Status probe is listening'))
  const stop = () => { probe.stop(); server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 5000).unref() }
  process.on('SIGTERM', stop)
  process.on('SIGINT', stop)
}
