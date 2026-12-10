import { cycleRange } from '../../data/planCopy'
import { Link } from 'react-router-dom'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import InformationShell, { useInformationLocale } from '../information/InformationShell'
import { number, tx, type Locale } from '../information/content'
import { publishedPlans, type ChallengePlan } from '../../data/challengePlans'
import { OFFICIAL_TELEGRAM_URL } from '../community/TelegramCommunity'
import { LOCALES, pick } from '../../i18n/locales'
import { aboutGraphics as g, aboutHero, aboutLinks, aboutMeta, aboutSections as s, statusLabels } from './aboutContent'
import { useReveal } from './reveal'
import './company.css'
import './about.css'
import DirArrow from '../../ui/DirArrow'

/* /:locale/about — redesigned 2026-12-10 (owner request: more graphical,
   with motion and better content, in every locale). Original drawings only;
   the technology tiles use the partner marks already shipped in
   public/assets with their provenance. Motion is CSS (transform, opacity,
   stroke-dashoffset), starts when a block scrolls into view, and is off
   under prefers-reduced-motion, where every block shows its final state. */

const TECH_LOGOS: Record<string, string> = {
  gains: '/assets/gains-logo.svg', engine: '/assets/mark-mint.svg', vela: '/assets/vela-logo.svg',
  hyperliquid: '/assets/hyperliquid-mark.svg', wallet: '/assets/arbitrum-logo.svg', chain: '/assets/arbitrum-logo.svg',
}
/* a drawn icon where the partner mark is a wide wordmark that would not read at tile size */
const CHECKOUT_ICON = 'M4 6h16v12H4zM4 10h16M8 15h3'

const SECTIONS = ['story', 'problem', 'why', 'mission', 'traders', 'technology', 'decentralization', 'fairness', 'future', 'join'] as const
/** the number each section shows (mission and vision share the pair 04–05) */
const SECTION_NUMBER: Record<typeof SECTIONS[number], number> = { story: 1, problem: 2, why: 3, mission: 4, traders: 6, technology: 7, decentralization: 8, fairness: 9, future: 10, join: 11 }

function Section({ id, eyebrow, title, index, children, locale, className = '' }: { id: string; eyebrow: string; title: string; index: number; children: ReactNode; locale: Locale; className?: string }) {
  const ref = useReveal<HTMLElement>()
  return <section ref={ref} className={`co-section co-reveal ab-section ${className}`} id={id} aria-labelledby={`${id}-title`}>
    <div className="co-eyebrow"><span className="co-num">{number(index, locale, { minimumIntegerDigits: 2 })}</span>{eyebrow}</div>
    <h2 id={`${id}-title`}>{title}</h2>
    {children}
  </section>
}

/** the hero drawing: the Openfund mark at the centre of four orbiting pillars */
function OrbitArt({ locale }: { locale: Locale }) {
  const nodes: [keyof typeof g.orbit, string][] = [['wallet', 'M6 9h12a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H6zM6 9V7a2 2 0 0 1 2-2h8M16 14h.01'], ['rules', 'M7 5h10v14H7zM10 9h4M10 12h4M10 15h2'], ['chart', 'M5 18l4-5 3 3 5-7 2 2M5 5v13h14'], ['ledger', 'M8 8h8v8H8zM5 12h3M16 12h3M12 5v3M12 16v3']]
  return <div className="ab-orbit" aria-hidden="true">
    <svg className="ab-orbit-rings" viewBox="0 0 400 400">
      <circle cx="200" cy="200" r="150" className="ab-ring" />
      <circle cx="200" cy="200" r="104" className="ab-ring ab-ring-dash" />
      <circle cx="200" cy="200" r="190" className="ab-ring ab-ring-faint" />
      <g className="ab-orbit-spin"><circle cx="200" cy="50" r="4" className="ab-spark" /><circle cx="350" cy="200" r="3" className="ab-spark" /></g>
      <g className="ab-orbit-spin ab-orbit-spin-rev"><circle cx="200" cy="304" r="3" className="ab-spark" /><circle cx="96" cy="200" r="2.5" className="ab-spark" /></g>
    </svg>
    <div className="ab-orbit-core"><img src="/assets/mark-mint.svg" alt="" width="84" height="84" /></div>
    {nodes.map(([key, d], i) => <div key={key} className={`ab-orbit-node n${i}`}>
      <svg viewBox="0 0 24 24" width="22" height="22"><path d={d} /></svg>
      <span>{tx(locale, g.orbit[key])}</span>
    </div>)}
  </div>
}

