import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEquivalences, OpenOracleService, SERVICE_CONFIG, isUsable, calculatePrice, MarketRegistry, GMXAdapter, HyperliquidAdapter, DEFAULT_CONFIG, SYMBOL_ALIASES, aliasBuilderDexs } from '../src/index.mjs';
import { TIME, observation as o } from './helpers.mjs';

const gainsRow = (symbol, base, group = 'crypto', isOpen = true) => ({ symbol, base, quote: 'USD', group, isOpen });
const gainsInventory = rows => rows.map(r => ({ sourceMarketId: r.symbol, symbol: r.symbol, baseAsset: r.base, unit: r.base, quoteAsset: 'USD', assetClass: r.group, identityVerified: true, semantics: 'UNDERLYING_REFERENCE' }));
const hlMarket = coin => ({ sourceMarketId: `main/${coin}`, coin, dex: '', symbol: coin, baseAsset: coin, quoteAsset: 'USD', instrumentType: 'PERPETUAL_UNDERLYING', unit: coin, identityVerified: true, semantics: 'UNDERLYING_REFERENCE', delisted: false });
const gmxToken = (symbol, address, network = 'arbitrum') => ({ sourceMarketId: `${network}/token/${address}`, symbol, baseAsset: symbol, quoteAsset: 'USD', instrumentType: 'TOKEN_REFERENCE', unit: address, identityVerified: true, semantics: 'UNDERLYING_REFERENCE', network, tokenAddress: address });

test('equivalences join only price-confirmed crypto identities and keep everything else source-scoped', () => {
  const gains = gainsInventory([gainsRow('BTC/USD', 'BTC'), gainsRow('PEPE/USD', 'PEPE'), gainsRow('EUR/USD', 'EUR', 'forex'), gainsRow('USDC/USD', 'USDC'), gainsRow('FAKE/USD', 'FAKE'), gainsRow('NOPX/USD', 'NOPX')]);
  const hyperliquid = [hlMarket('BTC'), hlMarket('kPEPE'), hlMarket('EUR'), hlMarket('FAKE')];
  const gmx = [gmxToken('BTC', '0xbtc'), gmxToken('BTC', '0xbtc-avax', 'avalanche'), gmxToken('PEPE', '0xpepe'), gmxToken('PEPE', '0xpepe2')];
  const prices = { gains: new Map([['BTC/USD', '100000'], ['PEPE/USD', '0.00001'], ['EUR/USD', '1.1'], ['USDC/USD', '1'], ['FAKE/USD', '2']]),
    hyperliquid: new Map([['main/BTC', '100100'], ['main/kPEPE', '0.0101'], ['main/EUR', '1.1'], ['main/FAKE', '9']]), gmx: new Map([['arbitrum/token/0xbtc', '99950']]) };
  const { rules, rejected } = buildEquivalences({ gains, hyperliquid, gmx }, prices, { at: TIME });
  assert.deepEqual(rules.map(r => r.canonicalId), ['BTC/USD', 'PEPE/USD']);
  assert.deepEqual(rules[0].members.map(m => m.source), ['gains', 'hyperliquid', 'gmx']);
  const pepe = rules[1].members.find(m => m.source === 'hyperliquid');
  assert.equal(pepe.priceMultiplier, '0.001'); assert.equal(pepe.sourceUnit, 'kPEPE');
  assert.ok(rejected.some(r => r.market === 'PEPE/USD' && r.source === 'gmx' && r.reason === 'ambiguous_symbol'));
  assert.ok(rejected.some(r => r.market === 'FAKE/USD' && r.reason === 'price_unconfirmed'), 'ticker match alone is never enough');
  assert.ok(rejected.some(r => r.market === 'NOPX/USD' && r.reason === 'no_reference_price'));
  assert.ok(!rules.some(r => r.canonicalId === 'EUR/USD' || r.canonicalId === 'USDC/USD'), 'forex joins only through the reviewed alias table, never a main-dex ticker; stablecoins never join');
  // The registry accepts the generated rules: the HL kPEPE member normalizes per unit.
  const registry = new MarketRegistry({ equivalences: rules });
  for (const m of gains) registry.register('gains', m);
  registry.register('hyperliquid', hyperliquid[1]);
  assert.equal(registry.resolve('hyperliquid', 'main/kPEPE').id, 'PEPE/USD');
  assert.equal(registry.normalize({ source: 'hyperliquid', sourceMarketId: 'main/kPEPE', price: '0.0101' }).price, '0.0000101');
});

