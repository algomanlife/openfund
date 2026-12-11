import { PublicTransport, ProviderError, array, timestamp } from './transport.mjs';
import { decimal, format, divRound, SCALE } from './decimal.ts';
import { setTimeout as delay } from 'node:timers/promises';
const valid = value => { if (typeof value !== 'string') throw new ProviderError('INVALID_PRICE'); const n = decimal(value); if (n <= 0n) throw new ProviderError('INVALID_PRICE'); return String(value); };
const rows = response => array(response?.data);
const catalog = (response, key) => response && typeof response === 'object' && Object.hasOwn(response, key) ? response[key] : response;
const addressOf = value => { const v = typeof value === 'string' ? value : value?.address ?? value?.tokenAddress ?? null; return typeof v === 'string' && v.trim() ? v.trim() : null; };
const sameAddress = (a, b) => a !== null && b !== null && a.toLowerCase() === b.toLowerCase();
const entries = response => Array.isArray(response) ? response : response && typeof response === 'object' ? Object.entries(response).map(([id, value]) => ({ ...value, _key: id })) : array(response);
class Adapter {
  constructor(source, options = {}) {
    this.source = source; this.transport = options.transport ?? new PublicTransport(); this.now = options.now ?? Date.now;
    this.inventory = []; this.errors = []; this.inventoryComplete = false;
    this.capabilities = { discovery: true, prices: true, streaming: 'BOUNDED_REST_POLL', historical: 'PROVIDER_REFERENCE_ONLY', oracleHistory: false };
  }
  error(error, sourceMarketId) { this.errors.push({ code: error.code ?? 'SCHEMA_INVALID', sourceMarketId, at: this.now() }); if (this.errors.length > 200) this.errors.shift(); }
  health() { return { source: this.source, inventoryComplete: this.inventoryComplete, marketCount: this.inventory.length,
    capabilities: this.capabilities, verifiedIdentities: this.inventory.filter(m => m.identityVerified).length, schema: this.schema ?? null, errors: this.errors, transport: { ...this.transport.metrics } }; }
  /**
   * A snapshot without a provider event time is dated when its request was sent (`requestedAt`), not when the answer
   * arrived: the provider produced it no earlier than that, so a slow answer ages by its own latency instead of
   * looking fresh. Without `requestedAt` the receipt time is used.
   */
  observation(sourceMarketId, price, providerTime, raw, extra = {}, requestedAt = null) {
    const receivedAt = this.now(), ts = timestamp(providerTime);
    return { source: this.source, sourceMarketId, price: valid(price), timestamp: ts ?? Math.min(requestedAt ?? receivedAt, receivedAt),
      receivedAt, timestampKind: ts ? 'PROVIDER' : 'RECEIPT', semantics: 'UNDERLYING_REFERENCE', raw, ...extra };
  }
  async *stream({ signal, intervalMs = 2000, onHealth = () => {} } = {}) {
    if (!Number.isSafeInteger(intervalMs) || intervalMs < 500) throw new Error('poll_interval_too_short');
    let failures = 0;
    while (!signal?.aborted) {
      try { const observations = await this.snapshot(signal); onHealth({ time: this.now(), received: true, valid: observations.length > 0, timely: observations.some(o => this.now() - o.timestamp <= 10000) }); yield observations; failures = 0; }
      catch (error) { if (signal?.aborted) break; this.error(error); failures++; onHealth({ time: this.now(), received: false, valid: false, timely: false }); }
      try { await delay(Math.max(intervalMs, Math.min(30000, 500 * 2 ** Math.min(failures, 6))), undefined, { signal }); }
      catch { break; }
    }
  }
}
export class GainsAdapter extends Adapter {
  constructor(options = {}) {
    super('gains', options); this.url = options.url ?? 'https://api.gains.trade/v1/arbitrum';
    // Research default: the `index` field. The pricing service uses `mark`: live evidence shows Gains `index` 2-7% away
    // from Hyperliquid and GMX on joined crypto markets while `mark` agrees with them (docs/research/OPEN_ORACLE_VALIDATION.md).
    if (!['index', 'mark'].includes(options.priceField ?? 'index')) throw new Error('invalid_price_field');
    this.priceField = options.priceField ?? 'index';
  }
  async discover(signal) {
    const response = await this.transport.request(`${this.url}/markets`, undefined, signal);
    this.inventory = rows(response).map((m, i) => ({ sourceMarketId: String(m?.symbol ?? `unresolved:${i}`), symbol: m?.symbol,
      baseAsset: m?.base, quoteAsset: m?.quote ?? (m?.symbol?.includes('/') ? m.symbol.split('/')[1] : null),
      assetClass: m?.category ?? m?.group ?? 'UNKNOWN', instrumentType: 'REFERENCE', unit: m?.base,
      priceDecimals: m?.priceDecimals ?? m?.decimals ?? 24, marketHours: m?.marketHours ?? null,
      session: m?.isOpen === false ? 'CLOSED' : m?.isOpen === true ? 'OPEN' : 'UNKNOWN',
      identityVerified: Boolean(m?.symbol && m?.base), semantics: 'UNDERLYING_REFERENCE', raw: m,
      identityEvidence: 'Gains market catalog base/quote; source-scoped identity only' }));
    this.inventoryComplete = true; return this.inventory;
  }
  async snapshot(signal) {
    const data = rows(await this.transport.request(`${this.url}/prices`, undefined, signal)), out = [];
    for (const p of data) try {
      // One configured field only: a missing value never silently substitutes the other field.
      out.push(this.observation(String(p.market), p[this.priceField], p.updatedAt, p, { microstructure: { priceField: this.priceField, markPrice: p.mark ?? null, indexPrice: p.index ?? null } }));
    } catch (error) { this.error(error, p?.market); }
    return out;
  }
  async historical(sourceMarketId, { from, to, interval = '1m', signal } = {}) {
    if (!['1m', '5m', '15m', '30m', '1h', '4h', '1d'].includes(interval) || !(from > 0 && to >= from)) throw new Error('unsupported_history_request');
    const response = await this.transport.request(`${this.url}/markets/${encodeURIComponent(sourceMarketId.replace('/', '-'))}/candles?interval=${interval}&from=${from}&to=${to}`, undefined, signal);
    return rows(response).map(c => ({ source: this.source, sourceMarketId, dataKind: 'PROVIDER_REFERENCE', semantics: 'PROVIDER_OHLC', raw: c, timestamp: timestamp(c.time) }));
  }
}
export class HyperliquidAdapter extends Adapter {
  constructor(options = {}) { super('hyperliquid', options); this.url = options.url ?? 'https://api.hyperliquid.xyz/info'; this.dexs = ['']; this.spot = [];
    // Builder dexes and spot are research inventory; a polling service can restrict itself to the main perp dex (rate budget).
    this.includeBuilderDexs = options.includeBuilderDexs ?? true; this.includeSpot = options.includeSpot ?? true;
    // `builderDexs` names the builder dexes to poll (the service polls only those its symbol aliases use, ADR 0087).
    // A failing builder dex never costs the main-dex snapshot.
    this.builderDexs = Array.isArray(options.builderDexs) ? [...new Set(options.builderDexs.filter(d => typeof d === 'string' && /^[a-z0-9]+$/.test(d)))] : null; }
  async info(body, signal) { return this.transport.request(this.url, body, signal); }
  parsePerps(response, dex, receivedAt = this.now()) {
    if (!Array.isArray(response) || !Array.isArray(response[0]?.universe) || !Array.isArray(response[1]) || response[0].universe.length !== response[1].length) throw new ProviderError('SCHEMA_INVALID');
    return response[0].universe.map((m, i) => ({ metadata: {
      sourceMarketId: `${dex || 'main'}/${m.name ?? `unresolved:${i}`}`, coin: m.name, dex, symbol: m.name,
      baseAsset: m.name, quoteAsset: dex ? null : 'USD', assetClass: dex ? 'UNKNOWN' : 'CRYPTO',
      instrumentType: 'PERPETUAL_UNDERLYING', priceDecimals: 24, unit: m.name,
      identityVerified: Boolean(m.name && Number.isInteger(m.szDecimals) && !dex), semantics: 'UNDERLYING_REFERENCE',
      delisted: Boolean(m.isDelisted), marketHours: null, raw: m,
      identityEvidence: dex ? null : 'Hyperliquid default perp oracle USD semantics; no spot or builder equivalence assumed'
    }, context: response[1][i], receivedAt }));
  }
  async discover(signal) {
    this.inventoryComplete = false;
    const dexs = this.builderDexs ? this.builderDexs.map(name => ({ name })) : this.includeBuilderDexs ? array(await this.info({ type: 'perpDexs' }, signal)) : [];
    this.dexs = ['', ...new Set(dexs.filter(Boolean).map(d => d.name).filter(n => typeof n === 'string' && n))];
    const all = [];
    for (const dex of this.dexs) {
      try { all.push(...this.parsePerps(await this.info({ type: 'metaAndAssetCtxs', dex }, signal), dex).map(p => p.metadata)); }
      catch (error) { this.error(error, `dex:${dex}`); }
    }
    if (this.includeSpot) try {
    const spot = await this.info({ type: 'spotMeta' }, signal);
    if (!Array.isArray(spot?.universe) || !Array.isArray(spot?.tokens)) throw new ProviderError('SCHEMA_INVALID');
    const tokens = new Map(spot.tokens.map(t => [t.index, t]));
    this.spot = spot.universe.map((m, i) => ({ sourceMarketId: `spot/${m.name ?? i}`, symbol: m.name,
      baseAsset: tokens.get(m.tokens?.[0])?.name ?? null, quoteAsset: tokens.get(m.tokens?.[1])?.name ?? null,
      assetClass: 'CRYPTO', instrumentType: 'SPOT', unit: tokens.get(m.tokens?.[0])?.name ?? null,
      identityVerified: false, semantics: 'SPOT_MARK', raw: m, priceDecimals: 24 }));
    } catch (error) { this.error(error, 'spot_inventory'); }
    this.inventory = [...all, ...this.spot]; this.inventoryComplete = !this.errors.some(e => e.sourceMarketId?.startsWith('dex:') || e.sourceMarketId === 'spot_inventory'); return this.inventory;
  }
  async snapshot(signal) {
    const out = [];
    for (const dex of this.dexs) {
      const requestedAt = this.now();
      let parsed;
      try { parsed = this.parsePerps(await this.info({ type: 'metaAndAssetCtxs', dex }, signal), dex); }
      catch (error) { if (!dex || signal?.aborted) throw error; this.error(error, `dex:${dex}`); continue; }
      for (const { metadata: m, context: p } of parsed) try {
        out.push(this.observation(m.sourceMarketId, p.oraclePx, undefined, p, {
          microstructure: { markPrice: p.markPx ?? null, midPrice: p.midPx ?? null, lastTradePrice: null,
            sourceVolume: p.dayNtlVlm ?? null, volumeDefinition: '24h_USD_NOTIONAL', openInterest: p.openInterest ?? null, fundingRate: p.funding ?? null }
        }, requestedAt));
      } catch (error) { this.error(error, m.sourceMarketId); }
    }
    // Public context snapshots do not publish event times. Receipt times are explicit and default-ineligible.
    return out;
  }
  async historical(sourceMarketId, { from, to, interval = '1m', signal } = {}) {
    const market = this.inventory.find(m => m.sourceMarketId === sourceMarketId);
    if (!market?.coin || !(from > 0 && to >= from)) throw new Error('unsupported_history_request');
    const response = await this.info({ type: 'candleSnapshot', req: { coin: market.coin, interval, startTime: from, endTime: to } }, signal);
    return array(response).map(c => ({ source: this.source, sourceMarketId, dataKind: 'PROVIDER_REFERENCE', semantics: 'TRADE_OHLC', timestamp: timestamp(c.t), raw: c }));
  }
}
export class GMXAdapter extends Adapter {
  constructor(options = {}) {
    super('gmx', options); this.networks = options.networks ?? [
      { name: 'arbitrum', oracle: 'https://arbitrum-api.gmxinfra.io', api: 'https://arbitrum.gmxapi.io' },
      { name: 'avalanche', oracle: 'https://avalanche-api.gmxinfra.io', api: 'https://avalanche.gmxapi.io' }
    ];
    this.capabilities = { ...this.capabilities, priceEncoding: 'GMX_API_30_DECIMALS_PER_WHOLE_TOKEN' };
  }
  async discover(signal) {
    this.inventoryComplete = false; const all = [];
    let complete = true; this.schema = [];
    for (const network of this.networks) {
      try {
      const tokenResponse = await this.transport.request(`${network.oracle}/tokens`, undefined, signal);
      const marketResponse = await this.transport.request(`${network.oracle}/markets`, undefined, signal);
      this.schema.push({ network: network.name, tokenEnvelope: Array.isArray(tokenResponse) ? 'ARRAY' : Object.keys(tokenResponse ?? {}), marketEnvelope: Array.isArray(marketResponse) ? 'ARRAY' : Object.keys(marketResponse ?? {}) });
      const tokens = entries(catalog(tokenResponse, 'tokens'));
      const markets = entries(catalog(marketResponse, 'markets'));
      for (const [i, m] of markets.entries()) {
        const address = addressOf(m.marketToken ?? m.marketTokenAddress ?? m.address ?? m._key);
        const indexAddress = addressOf(m.indexToken ?? m.indexTokenAddress);
        // A market without an index address never matches a token without one (no undefined === undefined identity).
        const token = tokens.find(t => sameAddress(addressOf(t.address ?? t.tokenAddress ?? t._key), indexAddress));
        const symbol = token?.symbol ?? token?.tokenSymbol ?? m.name ?? `unresolved:${i}`;
        all.push({ sourceMarketId: `${network.name}/${address ?? `unresolved:${i}`}`, symbol,
          baseAsset: symbol, quoteAsset: token ? 'USD' : null, assetClass: 'UNKNOWN', instrumentType: 'PERPETUAL_UNDERLYING',
          unit: token ? addressOf(token.address ?? token.tokenAddress ?? token._key) : null, priceDecimals: 24,
          identityVerified: Boolean(token && address), semantics: 'UNDERLYING_REFERENCE',
          network: network.name, tokenAddress: indexAddress, marketHours: null, raw: m,
          identityEvidence: 'GMX network-scoped indexToken contract identity; wrapped assets remain distinct' });
      }
      // Every oracle token also remains visible, including tokens with no active trading market.
      for (const [i, token] of tokens.entries()) {
        const address = addressOf(token.address ?? token.tokenAddress ?? token._key);
        all.push({ sourceMarketId: `${network.name}/token/${address ?? `unresolved:${i}`}`, symbol: token.symbol ?? token.tokenSymbol,
          baseAsset: token.symbol ?? token.tokenSymbol, quoteAsset: 'USD', assetClass: 'UNKNOWN', instrumentType: 'TOKEN_REFERENCE',
          unit: address ?? null, priceDecimals: 24, identityVerified: Boolean(address), semantics: 'UNDERLYING_REFERENCE',
          network: network.name, tokenAddress: address ?? null, raw: token,
          identityEvidence: 'GMX oracle network token catalog; no wrapped-token equivalence assumed' });
      }
      } catch (error) { complete = false; this.error(error, `network:${network.name}`); }
    }
    this.inventory = all; this.inventoryComplete = complete; return all;
  }
  async snapshot(signal) {
    const out = [];
    for (const network of this.networks) {
      // This API's documented 10^30 per whole token encoding is distinct from the keeper's per-unit encoding.
      const response = await this.transport.request(`${network.api}/v1/prices/tickers`, undefined, signal);
      if (!response?.prices || typeof response.prices !== 'object' || !timestamp(response.originTs)) throw new ProviderError('SCHEMA_INVALID');
      // One case-insensitive address index per snapshot instead of a scan of every price for every inventory row.
      const byAddress = new Map(Object.entries(response.prices).map(([key, value]) => [key.toLowerCase(), value]));
      for (const m of this.inventory.filter(m => m.network === network.name)) try {
        const p = typeof m.tokenAddress === 'string' ? byAddress.get(m.tokenAddress.toLowerCase()) : undefined;
        if (!p) continue;
        if (!/^\d{1,100}$/.test(p.minPrice) || !/^\d{1,100}$/.test(p.maxPrice)) throw new ProviderError('INVALID_PRICE');
        const min = BigInt(p.minPrice), max = BigInt(p.maxPrice);
        if (min <= 0n || max < min) throw new ProviderError('INVALID_INTERVAL');
        const midpoint = divRound((min + max) * SCALE, 2n * 10n ** 30n);
        out.push(this.observation(m.sourceMarketId, format(midpoint), response.originTs, p, {
          interval: { min: p.minPrice, max: p.maxPrice, scale: 30, timestamp: response.originTs, tokenAddress: m.tokenAddress },
          timestampNote: 'originTs is the oldest price in the snapshot, a conservative age bound'
        }));
      } catch (error) { this.error(error, m.sourceMarketId); }
    }
    return out;
  }
  async historical(sourceMarketId, { interval = '1m', limit = 100, signal } = {}) {
    const m = this.inventory.find(m => m.sourceMarketId === sourceMarketId), network = this.networks.find(n => n.name === m?.network);
    if (!m?.symbol || !network || !Number.isInteger(limit) || limit < 1 || limit > 1000) throw new Error('unsupported_history_request');
    const response = await this.transport.request(`${network.oracle}/prices/candles?tokenSymbol=${encodeURIComponent(m.symbol)}&period=${encodeURIComponent(interval)}&limit=${limit}`, undefined, signal);
    return array(response?.candles).map(c => ({ source: this.source, sourceMarketId, dataKind: 'PROVIDER_REFERENCE', semantics: 'PROVIDER_OHLC', timestamp: timestamp(c[0]), raw: c }));
  }
}
/**
 * dYdX v4 public indexer. One request returns every perpetual market with its
 * protocol oracle price (`oraclePrice`, USD). The snapshot carries no per-market
 * event time, so observations use receipt time (allowed only by the dydx
 * source policy, with a short age bound). Only ACTIVE markets are inventory;
 * FINAL_SETTLEMENT markets are kept out.
 */
