#!/usr/bin/env node
/**
 * Open Oracle service load test (in process, no database, no network).
 *
 * Runs the real pricing service from apps/backend/open-oracle.js
 * (createOpenOracle: the production adapters, transports and timings) against
 * the fake providers in providers.mjs, with Gains price-socket frames pushed
 * in the way MarketData pushes them. Each scenario changes one provider and
 * measures:
 *   - evaluation (tick) duration and event-loop delay;
 *   - price error against the providers' true price, in basis points;
 *   - availability: crypto markets an order could execute on (isUsable);
 *   - publish lag: time from a provider snapshot to the composite update that uses it;
 *   - requests and bytes per source (fan-out);
 *   - heap and RSS.
 *
 *   node --expose-gc scripts/oracle-load/service.mjs [--seconds 20] [--out file.json]
 *   ORACLE_ROOT=/path/to/other/checkout ...   measures another checkout's code
 */
import { fileURLToPath } from 'node:url';
import { performance, monitorEventLoopDelay } from 'node:perf_hooks';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { createProviders, providerFetch } from './providers.mjs';

const { values: args } = parseArgs({ options: { seconds: { type: 'string', default: '20' }, out: { type: 'string' }, only: { type: 'string' } } });
const SECONDS = Number(args.seconds);
const root = resolve(process.env.ORACLE_ROOT || fileURLToPath(new URL('../../../../', import.meta.url)));
const { createOpenOracle } = await import(pathToFileURL(resolve(root, 'apps/backend/open-oracle.js')).href);
const { isUsable } = await import(pathToFileURL(resolve(root, 'packages/open-oracle/src/service.mjs')).href);

const quantile = (values, q) => { if (!values.length) return null; const a = [...values].sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(q * a.length))]; };
const largest = values => values.reduce((a, b) => b > a ? b : a, 0)
const round = (n, d = 2) => n == null ? null : Number(n.toFixed(d));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const gc = () => { globalThis.gc?.(); globalThis.gc?.(); };

const providers = createProviders();
const port = await providers.listen();
const quiet = { log() {}, warn() {}, error() {} };
const service = createOpenOracle({ fetchImpl: providerFetch(port), logger: quiet });
const cryptoSymbols = providers.markets.filter(m => m.crypto).map(m => `${m.base}/USD`);
const byBase = new Map(providers.markets.map(m => [m.base, m]));

/* MarketData's role: the Gains catalog, then one ingest per price-socket quote */
const catalog = await (await providerFetch(port)('https://api.gains.trade/v1/arbitrum/markets')).json();
service.setGainsCatalog(catalog.data);
for (const m of providers.markets) { const q = providers.gainsQuote(m); service.ingestGains(q.market, { price: q.mark, updatedAt: q.updatedAt, field: 'mark' }); }
let ingestMs = 0, ingests = 0;
providers.onMove(changed => {
  const t = performance.now();
  for (const m of changed) { const q = providers.gainsQuote(m); service.ingestGains(q.market, { price: q.mark, updatedAt: q.updatedAt, field: 'mark' }); ingests++; }
  ingestMs += performance.now() - t;
});

/* instrumentation: every evaluation, whatever triggers it */
const ticks = [];
const tick = service.tick.bind(service);
service.tick = (...a) => { const t = performance.now(); try { return tick(...a); } finally { ticks.push(performance.now() - t); } };
/* publish lag: from a provider snapshot reaching the service to the first composite update after it */
const lags = [];
let acceptedAt = [];
const accept = service.accept.bind(service);
service.accept = (...a) => { acceptedAt.push(Date.now()); return accept(...a); };
service.onUpdate(() => { const now = Date.now(); for (const at of acceptedAt) lags.push(now - at); acceptedAt = []; });

service.start();
const started = Date.now();
while (Date.now() - started < 60000 && !(service.status().joinedMarkets > 100 && service.snapshot().some(r => r.mode === 'MULTI_SOURCE'))) await sleep(250);
await sleep(3000);

