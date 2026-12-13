/**
 * Openfund — on-chain payment verification (ADR 0009, amended by ADR 0018).
 *
 * Two layers, deliberately separated so the security-critical rules are
 * testable with deterministic receipt fixtures and no network:
 *
 *  1. analyzePayment(): a PURE function. Given a transaction, its receipt
 *     and the order expectation it either returns the evidence of record
 *     or throws a coded error. No I/O.
 *  2. createRpcVerifier(): fetches the chain facts through a dedicated RPC
 *     endpoint (never the public fallback), checks finality and reorg
 *     safety, then delegates to analyzePayment().
 *
 * PAYMENT-CORRELATION POLICY (documented in docs/payments/VERIFICATION.md)
 *  - The transaction must be SIGNED BY the authenticated wallet
 *    (tx.from === wallet). Another account's payment can never satisfy an
 *    order, and neither can a smart-contract wallet (unsupported, explicit).
 *  - Only the single approved ERC-20 (a USD stablecoin) counts. Native
 *    value is never converted to USD: native payments are refused in
 *    production and only exist on non-production test chains.
 *  - The transaction must target the token contract itself (direct
 *    transfer) or an operator-approved router (PURCHASE_ROUTER_ADDRESSES,
 *    e.g. the DePay Payment Router). Anything else is refused.
 *  - The amount is the SUM of Transfer logs emitted by the approved token
 *    contract whose recipient is the merchant receiver AND whose sender is
 *    the payer or an approved router. Unrelated transfers (other tokens,
 *    other recipients, third-party senders) never count, and the first log
 *    is never assumed to be "the" payment.
 *  - A transaction hash is single-use across the system (payments UNIQUE
 *    chain_id+tx_hash) and must be mined after the order was created.
 */
import { createPublicClient, http, fallback, erc20Abi, TransactionReceiptNotFoundError } from 'viem'
import { sepolia, arbitrum, mainnet, base, optimism, polygon, bsc, avalanche, gnosis, worldchain } from 'viem/chains'

export const TRANSFER_TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'

/** EVM chains an operator may configure. DePay itself serves mainnets only. */
export const SUPPORTED_CHAINS = new Map([sepolia, arbitrum, mainnet, base, optimism, polygon, bsc, avalanche, gnosis, worldchain].map(c => [c.id, c]))
export const MAINNET_CHAIN_IDS = new Set([mainnet.id, arbitrum.id, base.id, optimism.id, polygon.id, bsc.id, avalanche.id, gnosis.id, worldchain.id])

/** Solana has no EVM chain id; 501 (its SLIP-44 coin type) is Openfund's
 *  internal identifier for it in chain_id columns. */
export const SOLANA_CHAIN_ID = 501

/** DePay blockchain identifiers → chain ids. Identifiers follow DePay's
 *  documented examples (https://depay.com/docs/payments/integrate/button/);
 *  "worldchain" is used in DePay's validation and deployment pages but is not
 *  shown in the button example — confirm it in the DePay dashboard. */
export const DEPAY_BLOCKCHAINS = Object.freeze({
  ethereum: 1, bsc: 56, polygon: 137, avalanche: 43114, gnosis: 100,
  arbitrum: 42161, optimism: 10, base: 8453, worldchain: 480, solana: SOLANA_CHAIN_ID,
})
/** public block-explorer links (viem chain metadata; Solscan for Solana) */
const SOLANA_EXPLORER = 'https://solscan.io'
export function explorerBaseFor(chainId) {
  if (Number(chainId) === SOLANA_CHAIN_ID) return SOLANA_EXPLORER
  return SUPPORTED_CHAINS.get(Number(chainId))?.blockExplorers?.default?.url || null
}
export const explorerAddressUrlFor = (chainId, address) => {
  const base = explorerBaseFor(chainId)
  return base && address ? `${base}/${Number(chainId) === SOLANA_CHAIN_ID ? 'account' : 'address'}/${address}` : null
}
export const explorerTokenUrlFor = (chainId, token) => {
  const base = explorerBaseFor(chainId)
  return base && token ? `${base}/token/${token}` : null
}
export const chainNameOf = chainId => Number(chainId) === SOLANA_CHAIN_ID ? 'Solana' : (SUPPORTED_CHAINS.get(Number(chainId))?.name || null)

