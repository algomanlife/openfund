import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import InformationShell, { Hero, useInformationLocale } from '../information/InformationShell'
import { number, tx, type Localized } from '../information/content'
import EconomyNav from '../economy/EconomyNav'
import DirArrow from '../../ui/DirArrow'
import { useLive } from './CouncilChamber'
import CouncilNftScene from './CouncilNftScene'
import { CONSTITUENCIES, CONSTITUENCY_LABEL } from './governanceModel'
import { FACTS, PASSES, RULES, STEPS, nftCopy as c } from './councilNftContent'
import '../economy/economy.css'
import './council-nft.css'

/* /:locale/council-nft: the pass to the council (owner decision 2026-12-29,
   ADR 0092). Information only: nothing is on sale, no contract is announced
   and the page asks for no wallet or payment. */
export default function CouncilNft() {
  const locale = useInformationLocale()
  const t = (v: Localized) => tx(locale, v)
  const [wall, wallLive] = useLive<HTMLDivElement>()
  const [path, pathLive] = useLive<HTMLOListElement>()
  return <InformationShell page="council-nft" description={t(c.intro)}>
    <Hero locale={locale} page="council-nft" title={t(c.title)} accent={t(c.accent)} intro={t(c.intro)} visual={<CouncilNftScene locale={locale} />}>
      <div className="hero-actions">
        <button type="button" className="uk-button uk-button-primary button" disabled>{t(c.saleSoon)}</button>
        <Link className="text-link" to={`/${locale}/governance#council`}>{t(c.seeCouncil)} <DirArrow kind="forward" /></Link>
      </div>
    </Hero>
    <div className="container cn-page">
      <EconomyNav locale={locale} current="council-nft" />

      <section className="cn-section" id="passes" aria-labelledby="cn-h-passes">
        <h2 id="cn-h-passes">{t(c.passesTitle)}</h2>
        <div className="cn-passes">{PASSES.map(p => <article key={p.id} className={`uk-card uk-card-default uk-card-body cn-pass is-${p.id}`}>
          <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">{p.id === 'council'
            ? <path d="M20 12h24v22H20zM14 28v16h36V28M20 44v10M44 44v10" />
            : <path d="M6 32s10-16 26-16 26 16 26 16-10 16-26 16S6 32 6 32ZM32 40a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z" />}</svg>
          <h3>{t(p.name)}</h3><p className="cn-count">{t(p.count)}</p>
          <ul>{p.points.map((x, i) => <li key={i}>{t(x)}</li>)}</ul>
        </article>)}</div>
      </section>

      <section className="cn-section" id="seats" aria-labelledby="cn-h-seats">
        <h2 id="cn-h-seats">{t(c.wallTitle)}</h2><p>{t(c.wallIntro)}</p>
        <div ref={wall} className={`cn-wall${wallLive ? ' is-live' : ''}`}>{CONSTITUENCIES.map((k, g) => <div key={k} className="cn-group">
          <h3>{CONSTITUENCY_LABEL[k][locale]}</h3>
          <div>{[1, 2].map(n => <span key={n} className="cn-mini" style={{ '--i': g * 2 + n } as CSSProperties}>
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 11h10v8H7zM9 11V8a3 3 0 0 1 6 0v3" /></svg>
            <b>{number(g * 2 + n, locale)}</b>
          </span>)}</div>
        </div>)}</div>
      </section>

      <section className="cn-section" id="how" aria-labelledby="cn-h-how">
        <h2 id="cn-h-how">{t(c.stepsTitle)}</h2>
        <ol ref={path} className={`cn-steps${pathLive ? ' is-live' : ''}`}>{STEPS.map(([title, body], i) => <li key={i} style={{ '--i': i } as CSSProperties}>
          <span className="cn-step-no">{number(i + 1, locale)}</span><b>{t(title)}</b><p>{t(body)}</p>
        </li>)}</ol>
      </section>

      <section className="cn-section" id="details" aria-labelledby="cn-h-details">
        <h2 id="cn-h-details">{t(c.factsTitle)}</h2>
        <dl className="cn-facts">{FACTS.map((f, i) => <div key={i}><dt>{t(f)}</dt><dd>{t(c.tba)}</dd></div>)}</dl>
      </section>

      <section className="cn-section" id="rules" aria-labelledby="cn-h-rules">
        <h2 id="cn-h-rules">{t(c.rulesTitle)}</h2>
        <ul className="cn-rules">{RULES.map((r, i) => <li key={i}>{t(r)}</li>)}</ul>
        <div className="cn-links">
          <Link className="text-link" to={`/${locale}/governance`}>{t(c.fullRules)} <DirArrow kind="forward" /></Link>
          <Link className="text-link" to={`/${locale}/whitepaper#governance`}>{t(c.whitepaper)} <DirArrow kind="forward" /></Link>
        </div>
      </section>
    </div>
  </InformationShell>
}
