/**
 * Open Oracle runtime wiring (ADR 0059) — no network, no database.
 * MarketData executes only on usable composites; the public API publishes
 * composites without provider payloads; the regional mirror follows the
 * upstream SSE stream; configuration is validated at startup.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { MarketData } from '../market-data.js'
import { oracleConfig, oracleRoutes, OracleMirror, compact } from '../open-oracle.js'
import { OpenOracleService } from '../../../packages/open-oracle/src/index.mjs'
import { freshMark } from '../trading-math.js'

const T0 = 1795500000000
class FakeSocket extends EventEmitter { send() {} close() { this.emit('close') } }
const json = body => ({ ok: true, json: async () => body })
const catalog = { data: [
  { symbol: 'BTC/USD', base: 'BTC', quote: 'USD', group: 'crypto', isOpen: true },
  { symbol: 'EUR/USD', base: 'EUR', quote: 'USD', group: 'forex', isOpen: true },
] }

function setup() {
  const clock = { t: T0 }
  const prices = { data: [
    { market: 'BTC/USD', mark: '100000', index: '100000', updatedAt: clock.t },
    { market: 'EUR/USD', mark: '1.1', index: '1.1', updatedAt: clock.t },
  ] }
  const md = new MarketData({ now: () => clock.t, WebSocketImpl: FakeSocket, fetchImpl: async url => json(url.endsWith('/markets') ? catalog : prices) })
  const service = new OpenOracleService({ now: () => clock.t, logger: {} })
  service.external.hyperliquid.inventory = [{ sourceMarketId: 'main/BTC', coin: 'BTC', dex: '', symbol: 'BTC', baseAsset: 'BTC', quoteAsset: 'USD', instrumentType: 'PERPETUAL_UNDERLYING', unit: 'BTC', identityVerified: true, semantics: 'UNDERLYING_REFERENCE', delisted: false }]
  md.attachOracle(service)
  return { md, service, clock }
}
const hl = (service, price, at) => service.accept('hyperliquid', [{ source: 'hyperliquid', sourceMarketId: 'main/BTC', price, timestamp: at, receivedAt: at, timestampKind: 'RECEIPT', semantics: 'UNDERLYING_REFERENCE' }])

test('MARKET_PRICE_SOURCE and OPEN_ORACLE_UPSTREAM are validated at startup', () => {
  assert.deepEqual(oracleConfig({}), { source: 'open-oracle', upstream: null })
  assert.equal(oracleConfig({ MARKET_PRICE_SOURCE: 'GAINS' }).source, 'gains')
  assert.throws(() => oracleConfig({ MARKET_PRICE_SOURCE: 'chainlink' }), /MARKET_PRICE_SOURCE/)
  assert.equal(oracleConfig({ OPEN_ORACLE_UPSTREAM: 'https://openfi.cloud/' }).upstream, 'https://openfi.cloud')
  for (const bad of ['http://openfi.cloud', 'openfi.cloud', 'https://openfi.cloud/api', 'https://u:p@openfi.cloud']) assert.throws(() => oracleConfig({ OPEN_ORACLE_UPSTREAM: bad }), /OPEN_ORACLE_UPSTREAM/, bad)
  assert.equal(oracleConfig({ OPEN_ORACLE_UPSTREAM: 'http://127.0.0.1:8080' }).upstream, 'http://127.0.0.1:8080')
})

test('with an oracle attached the engine executes on composites, not raw Gains quotes', async () => {
  const { md, service, clock } = setup()
  const ticks = []; md.onTick((symbol, mark) => ticks.push([symbol, mark]))
  await md.bootstrap(); md.stop()
  assert.equal(md.gainsMarks.size, 2)
  assert.equal(md.tradeable('BTC/USD').ok, false, 'no composite yet: Gains alone is not the execution price')
  hl(service, '100200', clock.t)
  clock.t += 1000; service.tick()
  const btc = service.get('BTC/USD')
  assert.equal(btc.mode, 'DUAL_SOURCE')
  const t = md.tradeable('BTC/USD')
  assert.equal(t.ok, true); assert.equal(t.mark, btc.price); assert.notEqual(t.mark, '100000')
  assert.equal(md.marks.get('BTC/USD').mode, 'DUAL_SOURCE')
  assert.equal(md.tradeable('EUR/USD').mark, '1.1', 'single-source composites stay executable')
  assert.ok(ticks.some(([symbol, mark]) => symbol === 'BTC/USD' && mark === btc.price))
})

test('divergent composites are kept for valuation but never executable', async () => {
  const { md, service, clock } = setup()
  await md.bootstrap(); md.stop()
  hl(service, '100000', clock.t); clock.t += 1000; service.tick()
  assert.equal(md.tradeable('BTC/USD').ok, true)
  hl(service, '120000', clock.t); clock.t += 1000; service.tick()
  assert.equal(service.get('BTC/USD').mode, 'DIVERGENT')
  assert.deepEqual(md.tradeable('BTC/USD'), { ok: false, reason: 'stale_price' })
  assert.equal(md.mark('BTC/USD').blocked, 'DIVERGENT')
  assert.equal(freshMark(md, 'BTC/USD'), null, 'liquidation and settlement never use a divergent composite')
})

test('composites age out of execution when the service stops evaluating', async () => {
  const { md, service, clock } = setup()
  await md.bootstrap(); md.stop()
  clock.t += 1000; service.tick()
  assert.equal(md.tradeable('EUR/USD').ok, true)
  clock.t += 6000
  assert.deepEqual(md.tradeable('EUR/USD'), { ok: false, reason: 'stale_price' })
})

test('the Gains-only fallback is unchanged without an attached oracle', async () => {
  const md = new MarketData({ now: () => T0, WebSocketImpl: FakeSocket, fetchImpl: async url => json(url.endsWith('/markets') ? catalog : { data: [{ market: 'BTC/USD', mark: '100000', index: '99990', updatedAt: T0 }] }) })
  await md.bootstrap(); md.stop()
  assert.equal(md.tradeable('BTC/USD').mark, '100000')
})

/* minimal Router/response doubles: the routes only use get(), status/set/json, writeHead/write */
function fakeRouter() { const routes = new Map(); return Object.assign(() => ({ get: (path, ...handlers) => routes.set(path, handlers.at(-1)) }), { routes }) }
function response() {
  const res = new EventEmitter(); res.statusCode = 200; res.headers = {}; res.chunks = []
  Object.assign(res, { status(c) { this.statusCode = c; return this }, set(k, v) { this.headers[k] = v; return this }, json(b) { this.body = b; return this },
    type(t) { this.headers['Content-Type'] = t; return this }, send(text) { this.body = JSON.parse(text); return this },
    writeHead(c, h) { this.statusCode = c; Object.assign(this.headers, h) }, write(c) { this.chunks.push(c); return true }, destroy() { this.emit('close') } })
  return res
}

