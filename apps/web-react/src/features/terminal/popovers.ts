/* Shared dismissal for terminal popovers (presentation only).

   The terminal spans two documents: the React shell (header menus, wallet
   menu) and the trading workspace iframe (market selector, More stats).
   Pointer events never cross that boundary, so a menu in one document used
   to stay open when the person clicked in the other. Every popover registers
   here once; a single pointerdown/keydown listener per watched document then
   gives all of them the same behavior:
   - pointerdown outside a popover closes it (inside never does);
   - Escape closes open popovers and returns focus to their trigger;
   - opening one popover closes the others (`closeOthers`).
   No market, account, notification or order state is read or changed. */

export interface Popover {
  /** true when the event target belongs to this popover (trigger included) */
  contains(target: Node | null): boolean
  isOpen(): boolean
  close(restoreFocus: boolean): void
}

const popovers = new Set<Popover>()
const watched = new Map<Document, { count: number; release: () => void }>()

function onPointerDown(event: Event) {
  const target = event.target as Node | null
  popovers.forEach(popover => { if (popover.isOpen() && !popover.contains(target)) popover.close(false) })
}
function onKeyDown(event: Event) {
  if ((event as KeyboardEvent).key !== 'Escape') return
  popovers.forEach(popover => { if (popover.isOpen()) popover.close(true) })
}

/** Listen to one document (the shell document, or the workspace iframe's). */
export function watchDocument(doc: Document): () => void {
  const entry = watched.get(doc)
  if (entry) entry.count++
  else {
    doc.addEventListener('pointerdown', onPointerDown, true)
    doc.addEventListener('keydown', onKeyDown)
    watched.set(doc, { count: 1, release: () => {
      doc.removeEventListener('pointerdown', onPointerDown, true)
      doc.removeEventListener('keydown', onKeyDown)
    } })
  }
  let released = false
  return () => {
    if (released) return
    released = true
    const current = watched.get(doc)
    if (!current) return
    if (--current.count === 0) { current.release(); watched.delete(doc) }
  }
}

export function registerPopover(popover: Popover): () => void {
  popovers.add(popover)
  const unwatch = watchDocument(document)
  return () => { popovers.delete(popover); unwatch() }
}

/** Close every open popover except `keep` (used when one opens). */
export function closeOthers(keep: Popover) {
  popovers.forEach(popover => { if (popover !== keep && popover.isOpen()) popover.close(false) })
}

/** Adapter for a native <details> disclosure. */
export function detailsPopover(details: HTMLDetailsElement): Popover {
  const popover: Popover = {
    contains: target => !!target && details.contains(target),
    isOpen: () => details.open,
    close: restoreFocus => {
      const focusInside = details.contains(details.ownerDocument.activeElement)
      details.open = false
      if (restoreFocus && focusInside) details.querySelector('summary')?.focus()
    },
  }
  /* Only a registered adapter closes the others. An effect that re-runs
     (React StrictMode, a route change) registers a fresh adapter for the same
     <details>; the released one must not treat the fresh one as "another
     popover" and close the menu the person just opened. */
  details.addEventListener('toggle', () => {
    if (details.open && popovers.has(popover)) closeOthers(popover)
  })
  return popover
}

/**
 * Place a dropdown list under its trigger in viewport coordinates.
 * The list is `position: fixed` (see --menu-top / --menu-left); it opens on
 * the reading-start side of the trigger and is clamped inside the window, so
 * it is never clipped by a panel with `overflow: hidden` and never opens off
 * screen. A second pass corrects for an ancestor that establishes the fixed
 * containing block (backdrop-filter, transform).
 */
export function anchorMenu(trigger: Element, list: HTMLElement, rtl: boolean, gap = 6) {
  const box = trigger.getBoundingClientRect(), width = list.offsetWidth, height = list.offsetHeight, margin = 8
  const ideal = rtl ? box.right - width : box.left
  const left = Math.min(Math.max(margin, ideal), Math.max(margin, window.innerWidth - width - margin))
  const below = box.bottom + gap, room = window.innerHeight - below - margin
  const top = room < Math.min(height, 240) && box.top - gap - height > margin ? box.top - gap - height : below
  /* `position: fixed` is relative to the viewport unless an ancestor
     (transform, filter, contain) makes itself the containing block. Measure
     that origin with a zero-size fixed probe inside the trigger, which is
     always rendered. Never measure the list itself: inside a <details> that
     is still laid out as closed, or mid-animation, its box is stale, and the
     old "move by the difference" correction pushed the menu off-screen
     (left -138px on a 1889px window, owner report 2026-12-09). */
  const probe = document.createElement('span')
  probe.setAttribute('aria-hidden', 'true')
  probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none'
  trigger.appendChild(probe)
  const origin = probe.getBoundingClientRect()
  probe.remove()
  list.style.setProperty('--menu-left', `${Math.round(left - origin.left)}px`)
  list.style.setProperty('--menu-top', `${Math.round(top - origin.top)}px`)
}
