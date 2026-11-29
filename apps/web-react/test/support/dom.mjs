/* Component test harness: render real React components into a jsdom
 * document, interact with them the way a user does, and assert on what the
 * user sees. It replaces assertions on source text with assertions on
 * behavior (ADR 0068, TD-04).
 *
 *   import { load, render, act } from './support/dom.mjs'
 *   const { default: Markdown } = await load('../src/features/developers/Markdown.tsx')
 *   const view = await render(h(Markdown, { source: '...' }))
 *   await view.click(view.getByRole('button', 'Copy'))
 *
 * - load() (async) bundles a TypeScript/TSX module with esbuild (CSS ignored, packages
 *   external) so React, react-router and every library resolve to the same
 *   instance the test uses. Results are cached per path.
 * - The DOM is installed once per test file (each node:test file is its own
 *   process) with the browser APIs the app touches and jsdom lacks:
 *   matchMedia, ResizeObserver, IntersectionObserver, requestAnimationFrame
 *   and a clipboard.
 * - Queries are deliberately small: by role and accessible name, by text and
 *   by label. They fail with the visible text so a broken test explains itself.
 * - Never pass a DOM node to assert.equal/deepEqual: node:assert formats a
 *   failure without custom inspectors and walks the whole jsdom graph (the
 *   test process runs out of memory). Assert on booleans, text or attributes:
 *   `assert.ok(!view.queryByRole('dialog'), 'closed')`. */
import { after } from 'node:test'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { build } from 'esbuild'
import { JSDOM } from 'jsdom'

const require = createRequire(import.meta.url)
const testDir = new URL('../', import.meta.url)

/* ---------- document ---------- */
const frames = new Set(), intervals = new Set(), timeouts = new Set()
export function installDom(url = 'http://localhost/en/home') {
  if (globalThis.__ofDom) { globalThis.__ofDom.reconfigure({ url }); return globalThis.__ofDom.window }
  const dom = new JSDOM('<!doctype html><html lang="en"><head></head><body></body></html>', { url, pretendToBeVisual: true })
  const { window } = dom
  globalThis.__ofDom = dom
  const expose = ['window', 'document', 'navigator', 'location', 'history', 'localStorage', 'sessionStorage',
    'HTMLElement', 'HTMLInputElement', 'HTMLAnchorElement', 'HTMLButtonElement', 'Element', 'Node', 'Text', 'DocumentFragment',
    'Event', 'KeyboardEvent', 'MouseEvent', 'FocusEvent', 'InputEvent', 'CustomEvent', 'MutationObserver', 'getComputedStyle',
    'DOMParser', 'Blob', 'SVGElement', 'FormData', 'File', 'FileReader', 'FileList']
  /* every DOM interface jsdom provides (NodeFilter, Range, HTMLSelectElement…) that Node lacks */
  /* and every window property a module reads as a bare global (innerHeight, scrollY, getSelection…) */
  for (const key of Object.getOwnPropertyNames(window)) if (!(key in globalThis) && !key.startsWith('_')) expose.push(key)
  for (const key of expose) {
    const value = key === 'window' ? window : window[key]
    try { Object.defineProperty(globalThis, key, { value, configurable: true, writable: true }) } catch { /* read-only global */ }
  }
  globalThis.addEventListener = window.addEventListener.bind(window)
  globalThis.removeEventListener = window.removeEventListener.bind(window)
  globalThis.dispatchEvent = window.dispatchEvent.bind(window)
  /* animation frames, timeouts and intervals are tracked so teardown can
     stop them: an animation that schedules its next frame forever, or a
     polling loop, would otherwise keep the test process alive */
  const raf = cb => { const id = setTimeout(() => { frames.delete(id); cb(Date.now()) }, 16); frames.add(id); return id }
  window.requestAnimationFrame = globalThis.requestAnimationFrame = raf
  window.cancelAnimationFrame = globalThis.cancelAnimationFrame = id => { frames.delete(id); clearTimeout(id) }
  const nodeSetTimeout = globalThis.setTimeout, nodeClearTimeout = globalThis.clearTimeout
  window.setTimeout = globalThis.setTimeout = (fn, ms, ...args) => {
    const id = nodeSetTimeout((...a) => { timeouts.delete(id); if (typeof fn === 'function') fn(...a) }, ms, ...args)
    timeouts.add(id); return id
  }
  window.clearTimeout = globalThis.clearTimeout = id => { timeouts.delete(id); nodeClearTimeout(id) }
  const nodeSetInterval = globalThis.setInterval, nodeClearInterval = globalThis.clearInterval
  window.setInterval = globalThis.setInterval = (...args) => { const id = nodeSetInterval(...args); intervals.add(id); return id }
  window.clearInterval = globalThis.clearInterval = id => { intervals.delete(id); nodeClearInterval(id) }
  window.matchMedia = globalThis.matchMedia = query => ({ matches: false, media: query, onchange: null,
    addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false })
  class Observer { observe() {} unobserve() {} disconnect() {} takeRecords() { return [] } }
  window.ResizeObserver = globalThis.ResizeObserver = Observer
  window.IntersectionObserver = globalThis.IntersectionObserver = Observer
  window.scrollTo = () => {}
  window.HTMLElement.prototype.scrollIntoView = function () {}
  const clipboard = { text: '', async writeText(value) { this.text = String(value) }, async readText() { return this.text } }
  Object.defineProperty(window.navigator, 'clipboard', { value: clipboard, configurable: true })
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  /* the runtime configuration the server writes into every page (runtime-config.js) */
  window.__OPENFUND_RUNTIME_CONFIG__ = { cmsUrl: 'http://localhost:8055', region: 'GLOBAL', geoLocale: 'en' }
  /* a failed assertion prints a node as one short line instead of walking the
     whole jsdom object graph (which can take minutes and gigabytes) */
  window.Node.prototype[Symbol.for('nodejs.util.inspect.custom')] = function () {
    const label = this.nodeType === 1 ? `<${this.tagName.toLowerCase()}${this.id ? `#${this.id}` : ''}>` : this.nodeName
    return `${label} "${(this.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80)}"`
  }
  return window
}
installDom()

