/* Outside check of the public website for the service status page (ADR 0085).
 *
 * Once a minute Backstage requests the backend's /health from its own
 * service, so the result does not depend on the backend process being up.
 * The last 24 hours stay in memory. The backend imports them each minute
 * (GET /status/probes with the service token both services share), and after
 * an outage of the backend it imports the minutes it missed. */
import { timingSafeEqual } from 'node:crypto'

const MINUTE = 60_000
export const PROBE_HISTORY = 24 * 60
export const SLOW_MS = 3000

export function createSiteProbe({ backend, fetchImpl = fetch, now = Date.now, intervalMs = MINUTE, timeoutMs = 8000 }) {
  const results = []
  let timer = null
  async function check() {
    const started = now()
    const minute = new Date(Math.floor(started / MINUTE) * MINUTE).toISOString()
    let sample
    try {
      const res = await fetchImpl(new URL('/health', backend), { redirect: 'manual', signal: AbortSignal.timeout(timeoutMs) })
      await res.body?.cancel?.().catch?.(() => {})
      const latencyMs = now() - started
      sample = res.status >= 200 && res.status <= 299
        ? (latencyMs > SLOW_MS ? { state: 'degraded', latencyMs, reason: 'slow' } : { state: 'up', latencyMs })
        : { state: 'down', latencyMs, reason: `http_${res.status}` }
    } catch (e) {
      sample = { state: 'down', latencyMs: null, reason: e?.name === 'TimeoutError' || e?.name === 'AbortError' ? 'timeout' : 'unreachable' }
    }
    if (results.at(-1)?.minute === minute) results.pop()
    results.push({ component: 'public-access', minute, ...sample })
    if (results.length > PROBE_HISTORY) results.splice(0, results.length - PROBE_HISTORY)
    return sample
  }
  return {
    check,
    results: () => results.slice(),
    start() {
      if (timer) return
      void check()
      timer = setInterval(() => void check(), intervalMs)
      timer.unref?.()
    },
    stop() { clearInterval(timer); timer = null },
  }
}

/** The bearer token must equal the service token (constant-time). */
export function authorized(header, credential) {
  const provided = Buffer.from(String(header || '').replace(/^Bearer\s+/i, ''))
  const expected = Buffer.from(String(credential || ''))
  return expected.length > 0 && provided.length === expected.length && timingSafeEqual(provided, expected)
}
