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
