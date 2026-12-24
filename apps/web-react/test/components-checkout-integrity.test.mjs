import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { transformSync } from 'esbuild'
import { JSDOM } from 'jsdom'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'

// Mount the real checkout. Replace only its boundaries, keeping the real read guards.
const source = readFileSync(new URL('../src/features/purchase/CheckoutPage.tsx', import.meta.url), 'utf8')
const guards = readFileSync(new URL('../src/features/purchase/walletIntent.ts', import.meta.url), 'utf8')
const fixture = `
import {useCallback, useLayoutEffect, useEffect, useMemo, useRef, useState} from 'react'
const env = globalThis.checkoutFixture
const useSession = () => env.session, useSearchParams = () => [new URLSearchParams(env.params ?? {order:env.id}), p => env.setParams?.(p)]
const useInformationLocale = () => env.locale, dirOf = l => l === 'fa' ? 'rtl' : 'ltr'
const pick = (l,fa,en) => l === 'fa' ? fa : en, pickFormat = pick, planDisplayName = (_,p) => p.name
const apiFetch = async (url,init) => env.fetch(url,init), checkoutStatus = () => null, depayConfigured = () => false
const closeDePayPayment = () => {}, chainLabel = String, ticketStyle = {}, ConditionsPanel = () => null, MoreConditions = ConditionsPanel, ModelBanner = ConditionsPanel, ManualWarning = ConditionsPanel, txIdValid = () => true, txExplorerUrl = () => null, Link = () => null, DirArrow = Link, PaymentStatus = Link
const WalletPayment = ({orderId,remainingUsd}) => <button data-order={orderId}>{remainingUsd}</button>
`
const { code } = transformSync([fixture, guards, source.replace(/^import .*$/gm, '')].join('\n'), {loader:'tsx', jsx:'automatic', format:'esm'})
const moduleText = code.replace(/from "(react(?:\/jsx-runtime)?)"/g, (_, name) => 'from "' + import.meta.resolve(name) + '"')

test('a late paid order cannot change a partial checkout after navigation or wallet switch', async () => {
  const dom = new JSDOM('<div id="root"></div>', {url:'https://example.test/'})
  const old = Promise.withResolvers()
  const env = { locale:'en', id:'A', session:{status:'authenticated', user:{walletAddress:'one'}},
    async fetch(url) {
      if (url === '/purchases/plans') return {ok:true, data:{payment:{methods:{wallet:true},walletChains:[{}]}}}
      if (url === '/purchases/orders/A') return old.promise
      if (url.endsWith('/attempts')) return {ok:true, data:{attempts:[]}}
      if (url.endsWith('/payment-status')) return {ok:true, data:{order:{id:env.id},ledger:{receivedUsd:'6',remainingUsd:env.id === 'B' ? '4' : '0'}}}
      return {ok:true, data:{order:{id:env.id,price_usd:'10',status:'pending',plan_name:'Example'}}}
    } }
  Object.assign(globalThis, { window:dom.window, document:dom.window.document, checkoutFixture:env, IS_REACT_ACT_ENVIRONMENT:true })
  const root = createRoot(document.querySelector('#root'))
  try {
    const { default:Page } = await import('data:text/javascript;base64,' + Buffer.from(moduleText).toString('base64'))
    const render = () => act(async () => root.render(createElement(Page, {embedded:true})))
    await render()
    env.id = 'B'
    await render()
    assert.equal(document.querySelector('[data-order="B"]')?.textContent, '4')
    await act(async () => old.resolve({ok:true, data:{order:{id:'A',status:'paid'}}}))
    assert.equal(document.querySelector('.of-co-total b').textContent, '$4')
    env.locale = 'fa'
    env.session.user.walletAddress = 'two'
    env.id = 'C'
    await render()
    assert.equal(document.querySelector('.of-co-total b').textContent, '$0')
    assert.equal(document.querySelector('[data-order]'), null)
    assert.equal(document.querySelector('section').dir, 'rtl')

    // Ending the pending poll must not cancel the receipt for the same order.
    const slow = Promise.withResolvers()
    const previous = env.fetch
    let reads = 0
    env.id = 'D'
    env.locale = 'en'
    env.fetch = async url => {
      if (url.endsWith('/D')) return {ok:true, data:{order:{id:'D', status:++reads === 1 ? 'pending' : 'paid',plan_name:'Example'}}}
      if (url.endsWith('/payment-status')) return slow.promise
      if (url.endsWith('/receipt')) return {ok:true, data:{receipt:{orderId:'D',status:'paid',plan:{name:'Example'}}}}
      return previous(url)
    }
    await render()
    await act(async () => slow.resolve({ok:true,data:{order:{id:'D'}}}))
    assert.match(document.body.textContent, /Payment successful/)
    env.session = {status:'anonymous', user:null}
    await render()
    assert.match(document.body.textContent, /Your wallet is not connected — reconnect it\./)
    assert.doesNotMatch(document.body.textContent, /Payment successful/)
    assert.equal(document.querySelector('[data-order]'), null)
  } finally {
    await act(async () => root.unmount())
    dom.window.close()
    for (const key of ['window','document','checkoutFixture','IS_REACT_ACT_ENVIRONMENT']) delete globalThis[key]
  }
})

