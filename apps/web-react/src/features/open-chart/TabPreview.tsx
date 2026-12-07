import { useEffect, useState } from 'react'
import SymbolIcon from './SymbolIcon'
import { describe, displayTicker, type MarketRow } from './symbols'

/* Hover card of an Open Chart tab: a small picture of that tab's chart (the
   snapshot open-chart.js took when the user last left it, else a line of the
   market's last 48 hourly closes), with the market, timeframe, price and 24h
   change. Read-only: nothing here trades or changes an account. */

export type Thumb = { src: string; at: number }
type Candle = { close: number }
type Fetch = (symbol: string, interval: string, from: number, to: number) => Promise<Candle[]>

/** tab label of a Vela timeframe: '1' → 1m, '60' → 1h, '2D' → 2D, 'W' → 1W */
export function tfLabel(tf: string): string {
  const s = String(tf)
  if (/^\d+$/.test(s)) { const n = Number(s); return n % 60 === 0 ? `${n / 60}h` : `${n}m` }
  if (/^[DWM]$/.test(s)) return `1${s}`
  const m = /^(\d+)([mhdDWM])$/.exec(s)
  return m ? `${m[1]}${m[2] === 'd' ? 'D' : m[2]}` : s
}

export const fmtPrice = (v: number | null) => v == null ? '—' : v.toLocaleString('en-US', { maximumFractionDigits: v >= 1000 ? 2 : v >= 1 ? 4 : 8 })
export const fmtChange = (v: number | null) => v == null ? '' : `${v >= 0 ? '+' : ''}${(v * 100).toFixed(2)}%`

const lines = new Map<string, { at: number; closes: number[] }>()
function useCloses(symbol: string, fetchCandles: Fetch | undefined, skip: boolean) {
  const cached = lines.get(symbol)
  const [closes, setCloses] = useState<number[] | null>(cached ? cached.closes : null)
  useEffect(() => {
    if (skip || !fetchCandles) return
    const hit = lines.get(symbol)
    if (hit && Date.now() - hit.at < 5 * 60_000) { setCloses(hit.closes); return }
    let live = true
    const now = Date.now()
    fetchCandles(symbol, '1h', now - 48 * 3600_000, now).then(bars => {
      const next = bars.map(b => b.close).filter(Number.isFinite)
      lines.set(symbol, { at: Date.now(), closes: next })
      if (live) setCloses(next)
    }, () => { if (live) setCloses([]) })
    return () => { live = false }
  }, [symbol, fetchCandles, skip])
  return closes
}

function Spark({ closes }: { closes: number[] }) {
  const lo = Math.min(...closes), hi = Math.max(...closes), span = hi - lo || 1
  const pts = closes.map((c, i) => `${(i / Math.max(closes.length - 1, 1)) * 280},${8 + (1 - (c - lo) / span) * 132}`).join(' ')
  const up = closes[closes.length - 1] >= closes[0]
  return <svg className={`oc-preview-spark ${up ? 'up' : 'down'}`} viewBox="0 0 280 148" preserveAspectRatio="none" aria-hidden="true">
    <polyline points={`0,148 ${pts} 280,148`} className="area" /><polyline points={pts} className="line" />
  </svg>
}

export default function TabPreview({ tab, row, thumb, anchor, locale, seenLabel, fetchCandles }: {
  tab: { symbol: string; timeframe: string }; row?: MarketRow; thumb?: Thumb; anchor: DOMRect
  locale: string; seenLabel: string; fetchCandles?: Fetch
}) {
  const closes = useCloses(tab.symbol, fetchCandles, !!thumb)
  const ago = thumb ? Math.round((thumb.at - Date.now()) / 60_000) : null
  const seen = ago == null ? null : new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(ago, 'minute')
  const width = 300
  const left = Math.max(8, Math.min(anchor.left, window.innerWidth - width - 8))
  return <div className="oc-preview" role="tooltip" style={{ top: anchor.bottom + 6, left, width }}>
    <div className="oc-preview-shot">
      {thumb ? <img src={thumb.src} alt="" /> : closes && closes.length > 1 ? <Spark closes={closes} /> : <span className="oc-preview-empty" />}
      {seen && <span className="oc-preview-seen">{seenLabel} {seen}</span>}
    </div>
    <div className="oc-preview-info" dir="ltr">
      {row ? <SymbolIcon row={row} size={22} /> : <span className="oc-tab-dot" aria-hidden="true" />}
      <div className="oc-preview-name">
        <b>{row ? displayTicker(row) : tab.symbol.replace('/', '')}</b>
        <small>{row ? describe(row) : tab.symbol} · {tfLabel(tab.timeframe)}</small>
      </div>
      <div className="oc-preview-price">
        <b>{fmtPrice(row?.price ?? null)}</b>
        {row?.change != null && <small className={row.change >= 0 ? 'up' : 'down'}>{fmtChange(row.change)}</small>}
      </div>
    </div>
  </div>
}
