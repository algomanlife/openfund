/* FundingPips standard-account terms, transcribed 2026-12-01 (ADR 0072).
 * Only newly frozen snapshots carry fpParityVersion. Historical snapshots
 * and positions keep their original financial interpretation. */
import Decimal from 'decimal.js'
import { contractSpec } from './contract-specs.js'
import { COMMISSION, perLotUsd } from '../../packages/openfund-commission/index.mjs'
const D = v => new Decimal(v)
export const FP_LEVERAGE = Object.freeze({
  standard: { evaluation: { forex: 100, metals: 30, energies: 10, indices: 20, crypto: 2 }, master: { forex: 100, metals: 50, energies: 50, indices: 50, crypto: 1 } },
  'one-phase': { evaluation: { forex: 100, metals: 30, energies: 10, indices: 20, crypto: 2 }, master: { forex: 100, metals: 50, energies: 50, indices: 50, crypto: 1 } },
  instant: { master: { forex: 50, metals: 50, energies: 50, indices: 50, crypto: 2 } },
})
export const FP_BASE_LEVERAGE = { standard: FP_LEVERAGE.standard.evaluation, 'one-phase': FP_LEVERAGE['one-phase'].evaluation, instant: { forex: 50, metals: 10, energies: 10, indices: 10, crypto: 2 } }
export const FP_TIERS = [['0.05', 50], ['0.10', 30], ['0.15', 25], ['0.25', 20], ['0.50', 10], [null, 5]]
export function fpAssetClass(meta, market) {
  const group = String(meta?.group || '').toLowerCase()
  if (['forex', 'indices', 'crypto'].includes(group)) return group
  if (group !== 'commodities') return null
  const base = String(meta?.base || String(market).split('/')[0]).toUpperCase()
  if (['XAU','GOLD','XAG','SILVER','XPT','PLATINUM','XPD','PALLADIUM','HG','COPPER','XCU'].includes(base)) return 'metals'
  if (['WTI','USOIL','CL','OIL','BRENT','UKOIL','BRN','NG','NATGAS','XNG'].includes(base)) return 'energies'
  return null
}
const fpModel = model => model === 'one-step' ? 'one-phase' : model
export const fpEnabled = rules => rules?.fpParityVersion >= 1 && Object.hasOwn(FP_LEVERAGE, fpModel(rules.model))
/* Owner decision D2 (2026-12-01): every market Open Oracle serves is tradable.
 * FundingPips terms govern only a market with a defined class mapping; any
 * other market keeps the Openfund leverage ceiling, fee and size rules. */
export const fpApplies = (rules, meta, market) => fpEnabled(rules) && fpAssetClass(meta, market) != null
export const fpMaster = rules => rules?.funded || rules?.model === 'instant'
export function fpLeverageCap(meta, market, rules) {
  const matrix = FP_LEVERAGE[fpModel(rules.model)]?.[fpMaster(rules) ? 'master' : 'evaluation']
  return matrix?.[fpAssetClass(meta, market)] ?? 0
}
export const fpDynamic = (rules, asset) => fpEnabled(rules) && fpMaster(rules) && ['metals','energies','indices'].includes(asset)
const fail = reason => { throw Object.assign(new Error(reason), { status: 400 }) }
export function tierMargin(lots, contractSize, price) {
  let from = D(0), margin = D(0), remaining = D(lots)
  for (const [end, leverage] of FP_TIERS) {
    const volume = end == null ? remaining : Decimal.min(remaining, D(end).minus(from))
    margin = margin.plus(volume.times(contractSize).times(price).div(leverage))
    remaining = remaining.minus(volume)
    if (end == null || remaining.lte(0)) break /* the last tier takes the rest: a division residue never continues */
    from = D(end)
  }
  return margin
}
function tierLots(margin, contractSize, price) {
  let from = D(0), remaining = D(margin), lots = D(0)
  for (const [end, leverage] of FP_TIERS) {
    const lot = D(contractSize).times(price)
    /* multiply before dividing: a repeating per-lot margin (1/30) must not round an exact size down */
    const affordable = remaining.times(leverage).div(lot)
    const volume = end == null ? affordable : Decimal.min(affordable, D(end).minus(from))
    lots = lots.plus(volume); remaining = remaining.minus(volume.times(lot).div(leverage))
    if (end == null || remaining.lte(0)) break /* the last tier takes the rest: a division residue never continues */
    from = D(end)
  }
  return lots
}
/** Commission of a mapped market; null when no FundingPips class applies (the percentage fee governs). */
export function fpCommission(meta, market, quantity, price, model) {
  const spec = contractSpec(meta, market), asset = fpAssetClass(meta, market)
  if (!asset) return null
  if (!spec.available) fail('fp_instrument_unavailable')
  const lots = D(quantity).div(spec.contractSize)
  /* the schedule the Rulebook publishes (packages/openfund-commission, OPS NEW2) */
  if (asset === 'crypto') return lots.times(price).times(D(COMMISSION.cryptoNotionalPct).div(100))
  return COMMISSION.perLotClasses.includes(asset) ? lots.times(perLotUsd(model)) : D(0)
}
/** One calculation for preview, submission and pending fills in every size mode;
 *  null when no FundingPips class applies (the Openfund path governs). */
export function fpOrderEconomics({ meta, market, rules, price, leverage, quantity = null, margin = null }) {
  const spec = contractSpec(meta, market), asset = fpAssetClass(meta, market)
  if (!asset) return null
  if (!spec.available) fail('fp_instrument_unavailable')
  const dynamic = fpDynamic(rules, asset)
  let qty = quantity == null ? (dynamic ? tierLots(margin, spec.contractSize, price).times(spec.contractSize) : D(margin).times(leverage).div(price)) : D(quantity)
  qty = qty.toDecimalPlaces(spec.quantityPrecision, Decimal.ROUND_DOWN)
  const lots = qty.div(spec.contractSize), max = asset === 'crypto' ? 1 : 20
  if (lots.gt(max)) fail('above_lot_max')
  if (qty.lte(0)) fail('instrument_minimum_size')
  const required = dynamic ? tierMargin(lots, spec.contractSize, price) : qty.times(price).div(leverage)
  return { quantity: qty, margin: required.toDecimalPlaces(10, Decimal.ROUND_UP), notional: qty.times(price), fee: fpCommission(meta, market, qty, price, rules.model), lots, dynamic }
}
