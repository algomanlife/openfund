import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from '../../session/useOpenfundSession'
import { pick, type AppLocale } from '../../i18n/locales'
import { TelegramIcon } from './TelegramIcon'
import './telegram.css'

/** Terminal header shortcut to the Telegram notification settings (ADR 0088).
 *  Shown to signed-in Prop users; a dot marks a linked chat. */
export default function TelegramShortcut({ locale, signedIn }: { locale: AppLocale; signedIn: boolean }) {
  const [linked, setLinked] = useState(false)
  useEffect(() => {
    if (!signedIn) { setLinked(false); return }
    let live = true
    void apiFetch('/notifications/telegram').then(r => { if (live && r.ok) setLinked(r.data?.status === 'active') }).catch(() => {})
    return () => { live = false }
  }, [signedIn])
  if (!signedIn) return null
  const label = linked
    ? pick(locale, 'اعلان‌های تلگرام فعال است', 'Telegram notifications are on')
    : pick(locale, 'دریافت اعلان‌ها در تلگرام', 'Get notifications in Telegram')
  return <Link className="of-telegram-shortcut" data-linked={linked ? 'true' : 'false'} to={`/${locale}/prop/inbox#telegram`} aria-label={label} title={label}>
    <TelegramIcon size={17} />
  </Link>
}