/* ---------- modules ---------- */
const cache = new Map()
/** Bundle and evaluate source modules relative to apps/web-react/test/.
 *  One path returns that module's exports. Several paths are bundled
 *  together and return an array of their exports sharing ONE instance of
 *  every module they have in common (the CMS cache a test clears must be the
 *  one the component reads). */
export function load(path, ...more) {
  if (more.length) {
    const paths = [path, ...more].map(p => fileURLToPath(new URL(p, testDir)))
    const key = paths.join('|')
    if (!cache.has(key)) {
      const contents = paths.map((p, i) => `export * as m${i} from ${JSON.stringify(p)}`).join('\n')
      cache.set(key, evaluate({ stdin: { contents, resolveDir: fileURLToPath(testDir), loader: 'js' } })
        .then(exports => paths.map((_, i) => exports[`m${i}`])))
    }
    return cache.get(key)
  }
  const entry = fileURLToPath(new URL(path, testDir))
  if (!cache.has(entry)) cache.set(entry, evaluate({ entryPoints: [entry] }))
  return cache.get(entry)
}
/* Vite import suffixes the app uses: `?raw` is the file's text, `?url` its
   public address (a stable stand-in in tests); CSS is ignored. */
const viteSuffixes = {
  name: 'vite-suffixes',
  setup(build) {
    build.onResolve({ filter: /\?(raw|url)$/ }, args => {
      const [file, kind] = args.path.split('?')
      return { path: fileURLToPath(new URL(file, `file://${args.resolveDir}/`)), namespace: `vite-${kind}` }
    })
    /* stylesheets, including those of external packages, have no behavior to test */
    build.onResolve({ filter: /\.css$/ }, args => ({ path: args.path, namespace: 'no-css' }))
    build.onLoad({ filter: /.*/, namespace: 'no-css' }, () => ({ contents: '', loader: 'js' }))
    build.onLoad({ filter: /.*/, namespace: 'vite-raw' }, args => ({ contents: readFileSync(args.path, 'utf8'), loader: 'text' }))
    build.onLoad({ filter: /.*/, namespace: 'vite-url' }, args => ({ contents: `export default ${JSON.stringify('/assets/' + args.path.split('/').pop())}`, loader: 'js' }))
  },
}
/* Bundles are written as ES modules under node_modules/.cache (ignored by
   Git) and imported, so external packages load as ES modules exactly as in
   the browser build. Evaluating CommonJS instead loads a second copy of
   dual-format packages (react-query, react-router) and splits their contexts. */