export const blockchainOf = chainId =>Object.keys(DEPAY_BLOCKCHAINS).find(k => DEPAY_BLOCKCHAINS[k] === Number(chainId)) || null
export const isEvmChain = chainId => SUPPORTED_CHAINS.has(Number(chainId))

/** transaction id formats: EVM hash (case-insensitive) vs Solana signature (base58, case-sensitive) */
export const EVM_TX_RE = /^0x[0-9a-f]{64}$/i
export const SOLANA_SIG_RE = /^[1-9A-HJ-NP-Za-km-z]{64,90}$/
export const normalizeTxId = (chainId, tx) => {
  const v = String(tx || '').trim()
  if (Number(chainId) === SOLANA_CHAIN_ID) return SOLANA_SIG_RE.test(v) ? v : null
  return EVM_TX_RE.test(v) ? v.toLowerCase() : null
}

export const paymentError = (status, error, extra = {}) =>
  Object.assign(new Error(error), { status, isPaymentError: true, ...extra })

const lc = v => String(v || '').toLowerCase()
const padAddress = a => '0x' + '0'.repeat(24) + lc(a).slice(2)
const topicAddress = t => ('0x' + String(t || '').slice(26)).toLowerCase()

/** exact USD-decimal-string → smallest unit (float math would lose precision) */
export function toUnits(usd, decimals) {
  const [i, f = ''] = String(usd).split('.')
  if (!/^\d+$/.test(i) || !/^\d*$/.test(f)) throw paymentError(400, 'invalid_price')
  if (f.length > decimals) {
    if (/[^0]/.test(f.slice(decimals))) throw paymentError(400, 'price_precision')
  }
  return (BigInt(i) * 10n ** BigInt(decimals) + BigInt((f + '0'.repeat(decimals)).slice(0, decimals) || '0')).toString()
}

/**
 * Pure verification of a mined payment.
 * @param {{tx:object, receipt:object}} chain   transaction + receipt facts
 * @param {object} expect
 *   chainId, receiver, token|null, from, routers:string[], minAmountUnits (string),
 *   allowNative:boolean
 */
