import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import InformationShell, { useInformationLocale } from '../information/InformationShell'
import { tx, type Localized } from '../information/content'
import { mountHeroSolar } from '../home/heroSolar'
import { productMark } from '../navigation/products'
import { PRODUCT_PAGES, productCopy, type ProductAction, type ProductArt, type ProductPageId } from './productPages'
import '../home/platform-orbs.css'
import './product-landing.css'

/* /:locale/bots, /:locale/charts and /:locale/trade: one layout for the
   three products, the same rhythm as the Openfund Prop page (owner request
   2026-12-13). Each product draws its own live hero piece (ProductArt):
   Open Bot routes an alert to an order, Open Chart cycles symbol tabs over
   a drawing chart, Open Trade assembles its four-pane window. All motion is
   CSS, pauses off screen and is still under prefers-reduced-motion. */

const ARROW = <svg className="of-arrow" data-arrow="forward" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path d="M3 8h10M9 4l4 4-4 4" /></svg>
const ARROW_DOWN = <svg className="of-arrow" data-arrow="forward-down" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path d="M4 4l8 8M12 6v6H6" /></svg>

function useHref(locale: string) {
  return (action: ProductAction) => (action.external ? action.href : `/${locale}/${action.href}`)
}

function ActionLink({ action, className, locale, children }: { action: ProductAction; className: string; locale: string; children: ReactNode }) {
  const href = useHref(locale)(action)
  return action.external
    ? <a className={className} href={href} target="_blank" rel="noopener">{children}</a>
    : <a className={className} href={href}>{children}</a>
}

/* ---- hero art ------------------------------------------------------------ */

/** Open Bot: an alert travels from the source, through the rule, to the order. */
function BotArt({ t }: { t: (v: Localized) => string }) {
  return <div className="pl-art pl-art-bot" aria-hidden="true">
    <svg viewBox="0 0 420 150" className="pl-flow">
      <defs>
        <linearGradient id="pl-flow-line" x1="0" x2="1"><stop offset="0" stopColor="currentColor" stopOpacity=".1" /><stop offset=".5" stopColor="currentColor" stopOpacity=".55" /><stop offset="1" stopColor="currentColor" stopOpacity=".1" /></linearGradient>
      </defs>
      <path className="pl-flow-path" d="M40 75 C110 75 120 30 210 30 S310 120 380 75" fill="none" stroke="url(#pl-flow-line)" strokeWidth="1.4" />
      <path className="pl-flow-path is-under" d="M40 75 C110 75 120 120 210 120 S310 30 380 75" fill="none" stroke="url(#pl-flow-line)" strokeWidth="1" />
      <circle className="pl-flow-dot" r="3.2"><animateMotion dur="3.6s" repeatCount="indefinite" path="M40 75 C110 75 120 30 210 30 S310 120 380 75" /></circle>
      <circle className="pl-flow-dot is-late" r="2.4"><animateMotion dur="3.6s" begin="1.8s" repeatCount="indefinite" path="M40 75 C110 75 120 120 210 120 S310 30 380 75" /></circle>
      {[40, 210, 380].map((x, i) => <g key={x} className={`pl-node n${i}`} transform={`translate(${x} ${i === 1 ? 30 : 75})`}>
        <circle className="pl-node-halo" r="17" /><circle className="pl-node-core" r="9" />
      </g>)}
    </svg>
    <ul className="pl-log">
      <li><b>{t(productCopy.alert)}</b><span dir="ltr">BTC · CHoCH</span><em dir="ltr">12:04:09</em></li>
      <li><b>{t(productCopy.rule)}</b><span dir="ltr">open long</span><em dir="ltr">12:04:09</em></li>
      <li><b>{t(productCopy.order)}</b><span dir="ltr">Hyperliquid</span><em dir="ltr">12:04:10</em></li>
    </ul>
  </div>
}

const CANDLES = [[52, 40, 60, 34], [40, 46, 52, 36], [46, 30, 50, 26], [30, 36, 42, 24], [36, 22, 40, 18], [22, 28, 34, 16], [28, 18, 30, 12], [18, 24, 28, 14], [24, 14, 26, 8], [14, 20, 24, 10], [20, 10, 22, 6], [10, 8, 14, 4]]
/** Open Chart: candles draw in one by one; the symbol tabs take turns. */
function ChartArt() {
  return <div className="pl-art pl-art-chart" aria-hidden="true">
    <div className="pl-tabs" dir="ltr"><span>BTC</span><span>EUR/USD</span><span>XAU</span><i /></div>
    <svg viewBox="0 0 252 70" className="pl-candles" preserveAspectRatio="none">
      <path className="pl-grid" d="M0 17.5H252M0 35H252M0 52.5H252" />
      {CANDLES.map(([o, c, h, l], i) => {
        const x = 8 + i * 20.5, up = c < o
        return <g key={i} className={up ? 'is-up' : 'is-down'} style={{ '--i': i } as CSSProperties}>
          <line x1={x + 4} x2={x + 4} y1={l} y2={h} /><rect x={x} y={Math.min(o, c)} width="8" height={Math.max(2, Math.abs(o - c))} rx="1" />
        </g>
      })}
      <path className="pl-cross" d="M0 30H252" />
    </svg>
  </div>
}

