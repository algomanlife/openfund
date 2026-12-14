import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { buildSync } from 'esbuild'
import { JSDOM } from 'jsdom'
import React, { act } from 'react'

const require = createRequire(import.meta.url)
function component(apiFetch, page = 'inbox/InboxPage') {
  const bundle = buildSync({
    entryPoints: [fileURLToPath(new URL(`../src/features/${page}.tsx`, import.meta.url))],
    bundle: true, write: false, platform: 'node', format: 'cjs', jsx: 'automatic',
    packages: 'external', external: ['../../session/useOpenfundSession', '../../i18n/locales', '*.css', '../../data/planNames', '../information/InformationShell', '../information/content', '../navigation/OffCanvas'],
  })
  const mod = { exports: {} }
  const resolve = name => {
    if (name.endsWith('/planNames')) return { planDisplayName: (_, n) => n }
    if (name.endsWith('/InformationShell')) return { __esModule: true, default: p => p.children, Hero: p => p.children, useInformationLocale: () => 'en' }
    if (name.endsWith('/information/content')) return { text: (en, fa) => ({ en, fa }), tx: (_, v) => v.en }
    if (name.endsWith('/OffCanvas')) return { __esModule: true, default: () => null }
    if (name.endsWith('.css')) return {}
    if (name.endsWith('/useOpenfundSession')) return { apiFetch, useSession: () => ({ status: 'authenticated', user: { id: 'test' } }) }
    if (name.endsWith('/locales')) return { pickFormat: (_, fa, en) => en, pick: (_, fa, en) => en, normalizeLocale: () => 'en', intlLocale: () => 'en', dirOf: () => 'ltr' }
    if (name === 'react-router-dom') return { Link: p => p.children, useParams: () => ({ locale: 'en' }) }
    return require(name)
  }
  new Function('require', 'module', 'exports', bundle.outputFiles[0].text)(resolve, mod, mod.exports)
  return mod.exports.default
}

test('drafts, late pagination and read failures stay scoped in the inbox', async () => {
  const dom = new JSDOM('<div id="root"></div>')
  const saved = { window: globalThis.window, document: globalThis.document, IS_REACT_ACT_ENVIRONMENT: globalThis.IS_REACT_ACT_ENVIRONMENT }
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true })
  const { createRoot } = await import('react-dom/client')
  const root = createRoot(document.querySelector('#root'))
  const ok = data => ({ ok: true, data })
  const tickets = ['A', 'B'].map(reference => ({ reference, subject: reference, status: 'new' }))
  const thread = reference => ok({ reference, subject: reference, body: 'Body ' + reference, messages: [], total: 1, nextBefore: 1 })
  let release
  const Inbox = component(async (path, options) => {
    if (path === '/notifications') return ok({ notifications: [], unread: 1 })
    if (path === '/notifications/read') return { ok: false, status: 503 }
    if (path === '/support/inbox') return ok({ messages: tickets })
    if (options?.method === 'POST') return ok({})
    if (path.includes('?before')) return new Promise(resolve => { release = () => resolve(thread('A')) })
    return thread(path.split('/')[3])
  })
  const click = label => act(async () => {
    const button = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === label)
    assert.ok(button, label)
    button.click()
  })
  try {
    await act(async () => root.render(React.createElement(Inbox)))
    await click('A')
    const textarea = document.querySelector('textarea')
    await act(async () => {
      Object.getOwnPropertyDescriptor(dom.window.HTMLTextAreaElement.prototype, 'value').set.call(textarea, 'draft A')
      textarea.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    })
    assert.equal(document.querySelector('button[type=submit]').disabled, false)
    await click('Older messages')
    await click('B')
    assert.equal(document.querySelector('textarea').value, '')
    await act(async () => release())
    assert.match(document.body.textContent, /Body B/)
    assert.doesNotMatch(document.body.textContent, /Body A/)
    await click('Mark all as read')
    assert.match(document.querySelector('[role=alert]').textContent, /Error/)
  } finally {
    await act(async () => root.unmount())
    dom.window.close()
    Object.assign(globalThis, saved)
  }
})

