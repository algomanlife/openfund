/**
 * OPS C6: SIWE and session hardening, beyond test/siwe.test.mjs.
 *
 * Real ECDSA wallets (viem local accounts) against the running test backend
 * (TEST_BACKEND_URL, Origin http://localhost:5173 and domain localhost:5173 as
 * in siwe.test.mjs) and an isolated test DATABASE_URL, used only to age nonces
 * and sessions. A second backend is started here in production mode with only
 * the `http` role (no market data, engine or workers) to check what only
 * production does: the Secure cookie flag and the https-only message URI.
 *
 * Covered: nonce single use and replay, unknown and expired nonces, nonce bound
 * to the address it was issued for (and not burned by a mismatch), message time
 * window (issuedAt, expirationTime, notBefore), URI host and scheme, Origin
 * check, cookie flags, session expiry, a forged session id, logout scoped to
 * one session, and account isolation between two wallets.
 */
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import net from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import pg from 'pg'
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts'
import { createSiweMessage } from 'viem/siwe'

const BASE = (process.env.TEST_BACKEND_URL || (process.env.CI ? 'http://localhost:8080' : process.exit(console.error('TEST_BACKEND_URL is required outside CI: point it at a disposable test server, never the official app on :8080') || 2))).replace(/\/$/, '')
const DOMAIN = 'localhost:5173'
const ORIGIN = 'http://localhost:5173'
const CHAIN = 42161
const dbUrl = process.env.DATABASE_URL || ''
const skip = !/test|audit|_ci/.test(dbUrl) && 'needs an isolated test DATABASE_URL and a running test backend'
const HERE = path.dirname(fileURLToPath(import.meta.url))

let db
before(async () => { if (!skip) { db = new pg.Client({ connectionString: dbUrl }); await db.connect() } })
after(async () => { if (db) await db.end() })