test('wallet signs only the full current remainder after a fresh balance check', async () => {
  const component = readFileSync(new URL('../src/features/purchase/OpenfundPay.tsx', import.meta.url), 'utf8')
  const mocks = `
    import {useEffect,useMemo,useRef,useState} from 'react'
    const env = globalThis.walletFixture, chainLabel = String, DirArrow = () => null
    const useAccount = () => ({ address:'payer', isConnected:true, chainId:1 })
    const useSwitchChain = () => ({ switchChainAsync: async () => env.switched++ })
    const useWriteContract = () => ({ writeContractAsync: async args => { env.writes.push(args); return 'hash' } })
    const useReadContract = () => ({ data:env.balance, refetch: async () => ({ data:env.fresh }) })
    const usePublicClient = () => null, formatUnits = String, erc20Abi = [], txExplorerUrl = () => null
    const apiFetch = async url => env.api ? env.api(url) : ({ok:true,data:{intent:env.intent,orderId:'A',txHash:'hash'}})
  `
  const compiled = transformSync([mocks, guards, component.replace(/^import .*$/gm, '')].join('\n'), {loader:'tsx', jsx:'automatic', format:'esm'})
  const text = compiled.code.replace(/from "(react(?:\/jsx-runtime)?)"/g, (_, name) => 'from "' + import.meta.resolve(name) + '"')
  const dom = new JSDOM('<div id="root"></div>', {url:'https://example.test/'})
  const env = { balance:4000000n, switched:0, writes:[], intent:{orderId:'A',id:'i',payer:'payer',chainId:2,token:'coin',receiver:'treasury',
    amountUnits:'10000000', amount:'10', amountUsd:'10', tokenDecimals:6, expiresAt:new Date(Date.now()+60000).toISOString()} }
  Object.assign(globalThis, { window:dom.window, document:dom.window.document, walletFixture:env, IS_REACT_ACT_ENVIRONMENT:true })
  const root = createRoot(document.querySelector('#root'))
  try {
    const { WalletPayment } = await import('data:text/javascript;base64,' + Buffer.from(text).toString('base64'))
    const render = (due='10', fa=false) => act(async () => root.render(createElement(WalletPayment, {
      orderId:'A', remainingUsd:due, chains:[{chainId:2}], sessionWallet:'payer', t:(p,e) => fa?p:e, onSubmitted() {},
    })))
    const button = () => document.querySelector('.of-co-pay')
    const click = () => act(async () => button().click())
    await render(); await click()
    assert.match(document.body.textContent, /full remaining amount/)
    assert.ok(button().disabled)
    await render('10', true)
    assert.match(document.body.textContent, /کل مانده/)
    for (const amount of [undefined, 10000000n, 11000000n]) {
      env.balance = amount
      env.fresh = amount && 4000000n
      await render()
      assert.equal(button().disabled, false)
      await click()
      assert.equal(env.writes.length, 0)
    }
    await render('0')
    assert.ok(button().disabled)
    env.intent = {...env.intent, amount:'6', amountUsd:'6', amountUnits:'6000000'}
    env.balance = env.fresh = 6000000n
    await render('6'); await click(); await click()
    assert.ok(env.switched)
    assert.deepEqual(env.writes.map(w => [w.chainId, w.address, ...w.args]), [[2,'coin','treasury',6000000n]])
  } finally {
    await act(async () => root.unmount())
    dom.window.close()
    delete globalThis.walletFixture
    delete globalThis.document
    delete globalThis.window
  }
})

