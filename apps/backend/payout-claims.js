/* Payout transaction claims: one settlement transaction hash pays exactly one
   settlement obligation (reward, IB share or fee refund). With one global region (ADR 0071) the claim is a local
   insert; the former cross-region claim over the sync API was removed. */
const fail = (status, message) => Object.assign(new Error(message), { status })

export async function claimPayoutTransaction(db, { hash, requestId, region = 'GLOBAL' }) {
  const inserted = await db.query(
    `INSERT INTO payout_transaction_claims(tx_hash,request_id,home_region) VALUES ($1,$2,$3)
     ON CONFLICT DO NOTHING RETURNING request_id`, [hash, requestId, region])
  if (inserted.rowCount) return
  const { rows: [existing] } = await db.query(
    'SELECT request_id,home_region FROM payout_transaction_claims WHERE tx_hash=$1', [hash])
  if (existing?.request_id !== requestId || existing.home_region !== region)
    throw fail(409, 'payout_transaction_already_claimed')
}

export function createPayoutClaimClient() {
  return (db, { hash, requestId }) => claimPayoutTransaction(db, { hash, requestId, region: 'GLOBAL' })
}