test('receipt timestamps are accepted per source only when that source policy allows it', () => {
  const config = { ...DEFAULT_CONFIG, sourcePolicies: { hyperliquid: { halfLifeMs: 2000, maxAgeMs: 10000, allowReceiptTimestamps: true } } };
  const observations = [o('gains', '100'), o('hyperliquid', '100', TIME, { timestampKind: 'RECEIPT' }), o('gmx', '100', TIME, { timestampKind: 'RECEIPT' })];
  const price = calculatePrice('BTC/USD', observations, TIME, config);
  assert.equal(price.pricingMode, 'DUAL_SOURCE');
  assert.equal(price.sources.find(s => s.source === 'gmx').exclusionReason, 'timestamp_unverified');
  assert.throws(() => calculatePrice('BTC/USD', observations, TIME, { ...config, sourcePolicies: { hyperliquid: { halfLifeMs: 2000, maxAgeMs: 10000, allowReceiptTimestamps: 'yes' } } }), /invalid_source_policy/);
});

test('an invalid unit multiplier is rejected when the rules are configured, not during registration', () => {
  assert.throws(() => new MarketRegistry({ equivalences: [{ canonicalId: 'X/USD', quoteAsset: 'USD', unit: 'X', evidence: 'test', members: [{ source: 'gmx', sourceMarketId: 'x', priceMultiplier: '0' }] }] }), /invalid_unit_multiplier/);
});

test('GMX never matches a market without an index address to a token without an address', async () => {
  const adapter = new GMXAdapter({ now: () => TIME, networks: [{ name: 'test', oracle: 'https://oracle.invalid', api: 'https://api.invalid' }],
    transport: { metrics: {}, request: async url => url.endsWith('/tokens') ? [{ symbol: 'NOADDR' }] : [{ marketToken: '0xmarket' }] } });
  const inventory = await adapter.discover();
  const market = inventory.find(m => m.instrumentType === 'PERPETUAL_UNDERLYING');
  assert.equal(market.identityVerified, false); assert.equal(market.quoteAsset, null);
  const token = inventory.find(m => m.instrumentType === 'TOKEN_REFERENCE');
  assert.equal(token.identityVerified, false); assert.ok(!String(token.sourceMarketId).includes('[object'));
});

function service(now) {
  const external = { hyperliquid: [hlMarket('BTC')], gmx: [gmxToken('BTC', '0xbtc')] };
  const s = new OpenOracleService({ now: () => now.t, logger: {} });
  s.setGainsCatalog([gainsRow('BTC/USD', 'BTC'), gainsRow('EUR/USD', 'EUR', 'forex'), gainsRow('AAPL/USD', 'AAPL', 'stocks', false)]);
  s.ingestGains('BTC/USD', { price: '100000', updatedAt: now.t, receivedAt: now.t });
  s.ingestGains('EUR/USD', { price: '1.1', updatedAt: now.t, receivedAt: now.t });
  for (const source of ['hyperliquid', 'gmx']) s.external[source].inventory = external[source];
  return s;
}
const feed = (s, source, price, now, kind = 'PROVIDER') => s.accept(source, [{ source, sourceMarketId: source === 'hyperliquid' ? 'main/BTC' : 'arbitrum/token/0xbtc',
  price, timestamp: now, receivedAt: now, timestampKind: kind, semantics: 'UNDERLYING_REFERENCE' }]);