test('the public API serves composites without provider payloads and streams changes', async () => {
  const { md, service, clock } = setup()
  await md.bootstrap(); md.stop()
  hl(service, '100200', clock.t); clock.t += 1000; service.tick()
  const R = fakeRouter(); let current = null
  const api = oracleRoutes({ Router: R, oracle: () => current, limit: () => (q, s, n) => n(), now: () => clock.t })
  const get = (path, req = {}) => { const res = response(); R.routes.get(path)({ query: {}, params: {}, on() {}, ...req }, res); return res }
  assert.equal(get('/api/oracle/prices').statusCode, 503, 'no oracle on this process: explicit unavailability')
  current = service
  const list = get('/api/oracle/prices')
  assert.equal(list.headers['Cache-Control'], 'no-store'); assert.equal(list.body.source, 'open-oracle')
  assert.deepEqual(Object.keys(list.body.data[0]).sort(), ['at', 'confidence', 'configured', 'eligible', 'market', 'mode', 'price', 'stale'])
  assert.equal(get('/api/oracle/prices/:market', { params: { market: 'btc-usd' } }).body.sources.length, 2)
  assert.equal(get('/api/oracle/prices/:market', { params: { market: 'NOPE-USD' } }).statusCode, 404)
  assert.ok(!JSON.stringify(get('/api/oracle/status').body).includes('rawObservation'))
  const req = new EventEmitter(); req.query = {}; req.params = {}
  const stream = response(); R.routes.get('/api/oracle/stream')(req, stream)
  assert.match(stream.chunks[1], /^event: snapshot\n/)
  hl(service, '100400', clock.t); clock.t += 1000; service.tick()
  assert.ok(stream.chunks.some(c => c.startsWith('event: prices\n') && c.includes('BTC/USD')))
  req.emit('close'); const n = stream.chunks.length
  clock.t += 1000; hl(service, '100600', clock.t); service.tick()
  assert.equal(stream.chunks.length, n, 'a closed stream is unsubscribed'); assert.equal(service.listeners.size, 1)
  api.close()
})

