import brandbookUrl from '../../../../../brand/brandbook/Openfund-brandbook.zip?url'
import type { CmsNavItem, CmsFooterLink } from '../../cms/client'
import { labels, text } from './content'
import { pickRecord, type AppLocale } from '../../i18n/locales'
import { MEGA_BANNERS, MEGA_BANNER_STACK, MEGA_DESCRIPTIONS, MEGA_ICONS, MEGA_PLATFORMS, MEGA_PLATFORM_COPY, RESOURCE_SECTIONS, megaBannerArt, megaIconNode, type MegaBannerKind } from '../navigation/megaMenu'
import { PREMIUM_LEAGUE_START, daysUntil } from '../tournament/schedule'
import { openLabDrop } from '../labs/labsStatus'
import { intlLocale, pickFormat } from '../../i18n/locales'
import { OPEN_BOT_URL, OPENFUND_PRODUCTS, apiOrigin, currentBuild, loadDeployedBuild, paintBuildStamps, productCopy, productHref, productMark } from '../navigation/products'
type Locale = AppLocale

const primary = ['markets', 'news', 'rulebook'] as const
/** Trading challenges dropdown: compare, buy, migrate, the tournament and the rules.
 *  `challenges` is the comparison page (the former primary link). */
const challengeGroup = ['challenges', 'checkout', 'trading-objectives', 'labs', 'migrate', 'tournament', 'airdrop', 'rulebook'] as const
/** Economy dropdown: governance, the consolidated Ambassador (IB) page and
 *  Referral & Rewards (formerly "Growth Partner" under Resources; same /referral page). */
const economy = ['governance', 'council-nft', 'ambassador', 'transparency', 'revenue-model', 'live-market-access', 'referral'] as const
const resources = ['faq', 'learn', 'tools', 'apps', 'roadmap', 'developers', 'certificate-verification', 'about', 'contact', 'bug-bounty', 'smart-contracts', 'status'] as const
/** footer columns (headings and destinations); the order follows the menu */
const FOOTER_COLUMNS: ReadonlyArray<readonly [string, { fa: string; en: string }, readonly string[]]> = [
  ['challenges', text('Trading challenges', 'چلنج‌های معاملاتی'), [...challengeGroup, 'campaign']],
  ['markets', text('Markets and economy', 'بازارها و اقتصاد'), [...primary, ...economy]],
  ['resources', text('Resources', 'منابع'), [...resources.filter(r => !['about', 'contact', 'status'].includes(r)), 'glossary']],
  ['company', text('Openfund', 'اوپن‌فاند'), ['about', 'contact', 'status', 'terms', 'privacy']],
]
/** Website-owned labels that win over a stale CMS navigation/footer label. */
const FIXED_LABELS = new Set(['referral'])
/** footer "Openfund documents" entries */
const documentLabels = { whitepaper: text('Read the whitepaper', 'مطالعهٔ وایت‌پیپر') }
/** Retired public destinations (the Team section was removed); a stale CMS
 *  footer row naming one is skipped instead of producing a dead link. */
const RETIRED_DESTINATIONS = new Set(['team', 'team-section'])
const navigationLabels = { ...labels, glossary: text('Glossary', 'واژه‌نامه'),
  campaign: text('Why Openfund challenges', 'چرا چلنج‌های اوپن‌فاند'),
  migrate: text('Migration to Openfund', 'مهاجرت به اوپن‌فاند'), tournament: text('Openfund Premium League', 'لیگ برتر اوپن‌فاند'), labs: text('Openfund Labs', 'آزمایشگاه اوپن‌فاند') }
/** tile titles inside the Challenges group (the header keeps the page names) */
const challengeTileLabels: Record<string, { en: string; fa: string }> = {
  challenges: text('Compare challenges', 'مقایسهٔ چلنج‌ها'),
  checkout: text('Buy a challenge', 'خرید چلنج'),
  'trading-objectives': text('Trading objectives', 'اهداف معاملاتی'),
  labs: text('Openfund Labs', 'آزمایشگاه اوپن‌فاند'),
  migrate: text('Migration to Openfund', 'مهاجرت به اوپن‌فاند'),
  tournament: text('Openfund Premium League', 'لیگ برتر اوپن‌فاند'),
  airdrop: text('Airdrop', 'ایردراپ'),
  rulebook: text('Trading rules', 'قوانین معاملاتی'),
}
const tileIcons: Record<string, string> = { challenges: 'compare' }

/* Product menus (owner request 2026-12-13): on a product's own pages the
   first menu belongs to that product; Markets, News, Economy and Resources
   stay the same everywhere. Anywhere else (Prop and the shared pages) the
   first menu is Trading challenges. */
export type ProductMenuId = 'bots' | 'charts' | 'trade'
const PRODUCT_PATHS: Record<ProductMenuId, readonly string[]> = { bots: ['bots', 'open-bot'], charts: ['charts', 'openchart'], trade: ['trade', 'apps'] }
export function productMenuFor(pathname: string): ProductMenuId | null {
  const segment = pathname.split('/')[2] || ''
  return (Object.keys(PRODUCT_PATHS) as ProductMenuId[]).find(id => PRODUCT_PATHS[id].includes(segment)) ?? null
}
/* each product menu: six tiles in two columns beside the product's featured
   banner, like the Trading challenges menu (owner request 2026-12-14) */
