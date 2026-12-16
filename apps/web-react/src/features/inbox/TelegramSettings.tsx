import { useCallback, useEffect, useRef, useState } from 'react'
import { apiFetch } from '../../session/useOpenfundSession'
import { LOCALES, LOCALE_NAMES, intlLocale, pick, type AppLocale } from '../../i18n/locales'
import { TelegramIcon } from './TelegramIcon'
import './telegram.css'

/**
 * Telegram notification settings (ADR 0088), inside the trader inbox.
 * Data: GET/PATCH/DELETE /notifications/telegram and
 * POST /notifications/telegram/link (session-scoped). Linking opens the
 * Openfund bot with a one-time code; this panel polls until the bot
 * confirms the chat. Nothing here touches trading or financial records.
 */
type Preferences = Record<PreferenceKey, boolean>
type PreferenceKey = 'opened' | 'closed' | 'sl' | 'tp' | 'auto_close' | 'protection' | 'near_fail' | 'challenge'
  | 'purchases' | 'payouts' | 'support' | 'tournaments' | 'daily_summary'
interface TelegramState {
  available: boolean; botUsername: string | null; status: 'none' | 'pending' | 'active' | 'unlinked' | 'blocked'
  locale: AppLocale | null; preferences: Preferences; linkedAt: string | null; linkExpiresAt: string | null
}

const LINK_POLL_MS = 3_000

