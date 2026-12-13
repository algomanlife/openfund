/* Payment watcher scan failures are logged with their whole cause (HTTP status,
 * RPC code, provider message) and never with the endpoint's API key. */
import test from 'node:test'
import assert from 'node:assert/strict'
import { HttpRequestError, RpcRequestError } from 'viem'
import { rpcErrorDetail } from '../payment-watcher.js'

const KEY = 'k3yShouldNeverBeLogged0123456789'

test('an HTTP rejection keeps its status and message, not the keyed URL', () => {
  const d = rpcErrorDetail(new HttpRequestError({ url: `https://arb-mainnet.g.alchemy.com/v2/${KEY}`, status: 401, details: 'Must be authenticated!', body: {} }))
  assert.equal(d, 'HttpRequestError status 401 Must be authenticated!')
})

test('an RPC error keeps its code once', () => {
  const d = rpcErrorDetail(new RpcRequestError({ url: `https://opt-mainnet.g.alchemy.com/v2/${KEY}`, body: {}, error: { code: -32600, message: 'JSON is not a valid request object' } }))
  assert.equal(d, 'RpcRequestError code -32600 JSON is not a valid request object')
})

test('a network failure names its cause', () => {
  const e = new TypeError('fetch failed', { cause: Object.assign(new Error('connect ECONNREFUSED 10.0.0.1:443'), { code: 'ECONNREFUSED' }) })
  assert.equal(rpcErrorDetail(e), 'TypeError fetch failed <- connect ECONNREFUSED 10.0.0.1:443')
})

test('every URL in a message is cut to its origin (path, query and credentials removed)', () => {
  const d = rpcErrorDetail(new Error(`bad answer from https://user:pw@rpc.example.com/key/${KEY}?apikey=${KEY} now`))
  assert.equal(d, 'bad answer from https://rpc.example.com/… now')
  assert.ok(!d.includes(KEY) && !d.includes('pw'))
})

test('the line is bounded', () => {
  assert.ok(rpcErrorDetail(new Error('x'.repeat(5000))).length <= 300)
  assert.equal(rpcErrorDetail(undefined), 'error')
})

test('Solana outgoing refund requires a finalized treasury transfer with sufficient recipient credit', async () => {
  const { createSolanaRefundVerifier } = await import('../solana-verification.js')
  const signature = 'fixture-signature'
  const token = 'mint'
  const treasury = 'treasury'
  const destination = 'recipient'
  const balances = (from, to, owner = treasury) => [
    { accountIndex: 0, owner, mint: token, uiTokenAmount: { amount: from } },
    { accountIndex: 1, owner: destination, mint: token, uiTokenAmount: { amount: to } },
  ]
  const tx = {
    slot: 300, blockTime: 1797100000,
    transaction: { signatures: [signature], message: {
      accountKeys: [{ pubkey: 'treasury-ata' }, { pubkey: 'recipient-ata' }],
      instructions: [{ program: 'spl-token', parsed: { type: 'transferChecked', info: {
        source: 'treasury-ata', destination: 'recipient-ata', mint: token, tokenAmount: { amount: '100' },
      } } }],
    } },
    meta: { err: null, preTokenBalances: balances('200', '0'), postTokenBalances: balances('100', '100') },
  }
  let record = tx
  const verify = createSolanaRefundVerifier({ rpc: async (method, [hash, options]) => {
    assert.equal(method, 'getTransaction')
    assert.equal(hash, signature)
    assert.equal(options.commitment, 'finalized')
    return record
  } })
  const expect = { token, treasury, destination, minAmountUnits: '100' }
  assert.equal((await verify(signature, expect)).amount, '100')
  record = { ...tx, meta: { ...tx.meta, preTokenBalances: balances('200', '0', 'other'), postTokenBalances: balances('100', '100', 'other') } }
  await assert.rejects(verify(signature, expect), /refund_transfer_mismatch/)
  record = { ...tx, meta: { ...tx.meta, postTokenBalances: balances('100', '99') } }
  await assert.rejects(verify(signature, expect), /refund_transfer_mismatch/)
  record = null
  await assert.rejects(verify(signature, expect), /tx_not_final/)
})
