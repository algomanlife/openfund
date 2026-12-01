import { useEffect, useRef } from 'react'
import InformationShell, { useInformationLocale } from '../information/InformationShell'
import { interfaceRecord } from '../../i18n/interfaceContent'
import { pickRecord } from '../../i18n/locales'
import { legacyStylesheet } from '../../config/legacyAssets'
import './calendar.css'

const heading = interfaceRecord({
  en: 'Economic news', fa: 'اخبار اقتصادی', ar: 'الأخبار الاقتصادية', ru: 'Экономические новости',
  'zh-CN': '经济新闻', es: 'Noticias económicas', fr: 'Actualités économiques', de: 'Wirtschaftsnachrichten',
})
export const newsDescription = interfaceRecord({
  en: 'Historical and upcoming economic events from Forex Factory.',
  fa: 'رویدادهای اقتصادی گذشته و پیش رو از فارکس فکتوری.',
  ar: 'الأحداث الاقتصادية السابقة والقادمة من Forex Factory.',
  ru: 'Прошедшие и предстоящие экономические события Forex Factory.',
  'zh-CN': '来自 Forex Factory 的历史及即将公布的经济事件。',
  es: 'Eventos económicos históricos y próximos de Forex Factory.',
  fr: 'Événements économiques passés et à venir de Forex Factory.',
  de: 'Vergangene und bevorstehende Wirtschaftsereignisse von Forex Factory.',
})
const unavailable = interfaceRecord({ en: 'Calendar unavailable', fa: 'تقویم در دسترس نیست', ar: 'التقويم غير متاح', ru: 'Календарь недоступен', 'zh-CN': '日历不可用', es: 'Calendario no disponible', fr: 'Calendrier indisponible', de: 'Kalender nicht verfügbar' })
type Calendar = { load(): Promise<void>; destroy(): void }
type Runtime = { labels: Record<string, Record<string, string>>; mount(host: HTMLElement, status: HTMLElement, options: { locale: string }): Calendar }
const runtime = () => (window as Window & { OpenfundCalendar?: Runtime }).OpenfundCalendar
let loading: Promise<Runtime> | undefined
function loadCalendar(): Promise<Runtime> {
  if (runtime()) return Promise.resolve(runtime()!)
  if (!loading) loading = new Promise<Runtime>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = legacyStylesheet('legacy/economic-calendar.js')
    script.onload = () => runtime() ? resolve(runtime()!) : reject(new Error('calendar_unavailable'))
    script.onerror = () => { script.remove(); reject(new Error('calendar_unavailable')) }
    document.head.append(script)
  }).catch(error => { loading = undefined; throw error })
  return loading
}

/** Uses the same same-origin provider UI as the terminal's existing News tab. */
export default function NewsPage() {
  const locale = useInformationLocale()
  const host = useRef<HTMLDivElement>(null), status = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let active = true, panel: Calendar | undefined
    void loadCalendar().then(calendar => {
      if (!active || !host.current || !status.current) return
      panel = calendar.mount(host.current, status.current, { locale })
      void panel.load()
    }).catch(() => {
      if (active && status.current) status.current.textContent = pickRecord(locale, unavailable)
    })
    return () => { active = false; panel?.destroy() }
  }, [locale])
  return <InformationShell page="news" description={pickRecord(locale, newsDescription)}>
    <section className="container news-page" id="top">
      <h1>{pickRecord(locale, heading)}</h1>
      <p>{pickRecord(locale, newsDescription)}</p>
      <div ref={status} className="news-state" role="status" aria-live="polite" />
      <div ref={host} className="news-host" data-news-source="forexfactory" />
    </section>
  </InformationShell>
}
