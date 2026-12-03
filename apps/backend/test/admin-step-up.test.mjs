/* OPS D3: money-moving admin actions need a recent password re-check on the
   acting session, on top of the FIX8 operator credential. Runs in a private
   schema (like admin-operators.test.mjs) so other files keep the bootstrap. */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import express from 'express'
import pg from 'pg'
import { configureAdminOperators, upsertOperator, operatorAdminRoutes } from '../admin-operators.js'
import { adminAuth, adminActor } from '../admin.js'
import { requireStepUp } from '../admin-auth.js'
import { limiter } from '../rate-limit-store.js'

test('D3 every money-moving admin route requires the step-up', () => {
  const src = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')
  const routes = {
    'admin.js': ['/withdrawals/:id/review', '/withdrawals/:id/settle-reward', '/withdrawals/:id/ib-settlement'],
    'payments-admin.js': ['/transactions/:id/associate', '/transactions/:id/refund-case', '/refunds/:id/review', '/refunds/:id/approve',
      '/refunds/:id/reject', '/refunds/:id/sent', '/refunds/:id/failed', '/refunds/:id/confirm', '/settings'],
    'rewards.js': ['/fee-refunds/:id/paid'],
    'economy.js': ['/payments/:id/adjustments'],
    'admin-operators.js': ['/'],
  }
  for (const [file, paths] of Object.entries(routes)) {
    const text = src(file)
    for (const p of paths) assert.match(text, new RegExp(`router\\.post\\('${p.replace(/[/:]/g, m => '\\' + m)}',[^\\n]*requireStepUp`), `${file} ${p}`)
  }
  assert.match(src('server.js'), /operatorAdminRoutes\(\{[^}]*requireStepUp/)
})

const url = process.env.DATABASE_URL
test('D3 step-up: granted only by a re-check of the caller\'s own password, time-limited, bound to the session', { skip: !url && 'needs DATABASE_URL' }, async () => {
  const schema = 'admin_stepup_test_' + process.pid
  const setup = new pg.Pool({ connectionString: url })
  await setup.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE; CREATE SCHEMA ${schema}`)
  const ddl = readFileSync(new URL('../schema.sql', import.meta.url), 'utf8')
  const pool = new pg.Pool({ connectionString: url, options: `-c search_path=${schema}` })
  await pool.query(ddl.slice(ddl.indexOf('CREATE TABLE IF NOT EXISTS admin_operators'), ddl.indexOf('CREATE INDEX IF NOT EXISTS idx_admin_operator_sessions_user')))
  configureAdminOperators(pool)
  process.env.ADMIN_API_TOKEN = 'step-up-test-service-token-0123456789'
  const app = express()
  app.use(express.json())
  app.use('/admin/operators', operatorAdminRoutes({ Router: express.Router, adminAuth, adminActor, limiter, requireStepUp }))
  app.post('/admin/withdrawals/:id/review', limiter('test.step-up', { windowMs: 60_000, limit: 1000 }), adminAuth, requireStepUp, (req, res) => res.json({ ok: true, actor: adminActor(req) }))
  const server = app.listen(0)
  await new Promise(r => server.once('listening', r))
  const base = `http://127.0.0.1:${server.address().port}`
  const call = (path, { method = 'POST', credential, actor, body = {} } = {}) => fetch(base + path, { method,
    headers: { Authorization: `Bearer ${process.env.ADMIN_API_TOKEN}`, 'Content-Type': 'application/json', ...(actor && { 'X-Admin-Actor': actor }), ...(credential && { 'X-Admin-Operator-Token': credential }) },
    body: method === 'GET' ? undefined : JSON.stringify(body) }).then(async r => ({ status: r.status, data: await r.json() }))
  const signIn = (username, password) => call('/admin/operators/authenticate', { body: { username, password } }).then(r => r.data.credential)
  const recheck = (credential, username, password) => call('/admin/operators/authenticate', { credential, body: { username, password, issue: false } })
  const review = (credential, actor) => call('/admin/withdrawals/1/review', { credential, actor })
  try {
    /* bootstrap keeps FIX8 behaviour */
    assert.equal((await review(undefined, 'owner')).status, 200)
    await upsertOperator({ username: 'Root', role: 'owner', password: 'owner-password-long-enough' }, 'test')
    await upsertOperator({ username: 'fin', role: 'finance', password: 'finance-password-long-enough' }, 'test')
    await new Promise(r => setTimeout(r, 5_100)) /* bootstrap cache */
    const fin = await signIn('fin', 'finance-password-long-enough'), root = await signIn('Root', 'owner-password-long-enough')
    /* a credential alone does not move money */
    assert.deepEqual(await review(fin), { status: 403, data: { error: 'step_up_required' } })
    /* a wrong password opens nothing */
    assert.equal((await recheck(fin, 'fin', 'wrong-password-long-enough')).status, 401)
    assert.equal((await review(fin)).status, 403)
    /* another operator's password does not open the holder's session */
    const other = await recheck(fin, 'Root', 'owner-password-long-enough')
    assert.equal(other.status, 200); assert.equal(other.data.stepUp, undefined)
    assert.equal((await review(fin)).status, 403)
    assert.equal((await review(root)).status, 403, 'nor the other operator\'s')
    /* the holder's own re-check opens only the holder's session */
    const own = await recheck(fin, 'fin', 'finance-password-long-enough')
    assert.equal(own.data.stepUp, true); assert.equal(own.data.credential, undefined, 'a re-check issues no credential')
    assert.deepEqual((await review(fin)).data, { ok: true, actor: 'admin:fin' })
    assert.equal((await review(root)).status, 403)
    /* it expires */
    await pool.query(`UPDATE admin_operator_sessions SET step_up_until = now() - interval '1 second' WHERE token_hash = encode(sha256($1::bytea), 'hex')`, [fin])
    assert.equal((await review(fin)).status, 403)
    /* a revoked session keeps nothing */
    await recheck(fin, 'fin', 'finance-password-long-enough')
    await call('/admin/operators/session/end', { credential: fin })
    assert.equal((await review(fin)).status, 401)
    /* an operator role change needs it too */
    assert.equal((await call('/admin/operators', { credential: root, body: { username: 'fin', role: 'viewer' } })).data.error, 'step_up_required')
    await recheck(root, 'Root', 'owner-password-long-enough')
    assert.equal((await call('/admin/operators', { credential: root, body: { username: 'fin', role: 'viewer' } })).status, 200)
  } finally {
    server.close()
    configureAdminOperators(null)
    await pool.end()
    await setup.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`)
    await setup.end()
  }
})
