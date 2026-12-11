import { planDisplayName } from '../data/planNames'
import { currentLocale, dirOf, pick } from '../i18n/locales'
import { createPortal } from 'react-dom'
import { useEffect, useRef, useState } from 'react'
import type { OpenfundChallenge, OpenfundUser } from './useOpenfundSession'
import DirArrow from '../ui/DirArrow'
import FundedAgreementCard from './FundedAgreementCard'

/**
 * Account panel — authenticated user profile + challenge list (fa/en).
 * Rendered as a portal dialog; opened from the wallet area when the session
 * is authenticated. Only the session owner's data is ever displayed
 * (backend enforces ownership — this is presentation only).
 *
 * Phase 1: editable display name + avatar (PATCH /auth/profile). The wallet
 * identity itself is immutable — one wallet = one Openfund user.
 */
/* challenge status: tone for the status pill (labels are written out in the panel) */
const STATUS_TONE: Record<string, 'live' | 'ok' | 'bad' | 'idle'> = {
  created: 'idle', started: 'live', passed: 'ok', failed: 'bad', expired: 'idle', cancelled: 'idle'
}

const AVATAR_MAX = 256 * 1024

/* With no picture the avatar is drawn from the wallet address: two hues
   and the first letter of the name (or the address), never a bare "?" */
function walletHues(seed: string) {
  const hex = (seed || '').replace(/^0x/i, '').toLowerCase()
  const a = parseInt(hex.slice(0, 6) || '82e7bd', 16) || 0, b = parseInt(hex.slice(-6) || '3fb98a', 16) || 0
  return [a % 360, (b % 360 + 140) % 360]
}

export function Avatar({ url, displayName, size = 64, seed = '' }: { url: string | null, displayName: string | null, size?: number, seed?: string }) {
  if (url) return <img className="of-avatar" src={url} alt="" width={size} height={size} style={{ width: size, height: size }} />
  const base = (displayName || '').trim() || seed.replace(/^0x/i, '')
  const initial = base.slice(0, 1).toUpperCase() || '·'
  const [h1, h2] = walletHues(seed || base)
  return <span className="of-avatar of-avatar-fallback" style={{
    width: size, height: size, minWidth: size, minHeight: size, fontSize: Math.round(size / 2.6),
    ...(seed ? { background: `linear-gradient(135deg, hsl(${h1} 55% 32%), hsl(${h2} 60% 22%))`, color: '#f1f7f3' } : {})
  }}>{initial}</span>
}

function CopyValue({ value, label, shown }: { value: string, label: string, shown: string }) {
  const [done, setDone] = useState(false)
  return <button type="button" className="uk-button uk-button-text of-profile-copy" title={value} aria-label={label}
    onClick={() => { void navigator.clipboard?.writeText(value).then(() => { setDone(true); window.setTimeout(() => setDone(false), 1400) }) }}>
    <bdi dir="ltr">{shown}</bdi>
    <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">{done
      ? <path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      : <path d="M5.5 5.5h7v7h-7zM3.5 10.5v-7h7" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />}</svg>
  </button>
}

