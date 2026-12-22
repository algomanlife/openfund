/* A separate GPL Python process emits data only; no Python code is bundled
   into the Apache backend or browser. Each successful pass also feeds the
   trading-rule calendar (news-coverage.js, ADR 0074). */
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'
import { InformationalCalendar } from './economic-calendar.js'
import { applyNewsRetrieval } from './news-coverage.js'

const run = promisify(execFile)
const runner = fileURLToPath(new URL('../../scripts/calendar/forexfactory.py', import.meta.url))
const pythonPackages = fileURLToPath(new URL('../../.calendar-python/', import.meta.url))
const DAY = 86400000

export function forexFactoryCalendar({ pool, env = process.env, execute = run, now = Date.now, log = console }) {
  let initialized = false, retrieved = null
  const controller = new AbortController()
  const calendar = new InformationalCalendar({
    pool, url: 'https://www.forexfactory.com/calendar', production: true, now, log,
    fetch: async () => {
      // First load requests history too. Subsequent passes revise the recent
      // window while persisted older observations remain available.
      const at = now()
      const from = new Date(at - (initialized ? 7 : 30) * DAY).toISOString().slice(0, 10)
      const to = new Date(at + 14 * DAY).toISOString().slice(0, 10)
      const { stdout } = await execute(env.CALENDAR_SCRAPER_PYTHON || 'python3', [runner, '--from', from, '--to', to], {
        timeout: 120000, maxBuffer: 3 * 1024 * 1024, windowsHide: true, signal: controller.signal,
        env: { ...Object.fromEntries(['PATH', 'SystemRoot', 'SSL_CERT_FILE', 'SSL_CERT_DIR', 'TMPDIR'].filter(key => process.env[key]).map(key => [key, process.env[key]])),
          PYTHONDONTWRITEBYTECODE: '1',
          PYTHONPATH: pythonPackages },
      })
      const data = JSON.parse(stdout)
      if (!data.events?.length || data.source?.name !== 'Forex Factory') throw Error('forexfactory_empty_result')
      initialized = true
      retrieved = data
      return new Response(stdout, { headers: { 'content-type': 'application/json' } })
    },
  })
  /* only a retrieval the calendar accepted reaches the rules. A failure leaves
     the previous coverage, which expires by itself. */
  const persist = calendar.persist.bind(calendar)
  calendar.persist = async incoming => {
    await persist(incoming)
    try { await applyNewsRetrieval(pool, retrieved) } catch (error) { log.error('[news-coverage]', error?.message || error) }
  }
  calendar.stop = () => controller.abort()
  return calendar
}

/** Refresh without a visitor, bounded and single-flight through the cache.
    Explicit simulation servers do not contact real providers. */
export function startForexFactoryRefresh(calendar, { enabled = true, intervalMs = 900000, setTimer = setInterval, clearTimer = clearInterval } = {}) {
  if (!enabled) return () => {}
  const refresh = () => calendar.events().catch(() => {})
  void refresh()
  const timer = setTimer(refresh, intervalMs)
  timer.unref?.()
  return () => { clearTimer(timer); calendar.stop?.() }
}
