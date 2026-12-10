/* Outside checks for the service status page (ADR 0085, ADR 0086).
 *
 * A probe requests `path` on `target` once a minute and keeps one result per
 * minute for the last 24 hours in memory. The Openfund backend imports the
 * results each minute with a shared service token, and after an outage of
 * the backend it imports the minutes it missed. Used by Backstage (Frankfurt)
 * and by the separate status probe service (Ohio). Pure ES module, no
 * dependencies. */
import { timingSafeEqual } from 'node:crypto'

const MINUTE = 60_000
export const PROBE_HISTORY = 24 * 60
export const SLOW_MS = 3000

export function createSiteProbe({ target, path = '/health', component, fetchImpl = fetch, now = Date.now, intervalMs = MINUTE, timeoutMs = 8000 }) {
  if (!component) throw new Error('a probe needs a component id')
  const results = []
  let timer = null
  async function check() {
    const started = now()
    const minute = new Date(Math.floor(started / MINUTE) * MINUTE).toISOString()
    let sample
    try {
      const res = await fetchImpl(new URL(path, target), { redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(timeoutMs) })
      await res.body?.cancel?.().catch?.(() => {})
      const latencyMs = now() - started
      sample = res.status >= 200 && res.status <= 299
        ? (latencyMs > SLOW_MS ? { state: 'degraded', latencyMs, reason: 'slow' } : { state: 'up', latencyMs })
        : { state: 'down', latencyMs, reason: `http_${res.status}` }
    } catch (e) {
      sample = { state: 'down', latencyMs: null, reason: e?.name === 'TimeoutError' || e?.name === 'AbortError' ? 'timeout' : 'unreachable' }
    }
    if (results.at(-1)?.minute === minute) results.pop()
    results.push({ component, minute, ...sample })
    if (results.length > PROBE_HISTORY) results.splice(0, results.length - PROBE_HISTORY)
    return sample
  }
  return {
    check,
    results: () => results.slice(),
    latest: () => results.at(-1) ?? null,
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
