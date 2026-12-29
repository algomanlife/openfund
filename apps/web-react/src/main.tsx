import { StrictMode, Suspense, lazy, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider, Navigate, useParams } from 'react-router-dom'
import Landing from './pages/Landing'
import Home from './features/home/Home'
const Markets = lazy(() => import('./features/markets/Markets'))
const TerminalOpenChart = lazy(() => import('./features/open-chart/TerminalOpenChart'))
const Rulebook = lazy(() => import('./features/rulebook/Rulebook'))
const Transparency = lazy(() => import('./features/transparency/Transparency'))
const RevenueModel = lazy(() => import('./features/economy/RevenueModel'))
const LiveMarketAccess = lazy(() => import('./features/economy/LiveMarketAccess'))
const Ambassador = lazy(() => import('./features/partners/Ambassador'))
const Coach = lazy(() => import('./features/partners/Coach'))
/* the long-form Whitepaper (content + charts) loads only when visited */
const Whitepaper = lazy(() => import('./features/whitepaper/Whitepaper'))
/* split out with the bundled CMS seeds it renders (not on every page) */
const Faq = lazy(() => import('./features/faq/Faq'))
const Roadmap = lazy(() => import('./features/roadmap/Roadmap'))
const TournamentPage = lazy(() => import('./features/tournament/TournamentPage'))
const TradingObjectivesPage = lazy(() => import('./features/objectives/TradingObjectivesPage'))
const LabsPage = lazy(() => import('./features/labs/LabsPage'))
const BugBountyPage = lazy(() => import('./features/bounty/BugBountyPage'))
const AirdropPage = lazy(() => import('./features/airdrop/AirdropPage'))
const OpenBotPage = lazy(() => import('./features/open-bot/OpenBotPage'))
const OpenChartPage = lazy(() => import('./features/open-chart/OpenChartPage'))
const ProductLanding = lazy(() => import('./features/products/ProductLanding'))
const LegalPage = lazy(() => import('./features/legal/LegalPage'))
const SmartContractsPage = lazy(() => import('./features/contracts/SmartContractsPage'))
const StatusPage = lazy(() => import('./features/status/StatusPage'))
const TournamentTermsPage = lazy(() => import('./features/tournament/TournamentTermsPage'))
const MigratePage = lazy(() => import('./features/migration/MigratePage'))
const SearchPage = lazy(() => import('./features/search/SearchPage'))
const CertificatesPage = lazy(() => import('./features/certificates/CertificatesPage'))
const NewsPage = lazy(() => import('./features/news/NewsPage'))
const RadarPage = lazy(() => import('./features/radar/RadarPage'))
const HeatmapPage = lazy(() => import('./features/radar/HeatmapPage'))
const CertificateVerificationPage = lazy(() => import('./features/certificates/CertificateVerificationPage'))
const Applications = lazy(() => import('./features/applications/Applications'))
const About = lazy(() => import('./features/company/About'))
const Contact = lazy(() => import('./features/company/Contact'))
const Governance = lazy(() => import('./features/governance/Governance'))
const ProposalPage = lazy(() => import('./features/governance/ProposalPage'))
const NewProposal = lazy(() => import('./features/governance/NewProposal'))
const CouncilNft = lazy(() => import('./features/governance/CouncilNft'))
const CouncilWorkspace = lazy(() => import('./features/governance/CouncilWorkspace'))
const Tools = lazy(() => import('./features/tools/Tools'))
const Developers = lazy(() => import('./features/developers/Developers'))
const ToolPage = lazy(() => import('./features/tools/ToolPage'))
const Learn = lazy(() => import('./features/learn/Learn'))
const PathPage = lazy(() => import('./features/learn/PathPage'))
const LessonPage = lazy(() => import('./features/learn/LessonPage'))
const Glossary = lazy(() => import('./features/learn/Glossary'))
const Referral = lazy(() => import('./features/referral/Referral'))
const ReferralEntry = lazy(() => import('./features/referral/ReferralEntry'))
const TerminalShell = lazy(() => import('./features/terminal/TerminalShell'))
/* UIkit first: it sits in `@layer uikit`, below every site rule (ADR 0081) */
import './styles/uikit/uikit.css'
import { startUikit } from './ui/uikit'
import './theme-toggle.css'
import './styles/header-controls.css'
import './styles/design-system.css'
import './ui/dir-arrow.css'
import { arrowSvg } from './ui/arrows'
import './styles/site-modern.css'
import './brand/seasonal-logo.css'
import { installSeasonalLogo } from './brand/seasonalLogo'
const SharedTradingTerminal = lazy(() => import('./features/terminal/TradingPages').then(m => ({ default: m.SharedTradingTerminal })))
const ProductDashboard = lazy(() => import('./features/terminal/Dashboard').then(m => ({ default: m.ProductDashboard })))
const CapabilityPage = lazy(() => import('./features/terminal/Dashboard').then(m => ({ default: m.CapabilityPage })))
const ProductPortfolio = lazy(() => import('./features/terminal/Portfolio'))
const ProductJournal = lazy(() => import('./features/terminal/Journal'))
const PurchaseHistory = lazy(() => import('./features/purchase/PurchaseHistory'))
const CheckoutPage = lazy(() => import('./features/purchase/CheckoutPage'))
const Campaign = lazy(() => import('./features/campaign/Campaign'))
const WithdrawalsPage = lazy(() => import('./features/purchase/WithdrawalsPage'))
const InboxPage = lazy(() => import('./features/inbox/InboxPage'))
import { WalletProvider } from './wallet/WalletProvider'
import { SessionProvider } from './session/useOpenfundSession'
import AppFrame from './features/loading/AppFrame'
import { startThemeSync } from './theme'
import { LOCALES, storedLocale, syncLocaleCookie, type AppLocale, type AddedLocale } from './i18n/locales'
import { translateSource } from './i18n/messages'
import { ADDED_LOCALES } from './i18n/localize'