test('the service publishes one composite per Gains symbol with honest modes', () => {
  const now = { t: TIME };
  const s = service(now);
  feed(s, 'hyperliquid', '100100', now.t, 'RECEIPT'); feed(s, 'gmx', '99900', now.t);
  now.t += 1000; s.tick();
  const btc = s.get('BTC/USD');
  assert.equal(btc.mode, 'TRIPLE_SOURCE'); assert.equal(btc.sources.length, 3); assert.ok(isUsable(btc, now.t));
  assert.ok(Number(btc.price) > 99900 && Number(btc.price) < 100100);
  assert.equal(s.get('EUR/USD').mode, 'SINGLE_SOURCE');
  assert.equal(s.get('AAPL/USD').mode, 'MARKET_CLOSED'); assert.equal(isUsable(s.get('AAPL/USD'), now.t), false);
  assert.equal(s.status().joinedMarkets, 1); assert.deepEqual(s.status().members, { hyperliquid: 1, gmx: 1, dydx: 0, lighter: 0 });
  assert.ok(!JSON.stringify(s.snapshot()).includes('rawObservation'), 'provider payloads are never published');
});

test('divergent sources block execution and keep the last composite flagged stale', () => {
  const now = { t: TIME };
  const s = service(now);
  feed(s, 'hyperliquid', '100000', now.t, 'RECEIPT'); now.t += 1000; s.tick();
  assert.equal(s.get('BTC/USD').mode, 'DUAL_SOURCE');
  const good = s.get('BTC/USD').price;
  s.ingestGains('BTC/USD', { price: '100000', updatedAt: now.t, receivedAt: now.t }); feed(s, 'hyperliquid', '110000', now.t, 'RECEIPT');
  now.t += 1000; const changed = s.tick();
  const btc = s.get('BTC/USD');
  assert.equal(btc.mode, 'DIVERGENT'); assert.equal(btc.stale, true); assert.equal(btc.price, good);
  assert.equal(isUsable(btc, now.t), false); assert.ok(changed.some(r => r.market === 'BTC/USD'));
});

test('stale inputs degrade instead of publishing an old price as fresh', () => {
  const now = { t: TIME };
  const s = service(now); now.t += 1000; s.tick();
  assert.equal(s.get('EUR/USD').mode, 'SINGLE_SOURCE');
  now.t += SERVICE_CONFIG.sourcePolicies.gains.maxAgeMs + 1000; s.tick();
  const eur = s.get('EUR/USD');
  assert.equal(eur.mode, 'STALE'); assert.equal(eur.stale, true); assert.equal(isUsable(eur, now.t), false);
});

test('a rebuild keeps the stale fallback and the catalog session updates in place', () => {
  const now = { t: TIME };
  const s = service(now); now.t += 1000; s.tick();
  const eur = s.get('EUR/USD').price;
  s.setGainsCatalog([gainsRow('BTC/USD', 'BTC'), gainsRow('EUR/USD', 'EUR', 'forex', false), gainsRow('AAPL/USD', 'AAPL', 'stocks', false)]);
  now.t += 1000; s.tick();
  assert.equal(s.get('EUR/USD').mode, 'MARKET_CLOSED'); assert.equal(s.get('EUR/USD').price, eur);
  s.rebuildPending = true; now.t += SERVICE_CONFIG.sourcePolicies.gains.maxAgeMs + 1000; s.tick();
  assert.equal(s.get('EUR/USD').price, eur, 'the previous composite survives a registry rebuild');
});

test('markets whose prices arrive after the first rebuild are joined on the next one', () => {
  const now = { t: TIME };
  const s = new OpenOracleService({ now: () => now.t, logger: {} });
  s.setGainsCatalog([gainsRow('BTC/USD', 'BTC')]);
  s.external.hyperliquid.inventory = [hlMarket('BTC')];
  feed(s, 'hyperliquid', '100000', now.t, 'RECEIPT');
  now.t += 1000; s.tick();
  assert.equal(s.status().joinedMarkets, 0); assert.ok(s.awaitingPrice.has('BTC/USD'));
  s.ingestGains('BTC/USD', { price: '100100', updatedAt: now.t, receivedAt: now.t });
  now.t += 1000; s.tick(); assert.equal(s.status().joinedMarkets, 0, 'rebuilds are throttled');
  now.t += 5000; feed(s, 'hyperliquid', '100050', now.t, 'RECEIPT'); s.tick();
  assert.equal(s.status().joinedMarkets, 1); assert.equal(s.get('BTC/USD').mode, 'DUAL_SOURCE');
});

