import { fpCommission } from './fp-policy.js'
import { fallbackPct } from '../../packages/openfund-commission/index.mjs'
/** Openfund simulation v1. Decimal-only valuation shared by engine and portfolio.
 * This is an isolated virtual-DAI policy, not a reproduction of Gains v10 fees. */
import Decimal from 'decimal.js'
Decimal.set({ precision: 40, rounding: Decimal.ROUND_HALF_UP })
export const D = v => new Decimal(v)
export const SIM = {
  INITIAL_BALANCE: '100000.00', MAINT_PCT: process.env.SIM_MAINT_PCT || '10',
  MIN_MARGIN: '1', STALE_MS: 5000,
}
if (!D(SIM.MAINT_PCT).isFinite() || D(SIM.MAINT_PCT).lt(0) || D(SIM.MAINT_PCT).gte(100))
  throw new Error('Invalid SIM_MAINT_PCT')
/* percentage commission for a market with no FundingPips class and for
   pre-parity snapshots: the published schedule (OPS NEW2) */
export const feePct = (meta, symbol) => fallbackPct(meta, symbol)
/* Execution guarantee (ADR 0069): zero spread on every account and market.
   Orders open and close at the Open Oracle composite; the published
   commission (feePct) is the only trading charge. The function stays so
   every call site keeps one place that defines the spread policy. */
export const spreadPct = () => '0'
export const withSpread = (price, side, dir, meta, symbol) =>
  D(price).times(D(1).plus(D(spreadPct(meta, symbol)).div(100).times((side === 'long') === (dir === 'open') ? 1 : -1)))
export const pnl = (qty, entry, mark, side) => D(qty).times(D(mark).minus(entry)).times(side === 'long' ? 1 : -1)
export const closingFee = (p, md) =>
  (p.commission_model ? fpCommission(md.marketMeta(p.market), p.market, p.quantity, p.entry_price, p.commission_model) : null) ??
  D(p.margin).times(p.leverage).times(feePct(md.marketMeta(p.market), p.market)).div(100)
export function freshMark(md, market) {
  const m = md.mark(market)
  /* `blocked`: an Open Oracle composite whose sources diverge or whose market is closed (never executable) */
  if (!m || m.blocked || !Number.isFinite(m.at) || m.at > Date.now() + 1000 || Date.now() - m.at > SIM.STALE_MS) return null
  try { return D(m.mark).isFinite() && D(m.mark).gt(0) ? m : null } catch { return null }
}
export function positionMetrics(p, md) {
  const m = freshMark(md, p.market), fee = closingFee(p, md)
  const gross = m ? pnl(p.quantity, p.entry_price, m.mark, p.side) : null
  const exit = m ? withSpread(m.mark, p.side, 'close', md.marketMeta(p.market), p.market) : null
  const net = exit ? pnl(p.quantity, p.entry_price, exit, p.side).minus(fee) : null
  // margin + executable gross - closing fee = maintenance collateral.
  const move = D(p.margin).times(D(1).minus(D(SIM.MAINT_PCT).div(100))).minus(fee).div(p.quantity)
  const executionLiq = D(p.entry_price).plus(move.times(p.side === 'long' ? -1 : 1))
  const multiplier = withSpread(1, p.side, 'close', md.marketMeta(p.market), p.market)
  return { mark: m ? D(m.mark).toString() : null, gross, net, fee,
    liquidation: Decimal.max(0, executionLiq.div(multiplier)).toFixed(10) }
}
/** Exact equity (10 decimals) for the account record, or null when an open position has no fresh mark. */
export function accountEquity(balance, positions, md) {
  let equity = D(balance)
  for (const p of positions) {
    const m = md ? freshMark(md, p.market) : null
    if (!m) return null
    equity = equity.plus(pnl(p.quantity, p.entry_price, m.mark, p.side))
  }
  return equity.toFixed(10)
}
export function accountMetrics(account, positions, md) {
  let gross = D(0), net = D(0), known = true
  for (const p of positions) {
    const v = positionMetrics(p, md)
    if (v.gross === null) known = false
    else { gross = gross.plus(v.gross); net = net.plus(v.net) }
  }
  const balance = D(account.balance), used = D(account.used_margin)
  const equity = known ? balance.plus(gross) : null
  /* settlement_balance = the balance after closing every open position at
     the current mark (exit spread and closing fee included) — the exact
     value #closeTx would book. Used for closed-profit pass decisions. */
  return { balance: balance.toFixed(2), equity: equity?.toFixed(2) ?? null,
    settlement_balance: known ? balance.plus(net).toFixed(10) : null,
    used_margin: used.toFixed(2), free_margin: equity ? Decimal.max(0, equity.minus(used)).toFixed(2) : null,
    unrealized_pnl: known ? gross.toFixed(2) : null, valuation_status: known ? 'fresh' : 'stale',
    margin_ratio: equity && used.gt(0) ? equity.div(used).times(100).toFixed(4) : null }
}

/** Sum of the reward withdrawals (negative) and their reversals in the ledger of an account. */
export async function rewardAdjustments(q, accountId) {
  const { rows } = await q.query(
    "SELECT coalesce(sum(amount), 0)::text AS total FROM trading_ledger WHERE account_id=$1 AND event IN ('reward_withdrawal','reward_reversal')", [accountId])
  return rows[0].total
}