startThemeSync()
startUikit()

/* Same-origin legacy documents (terminal iframe) translate their static
   English markup for the added locales through the app dictionaries; misses
   are reported exactly like React text. */
;(window as Window & { __ofTranslateText?: (locale: string, english: string) => string }).__ofTranslateText = (locale, english) =>
  (ADDED_LOCALES as readonly string[]).includes(locale) ? translateSource(locale as AddedLocale, english) : english

/* ---- public website architecture ----------------------------------------
   /              → language-aware redirect into the Home product gateway
   /:locale/home  → two-product gateway (every supported locale)
   /:locale/challenges → legacy landing experience (preserved, moved off "/")
   /:locale/markets → Markets directory (Gains Network authoritative data)
   /:locale/rulebook, /:locale/transparency → existing editorial pages
   /terminal, /portfolio → the separate terminal application experience

   Clean SEO URLs: browser-history routing at the site root (no '/react'
   prefix, no '#'). Legacy '/react/#/…' links are normalized to clean paths
   by the pre-paint script in index.html BEFORE this module runs — a hash
   fragment never reaches the server, so client-side recovery is the only
   complete migration mechanism (the backend additionally redirects the
   '/react' document prefix). */

function preferredLocale(): AppLocale {
  return storedLocale()
}

/* '/' — the landing no longer lives at the root; the product gateway does.
   The saved language preference decides, else the Geo-IP default, else
   English (ADR 0043). */
function ServerNotFound() {
  /* once per address: where no server answers (a static preview) the app
     shell comes back, so fall through to the gateway instead of looping */
  const key = `of-404:${window.location.pathname}`
  let tried = false
  try { tried = sessionStorage.getItem(key) === '1'; if (!tried) sessionStorage.setItem(key, '1') } catch { tried = true }
  useEffect(() => { if (!tried) window.location.replace(window.location.href) }, [tried])
  return tried ? <RootRedirect /> : null
}

function RootRedirect() {
  return <Navigate to={`/${preferredLocale()}/home`} replace />
}

/* Migration for pre-gateway deep links: old landing section hashes
   ('#markets', '#accounts', '#how', '#team', '#rules') and bare locale
   hashes ('#fa') arrive as single-segment paths — send them to the page
   that now owns that content instead of dropping them on Home. */
