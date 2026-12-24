import { publishedTermsVersion, requireTermsAcceptance } from './terms.js'
import { controlledRules } from './controlled-challenges.js'
import { entitlementForOrderTx, fundedEntitlementSnapshot } from './entitlements.js'
import { passForOrderTx } from './migration.js'
/**
 * Openfund — challenge purchases, on-chain payment verification,
 * invoices, purchase/payment history and withdrawal requests.
 *
 * Reuses the existing identity and account architecture:
 *  - pricing comes ONLY from challenge_plans.configuration (server-controlled);
 *  - a confirmed payment provisions exactly ONE openfund_challenges row —
 *    the record type accountDirectory() and the products router already
 *    consume (type 'challenge', journal-scoped, ownership-checked);
 *  - the demo trading engine / demo_accounts are NOT touched;
 *  - the payment destination is a runtime env var (PURCHASE_PAYMENT_RECEIVER).
 *    While unset, purchases stay disabled — no hardcoded production address,
 *    no production payment activation without explicit approval.
 *
 * Server-side verification (viem, no new dependencies):
 *  - transaction receipt exists and status === 'success';
 *  - sender === the order owner's wallet address;
 *  - receiver === the configured payment address (native value or, when
 *    PURCHASE_PAYMENT_TOKEN is set, an ERC-20 Transfer log from the payer
 *    to the receiver whose value covers the order price);
 *  - the payment block was mined at/after the order was created
 *    (an old transaction can never activate a later order);
 *  - UNIQUE (chain_id, tx_hash) makes every on-chain payment usable
 *    exactly once across the whole system.
 */
import { ConductService } from './conduct.js'
import { Router } from 'express'
import { limiter, routeLimit } from './rate-limit-store.js'
import crypto from 'node:crypto'
import { invoicePdf } from './invoice-pdf.js'
import { ChallengeService, normalizeRules } from './evaluation.js'
import { recognizeCommissionTx, attributeAtFirstOrder } from './partners.js'
import { createRpcVerifier, DEPAY_BLOCKCHAINS, SOLANA_CHAIN_ID, blockchainOf, isEvmChain, normalizeTxId, explorerAddressUrlFor, explorerTokenUrlFor, chainNameOf } from './payment-verification.js'
import { createSolanaVerifier } from './solana-verification.js'
import { evaluateCoupon, applyCoupon, isCouponCode, normalizeCode } from './coupons.js'
import { labOf, labReserveTx, labQuoteCheck } from './labs.js'
import { publicPlanRules } from './plan-rules.js'
export { publicPlanRules } from './plan-rules.js'
import { derivePaymentStatus } from './payment-status.js'
import { settleVerifiedPayment, orderLedger, paymentMethodSettings, usdToMicros, microsToUnits, formatMicros, formatUsd, formatUnits, orderTotals, PROVISION_REVIEW_CODES } from './payment-ledger.js'

/* Wallet AUTHENTICATION is Arbitrum One only (server.js AUTH_CHAINS). PAYMENT
   is independent of the auth chain: every chain configured below is offered
   through DePay (with DePay's token conversion) and verified on its own chain. */

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const csv = v => String(v || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean)
const isProd = () => process.env.NODE_ENV === 'production'
const parseJson = (raw, name) => {
  if (!raw) return null
  try { return JSON.parse(raw) } catch { console.error(`[purchases] ${name} is not valid JSON — ignored`); return null }
}
const minConfirmationsDefault = () =>
  process.env.PURCHASE_PAYMENT_MIN_CONFIRMATIONS !== undefined && process.env.PURCHASE_PAYMENT_MIN_CONFIRMATIONS !== ''
    ? Number(process.env.PURCHASE_PAYMENT_MIN_CONFIRMATIONS) || 0
    : (isProd() ? 12 : 0)

/**
 * Accepted payment chains. Each entry names where the merchant SETTLES:
 * { blockchain | chainId, token (settlement token / SPL mint), receiver,
 *   tokenDecimals?, routers?, minConfirmations? } — public values, from
 * PURCHASE_PAYMENT_CHAINS (JSON). Dedicated RPC endpoints (secrets) come from
 * PURCHASE_RPC_URLS (JSON keyed by chain id or DePay blockchain name).
 * Without PURCHASE_PAYMENT_CHAINS the legacy single-chain variables
 * (PURCHASE_PAYMENT_RECEIVER / _CHAIN / _TOKEN / _DECIMALS,
 * PURCHASE_RPC_URL, PURCHASE_ROUTER_ADDRESSES) define one chain.
 */
export function paymentChains() {
  const rpcs = parseJson(process.env.PURCHASE_RPC_URLS, 'PURCHASE_RPC_URLS') || {}
  const list = parseJson(process.env.PURCHASE_PAYMENT_CHAINS, 'PURCHASE_PAYMENT_CHAINS')
  const out = []
  if (Array.isArray(list)) {
    for (const c of list) {
      const chainId = Number(c?.chainId ?? DEPAY_BLOCKCHAINS[String(c?.blockchain || '').toLowerCase()])
      const solana = chainId === SOLANA_CHAIN_ID
      if (!isEvmChain(chainId) && !solana) { console.error(`[purchases] unsupported payment chain ${c?.chainId ?? c?.blockchain} — ignored`); continue }
      out.push({
        chainId, blockchain: blockchainOf(chainId), solana,
        /* EVM addresses are case-insensitive; Solana base58 keys are not */
        receiver: c.receiver ? (solana ? String(c.receiver) : String(c.receiver).toLowerCase()) : null,
        token: c.token ? (solana ? String(c.token) : String(c.token).toLowerCase()) : null,
        tokenDecimals: c.tokenDecimals == null || c.tokenDecimals === '' ? null : Number(c.tokenDecimals),
        /* optional public display symbol of the settlement token (e.g. "USDC");
           never used for verification, which checks the contract/mint itself */
        tokenSymbol: typeof c.tokenSymbol === 'string' && /^[A-Za-z0-9.]{1,12}$/.test(c.tokenSymbol) ? c.tokenSymbol : null,
        routers: (Array.isArray(c.routers) ? c.routers : csv(c.routers)).map(r => String(r).toLowerCase()),
        minConfirmations: c.minConfirmations == null ? minConfirmationsDefault() : Number(c.minConfirmations) || 0,
        rpcUrl: rpcs[chainId] || rpcs[blockchainOf(chainId)] || null,
        /* Openfund Pay watcher (public values): first block to scan on first
           start (EVM), and the treasury's SPL token account (Solana) */
        watchFromBlock: Number.isSafeInteger(Number(c.watchFromBlock)) && Number(c.watchFromBlock) > 0 ? Number(c.watchFromBlock) : null,
        receiverTokenAccount: solana && typeof c.receiverTokenAccount === 'string' && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(c.receiverTokenAccount) ? c.receiverTokenAccount : null,
      })
    }
    return out
  }
  const token = (process.env.PURCHASE_PAYMENT_TOKEN || '').toLowerCase() || null
  const chainId = Number(process.env.PURCHASE_PAYMENT_CHAIN || 42161)
  return [{
    chainId, blockchain: blockchainOf(chainId), solana: false,
    receiver: (process.env.PURCHASE_PAYMENT_RECEIVER || '').toLowerCase() || null,
    token,
    /* when unset the token's decimals are read from the contract; when set
       they must MATCH the contract (a mismatch fails closed) */
    tokenDecimals: process.env.PURCHASE_PAYMENT_DECIMALS === undefined || process.env.PURCHASE_PAYMENT_DECIMALS === ''
      ? null : Number(process.env.PURCHASE_PAYMENT_DECIMALS),
    tokenSymbol: null,
    routers: csv(process.env.PURCHASE_ROUTER_ADDRESSES),
    minConfirmations: minConfirmationsDefault(),
    rpcUrl: process.env.PURCHASE_RPC_URL || rpcs[chainId] || null,
  }]
}

/** one chain is usable when its settlement destination is complete and safe */
export const chainReady = c => {
  if (!c || !c.receiver || !(isEvmChain(c.chainId) || c.solana)) return false
  if (c.solana) return !!(c.token && (c.rpcUrl || !isProd()))
  if (isProd()) return !!(c.token && c.rpcUrl)
  return true
}

/**
 * Operator diagnostics: why each configured settlement chain is (not) usable
 * and what else blocks DePay. Names and missing-field labels only — never a
 * secret value (RPC URLs and keys are reported as present/absent).
 */
export function paymentReadinessReport(env = process.env, { methods = null } = {}) {
  const problems = []
  const depayNewPayments = methods?.depay?.enabled ?? env.PAYMENT_DEPAY_NEW_PAYMENTS === 'true'
  const multiRpcLabel = env.PURCHASE_PAYMENT_CHAINS ? 'rpc (PURCHASE_RPC_URLS)' : 'rpc (PURCHASE_RPC_URL)'
  const chains = paymentChains().map(c => {
    const missing = []
    if (!c.receiver) missing.push('receiver')
    if (!c.token && (isProd() || c.solana)) missing.push('token')
    if (!c.rpcUrl && isProd()) missing.push(multiRpcLabel)
    const warnings = []
    if (depayNewPayments && !c.solana && c.token && !c.routers.length) warnings.push('no DePay router configured: DePay router/swap payments will be rejected (unapproved_contract)')
    return { blockchain: c.blockchain || String(c.chainId), ready: chainReady(c), missing, warnings }
  })
  const multi = Array.isArray(parseJson(env.PURCHASE_PAYMENT_CHAINS, 'PURCHASE_PAYMENT_CHAINS'))
  if (env.PURCHASE_PAYMENT_CHAINS && !multi) problems.push('PURCHASE_PAYMENT_CHAINS is set but is not a JSON array')
  if (env.PURCHASE_RPC_URLS && !parseJson(env.PURCHASE_RPC_URLS, 'PURCHASE_RPC_URLS')) problems.push('PURCHASE_RPC_URLS is set but is not a JSON object')
  if (multi && (env.PURCHASE_PAYMENT_DECIMALS || env.PURCHASE_PAYMENT_TOKEN || env.PURCHASE_PAYMENT_RECEIVER))
    problems.push('legacy PURCHASE_PAYMENT_RECEIVER/_TOKEN/_DECIMALS are ignored because PURCHASE_PAYMENT_CHAINS is set')
  if (!multi && env.PURCHASE_PAYMENT_DECIMALS && env.PURCHASE_PAYMENT_TOKEN)
    problems.push('PURCHASE_PAYMENT_DECIMALS must equal the token contract decimals (USDC = 6); a mismatch rejects every payment')
  const verifyKey = !!pem(env.DEPAY_VERIFY_PUBLIC_KEY || env.DEPAY_CALLBACK_PUBLIC_KEY), configKey = !!pem(env.DEPAY_CONFIG_PRIVATE_KEY)
  if (depayNewPayments && !verifyKey) problems.push('DEPAY_VERIFY_PUBLIC_KEY missing: DePay configuration/callback/events endpoints stay 404')
  if (depayNewPayments && !configKey) problems.push('DEPAY_CONFIG_PRIVATE_KEY missing: the DePay dynamic configuration endpoint stays 404')
  const ready = chains.some(c => c.ready)
  if (!ready) problems.push('no settlement chain is complete: purchases are disabled and every DePay endpoint answers 404')
  return { paymentsEnabled: ready, depayNewPayments, depayEndpoints: ready && verifyKey, depayConfiguration: ready && verifyKey && configKey,
    legacyDepay: { verificationKeyPresent: verifyKey, configurationKeyPresent: configKey }, chains, problems }
}

/** legacy single-chain view (first configured chain) + the full chain list */
export const cfg = () => {
  const chains = paymentChains()
  const primary = chains.find(chainReady) || chains[0] || {}
  return {
    ...primary,
    chains,
    readyChains: chains.filter(chainReady),
    /* late-payment grace: a transaction mined within this many minutes
       after order expiry still pays the order (money received is never
       silently dropped; outside the window → manual reconciliation) */
    lateGraceMinutes: Number(process.env.PURCHASE_LATE_GRACE_MINUTES ?? 60) || 0,
    /* native value is never converted to USD: only non-production test
       chains without an approved token may use it */
    allowNative: !isProd() && !primary.token,
  }
}
export const monitoredPaymentChains = () => paymentChains().filter(c =>
  chainReady(c) && c.token && c.rpcUrl && (!c.solana || c.receiverTokenAccount))

export const chainConfig = chainId => paymentChains().find(c => c.chainId === Number(chainId) && chainReady(c)) || null

/** payments are offered when at least one chain is completely configured;
 *  with an argument, reports whether that one chain configuration is usable */
export function paymentsReady(c = null) {
  return c ? chainReady(c) : paymentChains().some(chainReady)
}