const outDir = fileURLToPath(new URL('../../node_modules/.cache/openfund-dom-tests/', import.meta.url))
let serial = 0
async function evaluate(input) {
  const { outputFiles } = await build({
    ...input, bundle: true, plugins: [viteSuffixes], platform: 'browser', format: 'esm', packages: 'external', write: false,
    jsx: 'automatic', target: 'es2022', logLevel: 'silent',
    loader: { '.css': 'empty', '.svg': 'text', '.png': 'empty', '.jpg': 'empty', '.webp': 'empty', '.woff2': 'empty' },
    define: {
      'import.meta.env': JSON.stringify({ MODE: 'test', DEV: false, PROD: true, BASE_URL: '/' }),
      __OPENFUND_BUILD__: JSON.stringify({ version: '0.0.0-test', commit: '0000000000000000000000000000000000000000' }),
    },
  })
  mkdirSync(outDir, { recursive: true })
  const file = path.join(outDir, `bundle-${process.pid}-${++serial}.mjs`)
  writeFileSync(file, outputFiles[0].text)
  try { return await import(pathToFileURL(file).href) } finally { rmSync(file, { force: true }) }
}

/** import a package from apps/web-react: the same ES module instance bundled modules use */
export const importApp = name => import(name)
export const React = require('react')
export const h = React.createElement
const { act } = React
export { act }
const { createRoot } = require('react-dom/client')

/* ---------- queries ---------- */
const text = el => (el.textContent || '').replace(/\s+/g, ' ').trim()
const IMPLICIT = { a: el => (el.hasAttribute('href') ? 'link' : null), button: () => 'button', h1: () => 'heading', h2: () => 'heading',
  h3: () => 'heading', h4: () => 'heading', h5: () => 'heading', h6: () => 'heading', ul: () => 'list', ol: () => 'list', li: () => 'listitem',
  nav: () => 'navigation', aside: () => 'complementary', dialog: () => 'dialog', textarea: () => 'textbox',
  input: el => ({ checkbox: 'checkbox', radio: 'radio', button: 'button', submit: 'button', search: 'searchbox' }[el.type] || 'textbox'),
  select: () => 'combobox', img: el => (el.getAttribute('alt') === '' ? 'presentation' : 'img') }
export const roleOf = el => el.getAttribute('role') || IMPLICIT[el.tagName.toLowerCase()]?.(el) || null
/** accessible name: aria-label, aria-labelledby, alt, or text content */
export function nameOf(el) {
  const label = el.getAttribute('aria-label')
  if (label) return label.trim()
  const by = el.getAttribute('aria-labelledby')
  if (by) return by.split(/\s+/).map(id => el.ownerDocument.getElementById(id)).filter(Boolean).map(text).join(' ')
  if (el.tagName === 'IMG') return el.getAttribute('alt') || ''
  return text(el)
}
const matches = (value, expected) => expected === undefined || (expected instanceof RegExp ? expected.test(value) : value === expected)
const hidden = el => !!el.closest('[hidden], [aria-hidden="true"]')

function queries(root) {
  const all = selector => [...root.querySelectorAll(selector)]
  const q = {
    queryAllByRole: (role, name) => all('*').filter(el => roleOf(el) === role && !hidden(el) && matches(nameOf(el), name)),
    queryAllByText: expected => all('*').filter(el => !hidden(el) && matches(text(el), expected)
      && ![...el.children].some(child => matches(text(child), expected))),
    queryByLabel: expected => {
      for (const label of all('label')) if (matches(text(label), expected)) {
        return label.control || (label.htmlFor && root.ownerDocument.getElementById(label.htmlFor)) || label.querySelector('input,select,textarea')
      }
      return all('[aria-label]').find(el => /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) && matches(el.getAttribute('aria-label'), expected)) || null
    },
  }
  const one = (list, what) => {
    if (list.length === 1) return list[0]
    throw Error(`${list.length ? 'Several elements' : 'No element'} for ${what}. Visible text: "${text(root).slice(0, 400)}"`)
  }
  return {
    ...q,
    queryByRole: (role, name) => q.queryAllByRole(role, name)[0] || null,
    getByRole: (role, name) => one(q.queryAllByRole(role, name), `role "${role}"${name !== undefined ? ` named ${name}` : ''}`),
    getAllByRole: (role, name) => { const list = q.queryAllByRole(role, name); if (!list.length) one(list, `role "${role}"`); return list },
    queryByText: expected => q.queryAllByText(expected)[0] || null,
    getByText: expected => one(q.queryAllByText(expected), `text ${expected}`),
    getByLabel: expected => { const el = q.queryByLabel(expected); if (!el) one([], `label ${expected}`); return el },
  }
}

