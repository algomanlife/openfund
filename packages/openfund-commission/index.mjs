/* One trading-commission schedule (OPS NEW2). The simulated engine
 * (apps/backend/fp-policy.js and trading-math.js) charges from these values
 * and the Rulebook states them from the same values, so the published fee
 * text can never disagree with what an order is charged.
 * Changing a value here changes what new orders are charged; frozen rules
 * snapshots and open positions keep their recorded commission model. */
export const COMMISSION = Object.freeze({
  /* the commission is charged when a position opens and again when it closes */
  charged: 'open_and_close',
  /* FundingPips classes (fp-policy.js fpAssetClass) */
  perLotUsd: Object.freeze({ standard: 5, 'one-phase': 5, instant: 7 }),
  perLotClasses: Object.freeze(['forex', 'metals']),
  zeroClasses: Object.freeze(['energies', 'indices']),
  /* crypto: lots × contract size × price × this percentage */
  cryptoNotionalPct: '0.04',
  /* percentage of notional for a market with no FundingPips class (stocks and
     other commodities) and for positions on snapshots issued before
     FundingPips parity (no commission model) */
  fallbackPct: Object.freeze({ btcEth: '0.035', crypto: '0.05', forex: '0.012', other: '0.06' }),
})

/** Per-lot USD commission of a plan model on forex and metals. */
export const perLotUsd = model =>
  COMMISSION.perLotUsd[model === 'one-step' ? 'one-phase' : model] ?? COMMISSION.perLotUsd.standard

/** Fallback percentage (string) for a market's metadata. */
export function fallbackPct(meta, symbol) {
  const base = String(meta?.base || symbol?.split('/')[0] || '').toUpperCase()
  if (['BTC', 'ETH'].includes(base)) return COMMISSION.fallbackPct.btcEth
  return ({ crypto: COMMISSION.fallbackPct.crypto, forex: COMMISSION.fallbackPct.forex })[String(meta?.group).toLowerCase()] || COMMISSION.fallbackPct.other
}
