/* The Openfund product family (owner requests 2026-12-06 and 2026-12-08): a
   switcher beside the header logo lists Openfund Prop, Open Chart, Open Trade
   and Open Bot (the home page shows the same four as app tiles), and a stamp
   under the logo and slogan names the commit that is live on this site.
   Each product opens its landing page on this site; the landing page links
   to the product itself (a subdomain or the downloads). */
import { text } from '../information/content'
import { intlLocale, pickRecord, type AppLocale } from '../../i18n/locales'

export type OpenfundProduct = {
  id: 'openfund-prop' | 'open-chart' | 'open-trade' | 'open-bot'
  name: string
  /** landing page route on this site; null while the product is not built */
  route: string | null
  /** a fa/en publication: other locales open the English page */
  bilingual?: boolean
  description: { en: string; fa: string }
}

/** Open Bot itself (the app), linked from its landing page and menu */
export const OPEN_BOT_URL = 'https://bot.openfi.cloud'

/* Each product opens its own landing page (owner request 2026-12-13):
   /bots, /charts and /trade, laid out like the Prop page /challenges. */
export const OPENFUND_PRODUCTS: readonly OpenfundProduct[] = [
  { id: 'openfund-prop', name: 'Openfund Prop', route: 'challenges', description: text('Prop trading challenges with a funded account at the end', 'چلنج‌های پراپ تریدینگ و حساب فاند در پایان مسیر') },
  { id: 'open-chart', name: 'Open Chart', route: 'charts', description: text('The Openfund chart with symbol tabs, free and without sign-up', 'نمودار اوپن‌فاند با تب نمادها، رایگان و بدون ثبت‌نام') },
  { id: 'open-trade', name: 'Open Trade', route: 'trade', description: text('The Openfund trading app for desktop', 'اپلیکیشن معامله‌گری اوپن‌فاند برای دسکتاپ') },
  { id: 'open-bot', name: 'Open Bot', route: 'bots', description: text('Automated trading on decentralized exchanges', 'معامله‌گری خودکار روی صرافی‌های غیرمتمرکز') },
]

/* the home gateway's copy for each product, shown while its tile is
   hovered or focused (owner request 2026-12-11): a headline, one line on
   what it does, and the call to its landing page. Plain statements of what
   each product is; no figures, partners or promises of returns. */
export const productPitch: Record<OpenfundProduct['id'], Record<'title' | 'lead' | 'cta', ReturnType<typeof text>>> = {
  'openfund-prop': {
    title: text('Pass the challenge. Earn a funded account.', 'چلنج را پاس کن، حساب فاند بگیر.'),
    lead: text('Transparent prop trading challenges with clear rules, in a simulated environment: your path from evaluation to a funded account.', 'چلنج‌های شفاف پراپ تریدینگ با قوانین روشن در محیط شبیه‌سازی‌شده؛ مسیر تو از ارزیابی تا حساب فاند.'),
    cta: text('Explore the challenges', 'مشاهدهٔ چلنج‌ها'),
  },
  'open-chart': {
    title: text('Read every market at a glance.', 'همهٔ بازارها را در یک نگاه بخوان.'),
    lead: text('Professional charts with symbol tabs: free, in your browser, with no sign-up.', 'نمودار حرفه‌ای با تب نمادها؛ رایگان، در مرورگر و بدون ثبت‌نام.'),
    cta: text('Open the chart', 'باز کردن نمودار'),
  },
  'open-trade': {
    title: text('Your trading desk, on your desktop.', 'میز معامله‌گری تو، روی دسکتاپ.'),
    lead: text('The Openfund trading app for desktop: one focused workspace for the way you trade.', 'اپلیکیشن معامله‌گری اوپن‌فاند برای دسکتاپ؛ یک فضای کاری متمرکز برای سبک معامله‌گری تو.'),
    cta: text('Get the app', 'دریافت اپلیکیشن'),
  },
  'open-bot': {
    title: text('Let your strategy do the trading.', 'بگذار استراتژی‌ات معامله کند.'),
    lead: text('Automated trading on decentralized exchanges: your rules, carried out automatically.', 'معامله‌گری خودکار روی صرافی‌های غیرمتمرکز؛ قوانین تو، به‌صورت خودکار اجرا می‌شود.'),
    cta: text('Discover Open Bot', 'آشنایی با اوپن بات'),
  },
}

