import { fpApplies, fpEnabled, fpOrderEconomics } from './fp-policy.js'
/**
 * Openfund demo trading engine — server-authoritative simulation.
 *
 * INTEGRITY RULES
 *  - All money math uses decimal.js (never JS floats); persisted as NUMERIC.
 *  - Execution prices come from the server's own market-data marks — the
 *    client never submits an execution price.
 *  - Every balance change is a ledger row (append-only, balance_after).
 *  - Order submissions are idempotent (client idempotency-key).
 *  - Account mutations run inside DB transactions with per-account locking.
 *  - The engine loop keeps monitoring pending orders / SL / TP / liquidation
 *    even when the user's browser is closed.
 *
 * SIMULATION ASSUMPTIONS (Gains public API does not provide these —
 * documented in docs/audits/DEMO_TRADING_AUDIT.md, NOT claimed Gains parity):
 *  - execution guarantee (ADR 0069): market orders at the server mark (the
 *    Open Oracle composite) with zero spread and no slippage; pending orders
 *    at their target; stop-loss / take-profit at their levels, even through gaps
 *  - fees: the published commission tiers in trading-math.js
 *  - liquidation when margin + unrealized ≤ maintenance level (10% of margin)
 *  - limit/stop fill at the target price when the mark crosses it
 *  - funding not simulated in v1
 */
import crypto from 'node:crypto'
import { AsyncLocalStorage } from 'node:async_hooks'
import {instrumentSpec} from './instruments.js'
import { propMaxLeverage, planLeverageCap } from './prop-leverage.js'
import { contractSpec, quantityFromLots, CONTRACT_SPEC_MODEL } from './contract-specs.js'
import Decimal from 'decimal.js'

import { D, SIM, feePct, withSpread, pnl, freshMark, positionMetrics, accountEquity, accountMetrics, closingFee, rewardAdjustments } from './trading-math.js'
import { ChallengeService, evaluateRules, normalizeRules, countTradingDays } from './evaluation.js'
import { ConductService } from './conduct.js'
import { assertAgreement } from './funded-agreement.js'
export { SIM, feePct, spreadPct, withSpread } from './trading-math.js'

/* ---------- per-account async mutex (safe concurrency) ---------- */
const priceString = v => D(v).toFixed(Math.max(2,D(v).decimalPlaces()))
/* an order states its size as collateral (margin), a base-asset quantity or
   lots (ADR 0064); quantity and lots are filled exactly */
const sizeMode = r => r.size_mode || (r.lots != null ? 'lots' : r.quantity != null ? 'quantity' : 'collateral')
const sizeIntent = r => { const m = sizeMode(r); return m === 'collateral' ? [String(r.margin)] : [m, String(m === 'lots' ? r.lots : r.quantity)] }
const intent = r => JSON.stringify([r.market,r.side,r.order_type || 'market',...sizeIntent(r),Number(r.leverage),r.target_price == null ? null : String(r.target_price),r.sl == null ? null : String(r.sl),r.tp == null ? null : String(r.tp)])
const sizeError = reason => Object.assign(new Error(reason), { status: 400 })
/** the requested base-asset quantity of a quantity or lots order (null for collateral orders) */
function requestedSize(req, meta, market, precision, rules = null) {
  const mode = sizeMode(req)
  if (mode === 'collateral') return null
  if (mode !== 'quantity' && mode !== 'lots') throw sizeError('invalid_size_mode')
  let quantity, lots = null, spec = null
  if (mode === 'lots') {
    spec = contractSpec(meta, market)
    if (!spec.available) throw sizeError('lots_unavailable')
    const r = quantityFromLots(String(req.lots ?? ''), fpApplies(rules, meta, market) ? spec : { ...spec, lotMax: null })
    if (!r.ok) throw sizeError(r.reason)
    quantity = r.quantity; lots = String(req.lots)
  } else quantity = String(req.quantity ?? '')
  let q
  try { q = D(quantity) } catch { throw sizeError('invalid_numeric_input') }
  if (!q.isFinite() || q.lte(0) || q.gte('100000000000000')) throw sizeError('invalid_order_size')
  if (q.decimalPlaces() > precision) throw sizeError('quantity_precision')
  return { mode, quantity: q.toString(), lots, contractSize: spec?.contractSize ?? null, unit: spec?.unit ?? null, model: CONTRACT_SPEC_MODEL }
}
/** collateral that carries `quantity` at `price` and `leverage`, rounded up so the position is never under-margined */
const marginFor = (quantity, price, leverage) => D(quantity).times(price).div(leverage).toDecimalPlaces(10, Decimal.ROUND_UP)
const requireScope = (expected, actual) => {
  if (expected != null && expected !== actual) throw Object.assign(new Error('not_found'), { status: 404 })
}
/** A resting order fills at its target (ADR 0069), so the target must be a price
    the market has not passed yet: limit long / stop short at or below the mark,
    limit short / stop long at or above it. Returns a reason or null. */
const targetError = (type, side, target, mark) => {
  const below = (type === 'limit') === (side === 'long')
  if (below) return D(target).gt(mark) ? 'target_above_mark' : null
  return D(target).lt(mark) ? 'target_below_mark' : null
}

const duplicate = (accountId, row, req, position) => {
  if (!row || row.account_id !== accountId) throw Object.assign(new Error('idempotency_conflict'), { status: 409 })
  if (intent(row.request_meta.requested) !== intent(req)) throw Object.assign(new Error('idempotency_conflict'), {status:409})
  return {ok: row.status !== 'rejected',reason:row.reject_reason,duplicate:true,pending:row.status === 'pending',order:row,position}
}
/* Work started by the monitoring loop (risk sweeps, pending-order triggers,
   SL/TP/liquidation exits) runs on an optional dedicated pool so it never
   queues behind ordinary API queries in the main pool. The queries,
   transactions, row locks and the per-account mutex are exactly the same;
   only the connection source differs. API-initiated engine calls and the
   state listeners keep the main pool. */
const loopScope = new AsyncLocalStorage()
const locks = new Map()
/* equity-sample writes per account, in call order (see #sampleRisk) */
const SAMPLE_MINUTE_MARGIN_MS = 5000
const sampleOrder = new Map()
async function withSampleOrder(accountId, fn) {
  const prev = sampleOrder.get(accountId) || Promise.resolve()
  const run = prev.then(fn, fn)
  const tail = run.catch(() => {})
  sampleOrder.set(accountId, tail)
  try { return await run } finally { if (sampleOrder.get(accountId) === tail) sampleOrder.delete(accountId) }
}
async function withAccountLock(accountId, fn) {
  const prev = locks.get(accountId) || Promise.resolve()
  const run = prev.then(fn, fn)
  const tail = run.catch(() => {})
  locks.set(accountId, tail)
  try { return await run } finally { if (locks.get(accountId) === tail) locks.delete(accountId) }
}

/** Hold the locks of several accounts that are free right now (none is waited
 *  for, so a batch can never deadlock against a single-account holder). */
function withFreeAccountLocks(ids, fn) {
  const free = ids.filter(id => !locks.has(id))
  const run = (async () => fn(free))()
  const tail = run.then(() => {}, () => {})
  for (const id of free) locks.set(id, tail)
  return run.finally(() => { for (const id of free) if (locks.get(id) === tail) locks.delete(id) })
}
const chunks = (xs, n) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, (i + 1) * n))
/** Run fn over items with at most `limit` at a time; a failure never stops the others. */
async function each(items, limit, fn) {
  let next = 0
  const worker = async () => { while (next < items.length) { const item = items[next++]; try { await fn(item) } catch (e) { console.error(e) } } }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
}

export class Engine {
  /* riskBatch: accounts evaluated per monitoring transaction; 1 = the one-by-one path */
  constructor(pool, marketData, { loopPool = null, conduct = null, riskBatch = 100 } = {}) {
    this.riskBatch = riskBatch
    this.pool = pool
    this.loopPool = loopPool
    this.md = marketData
    this.challenges = new ChallengeService(pool)
    /* rules snapshot v3 conduct rules (D1–D8); applied only to snapshots that carry them */
    this.conduct = conduct ?? new ConductService(pool)
    this.idleChecked = new Map()        /* accountId → last idle conduct sweep (ms) */
    this.listeners = new Set()          /* state-change → SSE push */
    this.timer = null
    this.running = false
  }

  /** connection source: the loop pool inside a monitoring pass, else the main pool */
  get db() { return (this.loopPool && loopScope.getStore()) || this.pool }

