import { useState } from 'react'
import { Link } from 'react-router-dom'
import InformationShell, { Hero, useInformationLocale } from '../information/InformationShell'
import { labels, type InfoPage, type Locale } from '../information/content'
import { MEGA_DESCRIPTIONS } from '../navigation/megaMenu'
import { Reveal } from '../transparency/motion'
import DirArrow from '../../ui/DirArrow'
import { ROADMAP_PHASES, REGISTER_URL, MILESTONES_URL, type RoadmapStatus } from './roadmapData'
import { PRODUCT_ROADMAP, routePosition, type RoadmapQuarter } from './productRoadmap'
import { ART, Planet, RouteMap } from './RoadmapGraphics'
import { copy } from './roadmapCopy'
import './roadmap.css'

const TONE: Record<RoadmapStatus, string> = { completed: 'uk-label-success', 'in-progress': 'uk-label-success', planned: 'uk-label-warning', vision: 'uk-label-warning' }
const State = ({ state, locale }: { state: RoadmapStatus; locale: Locale }) =>
  <span className={`uk-label ${TONE[state]} rd-state`} data-status={state}>{copy[state][locale]}</span>

/** Pages that explain the plan; the whitepaper opens at its roadmap chapter. */
const READING: readonly [page: InfoPage, hash?: string][] = [['whitepaper', '#roadmap'], ['revenue-model'], ['live-market-access'], ['transparency'], ['governance'], ['tournament'], ['smart-contracts'], ['developers']]

function Quarter({ q, locale, here }: { q: RoadmapQuarter; locale: Locale; here: boolean }) {
  const Art = ART[q.quarter - 1]
  return <Reveal className="rd-quarter" id={q.id}>
    <div className="rd-spine" aria-hidden="true"><Planet n={q.quarter} /></div>
    <div className="rd-body">
      <div><p className="rd-when"><strong>{q.label[locale]}</strong><span>{q.months[locale]}</span>{here && <em>{copy.today[locale]}</em>}</p>
        <h2>{q.title[locale]}</h2><p className="rd-lead">{q.body[locale]}</p></div>
      <figure className="rd-figure"><Art />{q.quarter === 2 && <figcaption>{copy.crowd[locale]}</figcaption>}</figure>
      <ol className="rd-goals">{q.goals.map(g => <li key={g.id} id={g.id}>
        <State state={g.state} locale={locale} /><h3>{g.name[locale]}</h3><p>{g.body[locale]}</p>
        {g.to.startsWith('https:')
          ? <a className="text-link" href={g.to} target="_blank" rel="noopener noreferrer">{copy.releases[locale]} <DirArrow kind="external" /></a>
          : <Link className="text-link" to={`/${locale}/${g.to}`}>{labels[g.to as InfoPage][locale]} <DirArrow kind="forward" /></Link>}
      </li>)}</ol>
      <div className="rd-foot">
        <div><h3>{copy.also[locale]}</h3><ul>{q.also.map(item => <li key={item.en}>{item[locale]}</li>)}</ul></div>
        <p className="rd-done"><strong>{copy.done[locale]}</strong>{q.done[locale]}</p>
      </div>
    </div>
  </Reveal>
}

export default function Roadmap() {
  const locale = useInformationLocale()
  const [paused, setPaused] = useState(false)
  const [position] = useState(() => routePosition(Date.now()))
  return <InformationShell page="roadmap" description={copy.intro[locale]}>
    <div className="rd-page" data-paused={paused || undefined}>
      <Hero locale={locale} page="roadmap" title={copy.title[locale]} accent={copy.accent[locale]} intro={copy.intro[locale]} />
      <div className="container">
        <section className="rd-stage" aria-label={copy.map[locale]}>
          <RouteMap locale={locale} position={position} />
          <div className="rd-stage-foot"><p><strong>{copy.goals[locale]}</strong> {copy.goalsLine[locale]}</p>
            <button type="button" className="uk-button uk-button-default uk-button-small rd-motion" onClick={() => setPaused(v => !v)}><i aria-hidden="true" data-paused={paused || undefined} />{paused ? copy.play[locale] : copy.pause[locale]}</button></div>
        </section>

        <div className="rd-journey">{PRODUCT_ROADMAP.map((q, i) => <Quarter key={q.id} q={q} locale={locale} here={position > i && position < i + 1} />)}</div>

        <Reveal className="rd-more" id="reading">
          <h2>{copy.more[locale]}</h2>
          <ul>{READING.map(([page, hash = '']) => <li key={page}><Link to={`/${locale}/${page}${hash}`}><strong>{labels[page][locale]}</strong><span>{(MEGA_DESCRIPTIONS[page] ?? copy.whitepaper)[locale as 'en']}</span><DirArrow kind="forward" /></Link></li>)}</ul>
        </Reveal>

        <section className="rd-phases" id="phases">
          <h2>{copy.phases[locale]}</h2><p>{copy.phasesLine[locale]}</p>
          <ol>{ROADMAP_PHASES.map(p => <li key={p.phase}><b aria-hidden="true">{p.phase}</b><div><h3>{p.name[locale]}</h3><p>{p.direction[locale]}</p><p className="rd-assessment">{p.assessment[locale]}</p></div><State state={p.status} locale={locale} /></li>)}</ol>
          <p className="rd-register"><a className="text-link" href={REGISTER_URL} rel="noopener noreferrer" target="_blank">{copy.register[locale]} <DirArrow kind="external" /></a>
            <a className="text-link" href={MILESTONES_URL} rel="noopener noreferrer" target="_blank">{copy.milestoneRegister[locale]} <DirArrow kind="external" /></a></p>
        </section>
      </div>
    </div>
  </InformationShell>
}
