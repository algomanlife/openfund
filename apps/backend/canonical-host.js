/* Canonical website redirects (ADR 0071).

   One website origin is configured through PUBLIC_ORIGIN. Browser document
   navigation on CANONICAL_ALIAS_HOSTS redirects there with status 301 and
   preserves the path and query. API calls, streams, callbacks, probes and
   assets stay on their original request path (redirect-policy.js).
   Visitor country and language preferences never select infrastructure. */
import { canonicalCondition, evaluate } from './redirect-policy.js'

export function canonicalConfig(env = process.env) {
  const raw = env.PUBLIC_ORIGIN || ''
  const aliases = (env.CANONICAL_ALIAS_HOSTS || '').split(',').map(h => h.trim().toLowerCase()).filter(Boolean)
  if (!raw) {
    if (aliases.length) throw Error('CANONICAL_ALIAS_HOSTS needs PUBLIC_ORIGIN')
    return null
  }
  const url = new URL(raw)
  if (url.protocol !== 'https:' || url.pathname !== '/' || url.search || url.hash || url.username || url.password || url.port)
    throw Error('PUBLIC_ORIGIN must be a bare https origin, e.g. https://openfi.cloud')
  for (const h of aliases) if (!/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(h)) throw Error(`CANONICAL_ALIAS_HOSTS: invalid host ${h}`)
  if (aliases.includes(url.hostname)) throw Error('CANONICAL_ALIAS_HOSTS must not contain the canonical host')
  return { origin: url.origin, host: url.hostname, aliases: new Set(aliases), condition: canonicalCondition(aliases) }
}

/** the redirect target for a request, or null when it must be served as is */
export function canonicalRedirect(cfg, { method, host, path, url, headers = {} }) {
  if (!cfg || !cfg.aliases.size) return null
  if (!evaluate(cfg.condition, { method, host, path, headers })) return null
  return cfg.origin + (url.startsWith('/') ? url : `/${url}`)
}

export function canonicalHostMiddleware(env = process.env) {
  const cfg = canonicalConfig(env)
  return (req, res, next) => {
    const target = canonicalRedirect(cfg, { method: req.method, host: req.headers.host, path: req.path, url: req.originalUrl, headers: req.headers })
    if (!target) return next()
    res.set('Cache-Control', 'public, max-age=3600')
    res.redirect(301, target)
  }
}