test('dYdX and Lighter join like the other sources: structural identity plus price confirmation, 1000-unit tickers normalized', () => {
  const gains = gainsInventory([gainsRow('BTC/USD', 'BTC'), gainsRow('PEPE/USD', 'PEPE'), gainsRow('FAKE/USD', 'FAKE'), gainsRow('DUP/USD', 'DUP')]);
  const perp = (source, id, coin, extra = {}) => ({ sourceMarketId: id, coin, symbol: coin, baseAsset: coin, quoteAsset: 'USD', instrumentType: 'PERPETUAL_UNDERLYING', unit: coin, identityVerified: true, semantics: 'UNDERLYING_REFERENCE', delisted: false, ...extra });
  const dydx = [perp('dydx', 'BTC-USD', 'BTC'), perp('dydx', 'FAKE-USD', 'FAKE'), perp('dydx', 'OLD-USD', 'OLD', { delisted: true })];
  const lighter = [perp('lighter', '1', 'BTC'), perp('lighter', '9', '1000PEPE'), perp('lighter', '20', 'DUP'), perp('lighter', '21', 'DUP')];
  const prices = { gains: new Map([['BTC/USD', '100000'], ['PEPE/USD', '0.00001'], ['FAKE/USD', '2'], ['DUP/USD', '5']]),
    dydx: new Map([['BTC-USD', '100050'], ['FAKE-USD', '9']]), lighter: new Map([['1', '99980'], ['9', '0.0100'], ['20', '5'], ['21', '5']]) };
  const { rules, rejected } = buildEquivalences({ gains, dydx, lighter }, prices, { at: TIME });
  const btc = rules.find(r => r.canonicalId === 'BTC/USD');
  assert.deepEqual(btc.members.map(m => m.source), ['gains', 'dydx', 'lighter']);
  const pepe = rules.find(r => r.canonicalId === 'PEPE/USD').members.find(m => m.source === 'lighter');
  assert.equal(pepe.priceMultiplier, '0.001'); assert.equal(pepe.sourceUnit, '1000PEPE');
  assert.ok(rejected.some(r => r.market === 'FAKE/USD' && r.source === 'dydx' && r.reason === 'price_unconfirmed'), 'a ticker match alone is never enough');
  assert.ok(rejected.some(r => r.market === 'DUP/USD' && r.source === 'lighter' && r.reason === 'ambiguous_unit'));
  assert.ok(!rules.some(r => r.members.some(m => m.sourceMarketId === 'OLD-USD')), 'settled dYdX markets never join');
});

test('five agreeing sources publish MULTI_SOURCE; the service polls and reports every external source', () => {
  const now = { t: TIME };
  const s = new OpenOracleService({ now: () => now.t, logger: { warn() {}, error() {} } });
  s.setGainsCatalog([gainsRow('BTC/USD', 'BTC')]);
  s.ingestGains('BTC/USD', { price: '100000', updatedAt: now.t, receivedAt: now.t });
  const perp = (id, coin) => ({ sourceMarketId: id, coin, symbol: coin, baseAsset: coin, quoteAsset: 'USD', instrumentType: 'PERPETUAL_UNDERLYING', unit: coin, identityVerified: true, semantics: 'UNDERLYING_REFERENCE', delisted: false, dex: '' });
  s.external.hyperliquid.inventory = [hlMarket('BTC')]; s.external.gmx.inventory = [gmxToken('BTC', '0xbtc')];
  s.external.dydx.inventory = [perp('BTC-USD', 'BTC')]; s.external.lighter.inventory = [perp('1', 'BTC')];
  const at = (source, id, price) => s.accept(source, [{ source, sourceMarketId: id, price, timestamp: now.t, receivedAt: now.t, timestampKind: 'RECEIPT', semantics: 'UNDERLYING_REFERENCE' }]);
  s.accept('gmx', [{ source: 'gmx', sourceMarketId: 'arbitrum/token/0xbtc', price: '99950', timestamp: now.t, receivedAt: now.t, timestampKind: 'PROVIDER', semantics: 'UNDERLYING_REFERENCE' }]);
  at('hyperliquid', 'main/BTC', '100100'); at('dydx', 'BTC-USD', '100040'); at('lighter', '1', '99980');
  now.t += 1000; s.tick();
  const btc = s.get('BTC/USD');
  assert.equal(btc.mode, 'MULTI_SOURCE'); assert.equal(btc.eligibleSources, 5); assert.ok(isUsable(btc, now.t));
  assert.deepEqual(btc.sources.map(x => x.source).sort(), ['dydx', 'gains', 'gmx', 'hyperliquid', 'lighter']);
  assert.deepEqual(s.status().members, { hyperliquid: 1, gmx: 1, dydx: 1, lighter: 1 });
  assert.equal(SERVICE_CONFIG.algorithmVersion, 'GAACP-v3');
});

