/* OPS A5: resume a wallet payment after a refresh and after a wallet reconnect.
 *
 * Real local SIWE/PostgreSQL and a disposable EIP-6963 signer (the pattern of
 * test-purchase-flow.cjs). The signer returns a synthetic transaction hash for
 * eth_sendTransaction: nothing is broadcast and no chain is written; the
 * server only records the hash on the payment intent (verification would run
 * later in the payment watcher, here against an in-memory mock RPC).
 *
 * By default the script starts its own backend (built frontend in react/,
 * DATABASE_URL = a disposable database whose name contains "test") with
 * placeholder PURCHASE_PAYMENT_RECEIVER/TOKEN/DECIMALS so the wallet method is
 * offered. With TEST_FRONTEND_URL it uses that server instead, which must be
 * started with the same placeholders and SIM_TEST_MODE=1.
 *
 * Checks:
 *  1. the wallet returns a hash and the page closes before the server is told:
 *     after a refresh the same order is shown and the saved hash is submitted
 *  2. a refresh never creates a second order (?order=<id> resumes it)
 *  3. re-sending the same hash is idempotent (one attempt) and clears the saved copy
 *  4. a wallet disconnect shows the reconnect warning and keeps the order;
 *     reconnecting restores the session and the same order
 */
const { chromium } = require('playwright')
const { spawn } = require('node:child_process')
const net = require('node:net')
const { createMockChain } = require('./helpers/mock-evm-rpc.cjs')
const { createRequire } = require('node:module')
const path = require('node:path'), fs = require('node:fs'), crypto = require('node:crypto')
const req = createRequire(path.resolve(__dirname, '../apps/backend/package.json'))
const { generatePrivateKey, privateKeyToAccount } = req('viem/accounts')
const ROOT = path.resolve(__dirname, '..')
let BASE = (process.env.TEST_FRONTEND_URL || '').replace(/\/$/, '')
let API = (process.env.TEST_BACKEND_URL || BASE).replace(/\/$/, '')
/* synthetic placeholders: no real token contract or treasury */
const RECEIVER = '0x000000000000000000000000000000000000a5a5'
const TOKEN = '0x00000000000000000000000000000000000a5c01'
const sleep = ms => new Promise(r => setTimeout(r, ms))
const freePort = () => new Promise(r => { const srv = net.createServer().listen(0, '127.0.0.1', () => { const port = srv.address().port; srv.close(() => r(port)) }) })
async function startServer() {
  if (!/test|audit|_ci/.test(process.env.DATABASE_URL || '')) throw new Error('Set DATABASE_URL to a disposable database whose name contains "test" (or TEST_FRONTEND_URL)')
  const chain = createMockChain({ chainId: 42161, decimals: 6 })
  const rpcUrl = await chain.listen()
  const port = await freePort()
  const env = { ...process.env, NODE_ENV: 'test', SIM_TEST_MODE: '1', PORT: String(port), ALLOWED_DOMAINS: `localhost:${port}`,
    CSP_EXTRA_CONNECT: 'http://localhost:8055', PURCHASE_PAYMENT_RECEIVER: RECEIVER, PURCHASE_PAYMENT_CHAIN: '42161',
    PURCHASE_PAYMENT_TOKEN: TOKEN, PURCHASE_PAYMENT_DECIMALS: '6', PURCHASE_RPC_URL: rpcUrl }
  for (const k of Object.keys(env)) if (k.startsWith('VITE_')) delete env[k]
  const logFile = path.join(OUT, 'server.log')
  const server = spawn(process.execPath, ['apps/backend/server.js'], { cwd: ROOT, env, stdio: ['ignore', fs.openSync(logFile, 'w'), fs.openSync(logFile, 'a')] })
  BASE = API = `http://localhost:${port}`
  for (let i = 0; ; i++) {
    try { if ((await fetch(BASE + '/health')).ok) break } catch { /* booting */ }
    if (i > 60) throw new Error('server did not start; see ' + logFile)
    await sleep(500)
  }
  return async () => { server.kill('SIGTERM'); await chain.close() }
}
const OUT = path.resolve(__dirname, '../output/playwright/payment-resume')
fs.mkdirSync(OUT, { recursive: true })
let failures = 0
const check = (label, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ' — ' + detail}`) }
const SIGN_IN = /^(Sign in|Account)$/

async function walletButton(page, name) {
  const button = page.getByRole('button', { name, exact: true, includeHidden: true }).first()
  await button.waitFor({ state: 'attached' })
  const menu = button.locator('xpath=ancestor::details[contains(@class,"rk-account-menu")]')
  if (await menu.count() && !await menu.evaluate(el => el.open)) await menu.locator('summary').click()
  return button
}
async function connect(page) {
  for (let attempt = 0; attempt < 5; attempt++) {
    try { await page.getByRole('button', { name: SIGN_IN, includeHidden: true }).first().waitFor({ state: 'attached', timeout: 6000 }); return } catch { /* not connected yet */ }
    const btn = page.locator('.rk-chip-connect')
    if (await btn.count()) await btn.first().click({ timeout: 3000 }).catch(() => {})
    if (await page.locator('[data-wallet-picker]').count()) await page.locator('[data-wallet-picker] [data-wallet-id]').first().click().catch(() => {})
  }
  await page.getByRole('button', { name: SIGN_IN, includeHidden: true }).first().waitFor({ state: 'attached', timeout: 20000 })
}
async function signIn(page) {
  const account = page.getByRole('button', { name: 'Account', exact: true, includeHidden: true }).first()
  for (let attempt = 0; attempt < 3; attempt++) {
    try { await account.waitFor({ state: 'attached', timeout: 4000 }); return } catch { /* not signed in yet */ }
    if (!await page.getByRole('button', { name: 'Sign in', exact: true, includeHidden: true }).count()) continue
    try { await (await walletButton(page, 'Sign in')).click({ timeout: 5000 }) } catch { continue }
    try { await account.waitFor({ state: 'attached', timeout: 15000 }); return } catch { /* re-render race */ }
  }
  await account.waitFor({ state: 'attached', timeout: 30000 })
}
async function call(page, url, body, method) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await page.evaluate(async ({ url, body, method }) => {
        const r = await fetch(url, { method: method || (body ? 'POST' : 'GET'), credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
        return { status: r.status, data: await r.json().catch(() => null) }
      }, { url: API + url, body, method })
    } catch (e) {
      if (attempt >= 4 || !/destroyed|navigation/i.test(String(e))) throw e
      await page.waitForTimeout(1500)
    }
  }
}
const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.png`, timeout: 8000 }).catch(() => {})
const pendingKey = id => `of.checkout.pending.${id}`