test('the regional mirror follows the upstream stream and reports its freshness', async () => {
  let now = T0
  const mirror = new OracleMirror({ upstream: 'https://global.invalid', now: () => now, logger: {} })
  const record = { market: 'BTC/USD', price: '100100', mode: 'TRIPLE_SOURCE', confidence: 91, stale: false, at: T0, eligible: 3, configured: 3 }
  const encoder = new TextEncoder()
  async function* body() {
    yield encoder.encode('retry: 3000\n\n')
    yield encoder.encode(`event: snapshot\ndata: ${JSON.stringify({ at: T0, data: [record] })}\n\nevent: pri`)
    yield encoder.encode(`ces\ndata: ${JSON.stringify({ at: T0 + 1000, data: [{ ...record, price: '100200', at: T0 + 1000 }] })}\n\n: heartbeat\n\n`)
  }
  const seen = []; mirror.onUpdate(changed => seen.push(...changed.map(r => r.price)))
  await mirror.consume(body())
  assert.deepEqual(seen, ['100100', '100200'])
  assert.deepEqual(compact(mirror.get('BTC/USD')), { ...record, price: '100200', at: T0 + 1000 })
  assert.equal(mirror.status().mirror.connected, true)
  /* #637: a lost upstream makes every price stale, once, until it answers again */
  assert.equal(mirror.get('BTC/USD').stale, false); mirror.checkLost()
  now += 31000; assert.equal(mirror.status().mirror.connected, false)
  assert.equal(mirror.get('BTC/USD').stale, true); assert.ok(mirror.snapshot().every(r => r.stale))
  const updates = [], version = mirror.version; mirror.onUpdate(changed => updates.push(changed.map(r => r.stale)))
  mirror.checkLost(); mirror.checkLost()
  assert.deepEqual(updates, [[true]]); assert.equal(mirror.version, version + 1)
  mirror.apply('prices', { data: [] })
  assert.deepEqual(updates, [[true], [false]], 'the recovery reports every record again')
})