async function scenario(name, setup) {
  providers.reset(); setup?.(providers.control);
  await sleep(2000); /* settle into the new behaviour */
  providers.resetStats(); ticks.length = 0; lags.length = 0; acceptedAt = []; ingestMs = 0; ingests = 0;
  gc();
  const heapBefore = process.memoryUsage().heapUsed, cpu = process.cpuUsage();
  const loop = monitorEventLoopDelay({ resolution: 5 }); loop.enable();
  const errors = [], usable = [], modes = {};
  const t0 = Date.now();
  while (Date.now() - t0 < SECONDS * 1000) {
    await sleep(500);
    const now = Date.now();
    let ok = 0;
    for (const symbol of cryptoSymbols) {
      const r = service.get(symbol);
      if (!isUsable(r, now, 5000)) continue;
      ok++;
      const truth = providers.truth(byBase.get(symbol.slice(0, -4)).base, now);
      errors.push(Math.abs(Number(r.price) / truth - 1) * 10000);
    }
    usable.push(ok / cryptoSymbols.length);
  }
  for (const r of service.snapshot()) if (cryptoSymbols.includes(r.market)) modes[r.mode] = (modes[r.mode] ?? 0) + 1;
  loop.disable();
  const elapsedMin = (Date.now() - t0) / 60000, usage = process.cpuUsage(cpu);
  gc();
  const memory = process.memoryUsage();
  const fanout = Object.fromEntries(Object.entries(providers.stats).map(([s, v]) => [s, { requestsPerMin: round(v.requests / elapsedMin, 1), kbPerMin: round(v.bytes / 1024 / elapsedMin, 0), failures: v.failures }]));
  const result = {
    name,
    tickMs: { count: ticks.length, p50: round(quantile(ticks, 0.5)), p95: round(quantile(ticks, 0.95)), p99: round(quantile(ticks, 0.99)), max: round(largest(ticks)) },
    eventLoopDelayMs: { p50: round(loop.percentile(50) / 1e6), p99: round(loop.percentile(99) / 1e6), max: round(loop.max / 1e6) },
    errorBps: { mean: round(errors.reduce((a, b) => a + b, 0) / (errors.length || 1)), p95: round(quantile(errors, 0.95)), p99: round(quantile(errors, 0.99)), max: round(largest(errors)) },
    availability: round(usable.reduce((a, b) => a + b, 0) / (usable.length || 1), 4),
    publishLagMs: { count: lags.length, p50: round(quantile(lags, 0.5), 0), p95: round(quantile(lags, 0.95), 0), p99: round(quantile(lags, 0.99), 0) },
    gainsIngest: { perSecond: round(ingests / (elapsedMin * 60), 0), usPerQuote: round(ingests ? ingestMs * 1000 / ingests : 0, 1) },
    cryptoModes: modes,
    fanout,
    cpuPercent: round((usage.user + usage.system) / 1000 / (elapsedMin * 60000) * 100, 1),
    heapMB: round(memory.heapUsed / 1048576, 1), heapGrowthMB: round((memory.heapUsed - heapBefore) / 1048576, 1), rssMB: round(memory.rss / 1048576, 1),
  };
  console.error(`[${name}] tick p50 ${result.tickMs.p50} ms p99 ${result.tickMs.p99} ms · error mean ${result.errorBps.mean} bps p99 ${result.errorBps.p99} · available ${(result.availability * 100).toFixed(1)} % · lag p50 ${result.publishLagMs.p50} ms · heap ${result.heapMB} MB`);
  return result;
}

const outlierBases = cryptoSymbols.slice(0, 40).map(s => s.slice(0, -4));
const scenarios = [
  ['normal', null],
  ['slow_lighter_8s', c => { c.lighter.latencyMs = 8000; }],
  ['failing_hyperliquid', c => { c.hyperliquid.fail = 503; }],
  ['outlier_dydx_8pct_40_markets', c => { for (const b of outlierBases) c.dydx.bias[b] = 1.08; }],
  ['frozen_lighter', c => { c.lighter.freeze = true; }],
  ['lagging_dydx_15s', c => { c.dydx.lagMs = 15000; }],
  ['normal_after', null],
].filter(([name]) => !args.only || args.only.split(',').includes(name));
const results = [];
for (const [name, setup] of scenarios) results.push(await scenario(name, setup));
service.stop(); await providers.close();
const report = { generatedAt: new Date().toISOString(), node: process.version, root, secondsPerScenario: SECONDS,
  universe: { gainsMarkets: providers.markets.length, crypto: cryptoSymbols.length }, joinedMarkets: service.status().joinedMarkets, results };
if (args.out) writeFileSync(args.out, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
process.exit(0);
