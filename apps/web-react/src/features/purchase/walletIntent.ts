export interface Intent { id: string, orderId: string, chainId: number, token: `0x${string}`, tokenSymbol: string | null, tokenDecimals: number, receiver: `0x${string}`, amountUnits: string, amount: string, amountUsd: string, payer: string, expiresAt: string }

export function matchesIntent(intent: Intent, orderId: string, payer: string | undefined, chainId: number, remaining: string) {
  return !!payer && intent.orderId === orderId && intent.chainId === chainId &&
    intent.payer.toLowerCase() === payer.toLowerCase() && Date.parse(intent.expiresAt) > Date.now() &&
    Number(remaining) > 0 && Number(intent.amountUsd) === Number(remaining)
}

export function sameTransfer(a: Intent, b: Intent) {
  return a.token.toLowerCase() === b.token.toLowerCase() && a.tokenDecimals === b.tokenDecimals &&
    a.receiver.toLowerCase() === b.receiver.toLowerCase() && a.amountUnits === b.amountUnits
}

export function acknowledged(response: { ok: boolean, data?: { orderId?: string, txHash?: string } | null } | null, orderId: string, hash: string) {
  return response?.ok && response.data?.orderId === orderId && response.data.txHash?.toLowerCase() === hash.toLowerCase()
}

export interface WalletAttempt { tx_hash: string, chain_id: number, status: string, error_code: string | null }

/** What the server knows about one broadcast transfer. Only a transaction that
 *  reverted on-chain moved no money, so only `failed` allows another payment;
 *  every other refusal, and silence, may mean the money has arrived. */
export function broadcastState(attempts: WalletAttempt[], hash: string | null): 'failed' | 'confirmed' | 'unknown' {
  const a = hash && attempts.find(x => x.tx_hash.toLowerCase() === hash.toLowerCase())
  if (!a) return 'unknown'
  return a.status === 'rejected' && a.error_code === 'tx_not_successful' ? 'failed' : a.status === 'confirmed' ? 'confirmed' : 'unknown'
}

/** Only the latest request of a mounted checkout may publish its response. */
export function checkoutReads() {
  let generation = 0
  return {
    invalidate() { generation++ },
    begin(order: string) {
      const ticket = ++generation
      return (returnedOrder: string) => ticket === generation && order === returnedOrder
    },
  }
}