test('Open Oracle market API: catalog, validated candles closed at the composite, cached book', async () => {
  const { oracleMarketData } = await import('../open-oracle.js')
  const calls = []
  let clock = 1_800_000_000_000
  const markets = new Map([['BTC/USD', { symbol: 'BTC/USD', base: 'BTC', pairIndex: 0 }], ['X/USD', { symbol: 'X/USD', base: 'X' }]])
  const fetchImpl = async url => {
    calls.push(String(url))
    const body = String(url).includes('/candles')
      ? { data: [{ time: clock - 3_600_000, open: 100, high: 110, low: 90, close: 105 }, { time: clock - 60_000, open: 105, high: 106, low: 104, close: 105 }] }
      : { market: 'BTC/USD', markPrice: 105, timestamp: clock, bids: [], asks: [] }
    return { ok: true, json: async () => body }
  }
  const api = oracleMarketData({ markets: () => markets, oracle: () => ({ get: () => ({ price: 120, stale: false }) }), fetchImpl, now: () => clock })
  assert.deepEqual((await api.catalog()).data, [{ symbol: 'BTC/USD', base: 'BTC', pairIndex: 0 }])
  const candles = await api.candles('BTC-USD', '1h', clock - 7_200_000, clock)
  assert.equal(candles.source, 'open-oracle')
  assert.deepEqual(candles.data.at(-1), { time: clock - 60_000, open: 105, high: 120, low: 104, close: 120 })
  await assert.rejects(api.candles('ETH-USD', '1h', 0, clock), /invalid_request/)
  await assert.rejects(api.candles('BTC-USD', '1w', 0, clock), /invalid_request/)
  await assert.rejects(api.candles('../x', '1h', 0, clock), /invalid_request/)
  await api.book('BTC/USD', 15); await api.book('BTC/USD', 15)
  assert.equal(calls.filter(u => u.includes('/book')).length, 1, 'book cached for one second')
  clock += 1_500
  await api.book('BTC/USD', 15)
  assert.equal(calls.filter(u => u.includes('/book')).length, 2)
  assert.ok(calls.every(u => u.startsWith('https://api.gains.trade/v1/arbitrum/markets/')))
})

test('Open Oracle candles carry joined-venue volume, and stay intact when venues are slow or absent', async () => {
  const { oracleMarketData } = await import('../open-oracle.js')
  const clock = 1_800_000_000_000
  const markets = new Map([['BTC/USD', { symbol: 'BTC/USD', base: 'BTC' }], ['EUR/USD', { symbol: 'EUR/USD', base: 'EUR' }]])
  const fetchImpl = async () => ({ ok: true, json: async () => ({ data: [
    { time: clock - 7_200_000, open: 1, high: 2, low: 1, close: 2 }, { time: clock - 3_600_000, open: 2, high: 3, low: 2, close: 3 }] }) })
  const asked = []
  const oracle = { get: () => null, candleVolumes: async (symbol, q) => { asked.push([symbol, q.interval]); return symbol === 'BTC/USD' ? new Map([[clock - 7_200_000, 1234.6]]) : new Map() } }
  const api = oracleMarketData({ markets: () => markets, oracle: () => oracle, fetchImpl, now: () => clock })
  const btc = await api.candles('BTC-USD', '1h', clock - 7_200_000, clock)
  assert.equal(btc.data[0].volume, 1235)
  assert.equal('volume' in btc.data[1], false, 'a candle without venue volume gets none, not zero')
  const eur = await api.candles('EUR-USD', '1h', clock - 7_200_000, clock)
  assert.ok(eur.data.every(c => !('volume' in c)))
  assert.deepEqual(asked, [['BTC/USD', '1h'], ['EUR/USD', '1h']])
})

