import test from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
const require = createRequire(import.meta.url)
const { JSDOM } = require('jsdom'), React = require('react'), { createRoot } = require('react-dom/client')
async function load(file, plugins = []) {
 const result = await build({ entryPoints: [fileURLToPath(new URL(file, import.meta.url))], bundle: true, write: false,
  platform: 'node', format: 'cjs', packages: 'external', loader: { '.css': 'empty' }, plugins })
 const mod = { exports: {} }; new Function('require', 'module', 'exports', result.outputFiles[0].text)(require, mod, mod.exports)
 return mod.exports
}
const { planAvailability } = await load('../src/features/purchase/availability.ts')
test('availability requires strict authoritative per-plan flags, never a global payment inference', () => {
 const plans = [{ slug: 'standard', available: false }, { slug: 'instant', available: true }, { slug: 'trial', free: true, available: true }]
 assert.equal(planAvailability(undefined, 'standard'), 'checking')
 for (const value of [null, {}, { plans: null }, { plans: [{}] }]) assert.equal(planAvailability(value, 'standard'), 'unknown')
 assert.equal(planAvailability({ plans, paymentsEnabled: true }, 'standard'), 'blocked')
 assert.equal(planAvailability({ plans, paymentsEnabled: true }, 'instant'), 'available')
 assert.equal(planAvailability({ plans, paymentsEnabled: false }, 'instant'), 'payments-disabled')
 assert.equal(planAvailability({ plans, paymentsEnabled: 'true' }, 'instant'), 'unknown')
 assert.equal(planAvailability({ plans, paymentsEnabled: true }, 'missing'), 'unknown')
 assert.equal(planAvailability({ plans }, 'trial'), 'available')
 assert.equal(planAvailability({ plans: [{ slug: 'standard', available: 'true' }], paymentsEnabled: true }, 'standard'), 'unknown')
})

test('actual landing bridge follows selection, backend failure and refresh without creating orders', async () => {
 const pending = [], paths = []
 const plugin = { name: 'public-catalog-transport', setup(build) {
  build.onResolve({ filter: /useOpenfundSession$/ }, () => ({ path: 'catalog', namespace: 'fixture' }))
  build.onLoad({ filter: /.*/, namespace: 'fixture' }, () => ({ contents: 'export const apiFetch = (...args) => globalThis.__catalogFetch(...args)', loader: 'js' }))
 } }
 const { CheckoutHost } = await load('../src/features/purchase/CheckoutHost.tsx', [plugin])
 const dom = new JSDOM(`<div id="builder"><div class="account-presets"><button data-preset="standard" class="active"></button><button data-preset="instant"></button></div><p class="sample-note"></p><div id="challenge-order"><p></p></div></div><div id="selection-dialog"><p class="dialog-note"></p><button id="dialog-done"></button></div><div id="react-root"></div>`, { url: 'https://openfund.example/en/challenges' })
 const originals = Object.fromEntries(['window', 'document', 'MutationObserver', 'addEventListener', 'removeEventListener', '__catalogFetch', 'IS_REACT_ACT_ENVIRONMENT'].map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)]))
 Object.assign(globalThis, { window: dom.window, document: dom.window.document, MutationObserver: dom.window.MutationObserver,
  addEventListener: dom.window.addEventListener.bind(dom.window), removeEventListener: dom.window.removeEventListener.bind(dom.window),
  IS_REACT_ACT_ENVIRONMENT: true, __catalogFetch: (path, options) => { paths.push({ path, options }); return new Promise(resolve => pending.push(resolve)) } })
 dom.window.ofUiLang = 'en'
 const root = createRoot(document.getElementById('react-root'))
 const note = () => document.querySelector('.dialog-note')
 try {
  await React.act(async () => root.render(React.createElement(CheckoutHost)))
  assert.equal(note().dataset.availability, 'checking')
  await React.act(async () => pending.shift()({ ok: true, data: { paymentsEnabled: true, plans: [{ slug: 'standard', available: false }, { slug: 'instant', available: true }] } }))
  assert.equal(note().dataset.availability, 'blocked')
  assert.match(note().textContent, /unavailable/)
  await React.act(async () => {
   document.querySelector('[data-preset="standard"]').classList.remove('active')
   document.querySelector('[data-preset="instant"]').classList.add('active')
   await new Promise(setImmediate)
  })
  assert.equal(note().dataset.availability, 'available')
  assert.match(note().textContent, /server verifies price and eligibility/)
  await React.act(async () => {
   dom.window.dispatchEvent(new dom.window.Event('focus'))
   dom.window.dispatchEvent(new dom.window.Event('focus'))
   const older = pending.shift(), latest = pending.shift()
   latest({ ok: true, data: { paymentsEnabled: true, plans: [{ slug: 'instant', available: false }] } })
   await new Promise(setImmediate)
   older({ ok: true, data: { paymentsEnabled: true, plans: [{ slug: 'instant', available: true }] } })
  })
  assert.equal(note().dataset.availability, 'blocked', 'an older response cannot restore an obsolete availability claim')
  await React.act(async () => { dom.window.dispatchEvent(new dom.window.Event('focus')); pending.shift()({ ok: false }); })
  assert.equal(note().dataset.availability, 'unknown', 'failure cannot retain an unverified availability claim')
  assert.equal(document.getElementById('dialog-done').textContent.trim(), 'Review plan')
  for (const locale of ['fa', 'ar', 'ru', 'zh-CN', 'es', 'fr', 'de']) {
   await React.act(async () => { dom.window.ofUiLang = locale; dom.window.dispatchEvent(new dom.window.Event('of-language')); })
   assert.equal(note().dataset.availability, 'unknown')
   assert.notEqual(note().textContent, 'Availability could not be verified. Check current requirements in checkout.', locale)
   assert.ok(document.getElementById('dialog-done').textContent.trim().length > 0)
  }
  assert.ok(paths.length >= 4)
  assert.ok(paths.every(r => r.path === '/purchases/plans' && r.options.cache === 'no-store'), 'presentation never creates a financial order')
 } finally {
  await React.act(async () => root.unmount()); dom.window.close()
  for (const [key, descriptor] of Object.entries(originals)) { if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key] }
 }
})
