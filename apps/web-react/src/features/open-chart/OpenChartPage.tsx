import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import InformationShell, { useInformationLocale } from '../information/InformationShell'
import { text, tx, type Localized } from '../information/content'
import { RainbowConnect } from '../../wallet/RainbowConnect'
import LanguageSelect from '../../i18n/LanguageSelect'
import { pick, switchLocalePath } from '../../i18n/locales'
import { chooseTheme, currentTheme, DAY_NIGHT_MARKUP, type Theme } from '../../theme'
import { productMark } from '../navigation/products'
import OpenChartWorkspace from './OpenChartWorkspace'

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

  /* the Open Chart product logo (owner request 2026-12-07), as in the
     header product switcher; links to the Openfund home */
  const lead = <>
    <Link className="oc-bar-brand" to={`/${locale}/home`} title={t(c.home)}>
      <img src={productMark('open-chart')} width="26" height="26" alt="" /><b dir="ltr">Open Chart</b>
    </Link>
    <span className="oc-bar-sep" aria-hidden="true" />
  </>
  const trail = <div className="oc-bar-tools of-terminal-actions">
    <span className="oc-bar-sep" aria-hidden="true" />
    {/* the terminal's day/night switch */}
    <button type="button" className="of-daynight" aria-pressed={theme === 'dark'} aria-label={t(c.theme)}
      onClick={() => chooseTheme(theme === 'dark' ? 'light' : 'dark')} dangerouslySetInnerHTML={{ __html: DAY_NIGHT_MARKUP }} />
    <LanguageSelect locale={locale} onChange={next => navigate(switchLocalePath(location.pathname, next) + location.search)} />
    <Link className="oc-bar-btn is-primary" to={`/${locale}/prop/trade`}>{pick(locale, 'ورود به ترمینال', 'Enter Terminal')}</Link>
    <RainbowConnect />
  </div>

  return <InformationShell page="openchart" description={t(c.description)} footer={false} header={false}>
    <h1 id="top" className="sr-only">{t(c.title)}</h1>
    <div className="oc-page">
      <OpenChartWorkspace locale={locale} lead={lead} trail={trail} panels />
    </div>
  </InformationShell>
}