async function call(method, url, { body, cookie, origin = ORIGIN, base = BASE } = {}) {
  const res = await fetch(base + url, {
    method, signal: AbortSignal.timeout(30000),
    headers: { 'Content-Type': 'application/json', ...(origin ? { Origin: origin } : {}), ...(cookie ? { Cookie: cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  const setCookie = res.headers.get('set-cookie') || ''
  return { status: res.status, data: await res.json().catch(() => null), setCookie, cookie: setCookie.split(';')[0] }
}
const nonceFor = async (address, opts) => (await call('POST', '/auth/nonce', { ...opts, body: { address } })).data.nonce
function message(account, nonce, over = {}) {
  return createSiweMessage({ domain: DOMAIN, address: account.address, statement: 'Sign in to Openfund', uri: `http://${DOMAIN}`,
    version: '1', chainId: CHAIN, nonce, issuedAt: new Date(), ...over })
}
async function verify(account, nonce, over = {}, opts = {}) {
  const msg = message(account, nonce, over)
  const signature = await account.signMessage({ message: msg })
  return { ...(await call('POST', '/auth/verify', { ...opts, body: { message: msg, signature } })), msg, signature }
}
async function signIn(account) {
  const r = await verify(account, await nonceFor(account.address))
  assert.equal(r.status, 200, JSON.stringify(r.data))
  return r
}
const wallet = () => privateKeyToAccount(generatePrivateKey())

test('C6 nonce is single use: the same signed message cannot be replayed', { skip }, async () => {
  const a = wallet()
  const first = await signIn(a)
  const replay = await call('POST', '/auth/verify', { body: { message: first.msg, signature: first.signature } })
  assert.equal(replay.status, 400); assert.equal(replay.data.error, 'nonce_reused')
  assert.equal(replay.setCookie, '', 'a replay sets no session cookie')
})

test('C6 unknown and expired nonces are refused', { skip }, async () => {
  const a = wallet()
  const unknown = await verify(a, 'a'.repeat(32))
  assert.equal(unknown.status, 400); assert.equal(unknown.data.error, 'unknown_nonce')
  const nonce = await nonceFor(a.address)
  await db.query(`UPDATE auth_nonces SET expires_at = now() - interval '1 second' WHERE nonce = $1`, [nonce])
  const expired = await verify(a, nonce)
  assert.equal(expired.status, 400); assert.equal(expired.data.error, 'nonce_expired')
})

test('C6 a nonce belongs to the address it was issued for and is not burned by another wallet', { skip }, async () => {
  const a = wallet(), b = wallet()
  const nonce = await nonceFor(a.address)
  const stolen = await verify(b, nonce)
  assert.equal(stolen.status, 400); assert.equal(stolen.data.error, 'nonce_address_mismatch')
  const own = await verify(a, nonce)
  assert.equal(own.status, 200, 'the rightful wallet can still use its nonce')
})

test('C6 message time window: future issuedAt, stale issuedAt, past expirationTime and future notBefore are refused', { skip }, async () => {
  const a = wallet()
  const cases = [
    { issuedAt: new Date(Date.now() + 5 * 60_000) },
    { issuedAt: new Date(Date.now() - 11 * 60_000) },
    { expirationTime: new Date(Date.now() - 1000) },
    { notBefore: new Date(Date.now() + 5 * 60_000) },
  ]
  for (const over of cases) {
    const r = await verify(a, await nonceFor(a.address), over)
    assert.equal(r.status, 400, JSON.stringify(over)); assert.equal(r.data.error, 'invalid_message_time', JSON.stringify(over))
  }
  const fine = await verify(a, await nonceFor(a.address), { expirationTime: new Date(Date.now() + 5 * 60_000) })
  assert.equal(fine.status, 200, 'a future expirationTime is accepted')
})

test('C6 the message URI must be on the signed domain with http(s)', { skip }, async () => {
  const a = wallet()
  for (const uri of ['https://evil.example/login', 'ftp://localhost:5173/']) {
    const r = await verify(a, await nonceFor(a.address), { uri })
    assert.equal(r.status, 400, uri); assert.equal(r.data.error, 'invalid_uri', uri)
  }
  const domain = await verify(a, await nonceFor(a.address), { domain: 'evil.example', uri: 'https://evil.example' })
  assert.equal(domain.status, 400); assert.equal(domain.data.error, 'invalid_domain')
})

test('C6 a state-changing request from a foreign Origin is refused before any work', { skip }, async () => {
  const a = wallet()
  const nonce = await call('POST', '/auth/nonce', { origin: 'https://evil.example', body: { address: a.address } })
  assert.equal(nonce.status, 403); assert.equal(nonce.data.error, 'invalid_origin')
  const good = await nonceFor(a.address)
  const msg = message(a, good)
  const r = await call('POST', '/auth/verify', { origin: 'https://evil.example', body: { message: msg, signature: await a.signMessage({ message: msg }) } })
  assert.equal(r.status, 403); assert.equal(r.data.error, 'invalid_origin')
  assert.equal((await verify(a, good)).status, 200, 'the refused request did not burn the nonce')
})

test('C6 session cookie flags outside production: HttpOnly, SameSite=Lax, Path=/, Max-Age', { skip }, async () => {
  const { setCookie } = await signIn(wallet())
  assert.match(setCookie, /;\s*HttpOnly/i); assert.match(setCookie, /;\s*SameSite=Lax/i); assert.match(setCookie, /;\s*Path=\//)
  const maxAge = Number(/Max-Age=(\d+)/i.exec(setCookie)?.[1])
  assert.ok(maxAge > 0 && maxAge <= 30 * 86400, `Max-Age ${maxAge}`)
  assert.doesNotMatch(setCookie, /Domain=/i, 'host-only cookie')
})

test('C6 an expired session and a forged session id are unauthenticated', { skip }, async () => {
  const { cookie } = await signIn(wallet())
  assert.equal((await call('GET', '/auth/me', { cookie })).status, 200)
  const [name] = cookie.split('=')
  assert.equal((await call('GET', '/auth/me', { cookie: `${name}=${'f'.repeat(64)}` })).status, 401, 'forged id')
  const sid = cookie.slice(name.length + 1)
  const { createHash } = await import('node:crypto')
  const changed = await db.query(`UPDATE auth_sessions SET expires_at = now() - interval '1 second' WHERE id_hash = $1`, [createHash('sha256').update(sid).digest('hex')])
  assert.equal(changed.rowCount, 1, 'the session row is stored by the hash of its id')
  assert.equal((await call('GET', '/auth/me', { cookie })).status, 401, 'expired session')
})

test('C6 logout ends only that session; the same wallet stays signed in elsewhere', { skip }, async () => {
  const a = wallet()
  const one = await signIn(a), two = await signIn(a)
  assert.notEqual(one.cookie, two.cookie, 'each sign-in gets its own session id')
  assert.equal((await call('POST', '/auth/logout', { cookie: one.cookie })).status, 200)
  assert.equal((await call('GET', '/auth/me', { cookie: one.cookie })).status, 401)
  assert.equal((await call('GET', '/auth/me', { cookie: two.cookie })).status, 200)
})

test('C6 account isolation: a session only ever sees its own wallet and orders', { skip }, async () => {
  const a = wallet(), b = wallet()
  const sa = await signIn(a), sb = await signIn(b)
  const meA = await call('GET', '/auth/me', { cookie: sa.cookie }), meB = await call('GET', '/auth/me', { cookie: sb.cookie })
  const addr = me => String(me.data?.user?.walletAddress || me.data?.user?.wallet_address || '').toLowerCase()
  assert.equal(addr(meA), a.address.toLowerCase()); assert.equal(addr(meB), b.address.toLowerCase())
  assert.notEqual(meA.data.user.id, meB.data.user.id)
  const histB = await call('GET', '/purchases/history', { cookie: sb.cookie })
  assert.equal(histB.status, 200)
  assert.ok(!JSON.stringify(histB.data).toLowerCase().includes(a.address.toLowerCase().slice(2)), 'B never sees A’s wallet')
  /* the cookie is the only identity: a wallet field in the body cannot switch users */
  const spoof = await call('GET', `/auth/me?address=${a.address}`, { cookie: sb.cookie })
  assert.equal(addr(spoof), b.address.toLowerCase())
})

/* ---- production mode: an http-only backend on the same test database ---- */
const freePort = () => new Promise(r => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)) }) })
test('C6 production: the session cookie is Secure and only an https message URI is accepted', { skip }, async () => {
  const port = await freePort()
  const host = `localhost:${port}`
  const server = spawn(process.execPath, ['server.js'], { cwd: path.resolve(HERE, '..'), stdio: ['ignore', 'ignore', 'pipe'],
    env: { ...process.env, NODE_ENV: 'production', OPENFUND_ROLES: 'http', PORT: String(port), ALLOWED_DOMAINS: host,
      CORS_ORIGINS: `https://${host}`, CMS_PUBLIC_URL: 'https://cms.invalid', SIM_TEST_MODE: '' } })
  let stderr = ''; server.stderr.on('data', d => { stderr += d })
  const base = `http://127.0.0.1:${port}`
  try {
    for (let i = 0; ; i++) {
      try { if ((await fetch(base + '/health')).ok) break } catch { /* booting */ }
      if (i > 60) throw new Error('production server did not start: ' + stderr.slice(-800))
      await new Promise(r => setTimeout(r, 500))
    }
    const a = wallet()
    const opts = { base, origin: `https://${host}` }
    const sign = async uri => {
      const nonce = (await call('POST', '/auth/nonce', { ...opts, body: { address: a.address } })).data.nonce
      const msg = createSiweMessage({ domain: host, address: a.address, statement: 'Sign in to Openfund', uri, version: '1', chainId: CHAIN, nonce, issuedAt: new Date() })
      return call('POST', '/auth/verify', { ...opts, body: { message: msg, signature: await a.signMessage({ message: msg }) } })
    }
    const plain = await sign(`http://${host}`)
    assert.equal(plain.status, 400); assert.equal(plain.data.error, 'invalid_uri')
    const secure = await sign(`https://${host}`)
    assert.equal(secure.status, 200, JSON.stringify(secure.data))
    assert.match(secure.setCookie, /;\s*Secure/i); assert.match(secure.setCookie, /;\s*HttpOnly/i); assert.match(secure.setCookie, /;\s*SameSite=Lax/i)
  } finally { server.kill('SIGTERM') }
})
