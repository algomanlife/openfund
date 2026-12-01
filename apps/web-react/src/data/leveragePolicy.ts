/* Openfund Prop leverage ceilings (owner decision D6) — display copy.
   apps/backend/prop-leverage.js is authoritative and rejects any order above
   these ceilings (or a lower market limit); test/product-rules.test.mjs keeps
   this table equal to it. These ceilings are retained for historical snapshots and the Free Trial; the
   5× plan cap of snapshots before v3 is retired (ADR 0061). */
export const PROP_LEVERAGE_CEILINGS = {
  btcEth: 20,
  crypto: 15,
  forex: 50,
  stocks: 50,
  indices: 50,
  commodities: 50,
} as const

/** FundingPips base matrices for newly provisioned rules snapshots (ADR 0072).
 * Master tiered instruments use cumulative margin, not this base ratio. */
export const FP_REFERENCE_LEVERAGE = {
  standard: { forex: 100, metals: 30, energies: 10, indices: 20, crypto: 2 },
  'one-phase': { forex: 100, metals: 30, energies: 10, indices: 20, crypto: 2 },
  instant: { forex: 50, metals: 10, energies: 10, indices: 10, crypto: 2 },
} as const
export type ReferenceLeverage = Record<string, number>
/** Maximum Master tier, with fixed forex/crypto and automatic cumulative margin. */
export const FP_MASTER_LEVERAGE = {
  standard: { forex: 100, metals: 50, energies: 50, indices: 50, crypto: 1 },
  'one-phase': { forex: 100, metals: 50, energies: 50, indices: 50, crypto: 1 },
  instant: { forex: 50, metals: 50, energies: 50, indices: 50, crypto: 2 },
} as const
export const FP_DYNAMIC_TIERS = [['0.05', 50], ['0.10', 30], ['0.15', 25], ['0.25', 20], ['0.50', 10], [null, 5]] as const
