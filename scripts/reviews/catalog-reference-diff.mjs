/* Isolated research comparison. No database, network or account mutation. */
import { PLAN_SEEDS } from '../../apps/backend/plan-catalog.js'
import { PROP_LEVERAGE_POLICY } from '../../apps/backend/prop-leverage.js'
const clone = value => structuredClone(value)
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const sorted = values => [...new Set(values)].sort((a, b) => a - b)

export function compareReferenceCatalog(reference, catalog = PLAN_SEEDS) {
  if (reference.scope !== 'informational-and-isolated-simulation-only' || reference.models.length !== 7) throw Error('Invalid isolated reference scope')
  return {
    schemaVersion: 1, scope: reference.scope, referenceVerifiedAt: reference.verifiedAt,
    catalogAuthority: 'apps/backend/plan-catalog.js (mirrors the shared frontend catalog)',
    leverageBasis: 'Openfund policy ceilings only; venue/instrument caps and account snapshots may impose stricter effective limits',
    operationalEffect: 'none; not a seed, offer, price override or account migration',
    models: reference.models.map(model => {
      const plan = catalog.find(plan => plan.slug === model.openfundPlan)
      if (!plan) return { id: model.id, status: 'NO_CATALOG_MODEL', reference: clone(model), catalog: null, fields: [] }
      const c = plan.configuration
      const fields = []
      const compare = (field, observed, actual, status) => fields.push({ field, reference: clone(observed), catalog: clone(actual),
        status: status || (observed == null ? 'UNVERIFIED_REFERENCE' : same(observed, actual) ? 'MATCH' : 'DIFFERENT') })
      compare('sizesUsd', model.sizesUsd && sorted(model.sizesUsd), sorted(c.accountSizesUsd))
      compare('targetsPct', model.targetsPct, c.phases === 0 ? [] : [c.phase1TargetPct, ...(c.phases > 1 ? [c.phase2TargetPct] : [])])
      compare('dailyLossPct', sorted(model.dailyLossPct), sorted([c.dailyLossPct, c.dailyLossPctAlt].filter(v => v != null)))
      compare('maxLossPct', model.maxLossPct, c.maxTotalLossPct)
      const mode = model.drawdown.startsWith('static') ? 'static' : model.drawdown.startsWith('trailing') ? 'trailing' : model.drawdown
      compare('drawdownMode', mode, c.drawdownMode)
      compare('drawdownConditions', model.drawdown, { mode: c.drawdownMode, configuredTrailingLockPct: c.trailingLockPct ?? null }, 'VARIANT_REVIEW_REQUIRED')
      compare('minimumDays', model.minimumDays, { minTradingDays: c.minTradingDays, profitableDaysPer30: c.profitableDaysPer30, trialDaysPerPhase: c.trialDaysPerPhase }, 'VARIANT_REVIEW_REQUIRED')
      compare('rewards', model.rewards, { rewardCycles: c.rewardCycles, profitSplitPct: c.profitSplitPct, payoutCapPct: c.payoutCapPct, minPayoutPct: c.minPayoutPct }, 'VARIANT_REVIEW_REQUIRED')
      for (const field of ['leverageCaveat', 'variantCaveat', 'sizeCaveat']) if (model[field])
        compare(field, model[field], { model: c.model, phaseTargets: [c.phase1TargetPct, c.phase2TargetPct].filter(v => v != null), conduct: c.conduct }, 'VARIANT_REVIEW_REQUIRED')
      compare('basePricesUsd', model.basePricesUsd, c.priceUsd, model.basePricesUsd === null ? 'UNVERIFIED_REFERENCE' : Object.values(c.priceUsd).every(value => value === model.basePricesUsd) ? 'MATCH' : 'DIFFERENT')
      compare('forexLeverage', model.forexLeverage, PROP_LEVERAGE_POLICY.groups.forex, model.forexLeverage == null ? 'VARIANT_REVIEW_REQUIRED' : undefined)
      if (model.evaluationLeverage) for (const [asset, leverage] of Object.entries(model.evaluationLeverage)) {
        const actual = ['metals', 'energies'].includes(asset) ? PROP_LEVERAGE_POLICY.groups.commodities : PROP_LEVERAGE_POLICY.groups[asset]
        compare('evaluationLeverage.' + asset, leverage, actual)
      }
      return { id: model.id, status: 'COMPARED_WITH_EXPLICIT_UNVERIFIED_FIELDS', reference: clone(model),
        catalog: clone(plan), fields, note: 'Leverage differences may reflect the owner’s explicit Openfund policy; do not adopt reference limits.' }
    }),
  }
}
