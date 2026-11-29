/* Public plan rules shown at checkout and on Labs drops. A leaf module:
 * labs.js and purchases.js both use it, so labs.js no longer imports
 * purchases.js (labs ↔ purchases; ADR 0068, TD-09). purchases.js
 * re-exports it. */
import { normalizeRules } from './evaluation.js'

/** Public, read-only rules of a plan for the checkout page: a whitelisted
 *  projection of the evaluation engine's normalized rules (normalizeRules),
 *  so what the page shows is exactly what the engine enforces. Prices are
 *  not part of it (they stay in priceUsd and are re-priced server-side). */
export function publicPlanRules(configuration = {}) {
  const r = normalizeRules(configuration)
  const k = r.conduct || {}
  const num = v => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v))
  const rules = {
    rulesVersion: r.rulesVersion, catalogVersion: num(configuration?.catalogVersion), model: r.model,
    phases: r.phases, phaseTargetsPct: [r.phase1TargetPct, r.phase2TargetPct].slice(0, r.phases).filter(v => v != null),
    dailyLossPct: r.dailyLossPct, maxTotalLossPct: r.maxTotalLossPct, drawdownMode: r.drawdownMode, trailingLockAtProfitPct: r.trailingLockAtProfitPct,
    minTradingDays: r.minTradingDays, consistencyPct: r.consistencyPct, profitableDaysPer30: r.profitableDaysPer30,
    profitSplitPct: r.profitSplitPct, rewardCycles: r.rewardCycles, inactivityDays: r.inactivityDays,
    timeLimitDays: r.timeLimitDays, trialDaysPerPhase: r.trialDaysPerPhase, refundPolicy: r.refundPolicy,
    referenceLeverageX: r.referenceLeverageX ?? null, payoutCapPct: num(r.payoutCapPct),
    conduct: { news: k.news || null, holding: k.holding || null, maxOpenRiskPct: k.maxOpenRiskPct ?? null, tradeIdea: k.tradeIdea || null, profitableDayRule: k.profitableDayRule || null },
    dailyLossVariant: null,
  }
  if (r.dailyLossPctAlt > 0) {
    const v = normalizeRules(configuration, { dailyLossVariant: 'reduced' })
    rules.dailyLossVariant = { dailyLossPct: v.dailyLossPct, minTradingDays: v.minTradingDays }
  }
  return rules
}
