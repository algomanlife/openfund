/* Original drawings of the Roadmap page: inline SVG in the theme colours, with
   CSS-only motion (roadmap.css), so prefers-reduced-motion and the page's
   pause button stop all of it. They are decoration; the text beside each one
   says the same thing and none of them shows real data. */
import type { CSSProperties } from 'react'
import type { Locale } from '../information/content'
import { followHash } from '../../ui/followHash'
import { PRODUCT_ROADMAP } from './productRoadmap'
import { copy } from './roadmapCopy'

const at = (i: number) => ({ '--i': i }) as CSSProperties

/** A small planet per quarter: moon, banded, ringed, star. */
export function Planet({ n }: { n: number }) {
  return <svg className="rd-planet" data-n={n} viewBox="-50 -50 100 100" aria-hidden="true">
    <circle className="rd-halo" r="44" />
    {n === 3 && <path className="rd-ring is-back" d="M-46,10 C-38,-12 38,-26 46,-10" />}
    {n === 4 && <g className="rd-rays">{Array.from({ length: 12 }, (_, i) => <path key={i} d="M0,-33 V-43" transform={`rotate(${i * 30})`} />)}</g>}
    <circle className="rd-globe" r="27" />
    {n === 1 && <g className="rd-marks"><circle cx="-9" cy="-8" r="6" /><circle cx="10" cy="4" r="8" /><circle cx="-7" cy="13" r="4" /></g>}
    {n === 2 && <path className="rd-bands" d="M-24,-10 C-8,-4 8,-16 24,-10 M-27,2 C-9,9 9,-4 27,2 M-23,14 C-8,20 8,8 23,14" />}
    {n === 3 && <path className="rd-ring" d="M46,-10 C52,6 -38,28 -46,10" />}
    {n === 4 && <path className="rd-spark" d="M0,-15 L4,-4 L15,0 L4,4 L0,15 L-4,4 L-15,0 L-4,-4 Z" />}
  </svg>
}

const Ship = () => <g className="rd-ship-body">
  <path className="rd-flame" d="M-20,-5 L-40,0 L-20,5 Z" />
  <path className="rd-hull" d="M-20,-9 C-4,-13 14,-9 26,0 C14,9 -4,13 -20,9 Z" />
  <path className="rd-fin" d="M-20,-9 L-28,-17 L-8,-11 M-20,9 L-28,17 L-8,11" /><circle className="rd-window" cx="7" cy="0" r="4" />
</g>

/* The route in a 1200 × 500 box. STOPS are the stations on it, as points and
   as shares of the length up to station 4 (measured with getPointAtLength). */
const ROUTE = 'M60,392 C140,392 185,290 275,290 S420,318 510,318 S645,205 745,205 S890,120 985,120'
const POINTS = [[60, 392], [275, 290], [510, 318], [745, 205], [985, 120]] as const
export const STOPS = [0, .242, .478, .743, 1]
export function shipDistance(position: number) {
  const i = Math.min(Math.floor(position), 3)
  /* a small lead keeps the ship clear of the station it has just left */
  return Math.min(1, Math.max(.055, STOPS[i] + (STOPS[i + 1] - STOPS[i]) * (position - i)))
}

/** The year as a route: today, then one station per quarter, each a link. */
export function RouteMap({ locale, position }: { locale: Locale; position: number }) {
  const place = ([x, y]: readonly [number, number]) => ({ '--x': `${x / 12}%`, '--y': `${y / 5}%` }) as CSSProperties
  return <div className="rd-map">
    <svg className="rd-sky" viewBox="0 0 1200 500" aria-hidden="true">
      <g className="rd-stars">{[[120, 90], [214, 180], [356, 70], [430, 190], [560, 110], [640, 60], [700, 140], [840, 52], [1160, 110], [1096, 40], [44, 250], [900, 60], [40, 130], [290, 160], [480, 60]].map(([x, y], i) => <circle key={x} cx={x} cy={y} r={i % 3 ? 1.8 : 3} style={at(i)} />)}</g>
      <path className="rd-beyond" d="M985,120 C1080,120 1130,60 1200,34" />
      <path className="rd-route" d={ROUTE} pathLength={1} />
      <path className="rd-dash" d={ROUTE} />
      <g className="rd-ship" style={{ offsetPath: `path("${ROUTE}")`, offsetDistance: `${shipDistance(position) * 100}%` }}><Ship /></g>
    </svg>
    <ol>
      <li className="rd-today" style={place(POINTS[0])}><i aria-hidden="true" /><div className="rd-stop-text"><strong>{copy.today[locale]}</strong><span>{copy.todayLine[locale]}</span></div></li>
      {PRODUCT_ROADMAP.map((q, i) => <li key={q.id} style={{ ...place(POINTS[i + 1]), ...at(i) }}>
        <a className="rd-stop" href={`#${q.id}`} onClick={followHash}><Planet n={q.quarter} />
          <span className="rd-stop-text"><small>{q.label[locale]}</small><strong>{q.title[locale]}</strong>
            {q.goals.map(g => <span key={g.id}>{g.short[locale]}</span>)}</span></a>
      </li>)}
    </ol>
  </div>
}

const Candle = ({ x, top, bottom, open, close }: { x: number; top: number; bottom: number; open: number; close: number }) =>
  <g className={close < open ? 'is-up' : 'is-down'}><path d={`M${x},${top} V${bottom}`} /><rect x={x - 9} y={Math.min(open, close)} width="18" height={Math.abs(open - close)} rx="3" /></g>

