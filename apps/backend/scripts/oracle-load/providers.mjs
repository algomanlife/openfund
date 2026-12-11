/**
 * Deterministic fake price providers for Open Oracle load tests.
 *
 * One local HTTP server answers the public endpoints the adapters read
 * (Gains, Hyperliquid, GMX, dYdX v4 indexer, Lighter) with catalogs of
 * realistic size. Every crypto base follows a seeded random walk: the "true"
 * price the composite is scored against. Each source reports that price with
 * its own small bias and update cadence. A control object changes one
 * source's behaviour while the test runs:
 *   latencyMs  delay before every answer (a slow source)
 *   fail       HTTP status to answer with (a failing source)
 *   freeze     keep answering the last prices (a stuck feed with fresh receipt times)
 *   lagMs      answer the true price from this long ago (a lagging feed)
 *   bias       { BASE: factor } multiplies that base's price (an outlier)
 * Nothing here touches the network beyond 127.0.0.1.
 */
import { createServer } from 'node:http';

export const SOURCES = Object.freeze(['gains', 'hyperliquid', 'gmx', 'dydx', 'lighter']);

/* xorshift32: reproducible across runs and Node versions */
export function rng(seed = 0x9e3779b9) {
  let x = seed >>> 0 || 1;
  return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 0x100000000; };
}
const fixed = n => { const s = n.toFixed(n >= 1 ? 6 : 12); return s.includes('.') ? s.replace(/0+$/, '').replace(/\.$/, '') : s; };

/**
 * Market universe. Sizes follow the live catalogs recorded in
 * benchmarks/live-coverage.json (rounded): about 250 Gains crypto markets and
 * 240 other Gains markets; Hyperliquid, dYdX, Lighter and GMX each list a
 * subset of the crypto bases.
 */
export function universe({ crypto = 250, other = 240, seed = 7 } = {}) {
  const random = rng(seed), bases = [];
  for (let i = 0; i < crypto; i++) {
    const magnitude = [0.00001, 0.01, 0.5, 5, 50, 500, 5000, 50000][i % 8];
    const base = i === 0 ? 'BTC' : i === 1 ? 'ETH' : i === 2 ? 'SOL' : `C${String(i).padStart(3, '0')}`;
    bases.push({ base, price: magnitude * (1 + random()), crypto: true,
      hyperliquid: i < 200, dydx: i < 220, lighter: i % 2 === 0 && i < 260, gmx: i < 80,
      thousands: magnitude < 0.001 && i % 3 === 0 });
  }
  for (let i = 0; i < other; i++) bases.push({ base: `F${String(i).padStart(3, '0')}`, price: 1 + random() * 200, crypto: false, group: ['forex', 'stocks', 'indices', 'commodities'][i % 4] });
  return bases;
}

