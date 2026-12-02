/**
 * OPS A14: open-loop load on sign-up, sign-in and the purchase path.
 *
 * Each journey is a new synthetic wallet (sign-up) going through the REAL
 * endpoints: POST /auth/nonce → EIP-4361 message signed by a throwaway key →
 * POST /auth/verify → GET /auth/me → GET /purchases/plans → POST /purchases/orders
 * → POST /purchases/orders/:id/intents (wallet payment request) →
 * GET /purchases/orders/:id/payment-status. A share of arrivals are returning
 * users who only sign in again (nonce + verify + me). No payment is sent; no
 * order is paid; nothing leaves the machine.
 *
 * Every wallet gets its own synthetic client IP via X-Forwarded-For (the app
 * trusts one proxy hop, as behind Render), so per-IP limits see independent
 * clients. Keys are derived from a run id and never written to disk.
 *
 * Env: TARGET (local or *staging* host only), RATES="1,2,4,8" arrivals/s per
 * stage, STAGE_S=30, RETURNING=0.3, OUT=summary.json, STOP_ERROR=0.1.
 */
import fs from 'node:fs'
import { keccak256, toHex } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { createSiweMessage } from 'viem/siwe'

const TARGET = process.env.TARGET || 'http://127.0.0.1:18080'
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$|^https:\/\/[^/]*(staging|-stg\.)/.test(TARGET)) throw new Error(`refusing: ${TARGET} is not local or a named staging host`)
const host = new URL(TARGET).host
const RATES = (process.env.RATES || '1,2,4,8').split(',').map(Number)
const STAGE_S = Number(process.env.STAGE_S || 30)
const RETURNING = Number(process.env.RETURNING ?? 0.3)
const STOP_ERROR = Number(process.env.STOP_ERROR ?? 0.1)
const OUT = process.env.OUT || 'auth-purchase-summary.json'
const RUN = Date.now().toString(36)
const MAX_INFLIGHT = 400

const xff = i => `10.${100 + ((i >> 16) & 127)}.${(i >> 8) & 255}.${(i & 255) + 1}`
const wallet = i => privateKeyToAccount(keccak256(toHex(`openfund-a14-${RUN}-${i}`)))
const pct = (xs, p) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); return Math.round(s[Math.min(s.length - 1, Math.ceil(p / 100 * s.length) - 1)]) }

let plans
async function timed(stage, step, fn) {
  const t = performance.now()
  let status = 0
  try { const r = await fn(); status = r.status; return r } catch (e) { status = 'net:' + (e.cause?.code || e.name); throw e } finally {
    const ms = performance.now() - t
    const s = (stage.steps[step] ||= { ms: [], codes: {} })
    s.ms.push(ms); s.codes[status] = (s.codes[status] || 0) + 1
  }
}
const ok = async (r, step) => { if (!r.ok) { const code = await r.json().then(j => j?.error, () => null); const e = new Error(`${step} ${r.status}${code ? ' ' + code : ''}`); e.status = r.status; throw e } return r }

async function signIn(stage, i) {
  const account = wallet(i)
  const headers = { 'content-type': 'application/json', 'x-forwarded-for': xff(i), origin: TARGET }
  const n = await ok(await timed(stage, 'nonce', () => fetch(TARGET + '/auth/nonce', { method: 'POST', headers, body: JSON.stringify({ address: account.address }) })), 'nonce')
  const { nonce } = await n.json()
  const message = createSiweMessage({ domain: host, address: account.address, statement: 'Sign in to Openfund', uri: `https://${host}`, version: '1', chainId: 42161, nonce, issuedAt: new Date() })
  const signature = await account.signMessage({ message })
  const v = await ok(await timed(stage, 'verify', () => fetch(TARGET + '/auth/verify', { method: 'POST', headers, body: JSON.stringify({ message, signature }) })), 'verify')
  const cookie = (v.headers.get('set-cookie') || '').split(';')[0]
  await v.arrayBuffer()
  const auth = { ...headers, cookie }
  await ok(await timed(stage, 'me', () => fetch(TARGET + '/auth/me', { headers: auth })), 'me').then(r => r.arrayBuffer())
  return auth
}