export function ProfilePanel(props: {
  user: OpenfundUser
  challenges: OpenfundChallenge[]
  onLogout: () => void
  onClose: () => void
  updateProfile?: (patch: { displayName?: string | null, avatarUrl?: string | null }) => Promise<unknown>
  reload?: () => Promise<unknown>
}) {
  const { user, challenges, onLogout, onClose, updateProfile, reload } = props
  const locale = currentLocale()
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { dialog.current?.showModal() }, [])

  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(user.displayName || '')
  const [avatar, setAvatar] = useState<string | null>(user.avatarUrl)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const t = (fa: string, en: string) => pick(locale, fa, en)
  const fmtDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString(t('fa-IR', 'en-US')) : '—')

  const pickAvatar = (file: File | null | undefined) => {
    setErr(null)
    if (!file) return
    if (!/^image\/(png|jpe?g|webp|gif)$/.test(file.type)) { setErr(t('فقط تصویر PNG/JPG/WebP/GIF', 'PNG/JPG/WebP/GIF images only')); return }
    if (file.size > AVATAR_MAX) { setErr(t('حجم تصویر باید زیر ۲۵۶ کیلوبایت باشد', 'Image must be under 256 KB')); return }
    const reader = new FileReader()
    reader.onload = () => setAvatar(String(reader.result))
    reader.readAsDataURL(file)
  }

  const save = async () => {
    if (!updateProfile) return
    setBusy(true); setErr(null)
    try {
      const patch: { displayName?: string | null, avatarUrl?: string | null } = {}
      if (name.trim() !== (user.displayName || '')) patch.displayName = name.trim() || null
      if (avatar !== user.avatarUrl) patch.avatarUrl = avatar
      if (Object.keys(patch).length) await updateProfile(patch)
      await reload?.()
      setEditing(false)
    } catch (e: any) {
      setErr(String(e?.message || e).includes('invalid_display_name') ? t('نام نمایشی نامعتبر (۱ تا ۶۰ نویسه)', 'Invalid display name (1–60 chars)') : t('ذخیره ناموفق بود', 'Could not save'))
    } finally { setBusy(false) }
  }

  return createPortal(
    <div
      className="of-profile-overlay"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <dialog ref={dialog} onCancel={onClose} onClick={e => {
        const rect = e.currentTarget.getBoundingClientRect()
        if (e.target === e.currentTarget && (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom)) onClose()
      }} className="of-profile" aria-labelledby="of-profile-title" dir={dirOf(locale)}>
        <div className="of-profile-top">
          <h2 id="of-profile-title" className="of-profile-kicker">{t('حساب اوپن‌فاند', 'Openfund Account')}</h2>
          <button className="uk-close dialog-close of-profile-close" onClick={onClose} aria-label={t('بستن', 'Close')}>×</button>
        </div>

        <section className="of-profile-hero">
          {!editing ? <>
            <div className="of-profile-avatarwrap">
              <Avatar url={user.avatarUrl} displayName={user.displayName} seed={user.walletAddress} size={68} />
              <i className="of-profile-presence" data-tone={user.status === 'active' ? 'ok' : 'bad'} aria-hidden="true" />
            </div>
            <div className="of-profile-identity of-profile-headinfo">
              {user.displayName
                ? <b className="of-profile-name" dir="auto">{user.displayName}</b>
                : <b className="of-profile-name of-profile-noname">{t('نام نمایشی تعیین نشده', 'No display name yet')}</b>}
              <CopyValue value={user.walletAddress} label={t('کپی آدرس کیف پول', 'Copy wallet address')}
                shown={`${user.walletAddress.slice(0, 6)}…${user.walletAddress.slice(-4)}`} />
              <div className="of-profile-badges">
                <span className="uk-label of-profile-pill" data-tone={user.status === 'active' ? 'ok' : 'bad'}>
                  {user.status === 'active' ? t('فعال', 'Active') : t('معلق', 'Suspended')}</span>
                <span className="uk-label of-profile-pill" data-tone="idle">{t('عضو از', 'Member since')} {fmtDate(user.createdAt)}</span>
              </div>
            </div>
            <button className="uk-button uk-button-default uk-button-small of-profile-editbtn"
              onClick={() => { setEditing(true); setName(user.displayName || ''); setAvatar(user.avatarUrl) }}>
              <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path d="M3 11.5V13h1.5l7-7L10 4.5l-7 7zM9 5.5l1.5 1.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" /></svg>
              {t('ویرایش نام و تصویر', 'Edit name & avatar')}
            </button>
          </> : (
            <div className="of-profile-editform">
              <label className="of-profile-field">
                <span>{t('نام نمایشی', 'Display name')}</span>
                <input className="uk-input" dir="auto" maxLength={60} value={name} onChange={e => setName(e.target.value)}
                  placeholder={t('نامی که دیگران می‌بینند', 'Name others will see')} />
              </label>
              <div className="of-profile-field">
                <span>{t('تصویر', 'Avatar')}</span>
                <div className="of-profile-avatarrow">
                  <Avatar url={avatar} displayName={name} seed={user.walletAddress} size={44} />
                  <label className="uk-button uk-button-default uk-button-small of-profile-filebtn">
                    {t('انتخاب تصویر', 'Choose image')}
                    <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden
                      onChange={e => pickAvatar(e.target.files?.[0])} />
                  </label>
                  {avatar && <button className="uk-button uk-button-text of-profile-plainbtn" onClick={() => setAvatar(null)}>{t('حذف', 'Remove')}</button>}
                </div>
                <small className="of-profile-hint">{t('PNG، JPG، WebP یا GIF تا ۲۵۶ کیلوبایت', 'PNG, JPG, WebP or GIF up to 256 KB')}</small>
              </div>
              {err && <p className="of-profile-error" role="alert">{err}</p>}
              <div className="of-profile-formactions">
                <button className="uk-button uk-button-primary button" disabled={busy} onClick={save}>{busy ? '…' : t('ذخیره', 'Save')}</button>
                <button className="uk-button uk-button-text of-profile-plainbtn" disabled={busy} onClick={() => { setEditing(false); setErr(null) }}>{t('انصراف', 'Cancel')}</button>
              </div>
            </div>
          )}
        </section>

        <dl className="of-profile-facts">
          <div><dt>{t('چالش‌ها', 'Challenges')}</dt><dd>{challenges.length}</dd></div>
          <div><dt>{t('در جریان', 'In progress')}</dt><dd>{challenges.filter(c => c.status === 'started').length}</dd></div>
          <div><dt>{t('قبول‌شده', 'Passed')}</dt><dd>{challenges.filter(c => c.status === 'passed').length}</dd></div>
          <div><dt>{t('آخرین ورود', 'Last login')}</dt><dd className="of-profile-date">{fmtDate(user.lastLoginAt)}</dd></div>
        </dl>

        <div className="of-profile-rows">
          <div><span>{t('کیف پول', 'Wallet')}</span>
            <CopyValue value={user.walletAddress} label={t('کپی آدرس کیف پول', 'Copy wallet address')}
              shown={`${user.walletAddress.slice(0, 10)}…${user.walletAddress.slice(-8)}`} /></div>
          <div><span>{t('شناسه کاربر', 'User ID')}</span>
            <CopyValue value={user.id} label={t('کپی شناسه کاربر', 'Copy user ID')} shown={`${user.id.slice(0, 8)}…${user.id.slice(-4)}`} /></div>
          <div><span>{t('تاریخ عضویت', 'Registered')}</span><b>{fmtDate(user.createdAt)}</b></div>
        </div>

        <FundedAgreementCard />

        <section className="of-profile-section">
          <h3>{t('چالش‌های من', 'My challenges')} <i className="of-count">{challenges.length}</i></h3>
          {challenges.length === 0 ? (
            <div className="of-profile-empty">
              <p>{t('هنوز چالشی نداری. از صفحهٔ چلنج‌ها یک پلن انتخاب و خرید کن.',
                'No challenges yet. Pick a plan on the Challenges page to purchase one.')}</p>
              <a className="uk-button uk-button-default uk-button-small" href={`/${locale}/challenges`} onClick={onClose}>
                {t('مشاهدهٔ چلنج‌ها', 'View challenges')} <DirArrow kind="forward" /></a>
            </div>
          ) : (
            <ul className="of-challenges">
              {challenges.map(c => {
                const label = ({
                  created: t('در انتظار شروع', 'Not started'), started: t('در جریان', 'In progress'),
                  passed: t('قبول‌شده', 'Passed'), failed: t('ناموفق', 'Failed'),
                  expired: t('منقضی', 'Expired'), cancelled: t('لغوشده', 'Cancelled')
                } as Record<string, string>)[c.status] || c.status
                return <li key={c.id}>
                  <a href={`/${locale}/prop/dashboard?account=${encodeURIComponent(c.id)}`} onClick={onClose}>
                    <span className="of-challenge-main">
                      <b>{planDisplayName(locale, c.plan_name)}</b>
                      <small><bdi dir="ltr">{c.id.slice(0, 8)}</bdi> · {fmtDate(c.started_at || c.created_at)}</small>
                    </span>
                    <span className="uk-label of-profile-pill" data-tone={STATUS_TONE[c.status] || 'idle'}>{label}</span>
                  </a>
                </li>
              })}
            </ul>
          )}
        </section>

        <div className="of-profile-actions">
          {/* Perpetual is hidden from the interface while the product is inactive */}
          {(['prop'] as const).map(product => <a key={product} className="uk-button uk-button-primary button"
            href={`/${locale}/${product}/dashboard`} onClick={onClose}>{product === 'prop' ? t('ورود به داشبورد پراپ', 'Open Prop dashboard') : 'Openfund Perpetual'} <DirArrow kind="external" />
          </a>)}
          <button className="uk-button uk-button-default button danger" onClick={onLogout}>
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M6.5 3H3.5v10h3M10 5l3 3-3 3M13 8H6.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
            {t('خروج از حساب', 'Sign out')}</button>
        </div>
      </dialog>
    </div>,
    document.body
  )
}
