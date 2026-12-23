import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { dirOf, pick, type AppLocale } from '../../i18n/locales'
import { compactCount, reservedBox, textParts, timeAgo, type Box, type CommunityFeed, type CommunityPost } from './communityFeed'
import './community-news.css'

const X_LOGO = 'M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z'
const external = { target: '_blank', rel: 'noopener noreferrer nofollow' } as const
const REFRESH_MS = 10 * 60_000

/** Community news of the selected market (ADR 0090). The tab lives in the
 *  workspace's market-data panel, but the posts are drawn here, in the page
 *  itself, over the space that panel reserves: X forbids showing its content
 *  inside a frame. */
export function CommunityNews({ frame, workspace, locale }: { frame: RefObject<HTMLIFrameElement | null>; workspace: Document | null; locale: AppLocale }) {
  const [markets, setMarkets] = useState<string[]>([])
  const [market, setMarket] = useState('')
  const [box, setBox] = useState<Box | null>(null)
  const covered = markets.includes(market)

  useEffect(() => {
    let active = true
    const load = () => fetch('/api/community-news/markets', { credentials: 'omit' }).then(r => (r.ok ? r.json() : null))
      .then(data => { if (active && Array.isArray(data?.markets)) setMarkets(data.markets) }).catch(() => { /* the tab stays as it is */ })
    void load()
    const timer = setInterval(load, REFRESH_MS)
    return () => { active = false; clearInterval(timer) }
  }, [])

  /* follow the selected market */
  useEffect(() => {
    const pair = workspace?.getElementById('cur-pair')
    if (!pair) return
    const read = () => setMarket(pair.textContent?.trim() ?? '')
    read()
    const observer = new MutationObserver(read)
    observer.observe(pair, { childList: true, characterData: true, subtree: true })
    return () => observer.disconnect()
  }, [workspace])

  /* the tab exists only for covered markets; leaving one returns to the book */
  useEffect(() => {
    const tab = workspace?.getElementById('book-tab-community')
    if (!tab) return
    if (!covered && tab.getAttribute('aria-selected') === 'true') workspace?.querySelector<HTMLElement>('[data-book-tab="book"]')?.click()
    tab.hidden = !covered
  }, [workspace, covered])

  /* keep the panel exactly over its reserved space */
  useEffect(() => {
    const slot = workspace?.getElementById('community-view'), view = workspace?.defaultView
    if (!slot || !view) return
    let queued = 0
    const place = () => {
      queued = 0
      const next = frame.current && slot.isConnected ? reservedBox(slot, frame.current) : null
      setBox(old => (old && next && old.left === next.left && old.top === next.top && old.width === next.width && old.height === next.height ? old : next))
    }
    const queue = () => { if (!queued) queued = requestAnimationFrame(place) }
    const sizes = new ResizeObserver(queue)
    for (const node of [slot, workspace.body, workspace.querySelector('.workspace')]) if (node) sizes.observe(node)
    const changes = new MutationObserver(queue)
    changes.observe(workspace.documentElement, { subtree: true, attributes: true,
      attributeFilter: ['open', 'hidden', 'dir', 'data-workspace-view', 'data-layout', 'data-hide-book', 'data-trade-side'] })
    workspace.addEventListener('scroll', queue, true)
    addEventListener('resize', queue)
    queue()
    return () => {
      cancelAnimationFrame(queued); sizes.disconnect(); changes.disconnect()
      workspace.removeEventListener('scroll', queue, true); removeEventListener('resize', queue); setBox(null)
    }
  }, [workspace, frame])

  return covered && box ? <CommunityPanel key={market} market={market} box={box} locale={locale} /> : null
}

