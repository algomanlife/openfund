import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { buildSync } from 'esbuild'
import { JSDOM } from 'jsdom'
import React, { act } from 'react'

const require = createRequire(import.meta.url)
function component(apiFetch) {
  const bundle = buildSync({
    entryPoints: [fileURLToPath(new URL('../src/features/inbox/InboxPage.tsx', import.meta.url))],
    bundle: true, write: false, platform: 'node', format: 'cjs', jsx: 'automatic',
    packages: 'external', external: ['../../session/useOpenfundSession', '../../i18n/locales', '*.css'],
  })
  const mod = { exports: {} }
  const resolve = name => {
    if (name.endsWith('.css')) return {}
    if (name.endsWith('/useOpenfundSession')) return { apiFetch, useSession: () => ({ status: 'authenticated', user: { id: 'test' } }) }
    if (name.endsWith('/locales')) return { pick: (_, fa, en) => en, normalizeLocale: () => 'en', intlLocale: () => 'en', dirOf: () => 'ltr' }
    if (name === 'react-router-dom') return { useParams: () => ({ locale: 'en' }) }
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
