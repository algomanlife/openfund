/* Motion for the transparency page (owner request 2026-12-07: "the page needs
   a redesign, motion, some life"). Everything here is decoration over real
   report values: numbers count up to the exact figure the backend published,
   the flow diagram draws the same totals the sections list, and nothing is
   estimated. Content is visible without JavaScript, in print and under
   prefers-reduced-motion: the hidden starting states apply only while
   `.tp-motion` is on <html>, which this module sets when motion is allowed. */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Locale } from '../information/content'

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** Sets `.tp-motion` on <html> while the page is mounted and motion is allowed. */
export function usePageMotion() {
  useEffect(() => {
    if (reduced() || typeof IntersectionObserver === 'undefined') return
    document.documentElement.classList.add('tp-motion')
    return () => document.documentElement.classList.remove('tp-motion')
  }, [])
}

/** True once the element has scrolled into view (immediately when motion is off). */
export function useInView<T extends Element>(margin = '0px 0px -10% 0px') {
  const ref = useRef<T>(null)
  const [seen, setSeen] = useState(() => reduced() || typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    const el = ref.current
    if (seen || !el) return
    const io = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) { setSeen(true); io.disconnect() } }, { rootMargin: margin })
    io.observe(el)
    return () => io.disconnect()
  }, [seen, margin])
  return [ref, seen] as const
}

/** A section that gets `is-in` when it scrolls into view; its cards stagger in via CSS. */
export function Reveal({ as: Tag = 'section', className = '', children, ...rest }: { as?: 'section' | 'div'; className?: string; children: ReactNode; id?: string }) {
  const [ref, seen] = useInView<HTMLElement>()
  return <Tag ref={ref as never} className={`${className} tp-reveal${seen ? ' is-in' : ''}`} {...rest}>{children}</Tag>
}

/**
 * A number that counts from zero to `value` the first time it is visible,
 * then always shows the exact formatted value. Screen readers and copy/paste
 * get the final text only (the animated digits are aria-hidden).
 */
export function CountUp({ value, format, duration = 1100 }: { value: number | null | undefined; format: (n: number) => string; duration?: number }) {
  const [ref, seen] = useInView<HTMLSpanElement>()
  const [shown, setShown] = useState<number | null>(null)
  const target = value == null || !Number.isFinite(value) ? null : value
  useEffect(() => {
    if (!seen || target == null) return
    if (reduced() || target === 0) { setShown(target); return }
    let frame = 0
    const start = performance.now()
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - p, 3)
      setShown(p >= 1 ? target : target * eased)
      if (p < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [seen, target, duration])
  if (target == null) return <span>—</span>
  const final = format(target)
  return <span ref={ref} className="tp-count"><span className="tp-sr">{final}</span><span aria-hidden="true">{format(shown ?? (seen ? target : 0))}</span></span>
}

/** Sticky chips for the numbered sections; the one in view is highlighted. */
export function SectionNav({ items, label }: { items: { id: string; n: string; label: string }[]; label: string }) {
  const [active, setActive] = useState(items[0]?.id)
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(entries => {
      const top = entries.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
      if (top) setActive(top.target.id)
    }, { rootMargin: '-30% 0px -60% 0px' })
    for (const item of items) { const el = document.getElementById(item.id); if (el) io.observe(el) }
    return () => io.disconnect()
  }, [items])
  return <nav className="tp-nav" aria-label={label}>
    <ol>{items.map(item => <li key={item.id}><a href={`#${item.id}`} aria-current={active === item.id ? 'true' : undefined}>
      <span dir="ltr">{item.n}</span>{item.label}</a></li>)}</ol>
  </nav>
}

export interface FlowNode { label: string; value: string }

/**
 * Where the money goes, drawn from the report: confirmed sales flow into the
 * treasury, and out of it to trader payouts, commissions and settlements, and
 * expenses and refunds. Strokes are a fixed width (no value-weighted widths
 * that would read as a precise chart); the figures are the labels.
 */
export function FlowDiagram({ sales, treasury, outs, locale, label }: { sales: FlowNode; treasury: FlowNode; outs: FlowNode[]; locale: Locale; label: string }) {
  const [ref, seen] = useInView<HTMLDivElement>('0px')
  const rtl = locale === 'fa'
  const ys = [60, 150, 240]
  /* geometry is drawn left→right; Persian mirrors the whole figure */
  const node = (x: number, y: number, n: FlowNode, cls: string, i: number) =>
    <div key={i} className={`tp-flow-node ${cls}`} style={{ insetInlineStart: `${x}%`, top: y, ['--i' as string]: i }}>
      <small>{n.label}</small><b dir="ltr">{n.value}</b>
    </div>
  return <div ref={ref} className={`tp-flow${seen ? ' is-in' : ''}`} role="img" aria-label={label}>
    <svg viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden="true" style={rtl ? { transform: 'scaleX(-1)' } : undefined}>
      <path className="tp-flow-path is-in" d="M 98 150 C 140 150 150 150 186 150" />
      {ys.map((y, i) => <path key={y} className="tp-flow-path" style={{ ['--i' as string]: i + 1 }} d={`M 214 150 C 262 150 252 ${y} 302 ${y}`} />)}
      <circle className="tp-flow-core" cx="200" cy="150" r="14" />
      <circle className="tp-flow-ring" cx="200" cy="150" r="14" />
    </svg>
    {node(0, 128, sales, 'is-source', 0)}
    {node(38, 168, treasury, 'is-core', 1)}
    {outs.map((o, i) => node(76, ys[i] - 22, o, 'is-out', i + 2))}
  </div>
}