test('Open Oracle overview: joined-source day statistics, venue open interest, and no estimates', async () => {
  const { oracleMarketData } = await import('../open-oracle.js')
  const service = new OpenOracleService({ logger: {} })
  service.rules = [{ members: [{ source: 'gains', sourceMarketId: 'BTC/USD' }, { source: 'hyperliquid', sourceMarketId: 'BTC' }, { source: 'gmx', sourceMarketId: 'BTC-GMX' }] },
    { members: [{ source: 'gains', sourceMarketId: 'PEPE/USD' }, { source: 'hyperliquid', sourceMarketId: 'kPEPE', priceMultiplier: '0.001' }] }]
  service.external.hyperliquid.observations = [
    { sourceMarketId: 'BTC', raw: { prevDayPx: '100' }, microstructure: { sourceVolume: '5000', volumeDefinition: '24h_USD_NOTIONAL' } },
    { sourceMarketId: 'kPEPE', raw: { prevDayPx: '0.02' }, microstructure: { sourceVolume: '7', volumeDefinition: '24h_USD_NOTIONAL' } }]
  service.external.gmx.observations = [{ sourceMarketId: 'BTC-GMX', raw: {}, microstructure: { sourceVolume: '1000', volumeDefinition: '24h_USD_NOTIONAL' } }]
  const stats = service.marketStats()
  assert.deepEqual(stats.get('BTC/USD'), { prevDay: 100, dayVolume: 6000 })
  assert.deepEqual(stats.get('PEPE/USD'), { prevDay: 0.00002, dayVolume: 7 })
  const records = new Map([['BTC/USD', { price: '110', stale: false }], ['EUR/USD', { price: '1.1', stale: true }]])
  const oracle = { get: s => records.get(s) ?? null, marketStats: () => stats }
  const markets = new Map([
    ['BTC/USD', { symbol: 'BTC/USD', base: 'BTC', quote: 'USD', group: 'crypto', pairIndex: 0, maxLeverage: '200', funding: { openInterestLongUsd: '10', openInterestShortUsd: '5', fundingRateLongHourly: '0.0001' } }],
    ['EUR/USD', { symbol: 'EUR/USD', base: 'EUR', quote: 'USD', group: 'forex', pairIndex: 21, maxLeverage: '1000' }]])
  const api = oracleMarketData({ markets: () => markets, oracle: () => oracle, now: () => 1 })
  const { source, data } = await api.overview()
  assert.equal(source, 'open-oracle')
  const btc = data.find(r => r.symbol === 'BTC/USD'), eur = data.find(r => r.symbol === 'EUR/USD')
  assert.ok(Math.abs(btc.change - 0.1) < 1e-12)
  assert.deepEqual({ ...btc, change: undefined }, { symbol: 'BTC/USD', base: 'BTC', quote: 'USD', group: 'crypto', isOpen: true, price: 110, prevDay: 100, change: undefined, dayVolume: 6000, openInterest: 15, funding: 0.0001, maxLeverage: 200 })
  assert.equal(eur.price, null, 'a stale composite is not shown as a price')
  assert.equal(eur.change, null); assert.equal(eur.dayVolume, null); assert.equal(eur.openInterest, null)
  assert.ok(!JSON.stringify(data).toLowerCase().includes('hyperliquid'), 'no provider names or payloads')
})

/* ---------------- load-test findings (ADR 0083) ---------------- */
function socket({ accept = () => true } = {}) {
  const res = new EventEmitter(); res.frames = []; res.writableLength = 0; res.destroyed = false
  res.write = frame => { res.frames.push(frame); const ok = accept(frame); if (!ok) res.writableLength += frame.length; return ok }
  res.destroy = () => { res.destroyed = true; res.emit('close') }
  return res
}
function fakeOracle(records) {
  const listeners = new Set()
  return { version: 0, listeners, records,
    onUpdate(fn) { listeners.add(fn); return () => listeners.delete(fn) },
    snapshot() { return [...records.values()] },
    emit(changed, time) { this.version++; for (const r of changed) records.set(r.market, r); for (const fn of listeners) fn(changed, time) } }
}
const rec = (market, price, at = T0) => ({ market, price, mode: 'TRIPLE_SOURCE', confidence: 90, stale: false, at, eligibleSources: 3, configuredSources: 3 })

test('stream hub: one serialization per update, at most one event per interval, latest record per market', async () => {
  const { streamHub } = await import('../open-oracle.js')
  let clock = T0
  const hub = streamHub({ now: () => clock, minIntervalMs: 1000 })
  const o = fakeOracle(new Map([['BTC/USD', rec('BTC/USD', '100')]]))
  const a = socket(), b = socket()
  const leaveA = hub.join(o, a), leaveB = hub.join(o, b)
  assert.match(a.frames[0], /^event: snapshot\n/); assert.equal(a.frames[0], b.frames[0], 'snapshot serialized once per version')
  o.emit([rec('BTC/USD', '101')], clock)
  assert.equal(a.frames.length, 2); assert.equal(a.frames[1], b.frames[1])
  clock += 200; o.emit([rec('BTC/USD', '102'), rec('ETH/USD', '10')], clock)
  clock += 200; o.emit([rec('BTC/USD', '103')], clock)
  assert.equal(a.frames.length, 2, 'coalesced inside the interval')
  clock += 600; await new Promise(r => setTimeout(r, 850)) /* the flush was scheduled 800 ms after the 200 ms update */
  assert.equal(a.frames.length, 3)
  const event = JSON.parse(a.frames[2].split('data: ')[1])
  assert.deepEqual(event.data.map(r => [r.market, r.price]).sort(), [['BTC/USD', '103'], ['ETH/USD', '10']])
  leaveA(); leaveB()
  assert.equal(o.listeners.size, 0, 'the last client unsubscribes the hub')
  hub.close()
})

