/**
 * The largest open positions on Gains Network, for the Trade Radar bubbles.
 *
 * Reads two public Gains files per chain: `/trading-variables` (pair names,
 * collateral prices and decimals) and `/open-trades`. Read-only: nothing here
 * signs, sends or simulates a transaction, and no Openfund account, price or
 * order uses these numbers. A row with any missing or impossible field is
 * dropped, never repaired.
 */
export const GAINS_CHAINS = [
  { id: 'arbitrum', url: 'https://backend-arbitrum.gains.trade' },
  { id: 'base', url: 'https://backend-base.gains.trade' },
]
const WALLET = /^0x[0-9a-fA-F]{40}$/
/* 1e10 prices and 1e3 leverage: the same conventions as gains-portfolio.js */
const PRICE = 1e10, LEVERAGE = 1e3
const positive = value => {
  const n = typeof value === 'string' && value !== '' ? Number(value) : typeof value === 'number' ? value : NaN
  return Number.isFinite(n) && n > 0 ? n : null
}
const name = value => (typeof value === 'string' && /^[A-Za-z0-9_.-]{1,24}$/.test(value) ? value : null)

/** Pair names and collateral conversion of one chain; the rest of the 3 MB file is not kept. */
export function toGainsVariables(body) {
  const pairs = (Array.isArray(body?.pairs) ? body.pairs : []).map(p => (name(p?.from) && name(p?.to) ? { from: p.from, to: p.to } : null))
  const collaterals = new Map()
  for (const c of Array.isArray(body?.collaterals) ? body.collaterals : []) {
    const usd = positive(c?.prices?.collateralPriceUsd), decimals = Number(c?.collateralConfig?.decimals), symbol = name(c?.symbol)
    if (usd && symbol && Number.isInteger(decimals) && decimals >= 0 && decimals <= 36) collaterals.set(String(c.collateralIndex), { usd, decimals, symbol })
  }
  if (!pairs.length || !collaterals.size) throw new Error('gains_variables_invalid')
  return { pairs, collaterals }
}

/** Open market positions of one chain, largest first. Limit and stop orders are not positions. */
export function toGainsPositions(rows, { pairs, collaterals }, chain, limit = 100) {
  if (!Array.isArray(rows)) throw new Error('gains_trades_invalid')
  return rows.flatMap(row => {
    const t = row?.trade
    if (!t || t.isOpen !== true || String(t.tradeType) !== '0' || typeof t.long !== 'boolean' || !WALLET.test(t.user)) return []
    const pair = pairs[Number(t.pairIndex)], collateral = collaterals.get(String(t.collateralIndex))
    const amount = positive(t.collateralAmount), leverage = positive(t.leverage), open = positive(t.openPrice)
    if (!pair || !collateral || !amount || !leverage || !open) return []
    const margin = amount / 10 ** collateral.decimals * collateral.usd
    /* relisted stocks carry a suffix (TSLA_1); the reader sees the ticker */
    const base = pair.from.replace(/_\d+$/, '')
    return [{
      id: `gains:${chain}:${t.user.toLowerCase()}:${t.index}`, venue: 'gains', chain, wallet: t.user.toLowerCase(), name: '',
      coin: pair.to === 'USD' ? base : `${base}/${pair.to}`, symbol: `${pair.from}/${pair.to}`, side: t.long ? 'long' : 'short',
      value: margin * leverage / LEVERAGE, margin, leverage: leverage / LEVERAGE, entry: open / PRICE, collateral: collateral.symbol,
      tp: positive(t.tp) ? positive(t.tp) / PRICE : null, sl: positive(t.sl) ? positive(t.sl) / PRICE : null,
    }]
  }).sort((a, b) => b.value - a.value).slice(0, limit)
}

/** Price-move result at `mark`, before fees. Without a mark it stays unknown. */
export function withMark(position, mark) {
  const known = Number.isFinite(mark) && mark > 0
  const move = known ? (mark / position.entry - 1) * (position.side === 'long' ? 1 : -1) : null
  return { ...position, mark: known ? mark : null, upnl: known ? position.value * move : null, roe: known ? move * position.leverage : null }
}
