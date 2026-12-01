/* Generates informational research only. Never imported by commercial code. */
import fs from 'node:fs'
import { compareReferenceCatalog } from './catalog-reference-diff.mjs'
const input = 'docs/reviews/v0.9.4/fundingpips-reference.json'
const output = 'docs/reviews/v0.9.4/RULEBOOK_COMPARISON.md'
const reference = JSON.parse(fs.readFileSync(input, 'utf8'))
if (reference.scope !== 'informational-and-isolated-simulation-only' || reference.models.length !== 7) throw Error('Invalid research fixture scope')
for (const model of reference.models) {
  if (!model.source.startsWith('https://help.fundingpips.com/') || !model.verifiedAt) throw Error('Missing primary provenance')
  if (model.priceVerification !== 'verified-free' && model.basePricesUsd !== null) throw Error('Unverified paid base price cannot be inferred')
}
const pct = values => values.length ? values.join(' / ') : 'No evaluation'
const lines = [
  '# Rulebook and catalog comparison', '',
  'Verified 2026-11-30 from the linked primary help articles. Original factual summaries, not copied policy wording.',
  'Research and isolated simulation only. No active pricing, leverage, eligibility or frozen account rules were changed.', '',
  'The requested objectives page returned HTTP 403. Paid undiscounted base prices are UNVERIFIED, not zero and not historical promotional prices.', '',
  '| Reference model | Sizes USD | Undiscounted base price USD | Targets % | Daily loss % | Max loss % / mode | Minimum days | FX leverage |',
  '| --- | --- | --- | --- | --- | --- | --- | --- |',
  ...reference.models.map(m => '| [' + m.name + '](' + m.source + ') | ' + (m.sizesUsd?.join(', ') ?? 'UNVERIFIED full range') +
    ' | ' + (m.basePricesUsd === null ? 'UNVERIFIED' : String(m.basePricesUsd)) + ' | ' + pct(m.targetsPct) + ' | ' + pct(m.dailyLossPct) +
    ' | ' + m.maxLossPct + ' / ' + m.drawdown + ' | ' + m.minimumDays + ' | ' + (m.forexLeverage ? String(m.forexLeverage) + 'x' : 'Selected parent model') + ' |'),
  '', '## Variants and source discrepancies', '',
  ...reference.models.flatMap(m => ['- **' + m.name + ':** ' + m.rewards + '.', ...[m.leverageCaveat, m.sizeCaveat, m.variantCaveat].filter(Boolean).map(value => '  ' + value)]),
  '', ...reference.discrepancies.map(value => '- ' + value), '',
  '## Openfund authority and cross-surface consistency', '',
  '- Source catalog: apps/web-react/src/data/challengePlans.ts; backend mirror: apps/backend/plan-catalog.js. Neither imports this reference fixture.',
  '- Rulebook and whitepaper table blocks read the shared catalog; product-rules tests compare catalog, seed and normalized engine rules.',
  '- Account rules_snapshot is authoritative after purchase. New reference observations do not mutate historical snapshots.',
  '- Standard, One-phase, Instant and Free Trial are existing mappings. Pro, Flex and Labs reference rows do not create Openfund offers.',
  '- Current Openfund catalog retains news/holding conduct, inactivity and rewardCycles. Earlier dated research describing their absence is historical.',
  '- Primary source leverage is model/phase/variant-specific. The detailed matrices remain in fundingpips-reference.json; never substitute a single marketing ratio for all assets.',
  '- Native-language review and undiscounted paid price verification remain open. The existing product-rule and locale contracts must stay green.',
  '', 'Machine-readable source: [fundingpips-reference.json](fundingpips-reference.json).',
  'Regenerate with node scripts/reviews/rulebook-reference.mjs --write; --check rejects drift.', '',
]
const comparison = compareReferenceCatalog(reference)
lines.push('## Field comparison against the existing catalog', '',
  'All seven source observations and complete mapped catalog configurations are retained in [catalog-reference-diff.json](catalog-reference-diff.json).',
  'DIFFERENT describes an observed difference, not authority to alter Openfund. Unverified prices stay unverified; textual variants require review.', '',
  '| Reference model | Existing catalog model | Observed differences | Unverified / variant review |',
  '| --- | --- | --- | --- |',
  ...comparison.models.map(row => '| ' + row.reference.name + ' | ' + (row.catalog?.slug ?? 'NO CATALOG MODEL') + ' | ' +
    (row.catalog ? row.fields.filter(f => f.status === 'DIFFERENT').map(f => f.field).join(', ') || 'No direct numeric difference' : 'Entire model absent; no sellable offer created') + ' | ' +
    (row.catalog ? row.fields.filter(f => !['MATCH', 'DIFFERENT'].includes(f.status)).map(f => f.field + ': ' + f.status).join(', ') : 'All reference fields retained for isolated review') + ' |'), '')
const rendered = lines.join('\n')
const comparisonFile = 'docs/reviews/v0.9.4/catalog-reference-diff.json'
const comparisonText = JSON.stringify(comparison, null, 2) + '\n'
if (process.argv.includes('--write')) { fs.writeFileSync(output, rendered); fs.writeFileSync(comparisonFile, comparisonText) }
else {
  if (fs.readFileSync(output, 'utf8') !== rendered) throw Error('Rulebook reference report is stale')
  if (fs.readFileSync(comparisonFile, 'utf8') !== comparisonText) throw Error('Catalog comparison is stale')
}
console.log('Seven-model isolated source/catalog comparison and provenance validated')