test('stream hub: a slow client is not disconnected; it gets a snapshot after its buffer drains', async () => {
  const { streamHub } = await import('../open-oracle.js')
  let clock = T0, full = false
  const hub = streamHub({ now: () => clock, minIntervalMs: 0, maxBehindMs: 30000 })
  const o = fakeOracle(new Map([['BTC/USD', rec('BTC/USD', '100')]]))
  const slow = socket({ accept: () => !full }), fast = socket()
  hub.join(o, slow); hub.join(o, fast)
  full = true; o.emit([rec('BTC/USD', '101')], ++clock)
  assert.equal(slow.destroyed, false, 'a full socket buffer is backpressure, not a dead client')
  o.emit([rec('BTC/USD', '102')], ++clock); o.emit([rec('BTC/USD', '103')], ++clock)
  assert.equal(slow.frames.length, 2, 'no events are queued for a client that is behind')
  assert.equal(fast.frames.length, 4)
  full = false; slow.writableLength = 0; slow.emit('drain')
  assert.match(slow.frames.at(-1), /^event: snapshot\n/)
  assert.match(slow.frames.at(-1), /"price":"103"/, 'the snapshot carries every change it skipped')
  o.emit([rec('BTC/USD', '104')], ++clock)
  assert.match(slow.frames.at(-1), /^event: prices\n/)
  /* a snapshot that fills the buffer again is not followed by another one unless an event was skipped meanwhile */
  full = true; o.emit([rec('BTC/USD', '105')], ++clock); const n = slow.frames.length
  full = false; slow.emit('drain'); slow.emit('drain')
  assert.equal(slow.frames.length, n, 'nothing was skipped, so no snapshot is resent')
  hub.close()
})

test('stream hub: a client that stays blocked or buffers too much is closed', async () => {
  const { streamHub } = await import('../open-oracle.js')
  let clock = T0
  const hub = streamHub({ now: () => clock, minIntervalMs: 0, maxBufferBytes: 10, heartbeatMs: 20, maxBehindMs: 1000 })
  const o = fakeOracle(new Map([['BTC/USD', rec('BTC/USD', '100')]]))
  const huge = socket({ accept: () => false })
  hub.join(o, huge)
  assert.equal(huge.destroyed, true, 'over the buffer cap')
  const stuck = socket({ accept: frame => frame.startsWith('event: snapshot') })
  const hub2 = streamHub({ now: () => clock, minIntervalMs: 0, heartbeatMs: 20, maxBehindMs: 1000 })
  hub2.join(o, stuck); o.emit([rec('BTC/USD', '101')], ++clock)
  assert.equal(stuck.destroyed, false)
  clock += 2000; await new Promise(r => setTimeout(r, 60))
  assert.equal(stuck.destroyed, true, 'behind for longer than maxBehindMs')
  hub.close(); hub2.close()
})

