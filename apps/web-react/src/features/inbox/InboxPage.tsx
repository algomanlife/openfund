import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { apiFetch, useSession } from '../../session/useOpenfundSession'
import { dirOf, intlLocale, normalizeLocale, pick } from '../../i18n/locales'
import '../purchase/purchase.css'
import TelegramSettings from './TelegramSettings'

/**
 * Trader inbox — in-app notifications and support conversations.
 * Data: GET /notifications, POST /notifications/read, GET /support/inbox,
 * GET/POST /support/inbox/:ref/thread (all session-scoped; a trader only
 * sees records linked to their own account). Delivery is by polling;
 * nothing here sends email or touches financial records. Prop users also
 * manage the Telegram channel here (TelegramSettings, ADR 0088).
 */
interface Notification { id: string; kind: string; payload: Record<string, unknown>; read_at: string | null; created_at: string }
interface Conversation { reference: string; department: string; subject: string; status: string; created_at: string; unread: number }
interface Thread {
  reference: string; status: string; subject: string; body: string; createdAt: string; total: number; nextBefore: number | null
  messages: { sequence: number; role: 'trader' | 'operator'; message: string; at: string }[]
}

const POLL_MS = 60_000

type HistoryPage<T> = { rows: T[]; more: boolean }

function mergePage<T>(current: HistoryPage<T> | null, page: T[], id: (row: T) => string, more: boolean, before?: string) {
  const previous = current?.rows ?? []
  const tail = previous.at(-1)
  // Ignore a late response from a cursor chain that was replaced by a poll.
  if (before && (!tail || id(tail) !== before)) return current
  const ids = new Set(page.map(id))
  if (!before && (!current || !more || !previous.some(row => ids.has(id(row))))) {
    // A disjoint first page must restart pagination, even if history was exhausted.
    return { rows: page, more }
  }
  const rows = new Map<string, T>()
  for (const row of before ? [...previous, ...page] : [...page, ...previous]) {
    if (!rows.has(id(row))) rows.set(id(row), row)
  }
  return { rows: [...rows.values()], more: before ? more : current?.more ?? more }
}

export default function InboxPage() {
  const session = useSession()
  return <UserInbox key={session.user?.id ?? session.status} />
}

