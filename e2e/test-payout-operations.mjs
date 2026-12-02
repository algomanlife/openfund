/* Payout operations browser acceptance (OPS NEW3). Backstage is the only
 * operator console: the former public /:locale/operations/payouts page asked
 * for the raw service token in a browser and stopped working once operators
 * were enabled (FIX8), so it was removed. This check drives the same reject
 * decision through Backstage against an isolated local backend and database,
 * and proves the retired public route no longer renders an operator form.
 * Local runtime only. The fixture never creates a real payment. */
import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { chromium } from 'playwright'
import { createBackstage } from '../apps/backstage/operations/server.js'
import { createVerifier } from '../apps/backstage/operations/password.js'

const { Pool } = createRequire(new URL('../apps/backend/package.json', import.meta.url))('pg')
const base = new URL(process.env.TEST_FRONTEND_URL || 'http://localhost:8291')
const upstream = new URL(process.env.TEST_BACKEND_URL || base.href)
const dbUrl = new URL(process.env.DATABASE_URL)
const token = process.env.ADMIN_API_TOKEN
const loopback = url => ['localhost', '127.0.0.1'].includes(url.hostname)
if (!loopback(base) || !loopback(upstream) || !/test|audit|_ci/.test(dbUrl.pathname) || !token)
  throw new Error('Payout browser acceptance requires a local runtime, isolated database and test operator access.')

const owner = 'payout-browser-owner'
const password = randomBytes(20).toString('base64url')
const port = Number(process.env.BACKSTAGE_PAYOUT_TEST_PORT || 8317)
const origin = 'http://127.0.0.1:' + port
const pool = new Pool({ connectionString: dbUrl.toString() })
const server = createBackstage({ origin, backend: upstream.origin, cms: 'http://127.0.0.1:8055', owner,
  realSettlement: false, verifier: await createVerifier(password), credential: token })
await new Promise(resolve => server.listen(port, '127.0.0.1', resolve))
const browser = await chromium.launch()
try {
  const suffix = randomUUID()
  const wallet = '0x' + suffix.replaceAll('-', '') + '00000001'
  const row = async (sql, values) => (await pool.query(sql, values)).rows[0]
  const user = await row('INSERT INTO openfund_users(wallet_address) VALUES ($1) RETURNING id', [wallet])
  const plan = await row("INSERT INTO challenge_plans(slug,name,status) VALUES ($1,'Isolated payout browser check','inactive') RETURNING id", [suffix])
  const account = await row("INSERT INTO demo_accounts(user_id,account_type,currency,balance) VALUES ($1,'challenge','USD',10000) RETURNING id", [user.id])
  const challenge = await row(`INSERT INTO openfund_challenges(user_id,challenge_plan_id,demo_account_id,account_size_usd)
    VALUES ($1,$2,$3,10000) RETURNING id`, [user.id, plan.id, account.id])
  const payout = await row(`INSERT INTO withdrawal_requests(user_id,challenge_id,amount_usd,kind,recipient_wallet,eligibility)
    VALUES ($1,$2,23.45,'reward',$3,'{"reward":"23.45"}') RETURNING id`, [user.id, challenge.id, wallet])
  /* the admin API still refuses a browser request without the service token */
  assert.equal((await fetch(new URL('/admin/withdrawals', upstream))).status, 403)

  /* the retired public page renders no operator form and asks for no token */
  const site = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  await site.goto(new URL('/en/operations/payouts', base).href, { waitUntil: 'load' })
  /* the not-found handling redirects once; let it settle before asserting */
  await site.waitForTimeout(3000)
  assert.equal(await site.getByLabel('Operator token').count(), 0, 'the retired operator page still renders')
  assert.equal(await site.locator('input[type=password]').count(), 0, 'a public page asks for a secret')
  await site.close()

  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(origin)
  await page.getByLabel('Owner identity').fill(owner)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await page.getByRole('heading', { name: 'Overview' }).waitFor()
  await page.goto(`${origin}/#/payouts?id=${payout.id}`)
  await page.getByRole('heading', { name: 'Payout details' }).waitFor()
  await page.getByRole('button', { name: 'Reject', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Decision note').fill('Isolated test explanation for the rejection.')
  await dialog.getByLabel('Password', { exact: true }).fill(password)
  await dialog.getByRole('button', { name: 'Confirm decision' }).click()
  await dialog.waitFor({ state: 'hidden' })
  const result = await row('SELECT status,note FROM withdrawal_requests WHERE id=$1', [payout.id])
  assert.equal(result.status, 'rejected')
  assert.match(result.note, /Isolated test explanation/)
  assert.deepEqual(errors, [])
  console.log('Payout operations browser check passed (Backstage).')
} finally {
  await browser.close()
  await new Promise(resolve => server.close(resolve))
  await pool.end()
}
