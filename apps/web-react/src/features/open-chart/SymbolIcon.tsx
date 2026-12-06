import { useId, type ReactNode } from 'react'
import { iconSpec, rootTicker, type MarketRow } from './symbols'
import logos from './symbol-logos.json'

/* Market logos. Real logos from licensed icon sets (public/assets/symbols,
   see NOTICE.txt and scripts/build-symbol-logos.mjs): coin logos, currency
   flags and company marks. A market without a logo in those sets, and the
   commodities, keep a drawn badge (metal / oil / gas mark or a colour
   monogram). Decorative: the ticker is always shown next to it. */
const LOGO = logos as { crypto: Record<string, string>; flags: Record<string, string>; brands: Record<string, string> }
const asset = (path: string) => `${import.meta.env.BASE_URL}assets/symbols/${path}`

/** the logo file of a market, when one exists */
export function logoPath(row: Pick<MarketRow, 'base' | 'quote' | 'group'>): string | null {
  const base = rootTicker(row.base)
  if (row.group === 'crypto') return LOGO.crypto[base] || null
  if (row.group === 'stocks') return LOGO.brands[base] || null
  return null
}

/** simplified national flags, drawn in a 24×24 box (clipped to a circle by the caller) */
function flag(code: string): ReactNode {
  const W = 24
  const stripesH = (colors: string[]) => colors.map((c, i) => <rect key={i} x="0" y={(i * W) / colors.length} width={W} height={W / colors.length + 0.2} fill={c} />)
  const stripesV = (colors: string[]) => colors.map((c, i) => <rect key={i} y="0" x={(i * W) / colors.length} height={W} width={W / colors.length + 0.2} fill={c} />)
  const nordic = (bg: string, cross: string, inner?: string) => <>
    <rect width={W} height={W} fill={bg} />
    <rect x="7" y="0" width="5" height={W} fill={cross} /><rect x="0" y="9.5" width={W} height="5" fill={cross} />
    {inner && <><rect x="8.25" y="0" width="2.5" height={W} fill={inner} /><rect x="0" y="10.75" width={W} height="2.5" fill={inner} /></>}
  </>
  const union = (scale = 1) => <g transform={`scale(${scale})`}>
    <rect width={W} height={W} fill="#012169" />
    <path d="M0 0L24 24M24 0L0 24" stroke="#fff" strokeWidth="4.5" /><path d="M0 0L24 24M24 0L0 24" stroke="#C8102E" strokeWidth="1.6" />
    <path d="M12 0V24M0 12H24" stroke="#fff" strokeWidth="6" /><path d="M12 0V24M0 12H24" stroke="#C8102E" strokeWidth="3.4" />
  </g>
  switch (code) {
    case 'USD': return <>
      {stripesH(['#B22234', '#fff', '#B22234', '#fff', '#B22234', '#fff', '#B22234'])}
      <rect width="11" height="10.3" fill="#3C3B6E" />
      {[2.5, 5.5, 8.5].flatMap(x => [2.4, 5.2, 8].map(y => <circle key={`${x}-${y}`} cx={x} cy={y} r=".75" fill="#fff" />))}
    </>
    case 'EUR': return <>
      <rect width={W} height={W} fill="#003399" />
      {Array.from({ length: 12 }, (_, i) => <circle key={i} cx={12 + 6.2 * Math.cos((i * Math.PI) / 6)} cy={12 + 6.2 * Math.sin((i * Math.PI) / 6)} r="1" fill="#FFCC00" />)}
    </>
    case 'JPY': return <><rect width={W} height={W} fill="#fff" /><circle cx="12" cy="12" r="5.6" fill="#BC002D" /></>
    case 'GBP': return union()
    case 'CHF': return <><rect width={W} height={W} fill="#DA291C" /><rect x="10" y="5" width="4" height="14" fill="#fff" /><rect x="5" y="10" width="14" height="4" fill="#fff" /></>
    case 'AUD': return <><rect width={W} height={W} fill="#012169" />{union(0.5)}
      <circle cx="6" cy="18" r="2" fill="#fff" /><circle cx="18" cy="6" r="1.1" fill="#fff" /><circle cx="15" cy="12" r="1.1" fill="#fff" /><circle cx="20" cy="11" r="1.1" fill="#fff" /><circle cx="18" cy="19" r="1.3" fill="#fff" /></>
    case 'NZD': return <><rect width={W} height={W} fill="#012169" />{union(0.5)}
      {[[18, 6], [15, 12], [20, 11], [18, 19]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.3" fill="#C8102E" stroke="#fff" strokeWidth=".5" />)}</>
    case 'CAD': return <>{stripesV(['#D52B1E', '#fff', '#fff', '#D52B1E'])}
      <path d="M12 6.5l1.2 2.4 1.6-.6-.6 3.4 2-1.6.4 1.4 1.6-.2-.9 2.2.9.6L14 16l.4 1.7-2.1-.4V20h-.6v-2.7l-2.1.4.4-1.7-4.2-2.4.9-.6-.9-2.2 1.6.2.4-1.4 2 1.6-.6-3.4 1.6.6z" fill="#D52B1E" /></>
    case 'CNH': return <><rect width={W} height={W} fill="#EE1C25" />
      <path d="M7 4.5l1.06 3.26h3.43l-2.77 2.02 1.06 3.26L7 11.02l-2.78 2.02 1.06-3.26L2.5 7.76h3.44z" fill="#FFFF00" />
      {[[13, 4], [15, 7], [15, 10.5], [13, 13]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r=".9" fill="#FFFF00" />)}</>
    case 'SGD': return <>{stripesH(['#EF3340', '#fff'])}<circle cx="7" cy="6" r="3.6" fill="#fff" /><circle cx="8.4" cy="6" r="3.4" fill="#EF3340" />
      {[[10.2, 3.6], [12.4, 4.6], [12.4, 7.2], [10.2, 8.2], [11.3, 6]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r=".6" fill="#fff" />)}</>
    case 'SEK': return nordic('#006AA7', '#FECC02')
    case 'NOK': return nordic('#BA0C2F', '#fff', '#00205B')
    case 'KRW': return <><rect width={W} height={W} fill="#fff" />
      <path d="M7 12a5 5 0 0 1 10 0z" fill="#CD2E3A" /><path d="M7 12a5 5 0 0 0 10 0z" fill="#0047A0" />
      <path d="M7 12a2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 1 5 0" fill="#CD2E3A" /><path d="M7 12a2.5 2.5 0 0 1 5 0 2.5 2.5 0 0 0 5 0" fill="#0047A0" /></>
    case 'INR': return <>{stripesH(['#FF9933', '#fff', '#138808'])}<circle cx="12" cy="12" r="2.6" fill="none" stroke="#000080" strokeWidth=".8" /><circle cx="12" cy="12" r=".7" fill="#000080" /></>
    case 'MXN': return <>{stripesV(['#006847', '#fff', '#CE1126'])}<circle cx="12" cy="12" r="2.2" fill="#8C5A2B" /></>
    case 'TWD': return <><rect width={W} height={W} fill="#FE0000" /><rect width="12" height="12" fill="#000095" /><circle cx="6" cy="6" r="2.8" fill="#fff" /></>
    case 'ZAR': return <><rect width={W} height="12" fill="#E03C31" /><rect y="12" width={W} height="12" fill="#001489" />
      <path d="M0 0L11 12L0 24" fill="none" stroke="#fff" strokeWidth="7" /><path d="M0 0L11 12H24M11 12L0 24" fill="none" stroke="#007749" strokeWidth="4" />
      <path d="M0 3.5L7 12L0 20.5z" fill="#FFB81C" /><path d="M0 6L5 12L0 18z" fill="#000" /></>
    case 'BRL': return <><rect width={W} height={W} fill="#009C3B" /><path d="M12 3.5L21.5 12L12 20.5L2.5 12z" fill="#FFDF00" /><circle cx="12" cy="12" r="4.4" fill="#002776" />
      <path d="M7.8 11.2q4.4-1.4 8.4 1.2" fill="none" stroke="#fff" strokeWidth=".9" /></>
    default: return <><rect width={W} height={W} fill="#4b5a52" /><text x="12" y="15.5" textAnchor="middle" fontSize="9" fontWeight="700" fill="#fff" fontFamily="Ubuntu,sans-serif">{code.slice(0, 3)}</text></>
  }
}

function commodityMark(type: 'metal' | 'oil' | 'gas', color: string): ReactNode {
  if (type === 'metal') return <>
    <rect width="24" height="24" rx="12" fill="#1c2420" />
    <path d="M5 16.5L7.6 10h8.8l2.6 6.5z" fill={color} /><path d="M7.6 10h8.8l-1-2.5H8.6z" fill={color} opacity=".75" />
    <path d="M8.6 7.5h6.8" stroke="#fff" strokeOpacity=".55" strokeWidth=".8" />
  </>
  if (type === 'oil') return <>
    <rect width="24" height="24" rx="12" fill="#e8b483" />
    <path d="M12 4.5C9.2 9 7.5 11.6 7.5 14a4.5 4.5 0 0 0 9 0c0-2.4-1.7-5-4.5-9.5z" fill={color} />
    <path d="M10 14.5a2 2 0 0 0 2 2" stroke="#fff" strokeOpacity=".7" strokeWidth=".9" fill="none" strokeLinecap="round" />
  </>
  return <>
    <rect width="24" height="24" rx="12" fill="#dbe7ff" />
    <path d="M12 4c.8 3.2 4.5 5.2 4.5 9.3A4.5 4.5 0 0 1 7.5 13.3c0-1.8.8-3.1 1.8-4.1.2 1.6.9 2.5 1.8 2.9C10.6 9.4 11 6.6 12 4z" fill={color} />
    <path d="M12 12.2c.9 1.3 2 2.1 2 3.5a2 2 0 0 1-4 0c0-1.1.9-2 2-3.5z" fill="#9cc0ff" />
  </>
}

export default function SymbolIcon({ row, size = 20 }: { row: Pick<MarketRow, 'base' | 'quote' | 'group'>; size?: number }) {
  const id = useId().replace(/:/g, '')
  const spec = iconSpec(row)
  if (spec.kind === 'pair' && LOGO.flags[spec.a] && LOGO.flags[spec.b]) {
    /* two overlapping round flags, base in front */
    return <span className="oc-sym-icon oc-sym-pair" style={{ inlineSize: size, blockSize: size }} aria-hidden="true">
      <img src={asset(LOGO.flags[spec.b])} alt="" draggable={false} />
      <img src={asset(LOGO.flags[spec.a])} alt="" draggable={false} />
    </span>
  }
  const file = logoPath(row)
  if (file) return <img className="oc-sym-icon oc-sym-logo" src={asset(file)} width={size} height={size} alt="" aria-hidden="true" draggable={false} loading="lazy" decoding="async" />
  if (spec.kind === 'pair') {
    /* two overlapping flags, base in front (as in a currency-pair badge) */
    return <svg className="oc-sym-icon" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={`${id}a`}><circle cx="8.5" cy="8.5" r="7.5" /></clipPath>
        <clipPath id={`${id}b`}><circle cx="15.5" cy="15.5" r="7.5" /></clipPath>
      </defs>
      <g clipPath={`url(#${id}b)`}><g transform="translate(8 8) scale(.625)">{flag(spec.b)}</g></g>
      <circle cx="15.5" cy="15.5" r="7.5" fill="none" stroke="#0005" strokeWidth=".6" />
      <circle cx="8.5" cy="8.5" r="8.2" fill="var(--oc-icon-ring, #0b0f0e)" />
      <g clipPath={`url(#${id}a)`}><g transform="translate(1 1) scale(.625)">{flag(spec.a)}</g></g>
      <circle cx="8.5" cy="8.5" r="7.5" fill="none" stroke="#0005" strokeWidth=".6" />
    </svg>
  }
  if (spec.kind === 'commodity') return <svg className="oc-sym-icon" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false">{commodityMark(spec.type, spec.color)}</svg>
  const len = [...spec.text].length
  return <svg className="oc-sym-icon" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false">
    {spec.shape === 'circle' ? <circle cx="12" cy="12" r="12" fill={spec.color} /> : <rect width="24" height="24" rx="6" fill={spec.color} />}
    <text x="12" y={len > 1 ? 15.8 : 16.6} textAnchor="middle" fontSize={len > 1 ? 10 : 13} fontWeight="700" fill="#fff" fontFamily="Ubuntu,system-ui,sans-serif">{spec.text}</text>
  </svg>
}
