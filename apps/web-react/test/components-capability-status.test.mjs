/* OPS S1: dormant capabilities never read as active. The registry states
 * what each one is today; every page presenting one shows that state in the
 * reader's language, whatever the CMS copy says. */
import test, { afterEach, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { load, loadPage, cleanup, mockFetch, waitFor } from './support/dom.mjs'

const { CAPABILITIES, STATE_LABELS, PAGE_CAPABILITIES } = await load('../src/data/capabilityStatus.ts')
const LOCALES = ['en', 'es', 'fr', 'de', 'ru', 'zh-CN', 'ar', 'fa']
const NAMED = ['perpetual', 'protocol', 'smart-contracts', 'governance', 'council-nft', 'ambassador', 'coach', 'premium-league', 'mobile', 'metatrader', 'ctrader']

beforeEach(() => { mockFetch([[/./, { status: 503, body: {} }]]) })
afterEach(cleanup)

test('every named capability is recorded, none is in production, and each has a note in every locale', () => {
  assert.deepEqual(Object.keys(CAPABILITIES).sort(), [...NAMED].sort())
  for (const [id, c] of Object.entries(CAPABILITIES)) {
    assert.notEqual(c.state, 'production', `${id} presented as in production`)
    for (const l of LOCALES) assert.ok(c.note[l]?.trim(), `${id}: ${l} note`)
  }
  assert.equal(CAPABILITIES.perpetual.state, 'informational')
  assert.equal(CAPABILITIES['smart-contracts'].state, 'arbitrum-sepolia')
})

test('informational, simulated, trial, disabled, Arbitrum Sepolia and production labels stay distinct in every locale', () => {
  for (const l of LOCALES) {
    const labels = Object.entries(STATE_LABELS).filter(([s]) => s !== 'arbitrum-sepolia').map(([, v]) => v[l])
    assert.equal(new Set(labels).size, labels.length, `${l}: two states share a label`)
    for (const v of labels) assert.doesNotMatch(v, /Arbitrum Sepolia|testnet/i, `${l}: a non-chain state names the network`)
    assert.equal(STATE_LABELS['arbitrum-sepolia'][l], 'Arbitrum Sepolia', 'the network keeps its name')
  }
  for (const v of Object.values(CAPABILITIES)) assert.doesNotMatch(v.note.en, /\btest ?net(work)?\b/i, 'user-facing copy never says testnet')
})

const pages = [
  ['governance', '../src/features/governance/Governance.tsx', '/:locale/governance'],
  ['council-nft', '../src/features/governance/CouncilNft.tsx', '/:locale/council-nft'],
  ['ambassador', '../src/features/partners/Ambassador.tsx', '/:locale/ambassador'],
  ['smart-contracts', '../src/features/contracts/SmartContractsPage.tsx', '/:locale/smart-contracts'],
]
for (const [page, file, pattern] of pages) {
  test(`${page}: the hero states each capability it presents`, async () => {
    const { mount } = await loadPage(file)
    for (const locale of ['en', 'fa', 'de', 'zh-CN']) {
      const view = await mount(pattern.replace(':locale', locale), pattern)
      for (const id of PAGE_CAPABILITIES[page]) {
        const el = await waitFor(() => view.container.querySelector(`.capability-status[data-capability="${id}"]`))
        const c = CAPABILITIES[id]
        assert.equal(el.querySelector('.capability-status-label').textContent, STATE_LABELS[c.state][locale], `${page} ${locale} ${id} label`)
        assert.equal(el.querySelector('.capability-status-note').textContent, c.note[locale], `${page} ${locale} ${id} note`)
      }
      await cleanup()
    }
  })
}

test('Premium League: before the start the hero says it is scheduled and registration waits for the terms', async () => {
  const { mount } = await loadPage('../src/features/tournament/TournamentPage.tsx')
  /* the badge belongs to the time before the start (4 January 2027, owner decision) */
  if (Date.now() >= Date.parse('2027-01-04T00:00:00Z')) return
  for (const locale of ['en', 'fa', 'fr']) {
    const view = await mount(`/${locale}/tournament`, '/:locale/tournament')
    const el = await waitFor(() => view.container.querySelector('.capability-status[data-capability="premium-league"]'))
    assert.equal(el.querySelector('.capability-status-label').textContent, STATE_LABELS.scheduled[locale])
    assert.equal(el.querySelector('.capability-status-note').textContent, CAPABILITIES['premium-league'].note[locale])
    await cleanup()
  }
})