const fail = (status, error) => {
  const e = new Error(error)
  e.status = status
  return e
}
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res)).catch(next)
/* customer timeline detail: amounts, chain and transaction only — never operator notes */
const publicEventDetail = d => {
  if (!d || typeof d !== 'object') return {}
  const out = {}
  for (const k of ['usd', 'chainId', 'txHash', 'received', 'remaining', 'reason', 'confirmations', 'code']) if (d[k] != null) out[k] = d[k]
  return out
}

/* ---------- provisioning: one transaction, exactly once ---------- */
export async function confirmPurchase(pool, args) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await confirmPurchaseTx(client, args)
    await client.query('COMMIT')
    return result
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {})
    throw e
  } finally {
    client.release()
  }
}

/**
 * The provisioning transaction body (caller owns BEGIN/COMMIT). One commit
 * moves the order awaiting → paid → provisioned (lifecycle trigger), writes
 * the payment (absent for a zero-payment coupon order), the challenge, the
 * invoice, the coupon consumption and the commission decision — or nothing.
 * `evidence` is null only for zero-payment orders (payment_required=false).
 */
export async function confirmPurchaseTx(client, { orderId, userId, evidence, source }) {
  {
    await client.query(`SELECT set_config('openfund.actor', $1, true), set_config('openfund.reason', $2, true)`,
      [`system:${source}`, evidence?.txHash ? `payment:${evidence.chainId}:${evidence.txHash}` : source])
    const order = (await client.query('SELECT * FROM purchase_orders WHERE id=$1 FOR UPDATE', [orderId])).rows[0]
    if (!order || order.user_id !== userId) throw fail(404, 'order_not_found')
    if (order.status === 'paid') {
      /* idempotent replay: return the already-provisioned result */
      const payment = (await client.query('SELECT id, tx_hash FROM payments WHERE purchase_order_id=$1', [orderId])).rows[0]
      const invoice = (await client.query('SELECT id, number FROM invoices WHERE purchase_order_id=$1', [orderId])).rows[0]
      const challenge = (await client.query('SELECT id FROM openfund_challenges WHERE purchase_order_id=$1', [orderId])).rows[0]
      return { replayed: true, orderId, paymentId: payment?.id, invoiceId: invoice?.id, invoiceNumber: invoice?.number, challengeId: challenge?.id }
    }
    if (order.status !== 'pending' && order.status !== 'expired') throw fail(409, 'order_not_pending')
    const zeroPayment = order.payment_required === false
    if (zeroPayment !== !evidence) throw fail(409, zeroPayment ? 'zero_payment_order' : 'payment_evidence_required')
    if (zeroPayment && order.status !== 'pending') throw fail(409, 'order_not_pending')
    /* late-payment policy: an expired order still accepts an on-chain
       payment whose block was mined within the grace window AFTER
       expiry — money received is never silently dropped. Outside the
       window → explicit 409 for manual reconciliation (refund path). */
    if (!zeroPayment && (order.status === 'expired' || (order.expires_at && order.expires_at < new Date()))) {
      const graceMs = cfg().lateGraceMinutes * 60_000
      const minedAt = evidence.blockTimestamp ? new Date(evidence.blockTimestamp).getTime() : NaN
      if (!Number.isFinite(minedAt) || minedAt > new Date(order.expires_at).getTime() + graceMs)
        throw fail(409, 'order_expired')
    }

    let payment = null
    if (!zeroPayment) {
    const dup = (await client.query('SELECT purchase_order_id FROM payments WHERE chain_id=$1 AND tx_hash=$2', [evidence.chainId, evidence.txHash])).rows[0]
    if (dup && dup.purchase_order_id !== orderId) throw fail(409, 'tx_already_used')

    payment = (await client.query(
      /* settlement (verified on-chain: chain, token, receiver, amount in base
         units) is kept apart from what DePay reported about the payer's side
         (source token/amount — unverified, accounting reference only) */
      `INSERT INTO payments (purchase_order_id, user_id, tx_hash, chain_id, blockchain, block_number, from_address, to_address, amount, token_address,
                             source_token, source_amount, status, verification)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'confirmed',$13) RETURNING id`,
      [orderId, userId, evidence.txHash, evidence.chainId, evidence.blockchain ?? null, evidence.blockNumber ?? null,
        evidence.fromAddress, evidence.toAddress ?? null, evidence.amount ?? null,
        evidence.tokenAddress ?? null, evidence.reported?.sentToken ?? null, evidence.reported?.sentAmount ?? null,
        JSON.stringify({ ...evidence, source })])).rows[0]
    }

    const provisioned = await provisionOrderTx(client, { order, userId, paymentId: payment?.id ?? null, payerAddress: evidence?.fromAddress ?? null, source })
    return { replayed: false, orderId, paymentId: payment?.id ?? null, ...provisioned }
  }
}


/**
 * Provisioning step shared by every settlement path (legacy single
 * payment, zero-payment coupon, and the Openfund Pay ledger once an order's
 * allocations reach its total). Caller owns the transaction and holds the
 * order row lock. Moves the order to paid → provisioned (lifecycle trigger),
 * then writes the challenge, the invoice and the commission decision.
 */
export async function provisionOrderTx(client, { order, userId = order.user_id, paymentId = null, payerAddress = null, source }) {
    const orderId = order.id
    const zeroPayment = order.payment_required === false
    const { rows: [paid] } = await client.query(
      `UPDATE purchase_orders SET status='paid', paid_at=now() WHERE id=$1 AND status IN ('pending','expired') RETURNING paid_at`,
      [orderId])
    if (!paid) throw fail(409, 'order_not_pending')

    // Older orders have no historical terms to recover. Keep their original
    // provisioning policy while using the immutable rules for new orders.
    let purchasedRules = order.purchased_rules
    if (!purchasedRules) {
      const plan = (await client.query(
        'SELECT configuration FROM challenge_plans WHERE id=$1', [order.challenge_plan_id])).rows[0]
      purchasedRules = normalizeRules(plan?.configuration ?? {}, { dailyLossVariant: order.daily_loss_variant || 'default' })
    }

    const { rows: [controlled] } = order.coupon_id ? await client.query(
      'SELECT * FROM controlled_challenge_coupons WHERE coupon_id=$1', [order.coupon_id]) : { rows: [] }
    if (controlled && (!zeroPayment || order.payment_method !== 'internal_coupon' ||
        controlled.user_id !== order.user_id || controlled.challenge_plan_id !== order.challenge_plan_id))
      throw fail(409, 'controlled_order_invalid')
    /* an operator, tournament or migration entitlement (entitlements.js):
       redeemed only as the zero-payment internal coupon it was issued as */
    const entitlement = await entitlementForOrderTx(client, order)
    if (entitlement && (controlled || !zeroPayment || order.payment_method !== 'internal_coupon')) throw fail(409, 'entitlement_order_invalid')
    /* a migration pass (ADR 0051): the order paid the normal price; the
       pass is consumed here, once, and the challenge starts funded */
    let migrationPass = null
    if (order.migration_pass_id) {
      if (controlled || entitlement || order.coupon_id) throw fail(409, 'migration_order_invalid')
      const { rows: [p] } = await client.query('SELECT * FROM migration_passes WHERE id=$1 FOR UPDATE', [order.migration_pass_id])
      const { rows: [planRow] } = await client.query('SELECT slug FROM challenge_plans WHERE id=$1', [order.challenge_plan_id])
      if (!p || p.user_id !== order.user_id || p.status !== 'issued' || !p.plans.includes(planRow?.slug) || Number(order.account_size_usd) > Number(p.max_size_usd))
        throw fail(409, 'migration_pass_invalid')
      await client.query(`UPDATE migration_passes SET status='redeemed', redeemed_at=now(), purchase_order_id=$2 WHERE id=$1`, [p.id, orderId])
      migrationPass = p
    }
    /* Brand Ambassador commission: recognized in THIS transaction, so it
       exists exactly when the payment is confirmed. Idempotent (UNIQUE
       indexes); an unexpected error is isolated by a savepoint and audited
       for reconciliation instead of blocking the customer's provisioning. */
    if (!controlled) {
      await client.query('SAVEPOINT ambassador_commission')
      try {
        /* a zero-payment order has no confirmed payment, so it earns no
           commission (recognizeCommissionTx records 'zero_amount') */
        await recognizeCommissionTx(client, { orderId, userId, paymentId, payerAddress })
        await client.query('RELEASE SAVEPOINT ambassador_commission')
      } catch (e) {
        await client.query('ROLLBACK TO SAVEPOINT ambassador_commission')
        await client.query(`INSERT INTO financial_audit_log (actor, action, entity, entity_id, after) VALUES ('system','commission_recognition_error','purchase_order',$1,$2)`,
          [orderId, JSON.stringify({ error: String(e.message).slice(0, 200) })])
      }
    }

    let rules = controlledRules(purchasedRules, controlled)
    const fundedStart = entitlement?.start_stage === 0 || !!migrationPass
    if (fundedStart) rules = fundedEntitlementSnapshot(rules, { orderCreatedAt: order.created_at })
    if (rules.fpParityVersion >= 1 && !controlled && (fundedStart || rules.model === 'instant')) {
      const { rows: [ib] } = paymentId ? await client.query(
        `SELECT q.id AS evidence_id, q.ambassador_user_id FROM referral_commissions q
           JOIN ambassador_profiles p ON p.user_id=q.ambassador_user_id AND p.status='active'
          WHERE q.purchase_order_id=$1 AND q.referred_user_id=$2 AND q.entry_type='earned' AND q.payment_id=$3`,
        [orderId, userId, paymentId]) : { rows: [] }
      rules = { ...rules, fundedIb: ib ?? null }
    }

    const challenge = (await client.query(
      `INSERT INTO openfund_challenges (user_id, challenge_plan_id, status, account_size_usd, purchase_order_id, rules_snapshot, stage)
       VALUES ($1,$2,'created',$3,$4,$5,$6) RETURNING *`,
      [userId, order.challenge_plan_id, order.account_size_usd, orderId,
        /* D7: the purchased daily-loss variant is frozen with the rules */
        JSON.stringify(rules), controlled?.profile === 'instant' || fundedStart ? 0 : 1])).rows[0]

    /* provision the challenge trading account (challenge_funding ledger
       event, immutable provisioning event, frozen rules snapshot) —
       the user starts the evaluation via POST /challenges/:id/start */
    const challenges = new ChallengeService(client)
    await challenges.provisionTx(client, challenge)

    if (controlled?.profile === 'instant') await challenges.startTx(client, challenge)
    if (migrationPass) {
      await ChallengeService.event(client, challenge.id, 'migration_pass_redeemed', { passId: migrationPass.id, requestId: migrationPass.request_id })
      await client.query(`INSERT INTO migration_events (request_id, actor, action, detail) VALUES ($1,$2,'pass_redeemed',$3)`,
        [migrationPass.request_id, `user:${order.user_id}`, JSON.stringify({ orderId, challengeId: challenge.id })])
      if (!rules.fundedPayoutVersion) await challenges.startTx(client, challenge)
    }
    if (entitlement) {
      await ChallengeService.event(client, challenge.id, 'entitlement_redeemed',
        { entitlementId: entitlement.id, source: entitlement.source, reference: entitlement.reference, startStage: entitlement.start_stage })
      /* a funded account without the reward-cycle policy starts at once, as
         the reward review does for older snapshots; a funded-v1 account waits
         for the trader's one-time reward-cycle choice */
      if (fundedStart && !rules.fundedPayoutVersion) await challenges.startTx(client, challenge)
    }

    const invoice = (await client.query(
      `INSERT INTO invoices (purchase_order_id, user_id, number, total_usd)
       VALUES ($1,$2,'OF-' || to_char(now(),'YYYY') || '-' || lpad(nextval('invoice_number_seq')::text,6,'0'),$3) RETURNING id, number`,
      [orderId, userId, order.price_usd])).rows[0]

    /* informational only: the savepoint keeps a failure from aborting the
       provisioning transaction (a swallowed error would turn COMMIT into ROLLBACK) */
    await client.query('SAVEPOINT provisioned_event')
    await client.query(
      `INSERT INTO trading_events (account_id, kind, detail) SELECT id,'challenge_provisioned',$2 FROM demo_accounts WHERE user_id=$1 AND account_type='free_demo'`,
      [userId, JSON.stringify({ challengeId: challenge.id, orderId, source })])
      .then(() => client.query('RELEASE SAVEPOINT provisioned_event'))
      .catch(async error => {
        console.error('[purchases] provisioned event not recorded', error.message)
        await client.query('ROLLBACK TO SAVEPOINT provisioned_event')
      })

    return { invoiceId: invoice.id, invoiceNumber: invoice.number, challengeId: challenge.id, zeroPayment }
}

