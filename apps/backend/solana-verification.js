/**
 * Solana payment verification (non-EVM) — JSON-RPC only, no new dependency.
 *
 * A Solana payment for an order is accepted when, for the signature DePay
 * attested (or the customer submitted):
 *  - the transaction exists at the required commitment and did not fail
 *    (meta.err === null);
 *  - the receiver's balance of the configured SPL settlement mint increased
 *    by at least the order price in base units, measured from the
 *    transaction's own pre/post token balances (owner + mint), so unrelated
 *    accounts, other mints and the payer's source token never count;
 *  - the transaction's block time is not older than the order;
 *  - the commitment is "finalized" (or "confirmed" when the operator sets
 *    minConfirmations to 0 for low-value testing).
 * Signatures are base58 and case-sensitive; the caller keeps them verbatim.
 * DePay's Solana program/account (docs: DePayR1gQfD…ho1Zg) is recorded as the
 * route when present among the transaction's account keys.
 */
import { paymentError, toUnits, SOLANA_CHAIN_ID } from './payment-verification.js'

const DEPAY_SOLANA_ACCOUNT = 'DePayR1gQfDmViCPKctnZXNtUgqRwnEqMax8LX9ho1Zg'
const MEMO_PROGRAMS = new Set(['MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr', 'Memo1UhkJRfHyvLMcVucJwxXeuD728EQVDDwQDxFjZgdkx'])

/** every SPL Memo text in the transaction (top-level and inner instructions) */
export function solanaMemos(tx) {
  const out = []
  const visit = ix => {
    if (!ix) return
    const memoProgram = ix.program === 'spl-memo' || MEMO_PROGRAMS.has(String(ix.programId || ''))
    if (memoProgram && typeof ix.parsed === 'string') out.push(ix.parsed)
  }
  for (const ix of tx?.transaction?.message?.instructions || []) visit(ix)
  for (const inner of tx?.meta?.innerInstructions || []) for (const ix of inner.instructions || []) visit(ix)
  return out
}

export function analyzeSolanaPayment(tx, expect) {
  if (!tx) throw paymentError(409, 'tx_pending', { retryable: true })
  if (!tx.meta || tx.meta.err !== null) throw paymentError(400, 'tx_not_successful')
  const keys = (tx.transaction?.message?.accountKeys || []).map(k => (typeof k === 'string' ? k : k.pubkey))
  const feePayer = keys[0] || null
  if (expect.requireSender !== false && feePayer !== expect.from) throw paymentError(400, 'wrong_sender')
  /* a customer-submitted (manual) Solana payment cannot be tied to the
     customer's EVM sign-in wallet, so it must carry the order reference in
     an SPL Memo; without it anyone could claim someone else's transfer */
  if (expect.memo) {
    const want = String(expect.memo).toLowerCase()
    if (!solanaMemos(tx).some(m => m.toLowerCase().includes(want))) throw paymentError(400, 'memo_missing')
  }
  const owned = list => (list || []).filter(b => b.owner === expect.receiver && b.mint === expect.token)
  const sum = list => owned(list).reduce((acc, b) => acc + BigInt(b.uiTokenAmount?.amount || '0'), 0n)
  const received = sum(tx.meta.postTokenBalances) - sum(tx.meta.preTokenBalances)
  if (received <= 0n) {
    const anyToReceiver = (tx.meta.postTokenBalances || []).some(b => b.owner === expect.receiver)
    throw paymentError(400, anyToReceiver ? 'wrong_token' : 'wrong_receiver')
  }
  const min = BigInt(expect.minAmountUnits)
  if (received < min && !expect.allowPartial) throw paymentError(400, 'insufficient_amount', { received: received.toString() })
  return {
    txHash: expect.signature, chainId: SOLANA_CHAIN_ID, blockNumber: Number(tx.slot), blockHash: null,
    fromAddress: feePayer, toAddress: expect.receiver, amount: received.toString(), tokenAddress: expect.token,
    route: keys.includes(DEPAY_SOLANA_ACCOUNT) ? 'depay_solana' : 'direct', contract: null,
    overpaymentUnits: received > min ? (received - min).toString() : '0',
    blockTimestamp: tx.blockTime ? new Date(tx.blockTime * 1000).toISOString() : null,
  }
}

