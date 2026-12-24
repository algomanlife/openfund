import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import InformationShell, { Hero, useInformationLocale } from '../information/InformationShell'
import { labels, text as t, type Localized, type Locale } from '../information/content'
import { Reveal } from '../transparency/motion'
import DirArrow from '../../ui/DirArrow'
import EconomyNav from './EconomyNav'
import './economy.css'
import './revenue.css'
import RevenueScenario from './RevenueScenario'
import { AFTER, CHALLENGE, CONCEPT, COPYING, DETAILS, FACTS, FLOW, GUARANTEE, HERO, PROGRAMS, SOURCES, SUPPORTING, TERMS, intro } from './revenueContent'
import { ActionLink, AdDrawing, BotDrawing, ChallengeDrawing, CopyDrawing, FollowDrawing, MoneyFlow, StateChip } from './RevenueGraphics'

const DRAWINGS = { 'chart-ads': AdDrawing, 'copy-trading': FollowDrawing, 'bot-services': BotDrawing }

type EngineCopy = Record<'eyebrow' | 'title' | 'body' | 'payer' | 'earn' | 'state' | 'stance', Localized> & { legend: readonly Localized[] }
function Engine({ id, copy, state, locale, drawing, action }: { id: string; copy: EngineCopy; state: 'live' | 'planned'; locale: Locale; drawing: ReactNode; action: ReactNode }) {
  return <Reveal className="rm-engine" id={id}>
    <figure className="rm-engine-art">{drawing}
      <figcaption><ul>{copy.legend.map(item => <li key={item.en}>{item[locale]}</li>)}</ul><span>{CONCEPT[locale]}</span></figcaption></figure>
    <div className="rm-engine-copy">
      <p className="rm-engine-tag"><span>{copy.eyebrow[locale]}</span><StateChip state={state} locale={locale} /></p>
      <h2>{copy.title[locale]}</h2>
      <p className="rm-lead">{copy.body[locale]}</p>
      <dl className="rm-facts">
        <div><dt>{FACTS.payer[locale]}</dt><dd>{copy.payer[locale]}</dd></div>
        <div><dt>{FACTS.earn[locale]}</dt><dd>{copy.earn[locale]}</dd></div>
        <div><dt>{FACTS.state[locale]}</dt><dd>{copy.state[locale]}</dd></div>
      </dl>
      <p className="rm-stance">{copy.stance[locale]}</p>
      {action}
    </div>
  </Reveal>
}

const Definitions = ({ rows, locale }: { rows: readonly (readonly [Localized, Localized])[]; locale: Locale }) =>
  <dl className="rm-terms">{rows.map(([term, body]) => <div key={term.en}><dt>{term[locale]}</dt><dd>{body[locale]}</dd></div>)}</dl>

/** Native disclosure; a link to its id (or a page opened at #id) opens it. */
function Detail({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const follow = () => { if (location.hash === `#${id}`) setOpen(true) }
    follow(); addEventListener('hashchange', follow)
    return () => removeEventListener('hashchange', follow)
  }, [id])
  return <details className="rm-detail" id={id} open={open} onToggle={e => setOpen(e.currentTarget.open)}><summary>{title}</summary><div className="rm-detail-body">{children}</div></details>
}

