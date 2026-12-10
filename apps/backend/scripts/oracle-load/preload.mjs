/**
 * Load-test preload for server.js (node --import): routes every provider
 * request to the local fake providers and refuses any other outbound request,
 * so a load test never reaches a real venue. The Gains price socket is
 * redirected through ws-shim.mjs. Never used outside scripts/oracle-load.
 */
import { registerHooks } from 'node:module'
import { providerFetch } from './providers.mjs'

const port = Number(process.env.ORACLE_LOAD_PROVIDER_PORT)
if (!Number.isInteger(port) || port <= 0) throw new Error('ORACLE_LOAD_PROVIDER_PORT is required')
const realFetch = globalThis.fetch
const providers = providerFetch(port, realFetch)
globalThis.fetch = (input, init) => {
  const url = new URL(String(input instanceof Request ? input.url : input))
  if (url.hostname === '127.0.0.1' || url.hostname === 'localhost') return realFetch(input, init)
  return providers(input, init)
}
const shim = new URL('./ws-shim.mjs', import.meta.url).href
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'ws' && /\/market-data\.js$/.test(context.parentURL || '')) return { url: shim, shortCircuit: true }
    return next(specifier, context)
  },
})