/* ---------- payment attempts, classification and recovery ---------- */
const RETRYABLE = new Set(['tx_pending', 'tx_not_final', 'rpc_unavailable', 'tx_reorged', 'provisioning_retry'])
const CLASSIFY = {
  memo_missing: 'other', order_already_paid: 'duplicate',
  insufficient_amount: 'underpayment', wrong_token: 'wrong_token', wrong_receiver: 'wrong_receiver',
  wrong_sender: 'wrong_sender', tx_not_successful: 'reverted', order_expired: 'late',
  tx_already_used: 'duplicate', native_payment_unsupported: 'wrong_token', unapproved_contract: 'wrong_receiver',
  unsupported_chain: 'wrong_token', tx_too_old: 'other', transfer_not_from_payer: 'wrong_sender',
  coupon_unavailable: 'late', dust: 'other',
  attested_payer_unbound: 'payer_review',
}
/* outcomes a human must look at (money may have moved, or may need returning) */
const NEEDS_REVIEW = new Set(['underpayment', 'wrong_token', 'wrong_receiver', 'late', 'duplicate', 'overpayment', 'payer_review'])

/* one verifier per network family, each with the chain's dedicated RPC */
let defaultVerifier = null
export function defaultPaymentVerifier() {
  if (defaultVerifier) return defaultVerifier
  const chains = paymentChains()
  const rpcUrls = Object.fromEntries(chains.filter(c => c.rpcUrl && !c.solana).map(c => [c.chainId, c.rpcUrl]))
  const evm = createRpcVerifier({ rpcUrl: process.env.PURCHASE_RPC_URL || null, rpcUrls })
  const sol = chains.find(c => c.solana)
  const solana = createSolanaVerifier({ rpcUrl: sol?.rpcUrl || null })
  return (defaultVerifier = (txId, expect) => (expect.chainId === SOLANA_CHAIN_ID ? solana : evm)(txId, expect))
}

async function startAttempt(pool, { orderId, userId, chainId, txHash, attested = false, reported = null }) {
  const { rows: [a] } = await pool.query(
    `INSERT INTO payment_attempts (purchase_order_id, user_id, chain_id, tx_hash, attested, reported, retryable)
     VALUES ($1,$2,$3,$4,$5,$6,true)
     ON CONFLICT (purchase_order_id, chain_id, tx_hash)
     DO UPDATE SET attempts = payment_attempts.attempts + 1, last_attempt_at = now(),
                   retryable = payment_attempts.status='pending' OR payment_attempts.retryable,
                   attested = payment_attempts.attested OR EXCLUDED.attested,
                   reported = coalesce(payment_attempts.reported, EXCLUDED.reported)
       WHERE payment_attempts.status <> 'confirmed'
     RETURNING id`, [orderId, userId, chainId, txHash, attested, reported && JSON.stringify(reported)])
  return a?.id ?? null
}
async function finishAttempt(pool, id, { status, code = null, retryable = false, classification = null, detail = {}, reviewRequired = false }) {
  if (!id) return false
  const changed = await pool.query(
    `UPDATE payment_attempts SET status=$2, error_code=$3, retryable=$4, classification=$5, detail=$6,
            last_attempt_at=now(),
            review_status = CASE WHEN review_status='none' AND $7 THEN 'open' ELSE review_status END
      WHERE id=$1 AND status <> 'confirmed' AND (status <> 'rejected' OR $2 <> 'pending')`,
    [id, status, code, retryable, classification, JSON.stringify(detail), reviewRequired || (classification ? NEEDS_REVIEW.has(classification) : false)])
  return changed.rowCount > 0
}

/**
 * Verify a payment for an order on ITS chain and provision exactly once.
 * Shared by the customer route, DePay callbacks/events, the recovery sweep
 * and operator re-verify. The chain verifier is authoritative; the frontend
 * never confirms payment.
 *  - chainId: the chain the payment was made on (default: primary chain);
 *  - attested: DePay signed a delivery binding this transaction to this
 *    order id, so the payer may use any wallet (requireSender off); a
 *    customer-submitted hash must come from the customer's own wallet;
 *  - reported: DePay's reported source token/amount/sender — recorded for
 *    settlement accounting, never trusted for the verdict.
 */
export async function verifyAndConfirm({ pool, verifier, order, userId, walletAddress, txHash, source, chainId = null, attested = false, reported = null, matchMethod = null, operator = null }) {
  const c = chainConfig(chainId ?? cfg().chainId)
  if (!c) throw Object.assign(fail(400, 'unsupported_chain'), { isPaymentError: true })
  const txId = normalizeTxId(c.chainId, txHash)
  if (!txId) throw fail(400, 'invalid_request')
  const attemptId = await startAttempt(pool, { orderId: order.id, userId, chainId: c.chainId, txHash: txId, attested, reported })
  /* A customer-submitted Solana payment (manual checkout) can not be bound to
     the customer's EVM sign-in wallet; it is bound to the order by the order
     id in an SPL Memo instead (solana-verification.js). EVM manual payments
     keep the strict rule: signed by the customer's own wallet. An operator
     association (documented proof, Backstage owner gate) lifts the sender
     rule but never the token/receiver/finality checks. */
  const vouched = attested || !!operator
  const manualSolana = c.solana && !vouched
  try {
    const verdict = await verifier(txId, {
      chainId: c.chainId, receiver: c.receiver, token: c.token, tokenDecimals: c.tokenDecimals,
      priceUsd: String(order.price_usd), routers: c.routers, allowNative: !isProd() && !c.token && !c.solana,
      from: walletAddress, requireSender: !vouched && !manualSolana, memo: manualSolana ? String(order.id) : null,
      /* the paying account DePay reported in its signed delivery (may be a
         smart-contract wallet); only used for attested payments */
      attestedSender: attested && !c.solana ? reported?.sender || null : null,
      notBefore: new Date(order.created_at).getTime() - 5 * 60_000,
      minConfirmations: c.minConfirmations,
      /* Openfund Pay: a verified amount below the order total is recorded as
         a partial payment (payment-ledger.js), never silently rejected */
      allowPartial: true,
    })
    /* OF-2026-11-05 (security audit 2026-11): a provider attestation binds a
       transaction to an order only as far as the provider's own checks go,
       and those are not documented. An attested payment signed by a wallet
       other than the order owner's is therefore NOT provisioned
       automatically: the verified evidence stays on the attempt for operator
       review, and an operator association (documented proof) settles it.
       DEPAY_ATTESTED_ANY_PAYER=true restores provider-trusted settlement
       (gift / any-wallet payments) as an explicit, documented owner decision. */
    if (attested && !operator && process.env.DEPAY_ATTESTED_ANY_PAYER !== 'true') {
      const owner = walletAddress || (await pool.query('SELECT wallet_address FROM openfund_users WHERE id=$1', [userId])).rows[0]?.wallet_address
      if (!owner || String(verdict.fromAddress || '').toLowerCase() !== String(owner).toLowerCase())
        throw Object.assign(fail(409, 'attested_payer_unbound'), { isPaymentError: true, retryable: false, detail: { payer: verdict.fromAddress, route: verdict.route } })
    }
    /* decimals of record: the verifier's on-chain reading, else the
       configured settlement token's (native test coins: 18) */
    const tokenDecimals = verdict.tokenDecimals ?? c.tokenDecimals ?? (verdict.tokenAddress ? null : 18)
    if (tokenDecimals == null) throw Object.assign(new Error('payment_misconfigured'), { status: 503, retryable: false, detail: 'token_decimals_unknown' })
    const evidence = { ...verdict, tokenDecimals, blockchain: c.blockchain, reported: reported || undefined }
    let result
    try {
      result = await settleVerifiedPayment(pool, {
        orderId: order.id, userId, evidence, source,
        matchMethod: matchMethod || (operator ? 'operator' : attested ? 'depay_attested' : manualSolana ? 'memo' : 'customer'),
        actor: operator || null, lateGraceMinutes: cfg().lateGraceMinutes,
        provision: (client, args) => provisionOrderTx(client, { ...args, userId }),
        // Commit the successful attempt with the allocation, even if the worker dies immediately after COMMIT.
        beforeCommit: async (client, result) => {
          if (['order_expired', 'coupon_unavailable', 'dust', ...PROVISION_REVIEW_CODES].includes(result.outcome)) return
          const over = result.excessUsd && result.excessUsd !== '0'
          await finishAttempt(client, attemptId, {
            status: 'confirmed',
            classification: result.outcome === 'excess_only' ? 'duplicate' : over ? 'overpayment' : result.outcome === 'partially_paid' ? 'partial' : null,
            detail: { route: evidence.route, amount: evidence.amount, confirmations: evidence.confirmations, outcome: result.outcome,
              receivedUsd: result.receivedUsd, remainingUsd: result.remainingUsd, excessUsd: result.excessUsd, source },
          })
        },
      })
    } catch (e) {
      /* The payment is proven on-chain but recording/provisioning failed for
         an unexpected (non-business) reason, e.g. a database timeout. Nothing
         was committed, so the attempt stays retryable: the recovery sweep
         re-runs it and the customer never pays twice. */
      if (e.status) throw e
      /* two orders raced for the same transaction: the UNIQUE (chain_id,
         tx_hash) indexes let exactly one of them commit */
      if (e.code === '23505' && /payment/.test(String(e.constraint || e.table || e.detail || ''))) throw fail(409, 'tx_already_used')
      throw Object.assign(new Error('provisioning_retry'), { status: 503, retryable: true, detail: String(e?.message || e).slice(0, 200) })
    }
    /* evidence recorded for review (late, coupon exhausted, dust): the
       transaction is in the ledger; report it as a reviewable rejection */
    if (['order_expired', 'coupon_unavailable', 'dust', ...PROVISION_REVIEW_CODES].includes(result.outcome))
      throw Object.assign(fail(409, result.outcome), { ledger: result })
    return result
  } catch (e) {
    const code = e.message
    const retryable = !!e.retryable || RETRYABLE.has(code)
    const applied = await finishAttempt(pool, attemptId, {
      status: retryable ? 'pending' : 'rejected', code, retryable,
      classification: retryable ? null : (CLASSIFY[code] || 'other'),
      reviewRequired: PROVISION_REVIEW_CODES.includes(code),
      detail: { source, ...(e.received ? { received: e.received } : {}), ...(e.confirmations != null ? { confirmations: e.confirmations, required: e.required } : {}), ...(e.detail ? { detail: e.detail } : {}) },
    }).catch(() => null)
    if (applied === false) throw fail(409, 'verification_superseded')
    throw e
  }
}

/**
 * DePay server callback → a HINT, never a confirmation.
 * The callback is verified against the operator-configured DePay public key
 * (RSA-PSS, SHA-256 over the raw body, x-signature, base64url) and only
 * registers the reported transaction as a retryable attempt for the order
 * named in the signed payload. The chain verifier then proves the payment;
 * nothing in the callback body (amount, token, receiver, success) is trusted.
 */
export function verifyDepaySignature(rawBody, signature, publicKeyPem) {
  /* DePay signs with RSA-PSS / SHA-256 / MGF1-SHA-256, salt length 64,
     base64url (https://depay.com/docs/payments/integrate/button/). The
     salt length is recovered from the signature (DePay's own reference
     verifiers accept any salt length); the key and digest are fixed. */
  if (!rawBody || !signature || !publicKeyPem) return false
  try {
    return crypto.verify('sha256', rawBody, { key: publicKeyPem, padding: crypto.constants.RSA_PKCS1_PSS_PADDING, saltLength: crypto.constants.RSA_PSS_SALTLEN_AUTO },
      Buffer.from(String(signature), 'base64url'))
  } catch { return false }
}
/** the DePay "Verify" public key (DEPAY_VERIFY_PUBLIC_KEY; the older name
 *  DEPAY_CALLBACK_PUBLIC_KEY is still read for compatibility) */
export const depayVerifyKey = () => pem(process.env.DEPAY_VERIFY_PUBLIC_KEY || process.env.DEPAY_CALLBACK_PUBLIC_KEY || '')
const lower = v => String(v || '').toLowerCase()
const chainOfDelivery = body => DEPAY_BLOCKCHAINS[lower(body?.blockchain)] ?? null

/** Compare a signed DePay delivery with the server configuration. The body is
 *  never trusted for payment; a mismatch is recorded for review. The reported
 *  token is NOT compared: with DePay's conversion it may be the payer's
 *  source token, while the verifier checks the settlement token on-chain. */
export function depayBodyMismatch(body) {
  const chainId = chainOfDelivery(body)
  const c = chainId == null ? null : chainConfig(chainId)
  if (!c) return 'unsupported_chain'
  const rec = c.solana ? String(body?.receiver || '') : lower(body?.receiver)
  if (body?.receiver && rec !== c.receiver) return 'wrong_receiver'
  return null
}

