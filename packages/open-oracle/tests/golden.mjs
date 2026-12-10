/**
 * Seeded pricing cases for the golden regression test (pricing-golden.test.mjs).
 * The expected digests were produced by the GAACP-v2 implementation on `main`
 * before the evaluation hot path was optimized, so the test proves the
 * optimization changes no output for the v2 configurations.
 */
import { createHash } from 'node:crypto';
import { TIME, observation } from './helpers.mjs';

const FIVE = ['gains', 'hyperliquid', 'gmx', 'dydx', 'lighter'];
export function goldenCases(count = 160) {
  let state = 20261210;
  const random = () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 0x100000000; };
  const cases = [];
  for (let i = 0; i < count; i++) {
    const n = 1 + Math.floor(random() * 5), chosen = [...FIVE].sort(() => random() - 0.5).slice(0, n);
    const base = 10 ** (Math.floor(random() * 9) - 4) * (1 + random());
    const inputs = chosen.map(source => {
      const roll = random();
      const offset = roll < 0.12 ? (random() - 0.5) * 0.3 : roll < 0.3 ? (random() - 0.5) * 0.06 : (random() - 0.5) * 0.002;
      const age = Math.floor(random() * 14000), price = (base * (1 + offset)).toFixed(12).replace(/0+$/, '').replace(/\.$/, '');
      const extra = {};
      if (random() < 0.4) extra.timestampKind = 'RECEIPT';
      if (random() < 0.15) extra.reliability = (0.5 + random() / 2).toFixed(6);
      if (random() < 0.1) Object.assign(extra, { dependencyGroup: random() < 0.5 ? 'A' : 'B', dependencyEvidence: 'golden fixture' });
      if (random() < 0.1) extra.independentEvidence = 'golden fixture';
      return observation(source, price, TIME - age, { sourceMarketId: source, ...extra });
    });
    cases.push({ inputs, session: random() < 0.05 ? 'CLOSED' : 'OPEN', configured: n });
  }
  return cases;
}
export const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 16);
