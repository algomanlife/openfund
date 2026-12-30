#!/usr/bin/env node
// Measure how often an indicator's events were followed by a move their way:
//   node packages/openfund-charts/bench/signals.mjs --data <dir> [--ref <sha>] [--split 2026-11-10]
// <dir> holds real candles as <NAME>_<15m|1h|4h>.json: [{ time, open, high, low, close }].
//
// An event counts as right when price moves 1.5 ATR(14) its way before 1.5 ATR
// against it, within 60 bars of the event's close. Events that reach neither,
// or both in one bar, are left out. `base` is the same rule applied to every
// third bar in that direction: a rate near `base` means no demonstrated edge.
// This is not a trading result: no spread, fees, funding or sizing.
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

const FILES = { openAlgo: 'Open algo v5.pine', pac: 'pac v1.pine', smc: 'smc-v1.pine', overlays: 'Overlayslibrary.pine', sdk: 'sdk.pine' };
const TIMEFRAMES = { '15m': '15', '1h': '60', '4h': '240' };
const REACH = 1.5, HORIZON = 60, WARMUP = 250;

function atr14(bars) {
  let value = 0;
  return bars.map((bar, i) => {
    const previous = bars[i - 1]?.close ?? bar.open;
    const range = Math.max(bar.high, previous) - Math.min(bar.low, previous);
    value = i < 14 ? (value * i + range) / (i + 1) : value + (range - value) / 14;
    return value;
  });
}

function outcome(bars, atr, at, side) {
  const entry = bars[at].close, reach = atr[at] * REACH;
  for (const bar of bars.slice(at + 1, at + 1 + HORIZON)) {
    const right = (side > 0 ? bar.high - entry : entry - bar.low) >= reach;
    const wrong = (side > 0 ? entry - bar.low : bar.high - entry) >= reach;
    if (right !== wrong) return right ? 1 : 0;
    if (right) return null;
  }
  return null;
}

// Structure breaks name their direction; blocks and sweeps point to a bounce.
function sideOf(title) {
  if (/\bBuy\b|Up$|Bullish.*Retest|Lows Swept/.test(title)) return 1;
  if (/\bSell\b|Down$|Bearish.*Retest|Highs Swept/.test(title)) return -1;
  return 0;
}

if (isMainThread) {
  const args = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map(part => {
    const [key, ...rest] = part.trim().split(' ');
    return [key, rest.join(' ')];
  }));
  if (!args.data) throw new Error('--data <directory of candle files> is required');
  const split = Date.parse(args.split ?? '2026-11-10');
  const root = new URL('../../../', import.meta.url);
  const sources = Object.fromEntries(Object.entries(FILES).map(([key, file]) => [key, args.ref
    ? execFileSync('git', ['show', `${args.ref}:indicators/${file}`], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 })
    : readFileSync(new URL(`indicators/${file}`, root), 'utf8')]));
  const queue = readdirSync(args.data).filter(file => /_(15m|1h|4h)\.json$/.test(file));
  const totals = {};
  const add = (key, period, results) => { (totals[key] ??= { earlier: [], later: [] })[period].push(...results); };
  await Promise.all(Array.from({ length: Math.min(6, availableParallelism() - 2 || 1) }, async () => {
    while (queue.length) {
      const file = join(args.data, queue.shift());
      const rows = await new Promise((resolve, reject) => {
        const worker = new Worker(new URL(import.meta.url), { workerData: { file, sources, split } });
        worker.once('message', resolve);
        worker.once('error', reject);
      });
      for (const row of rows) add(...row);
    }
  }));
  const text = results => {
    const n = results.length, rate = results.reduce((sum, value) => sum + value, 0) / n;
    return n ? `${(100 * rate).toFixed(1)}% ±${(196 * Math.sqrt(rate * (1 - rate) / n)).toFixed(1)} n=${n}` : 'n=0';
  };
  for (const [key, { earlier, later }] of Object.entries(totals).sort()) {
    console.log(key.padEnd(42), 'earlier', text(earlier).padEnd(22), 'later', text(later));
  }
} else {
  const { PineTS, Indicator } = await import('../../../apps/web-react/node_modules/pinets/dist/pinets.min.es.js');
  const { installPineCompatibility } = await import('../src/pine-compatibility.mjs');
  const { createLibraryResolver } = await import('../src/pine-sources.mjs');
  const { aggregate, fixtureInfo } = await import('./fixtures.mjs');
  installPineCompatibility(Indicator);
  const { file, sources, split } = workerData;
  const bars = JSON.parse(readFileSync(file, 'utf8')), atr = atr14(bars);
  const timeframe = TIMEFRAMES[file.match(/_(\w+)\.json$/)[1]];
  const period = i => bars[i].time < split ? 'earlier' : 'later';
  const rows = [];
  for (let i = WARMUP; i < bars.length; i += 3) for (const side of [1, -1]) {
    const result = outcome(bars, atr, i, side);
    if (result !== null) rows.push([side > 0 ? 'base long' : 'base short', period(i), [result]]);
  }
  const span = tf => /^\d+$/.test(tf) ? tf * 60_000 : { D: 1, W: 7, M: 30 }[tf.at(-1)] * 86_400_000;
  const provider = {
    configure() {},
    async getSymbolInfo() { return { ...fixtureInfo }; },
    async getMarketData(_symbol, tf, limit, from, to) {
      let out = tf === timeframe ? bars : aggregate(bars, tf);
      if (from != null) out = out.filter(bar => bar.time >= from);
      if (to != null) out = out.filter(bar => bar.time <= to);
      if (limit) out = out.slice(-limit);
      return out.map(({ time, ...bar }) => ({ ...bar, volume: NaN, openTime: time, closeTime: time + span(tf) }));
    },
  };
  // Revisions before ADR 0094 used other import names and had no Open Algo alerts.
  let openAlgo = sources.openAlgo.replace('ayvaliktrading/EyopsTelegram/1', 'openfund/Overlayslibrary/1')
    .replace('ayvaliktrading/JoinUsEyopsTelegram/1', 'openfund/sdk/1');
  const recorded = openAlgo.includes('raised(');
  if (!openAlgo.includes('alertcondition(')) {
    openAlgo += ['bull|Buy', 'bear|Sell', 'Sbull|Strong Buy', 'Sbear|Strong Sell']
      .map(pair => pair.split('|')).map(([name, title]) => `\nalertcondition(valid_${name}, "${title}", "${title}")`).join('');
  }
  for (const [name, script] of [['Open Algo', openAlgo], ['PAC', sources.pac], ['SMC', sources.smc]]) {
    const engine = new PineTS(provider, 'BTC/USD', timeframe, bars.length);
    engine.setAlertMode('all');
    engine.setImportResolver(createLibraryResolver({ 'openfund/Overlayslibrary/1': sources.overlays, 'openfund/sdk/1': sources.sdk }));
    const inputs = { alertInternal: true, alertInternalInput: true, showSwingOrderBlocksInput: true, activateliquidity: true };
    const known = Object.fromEntries(Object.entries(inputs).filter(([key]) => script.includes(key)));
    const { alerts } = await engine.run(new Indicator(script, known));
    for (const alert of alerts) {
      // Current sources raise an event on the bar after the one that closed it.
      const at = alert.bar_index - (recorded ? 1 : 0), side = sideOf(alert.title);
      if (!side || at < WARMUP) continue;
      const result = outcome(bars, atr, at, side);
      if (result !== null) rows.push([`${name} | ${alert.title}`, period(at), [result]]);
    }
  }
  parentPort.postMessage(rows);
}