/** a figure that counts up once it is on screen (final value without motion) */
function CountUp({ value, locale }: { value: number; locale: Locale }) {
  const ref = useRef<HTMLElement>(null)
  const [shown, setShown] = useState(value)
  useEffect(() => {
    const el = ref.current
    if (!el || value === 0 || typeof IntersectionObserver === 'undefined' || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    setShown(0)
    let raf = 0
    const io = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting)) return
      io.disconnect()
      const start = performance.now()
      const tick = (now: number) => { const u = Math.min(1, (now - start) / 1100); setShown(Math.round(value * (1 - (1 - u) ** 3))); if (u < 1) raf = requestAnimationFrame(tick) }
      raf = requestAnimationFrame(tick)
    })
    io.observe(el)
    return () => { io.disconnect(); cancelAnimationFrame(raf) }
  }, [value])
  return <b ref={ref}>{number(shown, locale)}</b>
}

/** the section list beside the page (desktop), following the reader */
function Toc({ locale }: { locale: Locale }) {
  const [active, setActive] = useState<string>(SECTIONS[0])
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(entries => {
      const seen = entries.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
      if (seen) setActive(seen.target.id)
    }, { rootMargin: '-30% 0px -60% 0px' })
    for (const id of SECTIONS) { const el = document.getElementById(id); if (el) io.observe(el) }
    return () => io.disconnect()
  }, [])
  const title = (id: typeof SECTIONS[number]) => tx(locale, s[id].eyebrow)
  return <nav className="ab-toc" aria-label={tx(locale, g.toc)}>
    <b>{tx(locale, g.toc)}</b>
    <ol>{SECTIONS.map(id => <li key={id}><a href={`#${id}`} aria-current={active === id ? 'location' : undefined}><span>{number(SECTION_NUMBER[id], locale, { minimumIntegerDigits: 2 })}</span>{title(id)}</a></li>)}</ol>
  </nav>
}

/** Plan terms rendered from the catalog — never typed into the copy. */
function PlanTerms({ locale, plans }: { locale: Locale; plans: ChallengePlan[] }) {
  const pct = (v: number | null | undefined) => v == null ? '—' : `${number(v, locale)}${pick(locale, '٪', '%')}`
  const f = s.fairness
  return <div className="co-plan-grid" role="list" aria-label={tx(locale, f.planLabel)}>
    {plans.filter(p => !p.free).map(p => <article className="uk-card uk-card-default uk-card-small uk-card-body co-plan" role="listitem" key={p.slug}>
      <h3>{tx(locale, p.name)}</h3>
      <dl>
        <div><dt>{tx(locale, f.target)}</dt><dd>{p.phases === 0 ? tx(locale, f.none) : [p.phase1TargetPct, p.phase2TargetPct].filter(v => v != null).map((v, i) => <span key={i}>{i > 0 && <> <DirArrow kind="forward" /> </>}{pct(v)}</span>)}</dd></div>
        <div><dt>{tx(locale, f.daily)}</dt><dd>{pct(p.dailyLossPct)}</dd></div>
        <div><dt>{tx(locale, f.max)}</dt><dd>{pct(p.maxTotalLossPct)}{p.drawdownMode === 'trailing' ? ` · ${tx(locale, f.trailing)}` : ''}</dd></div>
        <div><dt>{tx(locale, f.share)}</dt><dd>{(cycleRange(p) ?? [p.profitSplitPct, p.profitSplitPct]).filter((v, i, a) => !i || v !== a[0]).map(pct).join('–')}</dd></div>
      </dl>
    </article>)}
  </div>
}