const LEGACY_SECTIONS: Record<string, { page: 'markets' | 'challenges' | 'about' | 'contact' | 'home'; scroll?: string }> = {
  markets: { page: 'markets' },
  accounts: { page: 'challenges', scroll: 'accounts' },
  how: { page: 'challenges', scroll: 'how' },
  /* the public Team section was removed; old '#team' links land on Challenges */
  team: { page: 'challenges' },
  rules: { page: 'challenges', scroll: 'rules' },
  platform: { page: 'challenges', scroll: 'platform' },
  model: { page: 'challenges', scroll: 'model' },
  legal: { page: 'challenges', scroll: 'legal' },
  about: { page: 'about' },
  contact: { page: 'contact' },
  support: { page: 'contact' },
  fa: { page: 'challenges' },
  en: { page: 'challenges' },
}
function LegacyAnchor() {
  const raw = useParams().section || '', segment = raw.toLowerCase()
  /* a bare locale ('/en', '/zh-CN') keeps that language instead of the stored one */
  const locale = LOCALES.find(l => l.toLowerCase() === segment)
  const known = LEGACY_SECTIONS[segment] ?? (locale ? { page: 'home' as const } : undefined)
  if (known?.scroll) { try { sessionStorage.setItem('ofScrollTo', known.scroll) } catch { /* optional */ } }
  const lang = locale ?? preferredLocale()
  const target = known ? `/${lang}/${known.page}` : `/${lang}/home`
  return <Navigate to={target} replace />
}

/* a relative "../page" resolved to the site root and dropped the locale */
function LocalePageRedirect({ page }: { page: string }) { return <Navigate to={`/${useParams().locale || preferredLocale()}/${page}`} replace /> }
function TerminalRedirect({ page }: { page: string }) { return <Navigate to={`/${preferredLocale()}/prop/${page}`} replace /> }
function ProductRedirect({ product }: { product: 'prop' | 'perpetual' }) { return <Navigate to={`/${preferredLocale()}/${product}/${useParams().page || 'dashboard'}`} replace /> }

/* Every supported locale gets the two-product gateway; language alone never
   hides a product. Unknown locale segments fall back to the gateway too. */
function LocalizedHome() {
  return <Home />
}

/* Language does not gate products. Presentation availability does not verify
   nationality or residency, and Prop/Perpetual data stay isolated by
   product (apps/backend/products.js), not by locale. */
function ProductGate({ product }: { product: 'prop' | 'perpetual' }) {
  return <Suspense fallback={null}><TerminalShell product={product} /></Suspense>
}


