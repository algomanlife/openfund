import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { compareReferenceCatalog } from '../catalog-reference-diff.mjs'
import { PLAN_SEEDS } from '../../../apps/backend/plan-catalog.js'
const reference = JSON.parse(fs.readFileSync(new URL('../../../docs/reviews/v0.9.4/fundingpips-reference.json', import.meta.url), 'utf8'))

test('seven-model isolated comparison retains complete observations without mutating commercial seeds', () => {
 const before = JSON.stringify(PLAN_SEEDS), source = JSON.stringify(reference)
 const report = compareReferenceCatalog(reference)
 assert.equal(report.models.length, 7)
 assert.equal(report.models.filter(row => row.status === 'NO_CATALOG_MODEL').length, 3)
 for (const row of report.models) assert.deepEqual(row.reference, reference.models.find(model => model.id === row.id))
 const instant = report.models.find(row => row.id === 'zero')
 assert.equal(instant.fields.find(field => field.field === 'sizesUsd').status, 'MATCH', 'the existing 200k Instant size is preserved, not treated as a new offer')
 for (const row of report.models.filter(row => row.catalog && row.reference.basePricesUsd === null))
  assert.equal(row.fields.find(field => field.field === 'basePricesUsd').status, 'UNVERIFIED_REFERENCE')
 assert.equal(JSON.stringify(PLAN_SEEDS), before)
 assert.equal(JSON.stringify(reference), source)
})

test('comparison detects isolated fixture drift, while missing values stay unverified', () => {
 const simulated = structuredClone(PLAN_SEEDS)
 simulated.find(p => p.slug === 'standard').configuration.phase1TargetPct = 9
 simulated.find(p => p.slug === 'instant').configuration.accountSizesUsd.pop()
 const report = compareReferenceCatalog(reference, simulated)
 const standard = report.models.find(row => row.id === 'standard')
 assert.equal(standard.fields.find(field => field.field === 'targetsPct').status, 'DIFFERENT')
 assert.equal(standard.fields.find(field => field.field === 'basePricesUsd').status, 'UNVERIFIED_REFERENCE')
 assert.equal(report.models.find(row => row.id === 'zero').fields.find(field => field.field === 'sizesUsd').status, 'DIFFERENT')
 assert.throws(() => compareReferenceCatalog({ ...reference, scope: 'production' }), /Invalid isolated reference scope/)
})
