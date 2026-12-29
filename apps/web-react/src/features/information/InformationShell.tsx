import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useSiteMotion } from '../../styles/useSiteMotion'
import { createPortal } from 'react-dom'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import landingTemplate from '../../pages/landing-body.html?raw'
import { withBrandWordmark } from '../../brand/wordmark'
import translationsJson from '../../../public/translations.json?raw'
import { fetchCmsTranslations, fetchCmsNavigation, fetchCmsFooterLinks, type CmsNavItem, type CmsFooterLink } from '../../cms/client'
import { RainbowConnect } from '../../wallet/RainbowConnect'
import { labels, type Locale, type InfoPage } from './content'
import './information.css'
import '../navigation/products.css'
import TelegramCommunity from '../community/TelegramCommunity'
import AlienBannerSlot from '../footer/AlienBannerSlot'
import SiteNavDrawer from '../navigation/SiteNavDrawer'
import { bindNavigation, closeNavigation, fitNavigation, renderNavigation, navigationClick, navigationKeyDown, patchLabsBadge } from './navigation'
import { loadLabsStatus, onLabsStatus } from '../labs/labsStatus'
import { chooseTheme, currentTheme, decorateThemeToggle } from '../../theme'
import LanguageSelect from '../../i18n/LanguageSelect'
import UntranslatedNotice from '../../i18n/UntranslatedNotice'
import { legacyStylesheet } from '../../config/legacyAssets'
import AnnouncementBar from '../campaigns/AnnouncementBar'
import PromoModal from '../campaigns/PromoModal'
import BitpinTicker from '../ticker/BitpinTicker'
import { dirOf, isLocale, normalizeLocale, pick, pickRecord, switchLocalePath, type AppLocale } from '../../i18n/locales'
import { usePageTitle } from '../../titles/documentTitle'
import CapabilityStatus from '../../ui/CapabilityStatus'
import { PAGE_CAPABILITIES } from '../../data/capabilityStatus'

const landingBody = withBrandWordmark(landingTemplate)
const header = landingBody.match(/<header\b[^>]*>[\s\S]*?<\/header>/)![0]
const footer = landingBody.match(/<footer[\s\S]*?<\/footer>/)![0]
const base = import.meta.env.BASE_URL
const fallbackTranslations: Record<string, string> = {
  ...JSON.parse(translationsJson),
  'ناوبری اصلی': 'Main navigation',
  'خانه اوپن‌فاند': 'Openfund home',
  'دریافت برندبوک': 'Download brandbook',
  'بازگشت به بالا': 'Back to top',
  'قلب تپنده': 'Beating heart',
  'Gains Network — منبع قیمت Open Oracle و دادهٔ بازار': 'Gains Network — Open Oracle price source and market data',
  'Hyperliquid — منبع قیمت Open Oracle': 'Hyperliquid — Open Oracle price source',
  'GMX — منبع قیمت Open Oracle': 'GMX — Open Oracle price source',
  'dYdX — منبع قیمت Open Oracle': 'dYdX — Open Oracle price source',
  'Lighter — منبع قیمت Open Oracle': 'Lighter — Open Oracle price source',
  'Vela by LuxAlgo — موتور چارت': 'Vela by LuxAlgo — chart engine',
}

/** Reuses the landing's source markup and public translation pipeline, without
 * loading its page-wide legacy scripts into React-owned editorial content.
 *  Exported so gateway-style pages (Home) can mount the shared header alone. */
