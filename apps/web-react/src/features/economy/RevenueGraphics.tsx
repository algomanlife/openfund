/* Original drawings of the Revenue Model page. All are inline SVG in the theme
   colours; motion is CSS only (revenue.css), so prefers-reduced-motion and the
   page's pause button stop every one of them. They are decoration: the text
   beside each drawing says the same thing, and none of them shows real data. */
import { Link } from 'react-router-dom'
import type { Locale } from '../information/content'
import { FLOW, MAIN, STATE, SUPPORT, type StreamState } from './revenueContent'

export function StateChip({ state, locale }: { state: StreamState; locale: Locale }) {
  return <span className={`uk-label ${state === 'live' ? 'uk-label-success' : 'uk-label-warning'} rm-chip`} data-state={state}>{STATE[state][locale]}</span>
}

const Stream = ({ d, state, main }: { d: string; state: StreamState; main?: boolean }) =>
  <g className="rm-stream" data-state={state} data-main={main || undefined}>
    <path className="rm-tube" d={d} /><path className="rm-bore" d={d} />
    <path className="rm-drops" d={d} />{main && <path className="rm-drops is-late" d={d} />}
  </g>

/* Paths use a 0–100 box stretched over the space between the cards; strokes
   keep their screen width (vector-effect), so the streams never distort. */
const WIDE = {
  main: ['M0,25 C34,25 30,50 50,50', 'M0,75 C34,75 30,50 50,50'],
  support: ['M100,16.7 C72,16.7 74,50 50,50', 'M100,50 L50,50', 'M100,83.3 C72,83.3 74,50 50,50'],
}
const TALL = {
  main: ['M25,0 C25,60 50,45 50,100', 'M75,0 C75,60 50,45 50,100'],
  support: ['M20,100 C20,40 50,60 50,0', 'M50,100 L50,0', 'M80,100 C80,40 50,60 50,0'],
}

/** Go to a source's section and take the keyboard focus along, so the next Tab
 *  continues inside that section. */
function follow(e: React.MouseEvent<HTMLAnchorElement>) {
  const hash = e.currentTarget.hash, target = document.getElementById(hash.slice(1))
  if (!target || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  e.preventDefault(); e.stopPropagation()
  target.tabIndex = -1
  target.focus({ preventScroll: true })
  target.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  history.replaceState(history.state, '', hash)
}

/** Hero: two main streams and three supporting ones run into Openfund. */
export function MoneyFlow({ locale }: { locale: Locale }) {
  return <div className="rm-flow">
    <div className="rm-flow-side is-main"><h2 className="rm-flow-head">{FLOW.main[locale]}</h2>
      <ul>{MAIN.map(s => <li key={s.id}><a className="rm-node" onClick={follow} href={`#${s.id}`} data-state={s.state}>
        <StateChip state={s.state} locale={locale} /><strong>{s.name[locale]}</strong><span>{s.line[locale]}</span></a></li>)}</ul></div>
    <div className="rm-flow-core" aria-hidden="true">
      <svg className="rm-wide" viewBox="0 0 100 100" preserveAspectRatio="none">
        {WIDE.main.map((d, i) => <Stream key={d} d={d} state={MAIN[i].state} main />)}
        {WIDE.support.map((d, i) => <Stream key={d} d={d} state={SUPPORT[i].state} />)}
      </svg>
      <svg className="rm-tall is-in-main" viewBox="0 0 100 100" preserveAspectRatio="none">{TALL.main.map((d, i) => <Stream key={d} d={d} state={MAIN[i].state} main />)}</svg>
      <div className="rm-core"><i /><i /><b><img src={`${import.meta.env.BASE_URL}assets/mark-mint.svg`} width="58" height="64" alt="" /></b></div>
      <svg className="rm-tall is-in-support" viewBox="0 0 100 100" preserveAspectRatio="none">{TALL.support.map((d, i) => <Stream key={d} d={d} state={SUPPORT[i].state} />)}</svg>
    </div>
    <div className="rm-flow-side is-support"><h2 className="rm-flow-head">{FLOW.support[locale]}</h2>
      <ul>{SUPPORT.map(s => <li key={s.id}><a className="rm-node" onClick={follow} href={`#${s.id}`} data-state={s.state}>
        <strong>{s.name[locale]}</strong><StateChip state={s.state} locale={locale} /></a></li>)}</ul></div>
  </div>
}

/* A trader's path through the test: ticket, equity line, target, pass. */
const EQUITY = 'M118,214 L142,196 L160,208 L184,172 L204,190 L226,232 L246,216 L268,226 L292,176 L312,188 L338,142 L358,156 L384,118 L404,130 L446,84'
export function ChallengeDrawing() {
  return <svg className="rm-drawing is-challenge" viewBox="0 0 560 340" aria-hidden="true" focusable="false">
    <defs><linearGradient id="rm-equity" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--mint)" stopOpacity=".34" /><stop offset="1" stopColor="var(--mint)" stopOpacity="0" /></linearGradient></defs>
    <g className="rm-grid">{[50, 84, 118, 152, 186, 220, 254, 288].map(y => <path key={y} d={`M96,${y} H532`} />)}</g>
    <path className="rm-target" d="M96,84 H532" /><path className="rm-loss" d="M96,280 H532" />
    <path className="rm-area" d={`${EQUITY} L446,280 L118,280 Z`} fill="url(#rm-equity)" />
    <path className="rm-equity" d={EQUITY} pathLength={1} />
    <path className="rm-tip" d={EQUITY} pathLength={1} />
    <g className="rm-ticket"><path d="M20,164 h96 a10,10 0 0 1 10,10 v24 a14,14 0 0 0 0,28 v24 a10,10 0 0 1 -10,10 h-96 a10,10 0 0 1 -10,-10 v-24 a14,14 0 0 0 0,-28 v-24 a10,10 0 0 1 10,-10 Z" /><path className="rm-perf" d="M92,172 V252" /><path className="rm-hex" d="M50,188 l20,12 v24 l-20,12 l-20,-12 v-24 Z" /></g>
    <g className="rm-pass"><circle className="rm-pass-ring" cx="470" cy="84" r="34" /><circle cx="470" cy="84" r="34" /><path d="M455,85 l11,11 l21,-23" /></g>
  </svg>
}