test('candle volume sums the traded USD of joined venues and never estimates', async () => {
  const s = new OpenOracleService({ now: () => TIME, logger: {} });
  s.rules = [{ canonicalId: 'BTC/USD', members: [
    { source: 'gains', sourceMarketId: 'BTC/USD' },
    { source: 'hyperliquid', sourceMarketId: 'main/BTC' },
    { source: 'dydx', sourceMarketId: 'BTC-USD' },
    { source: 'gmx', sourceMarketId: 'BTC' },
  ] }];
  const asked = [];
  s.adapters = {
    hyperliquid: { historical: async (id, q) => { asked.push(['hyperliquid', id, q.interval]); return [
      { timestamp: 1000, raw: { v: '2', c: '100' } }, { timestamp: 2000, raw: { v: '1', c: '110' } }] } },
    dydx: { historical: async () => [{ timestamp: 1000, raw: { usdVolume: '50' } }, { timestamp: 2000, raw: { usdVolume: '25' } }] },
    gmx: { historical: async () => { throw new Error('price candles only'); } },
  };
  const v = await s.candleVolumes('BTC/USD', { interval: '1h', from: 1, to: 3000 });
  assert.deepEqual([...v], [[1000, 250], [2000, 135]]);
  assert.deepEqual(asked, [['hyperliquid', 'main/BTC', '1h']]);
  // a venue whose history covers only part of the range is left out, not spliced in
  s.adapters.dydx.historical = async () => [{ timestamp: 2000, raw: { usdVolume: '25' } }];
  s.adapters.hyperliquid.historical = async () => Array.from({ length: 10 }, (_, i) => ({ timestamp: i * 1000, raw: { v: '1', c: '1' } }));
  assert.equal((await s.candleVolumes('BTC/USD', { interval: '1h', from: 1, to: 9000 })).get(2000), 1);
  // markets without a joined venue (forex) and failing venues report nothing
  assert.equal((await s.candleVolumes('EUR/USD', { interval: '1h', from: 1, to: 3000 })).size, 0);
  s.adapters.hyperliquid.historical = s.adapters.dydx.historical = async () => { throw new Error('down'); };
  assert.equal((await s.candleVolumes('BTC/USD', { interval: '1h', from: 1, to: 3000 })).size, 0);
});

/* Reviewed forex and metal aliases (ADR 0087). */
const fxRow = (symbol, group) => { const [base, quote] = symbol.split('/'); return { sourceMarketId: symbol, symbol, baseAsset: base, unit: base, quoteAsset: quote, assetClass: group, identityVerified: true, semantics: 'UNDERLYING_REFERENCE' }; };
const lighterPerp = (id, symbol, extra = {}) => ({ sourceMarketId: id, coin: symbol, symbol, baseAsset: symbol, quoteAsset: 'USD', instrumentType: 'PERPETUAL_UNDERLYING', unit: symbol, identityVerified: true, semantics: 'UNDERLYING_REFERENCE', delisted: false, ...extra });
const xyzPerp = (coin, extra = {}) => ({ sourceMarketId: `xyz/${coin}`, coin, dex: 'xyz', symbol: coin, baseAsset: coin, quoteAsset: null, assetClass: 'UNKNOWN', instrumentType: 'PERPETUAL_UNDERLYING', unit: coin, identityVerified: false, semantics: 'UNDERLYING_REFERENCE', delisted: false, ...extra });

