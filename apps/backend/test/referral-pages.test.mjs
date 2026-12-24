/** Referral code issuance under parallel requests, and paging of the attribution list. */
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import express from 'express'
import pg from 'pg'
import { referralRoutes } from '../referrals.js'

if (!/test|audit|_ci/.test(process.env.DATABASE_URL || '')) throw new Error('Use an isolated test DATABASE_URL')
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL })
let server, base
const newUser = async () => (await pool.query('INSERT INTO openfund_users (wallet_address) VALUES ($1) RETURNING id', ['0x' + crypto.randomBytes(20).toString('hex')])).rows[0].id
const summary = async (user, q = '') => { const r = await fetch(`${base}/referral/summary${q}`, { headers: { 'x-test-user': user } }); return { status: r.status, data: await r.json() } }

before(async () => {
  const app = express()
  app.use(referralRoutes({ pool, audit: async () => {}, requireAuth: (req, _res, next) => { req.user = { user_id: req.headers['x-test-user'] }; next() } }))
  server = app.listen(0); base = `http://127.0.0.1:${server.address().port}`
})
after(async () => { server.closeAllConnections(); server.close(); await pool.end() })

test('parallel first requests of one user all get the same code', async () => {
  const user = await newUser()
  const all = await Promise.all(Array.from({ length: 12 }, () => summary(user)))
  assert.ok(all.every(r => r.status === 200), JSON.stringify(all.map(r => r.status)))
  assert.equal(new Set(all.map(r => r.data.code)).size, 1)
})

test('the count is the total and every referral is reachable page by page', async () => {
  const user = await newUser()
  const { code } = (await summary(user)).data
  await pool.query(`WITH u AS (INSERT INTO openfund_users (wallet_address) SELECT '0x' || md5(random()::text || i) || substr(md5(i::text), 1, 8) FROM generate_series(1, 230) i RETURNING id)
    INSERT INTO referral_attributions (referred_user_id, referrer_user_id, code) SELECT id, $1, $2 FROM u`, [user, code])
  const first = (await summary(user)).data.attributed, second = (await summary(user, '?offset=200')).data.attributed
  assert.deepEqual([first.count, first.referrals.length, second.count, second.referrals.length], [230, 200, 230, 30])
  assert.equal((await summary(user, '?offset=-1')).data.attributed.referrals.length, 200, 'an invalid offset is the first page')
})
