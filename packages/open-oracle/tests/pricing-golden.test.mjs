import test from 'node:test';
import assert from 'node:assert/strict';
import { calculatePrice, DEFAULT_CONFIG } from '../src/pricing.ts';
import { SERVICE_CONFIG } from '../src/service.mjs';
import { TIME } from './helpers.mjs';
import { goldenCases, digest } from './golden.mjs';
import expected from './pricing-golden.json' with { type: 'json' };

// The GAACP-v2 service configuration as it was on `main` (openfund-service-2): v3 adds only the quorum and spread rules.
const { outlierQuorum: _q, maxSpread: _s, ...v2 } = SERVICE_CONFIG;
const serviceV2 = { ...v2, version: 'openfund-service-2', algorithmVersion: 'GAACP-v2' };
const run = config => { let previous = null; return goldenCases().map(c => { const r = calculatePrice('BTC/USD', c.inputs, TIME, config, previous, c.session, c.configured); previous = r; return r; }); };

for (const [name, config] of [['research', DEFAULT_CONFIG], ['service-v2', serviceV2], ['service-v2', Object.freeze({ ...serviceV2 })]]) {
  test(`optimized evaluation reproduces every ${name} GAACP-v2 output from ${expected.generatedFrom} (${Object.isFrozen(config) ? 'cached' : 'uncached'} configuration)`, () => {
    const outputs = run(config).map(digest);
    assert.equal(outputs.length, expected[name].length);
    outputs.forEach((d, i) => assert.equal(d, expected[name][i], `case ${i}`));
  });
}

test('the golden cases cover every pricing mode the rules can reach', () => {
  const modes = new Set(run(serviceV2).map(r => r.pricingMode));
  for (const mode of ['SINGLE_SOURCE', 'DUAL_SOURCE', 'TRIPLE_SOURCE', 'MULTI_SOURCE', 'DIVERGENT', 'MARKET_CLOSED']) assert.ok(modes.has(mode), mode);
});

test('GAACP-v3 changes a golden output only where a source is beyond the hard deviation or the sources split', () => {
  const before = run(serviceV2), after = run(SERVICE_CONFIG);
  let changed = 0;
  before.forEach((b, i) => {
    const a = after[i];
    if (a.pricingMode === b.pricingMode && a.price === b.price) return;
    changed++;
    const quorum = a.sources.some(s => s.exclusionReason === 'quorum_outlier');
    assert.ok(quorum || a.pricingMode === 'DIVERGENT' || a.stale, `case ${i}: ${b.pricingMode} → ${a.pricingMode}`);
  });
  assert.ok(changed > 0 && changed < before.length / 4, `${changed} of ${before.length} cases changed`);
});
