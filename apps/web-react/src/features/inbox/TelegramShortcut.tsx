import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from '../../session/useOpenfundSession'
import { pick, type AppLocale } from '../../i18n/locales'
import { TelegramIcon } from './TelegramIcon'
import './telegram.css'

/** Terminal header shortcut to the Telegram notification settings (ADR 0088).
 *  Shown to signed-in Prop users; a dot marks a linked chat. The label collapses
 *  to the icon on narrow headers. */
export default function TelegramShortcut({ locale, signedIn }: { locale: AppLocale; signedIn: boolean }) {
  const [linked, setLinked] = useState(false)
  useEffect(() => {
    if (!signedIn) { setLinked(false); return }
    let live = true
    void apiFetch('/notifications/telegram').then(r => { if (live && r.ok) setLinked(r.data?.status === 'active') }).catch(() => {})
    return () => { live = false }
  }, [signedIn])
  if (!signedIn) return null
  const text = pick(locale, 'دریافت اعلان‌ها در تلگرام', 'Get notifications in Telegram')
  const label = linked ? pick(locale, 'اعلان‌های تلگرام فعال است', 'Telegram notifications are on') : text
  /* Same chip as the account switch beside it (.of-account-switch-trigger with an
     .of-account-glyph tile), tinted Telegram blue instead of mint. */
  return <Link className="of-account-switch-trigger of-telegram-shortcut" data-linked={linked ? 'true' : 'false'} to={`/${locale}/prop/inbox#telegram`} aria-label={label} title={label}>
    <span className="of-account-glyph of-telegram-glyph" aria-hidden="true"><TelegramIcon size={14} /></span>
    <span className="of-account-switch-name of-telegram-shortcut-text">{text}</span>
  </Link>
}