export class DydxAdapter extends Adapter {
  constructor(options = {}) { super('dydx', options); this.url = options.url ?? 'https://indexer.dydx.trade/v4'; }
  parse(response) {
    const markets = response?.markets;
    if (!markets || typeof markets !== 'object' || Array.isArray(markets)) throw new ProviderError('SCHEMA_INVALID');
    return Object.values(markets);
  }
  metadata(m, i) {
    const ticker = typeof m?.ticker === 'string' ? m.ticker : null, [base, quote] = ticker?.split('-') ?? [];
    return { sourceMarketId: ticker ?? `unresolved:${i}`, symbol: ticker, coin: base ?? null, baseAsset: base ?? null,
      quoteAsset: quote === 'USD' ? 'USD' : null, assetClass: 'CRYPTO', instrumentType: 'PERPETUAL_UNDERLYING', unit: base ?? null,
      priceDecimals: 24, identityVerified: Boolean(ticker && base && quote === 'USD' && m.status === 'ACTIVE'),
      semantics: 'UNDERLYING_REFERENCE', delisted: m?.status !== 'ACTIVE', marketHours: null, raw: m,
      identityEvidence: 'dYdX v4 indexer perpetual ticker BASE-USD with the protocol oracle price; source-scoped identity only' };
  }
  async discover(signal) {
    this.inventoryComplete = false;
    const markets = this.parse(await this.transport.request(`${this.url}/perpetualMarkets`, undefined, signal));
    this.inventory = markets.map((m, i) => this.metadata(m, i)).filter(m => !m.delisted);
    this.inventoryComplete = true; return this.inventory;
  }
  async snapshot(signal) {
    const out = [], requestedAt = this.now();
    for (const m of this.parse(await this.transport.request(`${this.url}/perpetualMarkets`, undefined, signal))) {
      if (m?.status !== 'ACTIVE') continue;
      try {
        out.push(this.observation(String(m.ticker), m.oraclePrice, undefined, m, { microstructure: {
          markPrice: null, lastTradePrice: null, sourceVolume: m.volume24H ?? null, volumeDefinition: '24h_USD_NOTIONAL',
          openInterest: m.openInterest ?? null, fundingRate: m.nextFundingRate ?? null } }, requestedAt));
      } catch (error) { this.error(error, m?.ticker); }
    }
    return out;
  }
  async historical(sourceMarketId, { from, to, interval = '1m', signal } = {}) {
    const resolution = { '1m': '1MIN', '5m': '5MINS', '15m': '15MINS', '30m': '30MINS', '1h': '1HOUR', '4h': '4HOURS', '1d': '1DAY' }[interval];
    if (!resolution || !(from > 0 && to >= from)) throw new Error('unsupported_history_request');
    const response = await this.transport.request(`${this.url}/candles/perpetualMarkets/${encodeURIComponent(sourceMarketId)}?resolution=${resolution}&fromISO=${new Date(from).toISOString()}&toISO=${new Date(to).toISOString()}`, undefined, signal);
    return array(response?.candles).map(c => ({ source: this.source, sourceMarketId, dataKind: 'PROVIDER_REFERENCE', semantics: 'TRADE_OHLC', timestamp: timestamp(c.startedAt), raw: c }));
  }
}
/**
 * Lighter public REST API. `orderBookDetails` returns every perpetual market
 * with its `index_price` (the underlying reference) and `mark_price`. The
 * snapshot has no per-market event time, so observations use receipt time
 * (allowed only by the lighter source policy). Lighter quotes in USDC; the
 * index price is the USD underlying reference, as Hyperliquid's oracle price.
 * Tickers such as 1000PEPE are quoted per 1,000 units.
 */
