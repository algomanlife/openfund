import type { MouseEvent } from 'react'

/** Go to an in-page section and take the keyboard focus along, so the next Tab
 *  continues inside that section. */
export function followHash(e: MouseEvent<HTMLAnchorElement>) {
  const hash = e.currentTarget.hash, target = document.getElementById(hash.slice(1))
  if (!target || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  e.preventDefault(); e.stopPropagation()
  target.tabIndex = -1
  target.focus({ preventScroll: true })
  target.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  history.replaceState(history.state, '', hash)
}