;(async () => {
  const stopServer = BASE ? async () => {} : await startServer()
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const wallet = privateKeyToAccount(generatePrivateKey())
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await context.exposeFunction('resumeSign', ({ raw }) => wallet.signMessage({ message: { raw } }))
  await context.addInitScript(address => {
    const events = {}
    let permitted = sessionStorage.getItem('resume-wallet-approved') === 'yes'
    const emit = (n, ...args) => (events[n] || []).forEach(fn => fn(...args))
    const provider = {
      isRabby: true,
      on: (n, fn) => (events[n] = events[n] || []).push(fn),
      removeListener: (n, fn) => { events[n] = (events[n] || []).filter(x => x !== fn) },
      request: async ({ method, params }) => {
        if (method === 'eth_accounts') return permitted ? [address] : []
        if (method === 'eth_requestAccounts') { permitted = true; sessionStorage.setItem('resume-wallet-approved', 'yes'); emit('accountsChanged', [address]); return [address] }
        if (method === 'eth_chainId') return '0xa4b1'
        if (method === 'net_version') return '42161'
        if (method === 'personal_sign') return window.resumeSign({ raw: params[0] })
        if (method === 'eth_getBalance' || method === 'eth_getTransactionCount') return '0x0'
        if (method === 'eth_blockNumber') return '0x1'
        if (method === 'eth_estimateGas') return '0x5208'
        if (method === 'eth_gasPrice' || method === 'eth_maxPriorityFeePerGas') return '0x1'
        if (method === 'eth_call') return '0x' + '0'.repeat(64)
        if (['wallet_requestPermissions', 'wallet_getPermissions'].includes(method)) return [{ parentCapability: 'eth_accounts' }]
        if (method === 'wallet_revokePermissions') { permitted = false; sessionStorage.removeItem('resume-wallet-approved'); emit('accountsChanged', []); return null }
        /* synthetic hash: nothing is broadcast */
        if (method === 'eth_sendTransaction') {
          const hash = '0x' + [...crypto.getRandomValues(new Uint8Array(32))].map(b => b.toString(16).padStart(2, '0')).join('')
          sessionStorage.setItem('resume-last-hash', hash)
          return hash
        }
        if (method === 'eth_signTransaction' || method === 'eth_sendRawTransaction') throw new Error('raw transactions are not used in this test')
        return null
      },
    }
    /* test hook: the wallet extension drops the site's connection */
    window.__resumeDisconnect = () => { permitted = false; sessionStorage.removeItem('resume-wallet-approved'); emit('accountsChanged', []); emit('disconnect') }
    const announce = () => dispatchEvent(new CustomEvent('eip6963:announceProvider', { detail: { info: { uuid: '3f0c8c1e-8d8a-4a52-9d47-5b1f0a6c2e11', name: 'Rabby test signer', rdns: 'io.rabby', icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"/>' }, provider } }))
    addEventListener('eip6963:requestProvider', announce); announce()
  }, wallet.address)
  await context.route('http://localhost:8055/**', route => route.abort())
  // Wagmi reads balances through the public transport, independently of the injected signer.
  const { encodeFunctionData, encodeFunctionResult, decodeFunctionData, erc20Abi, multicall3Abi, toHex } = req('viem')
  const balanceCall = encodeFunctionData({ abi: erc20Abi, functionName: 'balanceOf', args: [wallet.address] })
  const funded = toHex(10000n * 1000000n, { size: 32 })
  let reads = 0
  const balanceOf = (token, data) => {
    if (token?.toLowerCase() !== TOKEN || data !== balanceCall) return null
    reads++
    return funded
  }
  const { arbitrum } = req('viem/chains')
  await context.route(arbitrum.rpcUrls.default.http[0], async route => {
    const { method, params, id } = route.request().postDataJSON()
    const call = params?.[0]
    let result = method === 'eth_estimateGas' ? '0x10000' : '0x1'
    if (method === 'eth_call') {
      if (call.data.startsWith('0x82ad56cb')) {
        const { args: [calls] } = decodeFunctionData({ abi: multicall3Abi, data: call.data })
        result = encodeFunctionResult({ abi: multicall3Abi, functionName: 'aggregate3', result: calls.map(c => {
          const value = balanceOf(c.target, c.callData)
          return { success: !!value, returnData: value || '0x' }
        }) })
      } else result = balanceOf(call.to, call.data) || '0x'
    }
    await route.fulfill({ json: { jsonrpc: '2.0', id, result } })
  })

  try {
    const plans = await (await fetch(API + '/purchases/plans')).json()
    const methods = plans.payment?.methods || {}
    if (!methods.wallet) throw new Error('the server does not offer wallet payment — set PURCHASE_PAYMENT_TOKEN/DECIMALS/RECEIVER')
    const plan = (plans.plans || []).find(p => p.slug === 'standard') || (plans.plans || [])[0]
    const size = plan?.configuration?.accountSizesUsd?.[1] ?? plan?.configuration?.accountSizesUsd?.[0]

    /* ---------- sign in and open checkout ---------- */
    await page.goto(`${BASE}/en/checkout?plan=${plan.slug}&size=${size}`)
    await connect(page); await signIn(page)
    check('SIWE sign-in on checkout', (await call(page, '/auth/me')).status === 200)
    await page.getByLabel('Email for the receipt').fill('resume@example.test')
    await page.locator('.of-co-accept input').check()

    /* ---------- create the order and prepare the wallet payment ---------- */
    await page.getByRole('button', { name: 'Pay with Wallet', exact: true }).first().click()
    await page.waitForURL(/[?&]order=[0-9a-f-]{36}/, { timeout: 15000 })
    const orderId = new URL(page.url()).searchParams.get('order')
    check('the order id is kept in the URL', !!orderId)
    await page.getByRole('button', { name: /^Prepare payment/ }).click()
    const payButton = page.getByRole('button', { name: /^Pay\b/ }).last()
    await payButton.waitFor({ timeout: 15000 })

    /* ---------- 1. the page closes after the wallet returns a hash ----------
       the first submit never reaches the server (connection lost) */
    let blockSubmit = true
    await context.route('**/purchases/intents/*/submit', route => blockSubmit ? route.abort('internetdisconnected') : route.continue())
    await payButton.click()
    await page.waitForFunction(k => !!localStorage.getItem(k), pendingKey(orderId), { timeout: 15000 })
    check('the wallet balance was verified before signing', reads > 0)
    const saved = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), pendingKey(orderId))
    check('the wallet hash is saved before the server is told', /^0x[0-9a-f]{64}$/.test(saved?.txHash || ''), JSON.stringify(saved))
    const attempts = async () => ((await call(page, `/purchases/orders/${orderId}/attempts`)).data?.attempts || [])
      .filter(a => JSON.stringify(a).toLowerCase().includes(saved.txHash.toLowerCase()))
    check('the server has not recorded the hash yet', (await attempts()).length === 0)
    await shot(page, '1-hash-saved')

    /* the old document (and its retry loop) is gone once the new one commits */
    const resubmitted = page.waitForRequest(r => r.url().includes(`/purchases/intents/${saved.intentId}/submit`) && r.method() === 'POST', { timeout: 30000 })
    await page.reload({ waitUntil: 'commit' })
    blockSubmit = false
    const request = await resubmitted
    check('after a refresh the saved hash is submitted again', JSON.parse(request.postData() || '{}').txHash === saved.txHash)
    await page.waitForFunction(k => !localStorage.getItem(k), pendingKey(orderId), { timeout: 15000 })
    check('the saved hash is cleared once the server has it', true)
    await page.getByText('Transaction submitted and recorded', { exact: false }).waitFor({ timeout: 15000 })
    check('the page shows the submitted transaction', true)
    await shot(page, '2-resubmitted')

    /* ---------- 2. same order, no second order ---------- */
    check('the refresh resumes the same order', new URL(page.url()).searchParams.get('order') === orderId)
    const history = await call(page, '/purchases/history')
    const open = (history.data?.orders || []).filter(o => o.status === 'pending')
    check('exactly one open order exists', open.length === 1 && open[0].id === orderId, JSON.stringify(open.map(o => o.id)))
    check('the server recorded one payment attempt with the hash', (await attempts()).length === 1, JSON.stringify(await attempts()))

    /* ---------- 3. re-sending the same hash is idempotent ---------- */
    await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [pendingKey(orderId), saved])
    const again = page.waitForResponse(r => r.url().includes(`/purchases/intents/${saved.intentId}/submit`), { timeout: 20000 })
    await page.reload()
    const replay = await again
    check('the repeated hash is accepted again (idempotent)', replay.status() === 202 || replay.status() === 200, String(replay.status()))
    check('the repeat does not add a second attempt', (await attempts()).length === 1, JSON.stringify(await attempts()))
    await page.waitForFunction(k => !localStorage.getItem(k), pendingKey(orderId), { timeout: 15000 })
    check('the repeated copy is cleared', true)
    const history2 = await call(page, '/purchases/history')
    check('still exactly one open order', (history2.data?.orders || []).filter(o => o.status === 'pending').length === 1)

    /* ---------- 4. wallet disconnect and reconnect ---------- */
    await page.evaluate(() => window.__resumeDisconnect())
    await page.getByText('Your wallet is not connected — reconnect it.', { exact: true }).waitFor({ timeout: 15000 })
    check('a disconnected wallet shows the reconnect warning', true)
    check('the order stays on the page while the wallet is disconnected', new URL(page.url()).searchParams.get('order') === orderId)
    await shot(page, '3-disconnected')
    await page.reload()
    await connect(page); await signIn(page)
    check('the session is valid again after reconnecting', (await call(page, '/auth/me')).status === 200)
    check('the same order is resumed after reconnecting', new URL(page.url()).searchParams.get('order') === orderId)
    await page.getByText('Your wallet is not connected — reconnect it.', { exact: true }).waitFor({ state: 'detached', timeout: 15000 }).catch(() => {})
    check('the reconnect warning is gone', await page.getByText('Your wallet is not connected — reconnect it.', { exact: true }).count() === 0)
    const final = await call(page, '/purchases/history')
    check('no order was created by the reconnect', (final.data?.orders || []).filter(o => o.status === 'pending').length === 1)
    await shot(page, '4-reconnected')
    check('no uncaught page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
  } catch (e) {
    failures++
    console.error('FAIL - ' + (e.stack || e.message))
    const state = await page.evaluate(() => ({
      url: location.href,
      saved: Object.keys(localStorage).filter(k => k.startsWith('of.checkout.pending.')),
      wallet: !!document.querySelector('.of-pay-wallet'),
      tabs: [...document.querySelectorAll('.of-co-tabs [role=tab]')].map(b => `${b.textContent}:${b.getAttribute('aria-selected')}`),
    })).catch(() => null)
    console.error('page state: ' + JSON.stringify(state))
    await shot(page, 'failure')
  } finally {
    await browser.close()
    await stopServer()
  }
  console.log(failures ? `payment resume: ${failures} failed` : 'payment resume: all checks passed')
  process.exit(failures ? 1 : 0)
})()
