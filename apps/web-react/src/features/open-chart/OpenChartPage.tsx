import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import InformationShell, { useInformationLocale } from '../information/InformationShell'
import { text, tx, type Localized } from '../information/content'
import { RainbowConnect } from '../../wallet/RainbowConnect'
import LanguageSelect from '../../i18n/LanguageSelect'
import { switchLocalePath } from '../../i18n/locales'
import { chooseTheme, currentTheme, DAY_NIGHT_MARKUP, type Theme } from '../../theme'
import { productMark } from '../navigation/products'
import OpenChartWorkspace from './OpenChartWorkspace'
import AppDownloadMenu from './AppDownloadMenu'
import { inOpenChartApp } from './appDownloads'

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
  /* under the logo: Open Chart is an Openfund product */
  byline: text('by Openfund', 'محصولی از اوپن‌فاند'),
  backToSite: text('Back to Openfund', 'بازگشت به اوپن‌فاند'),
  backShort: text('Openfund', 'اوپن‌فاند'),
  terminal: text('Enter Terminal', 'ورود به ترمینال'),
  download: text('Download app', 'دانلود اپلیکیشن'),
  downloadTitle: text('Open Chart app', 'اپلیکیشن اوپن چارت'),
  yourSystem: text('Your system', 'سیستم شما'),
  soon: text('Coming soon', 'به‌زودی'),
  notYet: text('Not published yet', 'هنوز منتشر نشده'),
  unsigned: text('not signed yet: your system warns before opening it', 'هنوز امضا نشده: سیستم پیش از باز کردن هشدار می‌دهد'),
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

  /* in the Open Chart app (desktop / mobile) the bar drops the web-only
     controls: back to the site, Enter Terminal and Download app */
  const app = inOpenChartApp()
  /* the Open Chart product logo (owner request 2026-12-07) with "by Openfund"
     under it in the page language; on the web a back button leads to the site */
  const lead = <>
    {!app && <Link className="oc-bar-btn oc-back" to={`/${locale}/home`} title={t(c.backToSite)} aria-label={t(c.backToSite)}>
      <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M10 3.5 5.5 8l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      <span className="oc-back-text">{t(c.backShort)}</span>
    </Link>}
    <span className="oc-bar-brand" title={t(c.title)}>
      <img src={productMark('open-chart')} width="26" height="26" alt="" />
      <span className="oc-bar-name"><b dir="ltr">Open Chart</b><small>{t(c.byline)}</small></span>
    </span>
    <span className="oc-bar-sep" aria-hidden="true" />
  </>
  const trail = <div className="oc-bar-tools of-terminal-actions">
    <span className="oc-bar-sep" aria-hidden="true" />
    {/* the terminal's day/night switch */}
    <button type="button" className="of-daynight" aria-pressed={theme === 'dark'} aria-label={t(c.theme)}
      onClick={() => chooseTheme(theme === 'dark' ? 'light' : 'dark')} dangerouslySetInnerHTML={{ __html: DAY_NIGHT_MARKUP }} />
    <LanguageSelect locale={locale} onChange={next => navigate(switchLocalePath(location.pathname, next) + location.search)} />
    {!app && <AppDownloadMenu L={{ button: t(c.download), title: t(c.downloadTitle), yourSystem: t(c.yourSystem), soon: t(c.soon), notYet: t(c.notYet), unsigned: t(c.unsigned) }} />}
    {!app && <Link className="oc-bar-btn is-primary" to={`/${locale}/prop/trade`}>{t(c.terminal)}</Link>}
    <RainbowConnect />
  </div>

  return <InformationShell page="openchart" description={t(c.description)} footer={false} header={false}>
    <h1 id="top" className="sr-only">{t(c.title)}</h1>
    <div className="oc-page">
      <OpenChartWorkspace locale={locale} lead={lead} trail={trail} panels />
    </div>
  </InformationShell>
}