/** Open Trade: the window assembles: watchlist, four charts, then the ticket. */
function TradeArt() {
  return <div className="pl-art pl-art-trade" aria-hidden="true">
    <div className="pl-window">
      <div className="pl-watch">{[0, 1, 2, 3, 4].map(i => <i key={i} style={{ '--i': i } as CSSProperties} />)}</div>
      <div className="pl-panes">{[0, 1, 2, 3].map(i => <div key={i} className="pl-pane" style={{ '--i': i } as CSSProperties}>
        <svg viewBox="0 0 100 40" preserveAspectRatio="none"><path d={['M0 32L14 28L26 30L40 20L54 24L68 12L82 16L100 6', 'M0 12L16 18L28 14L42 24L56 20L70 28L84 22L100 30', 'M0 26L12 22L28 26L40 16L58 20L72 10L86 14L100 8', 'M0 20L14 16L28 22L42 18L56 24L70 18L86 20L100 14'][i]} /></svg>
      </div>)}</div>
      <div className="pl-ticket"><b /><i /><i /><span /></div>
    </div>
  </div>
}

const ART: Record<ProductArt, (p: { t: (v: Localized) => string }) => ReactNode> = { bot: BotArt, chart: ChartArt, trade: TradeArt }

/** the hero card: follows the pointer a little, like the Prop card */
function HeroCard({ id, children }: { id: ProductPageId; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || !matchMedia('(hover: hover)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let frame = 0
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect()
        el.style.setProperty('--rx', `${((e.clientY - r.top) / r.height - .5) * -6}deg`)
        el.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - .5) * 8}deg`)
      })
    }
    const leave = () => { el.style.removeProperty('--rx'); el.style.removeProperty('--ry') }
    el.addEventListener('pointermove', move); el.addEventListener('pointerleave', leave)
    return () => { cancelAnimationFrame(frame); el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave) }
  }, [])
  return <div ref={ref} className={`uk-card pl-card pl-card-${id}`}>{children}</div>
}

/* ---- page ---------------------------------------------------------------- */

export default function ProductLanding({ page: id }: { page: ProductPageId }) {
  const locale = useInformationLocale()
  const t = (v: Localized) => tx(locale, v)
  const page = PRODUCT_PAGES[id]
  const [choice, setChoice] = useState(page.picker.options[0].id)
  useEffect(() => { setChoice(page.picker.options[0].id) }, [page])
  const option = page.picker.options.find(o => o.id === choice) ?? page.picker.options[0]
  const Art = ART[page.art]

  /* the hero background: the calm solar scene of the Prop page */
  const hero = useRef<HTMLElement>(null)
  useEffect(() => (hero.current ? mountHeroSolar(hero.current) : undefined), [id])
  /* the hero art runs only while the hero is on screen */
  const [live, setLive] = useState(true)
  useEffect(() => {
    if (!hero.current || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([e]) => setLive(e.isIntersecting))
    io.observe(hero.current)
    return () => io.disconnect()
  }, [id])

  return <InformationShell page={id} description={t(page.description)} title={`${t(page.title)} | Openfund`}>
    <section ref={hero} className={`hero container product-hero is-${page.art}${live ? '' : ' is-paused'}`} id="top">
      <div className="hero-atmosphere" aria-hidden="true"><i /><i /><i /></div>
      <div className="eyebrow"><span className="tiny-mark" aria-hidden="true">✳</span> {t(page.eyebrow)}</div>
      <h1>{t(page.headline)}<br /><em>{t(page.accent)}</em></h1>
      <p className="hero-intro">{t(page.intro)}</p>
      <div className="hero-actions">
        <ActionLink action={page.primary} locale={locale} className="uk-button uk-button-primary button">{t(page.primary.label)} {ARROW}</ActionLink>
        <a className="text-link" href="#how">{t(productCopy.how)} {ARROW_DOWN}</a>
      </div>
      <div className="hero-micro">{page.micro.map((m, i) => <span key={i} className="pl-micro">{i > 0 && <i />}<span>{t(m)}</span></span>)}</div>
      <div className="pl-stage">
        <div className="uk-card pl-note is-start" aria-hidden="true"><span className="pl-note-icon">◇</span><span>{t(page.notes[0][0])}<strong>{t(page.notes[0][1])}</strong></span></div>
        <HeroCard id={id}>
          <div className="pl-card-top">
            <span className="pl-brand"><img src={productMark(page.productId)} width="26" height="26" alt="" /><b dir="ltr">{page.brand}</b></span>
            <span className="uk-label pill">{t(page.card.pill)}</span>
          </div>
          <div className="pl-card-meta"><span>{t(page.card.label)}</span><strong dir="ltr">{page.card.value}</strong></div>
          <Art t={t} />
          <div className="pl-card-foot">
            <span className="pl-track">{page.card.track.map((s, i) => <span key={i}>{i > 0 && <i />}{t(s)}</span>)}</span>
            <span>{t(page.card.caption)}</span>
          </div>
          <span className="pl-card-sheen" aria-hidden="true" />
        </HeroCard>
        <div className="uk-card pl-note is-end" aria-hidden="true"><span className="pl-note-icon">⌁</span><span>{t(page.notes[1][0])}<strong>{t(page.notes[1][1])}</strong></span></div>
        <div className="product-caption" dir="ltr">{page.brand.toUpperCase()} / OPENFUND</div>
      </div>
    </section>

    <section className="intro-band container"><p>{t(page.band[0])}<br /><strong>{t(page.band[1])}</strong></p><span dir="ltr">{page.brand.toUpperCase()} / OUR POINT OF VIEW</span></section>

    <section className="container pl-section" id="editions" aria-labelledby="pl-picker-title">
      <div className="section-heading">
        <span className="eyebrow">{t(page.picker.eyebrow)}</span>
        <h2 id="pl-picker-title">{t(page.picker.title)}<br /><em>{t(page.picker.accent)}</em></h2>
        <p>{t(page.picker.lead)}</p>
      </div>
      <div className="pl-picker">
        <div className="pl-options" role="radiogroup" aria-label={t(page.picker.choose)}>
          {page.picker.options.map(o => <button key={o.id} type="button" role="radio" aria-checked={o.id === option.id}
            className={o.id === option.id ? 'uk-button uk-button-default pl-option is-active' : 'uk-button uk-button-default pl-option'} onClick={() => setChoice(o.id)}>
            <span>{t(o.caption)}</span><b>{t(o.name)}</b><small>{t(o.tag)}</small>
          </button>)}
        </div>
        <div className="uk-card pl-panel" key={option.id}>
          <div className="pl-panel-stage">
            <div className="pl-mini">
              <div className="pl-card-top">
                <span className="pl-brand"><img src={productMark(page.productId)} width="22" height="22" alt="" /><b dir="ltr">{page.brand}</b></span>
                <span className="uk-label pill">{t(option.tag)}</span>
              </div>
              <span className="pl-mini-label">{t(option.cardLabel)}</span>
              <strong className="pl-swap">{t(option.cardValue)}</strong>
              <span className="pl-mini-rail" aria-hidden="true"><i /></span>
            </div>
            <dl className="pl-stats">{option.stats.map(([k, v], i) => <div key={i} style={{ '--i': i } as CSSProperties}><dt>{t(k)}</dt><dd className="pl-swap">{t(v)}</dd></div>)}</dl>
          </div>
          <div className="pl-panel-detail">
            <dl className="pl-rows">{option.rows.map(([k, v], i) => <div key={i} style={{ '--i': i } as CSSProperties}><dt>{t(k)}</dt><dd>{t(v)}</dd></div>)}</dl>
            <div className="pl-cta">
              <div><span>{t(productCopy.status)}</span><b>{t(option.status)}</b></div>
              <ActionLink action={option.action} locale={locale} className="uk-button uk-button-primary button">{t(option.action.label)} {ARROW}</ActionLink>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section className="container pl-section" id="features" aria-labelledby="pl-features-title">
      <div className="section-heading"><span className="eyebrow">{t(page.features.eyebrow)}</span><h2 id="pl-features-title">{t(page.features.title)}</h2></div>
      <ul className="pl-features">{page.features.items.map(([title, body], i) => <li key={i} className="feature-card">
        <span className="pl-feature-index" dir="ltr">{String(i + 1).padStart(2, '0')}</span><b>{t(title)}</b><span>{t(body)}</span>
      </li>)}</ul>
    </section>

    <section className="container pl-section" id="how" aria-labelledby="pl-steps-title">
      <div className="section-heading"><span className="eyebrow">{t(page.steps.eyebrow)}</span><h2 id="pl-steps-title">{t(page.steps.title)}</h2></div>
      <ol className="pl-steps">{page.steps.items.map(([title, body], i) => <li key={i}><span className="pl-step-dot" aria-hidden="true" /><b>{t(title)}</b><span>{t(body)}</span></li>)}</ol>
    </section>

    <section className="container pl-section" id="faq" aria-labelledby="pl-faq-title">
      <div className="section-heading"><span className="eyebrow">{t(page.faq.eyebrow)}</span><h2 id="pl-faq-title">{t(page.faq.title)}</h2></div>
      <div className="pl-faq">{page.faq.items.map(([q, answer], i) => <details key={i}><summary>{t(q)}</summary><p>{t(answer)}</p></details>)}</div>
    </section>

    <section className="container pl-closing" aria-labelledby="pl-closing-title">
      <img src={productMark(page.productId)} width="56" height="56" alt="" />
      <h2 id="pl-closing-title">{t(page.closing.title)}</h2>
      <p>{t(page.closing.body)}</p>
      <ActionLink action={page.primary} locale={locale} className="uk-button uk-button-primary button">{t(page.primary.label)} {ARROW}</ActionLink>
    </section>
  </InformationShell>
}
