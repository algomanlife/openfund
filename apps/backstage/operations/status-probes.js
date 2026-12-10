/* Outside check of the public website for the service status page (ADR 0085).
 *
 * Once a minute Backstage requests the backend's /health from its own
 * service, so the result does not depend on the backend process being up.
 * The probe itself is shared with the status probe service (ADR 0086). */
import { createSiteProbe as createProbe } from '../../../packages/status-probe/index.mjs'

export { authorized, PROBE_HISTORY, SLOW_MS } from '../../../packages/status-probe/index.mjs'

export function createSiteProbe({ backend, ...options }) {
  return createProbe({ target: backend, path: '/health', component: 'public-access', ...options })
}