export function Chrome({ locale, part, nav = true }: { locale: AppLocale; part: 'header' | 'footer'; nav?: boolean }) {
  const [dictionary, setDictionary] = useState<Record<string, string>>(fallbackTranslations)
  const [faDictionary, setFaDictionary] = useState<Record<string, string>>({})
  const [communityHost, setCommunityHost] = useState<HTMLElement | null>(null)
  const [alienHost, setAlienHost] = useState<HTMLElement | null>(null)
  const [walletHost, setWalletHost] = useState<HTMLElement | null>(null)
  const [languageHost, setLanguageHost] = useState<HTMLElement | null>(null)
  const [navItems, setNavItems] = useState<CmsNavItem[] | null>(null)
  const [footerLinks, setFooterLinks] = useState<CmsFooterLink[] | null>(null)
  const host = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const location = useLocation()
  useEffect(() => {
    let active = true
    void fetchCmsTranslations().then(cms => {
      if (active && cms) {
        setDictionary({ ...fallbackTranslations, ...cms?.landing })
        setFaDictionary(cms?.landingFa || {})
      }
    })
    if (part === 'header') void fetchCmsNavigation().then(items => { if (active) setNavItems(items) })
    if (part === 'footer') void fetchCmsFooterLinks().then(links => { if (active) setFooterLinks(links) })
    return () => { active = false }
  }, [part])
  const markup = useMemo(() => {
    const template = document.createElement('template')
    template.innerHTML = part === 'header' ? header : footer
    /* fa: CMS Persian overrides; en: the fa→en dictionary; added locales
       translate the English text, falling back to English */
    const translate = (source: string) => {
      const key = source.trim(), en = dictionary[key]
      const value = locale === 'fa' ? faDictionary[key] : en && (locale === 'en' ? en : pick(locale, key, en))
      return value ? source.replace(key, value) : source
    }
    const walker = document.createTreeWalker(template.content, NodeFilter.SHOW_TEXT)
    let node: Node | null
    while ((node = walker.nextNode())) node.nodeValue = translate(node.nodeValue || '')
    template.content.querySelectorAll<HTMLElement>('*').forEach(el => {
      for (const attr of ['aria-label', 'title', 'alt']) {
        if (el.hasAttribute(attr)) el.setAttribute(attr, translate(el.getAttribute(attr)!))
      }
      const page = el.dataset.infoPage as InfoPage | undefined
      if (page && labels[page]) {
        el.setAttribute('href', `/${locale}/${page}`)
        el.textContent = pickRecord(locale, labels[page])
        if (location.pathname.endsWith(`/${page}`)) el.setAttribute('aria-current', 'page')
      } else if (el.tagName === 'A') {
        const href = el.getAttribute('href') || ''
        if (href === '/' || href === '#/' || href === '#top' && part === 'header') el.setAttribute('href', `/${locale}/home`)
        else if (href === '#top') el.setAttribute('href', '#top')
        else if (href.startsWith('#') && !href.startsWith('#/')) el.setAttribute('href', href)
      }
      for (const attr of ['src', 'href']) {
        const value = el.getAttribute(attr)
        if (value?.startsWith('assets/') || value?.startsWith('downloads/')) el.setAttribute(attr, `${base}${value}`)
      }
    })
    renderNavigation(template.content, locale, location.pathname, navItems, footerLinks)
    /* nav-less mode (product gateway): no menu links or menu button; retain the terminal CTA */
    if (part === 'header' && !nav) {
      template.content.querySelector('#navigation')?.remove()
      template.content.querySelector('.menu')?.remove()
    }
    /* the five-language selector replaces the legacy two-way toggle */
    const toggle = template.content.querySelector('#language-toggle')
    if (toggle) { const slot = document.createElement('span'); slot.id = 'language-slot'; slot.className = 'language-slot'; toggle.replaceWith(slot) }
    const theme = template.content.querySelector('#theme-toggle')
    if (theme) decorateThemeToggle(theme)
    return template.innerHTML
  }, [locale, part, nav, dictionary, faDictionary, location.pathname, navItems, footerLinks])

  useEffect(() => { if (part === 'header' && host.current) return bindNavigation(host.current) }, [markup, part])
  /* the open Labs drop badge arrives after the header renders (labsStatus.ts) */
  useEffect(() => {
    if (part !== 'header' || !nav || !host.current) return
    const el = host.current
    patchLabsBadge(el, locale)
    loadLabsStatus()
    return onLabsStatus(() => patchLabsBadge(el, locale))
  }, [markup, part, nav, locale])
  /* a route change always closes an open mega-menu panel */
  useEffect(() => { if (part === 'header' && host.current) closeNavigation(host.current) }, [location.pathname, location.search, part])
  useEffect(() => { if (part === 'header' && nav && host.current) return fitNavigation(host.current) }, [markup, part, nav])
  useEffect(() => { setWalletHost(host.current?.querySelector<HTMLElement>('#wallet-root') || null); setLanguageHost(host.current?.querySelector<HTMLElement>('#language-slot') || null); setCommunityHost(host.current?.querySelector<HTMLElement>('[data-community-slot]') || null); setAlienHost(host.current?.querySelector<HTMLElement>('[data-alien-banner]') || null) }, [markup])

  return <div ref={host} className="info-chrome" onClick={e => {
    const target = (e.target as HTMLElement).closest<HTMLElement>('button, a')
    if (!target) return
    if (navigationClick(e.nativeEvent, host.current!)) return
    if (target.id === 'theme-toggle') {
      const next = currentTheme() === 'light' ? 'dark' : 'light'
      chooseTheme(next)
    } else if (target.dataset.menuPreset) {
      try { sessionStorage.setItem('ofScrollTo', 'accounts') } catch { /* optional */ }
      navigate(`/${locale}/challenges`)
    }
  }} onKeyDown={e => {
    if (navigationKeyDown(e.nativeEvent, host.current!)) return
  }}>
    <div dangerouslySetInnerHTML={{ __html: markup }} />
    {part === 'header' && walletHost && createPortal(<RainbowConnect />, walletHost)}
    {part === 'header' && nav && <SiteNavDrawer locale={locale} pathname={location.pathname} navItems={navItems}
      onLocaleChange={next => navigate(switchLocalePath(location.pathname, next) + location.search)} />}
    {part === 'header' && languageHost && createPortal(<LanguageSelect locale={locale} onChange={next => navigate(switchLocalePath(location.pathname, next) + location.search)} />, languageHost)}
    {part === 'footer' && communityHost && createPortal(<TelegramCommunity locale={locale} />, communityHost)}
    {part === 'footer' && alienHost && createPortal(<AlienBannerSlot />, alienHost)}
  </div>
}