test('venue reads: one upstream request per key for concurrent callers, and a failure is cached briefly', async () => {
  const { oracleMarketData } = await import('../open-oracle.js')
  let clock = T0, calls = 0, fail = false
  const fetchImpl = async () => { calls++; await new Promise(r => setTimeout(r, 20)); if (fail) return { ok: false, status: 503, body: null }; return { ok: true, json: async () => ({ bids: [], asks: [] }) } }
  const markets = new Map([['BTC/USD', { symbol: 'BTC/USD', pairIndex: 0 }]])
  const api = oracleMarketData({ markets: () => markets, oracle: () => null, fetchImpl, now: () => clock })
  const results = await Promise.all(Array.from({ length: 50 }, () => api.book('BTC-USD', 10)))
  assert.equal(calls, 1); assert.ok(results.every(r => r === results[0]))
  clock += 1001; fail = true
  const failures = await Promise.allSettled(Array.from({ length: 50 }, () => api.book('BTC-USD', 10)))
  assert.equal(calls, 2, 'concurrent failing reads share one request')
  assert.ok(failures.every(f => f.status === 'rejected' && f.reason.status === 502))
  clock += 1000; await assert.rejects(api.book('BTC-USD', 10)); assert.equal(calls, 2, 'the failure is cached')
  clock += 1001; fail = false; await api.book('BTC-USD', 10); assert.equal(calls, 3, 'and retried after the failure interval')
})

test('the price list is serialized once per evaluation', async () => {
  const R = fakeRouter()
  const o = fakeOracle(new Map([['BTC/USD', rec('BTC/USD', '100')]]))
  let snapshots = 0; const snapshot = o.snapshot.bind(o); o.snapshot = () => { snapshots++; return snapshot() }
  o.get = s => o.records.get(s) ?? null; o.status = () => ({ markets: o.records.size, modes: {} })
  oracleRoutes({ Router: R, oracle: () => o, limit: () => (q, s, n) => n(), now: () => T0 })
  const get = () => { const res = response(); R.routes.get('/api/oracle/prices')({ query: {}, params: {} }, res); return res.body }
  assert.equal(get().data[0].price, '100'); get(); get()
  assert.equal(snapshots, 1)
  o.emit([rec('BTC/USD', '101')], T0 + 1)
  assert.equal(get().data[0].price, '101'); assert.equal(snapshots, 2)
})

test('delisting invalidates queued prices and replaces the live mirror before relisting', async () => {
  const { streamHub } = await import('../open-oracle.js')
  const { md, service, clock } = setup()
  await md.bootstrap(); md.stop()
  clock.t += 100; service.tick()
  const mirror = new OracleMirror({ now: () => clock.t })
  const hub = streamHub({ now: () => clock.t, minIntervalMs: 1000 })
  const client = socket()
  const leave = hub.join(service, client)
  try {
    const applyLatest = () => {
      const frame = client.frames.at(-1)
      assert.match(frame, /^event: snapshot/)
      mirror.apply('snapshot', JSON.parse(frame.split('data: ')[1]))
    }
    applyLatest()
    assert.ok(mirror.get('BTC/USD'))
    const version = service.version, count = client.frames.length
    for (const base of [undefined, ' ', 42]) {
      service.setGainsCatalog([{ symbol: 'EUR/USD', base, isOpen: true }])
      assert.equal(service.version, version)
      assert.equal(client.frames.length, count)
      assert.ok(mirror.get('BTC/USD'))
      assert.ok(md.mark('BTC/USD'))
    }
    service.setGainsCatalog(catalog.data.slice(1))
    applyLatest()
    assert.equal(mirror.get('BTC/USD'), null)
    assert.equal(service.status().markets, 1)
    assert.equal(service.gainsLatest.has('BTC/USD'), false)
    assert.equal(md.mark('BTC/USD'), null)
    clock.t += 100
    service.setGainsCatalog(catalog.data)
    assert.equal(service.ingestGains('BTC/USD', { price: '99', updatedAt: T0 }), false)
    service.tick()
    assert.equal(service.get('BTC/USD'), null)
    clock.t += 6000
    service.ingestGains('BTC/USD', { price: '101', updatedAt: clock.t })
    service.tick()
    assert.equal(service.get('BTC/USD').price, '101')
  } finally { leave() }
})