export const productCopy = {
  menu: text('Openfund products', 'محصولات اوپن‌فاند'),
  soon: text('Soon', 'به‌زودی'),
  live: text('Live build', 'نسخهٔ فعال'),
}

export const productHref = (product: OpenfundProduct, locale: AppLocale) =>
  product.route ? `/${product.bilingual && locale !== 'fa' ? 'en' : locale}/${product.route}` : null

export const productMark = (id: OpenfundProduct['id']) => `${import.meta.env?.BASE_URL ?? '/'}assets/products/${id}.svg`

/* ---- deployed build ------------------------------------------------------
   Deploys can be manual and later than the latest release, so the version
   number alone does not say what runs. /version reports the commit the
   server was deployed from (RENDER_GIT_COMMIT); the commit this bundle was
   built from is the fallback until it answers, and when it cannot. */
export type DeployedBuild = { version: string; commit: string; builtAt: string | null; source: 'server' | 'bundle' }

/* read when asked, not at import: unit tests load this module without Vite's define */
const bundled = (): DeployedBuild => {
  const build = typeof __OPENFUND_BUILD__ === 'undefined' ? { version: 'development', commit: 'unknown' } : __OPENFUND_BUILD__
  return { version: build.version, commit: build.commit, builtAt: null, source: 'bundle' }
}
let deployed: DeployedBuild | null = null
let pending: Promise<DeployedBuild> | null = null

export function currentBuild(): DeployedBuild { return deployed ?? bundled() }

/** The API origin, by the same rule as session/useOpenfundSession backendUrl().
 *  Not imported from there: the header must not pull the wallet stack into
 *  every page bundle and unit test that renders the navigation. */
export function apiOrigin(): string {
  const env = (import.meta.env ?? {}) as { VITE_BACKEND_URL?: string; PROD?: boolean }
  return (env.VITE_BACKEND_URL || (env.PROD ? window.location.origin : 'http://localhost:8080')).replace(/\/+$/, '')
}

/** `backend` is the API origin (apiOrigin()) */
export function loadDeployedBuild(backend: string): Promise<DeployedBuild> {
  if (deployed) return Promise.resolve(deployed)
  pending ??= fetch(`${backend}/version`, { cache: 'no-store', credentials: 'omit' })
    .then(r => (r.ok ? r.json() : null))
    .then((body: { version?: string; commit?: string; frontend?: { commit?: string }; manifest?: { builtAt?: string } } | null) => {
      const commit = body?.frontend?.commit || body?.commit
      if (!body || !commit || !/^[0-9a-f]{7,40}$/i.test(commit)) return bundled()
      deployed = { version: body.version || bundled().version, commit, builtAt: body.manifest?.builtAt ?? null, source: 'server' }
      return deployed
    })
    .catch(() => bundled())
  return pending
}

export const shortCommit = (commit: string) => (/^[0-9a-f]{7,40}$/i.test(commit) ? commit.slice(0, 7) : commit)
export const commitUrl = (commit: string) => (/^[0-9a-f]{7,40}$/i.test(commit) ? `https://github.com/algomanlife/openfund/commit/${commit}` : null)

/** "v0.9.4 · e6b2ca6" */
export function buildLabel(build: DeployedBuild): string {
  const version = build.version && build.version !== 'development' ? `v${build.version}` : 'dev'
  return `${version} · ${shortCommit(build.commit)}`
}

export function buildTitle(build: DeployedBuild, locale: AppLocale): string {
  const date = build.builtAt ? new Date(build.builtAt) : null
  const when = date && !Number.isNaN(date.getTime()) ? ` · ${new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: 'medium' }).format(date)}` : ''
  return `${pickRecord(locale, productCopy.live)}: ${build.version} · ${build.commit}${when}`
}

/** write the current build into every stamp under `root` (each stamp names
 *  its locale in data-build-stamp) */
export function paintBuildStamps(root: ParentNode, build = currentBuild()) {
  root.querySelectorAll<HTMLElement>('[data-build-stamp]').forEach(stamp => {
    stamp.textContent = buildLabel(build)
    stamp.title = buildTitle(build, (stamp.dataset.buildStamp || 'en') as AppLocale)
    stamp.dataset.buildSource = build.source
    if (stamp instanceof HTMLAnchorElement) {
      const url = commitUrl(build.commit)
      if (url) stamp.href = url; else stamp.removeAttribute('href')
    }
  })
}
