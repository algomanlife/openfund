/* UIkit runtime for the website (ADR 0081, docs/design/UIKIT.md).
 *
 * The stylesheet (src/styles/uikit/uikit.css) is imported statically in
 * main.tsx so first paint is already styled. The JavaScript core (dropdowns,
 * accordions, modals, offcanvas, tabs, toggles, sticky, scrollspy) is not
 * needed for first paint: it is loaded after the page settles and then
 * initialises every `uk-*` attribute already in the DOM, and, through its
 * MutationObserver, every one React renders later.
 *
 * Components are declared in JSX with UIkit's attributes, for example
 *   <ul uk-accordion="multiple: true">…</ul>
 * React owns the markup; UIkit only adds state classes (uk-open, uk-active).
 * Never mix the two on one element: a node whose class list React re-renders
 * should not also be toggled by UIkit; toggle its parent or child instead.
 *
 * Only the core build is loaded (about 35 KB gzip). Components outside the
 * core (slider, lightbox, sortable, upload…) are not part of the site.
 */

type UikitApi = { version: string; update: (element?: Element) => void }

declare global {
  interface Window { UIkit?: UikitApi }
}

let started: Promise<UikitApi | undefined> | undefined

/** load the UIkit core once; resolves with the API (undefined during SSR/tests) */
export function startUikit(): Promise<UikitApi | undefined> {
  if (started) return started
  if (typeof window === 'undefined') return (started = Promise.resolve(undefined))
  started = new Promise(resolve => {
    const load = () => {
      import('uikit/dist/js/uikit-core.min.js')
        .then(module => {
          const api = (module as { default?: UikitApi }).default ?? window.UIkit
          if (api && !window.UIkit) window.UIkit = api
          resolve(api)
        })
        .catch(() => resolve(undefined))
    }
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback
    if (document.readyState === 'complete') { if (idle) idle(load, { timeout: 1500 }); else setTimeout(load, 1) }
    else window.addEventListener('load', () => { if (idle) idle(load, { timeout: 1500 }); else setTimeout(load, 1) }, { once: true })
  })
  return started
}
