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
