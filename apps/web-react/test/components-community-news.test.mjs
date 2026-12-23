/* Community news panel (ADR 0090): the post's own text, its links and the
 * place on the page. Synthetic values only. */
import test, { afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { load, render, h, cleanup } from './support/dom.mjs'

const [{ textParts, timeAgo, compactCount, reservedBox }, { CommunityNews }] = await load('../src/features/terminal/communityFeed.ts', '../src/features/terminal/CommunityNews.tsx')
afterEach(cleanup)

test('the text stays whole and only known t.co links become links', () => {
  const text = 'Gold & silver https://t.co/abc then https://evil.example/x'
  const parts = textParts({ text, links: [{ url: 'https://t.co/abc', display: 'example.com/a' }] })
  assert.deepEqual(parts, [{ text: 'Gold & silver ' }, { text: 'example.com/a', href: 'https://t.co/abc' }, { text: ' then https://evil.example/x' }])
})

test('times are relative, in the page language, with Latin digits', () => {
  const now = Date.parse('2026-12-20T12:00:00Z')
  assert.match(timeAgo('2026-12-20T09:00:00Z', 'en', now), /3/)
  assert.match(timeAgo('2026-12-15T09:00:00Z', 'fa', now), /5/)
  assert.match(timeAgo('2026-12-20T11:20:00Z', 'ar', now), /40/)
  assert.equal(compactCount(15300), '15.3K')
})

test('the panel has a place only while its space is visible and uncovered', () => {
  const slot = { ownerDocument: { elementFromPoint: () => slot }, contains: () => false, getBoundingClientRect: () => ({ left: 100, top: 30, width: 240, height: 400, right: 340, bottom: 430 }) }
  const frame = { getBoundingClientRect: () => ({ left: 0, top: 40 }) }
  assert.deepEqual(reservedBox(slot, frame), { left: 100, top: 70, width: 240, height: 400 })
  assert.equal(reservedBox({ ...slot, ownerDocument: { elementFromPoint: () => ({}) } }, frame), null)
  assert.equal(reservedBox({ ...slot, getBoundingClientRect: () => ({ width: 0, height: 0 }) }, frame), null)
})

test('nothing is drawn, and the tab stays hidden, when the server covers no market', async () => {
  const previous = globalThis.fetch
  globalThis.fetch = async () => new Response(JSON.stringify({ markets: [] }))
  try {
    const workspace = document.implementation.createHTMLDocument()
    workspace.body.innerHTML = '<b id="cur-pair">XAU/USD</b><button id="book-tab-community" hidden></button><div id="community-view" hidden></div>'
    const { container } = await render(h(CommunityNews, { frame: { current: null }, workspace, locale: 'en' }))
    assert.equal(container.innerHTML, '')
    assert.equal(workspace.getElementById('book-tab-community').hidden, true)
  } finally { globalThis.fetch = previous }
})
