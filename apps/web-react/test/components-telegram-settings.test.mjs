/* Telegram notification settings (ADR 0088): connect, wait for the bot,
 * per-event preferences and disconnect, against a stubbed session API. */
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { buildSync } from 'esbuild'
import { JSDOM } from 'jsdom'
import React, { act } from 'react'

const require = createRequire(import.meta.url)
function component(apiFetch, page) {
  const bundle = buildSync({
    entryPoints: [fileURLToPath(new URL(`../src/features/${page}.tsx`, import.meta.url))],
    bundle: true, write: false, platform: 'node', format: 'cjs', jsx: 'automatic',
    packages: 'external', external: ['../../session/useOpenfundSession', '../../i18n/locales', '*.css'],
  })
  const mod = { exports: {} }
  const resolve = name => {
    if (name.endsWith('.css')) return {}
    if (name.endsWith('/useOpenfundSession')) return { apiFetch }
    if (name.endsWith('/locales')) return { pick: (_, fa, en) => en, intlLocale: () => 'en', LOCALES: ['en', 'fa'], LOCALE_NAMES: { en: 'English', fa: 'فارسی' } }
    if (name === 'react-router-dom') return { Link: ({ children, to, ...rest }) => React.createElement('a', { href: to, ...rest }, children) }
    return require(name)
  }
  new Function('require', 'module', 'exports', bundle.outputFiles[0].text)(resolve, mod, mod.exports)
  return mod.exports.default
}

const PREFS = { opened: true, closed: true, sl: true, tp: true, auto_close: true, protection: true, near_fail: true, challenge: true,
  purchases: true, payouts: true, support: true, tournaments: true, daily_summary: false }

async function withDom(run) {
  const dom = new JSDOM('<div id="root"></div>', { pretendToBeVisual: true })
  const saved = { window: globalThis.window, document: globalThis.document, IS_REACT_ACT_ENVIRONMENT: globalThis.IS_REACT_ACT_ENVIRONMENT }
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true })
  dom.window.open = () => null
  dom.window.HTMLElement.prototype.scrollIntoView = () => {}
  const { createRoot } = await import('react-dom/client')
  const root = createRoot(document.querySelector('#root'))
  try { await run(root, dom) } finally {
    await act(async () => root.unmount())
    dom.window.close()
    Object.assign(globalThis, saved)
  }
}
const button = label => [...document.querySelectorAll('button')].find(b => b.textContent.trim() === label)

test('an unconfigured channel says it opens soon and offers no connect button', async () => {
  const Settings = component(async () => ({ ok: true, data: { available: false, botUsername: null, status: 'none', locale: null, preferences: PREFS, linkedAt: null, linkExpiresAt: null } }), 'inbox/TelegramSettings')
  await withDom(async root => {
    await act(async () => root.render(React.createElement(Settings, { locale: 'en' })))
    assert.match(document.body.textContent, /Telegram notifications open soon\./)
    assert.equal(button('Connect Telegram'), undefined)
  })
})

test('connect shows the one-time bot link, then preferences and disconnect once linked', async () => {
  const calls = []
  let state = { available: true, botUsername: 'openfund_bot', status: 'none', locale: null, preferences: { ...PREFS }, linkedAt: null, linkExpiresAt: null }
  const Settings = component(async (path, init = {}) => {
    calls.push([init.method || 'GET', path, init.body])
    if (path === '/notifications/telegram/link') {
      state = { ...state, status: 'pending', linkExpiresAt: new Date(Date.now() + 600_000).toISOString() }
      return { ok: true, data: { url: 'https://t.me/openfund_bot?start=abcdefghijklmnopqrstuv', expiresAt: state.linkExpiresAt } }
    }
    if (init.method === 'PATCH') { const body = JSON.parse(init.body); state = { ...state, preferences: { ...state.preferences, ...body.preferences } }; return { ok: true, data: state } }
    if (init.method === 'DELETE') { state = { ...state, status: 'unlinked' }; return { ok: true, data: state } }
    return { ok: true, data: state }
  }, 'inbox/TelegramSettings')
  await withDom(async root => {
    await act(async () => root.render(React.createElement(Settings, { locale: 'fa' })))
    await act(async () => button('Connect Telegram').click())
    assert.deepEqual(calls.find(c => c[1] === '/notifications/telegram/link').slice(0, 3), ['POST', '/notifications/telegram/link', JSON.stringify({ locale: 'fa' })])
    const link = [...document.querySelectorAll('a')].find(a => a.textContent === 'Open the bot')
    assert.equal(link.getAttribute('href'), 'https://t.me/openfund_bot?start=abcdefghijklmnopqrstuv')
    assert.equal(link.getAttribute('rel'), 'noopener noreferrer')
    assert.match(document.body.textContent, /Press Start in Telegram/)

    /* the bot confirms: the panel shows preferences after the next poll */
    state = { ...state, status: 'active', locale: 'fa', linkExpiresAt: null }
    await act(async () => { await new Promise(r => setTimeout(r, 3_200)) })
    assert.match(document.body.textContent, /Connected/)
    const boxes = [...document.querySelectorAll('input[type=checkbox]')]
    assert.equal(boxes.length, 13)
    assert.equal(boxes.filter(b => b.checked).length, 12, 'daily summary is off by default')
    await act(async () => boxes[0].click())
    assert.deepEqual(JSON.parse(calls.findLast(c => c[0] === 'PATCH')[2]), { preferences: { opened: false } })
    assert.equal(document.querySelectorAll('input[type=checkbox]')[0].checked, false)

    await act(async () => button('Disconnect Telegram').click())
    assert.ok(calls.some(c => c[0] === 'DELETE'))
    assert.ok(button('Connect Telegram'))
  })
})

test('the header shortcut links to the Telegram panel and marks a linked chat', async () => {
  const Shortcut = component(async () => ({ ok: true, data: { status: 'active' } }), 'inbox/TelegramShortcut')
  await withDom(async root => {
    await act(async () => root.render(React.createElement(Shortcut, { locale: 'fa', signedIn: true })))
    const a = document.querySelector('a.of-telegram-shortcut')
    assert.equal(a.getAttribute('href'), '/fa/prop/inbox#telegram')
    assert.equal(a.dataset.linked, 'true')
    assert.equal(a.getAttribute('aria-label'), 'Telegram notifications are on')
    assert.ok(a.querySelector('svg[aria-hidden=true]'))
    await act(async () => root.render(React.createElement(Shortcut, { locale: 'fa', signedIn: false })))
    assert.equal(document.querySelector('a.of-telegram-shortcut'), null)
  })
})
