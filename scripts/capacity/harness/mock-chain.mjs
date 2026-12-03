/**
 * Minimal local EVM JSON-RPC for the A14 purchase-path load test: answers the
 * read calls the payment watcher makes with an empty chain (no transfers), so
 * the backend's wallet method is configured without any network. It is a
 * fixture: nothing here is evidence of real payment acceptance.
 * Usage: node mock-chain.mjs [port=18091]
 */
import http from 'node:http'
const port = Number(process.argv[2] || 18091)
const start = Date.now()
const head = () => '0x' + (1000 + Math.floor((Date.now() - start) / 250)).toString(16)
const answer = ({ method }) => {
  switch (method) {
    case 'eth_chainId': return '0xa4b1'
    case 'net_version': return '42161'
    case 'eth_blockNumber': return head()
    case 'eth_getLogs': return []
    case 'eth_getBlockByNumber': return { number: head(), hash: '0x' + '1'.repeat(64), parentHash: '0x' + '0'.repeat(64), timestamp: '0x' + Math.floor(Date.now() / 1000).toString(16), transactions: [] }
    case 'eth_getTransactionReceipt': case 'eth_getTransactionByHash': return null
    case 'eth_call': return '0x' + '0'.repeat(64)
    default: return null
  }
}
http.createServer((req, res) => {
  let body = ''
  req.on('data', c => { body += c })
  req.on('end', () => {
    let out
    try {
      const msg = JSON.parse(body || '{}')
      out = Array.isArray(msg) ? msg.map(m => ({ jsonrpc: '2.0', id: m.id, result: answer(m) })) : { jsonrpc: '2.0', id: msg.id, result: answer(msg) }
    } catch { out = { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'parse error' } } }
    res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(out))
  })
}).listen(port, '127.0.0.1', () => console.log(`mock chain on :${port}`))
