/* ============================================================
   Openfund — Prop-only maximum leverage policy (browser copy)

   Mirrors apps/backend/prop-leverage.js; the backend is authoritative
   and rejects any order above the same ceiling. A parity test
   (apps/backend/test/prop-leverage.test.mjs) keeps the tables equal.
   Only the Prop terminal reads this module; Perpetual is unaffected.
   ============================================================ */
(function (global) {
  'use strict';
  const POLICY = Object.freeze({
    version: 1,
    majors: Object.freeze({ 'BTC/USD': 20, 'ETH/USD': 20 }),
    groups: Object.freeze({ crypto: 15, forex: 50, stocks: 50, indices: 50, commodities: 50 }),
  });
function fpCategory(meta, market) {
  const group = String(meta?.group || '').toLowerCase()
  if (['forex', 'indices', 'crypto'].includes(group)) return group
  if (group !== 'commodities') return null
  const base = String(meta?.base || String(market).split('/')[0]).toUpperCase()
  if (['XAU','GOLD','XAG','SILVER','XPT','PLATINUM','XPD','PALLADIUM','HG','COPPER','XCU'].includes(base)) return 'metals'
  if (['WTI','USOIL','CL','OIL','BRENT','UKOIL','BRN','NG','NATGAS','XNG'].includes(base)) return 'energies'
  return null
}

  const FP = {"standard": {"evaluation": {"forex": 100, "metals": 30, "energies": 10, "indices": 20, "crypto": 2}, "master": {"forex": 100, "metals": 50, "energies": 50, "indices": 50, "crypto": 1}}, "one-phase": {"evaluation": {"forex": 100, "metals": 30, "energies": 10, "indices": 20, "crypto": 2}, "master": {"forex": 100, "metals": 50, "energies": 50, "indices": 50, "crypto": 1}}, "instant": {"master": {"forex": 50, "metals": 50, "energies": 50, "indices": 50, "crypto": 2}}};
  /* cumulative Master margin tiers [up to lots, leverage], mirrored from
     apps/backend/fp-policy.js (parity test: test/position-sizing.test.mjs) */
  const FP_TIERS = [['0.05', 50], ['0.10', 30], ['0.15', 25], ['0.25', 20], ['0.50', 10], [null, 5]];
  /* the tiers that set the margin of an order, or null when one ratio applies to all of it */
  function marginTiers(meta, market, rules) {
    const model = rules?.model === 'one-step' ? 'one-phase' : rules?.model;
    if (!(rules?.fpParityVersion >= 1) || !FP[model] || !(rules.funded || rules.model === 'instant')) return null;
    return ['metals', 'energies', 'indices'].includes(fpCategory(meta, market)) ? FP_TIERS : null;
  }
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  function category(meta, market) {
    if (!meta) return null;
    const group = String(meta.group || '').toLowerCase();
    if (!own(POLICY.groups, group)) return null;
    const symbol = String(market != null ? market : (meta.symbol != null ? meta.symbol : ''));
    if (group === 'crypto' && own(POLICY.majors, symbol) &&
        String(meta.symbol != null ? meta.symbol : symbol) === symbol && symbol.split('/')[0] === String(meta.base))
      return symbol.split('/')[0].toLowerCase();
    return group;
  }
  function cap(meta, market) {
    const c = category(meta, market);
    if (c == null) return null;
    if (c === 'btc' || c === 'eth') return POLICY.majors[String(market != null ? market : meta.symbol)];
    return POLICY.groups[c];
  }
  /* strictest of: market limit, Prop policy ceiling, optional plan limit */
  function maxLeverage(meta, market, planLimit, rules) {
    const model = rules?.model === 'one-step' ? 'one-phase' : rules?.model;
    /* a market without a FundingPips class keeps the Openfund ceiling (owner decision D2) */
    const asset = fpCategory(meta, market);
    if (rules?.fpParityVersion >= 1 && FP[model] && asset) {
      const matrix = FP[model][rules.funded || rules.model === 'instant' ? 'master' : 'evaluation'];
      return Math.min(Number(meta?.maxLeverage || 100), matrix?.[asset] || 0);
    }
    const limits = [Number((meta && meta.maxLeverage) || 100), cap(meta, market)];
    if (planLimit != null && Number.isFinite(Number(planLimit)) && Number(planLimit) > 0) limits.push(Number(planLimit));
    return Math.floor(Math.min.apply(null, limits.filter(v => v != null && Number.isFinite(v) && v > 0)));
  }
  global.OpenfundPropLeverage = { POLICY, FP, FP_TIERS, category, cap, maxLeverage, marginTiers };
})(typeof window !== 'undefined' ? window : globalThis);