/* ---------- events ---------- */
export async function click(el) {
  await act(async () => { el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, button: 0 })) })
}
export async function key(target, keyName, init = {}) {
  await act(async () => { target.dispatchEvent(new window.KeyboardEvent('keydown', { key: keyName, bubbles: true, cancelable: true, ...init })) })
}
/** type into an input or textarea, or choose a select option, the way React sees a user edit */
export async function type(input, value) {
  /* the native value setter of the element's own interface (input, textarea or select) */
  let proto = Object.getPrototypeOf(input)
  while (proto && !Object.getOwnPropertyDescriptor(proto, 'value')) proto = Object.getPrototypeOf(proto)
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(input, value)
    input.dispatchEvent(new window.Event('input', { bubbles: true }))
    input.dispatchEvent(new window.Event('change', { bubbles: true }))
  })
}
/** let pending promises, timers and lazy chunks settle inside act() */
export async function settle(ms = 0) {
  await act(async () => { await new Promise(resolve => setTimeout(resolve, ms)) })
}
export async function waitFor(check, { timeout = 2000, interval = 10 } = {}) {
  const until = Date.now() + timeout
  let last
  for (;;) {
    try { return check() } catch (error) { last = error }
    if (Date.now() > until) throw last
    await settle(interval)
  }
}

/* ---------- render ---------- */
const mounted = new Set()
export async function render(element, { url } = {}) {
  if (url) installDom(url)
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => { root.render(element) })
  const view = {
    container, ...queries(container), click, type, key, settle,
    async rerender(next) { await act(async () => { root.render(next) }) },
    async unmount() { await act(async () => { root.unmount() }); container.remove(); mounted.delete(view) },
  }
  mounted.add(view)
  return view
}
/** unmount everything a test rendered, stop its animation frames and
 *  intervals, and clear storage between tests */
export async function cleanup() {
  for (const view of [...mounted]) await view.unmount()
  for (const id of frames) clearTimeout(id)
  for (const id of intervals) clearInterval(id)
  for (const id of timeouts) clearTimeout(id)
  frames.clear(); intervals.clear(); timeouts.clear()
  try { localStorage.clear(); sessionStorage.clear() } catch { /* opaque origin */ }
  document.body.innerHTML = ''
}
/* every test file ends with a clean process: nothing rendered, no frame or
   interval left that would keep node:test waiting */
after(async () => {
  await cleanup()
  globalThis.__ofDom?.window.close()
})
export const screen = () => queries(document.body)

/* ---------- whole pages ---------- */
/** Load a page module together with the app's real providers (wallet,
 *  query client, session) in one bundle, so the page and the providers share
 *  their contexts. Returns { Page, mount } where mount(path, routePath, props)
 *  renders the page at that address the way main.tsx does: no wallet
 *  connected, no session. */
export async function loadPage(path, exportName = 'default') {
  const [page, wallet, session] = await load(path, '../src/wallet/WalletProvider.tsx', '../src/session/useOpenfundSession.tsx')
  const { MemoryRouter, Routes, Route, useLocation } = await importApp('react-router-dom')
  const Page = page[exportName]
  /* `where: true` adds <output data-where> holding the router's current path */
  const Where = () => h('output', { 'data-where': '' }, useLocation().pathname)
  const mount = (url, routePath, props = null, { where = false } = {}) => render(
    h(wallet.WalletProvider, null, h(session.SessionProvider, null,
      h(MemoryRouter, { initialEntries: [url] }, h(Routes, null, h(Route, { path: routePath, element: h(Page, props) })), where ? h(Where) : null))),
    { url: `http://localhost${url}` })
  return { Page, mount }
}

/* ---------- network ---------- */
/** replace fetch with a router of [pattern, handler] pairs; unmatched requests fail loudly */
export function mockFetch(routes) {
  const calls = []
  globalThis.fetch = window.fetch = async (input, init = {}) => {
    const url = String(input?.url ?? input)
    calls.push({ url, init })
    for (const [pattern, handler] of routes) {
      if (pattern instanceof RegExp ? pattern.test(url) : url.includes(pattern)) {
        const result = typeof handler === 'function' ? await handler(url, init) : handler
        if (result instanceof Error) throw result
        const status = result?.status ?? 200
        const body = result?.body !== undefined ? result.body : result
        return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
      }
    }
    return new Response(JSON.stringify({ error: `unmocked ${url}` }), { status: 599 })
  }
  return calls
}
