/* The bug bounty page as a visitor, a crawler or a screen reader meets it:
 * every reward amount is the published figure from the first render, before
 * any scrolling, in every locale, and never negative. An earlier count-up
 * started from zero ($0 in link previews and for crawlers) and, with lagging
 * animation frames, showed large negative amounts (−$496,165 for $2,000). */
import test, { afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { loadPage, cleanup, mockFetch, waitFor } from './support/dom.mjs'

afterEach(cleanup)
const { mount } = await loadPage('../src/features/bounty/BugBountyPage.tsx')

const amounts = view => [...view.container.querySelectorAll('.bb-amount')].map(el => el.textContent)
const numbers = raw => {
  const text = raw.replace(/(?<=[\d٠-٩۰-۹])[\s  ](?=[\d٠-٩۰-۹])/g, '')
  return (text.match(/[\d٠-٩۰-۹][\d٠-٩۰-۹,٬.]*/g) || []).map(n => Number(n.replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 0x6f0).replace(/[,٬]/g, '')))
}

for (const locale of ['en', 'fa', 'ar', 'ru', 'zh-CN']) {
  test(`${locale}: the published amounts are rendered at once, before any scrolling, and never negative`, async () => {
    mockFetch([[/./, { status: 503, body: {} }]])
    const view = await mount(`/${locale}/bug-bounty`, '/:locale/bug-bounty')
    await waitFor(() => assert.equal(view.container.querySelectorAll('.bb-amount').length, 4))
    /* the harness never reports an intersection: this is the first paint a crawler sees */
    assert.deepEqual(amounts(view).flatMap(numbers), [2000, 1000, 1500, 500, 800, 300])
    for (const a of amounts(view)) assert.doesNotMatch(a, /[-−]/, `${locale}: no minus sign in "${a}"`)
  })
}

test('English shows the dollar amounts exactly as published', async () => {
  mockFetch([[/./, { status: 503, body: {} }]])
  const view = await mount('/en/bug-bounty', '/:locale/bug-bounty')
  await waitFor(() => assert.equal(view.container.querySelectorAll('.bb-amount').length, 4))
  assert.deepEqual(amounts(view).join(' ').match(/\$[\d,]+/g), ['$2,000', '$1,000', '$1,500', '$500', '$800', '$300'])
})
