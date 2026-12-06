import { useEffect, useState } from 'react'
import { toRows, type MarketRow } from './symbols'

/* Open Oracle markets with their latest price and 24h change
   (GET /api/oracle/overview), shared by the tab icons and the symbol search. */
let cache: { at: number; rows: MarketRow[] } | null = null
let pending: Promise<MarketRow[]> | null = null

export function loadMarketRows(maxAge = 30_000): Promise<MarketRow[]> {
  if (cache && Date.now() - cache.at < maxAge) return Promise.resolve(cache.rows)
  if (!pending) {
    pending = fetch('/api/oracle/overview', { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(10_000) })
      .then(async response => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        const rows = toRows((await response.json())?.data)
        if (!rows.length) throw new Error('empty catalogue')
        cache = { at: Date.now(), rows }
        return rows
      })
      .finally(() => { pending = null })
  }
  return pending
}

export const cachedMarketRows = () => cache?.rows || null

/** the market rows, or null while loading / unavailable */
export function useMarketRows(): MarketRow[] | null {
  const [rows, setRows] = useState<MarketRow[] | null>(cachedMarketRows)
  useEffect(() => {
    let live = true
    loadMarketRows(10 * 60_000).then(r => { if (live) setRows(r) }, () => { /* tabs keep their plain dot */ })
    return () => { live = false }
  }, [])
  return rows
}
