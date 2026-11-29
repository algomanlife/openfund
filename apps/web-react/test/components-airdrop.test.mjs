/* The airdrop page as a signed-out visitor meets it (owner decision
 * 2026-11-28): five missions paying $1,000 to $5,000 in cash, each locked
 * with its certificate counters at zero, the rules that say it is never a
 * token and only the buying wallet can claim, and a way into checkout.
 * Nothing about a wallet is requested before one is connected. Replaces
 * the source-text copy checks of airdrop-page.test.mjs (ADR 0068, TD-04). */
import test, { afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { loadPage, cleanup, mockFetch, waitFor } from './support/dom.mjs'

const { mount } = await loadPage('../src/features/airdrop/AirdropPage.tsx')
afterEach(cleanup)

const MISSIONS = [['buy-share', '$1,000'], ['pass-share', '$2,000'], ['payout-share', '$3,000'], ['three-buys-pass', '$4,000'], ['ten-payouts', '$5,000']]
let calls
const open = async () => {
  calls = mockFetch([[/./, { status: 401, body: { error: 'unauthenticated' } }]])
  const view = await mount('/en/airdrop', '/:locale/airdrop')
  await waitFor(() => { if (view.container.querySelectorAll('[data-mission]').length < 5) throw Error('missions not shown') })
  return view
}
const text = el => el.textContent.replace(/\s+/g, ' ')

test('five missions in order pay $1,000 to $5,000 in cash, each with its badge', async () => {
  const view = await open()
  const cards = [...view.container.querySelectorAll('[data-mission]')]
  assert.deepEqual(cards.map(c => c.getAttribute('data-mission')), MISSIONS.map(([id]) => id))
  for (const [i, [id, amount]] of MISSIONS.entries()) {
    assert.match(text(cards[i]), new RegExp(`Cash reward\\s*\\${amount}`), id)
    assert.ok(cards[i].querySelector('svg path[d^="M"]'), `${id}: badge drawn`)
  }
})

test('signed out, every mission is locked at zero certificates and no wallet data is requested', async () => {
  const view = await open()
  for (const card of view.container.querySelectorAll('[data-mission]')) {
    assert.ok(card.classList.contains('is-locked'), card.getAttribute('data-mission'))
    assert.match(text(card), /Locked/)
    assert.doesNotMatch(text(card), /[1-9]\d* \/ \d+/, 'no certificate counted yet')
  }
  assert.match(text(view.container), /Connect your wallet to see your achievements/)
  assert.ok(!calls.some(c => /\/airdrop\//.test(c.url)), 'no airdrop request without a wallet')
})

test('the rules: never a token, separate from the League, only the buying wallet claims, no KYC', async () => {
  const page = text((await open()).container)
  assert.match(page, /never a token/)
  assert.match(page, /separate from the Openfund Premium League/)
  assert.match(page, /Only the connected wallet that bought the challenge can claim/)
  assert.match(page, /No KYC/)
})

test('the page leads to checkout, certificate verification and the Terms', async () => {
  const view = await open()
  const hrefs = [...view.container.querySelectorAll('main a, [class^="ad-"] a, a')].map(a => a.getAttribute('href'))
  for (const href of ['/en/checkout', '/en/certificate-verification', '/en/terms']) assert.ok(hrefs.includes(href), href)
})