const shortAnswers = (id: string) => [`${id}#faq`, text('Short answers', 'پاسخ‌های کوتاه'), 'faq', text('Short answers to common questions.', 'پاسخ کوتاه به پرسش‌های رایج.')] as const
const PRODUCT_MENUS: Record<ProductMenuId, { label: { en: string; fa: string }; links: ReadonlyArray<readonly [string, { en: string; fa: string }, string, { en: string; fa: string }]> }> = {
  bots: { label: text('Open Bot', 'اوپن بات'), links: [
    ['bots', text('Open Bot overview', 'معرفی اوپن بات'), 'bots', text('What Open Bot does and who it is for.', 'اوپن بات چه می‌کند و برای چه کسی است.')],
    ['bots#editions', text('Alert sources', 'منابع هشدار'), 'live-market-access', text('TradingView, the Openfund chart and indicator rules.', 'TradingView، نمودار اوپن‌فاند و قانون‌های اندیکاتور.')],
    ['bots#how', text('How it works', 'چطور کار می‌کند'), 'roadmap', text('Sign in, connect an exchange, arm routing.', 'ورود، اتصال صرافی، فعال‌سازی مسیریابی.')],
    shortAnswers('bots'),
    ['charts', text('Open Chart', 'اوپن چارت'), 'chart', text('The chart behind your alerts.', 'نموداری که هشدارهایت از آن می‌آید.')],
    ['learn', text('Learn', 'آموزش'), 'learn', text('Learning paths and lessons.', 'مسیرهای یادگیری و درس‌ها.')],
  ] },
  charts: { label: text('Open Chart', 'اوپن چارت'), links: [
    ['charts', text('Open Chart overview', 'معرفی اوپن چارت'), 'charts', text('Free charts for every market, no sign-up.', 'نمودار رایگان برای همهٔ بازارها، بدون ثبت‌نام.')],
    ['charts#editions', text('Ways to chart', 'راه‌های استفاده'), 'compare', text('Browser, terminal or desktop.', 'مرورگر، ترمینال یا دسکتاپ.')],
    shortAnswers('charts'),
    ['tools', text('Tools', 'ابزارها'), 'tools', text('Calculators for size, risk and analysis.', 'ماشین‌حساب‌های اندازه، ریسک و تحلیل.')],
    ['trade', text('Open Trade', 'اوپن ترید'), 'trade', text('The trading window built around the chart.', 'پنجرهٔ معاملاتی‌ای که حول چارت ساخته شده است.')],
    ['bots', text('Open Bot', 'اوپن بات'), 'bots', text('Turn chart alerts into orders.', 'هشدارهای نمودار را به سفارش تبدیل کن.')],
  ] },
  trade: { label: text('Open Trade', 'اوپن ترید'), links: [
    ['trade', text('Open Trade overview', 'معرفی اوپن ترید'), 'trade', text('The trading window built around the chart.', 'پنجرهٔ معاملاتی‌ای که حول چارت ساخته شده است.')],
    ['trade#editions', text('Web or desktop', 'وب یا دسکتاپ'), 'compare', text('Two workspaces, one set of accounts.', 'دو فضای کار، یک مجموعه حساب.')],
    ['prop/trade', text('Web Terminal', 'ترمینال وب'), 'dashboard', text('The complete workspace in your browser.', 'محیط کامل در مرورگرت.')],
    shortAnswers('trade'),
    ['charts', text('Open Chart', 'اوپن چارت'), 'chart', text('Free charts for every market.', 'نمودار رایگان برای همهٔ بازارها.')],
    ['bots', text('Open Bot', 'اوپن بات'), 'bots', text('Turn chart alerts into orders.', 'هشدارهای نمودار را به سفارش تبدیل کن.')],
  ] },
}
const newBadge = text('New', 'جدید')
const hotBadge = text('Hot', 'داغ')
/** the open Labs drop's badge (labsStatus.ts; none until a drop is open) */
const labBadge = (locale: Locale, n: number) => pickFormat(locale, 'دراپ ${n}', 'Drop #${n}', { n: new Intl.NumberFormat(intlLocale(locale)).format(n) })

export function navigationHref(route: string, locale: Locale): string {
  if (route === 'accounts-section') return `/${locale}/challenges?section=accounts`
  if (route === 'faq-section') return `/${locale}/faq`
  if (route === 'glossary') return `/${locale}/learn/glossary`
  /* the sales landing and the whitepaper are Persian and English publications */
  if (route === 'campaign' || route === 'whitepaper') return `/${locale === 'fa' ? 'fa' : 'en'}/${route}`
  if (route === 'github') return 'https://github.com/algomanlife/openfund'
  if (route === 'open-bot-app') return OPEN_BOT_URL
  return `/${locale}/${route}`
}

export interface NavigationLink { route: string; href: string; label: string; current: boolean; activeSection: boolean; description: string; icon: string; badge?: string; badgeTone?: 'hot' | 'new'; countdown?: string }
export interface NavigationSection { id: string; label: string; links: NavigationLink[] }
/** one platform badge under the desktop banner: a link to its /apps card, or dimmed "coming soon" */
export interface NavigationPlatform { id: string; name: string; glyph: string; href: string | null; label: string }
export interface NavigationBanner { kind: MegaBannerKind; href: string; title: string; body: string; cta: string; description: string
  platforms: NavigationPlatform[]; platformsLabel: string; soon: string }