/** Page locale. Every supported locale renders its own editorial text:
 *  bilingual `{fa, en}` records are resolved with `tx` / `pickRecord`. */
export function useInformationLocale(): AppLocale {
  return normalizeLocale(useParams().locale, 'fa')
}
export function useUiLocale(): AppLocale {
  return normalizeLocale(useParams().locale, 'fa')
}

/** `header={false}`: an app-style page (Open Chart) draws its own compact
 *  bar; the site header, announcement bar, promo and price ticker are left out.
 *  The tab title comes from the address (titles/pageNames.ts); `item` names what a
 *  per-item page shows and `publishedTitle` is an editor's complete title. */
export default function InformationShell({ page, description, footer = true, nav = true, header = true, item, publishedTitle, children }: {
  page: InfoPage; description: string; footer?: boolean; nav?: boolean; header?: boolean; item?: string; publishedTitle?: string; children: ReactNode
}) {
  const { locale: routeLocale } = useParams()
  const locale = useUiLocale()
  usePageTitle({ item, published: publishedTitle })
  useEffect(() => {
    document.documentElement.lang = locale
    document.documentElement.dir = dirOf(locale)
    // Existing wallet/session controls subscribe to this landing locale contract.
    const runtime = window as Window & { ofLang?: AppLocale; __ofLegacyLandingLoaded?: boolean; __ofLegacyTerminalLoaded?: boolean }
    runtime.ofLang = locale
    // Classic pages reload on exit. During that short teardown window their
    // locale listeners still reference removed DOM; the wallet mounts fresh.
    if (!runtime.__ofLegacyLandingLoaded && !runtime.__ofLegacyTerminalLoaded) {
      dispatchEvent(new CustomEvent('of-language'))
    }
    try { localStorage.setItem('of-language', locale) } catch { /* Storage is optional. */ }
    /* one tag of each kind: the server writes the page's own head
       (site-pages.js); update those tags in place and put them back on
       leave, never append duplicates (a second description was ignored) */
    const restore: (() => void)[] = []
    const upsert = (attr: 'name' | 'property', key: string, content: string) => {
      let tag = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
      if (tag) { const before = tag.content; restore.push(() => { tag!.content = before }) }
      else { tag = document.createElement('meta'); tag.setAttribute(attr, key); document.head.appendChild(tag); restore.push(() => tag!.remove()) }
      tag.content = content
    }
    const url = (lang: Locale) => new URL(`/${lang}/${page}`, window.location.origin).href
    upsert('name', 'description', description)
    /* social sharing metadata mirrors the CMS-edited description; og:title
       is kept by titles/documentTitle.ts */
    upsert('property', 'og:description', description)
    upsert('property', 'og:url', url(locale))
    return () => { restore.forEach(undo => undo()) }
  }, [locale, page, description])
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }) }, [page])
  const [mainEl, setMainEl] = useState<HTMLElement | null>(null)
  useSiteMotion(mainEl, `${page}:${routeLocale}`)
  if (!isLocale(routeLocale)) return <Navigate to={`/fa/${page}`} replace />
  return <div className={`information-page${footer ? '' : ' chrome-only'}`}>
    <link rel="stylesheet" href={legacyStylesheet('legacy/style.css')} precedence="openfund" />
    <link rel="stylesheet" href={legacyStylesheet('legacy/wallet.css')} precedence="openfund" />
    <a className="skip" href="#main">{pickRecord(locale, labels.skip)}</a>
    {/* Backstage-managed announcement bar above the header; promotional popup */}
    {header && <>
      <AnnouncementBar locale={locale} />
      <Chrome locale={locale} part="header" nav={nav} />
      <PromoModal locale={locale} />
    </>}
    <main id="main" className="info-main" tabIndex={-1} ref={setMainEl}>
      <UntranslatedNotice locale={locale} />
      {children}
    </main>
    {footer && <Chrome locale={locale} part="footer" />}
    {header && <>{locale === 'fa' && <BitpinTicker />}</>}
  </div>
}

/** Information page hero. `visual` (optional) sits beside the text on desktop
 *  (left in RTL) and below it on narrow screens; pages without it are unchanged. */
export function Hero({ locale, page, title, accent, intro, children, visual }: {
  locale: Locale; page: InfoPage; title: string; accent: string; intro: string; children?: ReactNode; visual?: ReactNode
}) {
  const copy = <>
    <div className="eyebrow"><span className="tiny-mark" aria-hidden="true">✳</span> OPENFUND / {labels[page][locale]}</div>
    <h1>{title}<br /><em>{accent}</em></h1>
    <p className="hero-intro">{intro}</p>
    {PAGE_CAPABILITIES[page]?.map(id => <CapabilityStatus key={id} id={id} locale={locale} />)}
    {children}
  </>
  return <section className={`container info-hero${visual ? ' has-visual' : ''}`} id="top">
    <div className="hero-atmosphere" aria-hidden="true"><i /><i /><i /></div>
    {visual ? <><div className="info-hero-copy">{copy}</div><div className="info-hero-visual">{visual}</div></> : copy}
  </section>
}