const Mark = ({ kind }: { kind: 'no' | 'yes' }) => <span className={`ab-mark is-${kind}`} aria-hidden="true">
  <svg viewBox="0 0 16 16" width="14" height="14"><path d={kind === 'yes' ? 'M3.5 8.4l3 3 6-6.6' : 'M4.5 4.5l7 7M11.5 4.5l-7 7'} /></svg>
</span>

export default function About() {
  const locale = useInformationLocale()
  const L = (path: string) => `/${locale}/${path}`
  const plans = publishedPlans()
  const paid = plans.filter(p => !p.free)
  const hero = useReveal<HTMLElement>()
  const flow = useReveal<HTMLDivElement>()
  const stats: [number, keyof typeof g.stats][] = [[paid.length, 'plans'], [LOCALES.length, 'languages'], [0, 'documents'], [0, 'passwords']]
  return <InformationShell page="about" description={tx(locale, aboutMeta.description)} title={`${tx(locale, aboutMeta.title)} | Openfund`}>
    <section ref={hero} className="container co-hero ab-hero co-reveal" id="top">
      <div className="co-hero-art" aria-hidden="true"><i /><i /><i /></div>
      <div className="ab-hero-copy">
        <div className="eyebrow"><span className="tiny-mark" aria-hidden="true">✳</span> OPENFUND / {tx(locale, aboutHero.eyebrow)}</div>
        <h1>{tx(locale, aboutHero.title)} <em>{tx(locale, aboutHero.accent)}</em></h1>
        <p className="hero-intro">{tx(locale, aboutHero.intro)}</p>
        <div className="hero-actions co-actions">
          <Link className="uk-button uk-button-primary button" to={L('challenges')}>{tx(locale, aboutLinks.challenges)} <DirArrow kind="forward" /></Link>
          <Link className="uk-button uk-button-default" to={L('rulebook')}>{tx(locale, aboutLinks.rulebook)} <DirArrow kind="external" /></Link>
        </div>
      </div>
      <OrbitArt locale={locale} />
      <ul className="ab-stats">{stats.map(([v, key]) => <li key={key} className="uk-card uk-card-default uk-card-small uk-card-body"><CountUp value={v} locale={locale} /><span>{tx(locale, g.stats[key])}</span></li>)}</ul>
      <p className="uk-text-meta co-footnote">{tx(locale, aboutHero.note)}</p>
    </section>

    <div className="container ab-layout">
      <Toc locale={locale} />
      <div className="co-body ab-body">
        <Section id="story" index={1} locale={locale} eyebrow={tx(locale, s.story.eyebrow)} title={tx(locale, s.story.title)} className="ab-story">
          <blockquote className="ab-quote">
            <svg className="ab-quote-chart" viewBox="0 0 320 90" aria-hidden="true" preserveAspectRatio="none">
              <path d="M0 70 L40 58 L80 64 L120 40 L160 46 L200 24 L240 34 L270 20 L300 62 L320 66" pathLength="100" className="ab-draw" />
              <circle cx="300" cy="62" r="5" className="ab-breach" />
            </svg>
            <p>{tx(locale, s.story.body[0])}</p>
          </blockquote>
          {s.story.body.slice(1).map((p, i) => <p key={i}>{tx(locale, p)}</p>)}
        </Section>

        <Section id="problem" index={2} locale={locale} eyebrow={tx(locale, s.problem.eyebrow)} title={tx(locale, s.problem.title)}>
          <div className="co-cards two ab-cards">{s.problem.items.map((it, i) => <article className="uk-card uk-card-default uk-card-small uk-card-body co-card ab-card is-problem" key={i}><Mark kind="no" /><h3>{tx(locale, it.title)}</h3><p>{tx(locale, it.body)}</p></article>)}</div>
        </Section>

        <Section id="why" index={3} locale={locale} eyebrow={tx(locale, s.why.eyebrow)} title={tx(locale, s.why.title)} className="ab-why">
          <div className="ab-why-grid">
            <div>{s.why.body.map((p, i) => <p key={i}>{tx(locale, p)}</p>)}</div>
            <div className="ab-blocks" aria-hidden="true">{(['chart', 'ledger', 'wallet', 'rules'] as const).map((k, i) => <span key={k} className={`b${i}`}>{tx(locale, g.orbit[k])}</span>)}</div>
          </div>
        </Section>

        <div className="ab-pair" id="mission">
          {(['mission', 'vision'] as const).map((key, i) => {
            const v = s[key]
            return <article key={key} id={key === 'vision' ? 'vision' : undefined} className={`uk-card uk-card-default uk-card-body ab-mv is-${key}`} aria-labelledby={`${key}-title`}>
              <span className="ab-mv-icon" aria-hidden="true">{key === 'mission'
                ? <svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="18" /><circle cx="24" cy="24" r="11" /><circle cx="24" cy="24" r="4" className="ab-fill" /></svg>
                : <svg viewBox="0 0 48 48"><path d="M4 24s8-13 20-13 20 13 20 13-8 13-20 13S4 24 4 24z" /><circle cx="24" cy="24" r="6" className="ab-fill ab-pupil" /></svg>}</span>
              <div className="co-eyebrow"><span className="co-num">{number(4 + i, locale, { minimumIntegerDigits: 2 })}</span>{tx(locale, v.eyebrow)}</div>
              <h2 id={`${key}-title`}>{tx(locale, v.title)}</h2>
              <p>{tx(locale, v.body)}</p>
            </article>
          })}
        </div>

        <Section id="traders" index={6} locale={locale} eyebrow={tx(locale, s.traders.eyebrow)} title={tx(locale, s.traders.title)}>
          <div className="co-cards two ab-cards">{s.traders.items.map((it, i) => <article className="uk-card uk-card-default uk-card-small uk-card-body co-card ab-card is-answer" key={i}><Mark kind="yes" /><h3>{tx(locale, it.title)}</h3><p>{tx(locale, it.body)}</p></article>)}</div>
        </Section>

        <Section id="technology" index={7} locale={locale} eyebrow={tx(locale, s.technology.eyebrow)} title={tx(locale, s.technology.title)}>
          <p>{tx(locale, s.technology.intro)}</p>
          <div className="co-cards three ab-tech">{s.technology.items.map(it => <article className="uk-card uk-card-default uk-card-small uk-card-body co-card co-tech" key={it.key}>
            <div className="co-tech-top"><span className="ab-logo">{TECH_LOGOS[it.key] ? <img src={TECH_LOGOS[it.key]} alt="" width="26" height="26" loading="lazy" /> : <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d={CHECKOUT_ICON} /></svg>}</span><span className={`uk-label co-badge ${it.status}`}>{tx(locale, statusLabels[it.status as keyof typeof statusLabels])}</span></div>
            <h3>{tx(locale, it.title)}</h3><p>{tx(locale, it.body)}</p>
          </article>)}</div>
        </Section>

        <Section id="decentralization" index={8} locale={locale} eyebrow={tx(locale, s.decentralization.eyebrow)} title={tx(locale, s.decentralization.title)}>
          {s.decentralization.body.map((p, i) => <p key={i}>{tx(locale, p)}</p>)}
          <div className="ab-rails">
            <div className="ab-rail is-today"><h3>{tx(locale, s.decentralization.today)}</h3><ol>{s.decentralization.todayItems.map((x, i) => <li key={i}><Mark kind="yes" />{tx(locale, x)}</li>)}</ol></div>
            <div className="ab-rail is-planned"><h3>{tx(locale, s.decentralization.planned)}</h3><ol>{s.decentralization.plannedItems.map((x, i) => <li key={i}><span className="ab-dot" aria-hidden="true" />{tx(locale, x)}</li>)}</ol></div>
          </div>
        </Section>

        <Section id="fairness" index={9} locale={locale} eyebrow={tx(locale, s.fairness.eyebrow)} title={tx(locale, s.fairness.title)}>
          <p>{tx(locale, s.fairness.body)}</p>
          <div ref={flow} className="ab-flow co-reveal">
            <div className="ab-flow-source"><img src="/assets/mark-mint.svg" alt="" width="28" height="28" />{tx(locale, g.flow.source)}</div>
            <svg className="ab-flow-lines" viewBox="0 0 400 60" preserveAspectRatio="none" aria-hidden="true">{[50, 150, 250, 350].map(x => <path key={x} d={`M200 0 C200 30 ${x} 30 ${x} 60`} pathLength="100" />)}</svg>
            <ul className="ab-flow-targets">{(['website', 'checkout', 'account', 'engine'] as const).map(k => <li key={k}><Mark kind="yes" />{tx(locale, g.flow[k])}</li>)}</ul>
          </div>
          <h3 className="co-subhead">{tx(locale, s.fairness.planLabel)}</h3>
          <PlanTerms locale={locale} plans={plans} />
          <div className="co-actions"><Link className="text-link" to={L('rulebook')}>{tx(locale, aboutLinks.rulebook)} <DirArrow kind="external" /></Link><Link className="text-link" to={L('transparency')}>{tx(locale, aboutLinks.transparency)} <DirArrow kind="external" /></Link></div>
        </Section>

        <Section id="future" index={10} locale={locale} eyebrow={tx(locale, s.future.eyebrow)} title={tx(locale, s.future.title)}>
          <p>{tx(locale, s.future.body)}</p>
          <ol className="ab-path">{g.milestones.map((m, i) => <li key={i}><span className="ab-path-node" aria-hidden="true">{number(i + 1, locale)}</span><b>{tx(locale, m)}</b><small>{tx(locale, s.decentralization.planned)}</small></li>)}</ol>
          <div className="co-actions"><Link className="text-link" to={L('governance')}>{tx(locale, aboutLinks.governance)} <DirArrow kind="external" /></Link><Link className="text-link" to={L('revenue-model')}>{tx(locale, aboutLinks.economy)} <DirArrow kind="external" /></Link></div>
        </Section>

        <Section id="join" index={11} locale={locale} eyebrow={tx(locale, s.join.eyebrow)} title={tx(locale, s.join.title)} className="ab-join">
          <p>{tx(locale, s.join.body)}</p>
          <nav className="co-cta-grid" aria-label={tx(locale, s.join.eyebrow)}>
            <Link className="uk-button uk-button-primary co-cta" to={L('challenges')}>{tx(locale, aboutLinks.challenges)}<DirArrow kind="forward" /></Link>
            <Link className="uk-button uk-button-default co-cta" to={L('prop/trade')}>{tx(locale, aboutLinks.terminal)}<DirArrow kind="forward" /></Link>
            <Link className="uk-button uk-button-default co-cta" to={L('revenue-model')}>{tx(locale, aboutLinks.economy)}<DirArrow kind="forward" /></Link>
            <Link className="uk-button uk-button-default co-cta" to={L('transparency')}>{tx(locale, aboutLinks.transparency)}<DirArrow kind="forward" /></Link>
            <Link className="uk-button uk-button-default co-cta" to={L('governance')}>{tx(locale, aboutLinks.governance)}<DirArrow kind="forward" /></Link>
            <Link className="uk-button uk-button-default co-cta" to={L('contact')}>{tx(locale, aboutLinks.contact)}<DirArrow kind="forward" /></Link>
            <a className="uk-button uk-button-default co-cta" href={OFFICIAL_TELEGRAM_URL} target="_blank" rel="noopener noreferrer">{tx(locale, aboutLinks.community)}<DirArrow kind="external" /></a>
          </nav>
        </Section>
      </div>
    </div>
  </InformationShell>
}