test('the alias table names one spot-tracking market per venue and excludes tokenized gold and energy futures', () => {
  assert.ok(Object.isFrozen(SYMBOL_ALIASES) && Object.values(SYMBOL_ALIASES).every(Object.isFrozen));
  assert.deepEqual(SYMBOL_ALIASES['XAU/USD'], { lighter: 'XAU', hyperliquid: 'xyz:GOLD' });
  const named = Object.values(SYMBOL_ALIASES).flatMap(a => Object.values(a));
  for (const wrapped of ['PAXG', 'XAUT', 'NATGAS', 'WTI', 'BRENTOIL', 'xyz:NATGAS', 'xyz:BRENTOIL', 'xyz:CL']) assert.ok(!named.includes(wrapped), `${wrapped} is never an alias`);
  assert.equal(new Set(named).size, named.length, 'no venue market serves two Gains markets');
  assert.deepEqual(aliasBuilderDexs(), ['xyz']);
});

test('forex and metals join through the reviewed aliases, each member price-confirmed and kept to its own market', () => {
  const gains = [fxRow('XAU/USD', 'commodities'), fxRow('USD/JPY', 'forex'), fxRow('USD/CHF', 'forex'), fxRow('XAG/USD', 'commodities'), fxRow('XPT/USD', 'commodities'), fxRow('AAPL/USD', 'stocks')];
  const lighter = [lighterPerp('92', 'XAU'), lighterPerp('98', 'USDJPY'), lighterPerp('99', 'USDCHF'), lighterPerp('48', 'PAXG'), lighterPerp('93', 'XAG'), lighterPerp('147', 'XPT', { delisted: true }), lighterPerp('7', 'AAPL')];
  const hyperliquid = [xyzPerp('xyz:GOLD'), xyzPerp('xyz:JPY'), xyzPerp('xyz:SILVER'), hlMarket('PAXG'), xyzPerp('xyz:PLATINUM')];
  const prices = {
    gains: new Map([['XAU/USD', '3720.22'], ['USD/JPY', '161.19'], ['USD/CHF', '0.86117'], ['XAG/USD', '43.44'], ['XPT/USD', '1311.49'], ['AAPL/USD', '230']]),
    lighter: new Map([['92', '3721.21'], ['98', '161.205'], ['99', '0.86153'], ['48', '3698.02'], ['93', '47'], ['7', '230']]),
    hyperliquid: new Map([['xyz/xyz:GOLD', '3722.0'], ['xyz/xyz:JPY', '161.2'], ['xyz/xyz:SILVER', '43.497'], ['main/PAXG', '3697.7'], ['xyz/xyz:PLATINUM', '1312.5']]),
  };
  const { rules, rejected } = buildEquivalences({ gains, lighter, hyperliquid }, prices, { at: TIME });
  const by = id => rules.find(r => r.canonicalId === id);
  assert.deepEqual(by('XAU/USD').members.map(m => `${m.source}:${m.sourceMarketId}`), ['gains:XAU/USD', 'hyperliquid:xyz/xyz:GOLD', 'lighter:92']);
  assert.equal(by('USD/JPY').quoteAsset, 'JPY'); assert.equal(by('USD/JPY').unit, 'USD');
  assert.deepEqual(by('USD/CHF').members.map(m => m.source), ['gains', 'lighter'], 'a pair listed on one venue joins that venue only');
  assert.ok(!rules.some(r => r.members.some(m => ['48', 'main/PAXG', '7'].includes(m.sourceMarketId))), 'tokenized gold and stocks never join');
  assert.ok(!by('AAPL/USD'));
  assert.ok(rejected.some(r => r.market === 'XAG/USD' && r.source === 'lighter' && r.reason === 'price_unconfirmed'), 'an alias is never accepted without price confirmation (8 % off, bound 3 %)');
  assert.deepEqual(by('XAG/USD').members.map(m => m.source), ['gains', 'hyperliquid']);
  assert.ok(rejected.some(r => r.market === 'XPT/USD' && r.source === 'lighter' && r.reason === 'alias_not_listed'), 'a delisted alias stays out');
  // The registry accepts each alias member only under its own quote and unit labels.
  const registry = new MarketRegistry({ equivalences: rules });
  for (const m of gains) registry.register('gains', m);
  registry.register('lighter', lighter[1]); registry.register('hyperliquid', hyperliquid[1]);
  assert.equal(registry.resolve('lighter', '98').id, 'USD/JPY'); assert.equal(registry.resolve('hyperliquid', 'xyz/xyz:JPY').id, 'USD/JPY');
  assert.equal(registry.resolve('lighter', '98').sourceMappings.find(m => m.source === 'lighter').status, 'VERIFIED_EQUIVALENCE');
  registry.register('lighter', { ...lighter[1], sourceMarketId: '98', quoteAsset: 'JPY' });
  assert.notEqual(registry.resolve('lighter', '98').id, 'USD/JPY', 'a member whose quote label changes is no longer joined');
});

