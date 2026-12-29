import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import type { AppLocale } from '../i18n/locales'
import { LIVE_VIEWS, pageTitle, titleRoute, withQuote, type Quote, type TitleDetail } from './pageTitles'

/* The only writer of document.title. The address decides the title on every
   navigation (AppFrame), so a page that adds nothing still gets its own; a
   page adds an item name or an open market with the hooks below. Details are
   tied to the address that set them and never leak into the next page. */

const QUOTE_INTERVAL_MS = 1000
type Route = { pathname: string; locale: AppLocale }

let route: Route | null = null
let failed = false
let detail: { pathname: string; value: TitleDetail } | null = null
let quote: { owner: object; value: Quote } | null = null
let paintedAt = 0
let timer: ReturnType<typeof setTimeout> | undefined

function paint() {
  clearTimeout(timer); timer = undefined
  if (!route) return
  const target = titleRoute(route.pathname)
  if (failed) target.view = 'load-error'
  const own = !failed && detail?.pathname === route.pathname ? detail.value : undefined
  const base = pageTitle(target, route.locale, own)
  const live = target.view && LIVE_VIEWS.includes(target.view) ? quote?.value ?? null : null
  const title = withQuote(base, live)
  if (document.title !== title) document.title = title
  /* link previews name the page, not the price of the moment */
  const og = document.head.querySelector<HTMLMetaElement>('meta[property="og:title"]')
  if (og && og.content !== base) og.content = base
  paintedAt = Date.now()
}

/** AppFrame: the address or its language changed, or published copy arrived */
export function setTitleRoute(pathname: string, locale: AppLocale) {
  route = { pathname, locale }
  paint()
}

/** the page crashed: its error screen stays until a reload, and so does this title */
export function setTitleFailed(pathname: string, locale: AppLocale) {
  failed = true
  setTitleRoute(pathname, locale)
}

/** what this page shows (an item name or an editor's published title) */
export function usePageTitle({ item, published }: TitleDetail) {
  const { pathname } = useLocation()
  useEffect(() => {
    if (!item && !published) return
    const mine = { pathname, value: { item, published } }
    detail = mine
    paint()
    return () => { if (detail === mine) { detail = null; paint() } }
  }, [pathname, item, published])
}

const isQuote = (q: unknown): q is Quote => {
  const v = q as Quote | null
  return !!v && typeof v.symbol === 'string' && /^[\w.:/-]{1,40}$/.test(v.symbol)
    && (v.price === null || (typeof v.price === 'string' && v.price.length <= 24)) && typeof v.live === 'boolean'
}

/** A new symbol shows at once; prices at most once per second. The first tick
 *  after the interval paints directly, without a timer: browsers slow the
 *  timers of a background tab, where this title matters most. */
export function setQuote(owner: object, value: Quote | null) {
  const before = quote
  if (value) quote = { owner, value }
  else if (before?.owner === owner) quote = null
  else return
  const moved = before?.value.symbol !== value?.symbol || !before?.value.price
  const wait = QUOTE_INTERVAL_MS - (Date.now() - paintedAt)
  if (moved || wait <= 0) paint()
  else timer ??= setTimeout(paint, wait)
}

type QuoteHost = Window & { __ofLiveQuote?: (quote: unknown) => void }

/** The trading terminal and Open Chart run in same-origin documents that own
 *  the open market; they report it here through parent.__ofLiveQuote. */
export function useLiveQuoteTitle() {
  const owner = useRef({})
  useEffect(() => {
    const host = window as QuoteHost, mine = owner.current
    const receive = (q: unknown) => { if (isQuote(q)) setQuote(mine, { symbol: q.symbol, price: q.price, live: q.live }) }
    host.__ofLiveQuote = receive
    return () => {
      if (host.__ofLiveQuote === receive) delete host.__ofLiveQuote
      setQuote(mine, null)
    }
  }, [])
}
