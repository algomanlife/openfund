/**
 * Runtime behaviour added by the load-test review (ADR 0083): bounded and
 * cached evaluation state, event-driven evaluation, lean engine inputs and
 * the GMX price index. Pricing results are covered by pricing*.test.mjs.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { OracleEngine, SourceQuality, MarketRegistry, OpenOracleService, GMXAdapter, DEFAULT_CONFIG } from '../src/index.mjs';
import { TIME, registry, observation as o } from './helpers.mjs';

test('source quality keeps only its window and sample cap, and caches one score per evaluation time', () => {
  const q = new SourceQuality(10000, 5);
  for (let i = 0; i < 20; i++) q.record('gmx', { time: TIME + i * 1000, received: i % 2 === 0 });
  assert.equal(q.samples.get('gmx').length, 5, 'sample cap');
  assert.ok(q.samples.get('gmx').every(s => s.time >= TIME + 19000 - 10000), 'window');
  const first = q.score('gmx', TIME + 19000);
  assert.equal(q.score('gmx', TIME + 19000), first, 'cached for the same time');
  q.record('gmx', { time: TIME + 20000, received: false });
  assert.notEqual(q.score('gmx', TIME + 20000), first, 'a new sample invalidates the cache');
  const window = new SourceQuality(3000);
  for (let i = 0; i < 10; i++) window.record('dydx', { time: TIME + i * 1000 });
  assert.deepEqual(window.samples.get('dydx').map(s => s.time - TIME), [6000, 7000, 8000, 9000]);
});

test('engine queues stay ordered and bounded, and evaluation reads the newest input known at that time', () => {
  const engine = new OracleEngine({ registry: registry(), config: DEFAULT_CONFIG, maxEventsPerSource: 4 });
  for (const t of [5, 1, 3, 2, 4, 6]) engine.ingest(o('gains', String(100 + t), TIME + t));
  const queue = engine.events.get('BTC/USD/gains');
  assert.deepEqual(queue.map(e => e.timestamp - TIME), [3, 4, 5, 6]);
  assert.equal(engine.metrics.queueDropped, 2);
  const [atFive] = engine.evaluate(TIME + 5);
  assert.equal(atFive.sources.find(s => s.source === 'gains').normalizedPrice, '105');
  assert.equal(engine.ingest(o('gains', '106', TIME + 6)).reason, 'DUPLICATE');
});

test('the registry caches its sorted list until a registration changes it', () => {
  const r = new MarketRegistry();
  r.register('gains', { sourceMarketId: 'B', symbol: 'B', quoteAsset: 'USD', identityVerified: true, semantics: 'UNDERLYING_REFERENCE' });
  r.register('gains', { sourceMarketId: 'A', symbol: 'A', quoteAsset: 'USD', identityVerified: true, semantics: 'UNDERLYING_REFERENCE' });
  const first = r.list();
  assert.deepEqual(first.map(e => e.symbol), ['A', 'B']);
  first.pop();
  assert.equal(r.list().length, 2, 'callers get a copy');
  r.register('gains', { sourceMarketId: 'C', symbol: 'C', quoteAsset: 'USD', identityVerified: true, semantics: 'UNDERLYING_REFERENCE' });
  assert.equal(r.list().length, 3);
});

test('equivalence lookups use the first rule that names a member, as before', () => {
  const rule = (id, unit) => ({ canonicalId: id, quoteAsset: 'USD', unit, evidence: 'test', members: [{ source: 'gains', sourceMarketId: 'X' }] });
  const r = new MarketRegistry({ equivalences: [rule('FIRST', 'X'), rule('SECOND', 'X')] });
  assert.equal(r.register('gains', { sourceMarketId: 'X', quoteAsset: 'USD', unit: 'X', semantics: 'UNDERLYING_REFERENCE' }).id, 'FIRST');
});

const gainsRow = (symbol, base) => ({ symbol, base, quote: 'USD', group: 'crypto', isOpen: true });
const hlMarket = coin => ({ sourceMarketId: `main/${coin}`, coin, dex: '', symbol: coin, baseAsset: coin, quoteAsset: 'USD', instrumentType: 'PERPETUAL_UNDERLYING', unit: coin, identityVerified: true, semantics: 'UNDERLYING_REFERENCE', delisted: false });

test('the service queues lean engine inputs but keeps the provider payload for day statistics', () => {
  const now = { t: TIME };
  const s = new OpenOracleService({ now: () => now.t, logger: {} });
  s.setGainsCatalog([gainsRow('BTC/USD', 'BTC')]);
  s.ingestGains('BTC/USD', { price: '100000', updatedAt: now.t, receivedAt: now.t });
  s.external.hyperliquid.inventory = [hlMarket('BTC')];
  const snapshot = t => s.accept('hyperliquid', [{ source: 'hyperliquid', sourceMarketId: 'main/BTC', price: String(100000 + t), timestamp: now.t, receivedAt: now.t, timestampKind: 'RECEIPT', semantics: 'UNDERLYING_REFERENCE', raw: { prevDayPx: '99000', blob: 'x'.repeat(1000) } }]);
  snapshot(0); now.t += 1000; s.tick();
  for (let i = 1; i <= 20; i++) { now.t += 100; snapshot(i); s.ingestGains('BTC/USD', { price: String(100000 + i), updatedAt: now.t, receivedAt: now.t }); }
  for (const queue of s.engine.events.values()) {
    assert.ok(queue.length <= 8, 'bounded per source');
    assert.ok(queue.every(e => e.raw === undefined), 'no provider payload in the engine');
  }
  assert.equal(s.marketStats().get('BTC/USD').prevDay, 99000);
});

test('a provider snapshot is evaluated without waiting for the periodic evaluation', async () => {
  let calls = 0;
  const adapter = {
    discover: async () => [hlMarket('BTC')],
    snapshot: async () => { calls++; return [{ source: 'hyperliquid', sourceMarketId: 'main/BTC', price: '100010', timestamp: Date.now(), receivedAt: Date.now(), timestampKind: 'RECEIPT', semantics: 'UNDERLYING_REFERENCE' }]; },
  };
  const s = new OpenOracleService({ adapters: { hyperliquid: adapter }, evaluateMs: 60000, minEvaluateGapMs: 20, pollMs: { hyperliquid: 50 }, logger: {} });
  s.setGainsCatalog([gainsRow('BTC/USD', 'BTC')]);
  s.ingestGains('BTC/USD', { price: '100000', updatedAt: Date.now(), receivedAt: Date.now() });
  s.rebuild();
  const evaluations = [];
  s.onUpdate((changed, time) => evaluations.push(time));
  s.start();
  try {
    const started = Date.now();
    while (evaluations.length < 3 && Date.now() - started < 3000) await delay(10);
    assert.ok(evaluations.length >= 3, `evaluated ${evaluations.length} times in ${Date.now() - started} ms with a 60 s period`);
    assert.ok(calls >= 2);
    for (let i = 1; i < evaluations.length; i++) assert.ok(evaluations[i] - evaluations[i - 1] >= 15, 'at most one evaluation per minimum gap');
  } finally { s.stop(); }
  assert.equal(s.timer, null);
});

test('GMX prices are matched by token address case-insensitively', async () => {
  const transport = { metrics: {}, request: async url => url.endsWith('/tickers')
    ? { originTs: TIME, prices: { '0xABCDEF': { minPrice: '1000000000000000000000000000000000', maxPrice: '1000000000000000000000000000000000' } } }
    : null };
  const gmx = new GMXAdapter({ transport, networks: [{ name: 'arbitrum', oracle: 'o', api: 'a' }], now: () => TIME });
  gmx.inventory = [{ sourceMarketId: 'arbitrum/token/0xabcdef', network: 'arbitrum', tokenAddress: '0xabcdef' }, { sourceMarketId: 'arbitrum/none', network: 'arbitrum', tokenAddress: null }];
  const out = await gmx.snapshot();
  assert.deepEqual(out.map(x => [x.sourceMarketId, x.price]), [['arbitrum/token/0xabcdef', '1000']]);
});

test('a snapshot without provider event times is dated when its request was sent, so a slow answer ages', async () => {
  const { DydxAdapter, LighterAdapter, HyperliquidAdapter } = await import('../src/adapters.mjs');
  const clock = { t: TIME };
  const slow = body => ({ metrics: {}, request: async () => { clock.t += 7000; return structuredClone(body); } });
  const dydx = new DydxAdapter({ transport: slow({ markets: { 'BTC-USD': { ticker: 'BTC-USD', status: 'ACTIVE', oraclePrice: '100000' } } }), now: () => clock.t });
  const [d] = await dydx.snapshot();
  assert.equal(d.timestamp, TIME); assert.equal(d.receivedAt, TIME + 7000); assert.equal(d.timestampKind, 'RECEIPT');
  const lighter = new LighterAdapter({ transport: slow({ order_book_details: [{ symbol: 'BTC', market_id: 1, market_type: 'perp', status: 'active', is_frozen: false, index_price: '100000' }] }), now: () => clock.t });
  const before = clock.t, [l] = await lighter.snapshot();
  assert.equal(l.timestamp, before); assert.equal(l.receivedAt, before + 7000);
  const hl = new HyperliquidAdapter({ transport: slow([{ universe: [{ name: 'BTC', szDecimals: 5 }] }, [{ oraclePx: '100000' }]]), now: () => clock.t, includeBuilderDexs: false, includeSpot: false });
  const start = clock.t, [h] = await hl.snapshot();
  assert.equal(h.timestamp, start); assert.equal(h.receivedAt, start + 7000);
});
