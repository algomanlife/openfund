/* The website roadmap mirrors /ROADMAP.md exactly and invents nothing. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildSync } from 'esbuild'

const load = entry => {
  const output = buildSync({ entryPoints: [entry], bundle: true, platform: 'node', format: 'cjs', write: false }).outputFiles[0].text
  const module = { exports: {} }; new Function('module', 'exports', output)(module, module.exports)
  return module.exports
}

test('website phases match the ROADMAP.md register row for row', () => {
  const { ROADMAP_PHASES } = load('src/features/roadmap/roadmapData.ts')
  const rows = readFileSync('../../ROADMAP.md', 'utf8').split('\n').filter(l => /^\| \d — /.test(l))
    .map(l => l.split('|').slice(1, -1).map(c => c.trim()))
  assert.equal(rows.length, 7)
  assert.equal(ROADMAP_PHASES.length, rows.length)
  rows.forEach(([phase, direction, assessment, milestones], i) => {
    const p = ROADMAP_PHASES[i]
    assert.equal(`${p.phase} — ${p.en.name}`, phase)
    assert.equal(p.en.direction, direction)
    assert.equal(p.en.assessment, assessment)
    assert.equal(p.milestones, milestones)
  })
})

test('statuses follow the register wording and nothing is dated or quantified', () => {
  const { ROADMAP_PHASES } = load('src/features/roadmap/roadmapData.ts')
  for (const p of ROADMAP_PHASES) {
    if (p.status === 'completed') assert.match(p.en.assessment, /^Delivered/)
    if (p.status === 'planned') assert.match(p.en.assessment, /^(Planned|Dormant)/)
    assert.doesNotMatch(`${p.en.direction} ${p.en.assessment}`, /\b(20\d\d|Q[1-4]|%)\b/)
  }
})

test('Roadmap is in the website navigation, routes and sitemap', async () => {
  /* the navigation a visitor gets, in every locale (not a source pattern; ADR 0068, TD-04) */
  const { build } = await import('esbuild')
  const { outputFiles } = await build({ entryPoints: ['src/features/information/navigation.ts'], bundle: true, platform: 'node', format: 'esm', packages: 'external', write: false, logLevel: 'silent', loader: { '.css': 'empty', '.html': 'text', '.zip': 'text' }, jsx: 'automatic' })
  const { navigationModel } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`)
  for (const [locale, label] of [['en', 'Roadmap'], ['fa', 'نقشه راه'], ['ar', null], ['ru', null], ['zh-CN', null]]) {
    const tile = navigationModel(locale, `/${locale}/home`, null).groups.flatMap(g => g.links).find(l => l.route === 'roadmap')
    assert.ok(tile, `${locale}: Roadmap in the navigation`)
    assert.equal(tile.href, `/${locale}/roadmap`)
    if (label) assert.equal(tile.label, label); else assert.ok(tile.label)
  }
  assert.match(readFileSync('src/main.tsx', 'utf8'), /path: '\/:locale\/roadmap'/)
  assert.match(readFileSync('src/features/loading/seoHead.ts', 'utf8'), /\|roadmap\|/)
  assert.match(readFileSync('../backend/seo.js', 'utf8'), /'apps', 'roadmap'/)
})

const { PRODUCT_ROADMAP, routePosition } = load('src/features/roadmap/productRoadmap.ts')

test('the 2027 roadmap covers the year in four contiguous quarters', () => {
  assert.deepEqual(PRODUCT_ROADMAP.map(q => q.quarter), [1, 2, 3, 4])
  assert.equal(PRODUCT_ROADMAP[0].start, '2027-01-01')
  assert.equal(PRODUCT_ROADMAP.at(-1).end, '2027-12-31')
  PRODUCT_ROADMAP.forEach((q, i) => {
    assert.equal(q.period, `Q${q.quarter} · ${q.start} – ${q.end}`)
    assert.ok(Date.parse(q.start) < Date.parse(q.end))
    if (i) assert.equal(Date.parse(q.start) - Date.parse(PRODUCT_ROADMAP[i - 1].end), 86_400_000)
    assert.ok(q.goals.length >= 2 && q.done.en && q.done.fa)
  })
})

test('the owner goals of 2026-12-24 are in their quarters and nothing is claimed complete', () => {
  const owner = PRODUCT_ROADMAP.map(q => q.goals.filter(g => g.source === 'owner').map(g => g.id))
  assert.deepEqual(owner, [['platform', 'mobile-apps', 'stable-release'], ['active-traders', 'league-round-two'], ['ctrader', 'metatrader'], []])
  for (const q of PRODUCT_ROADMAP) for (const g of q.goals) assert.notEqual(g.state, 'completed', `${g.id}: mark it complete with evidence in FEATURE_STATUS, then update this test`)
  assert.match(PRODUCT_ROADMAP[1].goals[0].body.en, /target, not today/)
  assert.match(PRODUCT_ROADMAP[2].body.en, /need a licence and technical access/)
})

test('README data and the product register repeat the same quarters and goals', () => {
  const { quarters } = JSON.parse(readFileSync('../../docs/readme/roadmap.json', 'utf8'))
  const register = readFileSync('../../docs/roadmap/PRODUCT.md', 'utf8')
  assert.deepEqual(quarters.map(q => [q.title, q.months, q.state, q.goals]), PRODUCT_ROADMAP.map(q => [q.title.en, q.months.en, q.status, q.goals.map(g => g.name.en)]))
  for (const q of PRODUCT_ROADMAP) for (const g of q.goals) assert.ok(register.includes(`| Q${q.quarter} | ${g.name.en} | ${g.source === 'owner' ? 'Owner' : 'Register'} |`), g.id)
})

test('the ship starts before Q1, moves with the calendar and stops at the end of the year', () => {
  assert.equal(routePosition(Date.parse('2026-12-24')), 0)
  assert.equal(routePosition(Date.parse('2027-01-01')), 0)
  assert.equal(routePosition(Date.parse('2027-04-01')), 1)
  assert.ok(routePosition(Date.parse('2027-08-15')) > 2.4 && routePosition(Date.parse('2027-08-15')) < 2.6)
  assert.equal(routePosition(Date.parse('2028-03-01')), 4)
})

test('published whitepaper rows of the one-year plan are shown as the 2027 plan', () => {
  const { supersedeRetired } = load('src/cms/retiredCopy.ts')
  const { futureChapters } = load('src/cms/seed/whitepaper/chapters-future.ts')
  const item = futureChapters.find(c => c.slug === 'roadmap').blocks.find(b => b.type === 'timeline').items[0]
  assert.deepEqual(supersedeRetired({ phase: 'Q1 · 2026-11-15 – 2027-02-14', title: 'Foundation and stabilization' }), { phase: item.phase.en, title: item.title.en })
  assert.equal(supersedeRetired('زیرساخت و تثبیت'), item.title.fa)
})
