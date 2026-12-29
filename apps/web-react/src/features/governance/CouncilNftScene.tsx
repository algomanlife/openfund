import { useEffect, useState, type CSSProperties } from 'react'
import { number, tx, type Locale } from '../information/content'
import { useLive } from './CouncilChamber'
import { COUNCIL_PASSES, nftCopy } from './councilNftContent'

/** Council NFT hero scene. ILLUSTRATION ONLY: the card is a sealed
 *  placeholder, not the NFT artwork, and no seat is really taken.
 *  A pass leaves the floating card, flies to a seat and lights it; after ten
 *  seats the observer gallery lights up and the scene starts again. It runs
 *  only on screen with the tab visible; reduced motion shows the last frame. */
const W = 460, CX = W / 2, FROM_Y = 150
const arc = (n: number, rx: number, ry: number, cy: number) => Array.from({ length: n }, (_, i) => {
  const a = Math.PI - (i * Math.PI) / (n - 1)
  return { x: CX + rx * Math.cos(a), y: cy + ry * Math.sin(a) }
})
/* seats curve towards the viewer, below the card; the gallery sits behind */
const SEATS = arc(COUNCIL_PASSES, 186, 92, 306)
const GALLERY = arc(15, 214, 128, 316)
const STEP_MS = 620, HOLD_MS = 3200

export default function CouncilNftScene({ locale }: { locale: Locale }) {
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
  const [ref, live] = useLive<HTMLDivElement>()
  const [step, setStep] = useState(reduce ? COUNCIL_PASSES : 0)
  const done = step >= COUNCIL_PASSES
  useEffect(() => {
    if (reduce || !live) return
    const t = setTimeout(() => setStep(n => (n >= COUNCIL_PASSES ? 0 : n + 1)), done ? HOLD_MS : STEP_MS)
    return () => clearTimeout(t)
  }, [live, step, done, reduce])
  const target = step > 0 ? SEATS[step - 1] : null
  return <div ref={ref} className={`cn-scene${live ? ' is-live' : ''}${done ? ' is-done' : ''}`}>
    <p className="sr-only">{tx(locale, nftCopy.scene)}</p>
    <svg viewBox={`0 0 ${W} 470`} aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="cn-glow"><stop offset="0" stopColor="var(--mint)" stopOpacity=".3" /><stop offset="1" stopColor="var(--mint)" stopOpacity="0" /></radialGradient>
        <linearGradient id="cn-beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--mint)" stopOpacity=".28" /><stop offset="1" stopColor="var(--mint)" stopOpacity="0" /></linearGradient>
      </defs>
      <circle className="cn-halo" cx={CX} cy={FROM_Y} r="190" fill="url(#cn-glow)" />
      <g className="cn-orbits"><ellipse cx={CX} cy={FROM_Y} rx="196" ry="58" /><ellipse cx={CX} cy={FROM_Y} rx="168" ry="112" /></g>
      <path className="cn-beam" d={`M${CX - 62} 250h124l92 170h-308z`} fill="url(#cn-beam)" />
      {GALLERY.map((g, i) => <circle key={i} className="cn-observer" style={{ '--i': i } as CSSProperties} cx={g.x} cy={g.y} r="5" />)}
      {SEATS.map((s, i) => <g key={i} className={`cn-seat${i < step ? ' is-lit' : ''}`}>
        <circle className="cn-seat-glow" cx={s.x} cy={s.y} r="23" />
        <circle className="cn-seat-body" cx={s.x} cy={s.y} r="14" />
        <path className="cn-seat-mark" d={`M${s.x - 5} ${s.y}l3.5 3.5 6.5-7`} />
      </g>)}
      {target && !done && !reduce && <rect key={step} className="cn-token" x={CX - 9} y={FROM_Y - 12} width="18" height="24" rx="4"
        style={{ '--dx': `${target.x - CX}px`, '--dy': `${target.y - FROM_Y}px` } as CSSProperties} />}
    </svg>
    <div className="cn-card" aria-hidden="true"><div className="cn-card-in">
      <span className="cn-card-top"><img src={`${import.meta.env.BASE_URL}assets/mark-mint.svg`} width="20" height="22" alt="" /><b dir="ltr">{number(Math.max(1, step), locale)} / {number(COUNCIL_PASSES, locale)}</b></span>
      <svg viewBox="0 0 120 84"><path d="M14 72a46 46 0 0 1 92 0M32 72a28 28 0 0 1 56 0" /><path className="cn-lock" d="M48 58h24v18H48zM53 58v-6a7 7 0 0 1 14 0v6" /></svg>
      <strong>{tx(locale, nftCopy.councilPass)}</strong><small>{tx(locale, nftCopy.holderOnly)}</small>
    </div></div>
  </div>
}