export interface NavigationGroup { id: string; label: string; links: NavigationLink[]; current: boolean; sections: NavigationSection[]; banner: NavigationBanner | null; banners: NavigationBanner[] }
/** `home`: the Openfund gateway (/:locale/home), first in every menu */
export interface NavigationModel { home: NavigationLink; primary: NavigationLink[]; groups: NavigationGroup[] }

/** One source for the website's primary destinations and dropdown groups:
 *  the desktop header and the off-canvas drawer render the same model. */
export function navigationModel(locale: Locale, pathname: string, navItems: CmsNavItem[] | null, now = Date.now()): NavigationModel {
  const cmsLabels = new Map(navItems?.map(item => [item.route as string, item.label]))
  const cmsItems = new Map(navItems?.map(item => [item.route as string, item]))
  const link = (route: string, cmsLabel?: { fa: string; en: string }): NavigationLink => {
    const label = (!FIXED_LABELS.has(route) && (cmsLabel || cmsLabels.get(route))) || navigationLabels[route as keyof typeof navigationLabels]
    const section = route === 'glossary' ? 'learn/glossary' : route
    const current = pathname === `/${locale}/${section}`
    const cms = cmsItems.get(route)
    const description = cms?.description || MEGA_DESCRIPTIONS[route]
    const icon = cms?.icon && MEGA_ICONS[cms.icon] ? cms.icon : route
    return { route, href: navigationHref(route, locale), label: pickRecord(locale, label), current, activeSection: !current && pathname.startsWith(`/${locale}/${section}/`),
      description: description ? pickRecord(locale, description) : '', icon }
  }
  const banners = (id: string): NavigationBanner[] => {
    const defs = MEGA_BANNERS[id]
    return (Array.isArray(defs) ? defs : defs ? [defs] : []).map(b => ({ kind: b.kind, href: navigationHref(b.route, locale) + (b.hash || ''), title: pickRecord(locale, b.title),
      body: pickRecord(locale, b.body), cta: pickRecord(locale, b.cta), description: b.description ? pickRecord(locale, b.description) : '',
      platformsLabel: pickRecord(locale, MEGA_PLATFORM_COPY.label), soon: pickRecord(locale, MEGA_PLATFORM_COPY.soon),
      platforms: b.kind !== 'desktop' ? [] : MEGA_PLATFORMS.map(p => ({ id: p.id, name: p.name, glyph: p.glyph,
        href: p.soon ? null : `${navigationHref('apps', locale)}#download-${p.id}`,
        label: p.soon ? `${p.name}, ${pickRecord(locale, MEGA_PLATFORM_COPY.soon)}` : pickFormat(locale, MEGA_PLATFORM_COPY.download.fa, MEGA_PLATFORM_COPY.download.en, { platform: p.name }) })) }))
  }
  const group = (id: string, label: { fa: string; en: string }, links: NavigationLink[], sections?: NavigationSection[]): NavigationGroup =>
    ({ id, label: pickRecord(locale, label), links, current: links.some(item => item.current), sections: sections || [{ id, label: '', links }], banner: banners(id)[0] ?? null, banners: banners(id) })
  const resourceLinks = resources.flatMap(route => route === 'learn' ? [link(route), link('glossary')] : [link(route)])
  const byRoute = new Map(resourceLinks.map(item => [item.route, item]))
  const resourceSections = RESOURCE_SECTIONS.map(section => ({ id: section.id, label: pickRecord(locale, section.label), links: section.routes.flatMap(route => byRoute.get(route) || []) }))
  const challengeLinks = challengeGroup.map(route => {
    const item = { ...link(route, challengeTileLabels[route]), icon: tileIcons[route] || route }
    if (tileIcons[route] && MEGA_DESCRIPTIONS[tileIcons[route]] && !cmsItems.get(route)?.description) item.description = pickRecord(locale, MEGA_DESCRIPTIONS[tileIcons[route]])
    if (route === 'labs' && openLabDrop() != null) item.badge = labBadge(locale, openLabDrop()!)
    if (route === 'airdrop') { item.badge = pickRecord(locale, hotBadge); item.badgeTone = 'hot' }
    if (route === 'tournament') {
      const days = daysUntil(PREMIUM_LEAGUE_START, now)
      item.badge = pickRecord(locale, newBadge); item.badgeTone = 'new'
      if (days !== null) item.countdown = pickFormat(locale, '${days} روز تا شروع', 'Starts in ${days} d', { days: new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(days) })
    }
    return item
  })
  const productMenu = productMenuFor(pathname)
  const productLinks = productMenu ? PRODUCT_MENUS[productMenu].links.map(([route, label, icon, description]) => {
    const href = navigationHref(route, locale)
    const current = !route.includes('#') && href === pathname
    return { route, href, label: pickRecord(locale, label), current, activeSection: false, description: pickRecord(locale, description), icon }
  }) : []
  return {
    home: link('home'),
    /* Trading rules belong to Prop only: the Bot, Chart and Trade pages leave them out (owner request 2026-12-14) */
    primary: primary.filter(route => !productMenu || route !== 'rulebook').map(route => link(route)),
    groups: [
      productMenu ? group(`website-${productMenu}`, PRODUCT_MENUS[productMenu].label, productLinks) : group('website-challenges', labels.challenges, challengeLinks),
      group('website-economy', labels.economy, economy.map(route => link(route))),
      /* the economy group alone marks its trigger active (existing behaviour) */
      { ...group('website-resources', labels.resources, resourceLinks, resourceSections), current: false },
    ],
  }
}