/* One small trade, repeated larger and larger. */
const TRADE = 'M0,18 L13,5 L24,13 L40,-8 L53,1 L71,-19 L82,-10 L100,-28'
const COPIES = [0, 1, 2, 3, 4, 5].map(i => ({ s: 1.15 + i * .49, x: 150 + i * 5, y: 160 + i * 22, r: -i * 3.6, w: 3 + i * 3, o: .22 + i * .15 }))
export function CopyDrawing() {
  return <svg className="rm-drawing is-copy" viewBox="0 0 560 340" aria-hidden="true" focusable="false">
    <path className="rm-cone" d="M126,140 L530,20 M126,208 L250,326" />
    <g className="rm-copies">{COPIES.map((c, i) => <g key={i} transform={`translate(${c.x} ${c.y}) rotate(${c.r}) scale(${c.s})`} style={{ opacity: c.o }}>
      <path d={TRADE} pathLength={1} style={{ strokeWidth: c.w / c.s, ['--i' as string]: i }} /></g>)}</g>
    <circle className="rm-lens-pulse" cx="76" cy="174" r="58" /><circle className="rm-lens" cx="76" cy="174" r="58" />
    <g transform="translate(34 180) scale(.84)"><path className="rm-source" d={TRADE} pathLength={1} /></g>
  </svg>
}

const CANDLES = [[62, 34, 78], [50, 28, 66], [58, 40, 80], [42, 22, 60], [34, 26, 58], [44, 20, 62], [28, 24, 50], [20, 28, 46]]
export function AdDrawing() {
  return <svg className="rm-drawing is-ad" viewBox="0 0 280 140" aria-hidden="true" focusable="false">
    <g className="rm-candles">{CANDLES.map(([y, h], i) => <g key={i}><path d={`M${27 + i * 30},${y - 9} v${h + 18}`} /><rect x={20 + i * 30} y={y} width="14" height={h} rx="3" /></g>)}</g>
    <g className="rm-slot"><rect x="142" y="72" width="122" height="52" rx="10" /><path className="rm-megaphone" d="M158,92 h9 l17,-10 v32 l-17,-10 h-9 Z M190,91 q6,7 0,14" /><path className="rm-lines" d="M206,91 h42 M206,104 h28" /></g>
  </svg>
}

export function FollowDrawing() {
  const ends = [26, 70, 114]
  return <svg className="rm-drawing is-follow" viewBox="0 0 280 140" aria-hidden="true" focusable="false">
    {ends.map(y => <g key={y}><path className="rm-link" d={`M84,70 C140,70 140,${y} 206,${y}`} /><path className="rm-drops" d={`M84,70 C140,70 140,${y} 206,${y}`} /></g>)}
    <circle className="rm-leader" cx="62" cy="70" r="28" /><path className="rm-star" d="M62,53 l5,11 12,1.4 -9,8.2 2.6,11.8 -10.6,-6 -10.6,6 2.6,-11.8 -9,-8.2 12,-1.4 Z" />
    {ends.map(y => <g className="rm-follower" key={y}><circle cx="222" cy={y} r="16" /><path d={`M214,${y + 4} l5,-6 5,4 6,-8`} /></g>)}
  </svg>
}

export function BotDrawing() {
  return <svg className="rm-drawing is-bot" viewBox="0 0 280 140" aria-hidden="true" focusable="false">
    <path className="rm-link" d="M20,78 H102 M178,78 H214" /><path className="rm-drops" d="M20,78 H102" /><path className="rm-drops" d="M178,78 H214" />
    <g className="rm-bot"><path d="M140,42 V26" /><circle cx="140" cy="21" r="5" /><rect x="102" y="42" width="76" height="66" rx="18" /><g className="rm-eyes"><circle cx="126" cy="72" r="5" /><circle cx="154" cy="72" r="5" /></g><path d="M126,91 h28" /></g>
    <g className="rm-coin"><path d="M240,78 L240,54 A24,24 0 1 0 264,78 Z" /><path className="rm-slice" d="M240,78 L240,54 A24,24 0 0 1 264,78 Z" /></g>
  </svg>
}

/** A page link styled as the section action. */
export function ActionLink({ to, children, primary }: { to: string; children: React.ReactNode; primary?: boolean }) {
  return <Link className={`uk-button ${primary ? 'uk-button-primary' : 'uk-button-default'} button`} to={to}>{children}</Link>
}