let mounts = 0
async function mountCheckout(env, run) {
  const dom = new JSDOM('<div id="root"></div>', {url:'https://example.test/', pretendToBeVisual:true})
  Object.assign(globalThis, { window:dom.window, document:dom.window.document, localStorage:dom.window.localStorage, checkoutFixture:env, IS_REACT_ACT_ENVIRONMENT:true })
  localStorage.setItem('of.checkout.customer', JSON.stringify({ email:'buyer@example.test' }))
  const root = createRoot(document.querySelector('#root'))
  const plan = {slug:'standard', name:'Standard', accountSizesUsd:[10000], priceUsd:{10000:'100'}, free:false}
  env.locale = 'en'; env.session = {status:'authenticated', user:{walletAddress:'one'}, reload: async () => {}}
  env.setParams = p => { env.params = Object.fromEntries(p) }
  const answer = env.answer
  env.sent = []
  env.fetch = async (url, init) => {
    if (url === '/purchases/plans') return {ok:true, status:200, data:{plans:[plan], paymentsEnabled:true, termsVersion:'1', payment:{chains:[],manualChains:[{}],methods:{wallet:true,manual:true,depay:false},walletChains:[{chainId:1}]}}}
    env.sent.push({url, body: init?.body ? JSON.parse(init.body) : null})
    return answer(url, init)
  }
  const settle = async () => { for (let i = 0; i < 5; i++) await act(async () => root.render(createElement(env.Page, {embedded:true}))) }
  try {
    /* a fresh module per test: the fixture is bound when the module loads */
    env.Page = (await import('data:text/javascript;base64,' + Buffer.from(moduleText + '\n//' + ++mounts).toString('base64'))).default
    await settle()
    const button = text => [...document.querySelectorAll('button')].find(b => b.textContent === text)
    const click = async text => { await act(async () => button(text).click()); await settle() }
    const fill = async () => {
      await act(async () => document.querySelector('.of-co-accept input').click())
    }
    await run({ button, click, fill, settle, text: () => document.body.textContent })
  } finally {
    await act(async () => root.unmount())
    dom.window.close()
    for (const key of ['window','document','localStorage','checkoutFixture','IS_REACT_ACT_ENVIRONMENT']) delete globalThis[key]
  }
}
const OFFLINE = /server is unreachable/
const offline = async () => { throw new TypeError('Failed to fetch') }

test('a lost connection is said, frees the button, and the retry sends the same order key', async () => {
  const env = { params:{plan:'standard', size:'10000'}, answer: offline }
  await mountCheckout(env, async ({ button, click, fill, text }) => {
    await fill()
    for (const name of ['Pay with Wallet', 'Manual Transfer']) {
      await click(name)
      assert.match(text(), OFFLINE, name)
      assert.equal(button(name).disabled, false, name)
    }
    const orders = env.sent.filter(x => x.url === '/purchases/orders')
    assert.equal(orders.length, 2)
    assert.ok(orders[0].body.idempotencyKey)
    assert.equal(orders[0].body.idempotencyKey, orders[1].body.idempotencyKey)
    assert.equal(orders[0].body.expectedPriceUsd, '100', 'the amount shown goes with the order')
  })
})

test('a coupon that could not be checked is not called invalid', async () => {
  const env = { params:{plan:'standard', size:'10000', coupon:'SAVE'}, answer: offline }
  await mountCheckout(env, async ({ text }) => {
    assert.match(text(), OFFLINE)
    assert.doesNotMatch(text(), /not valid/)
  })
})

test('a migration purchase ignores a coupon in the link, valid or not', async () => {
  const pass = {id:'p1', plans:['standard'], maxSizeUsd:'10000', status:'issued'}
  const env = { params:{plan:'standard', size:'10000', migration:'p1', coupon:'SAVE'},
    answer: async url => url === '/migration/me' ? {ok:true, status:200, data:{pass}} : url === '/purchases/orders' ? {ok:false, status:409, data:{error:'price_changed'}} : {ok:true, status:200, data:{}} }
  await mountCheckout(env, async ({ button, click, fill, text }) => {
    assert.ok(!env.sent.some(x => x.url === '/purchases/quote'), 'no discount is asked for')
    assert.equal(env.params.coupon, undefined)
    assert.match(text(), /coupon cannot be used on the Migration path/)
    assert.match(document.querySelector('.of-co-total').textContent, /\$100/)
    await fill()
    assert.equal(button('Pay with Wallet').disabled, false)
    await click('Pay with Wallet')
    const order = env.sent.find(x => x.url === '/purchases/orders').body
    assert.equal(order.couponCode, undefined); assert.equal(order.migrationPassId, 'p1')
    assert.match(text(), /price has changed/)
  })
})