/** the Openfund gateway, where the menu is the four products */
export const isGatewayPath = (pathname: string) => /^\/[^/]+\/home\/?$/.test(pathname)
/* Persian names; every other locale shows the brand name (products.ts) */
const productNavLabelsFa: Record<string, string> = {
  'openfund-prop': 'اوپن‌فاند پراپ', 'open-chart': 'اوپن‌چارت', 'open-trade': 'اوپن‌ترید', 'open-bot': 'اوپن‌بات',
}
/** the gateway menu: one entry per product with its mark, name and destination */
export function productNavItems(locale: Locale) {
  return OPENFUND_PRODUCTS.flatMap(product => {
    const href = productHref(product, locale)
    return href ? [{ id: product.id, href, mark: productMark(product.id), description: pickRecord(locale, product.description),
      label: locale === 'fa' ? productNavLabelsFa[product.id] : product.name, ltr: locale !== 'fa' }] : []
  })
}
export function productNavLinks(locale: Locale): HTMLAnchorElement[] {
  return productNavItems(locale).map(item => {
    const a = document.createElement('a')
    a.href = item.href; a.className = 'nav-product'; a.dataset.product = item.id; a.title = item.description
    const mark = document.createElement('img'); mark.src = item.mark; mark.width = 20; mark.height = 20; mark.alt = ''
    const label = document.createElement('span'); label.textContent = item.label
    if (item.ltr) label.dir = 'ltr'
    a.append(mark, label)
    return a
  })
}

