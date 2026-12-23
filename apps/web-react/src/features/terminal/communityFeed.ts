/** Pure helpers of the community news panel (ADR 0090), tested in node. */
export type CommunityPost = {
  id: string
  text: string
  createdAt: string
  edited: boolean
  url: string
  author: { name: string; username: string; url: string; avatar: string | null }
  links: { url: string; display: string }[]
  metrics: { likes: number; reposts: number; quotes: number; replies: number; views: number }
}
export type CommunityFeed = { state: 'ready' | 'stale'; posts: CommunityPost[]; updatedAt: string }
export type TextPart = { text: string; href?: string }

/** The post's own text; only its t.co links become links, shown as X shows them. */
export function textParts(post: Pick<CommunityPost, 'text' | 'links'>): TextPart[] {
  const shown = new Map(post.links.map(link => [link.url, link.display]))
  return post.text.split(/(https:\/\/t\.co\/\w+)/).filter(Boolean)
    .map(part => (/^https:\/\/t\.co\/\w+$/.test(part) ? { text: shown.get(part) ?? part, href: part } : { text: part }))
}

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [['day', 86_400_000], ['hour', 3_600_000], ['minute', 60_000]]
/** "3 hr. ago" in the page language, with Latin digits like the rest of the terminal. */
export function timeAgo(iso: string, locale: string, now = Date.now()): string {
  const age = Math.max(0, now - Date.parse(iso)), format = new Intl.RelativeTimeFormat(`${locale}-u-nu-latn`, { numeric: 'auto', style: 'short' })
  const [unit, size] = UNITS.find(([, ms]) => age >= ms) ?? UNITS[2]
  return format.format(-Math.floor(age / size), unit)
}

export const compactCount = (value: number) => new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(value)

export type Box = { left: number; top: number; width: number; height: number }
/** Where the reserved space of the workspace is on the page, or null while it
 *  is not shown or something of the workspace (a dialog, a menu) lies over it. */
export function reservedBox(slot: HTMLElement, frame: HTMLElement): Box | null {
  const box = slot.getBoundingClientRect()
  if (box.width < 40 || box.height < 40) return null
  const inset = 6, xs = [box.left + inset, box.left + box.width / 2, box.right - inset], ys = [box.top + inset, box.top + box.height / 2, box.bottom - inset]
  for (const x of xs) for (const y of ys) {
    const hit = slot.ownerDocument.elementFromPoint(x, y)
    if (hit && hit !== slot && !slot.contains(hit)) return null
  }
  const outer = frame.getBoundingClientRect()
  return { left: outer.left + box.left, top: outer.top + box.top, width: box.width, height: box.height }
}