export default function RevenueModel() {
  const locale = useInformationLocale()
  const [paused, setPaused] = useState(false)
  return <InformationShell page="revenue-model" description={intro[locale]}>
    <div className="rm-page" data-paused={paused || undefined}>
      <Hero locale={locale} page="revenue-model" title={HERO.title[locale]} accent={HERO.accent[locale]} intro={intro[locale]}>
        <EconomyNav locale={locale} current="revenue-model" />
      </Hero>
      <div className="container">
        <section className="rm-stage" id="streams" aria-label={FLOW.label[locale]}>
          <MoneyFlow locale={locale} />
          <div className="rm-stage-foot"><p><strong>{FLOW.today[locale]}</strong> {FLOW.note[locale]}</p>
            <button type="button" className="uk-button uk-button-default uk-button-small rm-motion" onClick={() => setPaused(v => !v)}><i aria-hidden="true" data-paused={paused || undefined} />{paused ? FLOW.play[locale] : FLOW.pause[locale]}</button></div>
        </section>

        <Engine id="challenges" copy={CHALLENGE} state="live" locale={locale} drawing={<ChallengeDrawing />}
          action={<ActionLink primary to={`/${locale}/challenges`}>{CHALLENGE.action[locale]} <DirArrow kind="forward" /></ActionLink>} />
        <Engine id="high-volume" copy={COPYING} state="planned" locale={locale} drawing={<CopyDrawing />}
          action={<ActionLink to={`/${locale}/live-market-access`}>{labels['live-market-access'][locale]} <DirArrow kind="forward" /></ActionLink>} />

        <Reveal className="rm-support" id="supporting">
          <h2>{SUPPORTING.title[locale]}</h2>
          <div className="rm-cards">{SUPPORTING.cards.map(card => { const Drawing = DRAWINGS[card.id]; return <article className="rm-card" id={card.id} key={card.id}>
            <Drawing /><StateChip state="planned" locale={locale} /><h3>{card.name[locale]}</h3><p>{card.body[locale]}</p><p className="rm-card-state">{card.state[locale]}</p></article> })}</div>
        </Reveal>

        <Reveal className="rm-after" id="flows">
          <h2>{AFTER.title[locale]}</h2>
          <ol>{AFTER.steps.map(([title, body]) => <li key={title.en}><strong>{title[locale]}</strong><p>{body[locale]}</p></li>)}</ol>
          <p className="rm-figures">{AFTER.figures[locale]} <Link className="text-link" to={`/${locale}/transparency`}>{labels.transparency[locale]} <DirArrow kind="external" /></Link></p>
        </Reveal>

        <section className="rm-details" id="model"><h2>{DETAILS.title[locale]}</h2>
          <Detail id="scenarios" title={DETAILS.scenarios[locale]}><RevenueScenario locale={locale} /></Detail>
          <Detail id="terms" title={DETAILS.terms[locale]}><Definitions rows={TERMS} locale={locale} />
            <p className="econ-source">{t('Marketing programs are acquisition costs, not revenue:', 'برنامه‌های بازاریابی هزینهٔ جذب‌اند، نه درآمد:')[locale]} {PROGRAMS.map(([name, route], i) => <span key={route + i}>{i ? ' · ' : ''}<Link className="text-link" to={`/${locale}/${route}`}>{name[locale]}</Link></span>)}</p></Detail>
          <Detail id="execution" title={DETAILS.execution[locale]}><p className="econ-msg">{t('Zero spread, zero slippage and stop-loss and take-profit filled at their levels, priced by Open Oracle.', 'اسپرد صفر، لغزش صفر و اجرای حد ضرر و حد سود دقیقاً روی سطح، با قیمت اوپن اوراکل.')[locale]}</p><Definitions rows={GUARANTEE} locale={locale} />
            <p className="econ-source">{t('Spread is zero on every market, and stop-loss and take-profit orders fill at their exact levels; the published commission is the only trading charge.', 'اسپرد در همهٔ بازارها صفر است و حد ضرر و حد سود دقیقاً روی سطح خود اجرا می‌شوند؛ کمیسیون منتشرشده تنها هزینهٔ معامله است.')[locale]}</p></Detail>
          <Detail id="research" title={DETAILS.research[locale]}><p className="econ-msg">{t('Prop-trading firms rarely publish audited outcome data. Each figure below belongs to one publisher, scope and definition, and must not be read as an industry average.', 'شرکت‌های پراپ به‌ندرت دادهٔ حسابرسی‌شدهٔ نتایج منتشر می‌کنند. هر عدد زیر متعلق به یک ناشر، دامنه و تعریف مشخص است و نباید میانگین صنعت تلقی شود.')[locale]}</p>
            <ol className="econ-sources">{SOURCES.map(s => <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer">{s.name[locale]}</a><br />{s.note[locale]}</li>)}</ol></Detail>
        </section>
      </div>
    </div>
  </InformationShell>
}