function UserInbox() {
  const { locale: routeLocale } = useParams()
  const locale = normalizeLocale(routeLocale, 'fa')
  const t = (fa: string, en: string) => pick(locale, fa, en)
  const session = useSession()
  /* the Telegram channel covers Prop accounts only; the header shortcut links to #telegram */
  const prop = window.location.pathname.includes('/prop/')
  const hash = window.location.hash
  const [notificationPage, setNotifications] = useState<HistoryPage<Notification> | null>(null)
  const notifications = notificationPage?.rows
  const [unread, setUnread] = useState(0)
  const [ticketPage, setConversations] = useState<HistoryPage<Conversation> | null>(null)
  const conversations = ticketPage?.rows
  const [open, setOpen] = useState<string | null>(null)
  const [thread, setThread] = useState<Thread | null>(null)
  const [message, setMessage] = useState('')
  const selection = useRef(0)
  const lists = useRef(0)
  const [listFailed, setListFailed] = useState(false)
  const [ackFailed, setAckFailed] = useState(false)
  const [marking, setMarking] = useState(false)
  const [paging, setPaging] = useState(false)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const when = (value: string) => new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))

  const kindLabel: Record<string, string> = {
    payout_approved: t('درخواست پرداخت شما تأیید شد.', 'Your payout request was approved.'),
    payout_rejected: t('درخواست پرداخت شما رد شد.', 'Your payout request was rejected.'),
    payout_paid: t('پرداخت شما انجام و ثبت شد.', 'Your payout was paid and recorded.'),
    payout_simulated: t('تسویهٔ آزمایشی پرداخت انجام شد.', 'The simulated payout settlement completed.'),
    support_reply: t('پشتیبانی به پیام شما پاسخ داد.', 'Support replied to your message.'),
    challenge_passed: t('چالش شما با موفقیت قبول شد.', 'You passed your challenge.'),
    challenge_failed: t('چالش شما به دلیل نقض قانون پایان یافت.', 'Your challenge ended after a rule breach.'),
    challenge_expired: t('مهلت چالش شما به پایان رسید.', 'Your challenge expired.'),
    challenge_stage_passed: t('یک مرحله از چالش را قبول شدید.', 'You passed a challenge phase.'),
    tournament_registered: t('ثبت‌نام شما در مسابقه انجام شد.', 'You are registered for the tournament.'),
    tournament_started: t('مسابقه شروع شد و حساب شما آماده است.', 'The tournament has started and your account is ready.'),
    purchase_paid: t('پرداخت شما تأیید شد و حساب چالش شما آماده است.', 'Your payment is confirmed and your challenge account is ready.'),
  }
  const statusLabel: Record<string, string> = {
    new: t('جدید', 'New'), in_progress: t('در حال رسیدگی', 'In progress'),
    waiting_customer: t('در انتظار پاسخ شما', 'Waiting for your reply'), resolved: t('حل‌شده', 'Resolved'), closed: t('بسته‌شده', 'Closed'),
  }

  const loadLists = useCallback(async () => {
    const request = ++lists.current
    try {
      const [n, s] = await Promise.all([apiFetch('/notifications'), apiFetch('/support/inbox')])
      if (!n.ok || !s.ok) throw new Error('inbox_unavailable')
      if (request !== lists.current) return
      setNotifications(prev => mergePage(prev, n.data.notifications, row => row.id, n.data.notifications.length === 30))
      setUnread(n.data.unread)
      setConversations(prev => mergePage(prev, s.data.messages, row => row.reference, Boolean(s.data.nextBefore)))
      setListFailed(false)
    } catch { if (request === lists.current) setListFailed(true) }
  }, [])

  const [pageFailed, setPageFailed] = useState(false)
  const older = async (tickets: boolean) => {
    const cursor = tickets ? conversations?.at(-1)?.reference : notifications?.at(-1)?.id
    if (!cursor) return
    setPaging(true)
    try {
      const response = await apiFetch((tickets ? '/support/inbox' : '/notifications') + '?before=' + encodeURIComponent(cursor))
      if (!response.ok) throw new Error('history_unavailable')
      const data = response.data
      if (tickets) {
        setConversations(prev => mergePage(prev, data.messages, row => row.reference, Boolean(data.nextBefore), cursor))
      } else {
        setNotifications(prev => mergePage(prev, data.notifications, row => row.id, data.notifications.length === 30, cursor))
      }
      setPageFailed(false)
    } catch { setPageFailed(true) } finally { setPaging(false) }
  }

  useEffect(() => {
    if (session.status !== 'authenticated') return
    void loadLists()
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') void loadLists() }, POLL_MS)
    return () => { window.clearInterval(timer); selection.current++; lists.current++ }
  }, [session.status, loadLists])

  const markAllRead = async () => {
    setMarking(true)
    try {
      const r = await apiFetch('/notifications/read', { method: 'POST', body: JSON.stringify({}) })
      if (!r.ok) throw new Error('read_failed')
      setNotifications(prev => prev ? { ...prev, rows: prev.rows.map(item => ({ ...item, read_at: item.read_at ?? new Date().toISOString() })) } : null)
      setAckFailed(false)
      await loadLists()
    } catch { setAckFailed(true) } finally { setMarking(false) }
  }

  const closeThread = () => {
    selection.current++
    setOpen(null)
    setThread(null)
    setMessage('')
    setBusy(false)
    setFailed(false)
  }

  const openThread = async (reference: string, before?: number) => {
    if (open !== reference) closeThread()
    const request = ++selection.current
    setBusy(true)
    setFailed(false)
    try {
      const path = `/support/inbox/${encodeURIComponent(reference)}/thread`
      const response = await apiFetch(before == null ? path : `${path}?before=${before}`)
      if (request !== selection.current) return
      if (!response.ok || response.data.reference !== reference) throw new Error('thread_unavailable')
      const next: Thread = response.data
      setOpen(reference)
      setThread(current => before == null ? next : current?.reference === reference
        ? { ...next, messages: [...next.messages, ...current.messages] } : current)
      if (before == null && next.total) {
        const ack = await apiFetch(path, { method: 'POST', body: JSON.stringify({ action: 'read', through: next.total }) })
        if (request !== selection.current) return
        if (!ack.ok) throw new Error('read_failed')
        setConversations(prev => prev ? { ...prev, rows: prev.rows.map(item => item.reference === reference ? { ...item, unread: 0 } : item) } : null)
      }
    } catch { if (request === selection.current) setFailed(true) }
    finally { if (request === selection.current) setBusy(false) }
  }

  const reply = async () => {
    if (!open || thread?.reference !== open || busy) return
    const request = ++selection.current
    setBusy(true)
    setFailed(false)
    try {
      const response = await apiFetch(`/support/inbox/${encodeURIComponent(open)}/thread`, { method: 'POST', body: JSON.stringify({ action: 'reply', message }) })
      if (request !== selection.current) return
      if (!response.ok) throw new Error('reply_failed')
      setMessage('')
      await openThread(open)
      await loadLists()
    } catch { if (request === selection.current) setFailed(true) }
    finally { if (request === selection.current) setBusy(false) }
  }

  if (session.status !== 'authenticated') return <div className="of-purchase-page" dir={dirOf(locale)}>
    <h2>{t('صندوق پیام', 'Inbox')}</h2>
    <div className="of-empty">
      <p>{t('برای دیدن اعلان‌ها و پیام‌های پشتیبانی وارد شوید.', 'Sign in to see your notifications and support messages.')}</p>
      <button className="uk-button uk-button-primary button" onClick={() => (window as any).__ofOpenConnect?.()}>{t('اتصال کیف پول', 'Connect wallet')}</button>
    </div>
  </div>

  return <div className="of-purchase-page" dir={dirOf(locale)}>
    <h2>{t('پیام‌ها و اعلان‌ها', 'Messages and notifications')}</h2>
    {prop && <TelegramSettings locale={locale} focus={hash === '#telegram'} />}
    {ackFailed && <p role="alert">{t('علامت‌گذاری همه به‌عنوان خوانده‌شده', 'Mark all as read')} · {t('خطا', 'Error')}</p>}
    {(listFailed || pageFailed || failed) && <p role="alert">{t('بارگذاری یا ارسال پیام ناموفق بود.', 'Could not load or send messages.')}</p>}

    <section className="uk-card uk-card-default uk-card-body uk-card-small of-reward-block" aria-label={t('اعلان‌ها', 'Notifications')}>
      <div className="of-reward-head">
        <h3>{t('اعلان‌ها', 'Notifications')}</h3>
        {unread > 0 && <button className="uk-button uk-button-text of-profile-plainbtn" type="button" disabled={marking} onClick={() => void markAllRead()}>
          {t('علامت‌گذاری همه به‌عنوان خوانده‌شده', 'Mark all as read')}
        </button>}
      </div>
      {notifications && !notifications.length && <p>{t('اعلانی ندارید.', 'You have no notifications.')}</p>}
      <ol>{notifications?.map(item => <li key={item.id} data-unread={item.read_at ? undefined : 'true'}>
        <strong>{kindLabel[item.kind] ?? t('اعلان تازه برای حساب شما.', 'New notification for your account.')}</strong>{' '}
        <time dateTime={item.created_at}>{when(item.created_at)}</time>
        {typeof item.payload.reference === 'string' && <> <button className="uk-button uk-button-text of-profile-plainbtn" type="button"
          onClick={() => void openThread(item.payload.reference as string)}><bdi dir="ltr">{item.payload.reference}</bdi></button></>}
        {typeof item.payload.tournament === 'string' && <> <Link className="uk-button uk-button-text of-profile-plainbtn" to={`/${locale}/tournament`}>{t('دیدن مسابقه', 'View tournament')}</Link></>}
        {!item.read_at && <>{' '}<span className="of-status pending">{t('جدید', 'New')}</span></>}
      </li>)}</ol>
      {notificationPage?.more && <button type="button" className="uk-button uk-button-default uk-button-small" disabled={paging} onClick={() => void older(false)}>{t('بیشتر', 'More')} · {t('اعلان‌ها', 'Notifications')}</button>}
    </section>

    <section className="uk-card uk-card-default uk-card-body uk-card-small of-reward-block" aria-label={t('پیام‌های پشتیبانی', 'Support messages')}>
      <h3>{t('پیام‌های پشتیبانی', 'Support messages')}</h3>
      {conversations && !conversations.length && <p>{t('هنوز پیامی به پشتیبانی نفرستاده‌اید.', 'You have not contacted support yet.')}</p>}
      <ul>{conversations?.map(item => <li key={item.reference}>
        <button className="uk-button uk-button-text of-profile-plainbtn" type="button" onClick={() => void openThread(item.reference)}>{item.subject}</button>{' '}
        <bdi dir="ltr">{item.reference}</bdi>{' '}
        <span className="of-status">{statusLabel[item.status] ?? item.status}</span>
        {item.unread > 0 && <>{' · '}<span className="of-status pending">{t('پاسخ تازه', 'New reply')}</span></>}
      </li>)}</ul>
      {ticketPage?.more && <button type="button" className="uk-button uk-button-default uk-button-small" disabled={paging} onClick={() => void older(true)}>{t('بیشتر', 'More')} · {t('پیام‌های پشتیبانی', 'Support messages')}</button>}
    </section>

    {thread && open && <section className="uk-card uk-card-default uk-card-body uk-card-small of-reward-block" aria-label={t('گفت‌وگوی پشتیبانی', 'Support conversation')}>
      <div className="of-reward-head">
        <h3>{thread.subject}</h3>
        <button className="uk-button uk-button-text of-profile-plainbtn" type="button" onClick={closeThread}>{t('بستن', 'Close')}</button>
      </div>
      <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{thread.body}</p>
      {thread.nextBefore != null && <button className="uk-button uk-button-default uk-button-small" disabled={busy} type="button" onClick={() => void openThread(open, thread.nextBefore!)}>
        {t('پیام‌های قدیمی‌تر', 'Older messages')}
      </button>}
      <ol>{thread.messages.map(item => <li key={item.sequence}>
        <strong>{item.role === 'operator' ? t('پشتیبانی اوپن‌فاند', 'Openfund support') : t('شما', 'You')}</strong>{' '}
        <time dateTime={item.at}>{when(item.at)}</time>
        <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{item.message}</p>
      </li>)}</ol>
      {thread.status !== 'closed'
        ? <form onSubmit={event => { event.preventDefault(); void reply() }}>
          <label>{t('پیام', 'Message')} <textarea disabled={busy} className="uk-textarea" value={message} maxLength={2000} onChange={event => setMessage(event.target.value)} required /></label>
          <button className="uk-button uk-button-primary button" disabled={busy || !message.trim()} type="submit">{t('ارسال پیام', 'Send message')}</button>
        </form>
        : <p>{t('این گفت‌وگو بسته شده است.', 'This conversation is closed.')}</p>}
    </section>}
  </div>
}
