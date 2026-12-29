import { isLocale, pickRecord, type AppLocale } from '../i18n/locales'
import { EDITORIAL_ROUTES } from '../cms/editorialRoutes'
import { PAGE_NAMES, VERBATIM, type TitledView } from './pageNames'

/* One structure for every browser-tab title:

     [⏸ ]<symbol> <price> · <item> · <page name> | <brand>

   <symbol> <price>  the open market, on trading and chart pages only
   <item>            what the page is about, on per-item pages (a lesson, a tool)
   <page name>       pageNames.ts, in the page language
   <brand>           Openfund, or the product inside a terminal            */

export const BRAND = 'Openfund'
const PRODUCT_BRAND: Record<string, string> = { prop: 'Openfund Prop', perpetual: 'Openfund Perpetual' }
/** pages whose title leads with the open market and its price */
export const LIVE_VIEWS: readonly TitledView[] = ['trade', 'terminal-openchart', 'openchart']

export type Quote = { symbol: string; price: string | null; live: boolean }
export type TitleDetail = {
  /** the thing a per-item page shows: lesson, tool, proposal, search words */
  item?: string
  /** a complete title published by an editor (Directus SEO title) */
  published?: string
}
export type TitleRoute = { view: TitledView | null; brand: string }

const matches = (pattern: string, segments: string[]) => {
  const parts = pattern.split('/')
  return parts.length === segments.length && parts.every((part, i) => part.startsWith(':') || part === segments[i])
}

/** address → page name key and brand; `view` is null on a redirect or unknown address */
export function titleRoute(pathname: string): TitleRoute {
  const segments = pathname.split('/').filter(Boolean)
  if (isLocale(segments[0])) segments.shift()
  const product = Object.hasOwn(PRODUCT_BRAND, segments[0] ?? '') ? PRODUCT_BRAND[segments[0]] : undefined
  const route = product
    ? EDITORIAL_ROUTES.find(r => !r.path.includes('/') && r.path !== '*' && r.path === segments[1] && segments.length === 2)
    : EDITORIAL_ROUTES.find(r => r.path.startsWith('/:locale/') && matches(r.path.slice('/:locale/'.length), segments))
  const view = route && Object.hasOwn(PAGE_NAMES, route.view) ? route.view as TitledView : null
  return { view, brand: product || BRAND }
}

const clean = (value: string | undefined) => (value || '').replace(/\s+/g, ' ').trim()

/** the title without the live market */
export function pageTitle({ view, brand }: TitleRoute, locale: AppLocale, detail: TitleDetail = {}): string {
  const published = clean(detail.published)
  if (published) return published
  if (!view) return brand
  const name = pickRecord(locale, PAGE_NAMES[view])
  if (VERBATIM.includes(view)) return name
  const item = clean(detail.item)
  return `${item && item !== name ? `${item} · ` : ''}${name} | ${brand}`
}

/** the market first, so a narrow tab still shows it; a price that has stopped
 *  updating (closed market, lost connection) is marked, never shown as live */
export function withQuote(title: string, quote: Quote | null): string {
  if (!quote) return title
  return `${quote.price && !quote.live ? '⏸ ' : ''}${quote.symbol}${quote.price ? ` ${quote.price}` : ''} · ${title}`
}
