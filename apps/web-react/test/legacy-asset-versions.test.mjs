/* Unhashed legacy files (public/legacy/*) keep one name across releases, and
 * Cloudflare's 4-hour Browser Cache TTL kept serving the previous copy after
 * v0.11.0 (owner report 2026-12-09: the old timeframe menu and terminal
 * header). Every place that loads one must add the build version. */
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const read = f => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')

test('the terminal, Open Chart, portfolio and landing load legacy files with the build version', () => {
  const terminal = read('src/pages/Terminal.tsx')
  assert.match(terminal, /l\.href = legacyAsset\(href\)/)
  assert.match(terminal, /s\.src = legacyAsset\(src\)/)
  const frame = read('src/features/terminal/TradingPages.tsx')
  assert.doesNotMatch(frame, /(href|src)="legacy\//)
  assert.match(frame, /<script src="\$\{versioned\(src\)\}">/)
  const chart = read('src/features/open-chart/OpenChartWorkspace.tsx')
  assert.doesNotMatch(chart, /(href|src)="legacy\//)
  assert.match(chart, /<script src="\$\{versioned\(src\)\}">/)
  const portfolio = read('src/pages/Portfolio.tsx')
  assert.doesNotMatch(portfolio, /(href|src) = 'legacy\//)
  assert.match(read('src/pages/Landing.tsx'), /fetch\(base \+ versioned\(src\)\)/)
})

test('unhashed files are revalidated in a form the edge keeps', async () => {
  const { REVALIDATE } = await import('../../backend/static-cache.js')
  assert.equal(REVALIDATE, 'no-cache, must-revalidate')
})