const routes = [
  { path: '/', element: <RootRedirect /> },
  { path: '/:locale/home', element: <LocalizedHome /> },
  { path: '/:locale/challenges', element: <Landing /> },
  { path: '/:locale/checkout', element: <Suspense fallback={null}><CheckoutPage /></Suspense> },
  /* sales-campaign landing: fa (RTL) and en (LTR) only; other locales → /en/campaign */
  { path: '/:locale/campaign', element: <Suspense fallback={null}><Campaign /></Suspense> },
  { path: '/:locale/news', element: <NewsPage /> },
  { path: '/:locale/markets', element: <Suspense fallback={null}><Markets /></Suspense> },
  { path: '/:locale/rulebook', element: <Suspense fallback={null}><Rulebook /></Suspense> },
  { path: '/:locale/transparency', element: <Suspense fallback={null}><Transparency /></Suspense> },
  { path: '/:locale/governance', element: <Suspense fallback={null}><Governance /></Suspense> },
  { path: '/:locale/governance/new', element: <Suspense fallback={null}><NewProposal /></Suspense> },
  { path: '/:locale/governance/workspace', element: <Suspense fallback={null}><CouncilWorkspace /></Suspense> },
  { path: '/:locale/governance/proposals/:ofp', element: <Suspense fallback={null}><ProposalPage /></Suspense> },
  /* Economy menu: Transparency, Revenue Model, Live Market Access */
  { path: '/:locale/economy', element: <LocalePageRedirect page="transparency" /> },
  { path: '/:locale/council-nft', element: <Suspense fallback={null}><CouncilNft /></Suspense> },
  { path: '/:locale/revenue-model', element: <Suspense fallback={null}><RevenueModel /></Suspense> },
  { path: '/:locale/live-market-access', element: <Suspense fallback={null}><LiveMarketAccess /></Suspense> },
  { path: '/:locale/ambassador', element: <Suspense fallback={null}><Ambassador /></Suspense> },
  { path: '/:locale/coach', element: <Suspense fallback={null}><Coach /></Suspense> },
  /* Official Whitepaper v1.0 — one anchor-navigated page (footer document link) */
  { path: '/:locale/whitepaper', element: <Suspense fallback={null}><Whitepaper /></Suspense> },
  { path: '/:locale/certificate-verification', element: <Suspense fallback={null}><CertificateVerificationPage /></Suspense> },
  { path: '/:locale/apps', element: <Suspense fallback={null}><Applications /></Suspense> },
  { path: '/:locale/roadmap', element: <Suspense fallback={null}><Roadmap /></Suspense> },
  { path: '/:locale/tournament', element: <Suspense fallback={null}><TournamentPage /></Suspense> },
  { path: '/:locale/trading-objectives', element: <Suspense fallback={null}><TradingObjectivesPage /></Suspense> },
  { path: '/:locale/labs', element: <Suspense fallback={null}><LabsPage /></Suspense> },
  { path: '/:locale/bug-bounty', element: <Suspense fallback={null}><BugBountyPage /></Suspense> },
  { path: '/:locale/airdrop', element: <Suspense fallback={null}><AirdropPage /></Suspense> },
  { path: '/:locale/open-bot', element: <Suspense fallback={null}><OpenBotPage /></Suspense> },
  /* Open Chart: the Openfund chart with symbol tabs, every locale, no sign-up */
  { path: '/:locale/openchart', element: <Suspense fallback={null}><OpenChartPage /></Suspense> },
  /* product landing pages, laid out like /challenges (owner request 2026-12-13) */
  { path: '/:locale/bots', element: <Suspense fallback={null}><ProductLanding page="bots" /></Suspense> },
  { path: '/:locale/charts', element: <Suspense fallback={null}><ProductLanding page="charts" /></Suspense> },
  { path: '/:locale/trade', element: <Suspense fallback={null}><ProductLanding page="trade" /></Suspense> },
  { path: '/:locale/smart-contracts', element: <Suspense fallback={null}><SmartContractsPage /></Suspense> },
  { path: '/:locale/status', element: <Suspense fallback={null}><StatusPage /></Suspense> },
  { path: '/:locale/terms', element: <Suspense fallback={null}><LegalPage doc="terms" /></Suspense> },
  { path: '/:locale/privacy', element: <Suspense fallback={null}><LegalPage doc="privacy" /></Suspense> },
  { path: '/:locale/tournament/terms', element: <Suspense fallback={null}><TournamentTermsPage /></Suspense> },
  { path: '/:locale/migrate', element: <Suspense fallback={null}><MigratePage /></Suspense> },
  /* site search results (noindex; ADR 0052) */
  { path: '/:locale/search', element: <Suspense fallback={null}><SearchPage /></Suspense> },
  { path: '/:locale/about', element: <Suspense fallback={null}><About /></Suspense> },
  { path: '/:locale/contact', element: <Suspense fallback={null}><Contact /></Suspense> },
  { path: '/:locale/faq', element: <Suspense fallback={null}><Faq /></Suspense> },
  { path: '/:locale/faq/q/:key', element: <Suspense fallback={null}><Faq /></Suspense> },
  { path: '/:locale/tools', element: <Suspense fallback={null}><Tools /></Suspense> },
  { path: '/:locale/developers', element: <Suspense fallback={null}><Developers /></Suspense> },
  { path: '/:locale/tools/:slug', element: <Suspense fallback={null}><ToolPage /></Suspense> },
  { path: '/:locale/learn', element: <Suspense fallback={null}><Learn /></Suspense> },
  { path: '/:locale/learn/paths/:slug', element: <Suspense fallback={null}><PathPage /></Suspense> },
  { path: '/:locale/learn/lessons/:slug', element: <Suspense fallback={null}><LessonPage /></Suspense> },
  { path: '/:locale/learn/glossary', element: <Suspense fallback={null}><Glossary /></Suspense> },
  { path: '/:locale/learn/glossary/:slug', element: <Suspense fallback={null}><Glossary /></Suspense> },
  { path: '/:locale/referral', element: <Suspense fallback={null}><Referral /></Suspense> },
  { path: '/:locale/ref/:code', element: <Suspense fallback={null}><ReferralEntry /></Suspense> },
  ...(['prop', 'perpetual'] as const).map(product => ({
    path: `/:locale/${product}`, element: <ProductGate product={product} />, children: [
      { index: true, element: <Navigate to="dashboard" replace /> },
      { path: '*', element: <Navigate to="../dashboard" replace /> },
      { path: 'dashboard', element: <Suspense fallback={null}><ProductDashboard /></Suspense> },
      { path: 'trade', element: <Suspense fallback={null}><SharedTradingTerminal /></Suspense> },
      /* same element type + position as 'trade': React keeps one workspace instance across the two tabs */
      /* the terminal Chart page was replaced by Open Chart (owner decision 2026-12-07); old links open it */
      { path: 'chart', element: <Navigate to="../openchart" replace /> },
      /* Open Chart inside the terminal: symbol tabs, symbol search, per-wallet charts */
      { path: 'openchart', element: <Suspense fallback={null}><TerminalOpenChart /></Suspense> },
      /* read-only Hyperliquid analytics, lazy so their code never loads with the chart */
      { path: 'radar', element: <Suspense fallback={null}><RadarPage /></Suspense> },
      { path: 'heatmap', element: <Suspense fallback={null}><HeatmapPage /></Suspense> },
      { path: 'portfolio', element: <Suspense fallback={null}><ProductPortfolio /></Suspense> },
      { path: 'journal', element: <Suspense fallback={null}><ProductJournal /></Suspense> },
      { path: 'inbox', element: <Suspense fallback={null}><InboxPage /></Suspense> },
      ...(product === 'prop' ? [
        { path: 'certificates', element: <Suspense fallback={null}><CertificatesPage /></Suspense> },
        { path: 'purchases', element: <Suspense fallback={null}><PurchaseHistory /></Suspense> },
        { path: 'withdrawals', element: <Suspense fallback={null}><WithdrawalsPage /></Suspense> },
      ] : []),
      ...(['leaderboard', ...(product === 'perpetual' ? ['rewards'] : [])]).map(path => ({ path, element: <Suspense fallback={null}><CapabilityPage /></Suspense> }))
    ]
  })),
  { path: '/terminal', element: <TerminalRedirect page="trade" /> },
  { path: '/openchart', element: <Navigate to={`/${preferredLocale()}/openchart`} replace /> },
  { path: '/portfolio', element: <TerminalRedirect page="portfolio" /> },
  { path: '/journal', element: <TerminalRedirect page="journal" /> },
  ...(['prop', 'perpetual'] as const).map(product => ({ path: `/${product}/:page`, element: <ProductRedirect product={product} /> })),
  /* single-segment legacy hashes ('#markets', '#accounts', '#fa', …) —
     recovered as clean '/markets'-style paths by the pre-paint normalizer */
  { path: '/:section', element: <LegacyAnchor /> },
  /* unknown paths still fall back to the gateway instead of a blank screen */
  /* an unknown address: load it from the server, which answers a real 404
     page (site-pages.js) instead of a soft redirect to the home page */
  { path: '*', element: <ServerNotFound /> }
]

const router = createBrowserRouter([
  /* AppFrame wraps every route: pre-paint locale/direction sync, the shared
     branded loading gate, route-driven SEO head, the legacy DOM link
     bridge (in-page '#section' scrolls and '#/#section' cross-page
     anchors, previously wired here at module scope) and Back/Forward
     scroll restoration. */
  { element: <AppFrame />, children: routes }
])
/* Yalda / Christmas header logo (header and terminal navigation only) */
installSeasonalLogo()

/* the legacy terminal and landing scripts draw arrows with the same primitive */
;(window as Window & { ofArrowSvg?: typeof arrowSvg }).ofArrowSvg = arrowSvg

syncLocaleCookie()
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <WalletProvider>
      <SessionProvider>
        <RouterProvider router={router} />
      </SessionProvider>
    </WalletProvider>
  </StrictMode>
)
