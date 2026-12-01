import { useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch, useSession } from '../../session/useOpenfundSession'
import { intlLocale } from '../../i18n/locales'
import { tx, type Locale } from '../information/content'
import { departments, threadCopy as T, formCopy as F, formErrors as E } from './contactContent'

interface PublicThread {
  subject: string; department: string; status: string; createdAt: string
  messages: { role: 'trader' | 'operator'; message: string; at: string }[]
}

/** A reference grants read access only; authenticated replies stay in InboxPage. */
export default function ContactThreadLookup({ locale }: { locale: Locale }) {
  const session = useSession()
  const [reference, setReference] = useState('')
  const [thread, setThread] = useState<PublicThread | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const request = useRef(0)
  const when = (at: string) => new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(at))
  const lookup = async (event: FormEvent) => {
    event.preventDefault()
    const id = ++request.current
    setThread(null); setError(null); setBusy(true)
    try {
      const r = await apiFetch(`/support/threads/${encodeURIComponent(reference.trim().toUpperCase())}`)
      if (id !== request.current) return
      if (r.ok) setThread(r.data)
      else setError(tx(locale, r.status === 404 ? T.notFound : r.status === 429 ? E.rate_limited : T.unavailable))
    } catch { if (id === request.current) setError(tx(locale, T.unavailable)) }
    finally { if (id === request.current) setBusy(false) }
  }
  return <section className="co-section co-thread-lookup" aria-labelledby="thread-lookup-title">
    <h2 id="thread-lookup-title">{tx(locale, T.title)}</h2>
    <p id="thread-lookup-hint">{tx(locale, T.hint)}</p>
    <form className="co-form" onSubmit={lookup} aria-describedby="thread-lookup-hint">
      <label className="co-field"><span>{tx(locale, F.reference)}</span>
        <input name="supportReference" dir="ltr" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={16} required value={reference}
          onChange={event => { request.current++; setReference(event.target.value); setThread(null); setError(null); setBusy(false) }} />
      </label>
      <div className="co-actions start"><button className="button" type="submit" disabled={busy || !reference.trim()} aria-busy={busy}>
        {tx(locale, busy ? T.loading : T.lookup)}
      </button></div>
    </form>
    {error && <p className="co-error" role="alert">{error}</p>}
    <p className="co-muted">{tx(locale, T.readOnly)}</p>
    {session.status === 'authenticated'
      ? <Link className="text-link" to={`/${locale}/inbox`}>{tx(locale, T.inbox)}</Link>
      : <button className="text-link" type="button" onClick={() => (window as any).__ofOpenConnect?.()}>{tx(locale, T.connect)}</button>}
    {thread && <article className="co-public-thread" aria-live="polite" aria-label={tx(locale, T.conversation)}>
      <h3 dir="auto">{thread.subject}</h3>
      <p>{tx(locale, departments.find(d => d.key === thread.department)?.title)}{' · '}
        {tx(locale, T.status[thread.status as keyof typeof T.status])}{' · '}
        <bdi><time dateTime={thread.createdAt}>{when(thread.createdAt)}</time></bdi></p>
      <ol>{thread.messages.map((item, i) => <li key={i}>
        <strong>{tx(locale, item.role === 'operator' ? T.operator : T.submitter)}</strong>{' · '}
        <bdi><time dateTime={item.at}>{when(item.at)}</time></bdi>
        <p dir="auto">{item.message}</p>
      </li>)}</ol>
    </article>}
  </section>
}
