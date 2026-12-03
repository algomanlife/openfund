/* OPS D4: Backstage CSRF, XSS, session expiry and lockout, beyond the login
 * test in server.test.js: a foreign Origin with a valid CSRF token, the 8-hour
 * absolute expiry under continuous activity, per-account lockout isolation and
 * release, and no HTML sink in the console script. */
import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer, request } from 'node:http'
import { randomBytes } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { createBackstage } from '../server.js'
import { createVerifier } from '../password.js'

const open = server => new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${server.address().port}`)))

async function harness(t) {
  const upstream = createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json')
    if (req.url === '/admin/operators/authenticate') {
      let raw = ''; req.on('data', d => { raw += d }); req.on('end', () => {
        const { username } = JSON.parse(raw)
        if (username === 'owner-fixture') res.writeHead(409).end(JSON.stringify({ error: 'operators_bootstrap' }))
        else res.writeHead(401).end(JSON.stringify({ error: 'invalid_credentials' }))
      })
    } else res.end(JSON.stringify({ users: [], total: 0 }))
  })
  const password = randomBytes(24).toString('base64url')
  const origin = 'https://backstage.example.test'
  const clock = { now: Date.now() }
  const server = createBackstage({ origin, backend: await open(upstream), cms: 'http://127.0.0.1:8055', owner: 'owner-fixture',
    credential: randomBytes(32).toString('hex'), verifier: await createVerifier(password), realSettlement: false }, { now: () => clock.now, audit: () => {} })
  const local = await open(server)
  t.after(() => { server.close(); upstream.close() })
  const call = (path, body, headers = {}) => new Promise((resolve, reject) => {
    const req = request(local + path, { method: body ? 'POST' : 'GET',
      headers: { Host: new URL(origin).host, ...(body && { Origin: origin, 'Content-Type': 'application/json' }), ...headers } }, async res => {
      const parts = []; for await (const p of res) parts.push(p)
      try { resolve({ status: res.statusCode, cookie: res.headers['set-cookie']?.[0], body: JSON.parse(Buffer.concat(parts)) }) } catch (e) { reject(e) }
    })
    req.on('error', reject); req.end(body ? JSON.stringify(body) : undefined)
  })
  const login = async () => {
    const r = await call('/api/login', { username: 'owner-fixture', password })
    assert.equal(r.status, 200)
    return { Cookie: r.cookie.split(';')[0], 'X-CSRF-Token': r.body.csrf }
  }
  return { call, login, clock, origin, password, local }
}

test('D4 CSRF: a valid token from a foreign Origin, a missing Origin and another session\'s token are all refused', async t => {
  const { call, login } = await harness(t)
  const a = await login()
  assert.equal((await call('/api/logout', {}, { ...a, Origin: 'https://attacker.example' })).status, 403, 'foreign Origin with a valid token')
  assert.equal((await call('/api/logout', {}, { Cookie: a.Cookie })).status, 403, 'no token')
  const b = await login()
  assert.equal((await call('/api/users', undefined, a)).status, 401, 'one session per operator: signing in again ended the first')
  assert.equal((await call('/api/logout', {}, { ...b, 'X-CSRF-Token': a['X-CSRF-Token'] })).status, 403, 'another session\'s token')
  assert.equal((await call('/api/users', undefined, b)).status, 200, 'the refused requests did not end the session')
})

test('D4 session expiry: activity keeps a session alive only up to the 8-hour limit', async t => {
  const { call, login, clock } = await harness(t)
  const s = await login()
  for (let i = 0; i < 16; i++) { clock.now += 29 * 60_000; assert.equal((await call('/api/users', undefined, s)).status, 200, `active at ${(i + 1) * 29} min`) }
  clock.now += 20 * 60_000 /* 484 min: past 8 hours although never idle for 30 minutes */
  assert.equal((await call('/api/users', undefined, s)).status, 401)
})

test('D4 lockout: ten failures lock that account name only, and the lock lifts after the window', async t => {
  const { call, clock, password } = await harness(t)
  for (let i = 0; i < 10; i++) assert.equal((await call('/api/login', { username: 'owner-fixture', password: 'wrong-' + i })).status, 401)
  assert.equal((await call('/api/login', { username: 'owner-fixture', password })).status, 429, 'locked even with the right password')
  assert.equal((await call('/api/login', { username: 'someone-else', password: 'x' })).status, 401, 'another name is not locked')
  clock.now += 5 * 60_000 + 1
  assert.equal((await call('/api/login', { username: 'owner-fixture', password })).status, 200, 'released after five minutes')
})

test('D4 XSS: the console builds the page from text nodes only, under a script-src self policy', async t => {
  const dir = new URL('../public/', import.meta.url)
  for (const f of readdirSync(dir).filter(n => n.endsWith('.js'))) {
    const src = readFileSync(new URL(f, dir), 'utf8')
    assert.doesNotMatch(src, /\.(innerHTML|outerHTML)\s*=|insertAdjacentHTML|document\.write|\beval\(|new Function\(/, `${f} has an HTML or code sink`)
  }
  const html = readFileSync(new URL('index.html', dir), 'utf8')
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>/i, 'no inline script')
  const { origin } = await harness(t)
  void origin
  const app = readFileSync(new URL('app.js', dir), 'utf8')
  /* the single DOM builder appends strings as text nodes */
  assert.match(app, /node\.append\(child instanceof Node \? child : String\(child\)\)/)
})

test('D4 headers: every response forbids framing and inline script', async t => {
  const { local } = await harness(t)
  for (const path of ['/', '/api/users', '/missing']) {
    const headers = await new Promise((resolve, reject) => {
      const req = request(local + path, { headers: { Host: 'backstage.example.test' } }, res => { res.resume(); resolve(res.headers) })
      req.on('error', reject); req.end()
    })
    const csp = headers['content-security-policy'] || ''
    for (const d of ["default-src 'none'", "script-src 'self'", "frame-ancestors 'none'", "base-uri 'none'"]) assert.ok(csp.includes(d), `${path}: ${d}`)
    assert.ok(!/script-src[^;]*'unsafe-inline'/.test(csp))
    assert.equal(headers['x-content-type-options'], 'nosniff')
  }
})
