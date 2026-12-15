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
const useSession = () => env.session, useSearchParams = () => [new URLSearchParams({order:env.id}), () => {}]
const useInformationLocale = () => env.locale, dirOf = l => l === 'fa' ? 'rtl' : 'ltr'
const pick = (l,fa,en) => l === 'fa' ? fa : en, pickFormat = pick, planDisplayName = (_,p) => p.name
const apiFetch = url => env.fetch(url), checkoutStatus = () => null, depayConfigured = () => false
const closeDePayPayment = () => {}, Link = () => null, DirArrow = Link, PaymentStatus = Link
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
    const apiFetch = async () => ({ok:true,data:{intent:env.intent,orderId:'A',txHash:'hash'}})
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