function CommunityPanel({ market, box, locale }: { market: string; box: Box; locale: AppLocale }) {
  const t = (fa: string, en: string) => pick(locale, fa, en)
  const [feed, setFeed] = useState<CommunityFeed | null>(null)
  const [status, setStatus] = useState<'loading' | 'done' | 'failed'>('loading')
  const request = useRef<AbortController | null>(null)
  const load = useCallback(() => {
    request.current?.abort()
    const controller = request.current = new AbortController()
    fetch(`/api/community-news?${new URLSearchParams({ market })}`, { signal: controller.signal, credentials: 'omit' })
      .then(r => { if (!r.ok) throw Error('unavailable'); return r.json() })
      .then(data => { if (!Array.isArray(data?.posts)) throw Error('unavailable'); setFeed(data); setStatus('done') })
      .catch(() => { if (!controller.signal.aborted) { setFeed(null); setStatus('failed') } })
  }, [market])
  useEffect(() => {
    load()
    const timer = setInterval(load, REFRESH_MS)
    return () => { clearInterval(timer); request.current?.abort() }
  }, [load])

  return (
    <section className="of-community" dir={dirOf(locale)} lang={locale} style={box} aria-label={t('اخبار جامعه', 'Community news')}>
      <header>
        <a href="https://x.com" {...external} aria-label="X"><svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="currentColor" d={X_LOGO} /></svg></a>
        <span>{t('پست‌های پربازدید', 'Prominent posts')}</span>
        <bdi dir="ltr">{market}</bdi>
      </header>
      <div className="of-community-list" tabIndex={0} role="region" aria-label={t('پست‌های پربازدید', 'Prominent posts')} aria-busy={status === 'loading'}>
        {status === 'loading' && <p className="of-community-state" role="status">{t('در حال بارگذاری…', 'Loading…')}</p>}
        {status === 'failed' && <div className="of-community-state" role="status">
          <p>{t('اخبار جامعه فعلاً در دسترس نیست.', 'Community news is not available right now.')}</p>
          <button type="button" className="uk-button uk-button-default uk-button-small" onClick={() => { setStatus('loading'); load() }}>{t('تلاش دوباره', 'Try again')}</button>
        </div>}
        {feed?.state === 'stale' && <p className="of-community-stale" role="status">{t('این پست‌ها به‌روز نیستند؛ آخرین دریافت:', 'These posts are not up to date. Last received:')} <time dateTime={feed.updatedAt}>{timeAgo(feed.updatedAt, locale)}</time></p>}
        {feed && !feed.posts.length && <p className="of-community-state" role="status">{t('فعلاً پست پربازدیدی برای این نماد نیست.', 'No prominent posts for this market right now.')}</p>}
        {feed?.posts.map(post => <Post key={post.id} post={post} locale={locale} />)}
      </div>
      <p className="of-community-note">{t('نظر دیگران است، نه خبر رسمی و نه توصیهٔ سرمایه‌گذاری.', 'Third-party views. Not official news or investment advice.')}</p>
    </section>
  )
}

function Post({ post, locale }: { post: CommunityPost; locale: AppLocale }) {
  const t = (fa: string, en: string) => pick(locale, fa, en)
  const { author, metrics } = post
  const counts: [string, number][] = [[t('بازدید', 'Views'), metrics.views], [t('پسند', 'Likes'), metrics.likes], [t('بازنشر', 'Reposts'), metrics.reposts + metrics.quotes]]
  return (
    <article>
      <div className="of-community-by">
        <a href={author.url} {...external} tabIndex={-1} aria-hidden="true">
          {author.avatar ? <img src={author.avatar} width="28" height="28" alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" /> : <span className="of-community-avatar" />}
        </a>
        <a className="of-community-author" href={author.url} {...external}><b><bdi>{author.name}</bdi></b><bdi dir="ltr">@{author.username}</bdi></a>
        <a className="of-community-time" href={post.url} {...external}>
          <time dateTime={post.createdAt} title={new Date(post.createdAt).toLocaleString(`${locale}-u-nu-latn`)}>{timeAgo(post.createdAt, locale)}</time>
          {post.edited && <span>{t('ویرایش‌شده', 'Edited')}</span>}
        </a>
      </div>
      <p className="of-community-text" dir="auto" lang="en">{textParts(post).map((part, i) => (part.href ? <a key={i} href={part.href} {...external}>{part.text}</a> : part.text))}</p>
      <dl>{counts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd dir="ltr">{compactCount(value)}</dd></div>)}</dl>
    </article>
  )
}