export function analyzePayment({ tx, receipt }, expect) {
  if (!receipt || receipt.status !== 'success') throw paymentError(400, 'tx_not_successful')
  if (!tx || !tx.from) throw paymentError(400, 'tx_not_found')
  /* the sender must be the customer's own wallet — except for payments that
     DePay attested for this order in a signed callback/event
     (requireSender:false): the payer may then use any wallet */
  const requireSender = expect.requireSender !== false
  const payer = requireSender ? lc(expect.from) : lc(tx.from), receiver = lc(expect.receiver)
  if (requireSender && lc(tx.from) !== payer) throw paymentError(400, 'wrong_sender')
  const routers = new Set((expect.routers || []).map(lc))
  const min = BigInt(expect.minAmountUnits)

  /* ---- native value path (test chains only) ---- */
  if (!expect.token) {
    if (!expect.allowNative) throw paymentError(400, 'native_payment_unsupported')
    if (lc(tx.to) !== receiver) throw paymentError(400, 'wrong_receiver')
    if (expect.requiredTransferSender && lc(tx.from) !== lc(expect.requiredTransferSender)) throw paymentError(400, 'wrong_sender')
    const amount = BigInt(tx.value || 0n)
    if (amount === 0n || (amount < min && !expect.allowPartial)) throw paymentError(400, 'insufficient_amount', { received: amount.toString() })
    return evidence({ tx, receipt, expect, amount, toAddress: receiver, route: 'native' })
  }

  /* ---- ERC-20 path ---- */
  const token = lc(expect.token)
  const target = lc(tx.to)
  const direct = target === token
  /* Smart-contract wallets (Safe, ERC-4337 accounts, Coinbase Smart Wallet…)
     submit the transaction through their own contract or an EntryPoint, so
     tx.to is neither the token nor the router. That is accepted ONLY for a
     payment DePay attested for this order in a signed delivery, and then
     only Transfer logs sent by an approved DePay router or by the paying
     account DePay reported (expect.attestedSender) count. A customer-
     submitted hash (requireSender) keeps the strict target rule. */
  const contractWallet = !direct && !routers.has(target)
  const attestedSender = !requireSender && expect.attestedSender ? lc(expect.attestedSender) : null
  if (contractWallet && (requireSender || (!routers.size && !attestedSender)))
    throw paymentError(400, 'unapproved_contract', { target })

  const allowedSenders = contractWallet
    ? new Set([...routers, ...(attestedSender ? [attestedSender] : [])])
    : new Set([payer, ...routers, ...(attestedSender ? [attestedSender] : [])])
  let received = 0n, anyToReceiver = false, tokenToReceiver = false
  for (const log of receipt.logs || []) {
    if (log.removed) continue
    if (lc(log.topics?.[0]) !== TRANSFER_TOPIC || log.topics.length !== 3) continue
    if (topicAddress(log.topics[2]) !== receiver) continue
    anyToReceiver = true
    if (lc(log.address) !== token) continue
    tokenToReceiver = true
    const sender = topicAddress(log.topics[1])
    if (!allowedSenders.has(sender) || (expect.requiredTransferSender && sender !== lc(expect.requiredTransferSender))) continue
    received += BigInt(log.data)
  }
  if (received === 0n) {
    /* approved token reached the receiver but not from the payer/router →
       an unrelated third-party transfer must never satisfy the order */
    throw paymentError(400, tokenToReceiver ? 'transfer_not_from_payer' : anyToReceiver ? 'wrong_token' : 'wrong_receiver')
  }
  /* Openfund Pay (expect.allowPartial): a verified amount below the order
     total is EVIDENCE, not a rejection — the ledger records it as a partial
     payment and the customer completes the remaining balance */
  if (received < min && !expect.allowPartial) throw paymentError(400, 'insufficient_amount', { received: received.toString() })
  return evidence({ tx, receipt, expect, amount: received, toAddress: receiver, route: direct ? 'direct' : contractWallet ? 'contract_wallet' : 'router' })
}

function evidence({ tx, receipt, expect, amount, toAddress, route }) {
  const min = BigInt(expect.minAmountUnits)
  return {
    txHash: lc(receipt.transactionHash || tx.hash),
    chainId: expect.chainId,
    blockNumber: Number(receipt.blockNumber),
    blockHash: receipt.blockHash ?? null,
    fromAddress: lc(tx.from),
    toAddress,
    amount: amount.toString(),
    tokenAddress: expect.token ? lc(expect.token) : null,
    route,
    contract: lc(tx.to),
    overpaymentUnits: amount > min ? (amount - min).toString() : '0',
    shortfallUnits: amount < min ? (min - amount).toString() : '0',
  }
}

/* ---------------------------------------------------------------- RPC --- */

/** one dedicated endpoint, or an ordered list with automatic failover
 *  (PURCHASE_RPC_URLS values may be a string or an array of strings) */
export function rpcTransport(url) {
  const urls = (Array.isArray(url) ? url : [url]).filter(u => typeof u === 'string' && u)
  if (urls.length <= 1) return http(urls[0], { timeout: 8000, retryCount: 1 })
  return fallback(urls.map(u => http(u, { timeout: 8000, retryCount: 0 })), { rank: false, retryCount: 1 })
}

const isNotFound = e =>
  e instanceof TransactionReceiptNotFoundError || e?.name === 'TransactionReceiptNotFoundError' ||
  e?.name === 'TransactionNotFoundError'

/**
 * Chain access boundary. `client` is injectable for tests; production
 * builds a client from the dedicated PURCHASE_RPC_URL.
 */