  onState(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn) }
  /* listeners (SSE pushes) never inherit the loop's connection scope */
  emit(accountId) { loopScope.exit(() => { for (const fn of this.listeners) { try { fn(accountId) } catch {} } }) }

  start(intervalMs = 1000) {
    if (this.running) return
    this.running = true
    this.timer = setInterval(() => { this.pass().catch(console.error) }, intervalMs)
    this.timer.unref?.()
    console.log('[engine] monitoring loop started')
  }
  /** one monitoring pass on the loop's own connections */
  pass() { return loopScope.run(this.loopPool, () => this.loop()) }
  /* resolves once an in-flight monitoring pass has finished, so a graceful
     shutdown never ends the pool under a running pass */
  stop() { this.running = false; clearInterval(this.timer); return this.loopPass ?? Promise.resolve() }

  /* =========================================================
   * ACCOUNT / FUNDING
   * ======================================================= */

  /** one free_demo account per user — atomic + idempotent funding event */
  async ensureDemoAccount(userId, client) {
    const c = client || this.db
    return c.connect ? c.connect().then(async cc => { try { return await this.#ensureTx(cc, userId) } finally { cc.release() } })
                      : this.#ensureTx(c, userId)
  }
  async #ensureTx(c, userId) {
    await c.query("BEGIN");
    try {
      const { rows } = await c.query(
        `INSERT INTO demo_accounts (user_id, balance, currency)
         VALUES ($1, $2, 'USD')
         ON CONFLICT (user_id) WHERE account_type = 'free_demo' DO NOTHING
         RETURNING *`,
        [userId, SIM.INITIAL_BALANCE],
      );
      let account;
      if (rows.length > 0) {
        account = rows[0];
        /* exactly ONE auditable funding event — same transaction */
        await c.query(
          `INSERT INTO trading_ledger (account_id, user_id, event, amount, balance_after, meta)
           VALUES ($1,$2,'demo_funding',$3,$3,$4)`,
          [
            account.id,
            userId,
            SIM.INITIAL_BALANCE,
            JSON.stringify({ type: "free_demo", currency: "USD" }),
          ],
        );
        await c.query(
          `INSERT INTO trading_events (account_id, kind, detail) VALUES ($1,'demo_account_created',$2)`,
          [
            account.id,
            JSON.stringify({ initial_balance: SIM.INITIAL_BALANCE }),
          ],
        );
        console.log(
          `[engine] demo account funded: 100000 virtual USD (user ${userId.slice(0, 8)})`,
        );
      } else {
        account = (
          await c.query(
            "SELECT * FROM demo_accounts WHERE user_id=$1 AND account_type=$2",
            [userId, "free_demo"],
          )
        ).rows[0];
      }
      await c.query("COMMIT");
      return account;
    } catch (e) {
      await c.query("ROLLBACK");
      throw e;
    }
  }

  async enforceTrialRisk(userId) {
    const account = await this.getAccount(userId)
    if (!account || account.status === 'permanently_disabled') return
    return withAccountLock(account.id, async () => {
      const c = await this.db.connect()
      try {
        await c.query('BEGIN')
        const acc = (await c.query('SELECT * FROM demo_accounts WHERE id=$1 FOR UPDATE', [account.id])).rows[0]
        let protectedExit = false
        const stopped = await this.#trialRiskTx(c, acc, () => { protectedExit = true })
        await c.query('COMMIT')
        if (stopped || protectedExit) this.emit(account.id)
      } catch(e) { await c.query('ROLLBACK'); throw e } finally { c.release() }
    })
  }

  async #trialRiskTx(c, acc, onProtection = () => {}) {
    if (acc.account_type !== 'free_demo' || !['active','liquidating'].includes(acc.status)) return acc.status === 'permanently_disabled'
    const positions = (await c.query("SELECT * FROM trading_positions WHERE account_id=$1 AND status='open' ORDER BY id FOR UPDATE", [acc.id])).rows
    // Guaranteed exits take precedence over the trial's permanent zero-equity rule.
    const remaining = []
    for (const p of positions) {
      const protection = this.#triggeredProtection(p)
      if (protection) await this.#closeTx(c, p, protection.price, protection.reason)
      else remaining.push(p)
    }
    if (remaining.length !== positions.length) {
      // submitOrder also uses this locked account for its subsequent margin check.
      Object.assign(acc, (await c.query('SELECT * FROM demo_accounts WHERE id=$1', [acc.id])).rows[0])
      onProtection()
    }
    let equity = D(acc.balance)
    const marks = new Map()
    for (const p of remaining) {
      const m = freshMark(this.md,p.market)
      if (!m || !this.md.tradeable(p.market).ok) return false // Never force settlement using an unavailable quote.
      marks.set(p.id, m.mark)
      equity = equity.plus(pnl(p.quantity,p.entry_price,m.mark,p.side))
    }
    if (equity.gt(0)) return false
    await c.query("UPDATE demo_accounts SET status='liquidating',updated_at=now() WHERE id=$1",[acc.id])
    await c.query("INSERT INTO trading_events(account_id,kind,detail) VALUES ($1,'trial_liquidating',$2)",[acc.id,JSON.stringify({equity:equity.toString(),threshold:'0',policy:1})])
    for (const p of remaining) await this.#closeTx(c, p, marks.get(p.id), 'liquidation')
    const cancelled = (await c.query("UPDATE trading_orders SET status='cancelled',reject_reason='account_permanently_disabled',updated_at=now() WHERE account_id=$1 AND status='pending' RETURNING id",[acc.id])).rows
    await c.query("UPDATE demo_accounts SET status='permanently_disabled',disabled_at=now(),disable_reason='equity_at_or_below_zero',updated_at=now() WHERE id=$1",[acc.id])
    await c.query("INSERT INTO trading_events(account_id,kind,detail) VALUES ($1,'trial_permanently_disabled',$2)",[acc.id,JSON.stringify({threshold:'0',cancelled:cancelled.map(o=>o.id),policy:1})])
    return true
  }

  /* =========================================================
   * CHALLENGE EVALUATION (v0.3.1) — rules of record enforced
   * inside the caller's transaction, account row already FOR UPDATE.
   *
   * Samples equity (fresh marks only — stale marks defer evaluation),
   * observes the UTC+3 day basis + trailing peak, evaluates the
   * published rules, and on breach/pass/expiry:
   *   - closes open positions at the server mark (settlement),
   *   - cancels pending orders,
   *   - transitions the challenge status + appends challenge_events,
   *   - two-phase stage-1 pass provisions the stage-2 challenge.
   * @returns null | 'failed' | 'passed' | 'expired' | 'stage_passed'
   * ======================================================= */
  async #challengeRiskTx(c, acc, onProtection = () => {}) {
    if (acc?.account_type !== 'challenge' || acc.status !== 'active') return null
    const challenge = (await c.query(
      `SELECT c.*, p.configuration AS plan_configuration
         FROM openfund_challenges c JOIN challenge_plans p ON p.id = c.challenge_plan_id
        WHERE c.demo_account_id = $1 FOR UPDATE OF c`, [acc.id])).rows[0]
    if (!challenge || challenge.status !== 'started') return null
    const rules = challenge.rules_snapshot ?? normalizeRules(challenge.plan_configuration ?? {})
    if (!rules.evaluationCapable) return null

    let positions = (await c.query(
      "SELECT * FROM trading_positions WHERE account_id=$1 AND status='open'", [acc.id])).rows
    // Apply already triggered guaranteed exits before observing challenge equity.
    // The account lock serializes this with the standalone exit worker.
    const remaining = []
    for (const p of positions) {
      const protection = this.#triggeredProtection(p)
      if (protection) await this.#closeTx(c, p, protection.price, protection.reason)
      else remaining.push(p)
    }
    if (remaining.length !== positions.length) {
      // The caller validates margin and fills using this same locked object.
      Object.assign(acc, (await c.query('SELECT * FROM demo_accounts WHERE id=$1', [acc.id])).rows[0])
      positions = remaining
      onProtection()
    }
    const view = accountMetrics(acc, positions, this.md)
    const equity = view.equity === null ? null : D(view.equity)
    const day = await this.challenges.observeEquityTx(c, challenge, acc.balance, equity?.toString() ?? null)
    const trailing = rules.drawdownMode === 'trailing'
      ? (await c.query('SELECT * FROM challenge_trailing WHERE challenge_id=$1 FOR UPDATE', [challenge.id])).rows[0]
      : null
    const tradingDays = await countTradingDays(c, acc.id)
    /* a pass settles every open position now: only possible when each one
       has a fresh mark AND an open market (else the pass waits) */
    const settleable = positions.every(p => this.md.tradeable(p.market).ok)
    const evaluation = evaluateRules({
      rules, stage: challenge.stage, startingBalance: challenge.account_size_usd,
      balance: acc.balance, equity: equity?.toString() ?? null,
      settlementBalance: settleable ? view.settlement_balance : null,
      dayBasis: day ? day.basis : null,
      trailing: trailing ? { peakEquity: trailing.peak_equity } : null,
      tradingDays, expiresAt: challenge.expires_at,
    })
    if (evaluation.status === 'deferred') return null  /* never settle with stale marks */
    /* v3 conduct rules (inactivity, open risk, trade ideas, strikes,
       profitable days, news, weekend holding): any hit is a hard breach */
    if (Number(rules.rulesVersion) >= 3) {
      const extra = await this.conduct.violations(c, { challenge, acc, rules, md: this.md })
      if (extra.length) { evaluation.violations.push(...extra); evaluation.status = 'fail' }
    }

    if (evaluation.status === 'fail') {
      const breach = evaluation.violations.find(v => v.rule !== 'time_limit')
      /* Premium League (tournament.js): a rule breach removes the account from
         the ranking once and leaves it open for practice; the end of the
         competition (time limit) settles at the mark and freezes it below */
      if (breach && rules.tournament) {
        const { rowCount } = await c.query(
          `UPDATE tournament_registrations SET status='out_of_ranking', out_of_ranking_at=now(), out_of_ranking_rule=$2
            WHERE challenge_id=$1 AND status='active'`, [challenge.id, breach.rule])
        if (rowCount) await ChallengeService.event(c, challenge.id, 'tournament_out_of_ranking', { stage: challenge.stage, violations: evaluation.violations, metrics: evaluation.metrics })
        if (!evaluation.violations.some(v => v.rule === 'time_limit')) return rowCount ? 'out_of_ranking' : null
        return await this.#failChallengeTx(c, acc, challenge, evaluation, 'expired')
      }
      if (breach) return await this.#failChallengeTx(c, acc, challenge, evaluation, 'failed')
      return await this.#failChallengeTx(c, acc, challenge, evaluation, 'expired')
    }
    if (evaluation.status === 'pass') {
      const phases = rules.phases ?? 0
      if (phases >= 2 && challenge.stage === 1) {
        /* stage-1 row terminates 'passed' (schema state of record);
           the stage transition itself is recorded in challenge_events */
        await this.#settleChallengeTx(c, acc, challenge, 'passed', evaluation)
        await ChallengeService.event(c, challenge.id, 'stage_passed',
          { stage: 1, metrics: evaluation.metrics })
        /* stage 2 inherits the frozen rules snapshot; no new purchase */
        const stage2 = (await c.query(
          `INSERT INTO openfund_challenges (user_id, challenge_plan_id, status, account_size_usd, stage, rules_snapshot, parent_challenge_id)
           VALUES ($1,$2,'created',$3,2,$4,$5) RETURNING *`,
          [challenge.user_id, challenge.challenge_plan_id, challenge.account_size_usd,
            JSON.stringify(rules), challenge.id])).rows[0]
        await this.challenges.startTx(c, stage2)
        return 'stage_passed'
      }
      await this.#settleChallengeTx(c, acc, challenge, 'passed', evaluation)
      await ChallengeService.event(c, challenge.id, 'passed', { stage: challenge.stage, metrics: evaluation.metrics })
      return 'passed'
    }
    return null
  }

  /** D8 funded holding rule: close every open position of funded Standard /
   *  One-step accounts in the daily window (not a breach). Engine-loop step. */
  async holdingSweep() {
    for (const { id, rules_snapshot } of (
      await this.db.query(
        `SELECT DISTINCT a.id, c.rules_snapshot FROM demo_accounts a
           JOIN openfund_challenges c ON c.demo_account_id = a.id
           JOIN trading_positions p ON p.account_id = a.id AND p.status = 'open'
          WHERE a.account_type='challenge' AND a.status='active' AND c.status='started' AND openfund_account_writable(a.id)
            AND c.rules_snapshot->'conduct'->'holding'->>'mode' = 'auto_close_daily'`,
      )
    ).rows) {
      if (this.conduct.autoCloseDue(rules_snapshot)) await withAccountLock(id, () => this.#holdingAutoClose(id)).catch(this.#recordFailure)
    }
  }

  /** D8 funded holding rule: close every open position at the daily window (no breach) */
  async #holdingAutoClose(accountId) {
    const c = await this.db.connect()
    let closed = []
    try {
      await c.query('BEGIN')
      const acc = (await c.query('SELECT * FROM demo_accounts WHERE id=$1 FOR UPDATE', [accountId])).rows[0]
      if (acc?.status === 'active') {
        for (const p of (await c.query("SELECT * FROM trading_positions WHERE account_id=$1 AND status='open' FOR UPDATE", [accountId])).rows) {
          const m = freshMark(this.md, p.market)
          if (!m || !this.md.tradeable(p.market).ok) continue  /* retried on the next pass inside the window */
          await this.#closeTx(c, p, m.mark, 'holding_auto_close')
          closed.push(p.id)
        }
        if (closed.length) await c.query(`INSERT INTO trading_events(account_id,kind,detail) VALUES ($1,'holding_auto_close',$2)`, [accountId, JSON.stringify({ closed })])
      }
      await c.query('COMMIT')
    } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e } finally { c.release() }
    if (closed.length) this.emit(accountId)
  }

  /** close positions + cancel pending + terminal status (fail / expire / pass) */
  async #settleChallengeTx(c, acc, challenge, status, evaluation) {
    for (const p of (await c.query(
      "SELECT * FROM trading_positions WHERE account_id=$1 AND status='open' FOR UPDATE", [acc.id])).rows) {
      const m = freshMark(this.md, p.market)
      if (!m || !this.md.tradeable(p.market).ok) continue  /* never force settlement without a mark */
      await this.#closeTx(c, p, m.mark, 'challenge_settlement')
    }
    const cancelled = (await c.query(
      "UPDATE trading_orders SET status='cancelled', reject_reason=$2, updated_at=now() WHERE account_id=$1 AND status='pending' RETURNING id",
      [acc.id, `challenge_${status === 'passed' ? 'passed' : status}`])).rows
    await c.query(
      `UPDATE openfund_challenges SET status=$2, completed_at=now() WHERE id=$1`,
      [challenge.id, status])
    await c.query("UPDATE demo_accounts SET status='closed', updated_at=now() WHERE id=$1", [acc.id])
    await c.query(`INSERT INTO trading_events(account_id,kind,detail) VALUES ($1,'challenge_settled',$2)`,
      [acc.id, JSON.stringify({ status, cancelled: cancelled.map(o => o.id), evaluation: { metrics: evaluation.metrics, violations: evaluation.violations } })])
  }

  async #failChallengeTx(c, acc, challenge, evaluation, status) {
    await this.#settleChallengeTx(c, acc, challenge, status, evaluation)
    await ChallengeService.event(c, challenge.id, status === 'failed' ? 'violation' : 'expired', {
      stage: challenge.stage,
      violations: evaluation.violations,
      metrics: evaluation.metrics,
    })
    return status
  }

  /** standalone challenge enforcement entry (engine loop / pre-submit) */
  async enforceChallengeRisk(accountId) {
    return withAccountLock(accountId, async () => {
      const c = await this.db.connect()
      try {
        await c.query('BEGIN')
        const acc = (await c.query('SELECT * FROM demo_accounts WHERE id=$1 FOR UPDATE', [accountId])).rows[0]
        let protectionSettled = false
        const transition = await this.#challengeRiskTx(c, acc, () => { protectionSettled = true })
        await c.query('COMMIT')
        if (transition || protectionSettled) this.emit(accountId)
        return transition
      } catch (e) { await c.query('ROLLBACK'); throw e } finally { c.release() }
    })
  }

  /**
   * Owner decisions on one challenge from Backstage (admin-console.js), each
   * with a named actor and a required reason, recorded as challenge_events:
   *   extend  add 1–90 days to an existing time limit (status created/started);
   *   void    cancel the challenge (status 'cancelled');
   *   fail    manual fail (status 'failed', violation rule 'manual_review');
   *   pass    manual pass to the next stage (stage 1 of two → stage 2 is
   *           provisioned and started exactly as an automatic stage pass; a
   *           final stage → 'passed', then the normal funded review applies).
   * Terminal actions settle through the same path as the risk engine: open
   * positions close at the server mark and pending orders are cancelled. They
   * are refused while any open position lacks a fresh, tradeable mark, so no
   * trade history or balance is ever written outside the engine.
   */
  async adminChallengeAction(challengeId, { action, reason, actor, days = null }) {
    const fail = (status, error) => Object.assign(new Error(error), { status })
    if (!['extend', 'void', 'fail', 'pass'].includes(action)) throw fail(400, 'invalid_action')
    if (typeof reason !== 'string' || reason.trim().length < 3 || reason.length > 500) throw fail(400, 'reason_required')
    const head = (await this.db.query('SELECT demo_account_id FROM openfund_challenges WHERE id=$1', [challengeId])).rows[0]
    if (!head) throw fail(404, 'challenge_not_found')
    const run = async () => {
      const c = await this.db.connect()
      try {
        await c.query('BEGIN')
        /* lock order: account row first, then the challenge row — the same order
           as every engine path (risk ticks, settlement), so an operator decision
           can never deadlock against the engine running in another process */
        const lockedAccount = head.demo_account_id
          ? (await c.query('SELECT * FROM demo_accounts WHERE id=$1 FOR UPDATE', [head.demo_account_id])).rows[0] : null
        const challenge = (await c.query(
          `SELECT c.*, p.configuration AS plan_configuration FROM openfund_challenges c
             JOIN challenge_plans p ON p.id = c.challenge_plan_id WHERE c.id=$1 FOR UPDATE OF c`, [challengeId])).rows[0]
        /* a challenge started after the head read gets its account locked now */
        const acc = !challenge.demo_account_id ? null
          : lockedAccount?.id === challenge.demo_account_id ? lockedAccount
          : (await c.query('SELECT * FROM demo_accounts WHERE id=$1 FOR UPDATE', [challenge.demo_account_id])).rows[0]
        const detail = { actor, reason: reason.trim(), manual: true, stage: challenge.stage }
        let result
        if (action === 'extend') {
          if (!['created', 'started'].includes(challenge.status)) throw fail(409, `challenge_${challenge.status}_not_extendable`)
          if (!Number.isInteger(days) || days < 1 || days > 90) throw fail(400, 'invalid_days')
          if (!challenge.expires_at) throw fail(409, 'no_time_limit')
          const { rows: [row] } = await c.query(
            `UPDATE openfund_challenges SET expires_at = expires_at + ($2::int * interval '1 day') WHERE id=$1 RETURNING expires_at`, [challengeId, days])
          await ChallengeService.event(c, challengeId, 'admin_time_extended', { ...detail, days, previous: challenge.expires_at, next: row.expires_at })
          result = { status: challenge.status, expiresAt: row.expires_at }
        } else {
          const terminal = action === 'void' ? ['created', 'started'] : ['started']
          if (!terminal.includes(challenge.status)) throw fail(409, `challenge_${challenge.status}_not_actionable`)
          if (acc) {
            const open = (await c.query("SELECT market FROM trading_positions WHERE account_id=$1 AND status='open'", [acc.id])).rows
            if (open.some(p => !freshMark(this.md, p.market) || !this.md.tradeable(p.market).ok)) throw fail(409, 'settlement_unavailable')
          }
          const evaluation = { metrics: null, violations: action === 'fail' ? [{ rule: 'manual_review', detail: reason.trim() }] : [] }
          const settle = async status => {
            if (acc) await this.#settleChallengeTx(c, acc, challenge, status, evaluation)
            else await c.query('UPDATE openfund_challenges SET status=$2, completed_at=now() WHERE id=$1', [challengeId, status])
          }
          if (action === 'void') {
            await settle('cancelled')
            await ChallengeService.event(c, challengeId, 'admin_voided', detail)
            result = { status: 'cancelled' }
          } else if (action === 'fail') {
            await settle('failed')
            await ChallengeService.event(c, challengeId, 'violation', { ...detail, violations: evaluation.violations })
            result = { status: 'failed' }
          } else {
            const rules = challenge.rules_snapshot ?? normalizeRules(challenge.plan_configuration ?? {})
            if (challenge.stage === 0) throw fail(409, 'funded_stage_has_no_pass')
            await settle('passed')
            if ((rules.phases ?? 0) >= 2 && challenge.stage === 1) {
              await ChallengeService.event(c, challengeId, 'stage_passed', { ...detail, stage: 1 })
              const stage2 = (await c.query(
                `INSERT INTO openfund_challenges (user_id, challenge_plan_id, status, account_size_usd, stage, rules_snapshot, parent_challenge_id)
                 VALUES ($1,$2,'created',$3,2,$4,$5) RETURNING *`,
                [challenge.user_id, challenge.challenge_plan_id, challenge.account_size_usd, JSON.stringify(rules), challenge.id])).rows[0]
              await this.challenges.startTx(c, stage2)
              result = { status: 'passed', nextChallengeId: stage2.id }
            } else {
              await ChallengeService.event(c, challengeId, 'passed', detail)
              result = { status: 'passed' }
            }
          }
        }
        await c.query('COMMIT')
        if (acc) this.emit(acc.id)
        return result
      } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e } finally { c.release() }
    }
    return head.demo_account_id ? withAccountLock(head.demo_account_id, run) : run()
  }

  /** free_demo account (default) or an owned challenge account by id */
  async getAccount(userId, accountId = null) {
    if (accountId) {
      const { rows } = await this.db.query(
        `SELECT a.* FROM demo_accounts a
           JOIN openfund_challenges c ON c.demo_account_id = a.id
          WHERE a.id = $1 AND c.user_id = $2 AND a.account_type = 'challenge'`,
        [accountId, userId])
      return rows[0] || null
    }
    const { rows } = await this.db.query(
      'SELECT * FROM demo_accounts WHERE user_id=$1 AND account_type=$2', [userId, 'free_demo'])
    return rows[0] || null
  }

  /** the openfund_challenges row bound to a challenge account (with plan) */
  async #challengeOfAccount(client, accountId) {
    const { rows } = await client.query(
      `SELECT c.*, p.configuration AS plan_configuration
         FROM openfund_challenges c JOIN challenge_plans p ON p.id = c.challenge_plan_id
        WHERE c.demo_account_id = $1`, [accountId])
    return rows[0] || null
  }

  /* =========================================================
   * STATE (account + positions + orders) — server authoritative
   * ======================================================= */

  async state(userId, accountId = null) {
    const c = await this.db.connect()
    const as_of = Date.now()
    try {
      await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY')
      const account = accountId
        ? (await c.query(
            `SELECT a.* FROM demo_accounts a
               JOIN openfund_challenges ch ON ch.demo_account_id = a.id
              WHERE a.id = $1 AND ch.user_id = $2`, [accountId, userId])).rows[0]
        : (await c.query("SELECT *, xmin::text AS version FROM demo_accounts WHERE user_id=$1 AND account_type='free_demo'", [userId])).rows[0]
      if (!account) { await c.query('COMMIT'); return { account: null, positions: [], orders: [], history: [] } }
      const challenge = account.account_type === 'challenge' ? await this.#challengeOfAccount(c, account.id) : null
      const positions = (await c.query("SELECT * FROM trading_positions WHERE account_id=$1 AND status='open' ORDER BY opened_at DESC", [account.id])).rows
      const orders = (await c.query("SELECT * FROM trading_orders WHERE account_id=$1 AND status='pending' ORDER BY created_at DESC", [account.id])).rows
      const history = (await c.query("SELECT * FROM trading_positions WHERE account_id=$1 AND status IN ('closed','liquidated') ORDER BY closed_at DESC LIMIT 100", [account.id])).rows
      const rewards = challenge ? await rewardAdjustments(c, account.id) : 0
      await c.query('COMMIT')
      const view = this.#accountView(account, positions, challenge, rewards)
      if (challenge) {
        /* read-only risk view from the challenge evaluation tables
           (sampling happens on the engine's write path / loop) */
        const day = (await this.db.query(
          'SELECT * FROM challenge_equity_days WHERE challenge_id=$1 ORDER BY day DESC LIMIT 1', [challenge.id])).rows[0]
        const trailing = (await this.db.query(
          'SELECT * FROM challenge_trailing WHERE challenge_id=$1', [challenge.id])).rows[0]
        const rules = challenge.rules_snapshot ?? normalizeRules(challenge.plan_configuration ?? {})
        const tradingDays = await countTradingDays(this.db, account.id)
        const evaluation = evaluateRules({
          rules, stage: challenge.stage, startingBalance: challenge.account_size_usd,
          balance: account.balance, equity: view.equity,
          settlementBalance: positions.every(p => this.md.tradeable(p.market).ok) ? view.settlement_balance : null,
          dayBasis: day ? day.basis : null,
          trailing: trailing ? { peakEquity: trailing.peak_equity } : null,
          tradingDays, expiresAt: challenge.expires_at,
        })
        view.risk = {
          basis: 'challenge_equity', timezone: 'UTC+3 (fixed)',
          challenge_id: challenge.id, challenge_status: challenge.status, stage: challenge.stage,
          day: day?.day ?? null, day_basis: day ? D(day.basis).toFixed(2) : null,
          day_start_equity: day ? D(day.day_start_equity).toFixed(2) : null,
          drawdown: Decimal.max(0, D(day ? day.peak_equity : view.equity ?? 0).minus(view.equity ?? 0)).toFixed(2),
          daily_drawdown: day ? Decimal.max(0, D(day.basis).minus(view.equity ?? day.last_equity)).toFixed(2) : null,
          maximum_drawdown: Decimal.max(0, D(challenge.account_size_usd).minus(view.equity ?? challenge.account_size_usd)).toFixed(2),
          /* the enforced daily limit is a share of the day basis (higher of
             opening balance / opening equity), not of the starting size */
          daily_limit: rules.dailyLossPct != null ? D(day ? day.basis : challenge.account_size_usd).times(rules.dailyLossPct).div(100).toFixed(2) : null,
          daily_threshold: rules.dailyLossPct != null ? D(day ? day.basis : challenge.account_size_usd).times(D(1).minus(D(rules.dailyLossPct).div(100))).toFixed(2) : null,
          maximum_limit: rules.maxTotalLossPct != null ? D(challenge.account_size_usd).times(rules.maxTotalLossPct).div(100).toFixed(2) : null,
          maximum_threshold: evaluation.metrics?.trailing?.floor ?? evaluation.metrics?.maximum?.threshold ?? null,
          drawdown_mode: rules.drawdownMode, trailing_peak: trailing ? D(trailing.peak_equity).toFixed(2) : null,
          trading_days: tradingDays, min_trading_days: rules.minTradingDays ?? 0,
          realized_profit: view.realized_pnl,
          target: evaluation.metrics?.target ?? null,
          evaluation: { status: evaluation.status, violations: evaluation.violations },
          rules_version: rules.rulesVersion,
        }
      } else {
        view.risk = await this.#sampleRisk(account.id, view.equity, c, { idle: positions.length === 0, version: account.version })
      }
      return { as_of, account: view, positions: positions.map(p => this.#positionView(p)), orders, history: history.map(p => this.#positionView(p)) }
    } catch (e) { await c.query('ROLLBACK'); throw e } finally { c.release() }
  }

  /* engine-loop equity sampling for a free_demo account: exactly the
     account_equity_risk / account_equity_samples writes that state() makes
     for that account (same snapshot isolation, same rows and ordering, same
     #accountView equity), without the pending-order and closed-history
     reads that the loop never used */
  async #sampleTrialEquity(userId) {
    const c = await this.db.connect()
    try {
      await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY')
      const account = (await c.query("SELECT *, xmin::text AS version FROM demo_accounts WHERE user_id=$1 AND account_type='free_demo'", [userId])).rows[0]
      if (!account) { await c.query('COMMIT'); return }
      const positions = (await c.query("SELECT * FROM trading_positions WHERE account_id=$1 AND status='open' ORDER BY opened_at DESC", [account.id])).rows
      await c.query('COMMIT')
      await this.#sampleRisk(account.id, this.#accountView(account, positions, null).equity, c, { idle: positions.length === 0, version: account.version })
    } catch (e) { await c.query('ROLLBACK'); throw e } finally { c.release() }
  }

  /* Equity-risk sampling (free_demo). Both writes go in one statement (one
     round trip and one commit instead of two; the pair is now atomic). A
     write that is provably a no-op is skipped: for an account with no open
     position (equity = balance, read from the database), writing the same
     equity again in the same database minute leaves every column of the
     risk row except updated_at unchanged (day, day start, GREATEST peak and
     drawdowns are idempotent for a repeated equity) and the per-minute
     sample insert is ON CONFLICT DO NOTHING. Writes per account are
     serialized in-process so the last-write record follows commit order;
     it is only used for idle accounts and expires with the database minute
     (estimated from the database's own clock, with a safety margin). */
  async #sampleRisk(accountId, equity, c = this.db, { idle = false, version } = {}) {
    if (equity === null) return null
    return withSampleOrder(accountId, async () => {
      const last = this.#lastSample.get(accountId)
      if (idle && last && last.equity === equity && Date.now() + last.skew < last.minuteEnd - SAMPLE_MINUTE_MARGIN_MS) return { ...last.risk }
      // Lock the FK parent before the risk/sample triggers lock ownership.
      // A concurrent account deletion takes these locks in the same order.
      const {rows} = await c.query(`WITH account AS MATERIALIZED (
        SELECT id,balance FROM demo_accounts WHERE id=$1 AND xmin::text=$3 FOR SHARE
      ), r AS (INSERT INTO account_equity_risk
      (account_id,day,day_start_equity,peak_equity,last_equity)
      SELECT id,(now() AT TIME ZONE 'UTC')::date,$2,$2,$2 FROM account WHERE true
      ON CONFLICT (account_id) DO UPDATE SET
        day = excluded.day,
        day_start_equity = CASE WHEN account_equity_risk.day=excluded.day THEN account_equity_risk.day_start_equity ELSE excluded.last_equity END,
        peak_equity = GREATEST(account_equity_risk.peak_equity,excluded.last_equity),
        maximum_drawdown = GREATEST(account_equity_risk.maximum_drawdown,account_equity_risk.peak_equity-excluded.last_equity,0),
        daily_drawdown = CASE WHEN account_equity_risk.day=excluded.day THEN GREATEST(account_equity_risk.daily_drawdown,account_equity_risk.day_start_equity-excluded.last_equity,0) ELSE 0 END,
        last_equity=excluded.last_equity,updated_at=now()
      RETURNING *),
      s AS (INSERT INTO account_equity_samples(account_id,sampled_at,equity,balance) SELECT id,date_trunc('minute',now()),$2,balance FROM account WHERE true ON CONFLICT DO NOTHING)
      SELECT * FROM r`,[accountId,equity,version])
      const r = rows[0]
      if (!r) {
        this.#lastSample.delete(accountId)
        return null
      }
      const risk = { basis:'sampled_equity', timezone:'UTC', since:r.created_at, day:r.day,
        day_start_equity:r.day_start_equity, peak_equity:r.peak_equity,
        drawdown:Decimal.max(0,D(r.peak_equity).minus(equity)).toFixed(2),
        daily_drawdown:r.daily_drawdown, maximum_drawdown:r.maximum_drawdown,
        daily_limit:null, maximum_limit:null }
      const dbMs = new Date(r.updated_at).getTime(), now = Date.now()
      this.#lastSample.set(accountId, { equity, risk: { ...risk }, skew: dbMs - now, minuteEnd: Math.floor(dbMs / 60000) * 60000 + 60000 })
      if (now - this.#lastSamplePrune > 60000) {
        this.#lastSamplePrune = now
        for (const [id, v] of this.#lastSample) if (now + v.skew >= v.minuteEnd) this.#lastSample.delete(id)
      }
      return risk
    })
  }
  #lastSample = new Map()
  #lastSamplePrune = 0

  /** equity = balance + unrealized (all open positions) */
  #accountView(account, openPositions, challenge = null, rewards = 0) {
    const starting = challenge ? D(challenge.account_size_usd || 0) : D(SIM.INITIAL_BALANCE)
    return {
      id: account.id, type: account.account_type, currency: account.currency, status: account.status,
      starting_balance: starting.toFixed(2), disabled_at: account.disabled_at, disable_reason: account.disable_reason,
      risk_policy: challenge
        ? { version: 2, position_maintenance_pct: SIM.MAINT_PCT, challenge_rules: true,
            challenge_id: challenge.id, challenge_status: challenge.status, stage: challenge.stage,
            plan_leverage: planLeverageCap(challenge.rules_snapshot) ?? 100,
            fp_terms: challenge.rules_snapshot?.fpParityVersion ? { fpParityVersion: challenge.rules_snapshot.fpParityVersion, model: challenge.rules_snapshot.model, funded: challenge.stage === 0 || !!challenge.funded_from_challenge_id } : null,
            day_boundary: 'UTC+3' }
        : { version: 1, position_maintenance_pct: SIM.MAINT_PCT, trial_stop_equity_usd: '0', challenge_rules: false },
      ...accountMetrics(account, openPositions, this.md),
      /* balance − starting, without the rewards taken out of the account */
      realized_pnl: D(account.balance).minus(starting).minus(rewards).toFixed(2),
      close_settlement_pnl: D(account.realized_pnl).toFixed(2),
    }
  }

  #positionView(p) {
    const metrics = positionMetrics(p, this.md)
    const mark = metrics.mark
    let pnl = null
    if (p.status === 'open' && mark) pnl = metrics.gross.toFixed(2)
    if (p.status !== 'open') pnl = D(p.realized_pnl).toFixed(2)
    return {
      id: p.id, market: p.market, side: p.side, quantity: D(p.quantity).toString(),
      entry_price: priceString(p.entry_price), mark_price: mark ? priceString(mark) : null,
      liquidation_price: metrics.liquidation, unrealized_pnl: p.status === 'open' ? pnl : null,
      gross_pnl: p.status === 'open' ? pnl : D(p.realized_pnl).plus(p.close_fee).toFixed(10),
      net_pnl: p.status === 'open' ? metrics.net?.minus(p.open_fee).toFixed(10) ?? null : D(p.realized_pnl).minus(p.open_fee).toFixed(10),
      roi_pct: p.status === 'open' ? metrics.gross?.div(p.margin).times(100).toFixed(4) ?? null : D(p.realized_pnl).minus(p.open_fee).div(p.margin).times(100).toFixed(4),
      valuation_status: p.status !== 'open' || mark ? 'fresh' : 'stale', parent_position_id: p.parent_position_id || null,
      margin: D(p.margin).toFixed(2), leverage: p.leverage,
      sl_price: p.sl_price ? priceString(p.sl_price) : null,
      tp_price: p.tp_price ? priceString(p.tp_price) : null,
      status: p.status, exit_price: p.exit_price ? priceString(p.exit_price) : null,
      exit_reason: p.exit_reason, open_fee: D(p.open_fee).toFixed(4), close_fee: D(p.close_fee).toFixed(4),
      realized_pnl: pnl, opened_at: p.opened_at, closed_at: p.closed_at
    }
  }

  #pnl(qty, entry, mark, side) {
    return pnl(qty, entry, mark, side)
  }

  /* =========================================================
   * ORDER SUBMISSION (idempotent, validated, transactional)
   * ======================================================= */

  async previewOrder(userId, req, accountId = null) {
    const st = await this.state(userId, accountId), a = st.account
    const fail = reason => { throw Object.assign(new Error(reason),{status:400}) }
    if (!a) fail('account_not_found')
    if (a.type === 'challenge' && a.risk_policy?.challenge_status !== 'started') fail('challenge_not_active')
    if (a.status !== 'active') fail('account_permanently_disabled')
    const t = this.md.tradeable(req.market)
    if (!t.ok) fail(t.reason)
    let margin, leverage, target, sl, tp
    try { margin=sizeMode(req) === 'collateral' ? D(req.margin) : null; leverage=D(req.leverage); target=req.target_price == null ? null : D(req.target_price); sl=req.sl == null ? null : D(req.sl); tp=req.tp == null ? null : D(req.tp) } catch { fail('invalid_numeric_input') }
    if (!['long','short'].includes(req.side) || !['market','limit','stop'].includes(req.order_type || 'market')) fail('invalid_order')
    if (margin && (!margin.isFinite() || margin.lt(SIM.MIN_MARGIN) || margin.gt('100000000'))) fail('invalid_order_size')
    /* strictest of: market limit, Prop leverage policy, challenge plan limit */
    const fpRules = a.risk_policy?.fp_terms
    const maxLev = propMaxLeverage(t.meta, req.market, a.type === 'challenge' ? (a.risk_policy?.plan_leverage ?? 100) : null, fpRules)
    if (!leverage.isInteger() || leverage.lt(1) || leverage.gt(maxLev)) fail('leverage_exceeded')
    const pending = req.order_type && req.order_type !== 'market'
    if (pending && (!target?.isFinite() || target.lte(0))) fail('target_price_required')
    const misplaced = pending && targetError(req.order_type, req.side, target, t.mark)
    if (misplaced) fail(misplaced)
    const entry = pending ? target : withSpread(t.mark,req.side,'open',t.meta,req.market)
    for (const v of [sl,tp]) if (v && (!v.isFinite() || v.lte(0) || v.gt('1000000000000'))) fail('invalid_numeric_input')
    if (sl && (req.side === 'long' ? sl.gte(entry) : sl.lte(entry))) fail('invalid_sl')
    if (tp && (req.side === 'long' ? tp.lte(entry) : tp.gte(entry))) fail('invalid_tp')
    const spec=instrumentSpec(t.meta,req.market)
    const size=requestedSize(req,t.meta,req.market,spec.quantityPrecision,fpRules)
    if (size) { margin=marginFor(size.quantity,entry,leverage); if (margin.lt(SIM.MIN_MARGIN)) fail('instrument_minimum_size'); if (margin.gt('100000000')) fail('invalid_order_size') }
    if(margin.lt(spec.minMargin) || margin.times(leverage).lt(spec.minNotional))fail('instrument_minimum_size')
    const economics = fpApplies(fpRules, t.meta, req.market) ? fpOrderEconomics({ meta: t.meta, market: req.market, rules: fpRules, price: entry, leverage, quantity: size?.quantity, margin }) : null
    if (economics) margin = economics.margin
    const notional=economics?.notional ?? margin.times(leverage), fee=economics?.fee ?? notional.times(feePct(t.meta,req.market)).div(100)
    if (a.free_margin === null || margin.plus(fee).gt(a.free_margin) || margin.plus(fee).gt(D(a.balance).minus(a.used_margin))) fail('insufficient_margin')
    const quantity=economics?.quantity ?? (size ? D(size.quantity) : notional.div(entry).toDecimalPlaces(spec.quantityPrecision,Decimal.ROUND_DOWN))
    if(quantity.lte(0))fail('instrument_minimum_size')
    const metrics=positionMetrics({market:req.market,side:req.side,margin:margin.toString(),leverage:leverage.toString(),quantity:quantity.toString(),entry_price:entry.toString(),commission_model:economics ? fpRules.model : null},this.md)
    return {estimate:true,as_of:Date.now(),currency:a.currency,entry_price:entry.toString(),quantity:quantity.toString(),notional:notional.toString(),required_margin:margin.toString(),open_fee:fee.toString(),estimated_close_fee:fee.toString(),available_margin:a.free_margin,liquidation_price:metrics.liquidation,sl:sl?.toString() ?? null,tp:tp?.toString() ?? null,size_mode:size?.mode ?? 'collateral',lots:size?.lots ?? null,contract_size:size?.contractSize ?? null,model:'Openfund linear USD simulation v1; no funding or market impact'}
  }

  async submitOrder(userId, req, idempotencyKey, accountId = null) {
    let account = await this.getAccount(userId, accountId)
    if (!account) throw Object.assign(new Error("account_not_found"), { status: 404 })
    if (
      idempotencyKey &&
      (typeof idempotencyKey !== "string" || idempotencyKey.length > 160)
    )
      throw Object.assign(new Error("invalid_idempotency_key"), {
        status: 400,
      });
    const legacyKey = idempotencyKey;
    idempotencyKey = idempotencyKey ? `${userId}:${idempotencyKey}` : null;
    if (idempotencyKey) {
      const { rows } = await this.db.query(
        "SELECT * FROM trading_orders WHERE user_id=$1 AND idempotency_key IN ($2,$3) ORDER BY (idempotency_key=$2) DESC",
        [userId, idempotencyKey, legacyKey],
      );
      if (rows.length > 1) throw Object.assign(new Error('idempotency_conflict'), {status:409})
      if (rows[0]) {
        return duplicate(account.id,
          rows[0],
          req,
          rows[0].position_id
            ? await this.#positionById(rows[0].position_id)
            : null,
        );
      }
    }
    if (accountId) await this.enforceChallengeRisk(accountId)
    else await this.enforceTrialRisk(userId)
    account = await this.getAccount(userId, accountId)
    if (!account) throw Object.assign(new Error('account_not_found'), { status: 404 })
    /* challenge status is reported first — a finished evaluation reads
       clearer than the generic account-status error */
    const challenge = account.account_type === 'challenge'
      ? await this.#challengeOfAccount(this.db, account.id)
      : null
    if (challenge && challenge.status !== 'started')
      throw Object.assign(new Error(
        challenge.status === 'created' ? 'challenge_not_started'
        : `challenge_${challenge.status}`), { status: 409 })
    /* a funded account trades only after the signed funded-trader agreement (ADR 0054) */
    if (challenge) await assertAgreement(this.db, challenge)
    if (account.status !== "active")
      throw Object.assign(
        new Error(
          account.status === "permanently_disabled"
            ? "account_permanently_disabled"
            : "account_suspended",
        ),
        { status: 403 },
      );
    const frozenRules = challenge ? (challenge.rules_snapshot ?? normalizeRules(challenge.plan_configuration ?? {})) : null
    const rules = fpEnabled(frozenRules) ? { ...frozenRules, funded: challenge.stage === 0 || !!challenge.funded_from_challenge_id } : frozenRules

    if (!idempotencyKey) throw Object.assign(new Error('idempotency_key_required'),{status:400})

    let order;
    try {
      order = {
        market: String(req.market || ""),
        side: req.side,
        order_type: req.order_type || "market",
        margin: sizeMode(req) === 'collateral' ? D(req.margin || 0) : D(0),
        leverage: Number(req.leverage),
        target_price: req.target_price != null ? D(req.target_price) : null,
        sl_price: req.sl != null ? D(req.sl) : null,
        tp_price: req.tp != null ? D(req.tp) : null,
      };
    } catch {
      throw Object.assign(new Error("invalid_numeric_input"), { status: 400 });
    }
    if (
      !["long", "short"].includes(order.side) ||
      !["market", "limit", "stop"].includes(order.order_type)
    )
      throw Object.assign(new Error("invalid_order"), { status: 400 });
    if (
      ![sizeMode(req) === 'collateral' ? order.margin : null, order.target_price, order.sl_price, order.tp_price].every(
        (v) =>
          v === null ||
          (v.isFinite() && v.gte("0.0000000001") && v.lte("1000000000000")),
      ) ||
      !Number.isInteger(order.leverage)
    )
      throw Object.assign(new Error("invalid_numeric_input"), { status: 400 });

    /* ---------- validation ---------- */
    const reject = async (reason, db = this.db) => {
      if (!idempotencyKey) return { ok: false, reason };
      const { rows } = await db.query(
        `INSERT INTO trading_orders (idempotency_key, account_id, user_id, market, side, order_type,
           margin, leverage, target_price, sl_price, tp_price, status, reject_reason, request_meta)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'rejected',$12,$13) ON CONFLICT (idempotency_key) DO NOTHING RETURNING *`,
        [
          idempotencyKey,
          account.id,
          userId,
          order.market,
          order.side,
          order.order_type,
          order.margin.toFixed(10),
          order.leverage,
          order.target_price?.toFixed(10) || null,
          order.sl_price?.toFixed(10) || null,
          order.tp_price?.toFixed(10) || null,
          reason,
          JSON.stringify({ requested: req }),
        ],
      );
      if (!rows[0]) {
        const winner = (
          await db.query(
            "SELECT * FROM trading_orders WHERE user_id=$1 AND idempotency_key=$2",
            [userId, idempotencyKey],
          )
        ).rows[0];
        return duplicate(account.id,
          winner,
          req,
          winner.position_id
            ? await this.#positionByIdTx(db, winner.position_id)
            : null,
        );
      }
      return { ok: false, reason, order: rows[0] };
    };

    const t = this.md.tradeable(order.market);
    if (!t.ok) return reject(t.reason);
    /* quantity and lots orders: the collateral follows from the size at the
       expected entry (market: mark with spread; pending: the target price) */
    let size = requestedSize(req, t.meta, order.market, instrumentSpec(t.meta, order.market).quantityPrecision,rules);
    if (size) {
      if (order.leverage < 1) return reject("leverage_exceeded");
      if (order.order_type !== "market" && !order.target_price) return reject("target_price_required");
      order.margin = marginFor(size.quantity, order.order_type === "market" ? withSpread(t.mark, order.side, "open", t.meta, order.market) : order.target_price, order.leverage);
    }
    if (challenge && rules && Number(rules.rulesVersion) >= 3) {
      const blocked = await this.conduct.preTradeBlock(this.db, { rules, market: order.market })
      if (blocked) return reject(blocked);
    }
    if (!order.margin.gte(SIM.MIN_MARGIN)) return reject("margin_too_small");
    const spec = instrumentSpec(t.meta, order.market);
    if (
      order.margin.lt(spec.minMargin) ||
      order.margin.times(order.leverage).lt(spec.minNotional)
    )
      return reject("instrument_minimum_size");
    if (
      order.leverage < 1 ||
      order.leverage > Number(t.meta.maxLeverage || 100) ||
      order.leverage > propMaxLeverage(t.meta, order.market, planLeverageCap(rules), rules)
    )
      return reject("leverage_exceeded");
    if (order.order_type !== "market" && !order.target_price)
      return reject("target_price_required");
    let fpEconomics = null
    if (fpApplies(rules, t.meta, order.market)) {
      try {
        fpEconomics = fpOrderEconomics({ meta: t.meta, market: order.market, rules, price: order.order_type === 'market' ? t.mark : order.target_price, leverage: order.leverage, quantity: size?.quantity, margin: order.margin })
        order.margin = fpEconomics.margin
        size = { ...size, mode: size?.mode ?? 'collateral', quantity: fpEconomics.quantity.toString() }
      } catch (error) { if (error.status) return reject(error.message); throw error }
    }
    if (order.margin.gt(D("100000000"))) return reject("margin_too_large");

    const protectionError = price => {
      const mark = D(price)
      if (order.sl_price != null) {
        if (order.side === 'long' && order.sl_price.gte(mark)) return 'sl_above_mark'
        if (order.side === 'short' && order.sl_price.lte(mark)) return 'sl_below_mark'
      }
      if (order.tp_price != null) {
        if (order.side === 'long' && order.tp_price.lte(mark)) return 'tp_below_mark'
        if (order.side === 'short' && order.tp_price.gte(mark)) return 'tp_above_mark'
      }
      return null
    }
    if (order.order_type !== 'market') {
      const misplaced = targetError(order.order_type, order.side, order.target_price, t.mark)
      if (misplaced) return reject(misplaced)
    }
    const initialProtectionError = protectionError(order.order_type === 'market' ? t.mark : order.target_price)
    if (initialProtectionError) return reject(initialProtectionError)

    return withAccountLock(account.id, async () => {
      const c = await this.db.connect();
      try {
        await c.query("BEGIN");
        const acc = (
          await c.query("SELECT * FROM demo_accounts WHERE id=$1 FOR UPDATE", [
            account.id,
          ])
        ).rows[0];
        if (idempotencyKey) {
          const winner = (
            await c.query(
              "SELECT * FROM trading_orders WHERE user_id=$1 AND idempotency_key=$2",
              [userId, idempotencyKey],
            )
          ).rows[0];
          if (winner) {
            await c.query("COMMIT");
            return duplicate(account.id,
              winner,
              req,
              winner.position_id
                ? await this.#positionById(winner.position_id)
                : null,
            );
          }
        }
        if (acc.status !== "active")
          throw Object.assign(
            new Error(
              acc.status === "permanently_disabled"
                ? "account_permanently_disabled"
                : "account_suspended",
            ),
            { status: 403 },
          );
        if (await this.#trialRiskTx(c, acc)) {
          await c.query("COMMIT");
          this.emit(acc.id);
          throw Object.assign(new Error("account_permanently_disabled"), {
            status: 403,
          });
        }
        /* challenge evaluation runs BEFORE the order is accepted: a
           breached/passed/expired challenge stops trading immediately */
        if (acc.account_type === 'challenge') {
          const transition = await this.#challengeRiskTx(c, acc)
          if (transition) {
            await c.query("COMMIT")
            this.emit(acc.id)
            throw Object.assign(new Error(`challenge_${transition}`), { status: 409 })
          }
        }
        const open = (
          await c.query(
            "SELECT * FROM trading_positions WHERE account_id=$1 AND status='open'",
            [acc.id],
          )
        ).rows;
        const view = accountMetrics(acc, open, this.md);
        const free = Decimal.min(
          D(acc.balance).minus(acc.used_margin),
          D(view.free_margin ?? 0),
        );
        let execution = null
        let openingFee = fpEconomics?.fee ?? order.margin.times(order.leverage).times(feePct(t.meta, order.market)).div(100)
        let reason = null
        if (order.order_type === 'market') {
          const current = this.md.tradeable(order.market)
          if (!current.ok) throw Object.assign(new Error(current.reason), { status: 409 })
          const price = withSpread(current.mark, order.side, 'open', current.meta, order.market)
          reason = protectionError(price)
          // Use the same economics for validation and for the ledger write.
          execution = this.#fillEconomics({
            market: order.market, side: order.side, leverage: order.leverage,
            margin: order.margin, request_meta: { size, fpRules: fpEconomics ? rules : null },
          }, price, current.meta)
          order.margin = execution.margin
          openingFee = execution.fee
          const limits = instrumentSpec(current.meta, order.market)
          if (!reason && execution.margin.lt(SIM.MIN_MARGIN)) reason = 'margin_too_small'
          if (!reason && (execution.margin.lt(limits.minMargin) || execution.notional.lt(limits.minNotional))) reason = 'instrument_minimum_size'
          if (!reason && execution.margin.gt('100000000')) reason = 'margin_too_large'
        } else {
          /* the mark can move while the order waits for the account lock */
          const current = this.md.tradeable(order.market)
          if (!current.ok) throw Object.assign(new Error(current.reason), { status: 409 })
          reason = targetError(order.order_type, order.side, order.target_price, current.mark)
        }
        if (!reason && order.margin.plus(openingFee).gt(free)) reason = 'insufficient_margin'
        if (reason) {
          await c.query("ROLLBACK")
          return reject(reason, c)
        }

        /* create the order row first (idempotency captured even on race) */
        const { rows: orows } = await c.query(
          `INSERT INTO trading_orders (idempotency_key, account_id, user_id, market, side, order_type,
             margin, leverage, target_price, sl_price, tp_price, status, request_meta)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'pending',$12) RETURNING *`,
          [
            idempotencyKey,
            account.id,
            userId,
            order.market,
            order.side,
            order.order_type,
            order.margin.toFixed(10),
            order.leverage,
            order.target_price?.toFixed(10) || null,
            order.sl_price?.toFixed(10) || null,
            order.tp_price?.toFixed(10) || null,
            JSON.stringify({ requested: req, mark: t.mark, size, fpRules: fpEconomics ? { fpParityVersion: 1, model: rules.model, funded: rules.funded || challenge.stage === 0 || !!challenge.funded_from_challenge_id } : null }),
          ],
        );
        const orow = orows[0];
        await c.query(
          "INSERT INTO trading_events(account_id,kind,detail) VALUES ($1,'order_created',$2)",
          [
            acc.id,
            JSON.stringify({
              order: orow.id,
              type: orow.order_type,
              status: "pending",
            }),
          ],
        );

        let result;
        if (order.order_type === "market") {
          result = await this.#fill(
            c,
            acc,
            orow,
            execution.price,
            order.sl_price?.toFixed(10) || null,
            order.tp_price?.toFixed(10) || null,
            false,
            execution,
          );
          /* post-fill evaluation: the opening fee and immediate PnL can
             breach daily/total limits or complete the profit target.
             #fill updated the row — evaluate the CURRENT balance/margin. */
          if (acc.account_type === 'challenge') {
            const current = (await c.query('SELECT * FROM demo_accounts WHERE id=$1 FOR UPDATE', [acc.id])).rows[0]
            const transition = await this.#challengeRiskTx(c, current)
            if (transition) {
              result.challenge_transition = transition
              result.position = (await this.#positionByIdTx(c, result.position.id)) ?? result.position
            }
          }
          await c.query("COMMIT");
        } else {
          await c.query("COMMIT");
          result = { ok: true, order: orow, position: null, pending: true };
        }
        this.emit(account.id);
        return result;
      } catch (e) {
        await c.query("ROLLBACK").catch(() => {});
        /* unique idempotency race → return the winner */
        if (String(e.code) === "23505" && idempotencyKey) {
          const { rows } = await this.db.query(
            "SELECT * FROM trading_orders WHERE user_id=$1 AND idempotency_key IN ($2,$3) ORDER BY (idempotency_key=$2) DESC",
            [userId, idempotencyKey, legacyKey],
          );
          if (rows.length > 1) throw Object.assign(new Error('idempotency_conflict'), {status:409})
          if (rows[0]) return duplicate(account.id,
              rows[0],
              req,
              rows[0].position_id
                ? await this.#positionById(rows[0].position_id)
                : null,
            );
        }
        throw e;
      } finally {
        c.release();
      }
    });
  }

  /* fill an order at `price` — inside the caller's transaction.
     Execution guarantee (ADR 0069): the spread is zero, so a market order
     enters at the mark and a pending order at its target; the opening fee is the market's
     per-class tier on the initial notional; the notional itself is NOT
     shrunk by fees (v10 behaviour). */
  #fillEconomics(orow, execPrice, meta) {
    const lev = Number(orow.leverage)
    /* a quantity or lots order fills its exact size; the collateral follows the fill price */
    const size = orow.request_meta?.size?.quantity ? orow.request_meta.size : null
    const economics = fpEnabled(orow.request_meta?.fpRules) ? fpOrderEconomics({ meta, market: orow.market, rules: orow.request_meta.fpRules, price: execPrice, leverage: lev, quantity: size?.quantity, margin: orow.margin }) : null
    const margin = economics?.margin ?? (size ? marginFor(size.quantity, execPrice, lev) : D(orow.margin))
    const notional = economics?.notional ?? margin.times(lev)
    const spec=instrumentSpec(meta,orow.market)
    const qty = economics?.quantity ?? (size ? D(size.quantity) : notional.div(execPrice).toDecimalPlaces(spec.quantityPrecision,Decimal.ROUND_DOWN))
    if (qty.lte(0) || qty.gte('100000000000000')) throw Object.assign(new Error('position_size_out_of_range'), {status:400})
    const fee = economics?.fee ?? notional.times(D(feePct(meta, orow.market))).div(100)
    return { price: execPrice, lev, qty, margin, notional, fee, commissionModel: economics ? orow.request_meta.fpRules.model : null }
  }

  async #fill(c, acc, orow, price, sl, tp, applySpread = true, execution = null) {
    if (!execution) {
      const meta = this.md.marketMeta(orow.market)
      const execPrice = applySpread ? withSpread(price, orow.side, 'open', meta, orow.market) : D(price)
      execution = this.#fillEconomics(orow, execPrice, meta)
    }
    const { lev, qty, margin, fee, commissionModel } = execution
    price = execution.price.toString()

    /* balance -= open fee; used_margin += margin */
    const newBal = D(acc.balance).minus(fee)
    const newUsed = D(acc.used_margin).plus(margin)
    await c.query('UPDATE demo_accounts SET balance=$1, used_margin=$2, updated_at=now() WHERE id=$3',
      [newBal.toFixed(10), newUsed.toFixed(10), acc.id])

    const { rows: prows } = await c.query(
      `INSERT INTO trading_positions (order_id, account_id, user_id, market, side, quantity,
         entry_price, margin, leverage, sl_price, tp_price, status, open_fee, commission_model)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'open',$12,$13) RETURNING *`,
      [orow.id, acc.id, orow.user_id, orow.market, orow.side, qty.toFixed(10), D(price).toFixed(10),
       margin.toFixed(10), lev, sl, tp, fee.toFixed(10), commissionModel])
    const pos = prows[0]

    await c.query('UPDATE trading_orders SET status=$1, filled_price=$2, position_id=$3, margin=$5, updated_at=now() WHERE id=$4',
      ['filled', D(price).toFixed(10), pos.id, orow.id, margin.toFixed(10)])
    await c.query(
      `INSERT INTO trading_ledger (account_id, user_id, event, position_id, amount, balance_after, meta)
       VALUES ($1,$2,'open_fee',$3,$4,$5,$6)`,
      [acc.id, orow.user_id, pos.id, fee.negated().toFixed(10), newBal.toFixed(10),
       JSON.stringify({ market: orow.market, side: orow.side, leverage: lev, entry: price, equity: await this.#equityTx(c, acc.id, newBal) })])
    await c.query(`INSERT INTO trading_events (account_id, kind, detail) VALUES ($1,'order_filled',$2)`,
      [acc.id, JSON.stringify({ order: orow.id, position: pos.id, market: orow.market, entry: price, qty: qty.toFixed(10) })])

    const filled = (await c.query('SELECT * FROM trading_orders WHERE id=$1', [orow.id])).rows[0]
    return { ok: true, order: filled, position: this.#positionView(pos), pending: false }
  }

  /* equity recorded with a ledger row (ADR 0073); null when a mark is not fresh */
  async #equityTx(c, accountId, balance) {
    const open = (await c.query("SELECT market, side, quantity, entry_price FROM trading_positions WHERE account_id=$1 AND status='open'", [accountId])).rows
    return accountEquity(balance, open, this.md)
  }

  async #positionById(id) {
    return this.#positionByIdTx(this.db, id)
  }
  async #positionByIdTx(c, id) {
    const { rows } = await c.query('SELECT * FROM trading_positions WHERE id=$1', [id])
    return rows[0] ? this.#positionView(rows[0]) : null
  }

  /* =========================================================
   * POSITION MANAGEMENT
   * ======================================================= */

  async closePosition(userId, positionId, { fraction = 1, idempotencyKey = null, expectedAccount = null } = {}) {
    let f
    try { f = D(fraction) } catch {}
    if (!f?.isFinite() || f.lte(0) || f.gt(1)) throw Object.assign(new Error('invalid_fraction'), { status: 400 })
    if (f.lt(1) && !idempotencyKey) throw Object.assign(new Error('idempotency_key_required'), { status: 400 })
    if (idempotencyKey && (typeof idempotencyKey !== 'string' || idempotencyKey.length > 160)) throw Object.assign(new Error('invalid_idempotency_key'), { status: 400 })
    /* the account is derived from the owned position itself, so closing
       works identically on free_demo and challenge accounts */
    const owned = (await this.db.query(
      'SELECT account_id FROM trading_positions WHERE id=$1 AND user_id=$2', [positionId, userId])).rows[0]
    if (!owned) throw Object.assign(new Error('not_found'), { status: 404 })
    requireScope(expectedAccount, owned.account_id)
    return withAccountLock(owned.account_id, async () => {
      const c = await this.db.connect()
      try {
        await c.query('BEGIN')
        const locked = (await c.query('SELECT * FROM demo_accounts WHERE id=$1 FOR UPDATE', [owned.account_id])).rows[0]
        if (locked.status === 'permanently_disabled') throw Object.assign(new Error('account_permanently_disabled'),{status:403})
        if (idempotencyKey) {
          const previous = (await c.query('SELECT * FROM position_close_requests WHERE account_id=$1 AND request_key=$2', [locked.id, idempotencyKey])).rows[0]
          if (previous) {
            if (previous.position_id !== positionId || !D(previous.fraction).eq(f)) throw Object.assign(new Error('idempotency_conflict'), { status: 409 })
            await c.query('COMMIT'); return { ...previous.result, duplicate: true }
          }
        }
        let pos = (await c.query('SELECT * FROM trading_positions WHERE id=$1 FOR UPDATE', [positionId])).rows[0]
        requireScope(locked.id, pos?.account_id)
        if (!pos || pos.user_id !== userId) { await c.query('ROLLBACK'); throw Object.assign(new Error('not_found'), { status: 404 }) }
        if (pos.status !== 'open') { await c.query('ROLLBACK'); return { duplicate: true, position: this.#positionView(pos) } }
        const t = this.md.tradeable(pos.market)
        if (!t.ok) { await c.query('ROLLBACK'); throw Object.assign(new Error(t.reason), { status: 409 }) }
        // A crossed stop/target owns the entire position, even if the competing
        // manual request asked to close only part. Keep the original replay key.
        const protection = this.#protectionReason(pos, D(t.mark))
        if (!protection && f.lt(1)) {
          const precision = this.md.marketMeta(pos.market)?.sizePrecision ?? 10
          const qty = D(pos.quantity).times(f).toDecimalPlaces(precision,Decimal.ROUND_DOWN)
          const allocated = qty.div(pos.quantity)
          const margin = D(pos.margin).times(allocated).toDecimalPlaces(10)
          const fee = D(pos.open_fee).times(allocated).toDecimalPlaces(10)
          if (qty.lte(0) || margin.lt(SIM.MIN_MARGIN) || D(pos.margin).minus(margin).lt(SIM.MIN_MARGIN)) throw Object.assign(new Error('partial_close_too_small'), { status: 400 })
          const { rows } = await c.query(`INSERT INTO trading_positions
            (order_id,account_id,user_id,market,side,quantity,entry_price,margin,leverage,sl_price,tp_price,open_fee,opened_at,parent_position_id,commission_model)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING *`,
            [pos.order_id,pos.account_id,pos.user_id,pos.market,pos.side,qty.toFixed(10),pos.entry_price,margin.toFixed(10),pos.leverage,pos.sl_price,pos.tp_price,fee.toFixed(10),pos.opened_at,pos.id,pos.commission_model])
          await c.query('UPDATE trading_positions SET quantity=quantity-$1, margin=margin-$2, open_fee=open_fee-$3 WHERE id=$4', [qty.toFixed(10),margin.toFixed(10),fee.toFixed(10),pos.id])
          pos = rows[0]
        }
        const price = protection === 'sl' ? pos.sl_price : protection === 'tp' ? pos.tp_price : t.mark
        const out = await this.#closeTx(c, pos, price, protection ?? (f.lt(1) ? 'partial' : 'manual'))
        await this.#trialRiskTx(c,(await c.query('SELECT * FROM demo_accounts WHERE id=$1',[locked.id])).rows[0])
        /* post-close evaluation: realized profit can complete a target,
           and the realized loss can breach a limit */
        if (locked.account_type === 'challenge') await this.#challengeRiskTx(c, (await c.query('SELECT * FROM demo_accounts WHERE id=$1',[locked.id])).rows[0])
        if (idempotencyKey) await c.query('INSERT INTO position_close_requests (account_id,request_key,position_id,fraction,result) VALUES ($1,$2,$3,$4,$5)', [locked.id,idempotencyKey,positionId,f.toString(),JSON.stringify(out)])
        await c.query('COMMIT')
        this.emit(locked.id)
        return out
      } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e } finally { c.release() }
    })
  }

  async updateProtection(userId, positionId, { sl, tp }, expectedAccount = null) {
    const owned = (await this.db.query(
      'SELECT account_id FROM trading_positions WHERE id=$1 AND user_id=$2', [positionId, userId])).rows[0]
    if (!owned) throw Object.assign(new Error('not_found'), { status: 404 })
    requireScope(expectedAccount, owned.account_id)
    return this.#mutateOwned(userId, owned.account_id, async (c, account) => {
      const pos = (await c.query('SELECT * FROM trading_positions WHERE id=$1 AND user_id=$2 FOR UPDATE', [positionId, userId])).rows[0]
      requireScope(account.id, pos?.account_id)
      if (pos.status !== 'open') throw Object.assign(new Error('position_not_open'), { status: 409 })
      const m = this.md.tradeable(pos.market)
      if (!m.ok) throw Object.assign(new Error(m.reason), { status: 409 })
      const reason = this.#protectionReason(pos, D(m.mark))
      if (reason) {
        const result = await this.#closeTx(c, pos, m.mark, reason)
        const current = (await c.query('SELECT * FROM demo_accounts WHERE id=$1', [account.id])).rows[0]
        await this.#trialRiskTx(c, current)
        await this.#challengeRiskTx(c, current)
        return { ...result, protectionTriggered: reason }
      }
      let slD, tpD
      try { slD = sl != null ? D(sl) : null; tpD = tp != null ? D(tp) : null } catch { throw Object.assign(new Error('invalid_numeric_input'), { status: 400 }) }
      for (const v of [slD,tpD]) if (v && (!v.isFinite() || v.lte(0) || v.gt('1000000000000'))) throw Object.assign(new Error('invalid_numeric_input'), { status: 400 })
      const mark = D(m.mark)
      if (slD && (pos.side === 'long' ? slD.gte(mark) : slD.lte(mark))) throw Object.assign(new Error(pos.side === 'long' ? 'sl_above_mark' : 'sl_below_mark'), { status: 400 })
      if (tpD && (pos.side === 'long' ? tpD.lte(mark) : tpD.gte(mark))) throw Object.assign(new Error(pos.side === 'long' ? 'tp_below_mark' : 'tp_above_mark'), { status: 400 })
      await c.query("UPDATE trading_positions SET sl_price=$1,tp_price=$2 WHERE id=$3", [slD?.toFixed(10) ?? null,tpD?.toFixed(10) ?? null,positionId])
      await c.query("INSERT INTO trading_events (account_id,kind,detail) VALUES ($1,'protection_updated',$2)", [account.id,JSON.stringify({position:positionId,sl,tp})])
      return { ok: true }
    })
  }

  async cancelOrder(userId, orderId, expectedAccount = null) {
    const owned = (await this.db.query(
      'SELECT account_id FROM trading_orders WHERE id=$1 AND user_id=$2', [orderId, userId])).rows[0]
    if (!owned) throw Object.assign(new Error('not_found'), { status: 404 })
    requireScope(expectedAccount, owned.account_id)
    return this.#mutateOwned(userId, owned.account_id, async (c, account) => {
      const order = (await c.query('SELECT * FROM trading_orders WHERE id=$1 AND user_id=$2 FOR UPDATE', [orderId,userId])).rows[0]
      if (!order) throw Object.assign(new Error('not_found'), { status: 404 })
      requireScope(account.id, order?.account_id)
      if (order.status === 'cancelled') return { ok: true, duplicate: true, order }
      if (order.status !== 'pending') throw Object.assign(new Error('order_not_pending'), { status: 409 })
      const {rows} = await c.query("UPDATE trading_orders SET status='cancelled', updated_at=now() WHERE id=$1 RETURNING *", [orderId])
      await c.query("INSERT INTO trading_events (account_id,kind,detail) VALUES ($1,'order_cancelled',$2)", [account.id,JSON.stringify({order:orderId})])
      return { ok: true, order:rows[0] }
    })
  }

  async #mutateOwned(userId, accountId, fn) {
    return withAccountLock(accountId, async () => {
      const c = await this.db.connect()
      try {
        await c.query('BEGIN')
        const locked = (await c.query('SELECT * FROM demo_accounts WHERE id=$1 FOR UPDATE',[accountId])).rows[0]
        if (locked.status === 'permanently_disabled') throw Object.assign(new Error('account_permanently_disabled'),{status:403})
        const out = await fn(c,locked)
        await c.query('COMMIT'); this.emit(accountId); return out
      } catch(e) { await c.query('ROLLBACK'); throw e } finally { c.release() }
    })
  }

  /* =========================================================
   * MONITORING LOOP — pending orders, SL/TP, liquidation
   * (runs even with no browser open)
   * ======================================================= */

  /* ADR 0033: every selection below is restricted to accounts this region
     may write (openfund_account_writable): foreign-owned, fenced, transferred
     and quarantined accounts are never processed. The database fence rejects
     any write that slips through. Trading rules are unchanged. */
  #recordFailure = error => {
    this.passErrors++
    console.error(error)
  }

  async loop() {
    if (!this.running || this.loopBusy) return;
    this.loopBusy = true;
    this.passErrors = 0
    let done; this.loopPass = new Promise(r => { done = r });
    try {
      /* openfund_account_writable() as one set: the accounts this region may NOT
         write. Called per row, its plan depended on table statistics. */
      const fenced = new Set((await this.db.query(
        "SELECT account_id FROM account_ownership WHERE NOT (home_region = openfund_local_region() AND state = 'active')")).rows.map(r => r.account_id))
      const writable = rows => rows.filter(r => !fenced.has(r.account_id ?? r.id))
      const trials = (
        await this.db.query(
          "SELECT a.id, a.user_id FROM demo_accounts a WHERE a.account_type='free_demo' AND a.status='active' AND (a.balance<=0 OR EXISTS(SELECT 1 FROM trading_positions p WHERE p.account_id=a.id AND p.status='open'))",
        )
      ).rows;
      await this.#trialPass(writable(trials));
      /* challenge evaluation: accounts with live positions (equity moves
         with the marks) and challenges that have reached their time limit */
      /* two simple reads joined here: as one EXISTS/NOT EXISTS statement the plan
         flipped with table statistics, 20 ms to 470 ms at 1,500 accounts */
      const withOpen = new Set((await this.db.query("SELECT DISTINCT account_id FROM trading_positions WHERE status='open'")).rows.map(r => r.account_id))
      const started = (
        await this.db.query(
          `SELECT a.id, c.expires_at <= now() AS due, coalesce((c.rules_snapshot->>'rulesVersion')::int, 1) >= 3 AS conduct
             FROM demo_accounts a
             JOIN openfund_challenges c ON c.demo_account_id = a.id
            WHERE a.account_type='challenge' AND a.status='active' AND c.status='started'`,
        )
      ).rows.filter(r => !fenced.has(r.id));
      await this.#challengePass(started.filter(r => r.due || withOpen.has(r.id)).map(r => r.id));
      /* v3 conduct on idle accounts (inactivity, rolling profitable days):
         no open position moves equity, so check each at most once a minute */
      const nowMs = Date.now()
      for (const [id, checked] of this.idleChecked) {
        if (nowMs - checked >= 60_000) this.idleChecked.delete(id)
      }
      const idle = started.filter(r => r.conduct && !withOpen.has(r.id)).map(r => r.id).filter(id => !this.idleChecked.has(id));
      for (const id of idle) this.idleChecked.set(id, nowMs)
      await this.#challengePass(idle);
      /* D8 funded daily holding window (isolated: an error elsewhere never skips it) */
      await this.holdingSweep().catch(this.#recordFailure)
      /* terminal challenge accounts whose breach settlement could not close
         a position (market closed / no tradeable quote at that moment):
         finish the settlement as soon as the market is tradeable again */
      for (const { id } of (
        await this.db.query(
          `SELECT DISTINCT a.id FROM demo_accounts a
             JOIN trading_positions p ON p.account_id = a.id AND p.status = 'open'
            WHERE a.account_type = 'challenge' AND a.status = 'closed'`,
        )
      ).rows.filter(r => !fenced.has(r.id))) {
        await withAccountLock(id, () => this.#settleOrphans(id)).catch(this.#recordFailure);
      }
      const pending = await this.db.query(
        `SELECT o.*, a.balance, a.used_margin FROM trading_orders o
         JOIN demo_accounts a ON a.id = o.account_id
        WHERE o.status='pending'`,
      );
      /* one account at a time, several accounts at once */
      const perAccount = rows => [...rows.reduce((m, r) => m.set(r.account_id, [...(m.get(r.account_id) ?? []), r]), new Map()).values()]
      await each(perAccount(writable(pending.rows).filter(o => this.#shouldTrigger(o))), this.loopWidth, async list => {
        for (const o of list) await withAccountLock(o.account_id, () =>
          this.#triggerPending(o).catch(this.#recordFailure),
        );
      });
      const open = await this.db.query(
        `SELECT p.*, a.balance FROM trading_positions p
         JOIN demo_accounts a ON a.id = p.account_id
        WHERE p.status='open'`,
      );
      const exits = [];
      for (const p of writable(open.rows)) {
        const m = freshMark(this.md, p.market);
        if (!m) continue;
        const reason = this.#exitReason(p, D(m.mark), positionMetrics(p, this.md).net, D(p.margin));
        if (reason) exits.push(p);
      }
      await each(perAccount(exits), this.loopWidth, async list => {
        for (const p of list) await withAccountLock(p.account_id, () =>
          this.#autoExit(p).catch(this.#recordFailure),
        );
      });
      if (this.passErrors) throw new Error('engine_partial_failure:' + this.passErrors)
      this.lastPassAt = Date.now();
      this.consecutivePassFailures = 0;
    } catch (error) {
      this.lastFailedPassAt = Date.now();
      this.consecutivePassFailures = (this.consecutivePassFailures ?? 0) + 1;
      throw error;
    } finally {
      this.loopBusy = false;
      this.loopPass = null; done();
    }
  }

  /** accounts worked on at the same time: what the loop's own pool can serve */
  get loopWidth() { return Math.max(1, this.loopPool?.options?.max ?? 3) }

  /* A crossed protection or nonpositive equity requires locked evaluation.
     Sampling is one
     statement per batch; an account locked by another transaction at that
     moment is sampled on its own. */
  async #trialPass(rows) {
    if (this.riskBatch <= 1) {
      for (const { user_id } of rows) { await this.enforceTrialRisk(user_id); await this.#sampleTrialEquity(user_id) }
      return
    }
    await each(chunks(rows, this.riskBatch), this.loopWidth, async chunk => {
      const read = await this.#trialBatch(chunk.map(r => r.id))
      const users = new Map(chunk.map(r => [r.id, r.user_id]))
      const alone = new Set(read.filter(r => r.stop).map(r => r.account.id))
      for (const id of alone) await this.enforceTrialRisk(users.get(id)).catch(this.#recordFailure)
      const batch = read.filter(r => !alone.has(r.account.id) && r.equity !== null)
      const sampled = new Set(await this.#sampleRiskBatch(batch))
      for (const id of [...alone, ...batch.map(r => r.account.id).filter(id => !sampled.has(id))]) await this.#sampleTrialEquity(users.get(id)).catch(this.#recordFailure)
    })
  }
  async #trialBatch(ids) {
    /* one statement = one snapshot of each account with its positions */
    const read = new Map()
    for (const { acc_id, acc_balance, acc_used, acc_version, risk_version, ...p } of (await this.db.query(`SELECT a.id AS acc_id, a.balance AS acc_balance, a.used_margin AS acc_used, a.xmin::text AS acc_version, r.xmin::text AS risk_version, p.*
        FROM demo_accounts a LEFT JOIN account_equity_risk r ON r.account_id=a.id
        LEFT JOIN trading_positions p ON p.account_id=a.id AND p.status='open'
       WHERE a.id = ANY($1) AND a.account_type='free_demo'`, [ids])).rows) {
      if (!read.has(acc_id)) read.set(acc_id, { acc: { id: acc_id, acc_version, risk_version, balance: acc_balance, used_margin: acc_used }, positions: [] })
      if (p.id) read.get(acc_id).positions.push(p)
    }
    return [...read.values()].map(({ acc, positions }) => {
      const known = positions.every(p => freshMark(this.md, p.market))
      const settleable = positions.every(p => freshMark(this.md, p.market) && this.md.tradeable(p.market).ok)
      const equity = known ? accountMetrics(acc, positions, this.md).equity : null
      let exact = D(acc.balance)
      if (settleable) for (const p of positions) exact = exact.plus(pnl(p.quantity, p.entry_price, freshMark(this.md, p.market).mark, p.side))
      return { account: acc, equity, idle: positions.length === 0, stop: positions.some(p => this.#triggeredProtection(p)) || (settleable && exact.lte(0)) }
    })
  }
  async #sampleRiskBatch(items) {
    if (!items.length) return []
    const ids = items.map(i => i.account.id)
    /* take every account's place in the sample order, then write them together */
    const before = Promise.all(ids.map(id => sampleOrder.get(id)))
    const run = before.then(async () => (await this.db.query(`WITH v AS (SELECT * FROM unnest($1::uuid[], $2::numeric[], $3::numeric[], $4::text[], $5::text[])
        AS t(id, equity, balance, acc_version, risk_version)),
      account AS MATERIALIZED (
        SELECT a.id, v.balance, v.equity FROM demo_accounts a JOIN v ON v.id=a.id
        LEFT JOIN account_equity_risk r ON r.account_id=a.id
        WHERE a.xmin::text=v.acc_version AND r.xmin::text IS NOT DISTINCT FROM v.risk_version
        ORDER BY a.id FOR SHARE OF a SKIP LOCKED),
      r AS (INSERT INTO account_equity_risk (account_id,day,day_start_equity,peak_equity,last_equity)
        SELECT id,(now() AT TIME ZONE 'UTC')::date,equity,equity,equity FROM account ORDER BY id
        ON CONFLICT (account_id) DO UPDATE SET
          day = excluded.day,
          day_start_equity = CASE WHEN account_equity_risk.day=excluded.day THEN account_equity_risk.day_start_equity ELSE excluded.last_equity END,
          peak_equity = GREATEST(account_equity_risk.peak_equity,excluded.last_equity),
          maximum_drawdown = GREATEST(account_equity_risk.maximum_drawdown,account_equity_risk.peak_equity-excluded.last_equity,0),
          daily_drawdown = CASE WHEN account_equity_risk.day=excluded.day THEN GREATEST(account_equity_risk.daily_drawdown,account_equity_risk.day_start_equity-excluded.last_equity,0) ELSE 0 END,
          last_equity=excluded.last_equity,updated_at=now()
        RETURNING account_id),
      s AS (INSERT INTO account_equity_samples(account_id,sampled_at,equity,balance) SELECT id,date_trunc('minute',now()),equity,balance FROM account ORDER BY id ON CONFLICT DO NOTHING)
      SELECT account_id FROM r`, [ids, items.map(i => i.equity), items.map(i => i.account.balance),
        items.map(i => i.account.acc_version), items.map(i => i.account.risk_version)])).rows.map(r => r.account_id))
    const tail = run.then(() => {}, () => {})
    for (const id of ids) { sampleOrder.set(id, tail); this.#lastSample.delete(id) }
    try { return await run } finally { for (const id of ids) if (sampleOrder.get(id) === tail) sampleOrder.delete(id) }
  }

  /* Challenge accounts: a batch locks the accounts that are free (account rows
     first, then the challenge rows, the order of every engine path), records
     the equity observation and evaluates the same rules from the same data.
     When nothing has to change it commits. An account that needs a decision
     (breach, pass, expiry, strike, note), is busy, or whose batch failed goes
     through enforceChallengeRisk, which re-reads everything under its lock. */
  async #challengePass(ids) {
    if (this.riskBatch <= 1) { for (const id of ids) await this.enforceChallengeRisk(id).catch(this.#recordFailure); return }
    const alone = []
    await each(chunks(ids, this.riskBatch), this.loopWidth, async chunk => {
      let settled = []
      try { settled = await withFreeAccountLocks(chunk, free => this.#challengeBatch(free)) } catch (e) { console.error(e) }
      const done = new Set(settled)
      for (const id of chunk) if (!done.has(id)) alone.push(id)
    })
    await each(alone, this.loopWidth, id => this.enforceChallengeRisk(id).catch(this.#recordFailure))
  }
  /** @returns the account ids that need nothing more in this pass */
  async #challengeBatch(ids) {
    if (!ids.length) return []
    const c = await this.db.connect()
    try {
      await c.query('BEGIN')
      const accounts = new Map((await c.query(`SELECT a.*, a.xmin::text AS row_version FROM demo_accounts a WHERE id = ANY($1) ORDER BY id FOR UPDATE SKIP LOCKED`, [ids])).rows.map(a => [a.id, a]))
      const challenges = (await c.query(
        `SELECT c.*, p.configuration AS plan_configuration
           FROM openfund_challenges c JOIN challenge_plans p ON p.id = c.challenge_plan_id
          WHERE c.demo_account_id = ANY($1) ORDER BY c.id FOR UPDATE OF c SKIP LOCKED`, [[...accounts.keys()]])).rows
      const positions = new Map([...accounts.keys()].map(id => [id, []]))
      for (const p of (await c.query("SELECT * FROM trading_positions WHERE account_id = ANY($1) AND status='open'", [[...accounts.keys()]])).rows) positions.get(p.account_id).push(p)
      const items = []
      for (const challenge of challenges) {
        const acc = accounts.get(challenge.demo_account_id)
        const rules = challenge.rules_snapshot ?? normalizeRules(challenge.plan_configuration ?? {})
        /* anything unusual is left to the one-by-one path */
        if (acc.account_type !== 'challenge' || acc.status !== 'active' || challenge.status !== 'started' || !rules.evaluationCapable) continue
        const open = positions.get(acc.id)
        // Do not observe a peak or a breach before the per-account path
        // processes any triggered guaranteed exits under the same account lock.
        if (open.some(p => this.#triggeredProtection(p))) continue
        const view = accountMetrics(acc, open, this.md)
        items.push({ acc, challenge, rules, view, equity: view.equity, balance: acc.balance, positions: positions.get(acc.id) })
      }
      const done = items.filter(i => i.equity === null).map(i => i.acc.id) /* stale marks: deferred, nothing written */
      const work = items.filter(i => i.equity !== null)
      if (work.length) {
        const days = await this.challenges.observeEquityBatchTx(c, work)
        const trailing = new Map((await c.query('SELECT * FROM challenge_trailing WHERE challenge_id = ANY($1) ORDER BY challenge_id FOR UPDATE', [work.filter(i => i.rules.drawdownMode === 'trailing').map(i => i.challenge.id)])).rows.map(r => [r.challenge_id, r]))
        const tradingDays = new Map((await c.query(`SELECT account_id, count(DISTINCT (to_char(opened_at AT TIME ZONE 'UTC' + interval '3 hours', 'YYYY-MM-DD')))::int AS days
          FROM trading_positions WHERE account_id = ANY($1) AND parent_position_id IS NULL GROUP BY 1`, [work.map(i => i.acc.id)])).rows.map(r => [r.account_id, r.days]))
        const inputs = await this.conduct.load(c, work, { reuse: true })
        const ranked = new Set((await c.query(`SELECT challenge_id FROM tournament_registrations WHERE challenge_id = ANY($1) AND status='active'`, [work.filter(i => i.rules.tournament).map(i => i.challenge.id)])).rows.map(r => r.challenge_id))
        for (const i of work) {
          const evaluation = evaluateRules({
            rules: i.rules, stage: i.challenge.stage, startingBalance: i.challenge.account_size_usd, balance: i.acc.balance, equity: i.equity,
            settlementBalance: i.positions.every(p => this.md.tradeable(p.market).ok) ? i.view.settlement_balance : null,
            dayBasis: days.get(i.challenge.id)?.basis ?? null,
            trailing: trailing.has(i.challenge.id) ? { peakEquity: trailing.get(i.challenge.id).peak_equity } : null,
            tradingDays: tradingDays.get(i.acc.id) ?? 0, expiresAt: i.challenge.expires_at,
          })
          const extra = this.conduct.evaluate(i, inputs.get(i.challenge.id), { md: this.md })
          const violations = [...evaluation.violations, ...extra.violations]
          const nothing = evaluation.status === 'none' && !violations.length
          /* a league account already out of the ranking keeps trading: no further write */
          const known = i.rules.tournament && evaluation.status !== 'pass' && violations.length && !ranked.has(i.challenge.id) && !violations.some(v => v.rule === 'time_limit')
          if ((nothing || known) && !extra.strikes.length && !extra.newsUnverified) done.push(i.acc.id)
        }
      }
      await c.query('COMMIT')
      return done
    } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e } finally { c.release() }
  }

  #shouldTrigger(o) {
    const t = this.md.tradeable(o.market)
    const m = t.ok ? { mark: t.mark } : null
    if (!m) return false
    const mark = D(m.mark), target = D(o.target_price)
    if (o.order_type === 'limit') {
      return o.side === 'long' ? mark.lte(target) : mark.gte(target)
    } /* stop */
    return o.side === 'long' ? mark.gte(target) : mark.lte(target)
  }

  #protectionReason(p, mark) {
    if (p.sl_price != null) {
      const sl = D(p.sl_price)
      if (p.side === 'long' ? mark.lte(sl) : mark.gte(sl)) return 'sl'
    }
    if (p.tp_price != null) {
      const tp = D(p.tp_price)
      if (p.side === 'long' ? mark.gte(tp) : mark.lte(tp)) return 'tp'
    }
    return null
  }

  #triggeredProtection(p) {
    if (p.sl_price == null && p.tp_price == null) return null
    const mark = freshMark(this.md, p.market)
    if (!mark || !this.md.tradeable(p.market).ok) return null
    const reason = this.#protectionReason(p, D(mark.mark))
    return reason ? { reason, price: reason === 'sl' ? p.sl_price : p.tp_price } : null
  }

  #exitReason(p, mark, pnl, margin) {
    const protection = this.#protectionReason(p, mark)
    if (protection) return protection
    /* liquidation: margin + unrealized ≤ maintenance level */
    const maint = margin.times(D(SIM.MAINT_PCT)).div(100)
    if (margin.plus(pnl).lte(maint)) return 'liquidation'
    return null
  }

  /** Rules of the account's running challenge, as submitOrder derives them. */
  async #startedRules(c, accountId) {
    const challenge = (await c.query(
      `SELECT ch.stage, ch.funded_from_challenge_id, ch.rules_snapshot, p.configuration AS plan_configuration
         FROM openfund_challenges ch JOIN challenge_plans p ON p.id = ch.challenge_plan_id
        WHERE ch.demo_account_id=$1 AND ch.status='started'`, [accountId])).rows[0]
    if (!challenge) return null
    const frozen = challenge.rules_snapshot ?? normalizeRules(challenge.plan_configuration ?? {})
    return fpEnabled(frozen) ? { ...frozen, funded: challenge.stage === 0 || !!challenge.funded_from_challenge_id } : frozen
  }

  async #triggerPending(o) {
    const c = await this.db.connect()
    try {
      await c.query('BEGIN')
      await c.query('SELECT id FROM demo_accounts WHERE id=$1 FOR UPDATE', [o.account_id])
      const cur = (await c.query('SELECT * FROM trading_orders WHERE id=$1 FOR UPDATE', [o.id])).rows[0]
      if (!cur || cur.status !== 'pending' || !this.#shouldTrigger(cur)) { await c.query('ROLLBACK'); return }
      const acc = (await c.query('SELECT * FROM demo_accounts WHERE id=$1 FOR UPDATE', [cur.account_id])).rows[0]
      const owner = (await c.query('SELECT status FROM openfund_users WHERE id=$1', [cur.user_id])).rows[0]
      if (acc.status !== 'active' || owner?.status !== 'active') { await c.query('ROLLBACK'); return }
      const reject = async reason => {
        await c.query(`UPDATE trading_orders SET status='rejected', reject_reason=$2, updated_at=now() WHERE id=$1`, [cur.id, reason])
        await c.query('COMMIT')
        this.emit(acc.id)
      }
      /* The conduct rules apply when the order would fill, not only when it was
         placed: filling now would itself be the breach. It is rejected rather
         than kept, because a fill at its old target after the window would be
         priced off a market that has already moved (ADR 0069 fills at target). */
      const rules = acc.account_type === 'challenge' ? await this.#startedRules(c, acc.id) : null
      const blocked = rules && await this.conduct.preTradeBlock(c, { rules, market: cur.market })
      if (blocked) { await reject(blocked); return }
      const open = (await c.query("SELECT * FROM trading_positions WHERE account_id=$1 AND status='open'", [acc.id])).rows
      const view = accountMetrics(acc, open, this.md)
      // A missing mark is transient. Re-evaluate the trigger and margin next pass.
      if (view.free_margin == null) { await c.query('ROLLBACK'); return }
      const free = Decimal.min(D(acc.balance).minus(acc.used_margin), D(view.free_margin))
      const sized = cur.request_meta?.size?.quantity ? cur.request_meta.size : null
      let economics = null
      try {
        if (fpEnabled(cur.request_meta?.fpRules)) economics = fpOrderEconomics({ meta: this.md.marketMeta(cur.market), market: cur.market, rules: cur.request_meta.fpRules, price: cur.target_price, leverage: cur.leverage, quantity: sized?.quantity, margin: cur.margin })
      } catch (error) {
        /* status 400 = the contract terms refuse this order (for example the
           market changed after submission); retrying gives the same answer */
        if (error?.status !== 400) throw error
        await reject(error.message)
        return
      }
      const margin = economics?.margin ?? (sized ? marginFor(sized.quantity, cur.target_price, Number(cur.leverage)) : D(cur.margin))
      const fee = economics?.fee ?? margin.times(cur.leverage).times(feePct(this.md.marketMeta(cur.market), cur.market)).div(100)
      if (margin.plus(fee).gt(free)) {
        await reject('insufficient_margin')
        return
      }
      /* Execution guarantee (ADR 0069): limit and stop orders both fill at their
         target price, also when the market gaps through it (zero slippage). */
      const live = this.md.tradeable(cur.market)
      if (!live.ok) { await c.query('ROLLBACK'); return }
      await c.query("INSERT INTO trading_events(account_id,kind,detail) VALUES ($1,'order_triggered',$2)",[acc.id,JSON.stringify({order:cur.id,mark:live.mark})])
      await this.#fill(c, acc, cur, D(cur.target_price).toString(), cur.sl_price, cur.tp_price, false)
      if (acc.account_type === 'challenge') await this.#challengeRiskTx(c, (await c.query('SELECT * FROM demo_accounts WHERE id=$1 FOR UPDATE', [acc.id])).rows[0])
      await c.query('COMMIT')
      this.emit(acc.id)
    } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e } finally { c.release() }
  }

  async #settleOrphans(accountId) {
    const c = await this.db.connect()
    try {
      await c.query('BEGIN')
      const acc = (await c.query('SELECT * FROM demo_accounts WHERE id=$1 FOR UPDATE', [accountId])).rows[0]
      if (!acc || acc.account_type !== 'challenge' || acc.status !== 'closed') { await c.query('ROLLBACK'); return }
      let settled = 0
      for (const p of (await c.query("SELECT * FROM trading_positions WHERE account_id=$1 AND status='open' ORDER BY id FOR UPDATE", [accountId])).rows) {
        const m = freshMark(this.md, p.market)
        if (!m || !this.md.tradeable(p.market).ok) continue
        await this.#closeTx(c, p, m.mark, 'challenge_settlement')
        settled++
      }
      if (settled) await c.query("INSERT INTO trading_events(account_id,kind,detail) VALUES ($1,'challenge_settlement_completed',$2)", [accountId, JSON.stringify({ settled })])
      await c.query('COMMIT')
      if (settled) this.emit(accountId)
    } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e } finally { c.release() }
  }

  async #autoExit(p) {
    const c = await this.db.connect()
    try {
      await c.query('BEGIN')
      await c.query('SELECT id FROM demo_accounts WHERE id=$1 FOR UPDATE', [p.account_id])
      const cur = (await c.query('SELECT * FROM trading_positions WHERE id=$1 FOR UPDATE', [p.id])).rows[0]
      if (!cur || cur.status !== 'open') { await c.query('ROLLBACK'); return }
      const m = freshMark(this.md, cur.market)
      if (!m || !this.md.tradeable(cur.market).ok) { await c.query('ROLLBACK'); return }
      const currentReason = this.#exitReason(cur, D(m.mark), positionMetrics(cur, this.md).net, D(cur.margin))
      if (!currentReason) { await c.query('ROLLBACK'); return }
      /* Execution guarantee (ADR 0069): a stop-loss or take-profit closes AT its
         level, even when the mark has gapped through it (news, illiquid
         moves); liquidation and rule closes use the mark. */
      const exitPrice = currentReason === 'sl' ? cur.sl_price : currentReason === 'tp' ? cur.tp_price : m.mark
      await this.#closeTx(c, cur, exitPrice, currentReason)
      await this.#trialRiskTx(c,(await c.query('SELECT * FROM demo_accounts WHERE id=$1',[p.account_id])).rows[0])
      if ((await c.query('SELECT account_type FROM demo_accounts WHERE id=$1',[p.account_id])).rows[0].account_type === 'challenge')
        await this.#challengeRiskTx(c,(await c.query('SELECT * FROM demo_accounts WHERE id=$1 FOR UPDATE',[p.account_id])).rows[0])
      await c.query('COMMIT')
      this.emit(p.account_id)
    } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e } finally { c.release() }
  }

  /* close a position at `price` (mark) for `reason` — inside the caller's
     transaction. Gains-aligned: the closing fee is charged on the INITIAL
     position size (margin × leverage, not the exit value), and the exit
     execution price carries the fixed spread (long closes selling below
     mark, short closes buying above mark). */
  async #closeTx(c, pos, price, reason) {
    const meta = this.md.marketMeta(pos.market)
    // All exits use the same locked levels and the quote sampled by their caller.
    if (reason !== 'sl' && reason !== 'tp') reason = this.#protectionReason(pos, D(price)) ?? reason
    if (reason === 'sl') price = pos.sl_price
    if (reason === 'tp') price = pos.tp_price
    const execPrice = withSpread(price, pos.side, 'close', meta, pos.market)
    const qty = D(pos.quantity), entry = D(pos.entry_price), margin = D(pos.margin)
    const closeFee = closingFee(pos, this.md)
    const gross = this.#pnl(qty, entry, execPrice, pos.side)
    const net = gross.minus(closeFee)
    price = execPrice.toString()

    const acc = (await c.query('SELECT * FROM demo_accounts WHERE id=$1 FOR UPDATE', [pos.account_id])).rows[0]
    const newBal = D(acc.balance).plus(net)
    const newUsed = D(acc.used_margin).minus(margin)
    const newRealized = D(acc.realized_pnl).plus(net)

    await c.query('UPDATE demo_accounts SET balance=$1, used_margin=$2, realized_pnl=$3, updated_at=now() WHERE id=$4',
      [newBal.toFixed(10), newUsed.toFixed(10), newRealized.toFixed(10), acc.id])
    await c.query(
      `UPDATE trading_positions SET status=$1, exit_price=$2, exit_reason=$3, close_fee=$4,
         realized_pnl=$5, closed_at=now() WHERE id=$6`,
      [reason === 'liquidation' ? 'liquidated' : 'closed', D(price).toFixed(10), reason,
       closeFee.toFixed(10), net.toFixed(10), pos.id])
    await c.query(
      `INSERT INTO trading_ledger (account_id, user_id, event, position_id, amount, balance_after, meta)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [acc.id, pos.user_id, reason === 'liquidation' ? 'liquidation' : 'close', pos.id,
       net.toFixed(10), newBal.toFixed(10),
       JSON.stringify({ market: pos.market, side: pos.side, entry: entry.toString(), exit: price, reason, parent_position_id:pos.parent_position_id || null, allocated_open_fee:pos.open_fee, equity: await this.#equityTx(c, acc.id, newBal) })])
    await c.query(`INSERT INTO trading_events (account_id, kind, detail) VALUES ($1,'position_closed',$2)`,
      [acc.id, JSON.stringify({ position: pos.id, market: pos.market, reason, entry: entry.toString(), exit: price, net: net.toFixed(10) })])

    return { ok: true, position: this.#positionView((await c.query('SELECT * FROM trading_positions WHERE id=$1', [pos.id])).rows[0]) }
  }
}

export function newId() { return crypto.randomUUID() }