/** `rpc(method, params)` is injectable for tests; production posts JSON-RPC to rpcUrl */
function solanaRpc(rpcUrl) {
  return async (method, params) => {
    /* one dedicated endpoint or an ordered failover list */
    const urls = (Array.isArray(rpcUrl) ? rpcUrl : [rpcUrl]).filter(Boolean)
    if (!urls.length) throw paymentError(503, 'payment_misconfigured', { retryable: false, detail: 'rpc_url_missing' })
    let last = null
    for (const url of urls) {
      try {
        const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(8000),
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })
        const body = res.ok ? await res.json().catch(() => null) : null
        if (body && !body.error) return body.result
        last = String(body?.error?.message || res.status).slice(0, 120)
      } catch { last = 'network' }
    }
    throw paymentError(503, 'rpc_unavailable', { retryable: true, detail: last })
  }
}
export function createSolanaVerifier({ rpcUrl, rpc = solanaRpc(rpcUrl) } = {}) {
  const decimalsCache = new Map()

  return async function verify(signature, expect) {
    if (!expect.token) throw paymentError(400, 'native_payment_unsupported')
    const commitment = (expect.minConfirmations ?? 1) > 0 ? 'finalized' : 'confirmed'
    let decimals = expect.tokenDecimals
    if (decimals == null) {
      if (!decimalsCache.has(expect.token)) {
        const supply = await rpc('getTokenSupply', [expect.token])
        decimalsCache.set(expect.token, Number(supply?.value?.decimals))
      }
      decimals = decimalsCache.get(expect.token)
    }
    if (!Number.isInteger(decimals)) throw paymentError(503, 'payment_misconfigured', { retryable: false, detail: 'mint_decimals_unknown' })
    const minAmountUnits = toUnits(expect.priceUsd, decimals)
    const tx = await rpc('getTransaction', [signature, { encoding: 'jsonParsed', commitment, maxSupportedTransactionVersion: 0 }])
    if (!tx) throw paymentError(409, commitment === 'finalized' ? 'tx_not_final' : 'tx_pending', { retryable: true })
    const result = analyzeSolanaPayment(tx, { ...expect, signature, minAmountUnits })
    if (result.blockTimestamp && new Date(result.blockTimestamp).getTime() < expect.notBefore) throw paymentError(400, 'tx_too_old')
    return { ...result, confirmations: commitment === 'finalized' ? 'finalized' : 'confirmed', requiredConfirmations: commitment, tokenDecimals: decimals, minAmountUnits }
  }
}

/** Verify an outgoing finalized SPL transfer from treasury-owned accounts. */
export function createSolanaRefundVerifier({ rpcUrl, rpc = solanaRpc(rpcUrl) } = {}) {
  return async (signature, { treasury, destination, token, minAmountUnits }) => {
    const tx = await rpc('getTransaction', [signature, {
      encoding: 'jsonParsed', commitment: 'finalized', maxSupportedTransactionVersion: 0,
    }])
    if (!tx) throw paymentError(409, 'tx_not_final', { retryable: true })
    if (!tx.meta || tx.meta.err !== null || tx.transaction?.signatures?.[0] !== signature)
      throw paymentError(409, 'refund_transaction_invalid')
    const keys = tx.transaction.message.accountKeys.map(key => typeof key === 'string' ? key : key.pubkey)
    const owners = new Map()
    for (const b of [...(tx.meta.preTokenBalances ?? []), ...(tx.meta.postTokenBalances ?? [])]) {
      if (b.mint !== token || !b.owner) continue
      const key = keys[b.accountIndex]
      if (!key) continue
      if (owners.has(key) && owners.get(key) !== b.owner) owners.set(key, null)
      else owners.set(key, b.owner)
    }
    let amount = 0n
    const instructions = [
      ...(tx.transaction.message.instructions ?? []),
      ...(tx.meta.innerInstructions ?? []).flatMap(group => group.instructions ?? []),
    ]
    for (const ix of instructions) {
      if (!['spl-token', 'spl-token-2022'].includes(ix.program) || !['transfer', 'transferChecked'].includes(ix.parsed?.type)) continue
      const info = ix.parsed.info
      if (!info || owners.get(info.source) !== treasury || owners.get(info.destination) !== destination || info.source === info.destination) continue
      if (info.mint && info.mint !== token) continue
      const units = info.tokenAmount?.amount ?? info.amount
      if (typeof units === 'string' && /^\d+$/.test(units)) amount += BigInt(units)
    }
    // Require the recipient's net credit, including for Token-2022 transfer
    // fees and transactions with additional outgoing instructions.
    const balance = list => (list ?? []).filter(b => b.owner === destination && b.mint === token)
      .reduce((total, b) => total + BigInt(b.uiTokenAmount.amount), 0n)
    const netCredit = balance(tx.meta.postTokenBalances) - balance(tx.meta.preTokenBalances)
    if (netCredit < amount) amount = netCredit
    if (amount < BigInt(minAmountUnits)) throw paymentError(409, 'refund_transfer_mismatch')
    return {
      txHash: signature, amount: amount.toString(), blockNumber: String(tx.slot),
      blockTimestamp: tx.blockTime == null ? null : new Date(tx.blockTime * 1000).toISOString(),
      finality: 'finalized',
    }
  }
}