export function createRpcVerifier({ rpcUrl, rpcUrls = {}, clientFactory } = {}) {
  const clients = new Map()
  const decimalsCache = new Map()
  const chainChecked = new Set()

  const clientFor = chainId => {
    if (clients.has(chainId)) return clients.get(chainId)
    const chain = SUPPORTED_CHAINS.get(chainId)
    if (!chain) throw paymentError(400, 'unsupported_chain')
    /* per-chain dedicated endpoint (PURCHASE_RPC_URLS), else the legacy single one */
    const url = rpcUrls[chainId] || rpcUrls[blockchainOf(chainId)] || rpcUrl
    if (!url && !clientFactory) throw paymentError(503, 'payment_misconfigured', { retryable: false, detail: 'rpc_url_missing' })
    const client = clientFactory
      ? clientFactory(chain)
      : createPublicClient({ chain, transport: rpcTransport(url) })
    clients.set(chainId, client)
    return client
  }

  const rpc = async fn => {
    try { return await fn() } catch (e) {
      if (e?.isPaymentError) throw e /* viem HTTP errors also carry .status — only our own errors pass through */
      if (isNotFound(e)) throw paymentError(409, 'tx_pending', { retryable: true })
      throw paymentError(503, 'rpc_unavailable', { retryable: true })
    }
  }

  /** token decimals are read from the contract and cross-checked */
  async function resolveDecimals(client, chainId, token, configured) {
    const key = `${chainId}:${lc(token)}`
    if (!decimalsCache.has(key)) {
      const d = await rpc(() => client.readContract({ address: token, abi: erc20Abi, functionName: 'decimals' }))
      decimalsCache.set(key, Number(d))
    }
    const onchain = decimalsCache.get(key)
    if (configured != null && Number(configured) !== onchain)
      throw paymentError(503, 'payment_misconfigured', { retryable: false, detail: `decimals_mismatch:${onchain}` })
    return onchain
  }

  /**
   * @param {string} txHash
   * @param {object} expect  chainId, receiver, token|null, tokenDecimals?, priceUsd (string),
   *                         from, routers, allowNative, notBefore (ms), minConfirmations
   */
  return async function verify(txHash, expect) {
    const client = clientFor(expect.chainId)
    if (!chainChecked.has(expect.chainId)) {
      const id = await rpc(() => client.getChainId())
      if (Number(id) !== expect.chainId) throw paymentError(503, 'payment_misconfigured', { retryable: false, detail: 'rpc_chain_mismatch' })
      chainChecked.add(expect.chainId)
    }
    const decimals = expect.token
      ? await resolveDecimals(client, expect.chainId, expect.token, expect.tokenDecimals)
      : 18
    /* refund confirmation passes the liability's exact base units */
    const minAmountUnits = expect.minUnitsOverride != null ? String(BigInt(expect.minUnitsOverride)) : toUnits(expect.priceUsd, decimals)

    const receipt = await rpc(() => client.getTransactionReceipt({ hash: txHash }))
    const tx = await rpc(() => client.getTransaction({ hash: txHash }))
    const result = analyzePayment({ tx, receipt }, { ...expect, minAmountUnits })

    /* reorg safety: the receipt's block must still be canonical */
    const block = await rpc(() => client.getBlock({ blockNumber: receipt.blockNumber }))
    if (lc(block.hash) !== lc(receipt.blockHash)) throw paymentError(409, 'tx_reorged', { retryable: true })
    if (Number(block.timestamp) * 1000 < expect.notBefore) throw paymentError(400, 'tx_too_old')
    const head = await rpc(() => client.getBlockNumber({ cacheTime: 0 }) /* never a cached head: finality must use the live tip */)
    const confirmations = Number(head - receipt.blockNumber) + 1
    if (confirmations < (expect.minConfirmations || 0))
      throw paymentError(409, 'tx_not_final', { retryable: true, confirmations, required: expect.minConfirmations })

    return {
      ...result,
      blockTimestamp: new Date(Number(block.timestamp) * 1000).toISOString(),
      confirmations,
      requiredConfirmations: expect.minConfirmations || 0,
      tokenDecimals: expect.token ? decimals : 18,
      minAmountUnits,
    }
  }
}

export { padAddress }
