/* Layout of the Trade Radar bubbles: sizes and a small, bounded simulation.
   Pure functions without a DOM, so the same rules are unit-tested. Longs
   gather on one half of the field and shorts on the other; bubbles push each
   other apart and never leave the box. */
export interface Bubble { id: string; r: number; x: number; y: number; vx: number; vy: number; long: boolean; phase: number; held?: boolean }
export interface Box { w: number; h: number }

/** Position values span four orders of magnitude ($20K on Gains, $90M on
 *  Hyperliquid), so size follows a compressed scale: a larger value is always
 *  a larger bubble, but the areas are not proportional. The page says so. */
export const weight = (value: number) => Math.pow(Math.max(value, 1), 0.16)

/** Radii that together cover `fill` of the box, within readable limits. */
export function radii(values: number[], box: Box, fill = 0.46): number[] {
  const w = values.map(weight), sum = w.reduce((s, x) => s + Math.PI * x * x, 0)
  if (!sum || !(box.w > 0) || !(box.h > 0)) return values.map(() => 0)
  const k = Math.sqrt((fill * box.w * box.h) / sum), max = Math.min(box.w, box.h) * 0.2
  return w.map(x => Math.max(15, Math.min(max, x * k)))
}

/** Stable pseudo-random 0…1 from an id: the same position starts at the same place. */
export function hash01(id: string) {
  let h = 2166136261
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619)
  return ((h >>> 0) % 10007) / 10007
}

/** Centre of the long or the short side; a tall (phone) box stacks them. */
export function anchor(long: boolean, box: Box, rtl = false) {
  if (box.w < box.h * 1.1) return { x: box.w / 2, y: box.h * (long ? 0.27 : 0.73) }
  return { x: box.w * (long !== rtl ? 0.27 : 0.73), y: box.h / 2 }
}

export function place(id: string, long: boolean, r: number, box: Box, rtl = false): Bubble {
  const c = anchor(long, box, rtl), a = hash01(id) * Math.PI * 2, d = (0.2 + hash01(`${id}#`) * 0.8) * Math.min(box.w, box.h) * 0.3
  return { id, r, long, x: c.x + Math.cos(a) * d, y: c.y + Math.sin(a) * d, vx: 0, vy: 0, phase: a }
}

/** Advance one frame. `time` in seconds drives the slow drift; 0 means no drift. */
export function step(all: Bubble[], box: Box, time: number, rtl = false) {
  for (const b of all) {
    if (b.held) { b.vx = b.vy = 0; continue }
    const c = anchor(b.long, box, rtl), drift = time ? 0.05 : 0
    b.vx = (b.vx + (c.x - b.x) * 0.0012 + Math.cos(time * 0.55 + b.phase) * drift) * 0.9
    b.vy = (b.vy + (c.y - b.y) * 0.0016 + Math.sin(time * 0.7 + b.phase * 2) * drift) * 0.9
    b.x += b.vx; b.y += b.vy
  }
  separate(all, box, 5)
}

/** Push overlapping bubbles apart and keep every bubble inside the box. */
export function separate(all: Bubble[], box: Box, rounds: number, gap = 3) {
  for (let n = 0; n < rounds; n++) {
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j], min = a.r + b.r + gap
      let dx = b.x - a.x, dy = b.y - a.y
      if (Math.abs(dx) >= min || Math.abs(dy) >= min) continue
      let d = Math.hypot(dx, dy)
      if (d >= min) continue
      if (d < 0.01) { dx = 0.01 * (i % 2 ? 1 : -1); dy = 0.01; d = Math.hypot(dx, dy) }
      /* the lighter bubble gives way; a held one does not move */
      const push = (min - d) / d, share = a.held ? 0 : b.held ? 1 : (b.r * b.r) / (a.r * a.r + b.r * b.r)
      a.x -= dx * push * share; a.y -= dy * push * share
      b.x += dx * push * (1 - share); b.y += dy * push * (1 - share)
    }
    for (const b of all) {
      b.x = Math.max(b.r + 2, Math.min(box.w - b.r - 2, b.x))
      b.y = Math.max(b.r + 2, Math.min(box.h - b.r - 2, b.y))
    }
  }
}

/** The resting layout, used on first paint, when paused and with reduced motion. */
export function settle(all: Bubble[], box: Box, rtl = false, steps = 160) {
  for (let i = 0; i < steps; i++) step(all, box, 0, rtl)
  separate(all, box, 30)
}
