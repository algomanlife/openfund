/* Named admin operators and access levels (admin-operators.js, adminAuth).
   Role rules run without a database. With DATABASE_URL (CI backend job) the
   operator table is created in a private schema of this test, so other test
   files that share the database keep the single-owner bootstrap. */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import express from 'express'
import pg from 'pg'
import { roleAllows, configureAdminOperators, upsertOperator, authenticateOperator, resolveOperator, operatorAdminRoutes } from '../admin-operators.js'
import { adminAuth, adminActor } from '../admin.js'
import { auditDetails } from '../admin-auth.js'
import { limiter } from '../rate-limit-store.js'

test('roles: owner everything, others read plus their own write scope', () => {
  assert.equal(roleAllows('owner', 'POST', '/admin/runtime/mode'), true)
  assert.equal(roleAllows('viewer', 'GET', '/admin/users'), true)
  assert.equal(roleAllows('viewer', 'POST', '/admin/users/1/status'), false)
  assert.equal(roleAllows('finance', 'POST', '/admin/withdrawals/1/review'), true)
  assert.equal(roleAllows('finance', 'POST', '/admin/support/threads/1'), false)
  assert.equal(roleAllows('support', 'POST', '/admin/support/threads/1/reply'), true)
  assert.equal(roleAllows('support', 'POST', '/admin/withdrawals/1/review'), false)
  assert.equal(roleAllows('content', 'POST', '/admin/guides/x'), true)
  assert.equal(roleAllows('content', 'POST', '/admin/paymentsx'), false)
  for (const role of ['finance', 'support', 'content', 'viewer']) {
    assert.equal(roleAllows(role, 'GET', '/admin/operators'), false, role)
    assert.equal(roleAllows(role, 'GET', '/admin/regional/status'), false, role)
  }
  assert.equal(roleAllows('nobody', 'GET', '/admin/users'), false)
  /* review 2026-11-27: case, financial prizes, funded starts, payment controls */
  assert.equal(roleAllows('viewer', 'GET', '/ADMIN/Operators'), false)
  assert.equal(roleAllows('content', 'POST', '/admin/tournaments/x/awards/issue'), false)
  assert.equal(roleAllows('support', 'POST', '/admin/migration/requests/1/decide'), false)
  assert.equal(roleAllows('finance', 'POST', '/admin/payments/settings'), false)
  assert.equal(roleAllows('finance', 'POST', '/admin/payments/transactions/1/associate'), false)
  assert.equal(roleAllows('finance', 'POST', '/admin/payments/transactions/1/reverify'), true)
})

