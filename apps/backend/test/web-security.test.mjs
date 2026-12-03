/* OPS C7: CSRF, CORS, security headers and CSP on the API and the site, as a
 * matrix rather than spot checks (security-pentest PT-06/PT-09 keep theirs).
 * Every state-changing route literal in the backend is sent from a foreign
 * origin with every unsafe method; every response kind carries the headers.
 * Needs a running local backend (TEST_BACKEND_URL). */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'

const base = process.env.TEST_BACKEND_URL
const local = base && ['localhost', '127.0.0.1'].includes(new URL(base).hostname)
const skip = !local && 'needs a local TEST_BACKEND_URL'
const call = (method, path, headers = {}, body) => fetch(new URL(path, base), { method, redirect: 'manual', headers: { 'content-type': 'application/json', ...headers }, body: body === undefined ? undefined : JSON.stringify(body) })

/* every POST/PUT/PATCH/DELETE route literal in the backend modules; parameters become a fixed uuid */
const dir = new URL('../', import.meta.url)
const routes = [...new Set(readdirSync(dir).filter(f => f.endsWith('.js')).flatMap(f =>
  [...readFileSync(new URL(f, dir), 'utf8').matchAll(/\.(post|put|patch|delete)\(\s*['`](\/[^'`$]*)['`]/g)].map(m => `${m[1].toUpperCase()} ${m[2]}`)))]
  .map(r => r.replace(/:[A-Za-z]+/g, '00000000-0000-4000-8000-000000000000'))
const FOREIGN = 'https://attacker.example'

test('C7 inventory: the backend declares state-changing routes', () => {
  assert.ok(routes.length > 100, `only ${routes.length} routes found`)
  for (const r of ['POST /auth/logout', 'POST /purchases/orders', 'POST /withdrawals']) assert.ok(routes.includes(r), `${r} is in the matrix`)
})

test('C7 CSRF: every state-changing route refuses a foreign Origin before any handler runs', { skip }, async () => {
  const problems = []
  for (const r of routes) {
    const [method, path] = r.split(' ')
    for (const m of new Set([method, 'POST', 'DELETE'])) {
      const res = await call(m, path, { origin: FOREIGN, cookie: 'of_session=forged' }, {})
      const body = await res.json().catch(() => null)
      if (res.status !== 403 || body?.error !== 'invalid_origin') problems.push(`${m} ${path} → ${res.status} ${body?.error ?? ''}`)
    }
  }
  assert.deepEqual(problems, [])
})

test('C7 CORS: a foreign origin is never granted credentials or headers; preflight from it gets nothing', { skip }, async () => {
  for (const path of ['/auth/me', '/purchases/plans', '/trading/state', '/version', '/support/threads/OF-000000-AAAAAA']) {
    const g = await call('GET', path, { origin: FOREIGN })
    assert.equal(g.headers.get('access-control-allow-origin'), null, `GET ${path}`)
    assert.equal(g.headers.get('access-control-allow-credentials'), null, `GET ${path}`)
    const p = await call('OPTIONS', path, { origin: FOREIGN, 'access-control-request-method': 'POST', 'access-control-request-headers': 'content-type' })
    assert.equal(p.headers.get('access-control-allow-origin'), null, `OPTIONS ${path}`)
  }
  /* null and look-alike origins are foreign too */
  for (const origin of ['null', 'https://openfi.cloud.attacker.example', 'http://localhost:8080.attacker.example']) {
    const r = await call('POST', '/auth/logout', { origin }, {})
    assert.equal(r.status, 403, origin)
    assert.equal((await call('GET', '/auth/me', { origin })).headers.get('access-control-allow-origin'), null, origin)
  }
})

const strictHeaders = (h, what) => {
  assert.equal(h.get('x-content-type-options'), 'nosniff', `${what}: nosniff`)
  assert.equal(h.get('referrer-policy'), 'strict-origin-when-cross-origin', `${what}: referrer`)
  assert.match(h.get('permissions-policy') || '', /camera=\(\).*microphone=\(\).*geolocation=\(\).*payment=\(\)/, `${what}: permissions`)
  assert.equal(h.get('x-powered-by'), null, `${what}: x-powered-by`)
  const csp = h.get('content-security-policy') || ''
  for (const d of ["default-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", 'frame-ancestors '])
    assert.ok(csp.includes(d), `${what}: CSP lacks ${d}`)
  assert.ok(!/frame-ancestors[^;]*\*/.test(csp), `${what}: wildcard frame-ancestors`)
  assert.ok(!/script-src[^;]*'unsafe-inline'/.test(csp), `${what}: script-src allows inline script`)
  assert.ok(!/script-src[^;]*(\s\*|https:(?=[\s;]))/.test(csp), `${what}: script-src allows any origin`)
  return csp
}

test('C7 headers and CSP on every response kind: page, API, 404, error, static asset', { skip }, async () => {
  const page = await call('GET', '/en/rulebook', { accept: 'text/html' })
  const pageCsp = strictHeaders(page.headers, 'page')
  const api = await call('GET', '/purchases/plans')
  const apiCsp = strictHeaders(api.headers, 'API')
  assert.ok(!apiCsp.includes("'unsafe-eval'"), 'API responses keep the strict policy (no unsafe-eval)')
  strictHeaders((await call('GET', '/no-such-api-route-c7', { accept: 'application/json' })).headers, '404')
  strictHeaders((await call('POST', '/auth/verify', { origin: new URL(base).origin }, { message: 'x' })).headers, '4xx error')
  const html = await (await call('GET', '/en/home', { accept: 'text/html' })).text()
  const asset = html.match(/\/(?:react\/)?assets\/[\w.-]+\.js/)?.[0]
  assert.ok(asset, 'the served page references a built script')
  strictHeaders((await call('GET', asset)).headers, 'static asset')
  /* the application document may allow eval only for the vendored chart engine, never inline script */
  assert.ok(!/script-src[^;]*'unsafe-inline'/.test(pageCsp))
})

test('C7 session cookie: HttpOnly, SameSite=Lax, Path=/, never readable cross-site', { skip }, async () => {
  const r = await call('POST', '/auth/logout', { origin: new URL(base).origin }, {})
  const sc = r.headers.get('set-cookie') || ''
  if (sc) { assert.match(sc, /HttpOnly/i); assert.match(sc, /SameSite=Lax/i); assert.match(sc, /Path=\//) }
})

test('C7 Backstage: strict policy on every response, no framing, no referrer, never indexed', async () => {
  const { createBackstage } = await import('../../backstage/operations/server.js')
  const { createVerifier } = await import('../../backstage/operations/password.js')
  const origin = 'http://127.0.0.1:8319'
  const server = createBackstage({ origin, backend: 'http://127.0.0.1:9', cms: 'http://127.0.0.1:9', owner: 'c7-owner', realSettlement: false,
    verifier: await createVerifier('c7-' + Date.now()), credential: 'c7' })
  await new Promise(resolve => server.listen(8319, '127.0.0.1', resolve))
  try {
    for (const [method, path] of [['GET', '/'], ['GET', '/api/session'], ['GET', '/missing'], ['POST', '/api/login']]) {
      const r = await fetch(origin + path, { method, headers: { 'content-type': 'application/json', origin: 'https://attacker.example' }, body: method === 'POST' ? '{}' : undefined })
      const csp = r.headers.get('content-security-policy') || ''
      for (const d of ["default-src 'none'", "script-src 'self'", "frame-ancestors 'none'", "base-uri 'none'", "form-action 'self'"]) assert.ok(csp.includes(d), `${method} ${path}: CSP lacks ${d}`)
      assert.equal(r.headers.get('x-content-type-options'), 'nosniff')
      assert.equal(r.headers.get('referrer-policy'), 'no-referrer')
      assert.equal(r.headers.get('x-robots-tag'), 'noindex, nofollow')
      assert.equal(r.headers.get('cache-control'), 'no-store')
      if (method === 'POST') assert.equal(r.status, 403, 'a foreign origin cannot post to Backstage')
    }
  } finally { await new Promise(resolve => server.close(resolve)) }
})