async function purchase(stage, auth, i) {
  const p = await ok(await timed(stage, 'plans', () => fetch(TARGET + '/purchases/plans', { headers: auth })), 'plans')
  await p.arrayBuffer()
  const o = await ok(await timed(stage, 'order', () => fetch(TARGET + '/purchases/orders', { method: 'POST', headers: auth, body: JSON.stringify({
    planSlug: plans.slug, accountSize: plans.size, idempotencyKey: `a14-${RUN}-${i}`,
    customer: { email: `a14-${i}@example.test` }, acceptTerms: true, termsVersion: plans.termsVersion,
  }) })), 'order')
  const { order } = await o.json()
  const it = await ok(await timed(stage, 'intent', () => fetch(TARGET + `/purchases/orders/${order.id}/intents`, { method: 'POST', headers: auth, body: JSON.stringify({ chainId: plans.chainId }) })), 'intent')
  await it.arrayBuffer()
  await ok(await timed(stage, 'status', () => fetch(TARGET + `/purchases/orders/${order.id}/payment-status`, { headers: auth })), 'status').then(r => r.arrayBuffer())
}

async function main() {
  const r = await (await fetch(TARGET + '/purchases/plans')).json()
  const plan = (r.plans || []).find(p => !p.free && p.accountSizesUsd?.length)
  const chainId = r.payment?.walletChains?.[0]?.chainId
  if (!plan || !chainId || !r.payment?.methods?.wallet) throw new Error('the target offers no paid plan or no wallet method (set PURCHASE_PAYMENT_TOKEN/RECEIVER/RPC_URL)')
  plans = { slug: plan.slug, size: plan.accountSizesUsd[0], termsVersion: r.termsVersion, chainId }

  const results = []
  const signedUp = []
  let next = 0
  for (const rate of RATES) {
    const stage = { rate, started: 0, done: 0, failed: 0, skipped: 0, journeyMs: [], errors: {}, steps: {}, ready: [] }
    let inflight = 0
    const t0 = Date.now()
    const readyTimer = setInterval(() => { fetch(TARGET + '/ready').then(x => x.json()).then(j => stage.ready.push(j.pools || j)).catch(() => {}) }, 1000)
    await new Promise(resolve => {
      const tick = setInterval(() => {
        if (Date.now() - t0 >= STAGE_S * 1000) { clearInterval(tick); resolve(); return }
        if (inflight >= MAX_INFLIGHT) { stage.skipped++; return }
        const returning = signedUp.length > 0 && Math.random() < RETURNING
        const i = returning ? signedUp[Math.floor(Math.random() * signedUp.length)] : next++
        stage.started++; inflight++
        const t = performance.now()
        ;(async () => {
          const auth = await signIn(stage, i)
          if (!returning) { signedUp.push(i); await purchase(stage, auth, i) }
        })().then(() => { stage.done++; stage.journeyMs.push(performance.now() - t) }, e => {
          stage.failed++; const k = e.status ? e.message : (e.cause?.code || e.message).slice(0, 60); stage.errors[k] = (stage.errors[k] || 0) + 1
        }).finally(() => { inflight-- })
      }, 1000 / rate)
    })
    /* drain: wait for this stage's journeys before measuring the next rate */
    for (let w = 0; inflight > 0 && w < 600; w++) await new Promise(res => setTimeout(res, 100))
    clearInterval(readyTimer)
    const elapsed = (Date.now() - t0) / 1000
    const errorRate = stage.started ? stage.failed / stage.started : 0
    const summary = {
      arrivalsPerS: rate, seconds: Math.round(elapsed), journeys: stage.started, completed: stage.done, failed: stage.failed, skippedAtCap: stage.skipped,
      errorRate: Number(errorRate.toFixed(4)), journeyMs: { p50: pct(stage.journeyMs, 50), p95: pct(stage.journeyMs, 95), p99: pct(stage.journeyMs, 99) },
      steps: Object.fromEntries(Object.entries(stage.steps).map(([k, s]) => [k, { n: s.ms.length, p50: pct(s.ms, 50), p95: pct(s.ms, 95), p99: pct(s.ms, 99), max: pct(s.ms, 100), codes: s.codes }])),
      errors: stage.errors,
      readyPools: stage.ready.length ? stage.ready[stage.ready.length - 1] : null,
    }
    results.push(summary)
    console.log(JSON.stringify({ rate, journeys: summary.journeys, errorRate: summary.errorRate, journeyP95: summary.journeyMs.p95,
      verifyP95: summary.steps.verify?.p95, orderP95: summary.steps.order?.p95, intentP95: summary.steps.intent?.p95, errors: summary.errors }))
    if (errorRate > STOP_ERROR) { console.log(`stop: error rate ${(errorRate * 100).toFixed(1)}% > ${STOP_ERROR * 100}% at ${rate}/s`); break }
  }
  fs.writeFileSync(OUT, JSON.stringify({ target: TARGET.replace(/\/\/[^/]*@/, '//'), run: RUN, stageSeconds: STAGE_S, returningShare: RETURNING, plan: { slug: plans.slug, size: plans.size }, stages: results }, null, 2))
  console.log('wrote ' + OUT)
}
await main()