/** Shared navigation only; the legacy page keeps its body and runtime. */
export function renderNavigation(root: ParentNode, locale: Locale, pathname: string, navItems: CmsNavItem[] | null, footerLinks: CmsFooterLink[] | null) {
  const cmsLabels = new Map(navItems?.map(item => [item.route as string, item.label]))
  const anchor = (item: Pick<NavigationLink, 'route' | 'href' | 'label' | 'current' | 'activeSection'>) => {
    const a = document.createElement('a')
    a.href = item.href
    a.textContent = item.label
    if (item.current) a.setAttribute('aria-current', 'page')
    else if (item.activeSection) a.setAttribute('data-active-section', 'true')
    return a
  }
  const link = (route: string, cmsLabel?: { fa: string; en: string }) => {
    const label = (!FIXED_LABELS.has(route) && (cmsLabel || cmsLabels.get(route))) || navigationLabels[route as keyof typeof navigationLabels]
    const section = route === 'glossary' ? 'learn/glossary' : route
    const current = pathname === `/${locale}/${section}`
    return anchor({ route, href: navigationHref(route, locale), label: pickRecord(locale, label), current, activeSection: !current && pathname.startsWith(`/${locale}/${section}/`) })
  }
  const tile = (item: NavigationLink) => {
    const a = anchor(item)
    a.className = 'mega-tile'
    if (/^https?:/.test(item.href)) { a.target = '_blank'; a.rel = 'noopener' }
    a.replaceChildren()
    const icon = document.createElement('span'); icon.className = 'mega-icon'; icon.append(megaIconNode(item.icon))
    const textBox = document.createElement('span'); textBox.className = 'mega-text'
    const title = document.createElement('b'); title.textContent = item.label
    textBox.append(title)
    if (item.badge) { const badge = document.createElement('span'); badge.className = item.badgeTone ? `mega-badge is-${item.badgeTone}` : 'mega-badge'; badge.textContent = item.badge; title.append(' ', badge) }
    if (item.description) { const d = document.createElement('small'); d.textContent = item.description; textBox.append(d) }
    if (item.countdown) { const c = document.createElement('small'); c.className = 'mega-countdown'; c.textContent = item.countdown; textBox.append(c) }
    a.append(icon, textBox)
    return a
  }
  /* the platform row: each desktop badge is its own link; mobile badges are dimmed with no link */
  const platformRow = (b: NavigationBanner) => {
    const list = document.createElement('ul')
    list.className = 'mega-platforms'; list.setAttribute('aria-label', b.platformsLabel)
    for (const p of b.platforms) {
      const li = document.createElement('li')
      const badge = document.createElement(p.href ? 'a' : 'span')
      badge.className = `mega-platform${p.href ? '' : ' is-soon'}`
      if (p.href) (badge as HTMLAnchorElement).href = p.href
      badge.setAttribute('aria-label', p.label)
      if (!p.href) badge.setAttribute('role', 'img')
      const icon = megaIconNode('apps'); icon.querySelector('path')?.setAttribute('d', p.glyph); icon.setAttribute('width', '18'); icon.setAttribute('height', '18')
      const name = document.createElement('span'); name.className = 'mega-platform-name'; name.textContent = p.name; name.setAttribute('dir', 'ltr')
      badge.append(icon, name); li.append(badge); list.append(li)
    }
    const soon = document.createElement('li'); soon.className = 'mega-platform-soon'; soon.setAttribute('aria-hidden', 'true'); soon.textContent = b.soon
    list.append(soon)
    return list
  }
  const bannerCard = (b: NavigationBanner): HTMLElement => {
    if (b.platforms.length) {
      /* a container, not one link: the main link (art and copy) and the badges are siblings */
      const card = document.createElement('div')
      card.className = `mega-banner is-${b.kind} has-platforms`
      const main = document.createElement('a'); main.className = 'mega-banner-main'; main.href = b.href
      const copy = document.createElement('span'); copy.className = 'mega-banner-copy'
      const title = document.createElement('b'); title.textContent = b.title
      const p = document.createElement('small'); p.textContent = b.body
      const cta = document.createElement('em'); cta.textContent = b.cta
      copy.append(title, p, cta)
      main.append(megaBannerArt(b.kind), copy)
      card.append(main, platformRow(b))
      return card
    }
    const a = document.createElement('a')
    a.className = `mega-banner is-${b.kind}`; a.href = b.href
    if (/^https?:/.test(b.href)) { a.target = '_blank'; a.rel = 'noopener' }
    const copy = document.createElement('span'); copy.className = 'mega-banner-copy'
    const title = document.createElement('b'); title.textContent = b.title
    const p = document.createElement('small'); p.textContent = b.body
    const cta = document.createElement('em'); cta.textContent = b.cta
    copy.append(title, p, cta)
    if (b.description) { const d = document.createElement('span'); d.className = 'mega-sr'; d.textContent = b.description; copy.append(d) }
    a.append(megaBannerArt(b.kind), copy)
    return a
  }
  /* one dropdown group (same markup/behaviour as the Resources menu) */
  const dropdownGroup = (item: NavigationGroup) => {
    const group = document.createElement('div')
    group.className = 'nav-account'
    const trigger = document.createElement('button')
    trigger.type = 'button'
    trigger.className = 'resources-toggle'
    trigger.setAttribute('aria-expanded', 'false')
    trigger.setAttribute('aria-controls', item.id)
    if (item.current) trigger.setAttribute('data-active-section', 'true')
    trigger.append(item.label + ' ')
    /* a drawn chevron: the "⌄" glyph sat on the font baseline, above the label's centre */
    const chevron = document.createElement('span')
    chevron.className = 'chevron'; chevron.setAttribute('aria-hidden', 'true')
    chevron.innerHTML = '<svg viewBox="2 3 8 6" width="8" height="6" focusable="false"><path d="M2.8 4.3 6 7.5l3.2-3.2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    trigger.append(chevron)
    /* mega panel: icon tiles (with sub-groups) and a featured banner */
    const dropdown = document.createElement('div')
    dropdown.className = 'nav-dropdown nav-mega'; dropdown.id = item.id
    const heading = document.createElement('span')
    heading.className = 'mega-heading'
    heading.textContent = item.label
    const body = document.createElement('div')
    body.className = 'mega-body'
    const sections = document.createElement('div')
    sections.className = 'mega-sections'
    for (const section of item.sections) {
      const block = document.createElement('section')
      block.className = 'mega-section'
      if (section.label) { const h = document.createElement('h3'); h.textContent = section.label; block.append(h) }
      const tiles = document.createElement('div')
      tiles.className = 'mega-tiles'
      tiles.append(...section.links.map(tile))
      block.append(tiles)
      sections.append(block)
    }
    body.append(sections)
    if (item.banners.length === 1) body.append(bannerCard(item.banners[0]))
    else if (item.banners.length > 1) {
      /* two featured banners sit side by side in a wider banner column (owner
         fix 1), or stack in the usual column (Resources: Open Trade, Open Chart) */
      body.classList.add(MEGA_BANNER_STACK.has(item.id) ? 'has-banner-stack' : 'has-banner-pair')
      const column = document.createElement('div'); column.className = 'mega-banners'; column.append(...item.banners.map(bannerCard)); body.append(column)
    }
    dropdown.append(heading, body)
    group.append(trigger, dropdown)
    return group
  }
  const nav = root.querySelector('#navigation')
  if (nav) {
    // The legacy landing translator must not translate React-localized links again.
    (nav as HTMLElement).dataset.localeOwned = 'react'
    const model = navigationModel(locale, pathname, navItems)
    /* Trading challenges keeps the first position the primary link had */
    const [challenges, ...others] = model.groups
    /* the Openfund gateway leads; Trading challenges keeps the first menu position */
    /* the gateway (/:locale/home) leads to the four Openfund products, so its
       menu is those four destinations instead of the Prop site's menu */
    if (isGatewayPath(pathname)) nav.replaceChildren(...productNavLinks(locale))
    else nav.replaceChildren(anchor(model.home), dropdownGroup(challenges), ...model.primary.map(anchor), ...others.map(dropdownGroup))
  }
  renderProducts(root, locale, pathname)
  const footer = root.querySelector('#footer-links')
  if (footer) {
    (footer as HTMLElement).dataset.localeOwned = 'react'
    /* grouped columns, in the menu's order; a CMS footer row joins the column
       that owns its destination (Resources otherwise), never duplicated */
    const columns = FOOTER_COLUMNS.map(([id, heading, routes]) => ({ id, heading, items: routes.map(route => ({ destination: route as string, label: navigationLabels[route as keyof typeof navigationLabels] as { fa: string; en: string } | undefined })) }))
    for (const item of footerLinks || []) {
      const column = columns.find(c => c.items.some(i => i.destination === item.destination)) ?? columns.find(c => c.id === 'resources')!
      const existing = column.items.find(i => i.destination === item.destination)
      if (existing) existing.label = item.label; else column.items.push({ destination: item.destination, label: item.label })
    }
    const seen = new Set<string>()
    footer.replaceChildren()
    for (const column of columns) {
      const box = document.createElement('div'); box.className = 'of-footer-col'; box.dataset.footerColumn = column.id
      const title = document.createElement('b'); title.textContent = pickRecord(locale, column.heading)
      box.append(title)
      for (const item of column.items) {
        if (RETIRED_DESTINATIONS.has(item.destination)) continue
        const href = navigationHref(item.destination, locale)
        const identity = item.destination === 'accounts-section' ? navigationHref('challenges', locale) : href
        if (seen.has(identity)) continue
        seen.add(identity)
        const a = link(item.destination, item.label)
        if (item.destination === 'github') { a.target = '_blank'; a.rel = 'noopener' }
        box.append(a)
      }
      footer.append(box)
    }
  }
  root.querySelector('a[href$="downloads/Openfund-brandbook.zip"]')?.setAttribute('href', brandbookUrl)
  /* Footer document link: the official Whitepaper (one link, locale-aware, no '/react' prefix) */
  root.querySelectorAll<HTMLAnchorElement>('a[data-doc-link="whitepaper"]').forEach(a => {
    /* the whitepaper is a Persian and English publication */
    a.setAttribute('href', `/${locale === 'fa' ? 'fa' : 'en'}/whitepaper`)
    a.textContent = pickRecord(locale, documentLabels.whitepaper)
    if (pathname === `/${locale === 'fa' ? 'fa' : 'en'}/whitepaper`) a.setAttribute('aria-current', 'page')
    else a.removeAttribute('aria-current')
  })
  root.querySelector('.nav-cta')?.setAttribute('href', `/${locale}/prop/trade`)
}

