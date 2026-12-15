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