/** append-only record of a signed DePay callback/event (retries dedupe on
 *  the exact body hash); returns false when this delivery was seen before */
export async function recordDepayDelivery(pool, { kind, rawBody, body, orderId = null, outcome }) {
  const solana = lower(body?.blockchain) === 'solana'
  const keep = v => (solana ? String(v || '') : lower(v))
  const { rowCount } = await pool.query(
    `INSERT INTO depay_events (kind, status, body_sha256, blockchain, tx_hash, sender, receiver, token, amount, purchase_order_id, outcome, payload)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) ON CONFLICT (body_sha256) DO NOTHING`,
    [kind, kind === 'event' ? String(body?.status || '').slice(0, 20) || null : null,
      crypto.createHash('sha256').update(rawBody).digest('hex'),
      lower(body?.blockchain).slice(0, 30) || null, keep(body?.transaction).slice(0, 100) || null,
      keep(body?.sender).slice(0, 60) || null, keep(body?.receiver).slice(0, 60) || null,
      keep(body?.token).slice(0, 60) || null, String(body?.amount ?? '').slice(0, 60) || null,
      orderId, outcome, JSON.stringify(body ?? {})])
  return rowCount === 1
}

/**
 * Register a DePay-reported transaction for verification. The order is
 * identified ONLY by the order id in the signed payload (which originated in
 * our signed configuration) — never by the paying wallet, which may be any
 * wallet on any supported chain.
 */
export async function recordPaymentHint(pool, body) {
  const chainId = chainOfDelivery(body)
  const c = chainId == null ? null : chainConfig(chainId)
  if (!c) return { recorded: false, reason: 'unsupported_chain' }
  const tx = normalizeTxId(c.chainId, body?.transaction)
  if (!tx) return { recorded: false, reason: 'invalid_payload' }
  const wanted = body?.payload?.orderId
  if (!uuid.test(String(wanted || ''))) return { recorded: false, reason: 'missing_order_id' }
  const order = (await pool.query(
    `SELECT id, user_id FROM purchase_orders WHERE id=$1 AND status IN ('pending','expired') AND payment_required
        AND created_at > now() - interval '24 hours'`, [wanted])).rows[0]
  if (!order) return { recorded: false, reason: 'no_open_order' }
  const keep = v => (c.solana ? String(v || '') : lower(v))
  /* DePay's `token`/`amount` describe what the receiver GETS (settlement);
     the payer's source token/amount arrive only in `sent_token`/`sent_amount`
     ("Include sent token information" in the DePay integration) */
  const reported = { blockchain: c.blockchain, sender: keep(body?.sender) || null, token: keep(body?.token) || null,
    amount: body?.amount == null ? null : String(body.amount).slice(0, 60), receiver: keep(body?.receiver) || null,
    sentToken: keep(body?.sent_token) || null, sentAmount: body?.sent_amount == null ? null : String(body.sent_amount).slice(0, 60) }
  await pool.query(
    `INSERT INTO payment_attempts (purchase_order_id, user_id, chain_id, tx_hash, status, retryable, attested, reported, detail)
     VALUES ($1,$2,$3,$4,'pending',true,true,$5,$6) ON CONFLICT (purchase_order_id, chain_id, tx_hash) DO NOTHING`,
    [order.id, order.user_id, c.chainId, tx, JSON.stringify(reported), JSON.stringify({ source: body?.status ? 'depay_event' : 'depay_callback' })])
  await markPaymentDetected(pool, order.id, `depay:${c.blockchain}:${tx}`)
  return { recorded: true, orderId: order.id, userId: order.user_id, txHash: tx, chainId: c.chainId, reported }
}

/** awaiting_payment / expired → payment_detected (a hint only: the order is
 *  still unpaid until the chain verifier confirms it) */
export async function markPaymentDetected(pool, orderId, reason) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query(`SELECT set_config('openfund.actor','system:payment_hint',true), set_config('openfund.reason',$1,true)`, [String(reason).slice(0, 200)])
    await client.query(`UPDATE purchase_orders SET lifecycle_state='payment_detected'
                         WHERE id=$1 AND lifecycle_state IN ('awaiting_payment','expired')`, [orderId])
    await client.query('COMMIT')
  } catch (e) { await client.query('ROLLBACK').catch(() => {}); throw e } finally { client.release() }
}

/**
 * DePay dynamic configuration. DePay POSTs the button payload ({ orderId })
 * to our endpoint and expects the accepted payment back, signed with OUR key,
 * within two seconds: one `accept` entry per configured settlement chain
 * (blockchain, token, receiver, amount). The payer may choose any of these
 * chains and pay with another token there — DePay converts it into the
 * settlement token. Everything comes from the server-held order and
 * configuration; nothing secret is returned (receivers are public).
 */
export async function buildDepayConfiguration(pool, orderId) {
  if (!uuid.test(orderId || '')) throw fail(400, 'invalid_order')
  const chains = cfg().readyChains.filter(c => c.token && c.receiver && c.blockchain)
  if (!chains.length) throw fail(409, 'depay_unsupported_configuration')
  /* the payable amount is the order's server-side NET price (plan price of
     record minus a validated coupon, frozen at order creation); a
     zero-payment order is never sent to DePay */
  const order = (await pool.query(`SELECT status, lifecycle_state, price_usd, payment_required, expires_at FROM purchase_orders WHERE id=$1`, [orderId])).rows[0]
  if (!order) throw fail(404, 'order_not_found')
  if (!order.payment_required || Number(order.price_usd) <= 0) throw fail(409, 'order_not_payable')
  if (order.status !== 'pending' || !['awaiting_payment', 'payment_detected'].includes(order.lifecycle_state)
      || (order.expires_at && new Date(order.expires_at) < new Date())) throw fail(409, 'order_not_payable')
  /* DePay's documented format: human-readable amount (a JSON number) of the
     settlement token, priced 1:1 to USD (approved USD stablecoins only) */
  return { accept: chains.map(c => ({ blockchain: c.blockchain, amount: Number(order.price_usd), token: c.token, receiver: c.receiver })) }
}
export function signDepayConfiguration(json, privateKeyPem) {
  /* RSA-PSS / SHA-256 / salt 64, base64url without padding (DePay docs) */
  return crypto.sign('sha256', Buffer.from(json), { key: privateKeyPem, padding: crypto.constants.RSA_PKCS1_PSS_PADDING, saltLength: 64 }).toString('base64url')
}
function pem(v) { return String(v || '').replace(/\\n/g, '\n') }

/** background recovery: re-verify attempts stuck on a retryable condition, on their own chain */
const recoverableEvidence = `AND a.review_status <> 'resolved'
        AND NOT EXISTS (SELECT 1 FROM payment_transactions t WHERE t.chain_id=a.chain_id AND t.tx_hash=a.tx_hash
          AND NOT (a.status='pending' AND t.source='watcher' AND t.status='observed'
            AND t.match_status='unmatched' AND t.review_status='none' AND t.purchase_order_id IS NULL
            AND NOT EXISTS (SELECT 1 FROM payment_allocations x WHERE x.transaction_id=t.id)
            AND NOT EXISTS (SELECT 1 FROM payment_attempts b WHERE b.chain_id=a.chain_id AND b.tx_hash=a.tx_hash AND b.purchase_order_id<>a.purchase_order_id)
            AND NOT EXISTS (SELECT 1 FROM payment_intents i WHERE i.chain_id=a.chain_id AND i.tx_hash=a.tx_hash AND i.purchase_order_id<>a.purchase_order_id)))`

export async function recoverPendingPayments({ pool, verifier = defaultPaymentVerifier(), limit = 20, minAgeSeconds = 45, log = () => {} }) {
  // Repair pre-atomic handoffs. Only submitted evidence enters verification,
  // never a credit. Terminal attempts and operator decisions stay untouched.
  await pool.query(`INSERT INTO payment_attempts (purchase_order_id,user_id,chain_id,tx_hash,retryable)
    SELECT i.purchase_order_id,i.user_id,i.chain_id,i.tx_hash,true FROM payment_intents i
    JOIN purchase_orders o ON o.id=i.purchase_order_id AND o.user_id=i.user_id
    LEFT JOIN payment_attempts a ON a.purchase_order_id=i.purchase_order_id AND a.chain_id=i.chain_id AND a.tx_hash=i.tx_hash
    WHERE i.status='submitted' AND i.tx_hash IS NOT NULL AND o.status IN ('pending','expired') AND o.payment_required
      AND (a.id IS NULL OR (a.status='pending' AND NOT a.retryable AND a.error_code IS NULL AND a.review_status='none'))
    ORDER BY i.submitted_at,i.id LIMIT $1
    ON CONFLICT (purchase_order_id,chain_id,tx_hash) DO UPDATE SET retryable=true
      WHERE payment_attempts.status='pending' AND NOT payment_attempts.retryable
        AND payment_attempts.error_code IS NULL AND payment_attempts.review_status='none'`, [limit])
  const { rows } = await pool.query(
    `WITH due AS (
      SELECT a.id FROM payment_attempts a
       JOIN purchase_orders o ON o.id = a.purchase_order_id
       JOIN openfund_users u ON u.id = a.user_id
      WHERE a.status='pending' AND a.retryable
        ${recoverableEvidence}
        AND a.first_seen_at > now() - interval '24 hours'
        AND a.last_attempt_at < now() - make_interval(secs => $2 * LEAST(8, GREATEST(1, a.attempts)))
        AND o.status IN ('pending','expired') AND o.payment_required
      ORDER BY a.last_attempt_at, a.id LIMIT $1 FOR UPDATE OF a SKIP LOCKED
    ), claimed AS (
      UPDATE payment_attempts p SET last_attempt_at=clock_timestamp() FROM due
       WHERE p.id=due.id RETURNING p.*
    )
    SELECT a.tx_hash, a.chain_id, a.attested, a.reported, o.id AS order_id, o.price_usd, o.created_at, o.user_id, u.wallet_address
       FROM claimed a
       JOIN purchase_orders o ON o.id = a.purchase_order_id
       JOIN openfund_users u ON u.id = a.user_id`, [limit, minAgeSeconds])
  let recovered = 0
  for (const r of rows) {
    try {
      await verifyAndConfirm({ pool, verifier, order: { id: r.order_id, price_usd: r.price_usd, created_at: r.created_at },
        userId: r.user_id, walletAddress: r.wallet_address, txHash: r.tx_hash, source: 'recovery',
        chainId: r.chain_id, attested: r.attested, reported: r.reported })
      recovered++
    } catch (e) { log(r.order_id, e.message) }
  }
  return { checked: rows.length, recovered }
}

/**
 * Anomalies left by the v0.7.0 payment path (incident 2026-11-18):
 *  - an attempt rejected as `insufficient_amount` before Openfund Pay
 *    (v0.8.0) never reached the ledger, because partial payments did not
 *    exist, so the customer's money is on chain but invisible;
 *  - a retryable attempt older than the 24-hour recovery window is never
 *    re-run by recoverPendingPayments.
 * Each is re-verified once, on chain, through the same path as the
 * operator's "Reverify": a short payment is recorded as a partial payment, a
 * payment for an expired order as reviewable late evidence, and anything else
 * keeps the precise reason an operator acts on. Nothing is force-confirmed,
 * and only unallocated, unclaimed watcher observations can re-enter verification.
 */
export async function reconcileStrandedPayments({ pool, verifier = defaultPaymentVerifier(), limit = 20, log = () => {} }) {
  const { rows } = await pool.query(
    `WITH due AS (
      SELECT a.id FROM payment_attempts a
       JOIN purchase_orders o ON o.id = a.purchase_order_id
       JOIN openfund_users u ON u.id = a.user_id
      WHERE ((a.status='rejected' AND a.error_code='insufficient_amount')
          OR (a.status='pending' AND a.retryable AND a.first_seen_at <= now() - interval '24 hours'))
        AND o.status IN ('pending','expired') AND o.payment_required
        ${recoverableEvidence}
        AND a.last_attempt_at < now() - interval '5 minutes'
        AND NOT (a.detail ? 'reconciledStranded')
      ORDER BY a.last_attempt_at, a.id LIMIT $1 FOR UPDATE OF a SKIP LOCKED
    ), claimed AS (
      UPDATE payment_attempts p SET last_attempt_at=clock_timestamp() FROM due
       WHERE p.id=due.id RETURNING p.*
    )
    SELECT a.tx_hash, a.chain_id, a.attested, a.reported, o.id AS order_id, o.price_usd, o.created_at, o.user_id, u.wallet_address
       FROM claimed a
       JOIN purchase_orders o ON o.id = a.purchase_order_id
       JOIN openfund_users u ON u.id = a.user_id`, [limit])
  /* a final outcome (recorded, or a non-retryable reason) is marked so the
     attempt is re-verified once; a retryable failure (RPC down, not final)
     is tried again on a later sweep */
  const mark = r => pool.query(`UPDATE payment_attempts SET detail = detail || '{"reconciledStranded":true}'::jsonb
    WHERE purchase_order_id=$1 AND chain_id=$2 AND tx_hash=$3`, [r.order_id, r.chain_id, r.tx_hash])
  let reconciled = 0
  for (const r of rows) {
    try {
      await verifyAndConfirm({ pool, verifier, order: { id: r.order_id, price_usd: r.price_usd, created_at: r.created_at },
        userId: r.user_id, walletAddress: r.wallet_address, txHash: r.tx_hash, source: 'recovery',
        chainId: r.chain_id, attested: r.attested, reported: r.reported })
      reconciled++
      await mark(r)
    } catch (e) {
      log(r.order_id, e.message)
      if (!e.retryable && !RETRYABLE.has(e.message)) await mark(r).catch(() => {})
    }
  }
  return { checked: rows.length, reconciled }
}

