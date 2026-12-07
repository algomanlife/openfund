import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import InformationShell, { useInformationLocale } from '../information/InformationShell'
import { text, tx, type Localized } from '../information/content'
import { RainbowConnect } from '../../wallet/RainbowConnect'
import LanguageSelect from '../../i18n/LanguageSelect'
import { pick, switchLocalePath } from '../../i18n/locales'
import { chooseTheme, currentTheme, type Theme } from '../../theme'
import OpenChartWorkspace from './OpenChartWorkspace'
import { BrandWordmark } from '../../brand/BrandWordmark'

/* /:locale/openchart — Open Chart, the Openfund chart as its own product
   (owner request 2026-12-06). No sign-up: anyone can open the chart.
   Connecting and signing in with a wallet saves the symbol tabs and each
   tab's timeframe, style, indicators and drawings to that account
   (workspace 'openchart' of the per-wallet chart API, see
   public/legacy/chart-workspace.js); a guest's tabs last for the visit.

   Phase 2 (owner review): no site header. One compact app bar, as in
   desktop chart apps — logo, symbol tabs, symbol search, save status,
   theme, language and wallet — then the chart toolbar and the chart. */

export const OPEN_CHART_ROUTE = 'openchart'

const c = {
  title: text('Open Chart', 'اوپن چارت'),
  description: text('Open Chart: the Openfund chart with symbol tabs, Openfund indicators and Open Oracle prices. Free, no sign-up; connect a wallet to save your charts.',
    'اوپن چارت: نمودار اوپن‌فاند با تب نمادها، اندیکاتورهای اوپن‌فاند و قیمت‌های Open Oracle. رایگان و بدون ثبت‌نام؛ برای ذخیرهٔ نمودارها کیف پولت را وصل کن.'),
  home: text('Openfund home', 'خانه اوپن‌فاند'),
  theme: text('Switch theme', 'تغییر پوسته'),
}

export default function OpenChartPage() {
  const locale = useInformationLocale()
  const t = (v: Localized) => tx(locale, v)
  const navigate = useNavigate()
  const location = useLocation()
  const [theme, setTheme] = useState<Theme>(currentTheme)
  useEffect(() => {
    const observer = new MutationObserver(() => setTheme(currentTheme()))
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => observer.disconnect()
  }, [])

  /* Openfund branding as in the site and terminal headers: mark, OpenFi
     wordmark and the product badge */
  const lead = <>
    <Link className="oc-bar-brand" to={`/${locale}/home`} title={t(c.home)}>
      <img src={`${import.meta.env.BASE_URL}assets/mark-mint.svg`} width="20" height="24" alt="" /><BrandWordmark as="b" />
    </Link>
    <span className="oc-product-badge" dir="ltr"><i aria-hidden="true" />Open Chart</span>
    <span className="oc-bar-sep" aria-hidden="true" />
  </>
  const trail = <div className="oc-bar-tools of-terminal-actions">
    <span className="oc-bar-sep" aria-hidden="true" />
    <button type="button" className="oc-bar-btn" aria-label={t(c.theme)} title={t(c.theme)} onClick={() => chooseTheme(theme === 'dark' ? 'light' : 'dark')}>
      {theme === 'dark'
        ? <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M15.5 12.6A6.5 6.5 0 0 1 7.4 4.5a6.5 6.5 0 1 0 8.1 8.1z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /></svg>
        : <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><circle cx="10" cy="10" r="3.4" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M10 1.8v2M10 16.2v2M1.8 10h2M16.2 10h2M4.2 4.2l1.4 1.4M14.4 14.4l1.4 1.4M4.2 15.8l1.4-1.4M14.4 5.6l1.4-1.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>}
    </button>
    <LanguageSelect locale={locale} onChange={next => navigate(switchLocalePath(location.pathname, next) + location.search)} />
    <Link className="oc-bar-btn is-primary" to={`/${locale}/prop/trade`}>{pick(locale, 'ورود به ترمینال', 'Enter Terminal')}</Link>
    <RainbowConnect />
  </div>

  return <InformationShell page="openchart" description={t(c.description)} footer={false} header={false}>
    <h1 id="top" className="sr-only">{t(c.title)}</h1>
    <div className="oc-page">
      <OpenChartWorkspace locale={locale} lead={lead} trail={trail} />
    </div>
  </InformationShell>
}
