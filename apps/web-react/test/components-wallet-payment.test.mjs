/* OPS A6a: the wallet payment states the network, token, exact amount and full
 * addresses, and warns explicitly when the wallet is on another network. */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { load } from './support/dom.mjs'

const { wrongNetwork } = await load('../src/features/purchase/OpenfundPay.tsx')
const src = readFileSync(new URL('../src/features/purchase/OpenfundPay.tsx', import.meta.url), 'utf8')

test('A6a wrong network: only a connected wallet on a different chain than the payment', () => {
  assert.equal(wrongNetwork(true, 1, 42161), true)
  assert.equal(wrongNetwork(true, 42161, 42161), false)
  assert.equal(wrongNetwork(false, 1, 42161), false, 'a disconnected wallet has its own message')
  assert.equal(wrongNetwork(true, undefined, 42161), false)
  assert.equal(wrongNetwork(true, 1, undefined), false)
})

test('A6a the alert names both networks and is announced', () => {
  const alert = src.slice(src.indexOf('data-wrong-network'), src.indexOf('</p>}', src.indexOf('data-wrong-network')))
  assert.match(src, /wrongNetwork\(isConnected, walletChain, intent\?\.chainId \?\? chain\?\.chainId\) && <p className="of-profile-error" role="alert"/)
  assert.match(alert, /chainLabel\(walletChain!\)/); assert.match(alert, /chainLabel\(intent\?\.chainId \?\? chain!\.chainId\)/)
  assert.match(alert, /Confirm the network switch in your wallet before paying\./)
})

test('A6a the payment summary shows network, token, exact amount and full addresses', () => {
  for (const label of ["'Exact transfer amount'", "'Network'", "'Token'", "'Token contract'", "'Openfund treasury'"]) assert.ok(src.includes(label), label)
  assert.match(src, /data-full-address>\{intent\.token\}/)
  assert.match(src, /data-full-address>\{intent\.receiver\}/)
  assert.doesNotMatch(src, /short\(intent\.(token|receiver)\)/, 'addresses are never shortened in the payment summary')
  assert.match(src, /copyText\(intent\.receiver\)/)
})
