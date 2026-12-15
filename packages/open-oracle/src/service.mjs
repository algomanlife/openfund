import { MarketRegistry } from './registry.mjs';
import { OracleEngine } from './engine.mjs';
import { DEFAULT_CONFIG, validateConfig } from './pricing.ts';
import { decimal } from './decimal.ts';
import { buildEquivalences } from './equivalence.mjs';
import { setTimeout as delay } from 'node:timers/promises';
/**
 * Openfund pricing service: the long-running form of Open Oracle.
 *
 * Gains observations are pushed in by the host (the backend already holds
 * the Gains price socket) or polled through a GainsAdapter. Hyperliquid,
 * GMX, dYdX and Lighter are polled within a fixed request budget. Every `evaluateMs` the
 * engine computes one composite per Gains market; joined crypto, forex and metal markets use
 * the price-confirmed equivalences from `buildEquivalences` (forex and metals through the reviewed aliases), every other
 * market is honestly single-source. Composites are published per Gains
 * symbol, so existing market identifiers stay stable for every consumer.
 *
 * The service never fabricates a price: a market whose sources diverge or go
 * stale keeps its last composite flagged `stale`, and `isUsable` refuses it
 * for execution.
 */
export const SERVICE_CONFIG = Object.freeze({
  ...DEFAULT_CONFIG, version: 'openfund-service-3', algorithmVersion: 'GAACP-v3',
  halfLifeMs: 4000, maxAgeMs: 15000, maxAlignmentMs: 12000,
  dualTolerance: '0.02', hardDeviation: '0.05', allowReceiptTimestamps: false,
  // GAACP-v3 (ADR 0083): three or more agreeing sources (a strict majority) exclude a source more than 5 % away instead
  // of halting the market, and the published sources may not differ from one another by more than 5 %.
  outlierQuorum: 3, maxSpread: '0.05',
  sourcePolicies: Object.freeze({
    // Hyperliquid's public context snapshot has no event time; receipt time is accepted only for it, with a short age bound.
    hyperliquid: Object.freeze({ halfLifeMs: 3000, maxAgeMs: 9000, allowReceiptTimestamps: true }),
    // dYdX (indexer oracle price) and Lighter (index price) snapshots carry no event time either: receipt time, short bounds.
    // Lighter's full catalog is ~430 KB per poll, so it is polled every 6 s and allowed a longer age.
    dydx: Object.freeze({ halfLifeMs: 3000, maxAgeMs: 9000, allowReceiptTimestamps: true }),
    lighter: Object.freeze({ halfLifeMs: 5000, maxAgeMs: 15000, allowReceiptTimestamps: true }),
    // Gains `updatedAt` is the time of the last change, so an unchanged quote ages while still current (live p90 ≈ 14 s):
    // a longer bound, with weight halving every 8 s so fresher sources dominate.
    gains: Object.freeze({ halfLifeMs: 8000, maxAgeMs: 30000 }),
  }),
});
export const USABLE_MODES = Object.freeze(new Set(['MULTI_SOURCE', 'TRIPLE_SOURCE', 'DUAL_SOURCE', 'SINGLE_SOURCE']));
/** Polled providers joined to Gains markets (Gains itself is the reference catalog). */
export const EXTERNAL_SOURCES = Object.freeze(['hyperliquid', 'gmx', 'dydx', 'lighter']);
/* venues whose public trade candles carry traded volume, as USD notional per candle */
const VOLUME_SOURCES = Object.freeze({
  hyperliquid: raw => Number(raw?.v) * Number(raw?.c),
  dydx: raw => Number(raw?.usdVolume),
});
const externalState = () => ({ inventory: [], discoveredAt: 0, latest: new Map(), observations: [], polls: 0, failures: 0, lastPollAt: 0, lastError: null });
/** Execution gate: a fresh, non-stale composite in a usable mode. */
export function isUsable(record, now = Date.now(), maxAgeMs = 5000) {
  return Boolean(record && record.price !== null && !record.stale && USABLE_MODES.has(record.mode) && now - record.at <= maxAgeMs);
}
/* The engine prices from the normalized fields; the provider payload (up to ~3 KB per Lighter market) stays only in the
   latest snapshot (`external[source].observations`, read by marketStats) instead of in every queued engine input. */
const lean = ({ raw, ...observation }) => observation;
const positiveString = value => { if (value === null || value === undefined) return null; const s = String(value); try { return decimal(s) > 0n ? s : null; } catch { return null; } };

