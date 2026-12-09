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
  /* One card: title and hint, the reference field with its button on the
     same row, then a footer that separates "read only" from the wallet
     action (owner report 2026-12-07: the button, note and wallet link were
     stacked loosely with no hierarchy). */
  return <section className="co-section co-thread-lookup" aria-labelledby="thread-lookup-title">
    <div className="uk-card uk-card-default uk-card-body co-lookup-card">
      <div className="co-lookup-head">
        <span className="co-lookup-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H10l-4 4v-4h0A2.5 2.5 0 0 1 4 13.5z" /><path d="M8.5 9h7M8.5 12h4.5" /></svg></span>
        <div>
          <h2 id="thread-lookup-title">{tx(locale, T.title)}</h2>
          <p id="thread-lookup-hint">{tx(locale, T.hint)}</p>
        </div>
      </div>
      <form className="co-form co-lookup-form" onSubmit={lookup} aria-describedby="thread-lookup-hint">
        <label className="co-field"><span>{tx(locale, F.reference)}</span>
          <input className="uk-input" name="supportReference" dir="ltr" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={16} required value={reference}
            placeholder="OF-000000-XXXXXX"
            onChange={event => { request.current++; setReference(event.target.value); setThread(null); setError(null); setBusy(false) }} />
        </label>
        <button className="uk-button uk-button-primary button co-lookup-submit" type="submit" disabled={busy || !reference.trim()} aria-busy={busy}>
          {tx(locale, busy ? T.loading : T.lookup)}
        </button>
      </form>
      {error && <p className="co-error" role="alert">{error}</p>}
      <div className="co-lookup-foot">
        <p className="co-muted"><svg className="co-lookup-lock" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="7" width="10" height="7" rx="1.6" /><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" /></svg>{tx(locale, T.readOnly)}</p>
        {session.status === 'authenticated'
          ? <Link className="uk-button uk-button-text text-link co-lookup-connect" to={`/${locale}/inbox`}>{tx(locale, T.inbox)}</Link>
          : <button className="uk-button uk-button-text text-link co-lookup-connect" type="button" onClick={() => (window as any).__ofOpenConnect?.()}>{tx(locale, T.connect)}</button>}
      </div>
    </div>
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