/* The product switcher beside the logo and the deployed-build stamp under
   the slogan (products.ts). The switcher reuses the dropdown markup, so
   click, hover, keyboard and outside-close behave like the other menus. */
function renderProducts(root: ParentNode, locale: Locale, pathname: string) {
  const brand = root.querySelector<HTMLAnchorElement>('.openfund-header .nav > .brand')
  if (!brand) return
  const wordmark = brand.querySelector('.brand-wordmark')
  if (wordmark && !wordmark.querySelector('[data-build-stamp]')) {
    const stamp = document.createElement('span')
    stamp.className = 'brand-build'
    /* screen readers get the same line, with its link, in the products menu */
    stamp.setAttribute('aria-hidden', 'true')
    wordmark.append(stamp)
  }
  /* localized here; the legacy landing translator must leave it alone */
  wordmark?.querySelector<HTMLElement>('[data-build-stamp], .brand-build')?.setAttribute('data-locale-owned', 'navigation')
  wordmark?.querySelector<HTMLElement>('[data-build-stamp], .brand-build')?.setAttribute('data-build-stamp', locale)
  brand.parentElement?.querySelector(':scope > .product-switcher')?.remove()
  const group = document.createElement('div')
  group.className = 'nav-account product-switcher'
  group.dataset.localeOwned = 'navigation'
  const trigger = document.createElement('button')
  trigger.type = 'button'
  trigger.className = 'resources-toggle product-switcher-toggle uk-icon-button'
  trigger.setAttribute('aria-expanded', 'false')
  trigger.setAttribute('aria-controls', 'openfund-products')
  trigger.setAttribute('aria-label', pickRecord(locale, productCopy.menu))
  /* drawn icons, not text glyphs: a "⌄" glyph sits on the font baseline and
     lands off-centre in the round button (and differs between Ubuntu and
     Dastkhat). A 2×2 launcher grid says "product family"; the accent cell turns when open. */
  const svg = (cls: string, body: string) => `<svg class="${cls}" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">${body}</svg>`
  trigger.innerHTML = svg('product-switcher-grid', '<rect x="2" y="2" width="5" height="5" rx="1.6"/><rect x="9" y="2" width="5" height="5" rx="1.6"/><rect x="2" y="9" width="5" height="5" rx="1.6"/><rect class="is-accent" x="9" y="9" width="5" height="5" rx="2.5"/>')
  const panel = document.createElement('div')
  panel.className = 'nav-dropdown product-menu'; panel.id = 'openfund-products'
  const heading = document.createElement('span'); heading.className = 'product-menu-heading'; heading.textContent = pickRecord(locale, productCopy.menu)
  panel.append(heading)
  for (const product of OPENFUND_PRODUCTS) {
    const href = productHref(product, locale)
    const item = document.createElement(href ? 'a' : 'span')
    item.className = href ? 'product-item' : 'product-item is-soon'
    if (href) {
      (item as HTMLAnchorElement).href = href
      if (pathname === href) item.setAttribute('aria-current', 'page')
    }
    const mark = document.createElement('img'); mark.src = productMark(product.id); mark.width = 34; mark.height = 34; mark.alt = ''
    const copy = document.createElement('span'); copy.className = 'product-copy'
    const name = document.createElement('b'); name.textContent = product.name; name.dir = 'ltr'
    if (!href) { const soon = document.createElement('em'); soon.textContent = pickRecord(locale, productCopy.soon); name.append(' ', soon) }
    const description = document.createElement('small'); description.textContent = pickRecord(locale, product.description)
    copy.append(name, description)
    item.append(mark, copy)
    panel.append(item)
  }
  /* the build line also lives in the menu: the slogan and stamp hide on phones */
  const build = document.createElement('a')
  build.className = 'product-build'; build.target = '_blank'; build.rel = 'noopener'; build.dir = 'ltr'
  build.setAttribute('data-build-stamp', locale)
  panel.append(build)
  group.append(trigger, panel)
  brand.after(group)
  paintBuildStamps(root, currentBuild())
}