test('a migration pass that could not be checked can be checked again', async () => {
  let up = false
  const env = { params:{plan:'standard', size:'10000', migration:'p1'},
    answer: async url => up && url === '/migration/me' ? {ok:true, status:200, data:{pass:{id:'p1', plans:['standard'], maxSizeUsd:'10000', status:'issued'}}} : offline() }
  await mountCheckout(env, async ({ button, click, fill, text }) => {
    assert.match(text(), OFFLINE)
    await fill()
    assert.equal(button('Pay with Wallet').disabled, true, 'no ordinary order in place of a migration order')
    up = true
    await click('Try again')
    assert.match(text(), /starts at the funded stage/)
    assert.equal(button('Pay with Wallet').disabled, false)
  })
})

test('only a transfer that reverted on-chain can be paid again', async () => {
  const component = readFileSync(new URL('../src/features/purchase/OpenfundPay.tsx', import.meta.url), 'utf8')
  const mocks = `
    import {useEffect,useMemo,useRef,useState} from 'react'
    const env = globalThis.walletFixture, chainLabel = String, DirArrow = () => null
    const useAccount = () => ({ address:'payer', isConnected:true, chainId:2 })
    const useSwitchChain = () => ({}), useWriteContract = () => ({}), useReadContract = () => ({}), usePublicClient = () => null
    const formatUnits = String, erc20Abi = [], txExplorerUrl = () => null
    const apiFetch = async url => env.api(url)
  `
  const compiled = transformSync([mocks, guards, component.replace(/^import .*$/gm, '')].join('\n'), {loader:'tsx', jsx:'automatic', format:'esm'})
  const text = compiled.code.replace(/from "(react(?:\/jsx-runtime)?)"/g, (_, name) => 'from "' + import.meta.resolve(name) + '"')
  const dom = new JSDOM('<div id="root"></div>', {url:'https://example.test/'})
  const env = { api: async () => ({ok:true, status:202, data:{orderId:'A', txHash:'0xaa'}}) }
  Object.assign(globalThis, { window:dom.window, document:dom.window.document, localStorage:dom.window.localStorage, walletFixture:env, IS_REACT_ACT_ENVIRONMENT:true })
  const key = 'of.checkout.pending.A', prepare = () => document.querySelector('.of-co-pay')
  let root
  try {
    const { WalletPayment } = await import('data:text/javascript;base64,' + Buffer.from(text).toString('base64'))
    /* every open() is a page reload: only local storage survives */
    const open = async (attempts = []) => { if (root) await act(async () => root.unmount()); root = createRoot(document.querySelector('#root')); await show(attempts) }
    const show = attempts => act(async () => root.render(createElement(WalletPayment, { orderId:'A', remainingUsd:'10', chains:[{chainId:2}], sessionWallet:'payer', t:(p,e) => e, retryLabel:'Check again', onSubmitted() {}, attempts })))
    const attempt = (status, error_code = null) => [{tx_hash:'0xAA', chain_id:2, status, error_code}]
    localStorage.setItem(key, JSON.stringify({intentId:'i', txHash:'0xaa'}))
    /* the server refuses the hash: the money may still have moved */
    env.api = async () => ({ok:false, status:409, data:{error:'tx_already_used'}})
    await open()
    assert.equal(prepare(), null); assert.match(document.body.textContent, /already recorded/); assert.ok(localStorage.getItem(key))
    /* recorded and still being verified, also after a reload */
    env.api = async () => ({ok:true, status:202, data:{orderId:'A', txHash:'0xaa'}})
    await open(); assert.equal(prepare(), null)
    await open(attempt('pending', 'tx_pending')); assert.equal(prepare(), null)
    for (const code of ['wrong_token', 'insufficient_amount', 'verify_failed']) { await open(attempt('rejected', code)); assert.equal(prepare(), null, code) }
    /* another transaction's failure says nothing about this one */
    await open([{tx_hash:'0xbb', chain_id:2, status:'rejected', error_code:'tx_not_successful'}]); assert.equal(prepare(), null)
    /* reverted: no money moved */
    await show(attempt('rejected', 'tx_not_successful'))
    assert.ok(prepare()); assert.equal(prepare().disabled, false)
    assert.match(document.body.textContent, /failed on-chain and no funds were transferred/)
    assert.equal(localStorage.length, 0)
    await open(attempt('rejected', 'tx_not_successful')); assert.ok(prepare())
    /* a confirmed part payment leaves the rest to pay */
    localStorage.setItem('of.checkout.recorded.A', '0xaa')
    await open(); assert.equal(prepare(), null)
    await show(attempt('confirmed')); assert.ok(prepare())
    assert.doesNotMatch(document.body.textContent, /failed on-chain/)
  } finally {
    if (root) await act(async () => root.unmount())
    dom.window.close()
    for (const k of ['window','document','localStorage','walletFixture','IS_REACT_ACT_ENVIRONMENT']) delete globalThis[k]
  }
})
