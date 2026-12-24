/* Drawings for the Ambassador (IB) page. They are decoration: the text beside
   each one carries the rule, and none shows a real result. Resting states are
   the finished picture; motion lives in partners.css behind
   prefers-reduced-motion and the page's pause button. */
const TAU = Math.PI * 2
const ring = Array.from({ length: 9 }, (_, i) => {
  const a = (i / 9) * TAU - .5, r = i % 2 ? 128 : 104
  return { x: Math.round(240 + Math.cos(a) * r * 1.42), y: Math.round(160 + Math.sin(a) * r), buys: i % 3 === 0, i }
})

/** One creator in the middle, an audience around; some people buy and a share comes back. */
export function AudienceDrawing() {
  return <svg className="pt-drawing is-audience" viewBox="0 0 480 320" aria-hidden="true" focusable="false">
    <g className="pt-waves"><circle cx="240" cy="160" r="58" /><circle cx="240" cy="160" r="58" /><circle cx="240" cy="160" r="58" /></g>
    {ring.map(p => <g key={p.i} style={{ ['--i' as string]: p.i }}>
      <path className="pt-link" d={`M240,160 L${p.x},${p.y}`} />
      {p.buys && <path className="pt-back" pathLength={100} d={`M${p.x},${p.y} L240,160`} />}
      <g className="pt-person" data-buys={p.buys || undefined} transform={`translate(${p.x} ${p.y})`}><g><circle r="21" /><circle className="pt-face" cy="-5" r="5.5" /><path className="pt-face" d="M-9,10 a9,9 0 0 1 18,0" /></g></g>
    </g>)}
    <circle className="pt-hub" cx="240" cy="160" r="46" />
    <g className="pt-horn"><path d="M218,153 h12 l24,-14 v42 l-24,-14 h-12 z" /><path d="M224,167 l5,17 h8 l-4,-16" /><path d="M262,151 q7,9 0,18 M269,144 q13,16 0,32" /></g>
  </svg>
}

/** The trader's line starts rough and settles onto the coach's steady one. */
export function CoachDrawing() {
  return <svg className="pt-drawing is-coach" viewBox="0 0 480 320" aria-hidden="true" focusable="false">
    <path className="pt-gridlines" d="M36,80 H444 M36,140 H444 M36,200 H444 M36,260 H444" />
    <path className="pt-guide" d="M36,232 C120,214 180,196 240,164 S360,104 430,74" />
    <path className="pt-trader" pathLength={1} d="M36,268 L66,196 L92,274 L120,176 L148,246 L176,170 L204,212 L232,156 L262,166 L292,134 L326,128 L360,106 L396,92 L430,74" />
    <g className="pt-notes">{[[120, 176], [232, 156], [326, 128]].map(([x, y], i) => <g key={x} style={{ ['--i' as string]: i }}><path d={`M${x},${y - 12} v-24`} /><rect x={x! - 27} y={y! - 68} width="54" height="32" rx="10" /><path d={`M${x! - 14},${y! - 56} h28 M${x! - 14},${y! - 47} h18`} /></g>)}</g>
    <g className="pt-badge"><circle cx="430" cy="74" r="25" /><path d="M419,75 l8,8 14,-17" /></g>
  </svg>
}

const ICONS = {
  link: 'M20,28 l8,-8 M17,25 l-4,4 a7,7 0 0 0 10,10 l5,-5 M31,23 l4,-4 a7,7 0 0 0 -10,-10 l-5,5',
  person: 'M24,22 a7,7 0 1 0 0,-14 a7,7 0 0 0 0,14 M11,39 a13,13 0 0 1 26,0 M36,14 v10 M31,19 h10',
  card: 'M9,13 h30 a3,3 0 0 1 3,3 v17 a3,3 0 0 1 -3,3 h-30 a3,3 0 0 1 -3,-3 v-17 a3,3 0 0 1 3,-3 z M6,21 h36 M13,30 l4,3 7,-6',
  ledger: 'M12,7 h20 a4,4 0 0 1 4,4 v30 h-24 a4,4 0 0 1 -4,-4 v-26 a4,4 0 0 1 4,-4 z M8,36 h28 M18,27 l11,-11 M18,17 h.1 M29,26 h.1',
  second: 'M7,12 h22 v17 h-22 z M19,29 v7 h22 v-17 h-12 M15,17 l7,3.5 -7,3.5 z',
  chart: 'M8,8 v32 h33 M15,32 l8,-10 6,5 11,-14 M33,13 h7 v7',
  shield: 'M24,6 l15,6 v11 c0,9 -6,15 -15,19 c-9,-4 -15,-10 -15,-19 v-11 z M17,24 l5,5 9,-11',
  terms: 'M12,6 h17 l8,8 v28 h-25 z M29,6 v8 h8 M18,23 h12 M18,30 h12 M18,16 h5',
} as const
export type PartnerIcon = keyof typeof ICONS
export const Icon = ({ name }: { name: PartnerIcon }) => <svg className="pt-icon" viewBox="0 0 48 48" aria-hidden="true" focusable="false"><path d={ICONS[name]} /></svg>