test('a duplicated alias symbol on one venue is ambiguous and never joined', () => {
  const { rules, rejected } = buildEquivalences({ gains: [fxRow('EUR/USD', 'forex')], lighter: [lighterPerp('96', 'EURUSD'), lighterPerp('196', 'EURUSD')] },
    { gains: new Map([['EUR/USD', '1.08']]), lighter: new Map([['96', '1.08'], ['196', '1.08']]) }, { at: TIME });
  assert.equal(rules.length, 0);
  assert.ok(rejected.some(r => r.market === 'EUR/USD' && r.reason === 'ambiguous_unit'));
});

test('gold reaches three sources in the service through the aliases', () => {
  const now = { t: TIME };
  const s = new OpenOracleService({ now: () => now.t, logger: { warn() {}, error() {} } });
  s.setGainsCatalog([{ symbol: 'XAU/USD', base: 'XAU', quote: 'USD', group: 'commodities', isOpen: true }]);
  s.ingestGains('XAU/USD', { price: '3720.22', updatedAt: now.t, receivedAt: now.t });
  s.external.lighter.inventory = [lighterPerp('92', 'XAU')]; s.external.hyperliquid.inventory = [xyzPerp('xyz:GOLD')];
  const at = (source, id, price) => s.accept(source, [{ source, sourceMarketId: id, price, timestamp: now.t, receivedAt: now.t, timestampKind: 'RECEIPT', semantics: 'UNDERLYING_REFERENCE' }]);
  at('lighter', '92', '3721.21'); at('hyperliquid', 'xyz/xyz:GOLD', '3722.0');
  now.t += 1000; s.tick();
  const gold = s.get('XAU/USD');
  assert.equal(gold.mode, 'TRIPLE_SOURCE'); assert.equal(gold.eligibleSources, 3); assert.ok(isUsable(gold, now.t));
  assert.deepEqual(s.status().members, { hyperliquid: 1, gmx: 0, dydx: 0, lighter: 1 });
});

test('Hyperliquid polls only the named builder dexes, and a failing builder dex never costs the main snapshot', async () => {
  const asked = [];
  const ctx = name => [{ universe: [{ name, szDecimals: 2 }] }, [{ oraclePx: '100' }]];
  const transport = { metrics: {}, request: async (url, body) => {
    asked.push(body.type === 'metaAndAssetCtxs' ? `ctx:${body.dex}` : body.type);
    if (body.dex === 'xyz' && asked.filter(a => a === 'ctx:xyz').length > 1) throw Object.assign(new Error('down'), { code: 'HTTP_ERROR' });
    return ctx(body.dex ? `${body.dex}:GOLD` : 'BTC');
  } };
  const adapter = new HyperliquidAdapter({ transport, now: () => TIME, builderDexs: ['xyz', 'xyz', 'Bad Name'], includeSpot: false });
  await adapter.discover();
  assert.deepEqual(asked, ['ctx:', 'ctx:xyz'], 'no perpDexs listing and no other dex');
  assert.deepEqual(adapter.inventory.map(m => m.sourceMarketId), ['main/BTC', 'xyz/xyz:GOLD']);
  const observations = await adapter.snapshot();
  assert.deepEqual(observations.map(o => o.sourceMarketId), ['main/BTC']);
  assert.ok(adapter.errors.some(e => e.sourceMarketId === 'dex:xyz'));
});