/** Q1: a rocket leaves a phone; the checklist is ticked and 1.0.0 is stamped. */
const LaunchArt = () => <svg className="rd-art is-launch" viewBox="0 0 560 420" aria-hidden="true">
  <ellipse className="rd-pad" cx="280" cy="384" rx="190" ry="14" />
  <rect className="rd-phone" x="190" y="112" width="180" height="270" rx="30" /><path className="rd-notch" d="M258,130 H302" />
  <g className="rd-candles"><Candle x={226} top={286} bottom={352} open={338} close={302} /><Candle x={262} top={262} bottom={330} open={312} close={276} /><Candle x={298} top={270} bottom={326} open={284} close={312} /><Candle x={334} top={232} bottom={310} open={296} close={246} /></g>
  <path className="rd-trail" d="M280,236 V400" />
  <g className="rd-rocket"><g transform="translate(280 128) rotate(-90) scale(2.7)"><Ship /></g></g>
  <g className="rd-checks">{[0, 1, 2].map(i => <g key={i} style={at(i)} transform={`translate(44 ${168 + i * 62})`}><circle cx="16" cy="16" r="16" /><path className="rd-tick" d="M9,16 L14,21 L23,11" /><path className="rd-line" d={`M46,16 H${[112, 96, 120][i]}`} /></g>)}</g>
  <g className="rd-stamp"><rect x="404" y="176" width="124" height="60" rx="18" /><text x="466" y="215" textAnchor="middle">1.0.0</text></g>
  <g className="rd-download">{[430, 502].map((x, i) => <g key={x} style={at(i)}><rect x={x - 28} y="270" width="56" height="56" rx="16" /><path d={`M${x},283 V304 M${x - 9},296 L${x},305 L${x + 9},296 M${x - 10},313 H${x + 10}`} /></g>)}</g>
</svg>

/** Q2: 100 lights, ten traders each, beside the cup of round two. */
const LeagueArt = () => <svg className="rd-art is-league" viewBox="0 0 560 420" aria-hidden="true">
  <g className="rd-crowd">{Array.from({ length: 100 }, (_, i) => <circle key={i} cx={46 + (i % 10) * 27} cy={334 - Math.floor(i / 10) * 27} r="8" style={at(i)} />)}</g>
  <g className="rd-cup"><path className="rd-handles" d="M376,142 H346 C346,196 366,214 394,216 M500,142 H530 C530,196 510,214 482,216" />
    <path className="rd-bowl" d="M374,112 H502 V166 C502,218 474,240 438,240 C402,240 374,218 374,166 Z" /><path className="rd-stem" d="M438,240 V292 M402,296 H474" /><path className="rd-base" d="M388,304 H488 V342 H388 Z" />
    <text x="438" y="194" textAnchor="middle">2</text></g>
  <g className="rd-confetti">{[[362, 70], [404, 52], [452, 74], [492, 48], [524, 82]].map(([x, y], i) => <path key={x} d={`M${x},${y} l10,6`} style={at(i)} />)}</g>
</svg>

/** Q3: two platform modules dock with the Openfund station. */
const DockArt = () => <svg className="rd-art is-dock" viewBox="0 0 560 420" aria-hidden="true">
  <circle className="rd-orbit" cx="280" cy="210" r="172" /><circle className="rd-orbit is-inner" cx="280" cy="210" r="116" />
  {(['left', 'right'] as const).map((side, i) => { const x = i ? 392 : 24; return <g key={side} className={`rd-module is-${side}`}>
    <path className="rd-arm" d={i ? 'M392,210 H348' : 'M168,210 H212'} /><rect className="rd-screen" x={x} y="144" width="144" height="132" rx="20" />
    <path className="rd-spark-line" d={i ? 'M412,204 l22,-14 l20,10 l24,-24 l34,8' : 'M44,196 l24,10 l20,-26 l26,12 l34,-20'} pathLength={1} />
    <text x={x + 72} y="250" textAnchor="middle">{i ? 'MetaTrader' : 'cTrader'}</text></g> })}
  <circle className="rd-core" cx="280" cy="210" r="64" /><path className="rd-hex" d="M280,176 L309.4,193 V227 L280,244 L250.6,227 V193 Z M280,176 V210 M280,210 L309.4,227 M280,210 L250.6,227" />
  <g className="rd-lights">{[212, 348].map((x, i) => <circle key={x} cx={x} cy="210" r="7" style={at(i)} />)}</g>
</svg>

/** Q4: one trade passes three gates and grows into the real market. */
const GatesArt = () => <svg className="rd-art is-gates" viewBox="0 0 560 420" aria-hidden="true">
  <path className="rd-floor" d="M24,340 H536" />
  <path className="rd-thin" d="M24,262 H330" /><path className="rd-wide" d="M330,262 C390,262 400,214 536,206 L536,318 C400,310 390,262 330,262 Z" />
  {[96, 196, 296].map((x, i) => <g key={x} className="rd-gate" style={at(i)}><path d={`M${x - 30},340 V${236 - i * 34} A30,30 0 0 1 ${x + 30},${236 - i * 34} V340`} /><circle cx={x} cy={238 - i * 34 - 14} r="7" /></g>)}
  <g className="rd-candles"><Candle x={404} top={148} bottom={226} open={210} close={166} /><Candle x={444} top={112} bottom={196} open={178} close={128} /><Candle x={484} top={124} bottom={182} open={138} close={168} /><Candle x={520} top={62} bottom={156} open={140} close={78} /></g>
  <circle className="rd-trade" cx="24" cy="262" r="10" />
</svg>

export const ART = [LaunchArt, LeagueArt, DockArt, GatesArt]
