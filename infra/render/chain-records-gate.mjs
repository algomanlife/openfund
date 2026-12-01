/**
 * On-chain recording guard (owner decision 2026-12-01: recording is ALWAYS on).
 *
 * Returns the problems that would let recording be switched off or shipped
 * half-configured:
 *   - render.yaml must declare CHAIN_RECORDS_ENABLED exactly once, as the
 *     literal "1", on the API service and nowhere else;
 *   - when the chain-records worker is in the release payload, every
 *     environment variable it needs must be declared on the API service.
 *
 * Used by infra/render/validate-blueprint.mjs (CI) and scripts/release/build.mjs.
 */
export const CHAIN_RECORDS_COMPONENT = 'apps/backend/chain-records.js'

/* sync:false = the owner enters the value in Render; it is never in Git */
export const CHAIN_RECORDS_PROMPTED = Object.freeze([
  'CHAIN_RECORDS_PRIVATE_KEY',
  'CHAIN_RECORDS_CERTIFICATE_ADDRESS',
  'CHAIN_RECORDS_LEDGER_ADDRESS',
  'CHAIN_RECORDS_IMAGE_ADDRESS',
  'CHAIN_RECORDS_ACCOUNT_ADDRESS',
])

export function chainRecordsProblems(blueprint, payloadFiles) {
  const problems = []
  const services = blueprint?.services ?? []
  const entries = services.flatMap(s => (s.envVars ?? []).filter(v => v?.key?.startsWith('CHAIN_RECORDS_')).map(v => ({ service: s.name, ...v })))
  for (const group of blueprint?.envVarGroups ?? [])
    for (const v of group.envVars ?? []) if (v?.key === 'CHAIN_RECORDS_ENABLED') problems.push(`CHAIN_RECORDS_ENABLED must not be declared in the env group "${group.name}"`)

  const enabled = entries.filter(v => v.key === 'CHAIN_RECORDS_ENABLED')
  if (enabled.length !== 1 || enabled[0].service !== 'openfund')
    problems.push(`CHAIN_RECORDS_ENABLED must be declared exactly once, on service "openfund" (found ${enabled.length}: ${enabled.map(v => v.service).join(', ') || 'none'})`)
  for (const v of enabled)
    if (v.value !== '1') problems.push(`CHAIN_RECORDS_ENABLED must be the literal "1": on-chain recording is always enabled (found ${JSON.stringify(v.value ?? null)})`)

  if (payloadFiles.includes(CHAIN_RECORDS_COMPONENT)) {
    const own = key => entries.filter(v => v.service === 'openfund' && v.key === key)
    for (const key of CHAIN_RECORDS_PROMPTED) {
      const [v, extra] = own(key)
      if (!v) problems.push(`${CHAIN_RECORDS_COMPONENT} is in the release payload but ${key} is not declared on service "openfund"`)
      else if (extra || v.sync !== false || 'value' in v) problems.push(`${key} must be declared once with sync: false`)
    }
    const chain = own('CHAIN_RECORDS_CHAIN_ID')
    if (chain.length !== 1 || String(chain[0].value) !== '421614') problems.push('CHAIN_RECORDS_CHAIN_ID must be declared once as "421614" (Arbitrum Sepolia)')
  }
  return problems
}