export default function TelegramSettings({ locale, focus = false }: { locale: AppLocale; focus?: boolean }) {
  const t = (fa: string, en: string) => pick(locale, fa, en)
  const [state, setState] = useState<TelegramState | null>(null)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [linkUrl, setLinkUrl] = useState<string | null>(null)
  const request = useRef(0)

  const load = useCallback(async () => {
    const id = ++request.current
    const response = await apiFetch('/notifications/telegram')
    if (id !== request.current) return null
    if (!response.ok) { setFailed(true); return null }
    setState(response.data); setFailed(false)
    return response.data as TelegramState
  }, [])

  useEffect(() => { void load(); return () => { request.current++ } }, [load])
  /* the terminal header shortcut links to #telegram */
  const section = useRef<HTMLElement>(null)
  useEffect(() => { if (focus && state) section.current?.scrollIntoView({ block: 'start' }) }, [focus, Boolean(state)])

  /* while a link is open, poll until the bot confirms the chat or the code expires */
  const waiting = Boolean(linkUrl) && state?.status !== 'active'
  useEffect(() => {
    if (!waiting) return
    const timer = window.setInterval(async () => {
      const next = await load()
      if (next?.status === 'active' || (next && !next.linkExpiresAt)) setLinkUrl(null)
    }, LINK_POLL_MS)
    return () => window.clearInterval(timer)
  }, [waiting, load])

  const run = async (work: () => Promise<{ ok: boolean; data: any }>, after?: (data: any) => void) => {
    setBusy(true)
    try {
      const response = await work()
      if (!response.ok) throw new Error('telegram_request_failed')
      after?.(response.data)
      setFailed(false)
    } catch { setFailed(true) } finally { setBusy(false) }
  }

  const connect = () => run(() => apiFetch('/notifications/telegram/link', { method: 'POST', body: JSON.stringify({ locale }) }), data => {
    setLinkUrl(data.url)
    window.open(data.url, '_blank', 'noopener,noreferrer')
    void load()
  })
  const disconnect = () => run(() => apiFetch('/notifications/telegram', { method: 'DELETE' }), data => { setLinkUrl(null); setState(data) })
  const update = (body: Record<string, unknown>) => run(() => apiFetch('/notifications/telegram', { method: 'PATCH', body: JSON.stringify(body) }), setState)

  const preferenceLabels: [PreferenceKey, string][] = [
    ['opened', t('باز شدن پوزیشن', 'Position opened')],
    ['closed', t('بسته شدن دستی پوزیشن', 'Position closed manually')],
    ['sl', t('فعال شدن حد ضرر', 'Stop loss hit')],
    ['tp', t('فعال شدن حد سود', 'Take profit hit')],
    ['auto_close', t('بسته شدن توسط سیستم (لیکوئید، پایان چالش، مهلت نگهداری)', 'Closed by the system (liquidation, challenge end, holding limit)')],
    ['protection', t('ثبت یا تغییر حد ضرر و حد سود', 'Stop loss or take profit set or changed')],
    ['near_fail', t('هشدار نزدیک شدن به حد ضرر روزانه و کل (۷۰٪ و ۹۰٪)', 'Warning near the daily and maximum loss limits (70% and 90%)')],
    ['challenge', t('نتیجهٔ چالش', 'Challenge result')],
    ['purchases', t('تأیید خرید چالش', 'Challenge purchase confirmed')],
    ['payouts', t('برداشت و پاداش', 'Withdrawals and rewards')],
    ['support', t('پاسخ پشتیبانی', 'Support replies')],
    ['tournaments', t('مسابقه‌ها', 'Tournaments')],
    ['daily_summary', t('خلاصهٔ روزانهٔ حساب', 'Daily account summary')],
  ]
  const expires = state?.linkExpiresAt
    ? new Intl.DateTimeFormat(intlLocale(locale), { timeStyle: 'short' }).format(new Date(state.linkExpiresAt)) : null
  const active = state?.status === 'active'

  return <section ref={section} id="telegram" tabIndex={-1} className="uk-card uk-card-default uk-card-body uk-card-small of-reward-block of-telegram-settings" aria-label={t('اعلان‌های تلگرام', 'Telegram notifications')}>
    <div className="of-reward-head">
      <h3><span className="of-telegram-mark"><TelegramIcon size={14} /></span> {t('اعلان‌های تلگرام', 'Telegram notifications')}</h3>
      {active && <span className="of-status">{t('متصل', 'Connected')}</span>}
    </div>
    <p>{t('معاملات، حد ضرر و حد سود، هشدار نزدیک شدن به رد شدن چالش، همهٔ اعلان‌های حساب و داشبورد حساب (با /status و /positions) را در تلگرام دریافت کنید.',
      'Get your trades, stop loss and take profit, challenge near-fail warnings, every account notification and your account dashboard (with /status and /positions) in Telegram.')}</p>
    {failed && <p role="alert">{t('تنظیمات تلگرام بارگذاری یا ذخیره نشد.', 'Telegram settings could not be loaded or saved.')}</p>}
    {state && !state.available && <p>{t('اعلان‌های تلگرام به‌زودی فعال می‌شود.', 'Telegram notifications open soon.')}</p>}
    {state?.available && !active && <>
      {state.status === 'blocked' && <p>{t('ربات در تلگرام مسدود شده بود و ارسال متوقف شد. برای ادامه دوباره متصل کنید.', 'The bot was blocked in Telegram, so sending stopped. Connect again to continue.')}</p>}
      <button type="button" className="uk-button uk-button-primary button of-telegram-connect" disabled={busy} onClick={() => void connect()}>
        <TelegramIcon /> {t('اتصال تلگرام', 'Connect Telegram')}
      </button>
      {linkUrl && <p className="of-telegram-wait" aria-live="polite">
        {t('در تلگرام دکمهٔ Start را بزنید. این صفحه پس از تأیید به‌روز می‌شود.', 'Press Start in Telegram. This page updates once the bot confirms.')}{' '}
        <a href={linkUrl} target="_blank" rel="noopener noreferrer">{t('باز کردن ربات', 'Open the bot')}</a>
        {expires && <> · {t('اعتبار لینک تا', 'Link valid until')} <time>{expires}</time></>}
      </p>}
    </>}
    {state?.available && active && <>
      <fieldset className="of-telegram-prefs" disabled={busy}>
        <legend>{t('چه اعلان‌هایی ارسال شود', 'What to send')}</legend>
        {preferenceLabels.map(([key, label]) => <label key={key}>
          <input className="uk-checkbox" type="checkbox" checked={state.preferences[key]} onChange={event => void update({ preferences: { [key]: event.target.checked } })} /> {label}
        </label>)}
      </fieldset>
      <label className="of-telegram-language">{t('زبان پیام‌ها', 'Message language')}{' '}
        <select className="uk-select" disabled={busy} value={state.locale ?? locale} onChange={event => void update({ locale: event.target.value })}>
          {LOCALES.map(code => <option key={code} value={code}>{LOCALE_NAMES[code]}</option>)}
        </select>
      </label>
      <div className="of-telegram-actions">
        {state.botUsername && <a className="uk-button uk-button-default uk-button-small" href={`https://t.me/${state.botUsername}`} target="_blank" rel="noopener noreferrer">{t('باز کردن ربات', 'Open the bot')}</a>}
        <button type="button" className="uk-button uk-button-default uk-button-small" disabled={busy} onClick={() => void disconnect()}>{t('قطع اتصال تلگرام', 'Disconnect Telegram')}</button>
      </div>
    </>}
  </section>
}
