import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import InformationShell, { useInformationLocale } from '../information/InformationShell'
import { text, tx, type Localized } from '../information/content'
import { useSession, backendUrl } from '../../session/useOpenfundSession'
import { dirOf } from '../../i18n/locales'
import './open-chart.css'

/* /:locale/openchart — Open Chart, the Openfund chart as its own product
   (owner request 2026-12-06, phase 1). No sign-up: anyone can open the
   chart. Connecting and signing in with a wallet saves the symbol tabs and
   each tab's timeframe, style, indicators and drawings to that account
   (workspace 'openchart' of the existing per-wallet chart API, see
   public/legacy/chart-workspace.js); a guest's tabs last for the visit.

   The chart runs in a same-origin document like the terminal workspace:
   the Vela bundle and its legacy adapters stay out of the site bundle, and
   leaving the page drops the whole chart runtime with the iframe. */

export const OPEN_CHART_ROUTE = 'openchart'

const c = {
  title: text('Open Chart', 'اوپن چارت'),
  description: text('Open Chart: the Openfund chart with symbol tabs, Openfund indicators and Open Oracle prices. Free, no sign-up; connect a wallet to save your charts.',
    'اوپن چارت: نمودار اوپن‌فاند با تب نمادها، اندیکاتورهای اوپن‌فاند و قیمت‌های Open Oracle. رایگان و بدون ثبت‌نام؛ برای ذخیرهٔ نمودارها کیف پولت را وصل کن.'),
  frame: text('Open Chart workspace', 'فضای اوپن چارت'),
  tabs: text('Chart tabs', 'تب‌های نمودار'),
  add: text('New tab', 'تب جدید'),
  close: text('Close tab', 'بستن تب'),
  limit: text('Up to 12 tabs', 'حداکثر ۱۲ تب'),
  guest: text('Not saved. Connect your wallet to save tabs, indicators and drawings.', 'ذخیره نمی‌شود. برای ذخیرهٔ تب‌ها، اندیکاتورها و ترسیم‌ها کیف پولت را وصل کن.'),
  guestShort: text('Not saved', 'ذخیره نمی‌شود'),
  hydrating: text('Loading your charts…', 'در حال بارگذاری نمودارهای تو…'),
  saving: text('Saving…', 'در حال ذخیره…'),
  synced: text('Saved to your wallet', 'در کیف پولت ذخیره شد'),
  offline: text('Offline: changes will be saved when the connection returns.', 'آفلاین: تغییرات پس از برقراری اتصال ذخیره می‌شوند.'),
  engine: text('Chart engine: Vela by LuxAlgo', 'موتور نمودار: Vela از LuxAlgo'),
}

const SCRIPTS = ['legacy/open-chart-boot.js', 'legacy/gains-adapter.js', 'legacy/chart-workspace.js', 'assets/vela-workspace.global.min.js', 'legacy/vela-bridge.js', 'legacy/open-chart.js']

/** the chart document (same-origin srcdoc; all data through a JSON island) */
export function openChartDocument({ base, locale, theme, labels }: { base: string; locale: string; theme: string; labels: Record<string, string> }) {
  const safe = (x: unknown) => JSON.stringify(x).replaceAll('<', '\\u003c')
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')
  return `<!doctype html><html lang="${esc(locale)}" dir="${dirOf(locale as never)}" data-theme="${theme === 'light' ? 'light' : 'dark'}"><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark light"><base href="${esc(base)}"><link rel="stylesheet" href="legacy/open-chart.css"></head><body>`
    + `<script type="application/json" id="oc-boot-data">${safe({ locale, labels })}</script>`
    + `<div class="oc-bar"><div id="oc-tabs" class="oc-tabs" role="tablist"></div><button type="button" id="oc-add" class="oc-add">+</button><span id="oc-status" class="oc-status" role="status"></span>`
    + `<a class="oc-credit" href="https://github.com/LuxAlgo/Vela" target="_blank" rel="noopener noreferrer" title="${esc(labels.engine)}" dir="ltr">Vela</a></div>`
    + `<div id="oc-chart" class="oc-chart" dir="ltr"></div>`
    + SCRIPTS.map(src => `<script src="${src}"></script>`).join('')
    + `</body></html>`
}

export default function OpenChartPage() {
  const locale = useInformationLocale()
  const t = (v: Localized) => tx(locale, v)
  const session = useSession()
  const frame = useRef<HTMLIFrameElement>(null)
  const box = useRef<HTMLDivElement>(null)
  /* the chart identity is fixed per document: sign-in, sign-out and a
     wallet switch remount the iframe (its key) with that wallet's charts */
  const chartUser = session.status === 'authenticated' && session.user?.id ? session.user.id : null
  const runtime = window as Window & { __ofChartIdentity?: { user: string | null }; __ofBackendUrl?: string }
  runtime.__ofChartIdentity = { user: chartUser }
  runtime.__ofBackendUrl = backendUrl()

  /* built once per language: theme changes travel by message */
  const source = useMemo(() => openChartDocument({
    base: `${location.origin}${import.meta.env.BASE_URL}`,
    locale,
    theme: document.documentElement.dataset.theme || 'dark',
    labels: Object.fromEntries(Object.entries(c).map(([k, v]) => [k, tx(locale, v)])),
  }), [locale])

  useEffect(() => {
    const sync = () => frame.current?.contentWindow?.postMessage({ type: 'openfund-display', locale, theme: document.documentElement.dataset.theme }, location.origin)
    const observer = new MutationObserver(sync)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => observer.disconnect()
  }, [locale])

  /* the chart fills the window below the site header */
  useLayoutEffect(() => {
    const fit = () => {
      const el = box.current
      if (!el) return
      const top = el.getBoundingClientRect().top + window.scrollY
      /* the fixed Persian price ticker (fa) covers the bottom of the window */
      const ticker = document.querySelector<HTMLElement>('.bitpin-ticker')
      const below = ticker && getComputedStyle(ticker).position === 'fixed' ? ticker.getBoundingClientRect().height : 0
      el.style.blockSize = `${Math.max(420, window.innerHeight - top - below)}px`
    }
    fit()
    const observer = new ResizeObserver(fit)
    for (const watched of document.querySelectorAll('.openfund-header, .bitpin-ticker')) observer.observe(watched)
    window.addEventListener('resize', fit)
    /* the ticker mounts after the page */
    const late = [setTimeout(fit, 800), setTimeout(fit, 2500)]
    return () => { observer.disconnect(); window.removeEventListener('resize', fit); late.forEach(clearTimeout) }
  }, [])

  return <InformationShell page="openchart" description={t(c.description)} footer={false}>
    <h1 id="top" className="sr-only">{t(c.title)}</h1>
    <div className="oc-page" ref={box}>
      <iframe key={`${locale}:${chartUser || 'guest'}`} ref={frame} className="oc-frame" title={t(c.frame)} srcDoc={source}
        onLoad={() => frame.current?.contentWindow?.postMessage({ type: 'openfund-display', locale, theme: document.documentElement.dataset.theme || 'dark' }, location.origin)} />
    </div>
  </InformationShell>
}