test('disjoint history, cached Oracle, withdrawal reconciliation and draft preservation', async () => {
  const dom = new JSDOM('<div id="root"></div>', { pretendToBeVisual: true })
  const saved = { window: globalThis.window, document: globalThis.document, IS_REACT_ACT_ENVIRONMENT: globalThis.IS_REACT_ACT_ENVIRONMENT }
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true })
  const { createRoot } = await import('react-dom/client')
  const root = createRoot(document.querySelector('#root'))
  const ok = data => ({ ok: true, status: 200, data })
  const click = label => act(async () => {
    const button = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === label)
    assert.ok(button, label)
    button.click()
  })
  const render = (Page, props) => act(async () => root.render(React.createElement(Page, props)))
  try {
    let poll, newest = 30
    dom.window.setInterval = fn => { poll = fn; return 1 }
    const Inbox = component(async path => {
      if (path === '/support/inbox') return ok({ messages: [] })
      const last = path.includes('?') ? Number(path.split('=')[1]) - 1 : newest
      return ok({ unread: 0, notifications: Array.from({ length: Math.min(30, last) }, (_, i) => ({
        id: String(last - i), kind: 'test', payload: {}, created_at: '2026-01-01', read_at: '2026-01-01',
      })) })
    })
    await render(Inbox)
    await click('More · Notifications')
    newest = 61
    await act(async () => poll())
    await click('More · Notifications')
    await click('More · Notifications')
    assert.equal(document.querySelectorAll('ol li').length, 61)

    let offline = false
    const Status = component(async path => {
      if (path === '/api/status') return ok({ overall: 'up', generatedAt: new Date().toISOString(), groups: [], incidents: [] })
      if (offline) return { ok: false, status: 503 }
      return ok(path.endsWith('prices') ? { data: [] } : { running: true, lastEvaluation: Date.now() })
    }, 'status/StatusPage')
    await render(Status)
    assert.ok(document.querySelector('.of-status-oracle .is-live'))
    offline = true
    await act(async () => document.querySelector('[aria-pressed]').nextElementSibling.click())
    assert.equal(document.querySelector('.of-status-oracle .is-live'), null)
    assert.ok(document.querySelector('.of-status-overall .is-live'))
    offline = false
    await act(async () => document.querySelector('[aria-pressed]').nextElementSibling.click())
    assert.ok(document.querySelector('.of-status-oracle .is-live'))

    let attempts = 0, lists = 0
    const Rewards = component(async path => {
      if (path === '/rewards/status') return ok({ reviews: [], funded: [] })
      if (path === '/withdrawals') {
        lists++
        return ok({ withdrawals: [{ id: 'w', status: attempts === 2 ? 'cancelled' : 'requested', amount_usd: 10 }] })
      }
      if (++attempts === 1) return { ok: false, status: 409 }
      throw new Error('response lost')
    }, 'purchase/WithdrawalsPage')
    await render(Rewards)
    await click('Cancel')
    assert.match(document.querySelector('[role=alert]').textContent, /Not available/)
    await click('Cancel')
    assert.equal(lists, 3)
    assert.equal(document.querySelector('td button'), null)
    assert.match(document.querySelector('[role=alert]').textContent, /Unknown/)

    let finish
    const data = { messages: [], status: 'requested', total: 0 }
    const Thread = component(async (_, options) => options ? new Promise(resolve => { finish = () => resolve(ok(data)) }) : ok(data), 'purchase/PayoutThread')
    await render(Thread, { id: 'w', locale: 'en', close() {} })
    const field = document.querySelector('textarea')
    const type = value => act(async () => {
      Object.getOwnPropertyDescriptor(dom.window.HTMLTextAreaElement.prototype, 'value').set.call(field, value)
      field.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    })
    await type('submitted')
    await click('Send message')
    await type('next draft')
    await act(async () => finish())
    assert.equal(field.value, 'next draft')
  } finally {
    await act(async () => root.unmount())
    dom.window.close()
    Object.assign(globalThis, saved)
  }
})
