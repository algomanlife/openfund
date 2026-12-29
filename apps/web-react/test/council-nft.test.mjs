/* Council NFT page (ADR 0092): the pass count follows the council size, the
 * undecided facts stay unannounced, every string is translated and the rule
 * is stated in the whitepaper and the policy. */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { buildSync } from 'esbuild'

const at = p => fileURLToPath(new URL(p, import.meta.url))
const read = p => readFileSync(at(p), 'utf8')
function load(p) {
  const { outputFiles } = buildSync({ entryPoints: [at(p)], bundle: true, platform: 'node', format: 'cjs', write: false, packages: 'external', logLevel: 'silent', loader: { '.css': 'empty' }, define: { 'import.meta.env': '{}' } })
  const m = { exports: {} }; new Function('require', 'module', 'exports', outputFiles[0].text)(createRequire(import.meta.url), m, m.exports); return m.exports
}
const content = load('../src/features/governance/councilNftContent.ts')
const { COUNCIL_SIZE } = await import('../../backend/governance-rules.js')

test('there is exactly one council pass per council seat, and observers do not vote', () => {
  assert.equal(content.COUNCIL_PASSES, COUNCIL_SIZE)
  const observer = content.PASSES.find(p => p.id === 'observer')
  assert.ok(observer.points.some(p => p.en === 'Observers do not vote'))
  assert.doesNotMatch(observer.count.en, /\d/, 'the observer count is not decided')
})

test('nothing is on sale: no price, contract address or marketplace is stated', () => {
  const all = JSON.stringify(content)
  assert.doesNotMatch(all, /0x[0-9a-f]{6,}|\$\s?\d|\bETH\b|USDC|opensea|https?:/i)
  assert.match(read('../src/features/governance/CouncilNft.tsx'), /<button type="button"[^>]*disabled>/)
})

test('every string has Persian, English and all six added locales', () => {
  const en = []
  const walk = v => { if (!v || typeof v !== 'object') return; if ('en' in v && 'fa' in v) { assert.ok(v.en && v.fa); en.push(v.en) } else Object.values(v).forEach(walk) }
  walk([content.nftCopy, content.PASSES, content.STEPS, content.FACTS, content.RULES])
  assert.ok(en.length > 40)
  for (const l of ['ar', 'ru', 'zh-CN', 'es', 'fr', 'de']) {
    const d = JSON.parse(read(`../src/i18n/content/${l}.json`))
    assert.deepEqual(en.filter(s => !d[s]), [], l)
  }
})

test('the policy, the Governance page and the published whitepaper state the same rule', () => {
  for (const p of ['../../../GOVERNANCE.md', '../src/features/governance/Governance.tsx', '../src/cms/seed/whitepaper/chapters-future.ts', '../src/features/governance/whitepaperChapter.ts'])
    assert.match(read(p).replace(/\s+/g, ' '), /[Oo]nly a wallet that holds a council pass can vote/, p)
})
