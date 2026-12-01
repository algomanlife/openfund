/* The treasury's financial position: obligations, reserves and allocations
 * read from their source tables, combined with a treasury snapshot. A leaf
 * module shared by economy.js and live-funding.js, so live funding no
 * longer imports economy.js (economy → partners → live-funding → economy;
 * ADR 0068, TD-09). economy.js re-exports both functions. */
import { financialPosition, D } from './economy-math.js'

/** Obligations, reserves and allocations from their single source tables. */
export async function financialInputs(db) {
  const one = async (sql) => (await db.query(sql)).rows[0]
  const o = await one(`SELECT
      (SELECT coalesce(sum(amount_usd),0) FROM withdrawal_requests WHERE status='approved' AND NOT test_mode) AS trader_rewards,
      (SELECT coalesce(sum(p),0) FROM (SELECT sum(amount_usd) p FROM referral_commissions GROUP BY ambassador_user_id) x WHERE p > 0) AS commissions,
      (SELECT coalesce(sum(amount_usd),0) FROM settlement_records WHERE status <> 'completed') AS live_shares,
      (SELECT coalesce(sum(amount_usd),0) FROM verified_expenses WHERE status='verified' AND payment_status='unpaid') AS expenses,
      (SELECT coalesce(sum(amount_usd),0) FROM financial_obligations WHERE status='open') AS other,
      (SELECT coalesce(sum(amount_usd),0) FROM fee_refunds WHERE status='pending') AS fee_refunds,
      (SELECT ceil((
        (SELECT coalesce(sum(usd_micros),0) FROM payment_refund_liabilities WHERE status <> 'refund_confirmed')
        + (SELECT coalesce(sum(greatest(t.usd_micros - coalesce(
            (SELECT sum(a.usd_micros) FROM payment_allocations a WHERE a.transaction_id=t.id),0),0)),0)
           FROM payment_transactions t WHERE t.status='verified')
      ) / 10000.0) / 100) AS payment_refunds,
      (SELECT coalesce(sum((eligibility->'distribution'->>'ib')::numeric),0) FROM withdrawal_requests
        WHERE status='paid' AND coalesce(ib_settlement->>'status','')<>'paid') AS funded_ib`)
  const reserves = { operational: null, risk: null, other: null }
  for (const r of (await db.query(`SELECT DISTINCT ON (kind) kind, amount_usd, created_at, set_by FROM capital_reserves ORDER BY kind, id DESC`)).rows)
    reserves[r.kind] = r.amount_usd
  const a = await one(`SELECT
      (SELECT coalesce(sum(amount_usd),0) FROM capital_allocations WHERE status IN ('active','halted')) AS allocated,
      (SELECT coalesce(sum(collateral_usd),0) FROM live_trades WHERE status IN ('submitted','open','closing','reconcile_required')) AS open_margin`)
  return {
    obligations: { traderRewardsApprovedUnpaid: o.trader_rewards, ambassadorCommissionsUnpaid: o.commissions, liveProfitSharesUnsettled: o.live_shares, expensesPayable: o.expenses, otherLiabilities: D(o.other).plus(o.funded_ib).plus(o.fee_refunds).plus(o.payment_refunds).toFixed(2) },
    reserves,
    allocations: { allocatedUsd: a.allocated, openMarginUsd: a.open_margin },
  }
}

export async function computeFinancialPosition(db, treasuryView) {
  const inputs = await financialInputs(db)
  const t = treasuryView?.snapshot
    ? { status: 'ok', stale: treasuryView.stale, fullyPriced: treasuryView.snapshot.fullyPriced, totalUsd: treasuryView.snapshot.totalUsd }
    : null
  return { ...financialPosition({ treasury: t, ...inputs }), calculatedAt: new Date().toISOString() }
}