/* a soft scrim under the open mega panel (desktop) */
function syncScrim(root: ParentNode) {
  document.documentElement.classList.toggle('mega-open', !!root.querySelector('.nav-account.resources-open .nav-mega'))
}
/* centre the wide panel in the viewport from measured geometry: its containing
   block differs between shells, so a CSS percentage would not be centred */
function placePanel(group: Element) {
  const panel = group.querySelector<HTMLElement>('.nav-mega')
  if (!panel || group.closest('.openfund-header')?.classList.contains('nav-overflow')) return
  const width = Math.min(1040, document.documentElement.clientWidth - 32)
  const parent = (panel.offsetParent as HTMLElement | null) ?? group.closest<HTMLElement>('.nav-account')
  const base = parent?.getBoundingClientRect().left || 0
  panel.style.width = `${width}px`
  panel.style.left = `${(document.documentElement.clientWidth - width) / 2 - base}px`
  panel.style.right = 'auto'
}
function openGroup(root: ParentNode, group: Element) {
  root.querySelectorAll('.nav-account.resources-open').forEach(other => { if (other !== group) { other.classList.remove('resources-open'); other.querySelector('.resources-toggle')?.setAttribute('aria-expanded', 'false') } })
  /* measure once the panel is displayed: a hidden panel has no offsetParent,
     which shifted it right of the header on wide screens */
  group.classList.add('resources-open')
  placePanel(group)
  group.querySelector('.resources-toggle')?.setAttribute('aria-expanded', 'true')
  syncScrim(root)
}
/** close every open mega-menu panel (route changes call this too) */
export function closeNavigation(root: ParentNode) { closeDisclosures(root) }
function closeDisclosures(root: ParentNode) {
  root.querySelectorAll('.resources-toggle[aria-expanded="true"]').forEach(button => {
    button.setAttribute('aria-expanded', 'false')
    button.parentElement?.classList.remove('resources-open')
  })
  syncScrim(root)
}

export function navigationClick(event: MouseEvent, root: ParentNode): boolean {
  const trigger = (event.target as Element)?.closest<HTMLButtonElement>('.resources-toggle')
  const open = trigger?.getAttribute('aria-expanded') === 'false'
  closeDisclosures(root)
  if (!trigger) return false
  if (open && trigger.parentElement) openGroup(root, trigger.parentElement)
  return true
}

export function navigationKeyDown(event: KeyboardEvent, root: ParentNode): boolean {
  const target = event.target as HTMLElement
  const group = target.closest('.nav-account')
  const trigger = group?.querySelector<HTMLButtonElement>('.resources-toggle')
  if (!group || !trigger) return false
  const links = Array.from(group.querySelectorAll<HTMLAnchorElement>('.nav-dropdown a'))
  if (event.key === 'Escape') {
    event.preventDefault(); event.stopPropagation()
    trigger.setAttribute('aria-expanded', 'false'); group.classList.remove('resources-open'); syncScrim(root); trigger.focus()
    return true
  }
  if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
    event.preventDefault()
    openGroup(root, group)
    const index = links.indexOf(target as HTMLAnchorElement)
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? links.length - 1 : event.key === 'ArrowDown' ? (index + 1) % links.length : (index <= 0 ? links.length : index) - 1
    links[next]?.focus()
    return true
  }
  return false
}

export function bindNavigation(root: ParentNode) {
  /* the commit the server was deployed from replaces the bundle's own */
  let bound = true
  void loadDeployedBuild(apiOrigin()).then(build => { if (bound) paintBuildStamps(root, build) })
  const outside = (event: Event) => {
    if (!(event.target as Element)?.closest('.nav-account')) closeDisclosures(root)
  }
  const leave = (event: Event) => {
    const focus = event as FocusEvent
    const group = (focus.target as Element)?.closest('.nav-account')
    if (group && !group.contains(focus.relatedTarget as Node | null)) closeDisclosures(root)
  }
  /* hover-open with a short intent delay on fine pointers; touch keeps click/tap */
  const view = document.defaultView
  const fine = view?.matchMedia ? view.matchMedia('(hover: hover) and (pointer: fine)') : null
  let openTimer: ReturnType<typeof setTimeout> | undefined, closeTimer: ReturnType<typeof setTimeout> | undefined
  const over = (event: Event) => {
    if (!fine?.matches) return
    const group = (event.target as Element)?.closest?.('.openfund-header:not(.nav-overflow) .nav-account')
    clearTimeout(closeTimer)
    if (!group || group.classList.contains('resources-open')) return
    clearTimeout(openTimer)
    openTimer = setTimeout(() => openGroup(root, group), 140)
  }
  const out = (event: Event) => {
    if (!fine?.matches) return
    const pointer = event as PointerEvent
    const group = (pointer.target as Element)?.closest?.('.nav-account')
    if (!group || group.contains(pointer.relatedTarget as Node | null)) return
    clearTimeout(openTimer)
    closeTimer = setTimeout(() => { if (!group.matches(':focus-within')) closeDisclosures(root) }, 240)
  }
  const resize = () => closeDisclosures(root)
  /* Escape closes an open panel wherever focus is (also after a hover-open);
     focus returns to the trigger only when it was inside the menu */
  const escape = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || event.defaultPrevented) return
    const open = root.querySelector('.nav-account.resources-open')
    if (!open) return
    const inside = open.contains(document.activeElement)
    closeDisclosures(root)
    if (inside) open.querySelector<HTMLButtonElement>('.resources-toggle')?.focus()
  }
  view?.addEventListener('resize', resize)
  document.addEventListener('keydown', escape)
  document.addEventListener('pointerdown', outside)
  root.addEventListener('focusout', leave)
  root.addEventListener('pointerover', over)
  root.addEventListener('pointerout', out)
  return () => {
    document.removeEventListener('pointerdown', outside)
    document.removeEventListener('keydown', escape)
    root.removeEventListener('focusout', leave)
    root.removeEventListener('pointerover', over)
    root.removeEventListener('pointerout', out)
    view?.removeEventListener('resize', resize)
    clearTimeout(openTimer); clearTimeout(closeTimer)
    bound = false
    document.documentElement.classList.remove('mega-open')
  }
}