const url = process.env.DATABASE_URL
test('operators: bootstrap, enforcement, roles and sign-in', { skip: !url && 'needs DATABASE_URL' }, async () => {
  const schema = 'admin_ops_test_' + process.pid
  const setup = new pg.Pool({ connectionString: url })
  await setup.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE; CREATE SCHEMA ${schema}`)
  const ddl = readFileSync(new URL('../schema.sql', import.meta.url), 'utf8')
  const table = ddl.slice(ddl.indexOf('CREATE TABLE IF NOT EXISTS admin_operators'), ddl.indexOf('CREATE INDEX IF NOT EXISTS idx_admin_operator_sessions_user'))
  const pool = new pg.Pool({ connectionString: url, options: `-c search_path=${schema}` })
  await pool.query(table)
  configureAdminOperators(pool)
  process.env.ADMIN_API_TOKEN = 'operator-test-service-token-0123456789'
  const app = express()
  app.use(express.json())
  app.use('/admin/operators', operatorAdminRoutes({ Router: express.Router, adminAuth, adminActor, limiter }))
  /* rate limited like every admin route (the limiter comes first) */
  const probe = express.Router().use(limiter('test.admin-probe', { windowMs: 60_000, limit: 1000 }), adminAuth)
  probe.all('/{*rest}', (req, res) => res.json({ actor: adminActor(req), audit: auditDetails(req, { action: 'probe' }) }))
  app.use('/admin', probe)
  const server = app.listen(0)
  await new Promise(r => server.once('listening', r))
  const base = `http://127.0.0.1:${server.address().port}`
  const call = (path, { method = 'GET', actor, credential, body } = {}) => fetch(base + path, { method,
    headers: { Authorization: `Bearer ${process.env.ADMIN_API_TOKEN}`, ...(actor && { 'X-Admin-Actor': actor }), ...(credential && { 'X-Admin-Operator-Token': credential }), ...(body && { 'Content-Type': 'application/json' }) },
    body: body && JSON.stringify(body) }).then(async r => ({ status: r.status, data: await r.json() }))
  try {
    /* bootstrap: any named actor acts as the single owner */
    assert.equal((await call('/admin/users', { actor: 'anyone' })).status, 200)
    assert.equal((await resolveOperator('anyone')).bootstrap, true)
    await assert.rejects(upsertOperator({ username: 'fin', role: 'finance', password: 'x'.repeat(20) }, 't'), /first_operator_must_be_owner/)
    await upsertOperator({ username: 'Root', role: 'owner', password: 'owner-password-long-enough' }, 'test')
    await upsertOperator({ username: 'fin', role: 'finance', password: 'finance-password-long-enough' }, 'test')
    await assert.rejects(upsertOperator({ username: 'Root', role: 'viewer' }, 't'), /last_owner/)
    await new Promise(r => setTimeout(r, 5_100)) /* bootstrap cache */
    /* FIX8: the service token alone, with any name, acts as nobody */
    assert.equal((await call('/admin/users', { actor: 'Root' })).data.error, 'operator_credential_required')
    assert.equal((await call('/admin/users')).data.error, 'operator_credential_required')
    assert.equal((await call('/admin/users', { actor: 'Root', credential: 'x'.repeat(43) })).data.error, 'operator_credential_invalid')
    /* a credential is issued only by that operator's own password */
    assert.equal((await call('/admin/operators/authenticate', { method: 'POST', body: { username: 'fin', password: 'wrong-password-long-enough' } })).status, 401)
    const fin = (await call('/admin/operators/authenticate', { method: 'POST', body: { username: 'fin', password: 'finance-password-long-enough' } })).data
    assert.equal(fin.role, 'finance'); assert.match(fin.credential, /^[A-Za-z0-9_-]{43}$/)
    const root = (await call('/admin/operators/authenticate', { method: 'POST', body: { username: 'root', password: 'owner-password-long-enough' } })).data
    assert.equal((await call('/admin/operators/authenticate', { method: 'POST', body: { username: 'fin', password: 'finance-password-long-enough', issue: false } })).data.credential, undefined, 'a step-up check issues nothing')
    /* a valid credential acts as its own operator only */
    const asFin = await call('/admin/users', { credential: fin.credential })
    assert.deepEqual([asFin.data.actor, asFin.data.audit.verifiedOperator], ['admin:fin', 'fin'], 'the audit records the verified identity')
    assert.equal((await call('/admin/users', { actor: 'Root', credential: fin.credential })).data.error, 'operator_actor_mismatch', 'a forged actor is refused')
    assert.equal((await call('/admin/users', { actor: 'FIN', credential: fin.credential })).status, 200)
    assert.equal((await call('/admin/withdrawals/1/review', { method: 'POST', credential: fin.credential, body: {} })).status, 200)
    assert.equal((await call('/admin/users/1/status', { method: 'POST', credential: fin.credential, body: {} })).data.error, 'operator_role_forbidden')
    assert.equal((await call('/admin/operators', { credential: fin.credential })).status, 403)
    assert.equal((await call('/ADMIN/OPERATORS', { credential: fin.credential })).status, 403)
    assert.equal((await call('/admin/operators', { credential: root.credential })).data.operators.length, 2)
    assert.deepEqual((await call('/admin/users', { credential: root.credential })).data.actor, 'admin:Root')
    /* expiry */
    await pool.query(`UPDATE admin_operator_sessions SET idle_until = now() - interval '1 second' WHERE token_hash = encode(sha256($1::bytea), 'hex')`, [fin.credential])
    assert.equal((await call('/admin/users', { credential: fin.credential })).data.error, 'operator_credential_invalid', 'an expired credential is refused')
    const fin2 = (await call('/admin/operators/authenticate', { method: 'POST', body: { username: 'fin', password: 'finance-password-long-enough' } })).data
    /* sign-out revokes at once */
    assert.equal((await call('/admin/operators/session/end', { method: 'POST', credential: fin2.credential })).data.ok, true)
    assert.equal((await call('/admin/users', { credential: fin2.credential })).data.error, 'operator_credential_invalid')
    const fin3 = (await call('/admin/operators/authenticate', { method: 'POST', body: { username: 'fin', password: 'finance-password-long-enough' } })).data
    /* a change named with other letter case updates the same operator; it ends that operator's credentials */
    assert.equal((await call('/admin/operators', { method: 'POST', credential: root.credential, body: { username: 'FIN', role: 'viewer' } })).data.operator.username, 'fin')
    assert.equal((await call('/admin/users', { credential: fin3.credential })).data.error, 'operator_credential_invalid', 'a role change revokes')
    await upsertOperator({ username: 'fin', role: 'finance' }, 'test')
    const fin4 = (await call('/admin/operators/authenticate', { method: 'POST', body: { username: 'fin', password: 'finance-password-long-enough' } })).data
    assert.equal((await call('/admin/operators', { method: 'POST', credential: root.credential, body: { username: 'fin', role: 'finance', status: 'disabled' } })).status, 200)
    assert.equal((await call('/admin/users', { credential: fin4.credential })).data.error, 'operator_credential_invalid', 'a disabled operator loses access at once')
    assert.equal(await authenticateOperator('fin', 'finance-password-long-enough'), null)
    /* only a hash is stored */
    assert.equal((await pool.query(`SELECT count(*)::int n FROM admin_operator_sessions WHERE token_hash = $1`, [fin.credential])).rows[0].n, 0)
  } finally {
    server.close()
    configureAdminOperators(null)
    await pool.end()
    await setup.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`)
    await setup.end()
  }
})
