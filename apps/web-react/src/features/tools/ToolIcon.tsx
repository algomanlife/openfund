import type { ReactNode } from 'react'
import type { ToolSpec } from '../../cms/contentTypes'

/* Animated tool icons for /tools (owner request 2026-12-10): one original
   drawing per calculator that acts out what it computes. Motion is CSS only
   (transform, opacity, stroke-dashoffset in tools.css), loops slowly, runs a
   little livelier while the card is hovered or focused, and stops under
   prefers-reduced-motion, which shows the drawing's resting frame. */
const ICONS: Record<string, ReactNode> = {
  /* a target with the position block growing to the size that fits the risk */
  'position-size': <>
    <circle cx="24" cy="24" r="17" className="ti-line ti-faint" />
    <circle cx="24" cy="24" r="10" className="ti-line ti-faint" />
    <path d="M24 3v8M24 37v8M3 24h8M37 24h8" className="ti-line" />
    <rect x="18" y="18" width="12" height="12" rx="2" className="ti-fill ti-grow" />
  </>,
  /* a lever on its fulcrum: a small weight lifts a large one */
  'leverage-margin': <>
    <path d="M24 34l-6 9h12z" className="ti-fill-soft" />
    <g className="ti-tilt">
      <path d="M5 30h38" className="ti-line ti-thick" />
      <rect x="6" y="22" width="7" height="7" rx="1.5" className="ti-fill" />
      <rect x="31" y="17" width="11" height="12" rx="2" className="ti-fill-soft" />
    </g>
  </>,
  /* price falls towards the dashed liquidation line, which flashes on touch */
  'liquidation-price': <>
    <path d="M4 36h40" className="ti-line ti-warn ti-dash ti-flash" />
    <path d="M4 10l9 6 7-4 8 9 6-2 10 15" className="ti-line ti-thick ti-draw" pathLength="100" />
    <circle cx="44" cy="34" r="3" className="ti-warn-fill ti-flash" />
  </>,
  /* a PnL line drawing itself upwards, with the profit arrow */
  'perp-pnl': <>
    <path d="M4 42h40M4 42V6" className="ti-line ti-faint" />
    <path d="M6 36l8-7 7 4 9-12 6 4 8-11" className="ti-line ti-thick ti-draw" pathLength="100" />
    <path d="M38 8h6v6" className="ti-line ti-thick ti-pop" />
  </>,
  /* two arrows trading places: longs and shorts paying each other */
  'funding-rate': <>
    <g className="ti-spin">
      <path d="M38 17a15 15 0 0 0-26-3" className="ti-line ti-thick" />
      <path d="M10 8v7h7" className="ti-line ti-thick" />
      <path d="M10 31a15 15 0 0 0 26 3" className="ti-line ti-thick ti-alt" />
      <path d="M38 40v-7h-7" className="ti-line ti-thick ti-alt" />
    </g>
    <circle cx="24" cy="24" r="4" className="ti-fill ti-pulse" />
  </>,
  /* a short risk bar and a tall reward bar growing in turn */
  'risk-reward': <>
    <path d="M4 42h40" className="ti-line ti-faint" />
    <rect x="9" y="28" width="10" height="14" rx="2" className="ti-warn-fill ti-bar ti-bar-a" />
    <rect x="29" y="8" width="10" height="34" rx="2" className="ti-fill ti-bar ti-bar-b" />
  </>,
  /* a die tumbling: the odds of a losing streak */
  'risk-of-ruin': <>
    <g className="ti-roll">
      <rect x="10" y="10" width="28" height="28" rx="6" className="ti-line ti-thick" />
      <circle cx="18" cy="18" r="2.6" className="ti-dot" />
      <circle cx="24" cy="24" r="2.6" className="ti-dot" />
      <circle cx="30" cy="30" r="2.6" className="ti-dot" />
    </g>
  </>,
  /* equity dips to the drawdown floor and recovers */
  'prop-drawdown': <>
    <path d="M4 38h40" className="ti-line ti-warn ti-dash" />
    <path d="M4 14h40" className="ti-line ti-faint ti-dash" />
    <g className="ti-dip">
      <circle cx="24" cy="22" r="4" className="ti-fill" />
    </g>
    <path d="M4 20l8 2 6 8 6 4 6-8 7 2 7-10" className="ti-line ti-thick ti-draw" pathLength="100" />
  </>,
  /* uneven daily bars settling to an even height */
  'consistency-rule': <>
    <path d="M4 42h40" className="ti-line ti-faint" />
    <path d="M4 20h40" className="ti-line ti-faint ti-dash" />
    {[7, 17, 27, 37].map((x, i) => <rect key={x} x={x} y="20" width="6" height="22" rx="1.5" className={`ti-fill ti-even ti-even-${i}`} />)}
  </>,
  /* a journal page scanned by a magnifier */
  'journal-analyzer': <>
    <rect x="7" y="5" width="26" height="34" rx="3" className="ti-line ti-thick" />
    <path d="M12 13h16M12 19h16M12 25h10" className="ti-line ti-faint" />
    <g className="ti-scan">
      <circle cx="30" cy="30" r="7" className="ti-line ti-thick ti-lens" />
      <path d="M35 35l7 7" className="ti-line ti-thick" />
    </g>
  </>,
}
const FALLBACK: Record<ToolSpec['category'], string> = { sizing: 'position-size', risk: 'risk-reward', analysis: 'journal-analyzer' }

export default function ToolIcon({ slug, category }: { slug: string; category: ToolSpec['category'] }) {
  const key = slug in ICONS ? slug : FALLBACK[category]
  return <span className={`tool-icon ti-${key}`} aria-hidden="true">
    <svg viewBox="0 0 48 48" width="30" height="30" focusable="false">{ICONS[key]}</svg>
  </span>
}