/** Width-aware header: when the navigation labels plus the header actions do
 *  not fit on one row (long locales such as Russian, or a narrow window), the
 *  header switches to its existing menu button instead of letting labels clip
 *  or overlap. Measured from real rendered widths, never from a breakpoint
 *  that assumes English label lengths. Returns a cleanup function. */
export function fitNavigation(root: ParentNode): () => void {
  const header = root.querySelector<HTMLElement>('.openfund-header')
  const nav = header?.querySelector<HTMLElement>('.nav')
  const links = header?.querySelector<HTMLElement>('#navigation')
  const actions = header?.querySelector<HTMLElement>('.nav-actions')
  if (!header || !nav || !links || !actions) return () => {}
  let frame = 0
  const measure = () => {
    frame = 0
    header.classList.remove('nav-snug', 'nav-overflow', 'nav-tight', 'nav-products-off', 'nav-tighter')
    /* Sum the in-flow items (scrollWidth would also count the hidden,
       absolutely positioned dropdown panels and report false overflow). */
    const needed = (row: HTMLElement) => {
      const items = [...row.children].filter(el => {
        const style = getComputedStyle(el)
        return style.display !== 'none' && style.position !== 'absolute' && style.position !== 'fixed'
      })
      const gap = parseFloat(getComputedStyle(row).columnGap) || 0
      /* negative margins (the product switcher tucked against the logo) give space back */
      const pull = (el: Element) => { const s = getComputedStyle(el); return Math.min(0, parseFloat(s.marginInlineStart) || 0) + Math.min(0, parseFloat(s.marginInlineEnd) || 0) }
      return items.reduce((sum, el) => sum + el.getBoundingClientRect().width + pull(el), 0) + gap * Math.max(0, items.length - 1)
    }
    const rowFits = () => needed(nav) <= nav.clientWidth - parseFloat(getComputedStyle(nav).paddingInlineStart) - parseFloat(getComputedStyle(nav).paddingInlineEnd) + 1
    /* links hidden by a narrow-screen stylesheet count as compact too, so
       there is one compact mode instead of breakpoint and measured variants */
    const fits = () => getComputedStyle(links).display !== 'none'
      && needed(links) <= links.getBoundingClientRect().width + 1
      && needed(actions) <= actions.getBoundingClientRect().width + 1
      && rowFits()
    if (fits()) return
    /* snug: one notch tighter spacing and a narrower day/night switch keep the
       full desktop row at 1366-1440 px and for longer locales, so a few pixels
       of font metrics do not decide between the row and the drawer (#516) */
    header.classList.add('nav-snug')
    if (fits()) return
    header.classList.remove('nav-snug')
    /* compact: links move to the drawer; if the single row still does not
       fit, the drawer also takes the terminal entry, then language/theme */
    header.classList.add('nav-overflow')
    if (!rowFits()) header.classList.add('nav-tight')
    /* the product switcher steps out before language and theme; the drawer
       lists Open Bot and Open Trade under Product */
    if (!rowFits()) header.classList.add('nav-products-off')
    if (!rowFits()) header.classList.add('nav-tighter')
  }
  const schedule = () => { if (!frame) frame = requestAnimationFrame(measure) }
  const resize = new ResizeObserver(schedule)
  resize.observe(nav)
  const content = new MutationObserver(schedule)
  content.observe(links, { childList: true, subtree: true, characterData: true })
  content.observe(actions, { childList: true, subtree: true })
  void document.fonts?.ready.then(schedule)
  schedule()
  return () => { cancelAnimationFrame(frame); resize.disconnect(); content.disconnect() }
}

/** Add or remove the Labs badge on tiles already in the DOM (the drop status
 *  arrives after the header has rendered). */
export function patchLabsBadge(root: ParentNode, locale: Locale) {
  const n = openLabDrop()
  root.querySelectorAll<HTMLAnchorElement>(`a.mega-tile[href="/${locale}/labs"]`).forEach(a => {
    const title = a.querySelector('.mega-text > b')
    if (!title) return
    title.querySelector('.mega-badge')?.remove()
    if (n != null) { const badge = document.createElement('span'); badge.className = 'mega-badge'; badge.textContent = labBadge(locale, n); title.append(' ', badge) }
  })
}
