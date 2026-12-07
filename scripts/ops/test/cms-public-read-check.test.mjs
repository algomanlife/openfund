/* cms-public-read-check.mjs (issue #347): seeded drift must fail; a fully
   live CMS passes; the query list covers every collection the public
   sources request. No network. */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PUBLIC_READS, checkPublicReads } from '../cms-public-read-check.mjs'

const root = fileURLToPath(new URL('../../../', import.meta.url))
const json = (status, body, source = 'live') => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'x-openfund-content': source } })
/* a fake same-origin proxy: `drift` collections behave as on production in #347 */
const proxy = ({ drift = new Set(), snapshot = new Set() } = {}) => async url => {
  const c = new URL(url).pathname.split('/').pop()
  if (drift.has(c)) return json(503, { error: 'content_unavailable' })
  if (snapshot.has(c)) return json(200, { data: [] }, 'snapshot')
  return json(200, { data: [] })
}

test('every public read live: passes', async () => {
  const r = await checkPublicReads({ origin: 'https://site.test', fetchImpl: proxy() })
  assert.equal(r.failures.length, 0)
  assert.equal(r.checked, PUBLIC_READS.length)
})

test('seeded drift (#347: site_campaigns missing, navigation_items.icon unreadable) fails', async () => {
  const r = await checkPublicReads({ origin: 'https://site.test', fetchImpl: proxy({ drift: new Set(['site_campaigns', 'navigation_items']) }) })
  assert.deepEqual(r.failures.map(f => f.collection).sort(), ['navigation_items', 'site_campaigns'])
  assert.match(r.failures[0].reason, /HTTP 503 content_unavailable/)
})

test('a read served from the stored snapshot counts as drift (the live CMS refused it)', async () => {
  const r = await checkPublicReads({ origin: 'https://site.test', fetchImpl: proxy({ snapshot: new Set(['developer_docs']) }) })
  assert.deepEqual(r.failures.map(f => f.collection), ['developer_docs'])
  assert.match(r.failures[0].reason, /snapshot/)
})

test('a 403, a network error and a body without data all fail', async () => {
  const reads = PUBLIC_READS.slice(0, 3)
  let n = 0
  const r = await checkPublicReads({ origin: 'https://site.test', reads, fetchImpl: async () => {
    n++
    if (n === 1) return json(403, { errors: [{ message: 'forbidden' }] })
    if (n === 2) throw new TypeError('fetch failed')
    return json(200, { nope: true })
  } })
  assert.equal(r.failures.length, 3)
})

test('the list covers every collection the public pages and the search index query', () => {
  const files = []
  const walk = dir => { for (const n of readdirSync(dir)) { const p = join(dir, n); if (statSync(p).isDirectory()) walk(p); else if (/\.(ts|tsx|mjs|js)$/.test(n)) files.push(p) } }
  walk(join(root, 'apps/web-react/src'))
  files.push(join(root, 'apps/backend/site-search.js'))
  const used = new Set()
  for (const f of files) {
    if (f.endsWith('visualEditing.ts')) continue /* editor-only, authenticated */
    for (const m of readFileSync(f, 'utf8').matchAll(/items\/([a-z_]+)\?/g)) used.add(m[1])
  }
  const covered = new Set(PUBLIC_READS.map(r => r.collection))
  assert.deepEqual([...used].filter(c => !covered.has(c)).sort(), [])
  /* the fields named in #347 are requested */
  assert.ok(PUBLIC_READS.some(r => r.collection === 'navigation_items' && /fields=[^&]*\bicon\b/.test(r.path)))
  assert.ok(PUBLIC_READS.some(r => r.collection === 'site_campaigns'))
})

test('every probe path stays inside the proxy allowlist (fields/filter/sort/limit)', () => {
  for (const r of PUBLIC_READS) {
    const u = new URL(r.path, 'https://site.test')
    assert.match(u.pathname, /^\/cms\/items\/[a-z_]+$/)
    for (const k of u.searchParams.keys()) assert.match(k, /^(fields|sort|limit|offset|search|filter(\[[\w-]+\])+|deep(\[[\w-]+\])+)$/)
  }
})
