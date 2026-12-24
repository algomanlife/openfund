/* What a person sees when a request fails: accounts stay listed, typed text
 * stays, a partial import is reported, and a filter never works unseen. */
import test, { afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { buildSync } from 'esbuild'
import { render, h, cleanup, click, act } from './support/dom.mjs'

const require = createRequire(import.meta.url)
const src = f => fileURLToPath(new URL('../src/' + f, import.meta.url))
const bundled = new Map()
/* a stubbed module: any component it exports renders nothing */
const Nothing = () => null
const EMPTY = Object.assign(() => null, Object.fromEntries(['PnlCalendar', 'Curve', 'JournalAnalytics', 'AccessGate', 'GainsSummary', 'AccountHero', 'KpiRow'].map(k => [k, Nothing])))
/** the real module with the named imports replaced; every other relative import listed in `stub` is empty */
function mount(file, mocks, stub = []) {
  const key = file + Object.keys(mocks) + stub
  if (!bundled.has(key)) bundled.set(key, buildSync({ entryPoints: [src(file)], bundle: true, write: false, platform: 'node', format: 'cjs', jsx: 'automatic',
    packages: 'external', external: [...Object.keys(mocks), ...stub, '*.css'], loader: { '.svg': 'text' } }).outputFiles[0].text)
  const mod = { exports: {} }
  new Function('require', 'module', 'exports', bundled.get(key))(n => mocks[n] ?? (n.startsWith('.') ? EMPTY : require(n)), mod, mod.exports)
  return mod.exports
}
afterEach(cleanup)
const t = (_, en) => en
const router = { Link: p => h('a', { href: String(p.to) }, p.children), useNavigate: () => () => {}, useLocation: () => ({ pathname: '/en/prop/portfolio', search: '' }), useSearchParams: () => [new URLSearchParams(), () => {}] }
const buttons = view => [...view.container.querySelectorAll('button')]
const press = async (view, label) => { const b = buttons(view).find(x => x.textContent.trim() === label); assert.ok(b, label); await click(b) }
const type = (el, value) => act(async () => {
  Object.getOwnPropertyDescriptor(el.constructor.prototype, 'value').set.call(el, value)
  el.dispatchEvent(new window.Event('input', { bubbles: true }))
})
const fresh = () => act(async () => { await new Promise(r => setTimeout(r, 1050)); dispatchEvent(new window.Event('of-accounts-reload')) })

test('a failed refresh keeps the accounts; a new person or an ended session clears them', async () => {
  const session = { status: 'authenticated', user: { id: 'a' } }
  const { useAccounts } = mount('features/terminal/Accounts.tsx', { 'react-router-dom': router, '../../session/useOpenfundSession': { backendUrl: () => '', useSession: () => session }, './TerminalContext': {} }, ['./popovers'])
  const View = () => { const d = useAccounts(); return h('p', null, `${d.accounts.map(a => a.id)}|${d.error ? 'error' : ''}`) }
  const saved = globalThis.fetch
  let reply = { ok: true, status: 200, json: async () => ({ accounts: [{ id: 'one', product: 'prop' }] }) }
  globalThis.fetch = async () => { if (reply instanceof Error) throw reply; return reply }
  try {
    const view = await render(h(View)), text = () => view.container.textContent
    assert.equal(text(), 'one|')
    for (const failure of [new TypeError('Failed to fetch'), { ok: false, status: 503 }]) { reply = failure; await fresh(); assert.equal(text(), 'one|error') }
    reply = { ok: false, status: 401 }; await fresh()
    assert.equal(text(), '|error')
    reply = new TypeError('Failed to fetch'); session.user = { id: 'b' }
    await view.rerender?.(h(View))
    assert.doesNotMatch(text(), /one/)
  } finally { globalThis.fetch = saved }
})

test('the dashboard asks for a retry instead of showing the Free Trial when the account list fails', async () => {
  let reloads = 0
  const directory = { accounts: [], error: 'offline', loaded: true, reload: () => reloads++ }
  const { ProductDashboard: Dashboard } = mount('features/terminal/Dashboard.tsx', {
    'react-router-dom': router, '../../session/useOpenfundSession': { useSession: () => ({ status: 'authenticated', user: {}, challenges: [] }) },
    './TerminalContext': { useTerminal: () => ({ product: 'prop', locale: 'en', t, message: () => '', context: null }) },
    './Accounts': { useAccounts: () => directory, AccountCards: () => null, useAccountOverview: () => ({ data: null }) }, './model': { useResource: () => ({ data: null }), money: String, route: () => '' },
    './TrialActivation': { TrialActivation: () => h('p', null, 'FREE TRIAL') } },
  ['./TerminalShell', './ChallengePanel', './ChainRecords', './JournalAnalytics', './GainsPortfolio', './EquityChart', './dashboardParts', './OpenPositions', './Objectives', './Metric'])
  const view = await render(h(Dashboard))
  assert.doesNotMatch(view.container.textContent, /FREE TRIAL/)
  assert.match(view.container.textContent, /server is unreachable/)
  await press(view, 'Try again')
  assert.equal(reloads, 1)
})

test('a proposal keeps its text through a network failure and the second try works', async () => {
  let offline = true, visited = ''
  const bodies = []
  sessionStorage.clear()
  const { default: Page } = mount('features/governance/NewProposal.tsx', {
    'react-router-dom': { ...router, useNavigate: () => to => { visited = to } }, '../../session/useOpenfundSession': { useOpenfundSession: () => ({ status: 'authenticated' }) },
    '../information/InformationShell': Object.assign(p => p.children, { useInformationLocale: () => 'en', useUiLocale: () => 'en' }),
    './api': { governanceFetch: async (_, init) => { if (offline) throw new TypeError('Failed to fetch'); bodies.push(JSON.parse(init.body)); return { ok: true, data: { ofpId: 'OFP-1' } } } } })
  let view = await render(h(Page))
  await type(view.container.querySelector('input'), 'A clear title')
  await type(view.container.querySelector('textarea'), 'A summary that is long enough')
  const submit = () => act(async () => view.container.querySelector('form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true })))
  await submit()
  assert.match(view.container.textContent, /server is unreachable/)
  assert.equal(view.container.querySelector('button[type=submit]').disabled, false)
  offline = false
  await submit()
  assert.equal(bodies[0].title, 'A clear title'); assert.match(visited, /OFP-1$/)
})

const journal = (data, api) => mount('features/terminal/Journal.tsx', { 'react-router-dom': { useSearchParams: () => [new URLSearchParams('section=notebook')] },
  '../../session/useOpenfundSession': { useSession: () => ({ status: 'authenticated' }) }, './TerminalContext': { useTerminal: () => ({ context: { accountRef: 'sample' }, product: 'prop', t, message: () => '' }) },
  './Accounts': { AccountPicker: () => null, AccountCards: () => null },
  './model': { useResource: (_, path) => path?.startsWith('/journal') ? { data: data(new URL(path, 'https://e.org').searchParams) } : {}, apiErrorText: c => c, api, money: String } },
['./TerminalShell', './GainsPortfolio', './Analytics', './JournalAnalytics', './Portfolio'])
const entry = id => ({ id, date: '2026-12-01', title: 'E' + id, body: '', tags: [], version: 1 })

test('the journal leaves a page that a delete emptied, and asks before deleting', async () => {
  const rows = Array.from({ length: 21 }, (_, i) => entry(i)), saved = globalThis.confirm
  const { default: Page } = journal(q => ({ entries: rows.slice(+q.get('offset'), +q.get('offset') + 20), total: rows.length }), async (_, path) => { rows.splice(rows.findIndex(r => path.includes(`/${r.id}?`)), 1); return {} })
  try {
    const view = await render(h(Page))
    await press(view, 'Next')
    assert.match(view.container.textContent, /E20/)
    globalThis.confirm = window.confirm = () => false
    await press(view, 'Delete entry'); assert.equal(rows.length, 21, 'nothing is deleted without a yes')
    globalThis.confirm = window.confirm = () => true
    await press(view, 'Delete entry'); assert.equal(rows.length, 20)
    assert.match(view.container.textContent, /E0/); assert.match(view.container.textContent, /1 \/ 1/)
  } finally { globalThis.confirm = saved }
})

test('an interrupted import says how much was imported', async () => {
  let calls = 0
  const { default: Page } = journal(() => ({ entries: [], total: 0 }), async (_, __, init) => { if (++calls === 2) throw new Error('offline'); return { imported: JSON.parse(init.body).entries.length - 1, skipped: 1 } })
  const view = await render(h(Page)), input = view.container.querySelector('input[type=file]')
  const text = JSON.stringify({ format: 'openfund-journal-v1', product: 'prop', accountRef: 'sample', entries: Array.from({ length: 120 }, (_, i) => entry(i)) })
  Object.defineProperty(input, 'files', { configurable: true, value: [{ size: text.length, text: async () => text }] })
  await act(async () => input.dispatchEvent(new window.Event('change', { bubbles: true })))
  assert.match(view.container.textContent, /Imported: 49 · Skipped: 1 \/ 120\. The import did not finish/)
})

test('the default journal date is the local calendar day', () => {
  const { localDay } = journal(() => ({}), async () => ({}))
  assert.equal(localDay(new Date(2026, 0, 5, 0, 10)), '2026-01-05')
  assert.equal(localDay(new Date(2026, 0, 5, 23, 50)), '2026-01-05')
})

test('an active portfolio filter is visible and removable on every tab, and prices keep their decimals', async () => {
  const model = mount('features/terminal/model.ts', { '../../session/useOpenfundSession': {} })
  const paths = []
  const { default: Page } = mount('features/terminal/Portfolio.tsx', { 'react-router-dom': router, '../../session/useOpenfundSession': { useSession: () => ({ status: 'authenticated' }) },
    './TerminalContext': { useTerminal: () => ({ product: 'prop', locale: 'en', context: { accountRef: 'x' }, t, message: () => '', accounts: [] }) }, './Accounts': { accountName: String, shortId: String },
    './model': { ...model, useResource: (_, path) => { if (path) paths.push(path); return path?.startsWith('/overview') ? { data: { metrics: { profitFactor: null, profitFactorIsInfinite: true } } }
      : path?.startsWith('/trades') ? { data: { trades: [{ ofPositionId: 'p', symbol: 'PEPE/USD', openedAt: 0, ofEntryPrice: '0.0000123400', ofExitPrice: '1.08542' }], total: 1 } } : {} } } },
  ['./TerminalShell', './GainsPortfolio', './Analytics'])
  const view = await render(h(Page)), chip = () => view.container.querySelector('[data-filter="side"]')
  assert.match(view.container.textContent, /0\.00001234/); assert.match(view.container.textContent, /1\.08542/)
  const side = view.container.querySelector('select[aria-label="Direction"]')
  await act(async () => { side.value = 'long'; side.dispatchEvent(new window.Event('change', { bubbles: true })) })
  for (const tab of ['Performance', 'Calendar', 'Orders']) { await press(view, tab); assert.ok(chip(), tab) }
  await press(view, 'Performance')
  assert.match(view.container.textContent, /Profit factor∞/)
  await click(chip())
  assert.ok(!chip()); assert.doesNotMatch(paths.filter(p => p.startsWith('/overview')).at(-1), /side=/)
})

test('a price shows its own decimals and no float noise', () => {
  const { price } = mount('features/terminal/model.ts', { '../../session/useOpenfundSession': {} })
  assert.deepEqual(['0.00001234', 1.08542, '97250.5', 0.1 + 0.2, '1.0000000000', 1e-7, null, 'x'].map(price),
    ['0.00001234', '1.08542', '97,250.50', '0.30', '1.00', '0.0000001', '—', '—'])
})