export function createProviders({ seed = 11, stepMs = 250, volatility = 0.0002, crypto, other } = {}) {
  const random = rng(seed), markets = universe({ crypto, other });
  const history = new Map(markets.map(m => [m.base, [{ at: Date.now(), price: m.price }]]));
  const control = Object.fromEntries(SOURCES.map(s => [s, { latencyMs: 0, fail: 0, freeze: false, lagMs: 0, bias: {} }]));
  const bias = Object.fromEntries(SOURCES.map(s => [s, new Map(markets.map(m => [m.base, 1 + (random() - 0.5) * 0.0004]))]));
  const frozen = Object.fromEntries(SOURCES.map(s => [s, null]));
  const gainsChanged = new Map(markets.map(m => [m.base, Date.now()]));
  const stats = Object.fromEntries(SOURCES.map(s => [s, { requests: 0, bytes: 0, failures: 0 }]));
  const listeners = new Set();
  /* the true price walk */
  const walk = setInterval(() => {
    const at = Date.now(), changed = [];
    for (const m of markets) {
      const shock = (random() - 0.5) * 2 * volatility;
      m.price *= Math.exp(shock);
      const h = history.get(m.base); h.push({ at, price: m.price });
      while (h.length > 2 && h[1].at < at - 30000) h.shift();
      /* Gains republishes a market only when its price moves past a small step */
      if (Math.abs(shock) > volatility * 0.3) { gainsChanged.set(m.base, at); changed.push(m); }
    }
    for (const fn of listeners) fn(changed, at);
  }, stepMs);
  walk.unref?.();
  const truth = (base, at = Date.now()) => {
    const h = history.get(base); if (!h) return null;
    for (let i = h.length - 1; i >= 0; i--) if (h[i].at <= at) return h[i].price;
    return h[0].price;
  };
  const quote = (source, m, at = Date.now()) => {
    const c = control[source];
    const p = truth(m.base, at - c.lagMs) * bias[source].get(m.base) * (c.bias[m.base] ?? 1);
    return m.thousands && source !== 'gains' && source !== 'gmx' ? p * 1000 : p;
  };
  const snapshot = (source, build) => {
    if (control[source].freeze) return frozen[source] ??= build();
    frozen[source] = null; return build();
  };
  const tickerOf = (source, m) => m.thousands ? (source === 'hyperliquid' ? `k${m.base}` : `1000${m.base}`) : m.base;
  const address = i => '0x' + i.toString(16).padStart(40, '0');
  const gmxMarkets = markets.filter(m => m.gmx);
  const filler = 'x'.repeat(2600); /* Lighter answers about 3 KB per market (about 430 KB per poll live) */

  const routes = {
    'gains:/v1/arbitrum/markets': () => ({ data: markets.map((m, i) => ({ symbol: `${m.base}/USD`, base: m.base, quote: 'USD', group: m.crypto ? 'crypto' : m.group, isOpen: true, pairIndex: i, maxLeverage: m.crypto ? 150 : 50,
      funding: { openInterestLongUsd: 1000 + i, openInterestShortUsd: 900 + i, fundingRateLongHourly: 0.00001 } })) }),
    'gains:/v1/arbitrum/prices': () => ({ data: markets.map(m => ({ market: `${m.base}/USD`, mark: fixed(quote('gains', m)), index: fixed(quote('gains', m) * 1.03), updatedAt: gainsChanged.get(m.base) })) }),
    /* builder dexes (the service polls `xyz` for forex and metal aliases, ADR 0087) list nothing in the load test */
    'hyperliquid:metaAndAssetCtxs': body => body?.dex ? [{ universe: [] }, []] : snapshot('hyperliquid', () => {
      const list = markets.filter(m => m.hyperliquid);
      return [{ universe: list.map(m => ({ name: tickerOf('hyperliquid', m), szDecimals: 3 })) },
        list.map(m => { const p = quote('hyperliquid', m); return { oraclePx: fixed(p), markPx: fixed(p), midPx: fixed(p), prevDayPx: fixed(p * 0.99), dayNtlVlm: '1000000', openInterest: '10', funding: '0.00001' }; })];
    }),
    'hyperliquid:candleSnapshot': body => {
      const out = [], step = 60000;
      for (let t = Math.floor(body.req.startTime / step) * step; t <= body.req.endTime && out.length < 5000; t += step) out.push({ t, c: '1', v: '1000' });
      return out;
    },
    'gmx:/tokens': () => ({ tokens: gmxMarkets.map((m, i) => ({ symbol: m.base, address: address(i + 1), decimals: 18 })) }),
    'gmx:/markets': () => ({ markets: gmxMarkets.map((m, i) => ({ marketToken: address(1000 + i), indexToken: address(i + 1), name: `${m.base}/USD` })) }),
    'gmx:/v1/prices/tickers': () => snapshot('gmx', () => {
      const prices = {};
      gmxMarkets.forEach((m, i) => { const p = BigInt(Math.round(quote('gmx', m) * 1e12)) * 10n ** 18n; prices[address(i + 1)] = { minPrice: String(p - p / 20000n), maxPrice: String(p + p / 20000n) }; });
      return { prices, originTs: Date.now() };
    }),
    'dydx:/v4/perpetualMarkets': () => snapshot('dydx', () => ({ markets: Object.fromEntries(markets.filter(m => m.dydx).map(m => {
      const ticker = `${tickerOf('dydx', m)}-USD`;
      return [ticker, { ticker, status: 'ACTIVE', oraclePrice: fixed(quote('dydx', m)), volume24H: '100000', openInterest: '5', nextFundingRate: '0' }];
    })) })),
    'dydx:candles': () => ({ candles: [] }),
    'lighter:/api/v1/orderBookDetails': () => snapshot('lighter', () => ({ order_book_details: markets.filter(m => m.lighter).map((m, i) => {
      const p = quote('lighter', m);
      return { symbol: tickerOf('lighter', m), market_id: i, market_type: 'perp', status: 'active', is_frozen: false, index_price: fixed(p), mark_price: fixed(p),
        last_trade_price: fixed(p), daily_quote_token_volume: 1000, open_interest: 1, description: filler };
    }) })),
  };
  // Compare the request key with the known routes instead of indexing by it,
  // so a request can only reach a handler listed above.
  const handlers = Object.entries(routes);
  const call = (key, body) => {
    for (const [name, handler] of handlers) if (name === key) return handler(body);
    return undefined;
  };
  const route = (source, path, body) => {
    if (source === 'hyperliquid') return call(`hyperliquid:${body?.type}`, body);
    if (source === 'dydx' && path.startsWith('/v4/candles/')) return routes['dydx:candles']();
    if (source === 'gains') {
      if (/\/candles\b/.test(path)) return { data: [{ time: Date.now() - 60000, open: 1, high: 1, low: 1, close: 1 }, { time: Date.now(), open: 1, high: 1, low: 1, close: 1 }] };
      if (/\/book\b/.test(path)) return { bids: [], asks: [] };
      if (/\/trades\b/.test(path)) return { data: [] };
    }
    return call(`${source}:${path.split('?')[0]}`, body);
  };
  const server = createServer(async (req, res) => {
    const [, source, ...rest] = req.url.split('/');
    const path = '/' + rest.join('/');
    if (!SOURCES.includes(source)) { res.writeHead(404).end(); return; }
    let raw = ''; for await (const chunk of req) raw += chunk;
    const body = raw ? JSON.parse(raw) : undefined;
    const c = control[source], s = stats[source];
    s.requests++;
    if (c.latencyMs) await new Promise(resolve => setTimeout(resolve, c.latencyMs));
    if (c.fail) { s.failures++; res.writeHead(c.fail, { 'content-type': 'application/json' }).end('{"error":"injected"}'); return; }
    const value = route(source, path, body);
    if (value === undefined) { res.writeHead(404).end(); return; }
    const text = JSON.stringify(value); s.bytes += Buffer.byteLength(text);
    res.writeHead(200, { 'content-type': 'application/json' }).end(text);
  });
  return {
    markets, control, stats, truth, server,
    /** Gains price-socket frames: subscribe to `(changed, at)` true-price moves */
    onMove(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    gainsQuote: m => ({ market: `${m.base}/USD`, mark: fixed(quote('gains', m)), index: fixed(quote('gains', m) * 1.03), updatedAt: gainsChanged.get(m.base) }),
    async listen(port = 0) { await new Promise(resolve => server.listen(port, '127.0.0.1', resolve)); return server.address().port; },
    reset() { for (const s of SOURCES) { Object.assign(control[s], { latencyMs: 0, fail: 0, freeze: false, lagMs: 0, bias: {} }); frozen[s] = null; } },
    resetStats() { for (const s of SOURCES) Object.assign(stats[s], { requests: 0, bytes: 0, failures: 0 }); },
    async close() { clearInterval(walk); server.closeAllConnections?.(); await new Promise(resolve => server.close(resolve)); },
  };
}

/** Rewrites the real provider origins the adapters use to the fake server. */
export const PROVIDER_ORIGINS = Object.freeze({
  'https://api.gains.trade': 'gains',
  'https://api.hyperliquid.xyz': 'hyperliquid',
  'https://arbitrum-api.gmxinfra.io': 'gmx',
  'https://arbitrum.gmxapi.io': 'gmx',
  'https://indexer.dydx.trade': 'dydx',
  'https://mainnet.zklighter.elliot.ai': 'lighter',
});
export function providerFetch(port, fetchImpl = fetch) {
  return (input, init) => {
    const url = String(input instanceof Request ? input.url : input);
    for (const [origin, source] of Object.entries(PROVIDER_ORIGINS)) {
      if (url.startsWith(origin)) {
        const path = url.slice(origin.length);
        return fetchImpl(`http://127.0.0.1:${port}/${source}${path}`, init);
      }
    }
    return Promise.reject(new Error(`load test: blocked request to ${new URL(url).origin}`));
  };
}