export class LighterAdapter extends Adapter {
  constructor(options = {}) { super('lighter', options); this.url = options.url ?? 'https://mainnet.zklighter.elliot.ai/api/v1';
    this.capabilities = { ...this.capabilities, historical: 'NONE' }; }
  parse(response) {
    if (!Array.isArray(response?.order_book_details)) throw new ProviderError('SCHEMA_INVALID');
    return response.order_book_details;
  }
  metadata(m, i) {
    const symbol = typeof m?.symbol === 'string' ? m.symbol : null, id = Number.isInteger(m?.market_id) ? m.market_id : null;
    return { sourceMarketId: id === null ? `unresolved:${i}` : String(id), symbol, coin: symbol, baseAsset: symbol,
      quoteAsset: 'USD', assetClass: 'UNKNOWN', instrumentType: 'PERPETUAL_UNDERLYING', unit: symbol, priceDecimals: 24,
      identityVerified: Boolean(symbol && id !== null && m.market_type === 'perp' && m.status === 'active' && !m.is_frozen),
      semantics: 'UNDERLYING_REFERENCE', delisted: m?.status !== 'active' || Boolean(m?.is_frozen), marketHours: null, raw: m,
      identityEvidence: 'Lighter perp market_id with its USD index price; source-scoped identity only' };
  }
  async discover(signal) {
    this.inventoryComplete = false;
    this.inventory = this.parse(await this.transport.request(`${this.url}/orderBookDetails`, undefined, signal))
      .filter(m => m?.market_type === 'perp').map((m, i) => this.metadata(m, i)).filter(m => !m.delisted);
    this.inventoryComplete = true; return this.inventory;
  }
  async snapshot(signal) {
    const out = [], requestedAt = this.now();
    for (const m of this.parse(await this.transport.request(`${this.url}/orderBookDetails`, undefined, signal))) {
      if (m?.market_type !== 'perp' || m.status !== 'active' || m.is_frozen) continue;
      try {
        out.push(this.observation(String(m.market_id), String(m.index_price), undefined, m, { microstructure: {
          markPrice: m.mark_price ?? null, lastTradePrice: m.last_trade_price ?? null,
          sourceVolume: m.daily_quote_token_volume ?? null, volumeDefinition: '24h_USDC_NOTIONAL', openInterest: m.open_interest ?? null } }, requestedAt));
      } catch (error) { this.error(error, m?.market_id); }
    }
    return out;
  }
  async historical() { throw new Error('unsupported_history_request'); }
}