/* ---------- DePay endpoint paths ----------
   The canonical paths are /purchases/depay/*. The /api/payments/depay/*
   aliases are the names from the original integration brief, which is what
   the production DePay integration was configured with (Render request logs,
   2026-11-13: DePay POSTed /api/payments/depay/config and got 404). Both
   families run the same signed handlers, so either dashboard value works. */
export const DEPAY_PATHS = Object.freeze({
  configuration: ['/purchases/depay/configuration', '/api/payments/depay/config', '/api/payments/depay/configuration'],
  callback: ['/purchases/depay/callback', '/api/payments/depay/callback'],
  events: ['/purchases/depay/events', '/api/payments/depay/events'],
})
export const DEPAY_SIGNED_PATHS = new Set(Object.values(DEPAY_PATHS).flat())

/* ---------- routes ---------- */
export function purchaseRoutes({ pool, requireAuth, audit, verifier = null, limit = () => (req, res, next) => next(), conduct = new ConductService(pool) }) {
  const chainVerifier = () => verifier || defaultPaymentVerifier()
  const router = Router()

  const paymentEnabled = () => paymentsReady()

  const orderView = async (id, userId) => {
    const { rows } = await pool.query(
      `SELECT o.id, o.status, o.lifecycle_state, o.account_size_usd, o.list_price_usd, o.discount_usd, o.price_usd,
              o.payment_required, o.payment_method, o.currency, o.created_at, o.expires_at, o.paid_at, o.partial_deadline_at,
              p.slug AS plan_slug, p.name AS plan_name, c.code AS coupon_code
         FROM purchase_orders o JOIN challenge_plans p ON p.id=o.challenge_plan_id
         LEFT JOIN coupons c ON c.id=o.coupon_id
        WHERE o.id=$1 AND o.user_id=$2`, [id, userId])
    return rows[0] || null
  }

  const publicChain = c => ({ chainId: c.chainId, blockchain: c.blockchain, receiver: c.receiver, token: c.token, tokenDecimals: c.tokenDecimals, routers: c.routers })
  /* Manual payment instructions per ready settlement chain — the same
     configuration (receiver = Openfund treasury on that chain, settlement
     token) DePay settles into, so both methods share one source of truth.
     Public values only; RPC endpoints are never exposed. */
  const manualChain = c => ({
    chainId: c.chainId, blockchain: c.blockchain, network: chainNameOf(c.chainId), family: c.solana ? 'solana' : 'evm',
    receiver: c.receiver, receiverExplorerUrl: explorerAddressUrlFor(c.chainId, c.receiver),
    token: c.token, tokenSymbol: c.tokenSymbol, tokenDecimals: c.tokenDecimals, tokenExplorerUrl: explorerTokenUrlFor(c.chainId, c.token),
    minConfirmations: c.minConfirmations,
    /* EVM: signed by the signed-in wallet; Solana: the order id as an SPL Memo */
    correlation: c.solana ? 'memo' : 'sender',
  })
  /* a manual payment needs a settlement token (native coins are never
     converted to USD); only a non-production EVM test chain without a token
     settles in its native coin, exactly as the verifier allows */
  const manualChains = () => cfg().readyChains.filter(c => c.token || (!isProd() && !c.solana)).map(manualChain)
  /* chains a connected EVM wallet can pay on directly (Openfund Pay): an
     approved token with CONFIGURED decimals (the transfer amount is built
     from them) on an EVM chain */
  const walletChains = () => cfg().readyChains.filter(c => !c.solana && c.token && Number.isInteger(c.tokenDecimals)).map(c => ({
    chainId: c.chainId, blockchain: c.blockchain, network: chainNameOf(c.chainId), token: c.token, tokenSymbol: c.tokenSymbol,
    tokenDecimals: c.tokenDecimals, receiver: c.receiver, minConfirmations: c.minConfirmations,
  }))
  const methodsView = async () => {
    const m = await paymentMethodSettings(pool)
    return { wallet: m.wallet.enabled && walletChains().length > 0, manual: m.manual.enabled && manualChains().length > 0, depay: m.depay.enabled }
  }
  const paymentInstructions = async order => {
    const c = cfg()
    if (!c.receiver || !order || order.payment_required === false) return null
    const totals = await orderTotals(pool, order.id)
    const price = usdToMicros(order.price_usd)
    const remaining = formatUsd(totals.received >= price ? 0n : price - totals.received)
    return {
      chainId: c.chainId,
      receiver: c.receiver,
      token: c.token,
      amount: remaining,
      totalUsd: String(order.price_usd),
      receivedUsd: formatUsd(totals.received),
      remainingUsd: remaining,
      methods: await methodsView(),
      walletChains: walletChains(),
      reference: order.id,
      /* every settlement chain DePay may offer (payment is NOT tied to the
         Arbitrum authentication chain) */
      chains: c.readyChains.map(publicChain),
      /* the same chains as manual-transfer instructions */
      manual: { chains: manualChains(), amount: remaining, memo: order.id },
    }
  }

  /* 1 — catalog + payment configuration (public: published plan data and a
     public payment address; auth is enforced on order creation/verification) */
  router.get('/purchases/plans', wrap(async (req, res) => {
    const { rows } = await pool.query(
      `SELECT slug, name, configuration FROM challenge_plans WHERE status='active' ORDER BY created_at`)
    /* Labs drops (ADR 0055) live on /labs; checkout asks for one by slug */
    const labSlug = typeof req.query.lab === 'string' ? req.query.lab : null
    const plans = await Promise.all(rows.filter(p => !labOf(p.configuration) || p.slug === labSlug).map(async p => {
      const c = p.configuration || {}
      const blockers = c.free ? [] : await conduct.salesBlockers(c)
      return {
        slug: p.slug,
        name: p.name,
        /* per-locale display names (the catalog `name` is the bilingual "fa — en" label) */
        names: c.name && typeof c.name === 'object' ? { en: c.name.en || null, fa: c.name.fa || null } : null,
        accountSizesUsd: c.accountSizesUsd || [],
        priceUsd: c.priceUsd || {},
        free: !!c.free,
        /* rules that need data the server cannot verify yet block the plan from sale */
        available: blockers.length === 0,
        unavailableReasons: blockers,
        dailyLossVariant: c.dailyLossPctAlt
          ? { dailyLossPct: Number(c.dailyLossPctAlt), priceUsd: c.dailyLossVariantPriceUsd || null, available: !!c.dailyLossVariantPriceUsd }
          : null,
        /* public read-only rules, as the evaluation engine enforces them */
        rules: publicPlanRules(c),
        ...(labOf(c) ? { lab: { number: labOf(c).number, perWalletCap: labOf(c).perWalletCap } } : {}),
      }
    }))
    const c = cfg()
    res.json({
      plans,
      /* the Terms version an order must accept */
      termsVersion: await publishedTermsVersion(pool),
      paymentsEnabled: paymentEnabled(),
      payment: paymentEnabled()
        ? { ...publicChain(c), chains: c.readyChains.map(publicChain), manualChains: manualChains(), walletChains: walletChains(), methods: await methodsView() }
        : null,
    })
  }))

  /* server-side pricing of record for one plan + size (never the browser's) */
  const planPrice = async (q, planSlug, accountSize, variant = 'default') => {
    if (typeof planSlug !== 'string' || !Number.isFinite(Number(accountSize))) throw fail(400, 'invalid_request')
    if (!['default', 'reduced'].includes(variant)) throw fail(400, 'invalid_variant')
    const { rows: [plan] } = await q.query(
      `SELECT id, slug, configuration FROM challenge_plans WHERE slug=$1 AND status='active'`, [planSlug])
    if (!plan) throw fail(404, 'plan_not_found')
    const c = plan.configuration || {}
    if (c.free) throw fail(400, 'not_purchasable')
    const size = Number(accountSize)
    if (!(c.accountSizesUsd || []).includes(size)) throw fail(400, 'invalid_account_size')
    /* D7: a lower daily-loss variant is sold only at an approved price */
    const price = variant === 'reduced'
      ? (c.dailyLossPctAlt && c.dailyLossVariantPriceUsd ? c.dailyLossVariantPriceUsd[size] : null)
      : c.priceUsd && c.priceUsd[size]
    if (variant === 'reduced' && !(Number(price) > 0)) throw fail(409, 'variant_unavailable')
    if (!Number.isFinite(Number(price)) || Number(price) <= 0) throw fail(400, 'not_purchasable')
    /* D4/D8: a plan whose rules cannot be enforced right now is not sold */
    const blockers = await conduct.salesBlockers(c, q)
    if (blockers.length) throw Object.assign(fail(409, 'plan_unavailable'), { reasons: blockers })
    return { plan, size, variant, listPrice: Number(price).toFixed(2) }
  }
  const couponArg = v => {
    if (v == null || v === '') return null
    if (!isCouponCode(v)) throw fail(400, 'coupon_invalid')
    return normalizeCode(v)
  }

  /* optional customer details for the receipt (the wallet stays the identity) */
  const customerArg = v => {
    if (v == null) return null
    if (typeof v !== 'object') throw fail(400, 'invalid_customer')
    const name = typeof v.name === 'string' ? v.name.trim().slice(0, 120) : ''
    const email = typeof v.email === 'string' ? v.email.trim().toLowerCase() : ''
    if (email && (email.length > 254 || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/.test(email))) throw fail(400, 'invalid_email')
    if (/[<>]/.test(name)) throw fail(400, 'invalid_customer')
    return name || email ? { name: name || null, email: email || null } : null
  }

  /* 2a — authoritative quote (plan price + optional coupon); creates nothing */
  router.post('/purchases/quote', routeLimit(30), requireAuth, wrap(async (req, res) => {
    const { planSlug, accountSize, couponCode, dailyLossVariant = 'default' } = req.body || {}
    const { plan, size, listPrice } = await planPrice(pool, planSlug, accountSize, dailyLossVariant)
    await labQuoteCheck(pool, { plan, userId: req.user.user_id, graceMinutes: cfg().lateGraceMinutes })
    const code = couponArg(couponCode)
    const pricing = code
      ? (await evaluateCoupon(pool, { code, userId: req.user.user_id, planId: plan.id, accountSize: size, listPriceUsd: listPrice })).pricing
      : applyCoupon(listPrice, null)
    res.json({ planSlug, accountSize: size, dailyLossVariant, listPriceUsd: pricing.list, discountUsd: pricing.discount, priceUsd: pricing.net,
      couponCode: code, paymentRequired: Number(pricing.net) > 0, paymentsEnabled: paymentEnabled() })
  }))

  /* 2 — create an order (server-priced snapshot; idempotent; coupon
     reservation race-safe under the coupon row lock). A 100% discount is
     provisioned here, in the same transaction, without any payment. */
  router.post('/purchases/orders', routeLimit(30), requireAuth, wrap(async (req, res) => {
    const { planSlug, accountSize, idempotencyKey, couponCode, dailyLossVariant = 'default', migrationPassId = null } = req.body || {}
    const key = typeof idempotencyKey === 'string' && idempotencyKey.length <= 120 ? idempotencyKey : null
    const code = couponArg(couponCode)
    const customer = customerArg(req.body?.customer)

    const replay = async () => {
      if (!key) return null
      const existing = (await pool.query(
        `SELECT o.id FROM purchase_orders o WHERE o.user_id=$1 AND o.idempotency_key=$2`, [req.user.user_id, key])).rows[0]
      if (!existing) return null
      const view = await orderView(existing.id, req.user.user_id)
      const result = view.lifecycle_state === 'provisioned' && view.payment_required === false
        ? await confirmPurchase(pool, { orderId: view.id, userId: req.user.user_id, evidence: null, source: 'zero_payment' }) : undefined
      return { order: view, payment: await paymentInstructions(view), ...(result ? { result } : {}) }
    }
    const prior = await replay()
    if (prior) return res.json(prior)
    await requireTermsAcceptance(pool, req.body)

    /* an un-attributed account that has never paid may be attributed to an
       approved ambassador's link before its first order is created */
    const controlledCoupon = code && (await pool.query(`SELECT 1 FROM controlled_challenge_coupons t
      JOIN coupons c ON c.id=t.coupon_id WHERE c.code=$1`, [code])).rowCount
    if (!controlledCoupon) await attributeAtFirstOrder(pool, req, req.user.user_id)

    const client = await pool.connect()
    let orderId, result = null, created = null, conflict = false, exhausted = null
    try {
      await client.query('BEGIN')
      /* checked again here: the version of record is read with the order */
      const termsVersion = await requireTermsAcceptance(client, req.body)
      const { plan, size, listPrice, variant } = await planPrice(client, planSlug, accountSize, dailyLossVariant)
      /* Migration path (ADR 0051): a normal-price order carrying the
         trader's approved, single-use pass; no coupon can be combined */
      const pass = migrationPassId ? await passForOrderTx(client, { passId: migrationPassId, userId: req.user.user_id, planSlug: plan.slug, accountSize: size }) : null
      if (pass && code) throw fail(409, 'migration_no_coupon')
      /* Labs (ADR 0055): reserve one unit under the plan row lock */
      if (labOf(plan.configuration) && pass) throw fail(409, 'lab_no_migration')
      await labReserveTx(client, { plan, userId: req.user.user_id, graceMinutes: cfg().lateGraceMinutes })
      let coupon = null, pricing = applyCoupon(listPrice, null)
      if (code) ({ coupon, pricing } = await evaluateCoupon(client, {
        code, userId: req.user.user_id, planId: plan.id, accountSize: size, listPriceUsd: listPrice, lock: true }))
      /* the buyer's page sends the amount it showed: an order at any other
         price is refused instead of created */
      const { expectedPriceUsd } = req.body
      if (expectedPriceUsd != null && !(Number(expectedPriceUsd) === Number(pricing.net))) throw fail(409, 'price_changed')
      const zero = Number(pricing.net) === 0
      /* paid orders need a complete payment configuration; zero-payment
         orders need only a valid coupon */
      if (!zero && !paymentEnabled()) throw fail(403, 'purchases_disabled')
      await client.query(`SELECT set_config('openfund.actor', $1, true), set_config('openfund.reason', $2, true)`,
        [`user:${req.user.user_id}`, coupon ? `coupon:${controlledCoupon ? coupon.id : coupon.code}` : 'order_created'])
      const ins = await client.query(
        `INSERT INTO purchase_orders (user_id, challenge_plan_id, account_size_usd, list_price_usd, discount_usd, price_usd,
                                      coupon_id, payment_required, payment_method, idempotency_key, customer, daily_loss_variant, migration_pass_id, terms_version, terms_accepted_at, purchased_rules)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,now(),$15) ON CONFLICT (user_id, idempotency_key) DO NOTHING RETURNING id`,
        [req.user.user_id, plan.id, size.toFixed(2), pricing.list, pricing.discount, pricing.net, coupon?.id ?? null, !zero,
          /* payment method of record: a 100% coupon order has no payment; an
             internal test coupon is recorded as such */
          zero ? (coupon.internal ? 'internal_coupon' : 'coupon') : 'crypto', key, customer && JSON.stringify(customer), variant, pass?.id ?? null, termsVersion, JSON.stringify(normalizeRules(plan.configuration, { dailyLossVariant: variant }))])
      if (!ins.rows[0]) conflict = true /* same idempotency key committed concurrently */
      else {
      orderId = ins.rows[0].id
      if (coupon) await client.query(
        `INSERT INTO coupon_redemptions (coupon_id, user_id, purchase_order_id, list_price_usd, discount_usd, net_price_usd)
         VALUES ($1,$2,$3,$4,$5,$6)`, [coupon.id, req.user.user_id, orderId, pricing.list, pricing.discount, pricing.net])
      if (zero) result = await confirmPurchaseTx(client, { orderId, userId: req.user.user_id, evidence: null, source: 'zero_payment' })
      created = { planSlug, size, listPrice: pricing.list, discount: pricing.discount, price: pricing.net, coupon: controlledCoupon ? coupon.id : coupon?.code ?? null, migrationPassId: pass?.id ?? null }
      }
      await client.query(conflict ? 'ROLLBACK' : 'COMMIT')
    } catch (e) {
      await client.query('ROLLBACK').catch(() => {})
      if (controlledCoupon && e.message === 'coupon_exhausted' && key) exhausted = e
      else throw e
    } finally { client.release() }
    if (conflict || exhausted) {
      const existing = await replay()
      if (!existing && exhausted) throw exhausted
      return res.json(existing)
    }
    await audit('purchase_order_created', req.user.user_id, req, { orderId, ...created })
    if (result) await audit('purchase_zero_payment_provisioned', req.user.user_id, req, { orderId, challengeId: result.challengeId, coupon: created.coupon })
    const view = await orderView(orderId, req.user.user_id)
    res.json({ order: view, payment: await paymentInstructions(view), ...(result ? { result } : {}) })
  }))

  /* 2c — explicit lifecycle history of one order (customer-scoped) */
  router.get('/purchases/orders/:id/events', routeLimit(240), requireAuth, wrap(async (req, res) => {
    if (!uuid.test(req.params.id)) throw fail(404, 'order_not_found')
    const { rows } = await pool.query(
      `SELECT e.from_state, e.to_state, e.created_at FROM purchase_order_events e JOIN purchase_orders o ON o.id=e.purchase_order_id
        WHERE e.purchase_order_id=$1 AND o.user_id=$2 ORDER BY e.id`, [req.params.id, req.user.user_id])
    res.json({ events: rows })
  }))

  /* 3 — order status (checkout polling) */
  router.get('/purchases/orders/:id', routeLimit(240), requireAuth, wrap(async (req, res) => {
    if (!uuid.test(req.params.id)) throw fail(404, 'order_not_found')
    const order = await orderView(req.params.id, req.user.user_id)
    if (!order) throw fail(404, 'order_not_found')
    res.json({ order, payment: order.status === 'pending' ? await paymentInstructions(order) : null })
  }))

  /* 3b — purchase receipt, built only from verified records: the order of
     record, the payment the chain verifier wrote (settlement token, amount,
     receiver, network, transaction), DePay's reported source token/amount
     (labelled as reported), the invoice and the provisioned challenge.
     Rate-limited per client IP (express-rate-limit; `trust proxy` is set in
     server.js) — the receipt page reads it once per load and after payment. */
  const receiptLimiter = limiter('purchases.receipt', { windowMs: 60_000, limit: 60, standardHeaders: 'draft-7', legacyHeaders: false,
    message: { error: 'rate_limited' } })
  router.get('/purchases/orders/:id/receipt', receiptLimiter, requireAuth, wrap(async (req, res) => {
    if (!uuid.test(req.params.id)) throw fail(404, 'order_not_found')
    const { rows: [r] } = await pool.query(
      `SELECT o.id, o.status, o.lifecycle_state, o.account_size_usd, o.list_price_usd, o.discount_usd, o.price_usd, o.currency,
              o.payment_required, o.payment_method, o.created_at, o.paid_at, o.customer, o.terms_version, o.terms_accepted_at,
              p.slug AS plan_slug, p.name AS plan_name, p.configuration->'name' AS plan_names, c.code AS coupon_code,
              pm.tx_hash, pm.chain_id, pm.blockchain, pm.token_address, pm.amount, pm.to_address, pm.from_address,
              pm.source_token, pm.source_amount, pm.verified_at,
              pm.verification->>'tokenDecimals' AS token_decimals, pm.verification->>'blockTimestamp' AS block_time,
              pm.verification->>'route' AS route,
              i.id AS invoice_id, i.number AS invoice_number, i.issued_at AS invoice_issued_at,
              ch.id AS challenge_id, ch.status AS challenge_status, u.wallet_address
         FROM purchase_orders o
         JOIN challenge_plans p ON p.id=o.challenge_plan_id
         JOIN openfund_users u ON u.id=o.user_id
         LEFT JOIN coupons c ON c.id=o.coupon_id
         LEFT JOIN LATERAL (SELECT * FROM payments x WHERE x.purchase_order_id=o.id AND x.status='confirmed' ORDER BY x.verified_at DESC LIMIT 1) pm ON true
         LEFT JOIN invoices i ON i.purchase_order_id=o.id
         LEFT JOIN openfund_challenges ch ON ch.purchase_order_id=o.id
        WHERE o.id=$1 AND o.user_id=$2`, [req.params.id, req.user.user_id])
    if (!r) throw fail(404, 'order_not_found')
    /* decimals recorded by the verifier, else the configured settlement token's */
    const decimals = r.token_decimals != null ? Number(r.token_decimals)
      : (r.chain_id != null ? paymentChains().find(c => c.chainId === Number(r.chain_id))?.tokenDecimals ?? null : null)
    const human = (units, d) => {
      if (units == null || !Number.isInteger(d)) return null
      const v = BigInt(String(units).split('.')[0]); const base = 10n ** BigInt(d)
      const frac = (v % base).toString().padStart(d, '0').replace(/0+$/, '')
      return (v / base).toString() + (frac ? '.' + frac : '')
    }
    res.json({ receipt: {
      orderId: r.id, status: r.status, lifecycleState: r.lifecycle_state,
      plan: { slug: r.plan_slug, name: r.plan_name, names: r.plan_names && typeof r.plan_names === 'object' ? r.plan_names : null },
      accountSizeUsd: r.account_size_usd, listPriceUsd: r.list_price_usd, discountUsd: r.discount_usd, priceUsd: r.price_usd,
      currency: r.currency, couponCode: r.coupon_code, paymentRequired: r.payment_required, paymentMethod: r.payment_method,
      customer: r.customer || null, walletAddress: r.wallet_address,
      createdAt: r.created_at, paidAt: r.paid_at,
      terms: r.terms_version ? { version: r.terms_version, acceptedAt: r.terms_accepted_at } : null,
      payment: r.tx_hash ? {
        txHash: r.tx_hash, chainId: r.chain_id, blockchain: r.blockchain || blockchainOf(r.chain_id), route: r.route,
        settlement: { token: r.token_address, amountUnits: r.amount, amount: human(r.amount, decimals), decimals, receiver: r.to_address },
        sender: r.from_address,
        /* reported by DePay ("Include sent token information"); not verified */
        sent: r.source_token || r.source_amount ? { token: r.source_token, amount: r.source_amount, reported: true } : null,
        blockTime: r.block_time, verifiedAt: r.verified_at,
      } : null,
      invoice: r.invoice_id ? { id: r.invoice_id, number: r.invoice_number, issuedAt: r.invoice_issued_at } : null,
      challenge: r.challenge_id ? { id: r.challenge_id, status: r.challenge_status } : null,
      /* Openfund Pay ledger: every verified transaction, what it settled,
         excess, refund liabilities. An unpaid order's receipt is a payment
         acknowledgment, never an invoice (`final` = false). */
      final: r.status === 'paid' && !!r.invoice_id,
      ledger: await orderLedger(pool, r.id),
    } })
  }))

  /* 4 — verify an on-chain payment and provision exactly once */
  /* Manual payment: the customer submits the network and transaction id of
     a transfer to the treasury. The id is only a pointer — the chain
     verifier proves token, receiver, amount, finality and the binding to
     this order (EVM: signed by the customer's wallet; Solana: order id in
     an SPL Memo). Rate-limited per client: every call may reach an RPC. */
  /* per-client ceiling (express-rate-limit, like the receipt route) on top of
     the stricter per-path limit(10) */
  const verifyLimiter = limiter('purchases.verify', { windowMs: 60_000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false,
    message: { error: 'rate_limited' } })
  router.post('/purchases/verify', verifyLimiter, limit(10), requireAuth, wrap(async (req, res) => {
    if (!paymentEnabled()) throw fail(403, 'purchases_disabled')
    const { orderId, txHash } = req.body || {}
    const chainId = req.body?.chainId == null ? cfg().chainId : Number(req.body.chainId)
    const chain = chainConfig(chainId)
    if (!chain || !(isEvmChain(chainId) || chain.solana) || (!chain.token && isProd())) throw fail(400, 'unsupported_chain')
    if (!uuid.test(orderId || '') || !normalizeTxId(chainId, txHash)) throw fail(400, 'invalid_request')
    const order = await orderView(orderId, req.user.user_id)
    if (!order) throw fail(404, 'order_not_found')
    if (order.payment_required === false) throw fail(409, 'zero_payment_order')
    /* A paid or cancelled order still accepts the customer's OWN further
       transfer as evidence: the ledger replays a transaction that already
       settled it, and records any other verified transfer as a refund
       liability (duplicate payment) — never as a second challenge. */
    if (!['pending', 'expired', 'paid', 'cancelled'].includes(order.status)) throw fail(409, 'order_not_pending')
    /* NOTE: expiry is NOT rejected here — the on-chain evidence is
       verified first, then confirmPurchase applies the late-payment
       grace policy (money received inside the window is never dropped) */
    const raw = (await pool.query('SELECT price_usd, created_at FROM purchase_orders WHERE id=$1', [orderId])).rows[0]
    try {
      const result = await verifyAndConfirm({
        pool, verifier: chainVerifier(), order: { id: orderId, price_usd: raw.price_usd, created_at: raw.created_at },
        userId: req.user.user_id, walletAddress: req.user.wallet_address, txHash, source: 'onchain', chainId,
      })
      await audit('purchase_verified', req.user.user_id, req, { orderId, txHash, chainId, via: 'manual', outcome: result.outcome, challengeId: result.challengeId ?? null })
      res.json(result)
    } catch (e) {
      if (e.retryable) {
        /* Verification Pending: the transaction is registered on the order
           and the recovery sweep keeps checking it server-side */
        await markPaymentDetected(pool, orderId, `manual:${chainId}:${String(txHash).slice(0, 100)}`).catch(() => {})
        return res.status(e.status || 409).json({ error: e.message, retryable: true, confirmations: e.confirmations, required: e.required })
      }
      throw e
    }
  }))

  /* 4b — payment attempts for the checkout (page-refresh recovery: a
     wallet transaction that succeeded but whose verification request was
     lost is found again here and can be re-verified) */
  router.get('/purchases/orders/:id/attempts', routeLimit(240), requireAuth, wrap(async (req, res) => {
    if (!uuid.test(req.params.id)) throw fail(404, 'order_not_found')
    const { rows } = await pool.query(
      `SELECT a.tx_hash, a.chain_id, a.status, a.error_code, a.retryable, a.classification, a.attempts, a.last_attempt_at
         FROM payment_attempts a JOIN purchase_orders o ON o.id=a.purchase_order_id
        WHERE a.purchase_order_id=$1 AND o.user_id=$2 ORDER BY a.first_seen_at DESC LIMIT 20`,
      [req.params.id, req.user.user_id])
    res.json({ attempts: rows })
  }))

  /* 4b2 — Openfund Pay: server-authoritative direct-wallet payment intent.
     The server freezes WHAT to transfer (approved token contract, treasury
     receiver, exact base units of the order's remaining balance) on the
     chain the customer picked; the browser only asks the wallet to sign
     exactly that ERC-20 transfer. Payment chain ≠ authentication chain:
     sign-in stays Arbitrum-only, payment may use any configured chain, but
     the SIGNER must stay the authenticated wallet (the verifier enforces it). */
  /* per-client ceilings (express-rate-limit, like the receipt/verify routes)
     on top of the per-path limit(); the status route is polled every 3 s */
  const intentLimiter = limiter('purchases.intent', { windowMs: 60_000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'rate_limited' } })
  const statusLimiter = limiter('purchases.status', { windowMs: 60_000, limit: 120, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'rate_limited' } })
  router.post('/purchases/orders/:id/intents', intentLimiter, limit(20), requireAuth, wrap(async (req, res) => {
    if (!uuid.test(req.params.id)) throw fail(404, 'order_not_found')
    if (!(await paymentMethodSettings(pool)).wallet.enabled) throw fail(403, 'method_disabled')
    const chainId = Number(req.body?.chainId)
    const chain = walletChains().find(c => c.chainId === chainId)
    if (!chain) throw fail(400, 'unsupported_chain')
    const payer = String(req.body?.payerAddress || '').toLowerCase()
    if (payer && payer !== String(req.user.wallet_address).toLowerCase()) throw fail(409, 'wallet_mismatch')
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const order = (await client.query('SELECT * FROM purchase_orders WHERE id=$1 AND user_id=$2 FOR UPDATE', [req.params.id, req.user.user_id])).rows[0]
      if (!order) throw fail(404, 'order_not_found')
      if (!order.payment_required) throw fail(409, 'zero_payment_order')
      const partial = order.lifecycle_state === 'partially_paid'
      if (order.status !== 'pending' || (!partial && new Date(order.expires_at) < new Date())) throw fail(409, 'order_not_payable')
      const totals = await orderTotals(client, order.id)
      const price = usdToMicros(order.price_usd)
      if (totals.received >= price) throw fail(409, 'order_already_paid')
      const micros = price - totals.received
      const units = microsToUnits(micros, chain.tokenDecimals)
      await client.query(`UPDATE payment_intents SET status='superseded' WHERE purchase_order_id=$1 AND status='open'`, [order.id])
      const ttl = new Date(Math.min(Date.now() + 30 * 60_000, partial ? Infinity : new Date(order.expires_at).getTime() + cfg().lateGraceMinutes * 60_000))
      const intent = (await client.query(
        `INSERT INTO payment_intents (purchase_order_id, user_id, method, chain_id, token_address, token_decimals, receiver, amount_units, usd_micros, payer_address, expires_at)
         VALUES ($1,$2,'wallet',$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id, created_at, expires_at`,
        [order.id, req.user.user_id, chain.chainId, chain.token, chain.tokenDecimals, chain.receiver, units.toString(), micros.toString(),
          String(req.user.wallet_address).toLowerCase(), ttl])).rows[0]
      await client.query(`INSERT INTO payment_events (purchase_order_id, kind, actor, detail) VALUES ($1,'intent_created',$2,$3)`,
        [order.id, `user:${req.user.user_id}`, JSON.stringify({ intentId: intent.id, chainId, usd: formatMicros(micros) })])
      await client.query('COMMIT')
      res.json({ intent: {
        id: intent.id, orderId: order.id, chainId: chain.chainId, network: chain.network, token: chain.token, tokenSymbol: chain.tokenSymbol,
        tokenDecimals: chain.tokenDecimals, receiver: chain.receiver, amountUnits: units.toString(), amount: formatUnits(units, chain.tokenDecimals),
        amountUsd: formatMicros(micros), payer: String(req.user.wallet_address).toLowerCase(), minConfirmations: chain.minConfirmations,
        createdAt: intent.created_at, expiresAt: intent.expires_at,
      } })
    } catch (e) { await client.query('ROLLBACK').catch(() => {}); throw e } finally { client.release() }
  }))

  /* 4b3 — the wallet returned a transaction hash: persist it IMMEDIATELY
     (intent + attempt) before anything else, then verify in the background.
     Closing the browser after this call loses nothing: the recovery sweep
     and the watcher continue from these records. */
  router.post('/purchases/intents/:id/submit', intentLimiter, limit(20), requireAuth, wrap(async (req, res) => {
    if (!uuid.test(req.params.id)) throw fail(404, 'intent_not_found')
    const client = await pool.connect()
    let intent, txId
    try {
      await client.query('BEGIN')
      intent = (await client.query(`SELECT * FROM payment_intents WHERE id=$1 AND user_id=$2 FOR UPDATE`, [req.params.id, req.user.user_id])).rows[0]
      if (!intent) throw fail(404, 'intent_not_found')
      txId = normalizeTxId(intent.chain_id, req.body?.txHash)
      if (!txId) throw fail(400, 'invalid_request')
      if (intent.status === 'submitted') {
        if (intent.tx_hash !== txId) throw fail(409, 'intent_already_submitted')
      } else {
        await client.query(`UPDATE payment_intents SET status='submitted', tx_hash=$2, submitted_at=now() WHERE id=$1`, [intent.id, txId])
        await client.query(`INSERT INTO payment_events (purchase_order_id, kind, actor, detail) VALUES ($1,'transaction_submitted',$2,$3)`,
          [intent.purchase_order_id, `user:${req.user.user_id}`, JSON.stringify({ intentId: intent.id, chainId: intent.chain_id, txHash: txId })])
      }
      // Acknowledgement must survive loss of the entire web process before setImmediate.
      await startAttempt(client, { orderId: intent.purchase_order_id, userId: req.user.user_id, chainId: intent.chain_id, txHash: txId })
      await client.query('COMMIT')
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {})
      if (error.code === '23505' && error.constraint === 'uq_payment_intents_tx') throw fail(409, 'tx_already_used')
      throw error
    } finally { client.release() }
    await markPaymentDetected(pool, intent.purchase_order_id, `wallet:${intent.chain_id}:${txId}`).catch(() => {})
    await audit('purchase_wallet_payment_submitted', req.user.user_id, req, { orderId: intent.purchase_order_id, chainId: intent.chain_id, txHash: txId })
    res.status(202).json({ ok: true, orderId: intent.purchase_order_id, txHash: txId })
    setImmediate(async () => {
      try {
        const order = (await pool.query('SELECT id, price_usd, created_at FROM purchase_orders WHERE id=$1', [intent.purchase_order_id])).rows[0]
        await verifyAndConfirm({ pool, verifier: chainVerifier(), order, userId: req.user.user_id, walletAddress: req.user.wallet_address,
          txHash: txId, source: 'wallet', chainId: intent.chain_id, matchMethod: 'intent' })
      } catch { /* recorded on the attempt; the recovery sweep retries retryable conditions */ }
    })
  }))

  /* 4b4 — customer payment status: one authoritative view of the order,
     its ledger, attempts, refunds and timeline (checkout polling) */
  router.get('/purchases/orders/:id/payment-status', statusLimiter, requireAuth, wrap(async (req, res) => {
    if (!uuid.test(req.params.id)) throw fail(404, 'order_not_found')
    const order = await orderView(req.params.id, req.user.user_id)
    if (!order) throw fail(404, 'order_not_found')
    const [ledger, attempts, intent, events, challenge] = await Promise.all([
      orderLedger(pool, order.id),
      pool.query(`SELECT tx_hash, chain_id, status, error_code, retryable, classification, attempts, first_seen_at, last_attempt_at
                    FROM payment_attempts WHERE purchase_order_id=$1 ORDER BY last_attempt_at DESC LIMIT 20`, [order.id]).then(r => r.rows),
      pool.query(`SELECT id, status, chain_id, tx_hash, created_at, expires_at FROM payment_intents WHERE purchase_order_id=$1 ORDER BY created_at DESC LIMIT 1`, [order.id]).then(r => r.rows[0] || null),
      pool.query(`SELECT kind, detail, created_at FROM payment_events WHERE purchase_order_id=$1 ORDER BY id LIMIT 200`, [order.id]).then(r => r.rows),
      pool.query(`SELECT id, status FROM openfund_challenges WHERE purchase_order_id=$1`, [order.id]).then(r => r.rows[0] || null),
    ])
    const status = derivePaymentStatus({ order, totals: ledger, attempts, intent, refunds: ledger?.refunds || [], hasChallenge: !!challenge })
    res.json({ order, status, ledger, attempts, intent, challenge,
      timeline: [
        ...(await pool.query(`SELECT to_state AS kind, created_at FROM purchase_order_events WHERE purchase_order_id=$1 ORDER BY id`, [order.id])).rows.map(e => ({ kind: `order_${e.kind}`, at: e.created_at })),
        ...events.map(e => ({ kind: e.kind, at: e.created_at, detail: publicEventDetail(e.detail) })),
      ].sort((a, b) => new Date(a.at) - new Date(b.at)) })
  }))

  /* 4c — DePay dynamic configuration (called by DePay when the widget opens) */
  router.post(DEPAY_PATHS.configuration, wrap(async (req, res) => {
    const key = pem(process.env.DEPAY_CONFIG_PRIVATE_KEY)
    const verifyKey = depayVerifyKey()
    /* DePay is retiring: NEW DePay payments need the runtime flag
       (payment_settings / PAYMENT_DEPAY_NEW_PAYMENTS). Callbacks, events and
       recovery of already-made DePay payments never depend on it. */
    if (!(await paymentMethodSettings(pool)).depay.enabled) {
      console.warn('[depay] configuration request refused: DePay is disabled for new payments')
      throw fail(404, 'depay_disabled')
    }
    if (!key || !verifyKey || !paymentEnabled()) {
      console.warn('[depay] configuration request refused: endpoint inactive (see the [payments] readiness report at startup)')
      throw fail(404, 'not_found')
    }
    /* DePay signs every request it sends (x-signature over the raw body) */
    if (!verifyDepaySignature(req.rawBody, req.headers['x-signature'], verifyKey)) {
      /* the usual cause: DEPAY_VERIFY_PUBLIC_KEY is not the integration's DePay public key */
      console.warn(`[depay] configuration request rejected: invalid x-signature (header ${req.headers['x-signature'] ? 'present' : 'missing'})`)
      throw fail(401, 'invalid_signature')
    }
    const orderId = req.body?.orderId ?? req.body?.payload?.orderId
    let configuration
    try { configuration = await buildDepayConfiguration(pool, orderId) } catch (e) {
      console.warn(`[depay] configuration refused for order ${String(orderId || '').slice(0, 8) || '-'}: ${e.message}`)
      throw e
    }
    const json = JSON.stringify(configuration)
    res.set('Content-Type', 'application/json; charset=utf-8').set('x-signature', signDepayConfiguration(json, key)).set('Cache-Control', 'no-store').send(json)
  }))

  /* 4d — DePay server callback. The signature proves the call is DePay's;
     the body is still only a HINT (which order, which hash). Blockchain,
     receiver and token are compared with the server configuration and a
     mismatch is recorded; the on-chain verifier then decides — immediately
     here, and again from the recovery sweep if the chain is not ready.
     200 is returned once the delivery is durably recorded (DePay retries any
     non-200, so a database failure → 500 → retry). Duplicate deliveries are
     harmless: the attempt and the payment are unique per transaction. */
  router.post(DEPAY_PATHS.callback, wrap(async (req, res) => {
    const key = depayVerifyKey()
    if (!key || !paymentEnabled()) throw fail(404, 'not_found')
    if (!req.rawBody || !verifyDepaySignature(req.rawBody, req.headers['x-signature'], key)) {
      console.warn(`[depay] ${req.path} rejected: invalid x-signature`)
      throw fail(401, 'invalid_signature')
    }
    const mismatch = depayBodyMismatch(req.body)
    const out = mismatch === 'unsupported_chain' ? { recorded: false, reason: mismatch } : await recordPaymentHint(pool, req.body)
    await recordDepayDelivery(pool, { kind: 'callback', rawBody: req.rawBody, body: req.body, orderId: out.orderId ?? null,
      outcome: out.recorded ? (mismatch ? `hint_registered:${mismatch}` : 'hint_registered') : `ignored:${out.reason}` })
    res.json({ ok: true, recorded: out.recorded })
    if (!out.recorded) return
    setImmediate(async () => {
      try {
        const order = (await pool.query('SELECT id, price_usd, created_at FROM purchase_orders WHERE id=$1', [out.orderId])).rows[0]
        await verifyAndConfirm({ pool, verifier: chainVerifier(), order, userId: out.userId, txHash: out.txHash, source: 'depay_callback',
          chainId: out.chainId, attested: true, reported: out.reported })
        await audit('purchase_verified', out.userId, req, { orderId: out.orderId, txHash: out.txHash, via: 'depay_callback' })
      } catch (e) { /* recorded on the attempt; the sweep retries retryable conditions */ }
    })
  }))

  /* 4e — DePay events (attempt | processing | failed | succeeded). Signed
     like callbacks; recorded once per delivery and correlated to the order.
     Events may arrive out of order or repeatedly: 'attempt'/'processing'
     only move an awaiting order to payment_detected, 'succeeded' registers
     the transaction for on-chain verification exactly like a callback, and
     'failed' is recorded only. NO event ever marks an order paid. */
  router.post(DEPAY_PATHS.events, wrap(async (req, res) => {
    const key = depayVerifyKey()
    if (!key || !paymentEnabled()) throw fail(404, 'not_found')
    if (!req.rawBody || !verifyDepaySignature(req.rawBody, req.headers['x-signature'], key)) {
      console.warn(`[depay] ${req.path} rejected: invalid x-signature`)
      throw fail(401, 'invalid_signature')
    }
    const status = String(req.body?.status || '')
    if (!['attempt', 'processing', 'failed', 'succeeded'].includes(status)) {
      await recordDepayDelivery(pool, { kind: 'event', rawBody: req.rawBody, body: req.body, outcome: 'ignored:unknown_status' })
      return res.json({ ok: true, recorded: false })
    }
    const mismatch = depayBodyMismatch(req.body)
    let out = { recorded: false, reason: mismatch || 'status_recorded' }
    if (mismatch !== 'unsupported_chain' && ['processing', 'succeeded'].includes(status) && req.body?.transaction)
      out = await recordPaymentHint(pool, req.body)
    await recordDepayDelivery(pool, { kind: 'event', rawBody: req.rawBody, body: req.body, orderId: out.orderId ?? null,
      outcome: out.recorded ? (mismatch ? `hint_registered:${mismatch}` : 'hint_registered') : `recorded:${out.reason}` })
    res.json({ ok: true, recorded: out.recorded })
    if (!out.recorded || status !== 'succeeded') return
    setImmediate(async () => {
      try {
        const order = (await pool.query('SELECT id, price_usd, created_at FROM purchase_orders WHERE id=$1', [out.orderId])).rows[0]
        await verifyAndConfirm({ pool, verifier: chainVerifier(), order, userId: out.userId, txHash: out.txHash, source: 'depay_event',
          chainId: out.chainId, attested: true, reported: out.reported })
      } catch (e) { /* the attempt records the outcome; the sweep retries */ }
    })
  }))

  /* 5 — cancel a pending order */
  router.post('/purchases/orders/:id/cancel', routeLimit(30), requireAuth, wrap(async (req, res) => {
    if (!uuid.test(req.params.id)) throw fail(404, 'order_not_found')
    const { rows } = await pool.query(
      /* only an order with no detected payment can be cancelled by its owner:
         money that may be in flight is never silently dropped */
      `UPDATE purchase_orders SET status='cancelled' WHERE id=$1 AND user_id=$2 AND status='pending' AND lifecycle_state='awaiting_payment' RETURNING id`,
      [req.params.id, req.user.user_id])
    if (!rows[0]) throw fail(409, 'order_not_cancellable')
    await audit('purchase_order_cancelled', req.user.user_id, req, { orderId: req.params.id })
    res.json({ ok: true })
  }))

  /* 6 — purchase + payment history + invoices (session-scoped) */
  router.get('/purchases/history', routeLimit(240), requireAuth, wrap(async (req, res) => {
    const orders = (await pool.query(
      `SELECT o.id, o.status, o.lifecycle_state, o.account_size_usd, o.list_price_usd, o.discount_usd, o.price_usd,
              o.payment_required, o.payment_method, o.currency, o.created_at, o.paid_at,
              p.slug AS plan_slug, p.name AS plan_name,
              (SELECT json_build_object('txHash', pm.tx_hash, 'chainId', pm.chain_id, 'verifiedAt', pm.verified_at)
                 FROM payments pm WHERE pm.purchase_order_id=o.id ORDER BY pm.verified_at DESC LIMIT 1) AS payment,
              (SELECT json_build_object('id', i.id, 'number', i.number, 'issuedAt', i.issued_at)
                 FROM invoices i WHERE i.purchase_order_id=o.id LIMIT 1) AS invoice,
              (SELECT c.id FROM openfund_challenges c WHERE c.purchase_order_id=o.id LIMIT 1) AS challenge_id,
              cp.code AS coupon_code,
              (SELECT coalesce(sum(a.usd_micros) FILTER (WHERE a.kind='order'),0)::text FROM payment_allocations a WHERE a.purchase_order_id=o.id) AS received_micros,
              (SELECT coalesce(sum(a.usd_micros) FILTER (WHERE a.kind='excess'),0)::text FROM payment_allocations a WHERE a.purchase_order_id=o.id) AS excess_micros,
              (SELECT count(*)::int FROM payment_transactions t WHERE t.purchase_order_id=o.id) AS transactions,
              (SELECT json_agg(json_build_object('status', l.status, 'usdMicros', l.usd_micros::text) ORDER BY l.created_at)
                 FROM payment_refund_liabilities l WHERE l.purchase_order_id=o.id) AS refunds
         FROM purchase_orders o JOIN challenge_plans p ON p.id=o.challenge_plan_id
         LEFT JOIN coupons cp ON cp.id=o.coupon_id
        WHERE o.user_id=$1 ORDER BY o.created_at DESC LIMIT 100`, [req.user.user_id])).rows
    res.json({ orders: orders.map(({ received_micros, excess_micros, refunds, ...o }) => {
      const price = usdToMicros(o.price_usd), received = BigInt(received_micros || 0)
      return { ...o, received_usd: formatMicros(received), remaining_usd: o.payment_required && o.status !== 'paid' ? formatMicros(received >= price ? 0n : price - received) : '0',
        excess_usd: formatMicros(excess_micros || 0), refunds: (refunds || []).map(r => ({ status: r.status, usd: formatMicros(r.usdMicros) })) }
    }) })
  }))

  /* 7 — invoice (PDF download or JSON) */
  router.get('/invoices/:id', routeLimit(240), requireAuth, wrap(async (req, res) => {
    if (!uuid.test(req.params.id)) throw fail(404, 'invoice_not_found')
    const { rows: [inv] } = await pool.query(
      `SELECT i.id, i.number, i.total_usd, i.issued_at, i.purchase_order_id,
              u.wallet_address, u.display_name, p.name AS plan_name, o.account_size_usd, o.status AS order_status
         FROM invoices i
         JOIN openfund_users u ON u.id=i.user_id
         JOIN purchase_orders o ON o.id=i.purchase_order_id
         JOIN challenge_plans p ON p.id=o.challenge_plan_id
        WHERE i.id=$1 AND i.user_id=$2`, [req.params.id, req.user.user_id])
    if (!inv) throw fail(404, 'invoice_not_found')
    if (req.query.format === 'json') return res.json({
      id: inv.id, number: inv.number, totalUsd: inv.total_usd, issuedAt: inv.issued_at,
      purchaseOrderId: inv.purchase_order_id, planName: inv.plan_name, accountSizeUsd: inv.account_size_usd,
    })
    const pdf = invoicePdf({
      number: inv.number, issuedAt: inv.issued_at, walletAddress: inv.wallet_address,
      displayName: inv.display_name, planName: inv.plan_name,
      accountSizeUsd: inv.account_size_usd, priceUsd: inv.total_usd, orderId: inv.purchase_order_id,
    })
    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Content-Disposition', `attachment; filename="openfund-invoice-${inv.number}.pdf"`)
    res.setHeader('Cache-Control', 'no-store')
    res.end(pdf)
  }))

  /* 8 — withdrawals + reward history (requests only; no automatic payout) */
  router.get('/withdrawals', routeLimit(240), requireAuth, wrap(async (req, res) => {
    const { rows } = await pool.query(
      `SELECT w.id, w.amount_usd, w.status, w.note, w.requested_at, w.reviewed_at, w.payout_ref,
              c.id AS challenge_id, p.name AS plan_name, w.kind, w.test_mode,
              (SELECT count(*)::int FROM jsonb_array_elements(w.thread_events) WITH ORDINALITY e(value, idx)
                WHERE e.idx>w.trader_read_count AND e.value->>'role'='operator') AS unread_messages
         FROM withdrawal_requests w
         LEFT JOIN openfund_challenges c ON c.id=w.challenge_id
         LEFT JOIN challenge_plans p ON p.id=c.challenge_plan_id
        WHERE w.user_id=$1 ORDER BY w.requested_at DESC LIMIT 100`, [req.user.user_id])
    res.json({ withdrawals: rows })
  }))

  /* POST /withdrawals and /withdrawals/:id/cancel live in rewards.js:
     reward requests are computed and rule-checked by the server */

  return router
}

/**
 * Watcher → verifier → ledger bridge (payment-watcher.js `settle`). The
 * watcher only decided WHICH order a transaction is attributed to; the chain
 * verifier still proves token, receiver, sender rule, amount and finality.
 */
export function watcherSettle({ pool, verifier = null }) {
  return async ({ chain, tx, orderId, matchMethod, attested }) => {
    const o = (await pool.query(
      `SELECT o.id, o.price_usd, o.created_at, o.user_id, u.wallet_address FROM purchase_orders o JOIN openfund_users u ON u.id=o.user_id WHERE o.id=$1`, [orderId])).rows[0]
    if (!o) throw fail(404, 'order_not_found')
    const reported = attested ? (await pool.query(
      `SELECT reported FROM payment_attempts WHERE purchase_order_id=$1 AND chain_id=$2 AND tx_hash=$3 AND attested LIMIT 1`, [orderId, chain.chainId, tx.tx_hash])).rows[0]?.reported ?? null : null
    return verifyAndConfirm({ pool, verifier: verifier || defaultPaymentVerifier(), order: o, userId: o.user_id, walletAddress: o.wallet_address,
      txHash: tx.tx_hash, source: 'watcher', chainId: chain.chainId, attested, reported, matchMethod })
  }
}
