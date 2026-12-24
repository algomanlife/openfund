/* Trade Radar bubbles: sizes, layout limits, the two sources and the details. */
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { load, cleanup } from './support/dom.mjs'

after(cleanup)
const { weight, radii, place, settle, step } = await load('../src/features/radar/bubbles.ts')
const overlap = all => { let worst = 0; all.forEach((a, i) => all.slice(i + 1).forEach(b => { worst = Math.max(worst, a.r + b.r - Math.hypot(a.x - b.x, a.y - b.y)) })); return worst }
const inside = (all, box) => all.every(b => b.x - b.r >= 0 && b.y - b.r >= 0 && b.x + b.r <= box.w && b.y + b.r <= box.h)

test('a larger position is never a smaller bubble, and every bubble can be tapped', () => {
  const values = [88e6, 73e6, 5e6, 137e3, 20e3], r = radii(values, { w: 1200, h: 650 })
  for (let i = 1; i < r.length; i++) assert.ok(r[i] <= r[i - 1])
  assert.ok(weight(88e6) > weight(137e3)); assert.ok(Math.min(...r) >= 15, 'at least 30 px across'); assert.ok(Math.max(...r) <= 650 * 0.2 + 1e-9)
  assert.deepEqual(radii([1, 2], { w: 0, h: 0 }), [0, 0])
})

for (const [name, box, count] of [['desktop', { w: 1200, h: 650 }, 80], ['phone', { w: 366, h: 620 }, 32]]) test(`${name}: bubbles settle and drift inside the field without covering each other`, () => {
  const values = Array.from({ length: count }, (_, i) => (i < count / 2 ? 9e7 / (i + 1) : 1.4e5 / (i - count / 2 + 1))), r = radii(values, box)
  const all = values.map((v, i) => place(`p${i}`, i % 3 === 0, r[i], box))
  settle(all, box)
  assert.ok(inside(all, box)); assert.ok(overlap(all) < 3, `settled overlap ${overlap(all)}`)
  for (let i = 1; i <= 600; i++) step(all, box, i / 60)
  assert.ok(inside(all, box)); assert.ok(overlap(all) < 6, `drifting overlap ${overlap(all)}`)
  const mean = long => { const g = all.filter(b => b.long === long); return g.reduce((s, b) => s + (box.w > box.h ? b.x : b.y), 0) / g.length }
  assert.ok(mean(true) < mean(false), 'longs and shorts keep their own side')
})

test('the same position starts at the same place, and a held bubble stays put', () => {
  const box = { w: 800, h: 500 }
  assert.deepEqual(place('a', true, 20, box), place('a', true, 20, box))
  const b = { ...place('a', true, 20, box), held: true }, at = [b.x, b.y]
  step([b, place('b', true, 60, box)], box, 1)
  assert.deepEqual([b.x, b.y], at)
})