export function gainsInventory(markets) {
  if (!Array.isArray(markets) || !markets.length) return null;
  const rows = new Map();
  for (const m of markets) {
    if (typeof m?.symbol !== 'string' || !m.symbol.trim() || rows.has(m.symbol) ||
        typeof m.base !== 'string' || !m.base.trim() || typeof m.isOpen !== 'boolean') return null;
    rows.set(m.symbol, { ...m, base: m.base.trim() });
  }
  return rows;
}

export class OpenOracleService {
  constructor({ adapters = {}, config = SERVICE_CONFIG, now = Date.now, evaluateMs = 1000, minEvaluateGapMs = 200,
    pollMs = { gains: 2000, hyperliquid: 3000, gmx: 2000, dydx: 3000, lighter: 6000 }, rediscoverMs = 600000, gmxNetwork = 'arbitrum',
    maxDeviation = '0.1', maxEventsPerSource = 8, logger = console } = {}) {
    validateConfig(config);
    Object.assign(this, { adapters, config, now, evaluateMs, minEvaluateGapMs, pollMs, rediscoverMs, gmxNetwork, maxDeviation, maxEventsPerSource, logger });
    this.retired = new Map();
    this.catalog = new Map();        // Gains symbol → adapter-shaped inventory metadata
    this.gainsLatest = new Map();    // Gains symbol → last observation
    this.external = Object.fromEntries(EXTERNAL_SOURCES.map(source => [source, externalState()]));
    this.records = new Map(); this.listeners = new Set(); this.rules = []; this.rejected = [];
    this.awaitingPrice = new Set(); // markets the last rebuild could not confirm for lack of an input price
    this.engine = null; this.registry = null; this.idToSymbol = new Map();
    this.rebuildPending = true; this.rebuilds = 0; this.lastRebuildAt = 0; this.lastEvaluation = 0; this.startedAt = 0;
    this.gainsReceived = 0; this.stopped = true; this.timer = null; this.timerDue = 0; this.lastTickAt = 0; this.controller = null;
    this.version = 0; // increments with every evaluation (response caches key on it)
  }
  /* ---------------- Gains input ---------------- */
  /** Accepts raw Gains catalog rows ({symbol, base, quote, group, isOpen}). */
  setGainsCatalog(markets) {
    const inventory = gainsInventory(markets);
    if (!inventory) return;
    const next = new Map();
    for (const m of inventory.values()) {
      next.set(m.symbol, { sourceMarketId: m.symbol, symbol: m.symbol, baseAsset: m.base, unit: m.base,
        quoteAsset: m.quote ?? (m.symbol.includes('/') ? m.symbol.split('/')[1] : null), assetClass: m.group ?? m.category ?? 'UNKNOWN',
        instrumentType: 'REFERENCE', priceDecimals: 24, marketHours: null,
        session: m.isOpen === false ? 'CLOSED' : m.isOpen === true ? 'OPEN' : 'UNKNOWN', identityVerified: true,
        semantics: 'UNDERLYING_REFERENCE', identityEvidence: 'Gains market catalog base/quote; source-scoped identity only' });
    }
    const changed = next.size !== this.catalog.size || [...next.keys()].some(k => !this.catalog.has(k));
    const removed = [...this.catalog.keys()].filter(symbol => !next.has(symbol));
    for (const symbol of next.keys()) {
      if (this.retired.get(symbol) === Infinity) this.retired.set(symbol, this.now());
    }
    this.catalog = next;
    if (removed.length) {
      for (const symbol of removed) {
        this.retired.set(symbol, Infinity);
        this.gainsLatest.delete(symbol);
        this.records.delete(symbol);
      }
      // A retired registry must not replay its price during a rapid relisting.
      this.rebuild();
      this.version++;
      const time = this.now();
      for (const fn of this.listeners) try { fn([], time, true); } catch (error) { this.logger.warn?.('[open-oracle] reset', error.message); }
      return;
    }
    if (changed) this.rebuildPending = true;
    else if (this.registry) for (const m of next.values()) this.registry.register('gains', m); // session updates in place
  }
  /** One Gains price (the service uses the Gains `mark`; `field` records it). */
  ingestGains(symbol, { price, updatedAt, receivedAt = this.now(), field = 'mark' }) {
    if (this.catalog.size && !this.catalog.has(symbol)) return false;
    if (Math.min(updatedAt, receivedAt) < (this.retired.get(symbol) ?? 0)) return false;
    const p = positiveString(price);
    if (!p || !Number.isSafeInteger(updatedAt) || updatedAt <= 0) return false;
    const o = { source: 'gains', sourceMarketId: symbol, price: p, timestamp: Math.min(updatedAt, receivedAt), receivedAt,
      timestampKind: 'PROVIDER', semantics: 'UNDERLYING_REFERENCE', microstructure: { field } };
    this.gainsLatest.set(symbol, o); this.gainsReceived++;
    if (this.awaitingPrice.has(symbol)) { this.awaitingPrice.delete(symbol); this.rebuildPending = true; }
    try { this.engine?.ingest(o); } catch (error) { this.logger.warn?.('[open-oracle] gains ingest', error.message); }
    return true;
  }
  /* ---------------- lifecycle ---------------- */
  start() {
    if (!this.stopped) return this;
    this.stopped = false; this.startedAt = this.now(); this.controller = new AbortController();
    for (const source of ['gains', ...EXTERNAL_SOURCES]) if (this.adapters[source]) this.#loop(source).catch(() => {});
    this.#arm(this.evaluateMs);
    return this;
  }
  stop() { this.stopped = true; clearTimeout(this.timer); this.timer = null; this.controller?.abort(); }
  /*
   * Evaluation schedule: every `evaluateMs` (freshness and staleness advance with time), and also as soon as a
   * provider snapshot arrives, at most once per `minEvaluateGapMs`, so a new price reaches the engine without
   * waiting for the next periodic evaluation. Timers use the wall clock; prices use `now`.
   */
  #arm(delayMs) {
    if (this.stopped) return;
    clearTimeout(this.timer);
    this.timerDue = Date.now() + delayMs;
    this.timer = setTimeout(() => {
      this.timer = null; this.lastTickAt = Date.now();
      try { this.tick(); } catch (error) { this.logger.error?.('[open-oracle] evaluation', error.message); }
      this.#arm(this.evaluateMs);
    }, delayMs);
    this.timer.unref?.();
  }
  #evaluateSoon() {
    if (this.stopped) return;
    const due = Math.max(Date.now(), this.lastTickAt + this.minEvaluateGapMs);
    if (this.timer && this.timerDue <= due) return;
    this.#arm(due - Date.now());
  }
  async #loop(source) {
    const adapter = this.adapters[source], signal = this.controller.signal;
    let failures = 0, discoveredAt = 0;
    while (!this.stopped) {
      try {
        if (!discoveredAt || this.now() - discoveredAt > this.rediscoverMs) {
          const inventory = await adapter.discover(signal);
          discoveredAt = this.now();
          if (source === 'gains') this.setGainsCatalog(inventory.map(m => m.raw ?? m));
          else { this.external[source].inventory = inventory; this.external[source].discoveredAt = discoveredAt; this.rebuildPending = true; }
        }
        const observations = await adapter.snapshot(signal);
        this.accept(source, observations);
        failures = 0;
      } catch (error) {
        if (signal.aborted) break;
        failures++;
        if (this.external[source]) { this.external[source].failures++; this.external[source].lastError = error.code ?? error.message; }
        this.engine?.observeExpected(source, { time: this.now(), received: false, valid: false, timely: false });
      }
      const backoff = failures ? Math.min(60000, 1000 * 2 ** Math.min(failures, 6)) : 0;
      try { await delay(Math.max(this.pollMs[source] ?? 2000, backoff), undefined, { signal }); }
      catch { break; }
    }
  }
  /** One provider snapshot (also used by hosts and tests that poll on their own). */
  accept(source, observations) {
    if (source === 'gains') {
      for (const o of observations) this.ingestGains(o.sourceMarketId, { price: o.price, updatedAt: o.timestamp, receivedAt: o.receivedAt, field: o.microstructure?.priceField ?? 'mark' });
      return;
    }
    const state = this.external[source], first = state.latest.size === 0;
    state.latest = new Map(observations.map(o => [o.sourceMarketId, o.price]));
    state.observations = observations; state.polls++; state.lastPollAt = this.now(); state.lastError = null;
    if (first && observations.length) this.rebuildPending = true; // price confirmation needs a first snapshot
    else if (this.awaitingPrice.size && this.rejected.some(r => r.reason === 'no_candidate_price' && r.source === source && state.latest.has(r.sourceMarketId))) this.rebuildPending = true;
    if (!this.engine) return;
    for (const o of observations) { if (this.registry.resolve(source, o.sourceMarketId)) try { this.engine.ingest(lean(o)); } catch { /* diagnostic only */ } }
    const now = this.now();
    this.engine.observeExpected(source, { time: now, received: true, valid: observations.length > 0, timely: observations.some(o => now - o.timestamp <= 10000) });
    this.#evaluateSoon();
  }
  /* ---------------- registry ---------------- */
  rebuild() {
    const at = this.now(), gains = [...this.catalog.values()];
    const { rules, rejected } = buildEquivalences(
      { gains, ...Object.fromEntries(EXTERNAL_SOURCES.map(source => [source, this.external[source].inventory])) },
      { gains: new Map([...this.gainsLatest].map(([k, o]) => [k, o.price])), ...Object.fromEntries(EXTERNAL_SOURCES.map(source => [source, this.external[source].latest])) },
      { gmxNetwork: this.gmxNetwork, maxDeviation: this.maxDeviation, at });
    const registry = new MarketRegistry({ equivalences: rules, maxMarkets: 10000 });
    for (const m of gains) registry.register('gains', m);
    const inventories = Object.fromEntries(EXTERNAL_SOURCES.map(source => [source, new Map(this.external[source].inventory.map(m => [m.sourceMarketId, m]))]));
    for (const rule of rules) for (const member of rule.members) if (member.source !== 'gains') {
      const metadata = inventories[member.source]?.get(member.sourceMarketId);
      if (metadata) registry.register(member.source, metadata);
    }
    const engine = new OracleEngine({ registry, config: this.config, candles: null, maxEventsPerSource: this.maxEventsPerSource });
    const idToSymbol = new Map();
    for (const entry of registry.list()) { const g = entry.sourceMappings.find(m => m.source === 'gains'); if (g) idToSymbol.set(entry.id, g.sourceMarketId); }
    // Keep the last composite per market as the stale fallback, and replay the latest inputs into the new engine.
    const symbolToId = new Map([...idToSymbol].map(([id, symbol]) => [symbol, id]));
    if (this.engine) for (const [id, price] of this.engine.prices) {
      const nextId = symbolToId.get(this.idToSymbol.get(id));
      if (nextId) engine.prices.set(nextId, { ...price, marketId: nextId });
    }
    for (const o of this.gainsLatest.values()) try { engine.ingest(o); } catch { /* skip */ }
    for (const source of EXTERNAL_SOURCES) for (const o of this.external[source].observations) if (registry.resolve(source, o.sourceMarketId)) try { engine.ingest(lean(o)); } catch { /* skip */ }
    // A market rejected only for a missing price is retried as soon as that price arrives (startup ordering).
    const awaitingPrice = new Set(rejected.filter(r => r.reason === 'no_reference_price' || r.reason === 'no_candidate_price').map(r => r.market));
    Object.assign(this, { registry, engine, idToSymbol, rules, rejected, awaitingPrice, rebuildPending: false, lastRebuildAt: at });
    this.rebuilds++;
    return { rules: rules.length, rejected: rejected.length };
  }
  /* ---------------- evaluation ---------------- */
  tick() {
    if (!this.catalog.size) return [];
    const sinceRebuild = this.now() - this.lastRebuildAt;
    // Rebuilds are cheap but replay inputs, so pending ones are throttled to one per 5 s after the first.
    if (!this.engine || (this.rebuildPending && sinceRebuild >= 5000) || sinceRebuild > this.rediscoverMs) this.rebuild();
    const time = Math.max(this.now(), this.engine.lastEvaluation + 1);
    const outputs = this.engine.evaluate(time), changed = [];
    for (const output of outputs) {
      const symbol = this.idToSymbol.get(output.marketId);
      if (!symbol) continue;
      const previous = this.records.get(symbol), record = publicRecord(symbol, output);
      this.records.set(symbol, record);
      if (!previous || previous.price !== record.price || previous.mode !== record.mode || previous.stale !== record.stale) changed.push(record);
    }
    this.lastEvaluation = time; this.version++;
    for (const fn of this.listeners) try { fn(changed, time); } catch (error) { this.logger.warn?.('[open-oracle] listener', error.message); }
    return changed;
  }
  /**
   * Day statistics per Gains symbol from the joined sources' own snapshots:
   * the 24h reference price (`prevDay`, converted with the member's price
   * multiplier) and the summed 24h USD notional volume. Null where no joined
   * source publishes the value; nothing is estimated.
   */
  marketStats() {
    const latest = {};
    for (const source of Object.keys(this.external)) latest[source] = new Map(this.external[source].observations.map(o => [o.sourceMarketId, o]));
    const out = new Map();
    for (const rule of this.rules) {
      const symbol = rule.members.find(m => m.source === 'gains')?.sourceMarketId;
      if (!symbol) continue;
      let prevDay = null, volume = 0, hasVolume = false;
      for (const member of rule.members) {
        if (member.source === 'gains') continue;
        const o = latest[member.source]?.get(member.sourceMarketId);
        if (!o) continue;
        const multiplier = Number(member.priceMultiplier ?? 1);
        const reference = Number(o.raw?.prevDayPx);
        if (prevDay === null && Number.isFinite(reference) && reference > 0 && multiplier > 0) prevDay = reference * multiplier;
        const v = Number(o.microstructure?.sourceVolume);
        if (o.microstructure?.volumeDefinition === '24h_USD_NOTIONAL' && Number.isFinite(v) && v >= 0) { volume += v; hasVolume = true; }
      }
      out.set(symbol, { prevDay, dayVolume: hasVolume ? volume : null });
    }
    return out;
  }
  /**
   * Traded volume per candle for a Gains symbol: the USD notional traded on
   * the joined venues that publish trade candles (Hyperliquid: base volume ×
   * close; dYdX: usdVolume), summed by candle start time. A venue joins the
   * sum only when it covers (nearly) the whole range, so the series never
   * jumps where one venue's history ends. Empty when no joined venue trades
   * the market; nothing is estimated.
   */
  async candleVolumes(symbol, { interval, from, to, signal } = {}) {
    const rule = (this.rules || []).find(r => r.members.some(m => m.source === 'gains' && m.sourceMarketId === symbol));
    if (!rule) return new Map();
    const series = [];
    await Promise.all(rule.members.filter(m => VOLUME_SOURCES[m.source] && this.adapters[m.source]?.historical).map(async member => {
      try {
        const rows = await this.adapters[member.source].historical(member.sourceMarketId, { from, to, interval, signal });
        const out = new Map();
        for (const row of rows) {
          const usd = VOLUME_SOURCES[member.source](row.raw);
          if (Number.isFinite(row.timestamp) && Number.isFinite(usd) && usd >= 0) out.set(row.timestamp, (out.get(row.timestamp) || 0) + usd);
        }
        if (out.size) series.push(out);
      } catch { /* that venue adds nothing to this range */ }
    }));
    const longest = Math.max(0, ...series.map(m => m.size));
    const total = new Map();
    for (const m of series) {
      if (m.size < longest * 0.9) continue;
      for (const [t, v] of m) total.set(t, (total.get(t) || 0) + v);
    }
    return total;
  }
  onUpdate(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  get(symbol) { return this.records.get(symbol) ?? null; }
  snapshot() { return [...this.records.values()]; }
  status() {
    const modes = {};
    for (const r of this.records.values()) modes[r.mode] = (modes[r.mode] ?? 0) + 1;
    const members = Object.fromEntries(EXTERNAL_SOURCES.map(source => [source, 0]));
    for (const rule of this.rules) for (const m of rule.members) if (m.source in members) members[m.source]++;
    const external = Object.fromEntries(Object.entries(this.external).map(([source, s]) => [source, {
      enabled: Boolean(this.adapters[source]), inventory: s.inventory.length, prices: s.latest.size, polls: s.polls, failures: s.failures,
      lastPollAt: s.lastPollAt || null, lastError: s.lastError }]));
    return { running: !this.stopped, startedAt: this.startedAt || null, lastEvaluation: this.lastEvaluation || null,
      algorithmVersion: this.config.algorithmVersion, configurationVersion: this.config.version,
      markets: this.records.size, modes, joinedMarkets: this.rules.length, members, rebuilds: this.rebuilds, lastRebuildAt: this.lastRebuildAt || null,
      sources: { gains: { catalog: this.catalog.size, prices: this.gainsLatest.size, received: this.gainsReceived }, ...external } };
  }
}
/** The public, provider-payload-free view of a composite. */
export function publicRecord(symbol, output) {
  return { market: symbol, price: output.price, mode: output.pricingMode, confidence: output.confidence, stale: output.stale,
    session: output.marketSession, at: output.timestamp, referenceTimestamp: output.referenceTimestamp,
    eligibleSources: output.eligibleSourceCount, configuredSources: output.configuredSourceCount, spread: output.spread,
    sources: output.sources.map(c => ({ source: c.source, price: c.normalizedPrice, rawPrice: c.rawPrice, ageMs: c.ageMs,
      eligible: c.eligible, reason: c.exclusionReason, weight: c.weight })),
    algorithmVersion: output.algorithmVersion, configurationVersion: output.configurationVersion };
}
