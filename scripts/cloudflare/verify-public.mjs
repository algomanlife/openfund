#!/usr/bin/env node
/** Credential-free checks for the single Render site's domain policy.
 * node scripts/cloudflare/verify-public.mjs [--retired-aliases]
 * Retired aliases require owner-applied DNS/TLS/301 changes (ADR 0071).
 * This script never changes infrastructure or follows redirects. */
import { pathToFileURL } from 'node:url'
import https from 'node:https'
import tls from 'node:tls'

/* a top-level browser navigation, and a fetch()/XHR read, as browsers send them */
export const NAV = { 'sec-fetch-dest': 'document', 'sec-fetch-mode': 'navigate', accept: 'text/html,application/xhtml+xml,*/*;q=0.8' }
export const FETCH = { 'sec-fetch-dest': 'empty', 'sec-fetch-mode': 'cors', accept: 'application/json' }
const get = (url, { method = 'GET', headers = NAV } = {}) => new Promise((resolve, reject) => {
  const u = new URL(url)
  const req = https.request({ host: u.hostname, path: u.pathname + u.search, method, headers: { 'user-agent': 'openfund-verify-public', ...headers }, timeout: 20000 }, res => {
    res.resume(); res.on('end', () => resolve({ status: res.statusCode, location: res.headers.location ?? null }))
  })
  req.on('timeout', () => req.destroy(new Error('timeout'))); req.on('error', reject)
  req.end()
})
const certOk = host => new Promise(resolve => {
  const s = tls.connect({ host, port: 443, servername: host, timeout: 15000 }, () => { resolve(s.authorized ? 'valid' : `invalid: ${s.authorizationError}`); s.end() })
  s.on('error', e => resolve(`error: ${e.code || e.message}`)); s.on('timeout', () => { s.destroy(); resolve('timeout') })
})

export const CASES = [
  /* GLOBAL canonical aliases (Cloudflare) */
  { url: 'https://openfund.cloud/fa/challenges?plan=25k', status: 301, location: 'https://openfi.cloud/fa/challenges?plan=25k' },
  { url: 'https://www.openfund.cloud/en/home?a=1&b=2', status: 301, location: 'https://openfi.cloud/en/home?a=1&b=2' },
  { url: 'https://www.openfi.cloud/ru/markets', status: 301, location: 'https://openfi.cloud/ru/markets' },
  /* never redirected */
  { url: 'https://openfi.cloud/fa/home', status: 200 },
  { url: 'https://openfund.cloud/version', status: 200 },
  { url: 'https://openfund.cloud/health', status: 200 },
  { url: 'https://openfund.cloud/sync/v1/batches', statusNot: [301, 302, 307, 308] },
  { url: 'https://openfund.cloud/auth/nonce', statusNot: [301, 302, 307, 308] },
  { url: 'https://openfund.cloud/purchases/orders', method: 'POST', statusNot: [301, 302, 307, 308] },
  /* authenticated API reads from a page still open on an alias are served there.
     (www.* hosts are not asserted: Render itself answers every request on a
     www custom domain with 301 to the apex, so no page can stay on them.) */
  ...['/trading/state', '/trading/health', '/portfolio/overview', '/portfolio/trades', '/auth/me'].map(p =>
    ({ url: `https://openfund.cloud${p}`, headers: FETCH, statusNot: [301, 302, 307, 308] })),
  /* a document navigation to an API path is not a page: not redirected either */
  { url: 'https://openfund.cloud/trading/state', statusNot: [301, 302, 307, 308] },
  { url: 'http://openfi.cloud/fa/home', status: 301, location: 'https://openfi.cloud/fa/home' },
  { url: 'https://cms.openfi.cloud/server/ping', status: 200 },
  { url: 'https://backstage.openfi.cloud/', statusNot: [301, 302, 307, 308, 502, 503] },
]
export const RETIRED_ALIAS_CASES = ['openfi.live', 'www.openfi.live', 'iran.openfi.cloud', 'iran.openfund.cloud'].map(host => ({
  url: `https://${host}/fa/challenges?plan=25k&ref=a%2Fb`, status: 301, location: 'https://openfi.cloud/fa/challenges?plan=25k&ref=a%2Fb',
}))
export const TLS_HOSTS = ['openfi.cloud', 'www.openfi.cloud', 'openfund.cloud', 'www.openfund.cloud', 'cms.openfi.cloud', 'backstage.openfi.cloud']

/** A network failure is never success for a negative status assertion. */
export function matchesCase(expected, response) {
  return Number.isInteger(response.status) && response.status >= 100 && response.status <= 599
    && (expected.status ? response.status === expected.status : !expected.statusNot.includes(response.status))
    && (!expected.location || response.location === expected.location)
}

async function main() {
  const cases = [...CASES, ...(process.argv.includes('--retired-aliases') ? RETIRED_ALIAS_CASES : [])]
  let failed = 0
  for (const c of cases) {
    let r
    try { r = await (c.url.startsWith('http:') ? new Promise((resolve, reject) => import('node:http').then(({ default: http }) => {
      const u = new URL(c.url); http.get({ host: u.hostname, path: u.pathname + u.search, headers: { accept: 'text/html' } }, res => { res.resume(); resolve({ status: res.statusCode, location: res.headers.location ?? null }) }).on('error', reject)
    })) : get(c.url, { method: c.method, headers: c.headers })) } catch (e) { r = { status: `error ${e.message}` } }
    const ok = matchesCase(c, r)
    if (!ok) failed++
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${(c.method || 'GET').padEnd(4)} ${c.headers === FETCH ? 'fetch' : 'nav  '} ${c.url} → ${r.status}${r.location ? ' ' + r.location : ''}`)
  }
  for (const h of [...TLS_HOSTS, ...(process.argv.includes('--retired-aliases') ? RETIRED_ALIAS_CASES.map(c => new URL(c.url).hostname) : [])]) {
    const v = await certOk(h)
    if (v !== 'valid') failed++
    console.log(`${v === 'valid' ? 'ok  ' : 'FAIL'} TLS  ${h}: ${v}`)
  }
  console.log(failed ? `${failed} failure(s)` : 'domain policy verified')
  process.exit(failed ? 1 : 0)
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main()
