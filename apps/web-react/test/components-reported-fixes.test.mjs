/* Reported bugs #610 to #623, as the person using the page meets them. */
import test, { afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { readFileSync } from 'node:fs'
import { buildSync } from 'esbuild'
import { render, h, cleanup, click, type, act, load, loadPage, mockFetch, waitFor, settle, importApp } from './support/dom.mjs'

const require = createRequire(import.meta.url)
const src = f => fileURLToPath(new URL('../src/' + f, import.meta.url))
const Nothing = () => null
const EMPTY = Object.assign(() => null, Object.fromEntries(['PnlCalendar', 'Curve', 'JournalAnalytics', 'AccessGate', 'AccountPicker', 'GainsAnalytics', 'RatioGauge', 'BucketBars', 'Metric', 'GainsSourceBar', 'SideTag'].map(k => [k, Nothing])))
/** the real module with the named imports replaced; relative imports listed in `stub` render nothing */
function mount(file, mocks, stub = []) {
  const code = buildSync({ entryPoints: [src(file)], bundle: true, write: false, platform: 'node', format: 'cjs', jsx: 'automatic',
    packages: 'external', external: [...Object.keys(mocks), ...stub, '*.css'], loader: { '.svg': 'text' } }).outputFiles[0].text
  const mod = { exports: {} }
  new Function('require', 'module', 'exports', code)(n => mocks[n] ?? (n.startsWith('.') ? EMPTY : require(n)), mod, mod.exports)
  return mod.exports
}
afterEach(cleanup)
const en = (_, x) => x, fa = x => x
const text = view => view.container.textContent.replace(/\s+/g, ' ')
const button = (view, label) => [...view.container.querySelectorAll('button')].find(b => b.textContent.trim() === label)
const signedIn = { useSession: () => ({ status: 'authenticated', user: { id: 'a' } }), backendUrl: () => '' }
const router = await importApp('react-router-dom')
const { MemoryRouter, useLocation, useNavigate } = router

test('#610 a market link filters the list, also while the page is already open', async () => {
  let go
  const Shell = Object.assign(p => h('div', null, p.children), { Hero: Nothing, useInformationLocale: () => 'en' })
  const { default: Markets } = mount('features/markets/Markets.tsx', {
    'react-router-dom': router, '../information/InformationShell': Shell, './MarketIcon': { MarketIcon: Nothing, FEATURED_BASES: [] },
    './useGainsMarkets': { priceFor: () => null, useGainsMarkets: () => ({ prices: new Map(), stream: 'live', loaded: true, failed: false,
      markets: ['BTC', 'ETH', 'EUR'].map(base => ({ symbol: `${base}/USD`, base, quote: 'USD', name: base, group: base === 'EUR' ? 'forex' : 'crypto', category: base === 'EUR' ? 'forex' : 'crypto' })) }) },
    '../../cms/client': { fetchCmsPageMeta: async () => null },
  }, ['./MarketConstellation'])
  const Go = () => { go = useNavigate(); return null }
  const view = await render(h(MemoryRouter, { initialEntries: ['/en/markets?symbol=BTC%2FUSD'] }, h(Go), h(Markets)))
  const cards = () => [...view.container.querySelectorAll('.mk-grid > li')].map(li => li.textContent.match(/BTC|ETH|EUR/)[0])
  assert.equal(view.container.querySelector('input[type=search]').value, 'BTC/USD')
  assert.deepEqual(cards(), ['BTC'])
  await act(async () => go('/en/markets?symbol=EUR%2FUSD'))
  assert.deepEqual(cards(), ['EUR'])
})

test('#611 #612 the radar finds a small holder, and says when the live tape does not cover a symbol', async () => {
  const W = i => `0x${String(i).padStart(40, '0')}`
  const holders = Array.from({ length: 12 }, (_, i) => ({ wallet: W(i), name: '', rank: i, side: i < 9 ? 'long' : 'short', value: 100 - i, entry: 1 }))
  const half = traders => ({ traders, notional: 1, size: 1, entry: 1, leverage: 1, upnl: 0 })
  const market = (coin, dayVolume) => ({ coin, dayVolume, mark: 1, change: 0, openfund: null })
  mockFetch([
    ['/radar/markets', { markets: [market('BTC', 3), market('TINY', 1)], updated: 1, stale: false }],
    ['/radar/tape', { state: 'live', coins: ['BTC'], lastMessageAt: 1, trades: [] }],
    ['/radar/positions', { coins: [{ coin: 'BTC', mark: 1, change: 0, long: half(9), short: half(3), notional: 2, bias: 0.5, concentration: 1, upnl: 0, holders }], tracked: 12, answered: 12, totals: { long: 1, short: 1 }, updated: 1, stale: false }],
    [/./, { positions: [], sources: [], updated: 1, stale: false }],
  ])
  const [{ default: Radar }, { TerminalContext }] = await load('../src/features/radar/RadarPage.tsx', '../src/features/terminal/TerminalContext.ts')
  const view = await render(h(TerminalContext.Provider, { value: { t: en, locale: 'en', product: 'prop' } }, h(MemoryRouter, null, h(Radar))))
  await click(view.getByRole('tab', 'Aggregated positioning'))
  await waitFor(() => assert.match(text(view), /Long traders9.*Short traders3/))
  await type(view.container.querySelector('.of-radar-wallet input'), W(11))
  assert.equal(view.container.querySelectorAll('tbody tr').length, 1)
  assert.equal(view.container.querySelector('tbody .of-radar-walletbtn').title, W(11), 'the wallet looked for is the one offered')
  await type(view.container.querySelector('.of-radar-wallet input'), '')
  const symbols = () => view.container.querySelector('.of-radar-filters select')
  await type(symbols(), 'TINY')
  await click(view.getByRole('tab', 'Live tape'))
  await waitFor(() => assert.match(text(view), /The live tape does not cover this symbol/))
  assert.doesNotMatch(text(view), /New trades appear automatically/)
  await type(symbols(), 'BTC')
  await waitFor(() => assert.match(text(view), /New trades appear automatically/))
  assert.deepEqual([...symbols().options].map(o => o.value), ['', 'BTC'], 'only followed symbols are offered')
})

/** the Journal at `url`, with a calendar that offers one day */
async function openJournal(url, saved = []) {
  const accounts = [{ id: 'one', product: 'prop', name: 'One', status: 'active' }, { id: 'two', product: 'prop', name: 'Two', status: 'active' }]
  mockFetch([['/accounts', { accounts }]])
  const terminal = { useTerminal: () => ({ context: { accountRef: 'one' }, product: 'prop', locale: 'en', t: en, message: () => '' }) }
  const model = { useResource: (_, path) => path?.startsWith('/journal') ? { data: { entries: [{ id: 'e1', date: '2026-12-01', title: 'Saved', body: '', tags: [], version: 2 }], total: 1 } } : {}, apiErrorText: String, money: String, route: () => '',
    api: async (_, __, init) => { saved.push(JSON.parse(init.body)); return {} } }
  const common = { 'react-router-dom': router, '../../session/useOpenfundSession': signedIn, './TerminalContext': terminal, './model': model }
  const accountsModule = mount('features/terminal/Accounts.tsx', common, ['./popovers'])
  const { default: Journal } = mount('features/terminal/Journal.tsx', { ...common, './Accounts': accountsModule,
    './Analytics': { PnlCalendar: p => h('button', { onClick: () => p.onDate('2026-11-05') }, 'pick day') } }, ['./TerminalShell', './GainsPortfolio', './JournalAnalytics', './Portfolio', './recordParts'])
  let where
  const Where = () => { where = useLocation(); return null }
  const view = await render(h(MemoryRouter, { initialEntries: [url] }, h(Where), h(Journal)))
  await settle()
  return { view, params: () => new URLSearchParams(where.search), field: name => view.getByLabel(name) }
}

test('#613 a note from the calendar keeps its section, and never drops typed text', async () => {
  const saved = [], { view, field } = await openJournal('/en/prop/journal?section=playbooks', saved)
  await click(button(view, 'Calendar & statistics'))
  await click(button(view, 'pick day'))
  assert.equal(field('Classification or strategy').value, 'playbook')
  assert.equal(field('Date').value, '2026-11-05')
  await click(button(view, 'Cancel')); await click(button(view, 'New entry'))
  await type(field('Title'), 'My plan')
  await click(button(view, 'pick day'))
  assert.equal(field('Title').value, 'My plan')
  assert.equal(field('Date').value, '2026-11-05')
  await type(field('Tags, comma separated'), 'a، b')
  await act(async () => view.container.querySelector('form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true })))
  assert.deepEqual([saved[0].classification, saved[0].tags], ['playbook', ['a', 'b']])
  /* a saved note being edited is not moved to another day */
  await click(button(view, 'Edit')); await click(button(view, 'pick day'))
  assert.deepEqual([field('Title').value, field('Date').value], ['Saved', '2026-12-01'])
})

test('#614 tags split on the Latin, Persian and Chinese commas', async () => {
  const { parseTags } = await load('../src/data/tags.ts')
  for (const comma of [',', '،', '，', '、']) assert.deepEqual(parseTags(` news ${comma}${comma} risk `), ['news', 'risk'], comma)
  const portfolio = readFileSync(src('features/terminal/Portfolio.tsx'), 'utf8')
  assert.match(portfolio, /tags: parseTags\(draft\.tags\)/)
})

test('#615 in "All accounts" a section opens, and choosing an account keeps the section', async () => {
  const { view, params } = await openJournal('/en/prop/journal?view=all')
  await click(button(view, 'Notebook'))
  assert.deepEqual([params().get('view'), params().get('section')], [null, 'notebook'])
  assert.ok(button(view, 'New entry'), 'the section is shown')
  const picker = () => view.container.querySelector('select[aria-label="Journal account"]')
  await waitFor(() => assert.equal(picker().options.length, 3))
  await type(picker(), 'two')
  assert.deepEqual([params().get('account'), params().get('section')], ['two', 'notebook'])
  await type(picker(), '__all__')
  assert.deepEqual([params().get('view'), params().get('section')], ['all', 'notebook'])
})

test('#618 every notification kind has a sentence, and an unknown one never shows its code', async () => {
  const source = readFileSync(new URL('../../backend/notifications.js', import.meta.url), 'utf8')
  const kinds = source.match(/NOTIFICATION_KINDS = \[([^\]]+)\]/)[1].match(/[a-z_]+/g)
  assert.ok(kinds.includes('tournament_started'))
  const notifications = [...kinds, 'future_kind'].map((kind, i) => ({ id: String(i), kind, payload: kind.startsWith('tournament') ? { tournament: 'x' } : {}, read_at: null, created_at: '2026-12-01T00:00:00Z' }))
  const { default: Inbox } = mount('features/inbox/InboxPage.tsx', { 'react-router-dom': router, './TelegramSettings': Nothing,
    '../../session/useOpenfundSession': { ...signedIn, apiFetch: async path => ({ ok: true, data: path === '/notifications' ? { notifications, unread: 1 } : { messages: [] } }) } })
  const { Routes, Route } = router
  const view = await render(h(MemoryRouter, { initialEntries: ['/en/prop/inbox'] }, h(Routes, null, h(Route, { path: '/:locale/prop/inbox', element: h(Inbox) }))))
  await waitFor(() => assert.equal(view.container.querySelectorAll('ol li').length, notifications.length))
  const lines = [...view.container.querySelectorAll('ol li strong')].map(x => x.textContent)
  for (const line of lines) assert.doesNotMatch(line, /_/)
  assert.equal(lines.filter(l => l === 'New notification for your account.').length, 1, 'only the unknown kind is generic')
  assert.deepEqual(view.getAllByRole('link', 'View tournament').map(a => a.getAttribute('href')), ['/en/tournament', '/en/tournament'])
})

test('#619 the sale opens on the page when the countdown ends, and a failed refresh keeps the drop', async () => {
  const plans = JSON.parse(readFileSync(new URL('./fixtures/purchase-plans.json', import.meta.url), 'utf8'))
  const opens = Date.now() + 1200
  const drop = () => ({ slug: 'lab-7', name: 'Lab', number: 7, status: Date.now() < opens ? 'coming_soon' : 'open', inventory: 9, sold: 0, reserved: 0, available: 9, perWalletCap: 1,
    saleStartsAt: new Date(opens).toISOString(), saleEndsAt: null, accountSizesUsd: [10000], priceUsd: { 10000: 9 }, rules: plans.plans[0].rules })
  let down = false
  const { mount: page } = await loadPage('../src/features/labs/LabsPage.tsx')
  mockFetch([['/labs', () => down ? { status: 503, body: {} } : { current: [drop()], previous: [], reference: [], serverTime: new Date().toISOString() }], [/./, { status: 503, body: {} }]])
  const view = await page('/en/labs', '/:locale/labs')
  await waitFor(() => assert.match(text(view), /Not on sale yet/))
  await waitFor(() => assert.ok(view.queryByRole('link', /Check out/)), { timeout: 6000, interval: 50 })
  down = true
  await act(async () => { document.dispatchEvent(new window.Event('visibilitychange')) })
  await settle(50)
  assert.ok(view.queryByRole('link', /Check out/), 'the drop stays on the page')
})

test('#620 Copy says Copied only when the text was copied', async () => {
  const { CopyButton } = await load('../src/features/referral/Referral.tsx')
  const real = navigator.clipboard.writeText
  try {
    const view = await render(h(CopyButton, { value: 'CODE', locale: 'en' }))
    navigator.clipboard.writeText = async () => { throw new Error('denied') }
    document.execCommand = () => false
    await click(view.getByRole('button')); await settle()
    assert.match(text(view), /Copy failed/)
    document.execCommand = () => true
    await click(view.getByRole('button')); await settle()
    assert.match(text(view), /Copied/)
  } finally { navigator.clipboard.writeText = real; delete document.execCommand }
})

test('#621 the notes of the CSV analyzer follow the language', async () => {
  const [{ warningText }, { ensureLocaleContent }] = await load('../src/features/tools/JournalAnalyzer.tsx', '../src/i18n/messages/index.ts')
  for (const locale of ['fa', 'ar', 'ru', 'zh-CN', 'es', 'fr', 'de']) await ensureLocaleContent(locale)
  for (const locale of ['fa', 'ar', 'ru', 'zh-CN', 'es', 'fr', 'de']) for (const w of [{ code: 'net_assumed', column: 'pnl' }, { code: 'row_skipped', row: 3 }, { code: 'fee_sign', costs: 'negative' }, { code: 'fee_sign', costs: 'positive' }, { code: 'file_order' }]) {
    const own = warningText(w, locale)
    assert.notEqual(own, warningText(w, 'en'), `${locale} ${w.code}`)
    assert.doesNotMatch(own, /\$\{/)
  }
  assert.equal(warningText({ code: 'row_skipped', row: 3 }, 'en'), 'Row 3: no usable profit value.')
})

test('#622 the Persian account card has no English status sentence', async () => {
  const account = (id, status, unavailableCode) => ({ id, product: 'prop', type: 'challenge', name: 'چالش', status, unavailableCode, unavailableReason: 'Challenge is English; trading is closed.' })
  let failing = false
  mockFetch([['/accounts', () => failing ? { status: 503, body: {} } : { accounts: [account('a', 'created', 'challenge_not_started'), account('b', 'failed', 'challenge_closed')] }]])
  const { AccountCards } = mount('features/terminal/Accounts.tsx', { 'react-router-dom': router, '../../session/useOpenfundSession': signedIn,
    './TerminalContext': { useTerminal: () => ({ t: fa, locale: 'fa', product: 'prop' }) }, './model': { api: async () => ({}), money: String, route: () => '' } }, ['./popovers'])
  const cards = async () => { const view = await render(h(MemoryRouter, null, h(AccountCards))); await settle(); return view }
  const notes = [...(await cards()).container.querySelectorAll('.of-account-card > .of-muted')].map(p => p.textContent)
  assert.equal(notes.length, 2)
  assert.match(notes[0], /شروع/); assert.match(notes[1], /ناموفق/)
  for (const note of notes) assert.doesNotMatch(note, /[A-Za-z]/)
  failing = true; await cleanup()
  const alert = (await cards()).container.querySelector('[role=alert]').textContent
  assert.ok(alert); assert.doesNotMatch(alert, /[A-Za-z]/)
})

test('#623 the Perpetual export follows the market filter, and controls without effect are hidden', async () => {
  const files = [], position = (id, market) => ({ id, market, side: 'long', margin: 1, currency: 'DAI', leverage: 2, entry: 1, sl: null, tp: null })
  const terminal = { useTerminal: () => ({ t: en, locale: 'en', product: 'perpetual', context: {} }) }
  const data = { positions: [position('1', 'BTC/USD'), position('2', 'ETH/USD')], orders: [], history: [], range: 'All', layout: 'comfortable', hidden: [] }
  const model = { useResource: () => ({ data }),
    download: (_, body) => files.push(body), csvCell: v => String(v ?? ''), money: String, profitFactor: String, route: () => '/', routeQuery: () => '/' }
  const common = { 'react-router-dom': router, '../../session/useOpenfundSession': signedIn, './TerminalContext': terminal, './model': model }
  const { default: Gains } = mount('features/terminal/GainsPortfolio.tsx', { ...common, './gainsView': { gainsFeedState: () => 'live', feedSeverity: () => '', snapshotTime: () => null, arbiscanTx: () => null } }, ['./Metric', './Analytics'])
  const view = await render(h(MemoryRouter, null, h(Gains)))
  await type(view.getByLabel('Search symbol'), 'eth')
  assert.equal(view.container.querySelectorAll('tbody tr').length, 1)
  await click(button(view, 'Export CSV'))
  assert.match(files[0], /ETH\/USD/); assert.doesNotMatch(files[0], /BTC\/USD/)
  await type(view.getByLabel('Search symbol'), 'none')
  assert.match(text(view), /No records to display/)
  assert.equal(button(view, 'Export CSV').disabled, true)

  const { JournalAnalytics } = mount('features/terminal/JournalAnalytics.tsx', common, ['./Analytics', './Accounts', './GainsPortfolio', './recordParts'])
  const journal = await render(h(MemoryRouter, null, h(JournalAnalytics, { reports: true })))
  for (const label of ['30D', 'Filters', 'Customize', 'Export report CSV']) assert.ok(!button(journal, label), label)
})

test('the page language comes from the address, also where the engine runs in English (#645)', () => {
  const { currentLocale } = mount('i18n/locales.ts', {})
  const before = globalThis.window
  try {
    for (const locale of ['fa', 'en', 'ar', 'ru', 'zh-CN', 'es', 'fr', 'de']) {
      globalThis.window = { ofLang: locale === 'fa' ? 'fa' : 'en', location: { pathname: `/${locale}/challenges` } }
      assert.equal(currentLocale(), locale)
    }
    globalThis.window = { ofLang: 'ru', location: { pathname: '/' } }
    assert.equal(currentLocale(), 'ru', 'an address without a locale falls back to the published one')
  } finally { if (before === undefined) delete globalThis.window; else globalThis.window = before }
})

test('the Orders tab applies the side filter and shows no position status (#655)', () => {
  const portfolio = readFileSync(src('features/terminal/Portfolio.tsx'), 'utf8')
  assert.match(portfolio, /\/orders\?market=[^`]*&side=\$\{filter\.side\}/)
  assert.match(portfolio, /\["status", tab === "orders" \? ""/)
})
