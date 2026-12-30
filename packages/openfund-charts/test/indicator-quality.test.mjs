// What the indicators draw and say: order blocks belong to the timeframe they
// name, levels fit the market's price scale, messages carry Openfund's name,
// and alerts are raised once, for closed bars only.
// Fixtures are seeded synthetic OHLC: they test behaviour, not accuracy.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { aggregate, fixtureInfo, syntheticBars } from '../bench/fixtures.mjs';
import { runModel } from '../bench/differential.mjs';
import { runLive } from '../bench/live.mjs';

const read = file => readFileSync(new URL(`../../../indicators/${file}`, import.meta.url), 'utf8');
const libraries = { 'openfund/Overlayslibrary/1': read('Overlayslibrary.pine'), 'openfund/sdk/1': read('sdk.pine') };
const sources = { openAlgo: read('Open algo v5.pine'), pac: read('pac v1.pine'), smc: read('smc-v1.pine') };
const run = (script, bars, inputs = {}, extra = {}) => runModel({ script, libraries, bars, inputs, ...extra });
const isBlock = box => /OB\b/.test(box.text ?? '');

test('every indicator carries the Openfund name and no former brand', () => {
  for (const [name, source] of Object.entries({ ...sources, ...libraries })) {
    assert.doesNotMatch(source, /algoman|ayvaliktrading|eyops|smrt algo/i, name);
  }
  for (const source of Object.values(sources)) assert.match(source, /indicator\(\s*(?:title\s*=\s*)?["'][^"']*Openfund/);
  assert.match(sources.pac, /© Openfund/);
});

test('every alert goes through raised(), so it reports a closed bar and has a switch', () => {
  // `enabled and event[1]` written directly in alertcondition() never fires in PineTS.
  for (const [name, source] of Object.entries(sources)) {
    const alerts = source.split('\n').filter(line => line.startsWith('alertcondition('));
    assert(alerts.length >= 16, name);
    for (const line of alerts) assert.match(line, /^alertcondition\(raised\(\w/, `${name}: ${line}`);
    assert.match(source, /^raised\(bool enabled, bool happened\) => enabled and happened\[1\]$/m, name);
    const titles = alerts.map(line => line.match(/\),\s*'([^']+)'|\),\s*"([^"]+)"/)).map(match => match[1] ?? match[2]);
    assert.equal(new Set(titles).size, titles.length, `${name}: alert titles are distinct`);
  }
});

test('PAC order blocks are real, unbroken candles of the timeframe in their label', async () => {
  const bars = syntheticBars(4000), fetchCalls = [];
  const { model } = await run(sources.pac, bars, { timeframe1: '15', timeframe2: '5', timeframe3: '1' }, { fetchCalls });
  const blocks = model.boxes.filter(isBlock), seen = new Set();
  for (const box of blocks) {
    const minutes = box.text.match(/^(\d+)m OB$/)?.[1];
    assert(minutes, `label "${box.text}"`);
    seen.add(minutes);
    const candles = aggregate(bars, minutes), at = candles.findIndex(bar => bar.time === box.left);
    assert(at >= 0, `${box.text} starts on a ${minutes}-minute candle`);
    assert.equal(box.top, candles[at].high);
    assert.equal(box.bottom, candles[at].low);
    // `Close` ends a block by default: no later completed candle closed through it.
    const bearish = box.bgColor.startsWith('#c0453e');
    const confirmed = candles.slice(at + 1, minutes === '1' ? undefined : -1);
    const through = confirmed.filter(bar => bearish ? bar.close > box.top : bar.close < box.bottom);
    // Closes before the structure break that created the block do not count.
    assert(!through.length || through.at(-1).time < confirmed.at(-1).time, `${box.text} at ${box.left} is still valid`);
  }
  assert.deepEqual([...seen].sort(), ['1', '15', '5']);
  for (const tf of ['15', '5']) assert(fetchCalls.some(call => call.tf === tf), `${tf} is requested`);
});

test('PAC falls back to the chart timeframe once and never prints NaN', async () => {
  const bars = syntheticBars(3000, { stepMinutes: 15 }), fetchCalls = [];
  const { model } = await run(sources.pac, bars, { timeframe1: '1', timeframe2: '5', timeframe3: '15' }, { fetchCalls, timeframe: '15' });
  const blocks = model.boxes.filter(isBlock);
  assert(blocks.length > 0);
  assert(blocks.every(box => box.text === '15m OB'), 'lower rows show the chart timeframe under its own name');
  assert.equal(new Set(blocks.map(box => `${box.left}:${box.top}`)).size, blocks.length, 'no block is drawn twice');
  assert(!fetchCalls.some(call => ['1', '5'].includes(call.tf)), 'no timeframe below the chart is requested');
  assert.doesNotMatch(JSON.stringify([model.boxes, model.labels, model.tables]), /NaN/);
});

test('PAC scanner says there is no break before the first one', async () => {
  const { model } = await run(sources.pac, syntheticBars(1500));
  const scanner = JSON.stringify(model.tables);
  assert.match(scanner, /Internal/);
  assert.match(scanner, /Swing/);
  assert.match(scanner, /No break yet/);
});

for (const [name, scale, mintick] of [['BTC-sized', 1, 0.1], ['EUR/USD-sized', 1 / 50_000, 0.00001]]) {
  test(`Open Algo levels follow volatility on ${name} prices`, async () => {
    const digits = Math.round(-Math.log10(mintick));
    const bars = syntheticBars(1500).map(bar => ({ time: bar.time,
      ...Object.fromEntries(['open', 'high', 'low', 'close'].map(key => [key, bar[key] * scale])) }));
    const { model } = await run(sources.openAlgo, bars, { riskmanage: true },
      { symbolInfo: { ...fixtureInfo, mintick, pricescale: 1 / mintick } });
    const level = Object.fromEntries(['Entry', 'SL', 'TP 1', 'TP 2', 'TP 3'].map(key => {
      const label = model.labels.find(item => item.text.startsWith(`${key} : `));
      assert.equal(Number(label.text.split(' : ')[1]).toFixed(digits), label.y.toFixed(digits), `${key} text shows its price`);
      return [key, label.y];
    }));
    const risk = level.Entry - level.SL;
    for (const [i, key] of ['TP 1', 'TP 2', 'TP 3'].entries()) {
      assert(Math.abs(level[key] - level.Entry - risk * (i + 1)) < Math.abs(risk) * 1e-6, key);
    }
    // The former levels were fixed dollar amounts, far below zero on a EUR/USD chart.
    assert(Math.abs(risk) / level.Entry > 1e-4 && Math.abs(risk) / level.Entry < 0.05, `risk ${risk / level.Entry}`);
  });
}

// Each case is replayed around a bar on which the static run shows one event.
// It opens flat, spikes 5% both ways, then becomes the genuine candle, closes,
// and one more candle follows.
describe('live alerts', { concurrency: true }, () => {
  const all = syntheticBars(1500);
  const cases = [
    ['Open Algo', sources.openAlgo, 1127, {}, /^(Strong )?(Buy|Sell)$/, ['Buy']],
    ['PAC', sources.pac, 1282, { alertInternal: true }, /BOS|CHoCH/, ['Internal BOS Down']],
    ['SMC', sources.smc, 1282, { alertInternalInput: true }, /BOS|CHoCH/, ['Internal BOS Down']],
  ];
  for (const [name, script, at, inputs, kind, expected] of cases) {
    for (const [clockName, clock] of [['a correct clock', 30_000], ['a computer clock 90 s slow', -90_000]]) {
      test(`${name}: nothing while the bar forms, once after it closes, with ${clockName}`, async () => {
        const bars = all.map(bar => ({ ...bar })), { open, high, low, close } = all[at];
        Object.assign(bars[at], { high: open, low: open, close: open });
        const { high: h, low: l, close: c } = all[at + 1];
        const live = await runLive({ script, libraries, bars, start: at + 1, inputs, clock, updates: [
          { type: 'tick', bar: { high: open * 1.05, low: open, close: open * 1.05 } },
          { type: 'tick', bar: { high: open * 1.05, low: open * 0.95, close: open * 0.95 } },
          { type: 'tick', bar: { high, low, close } },
          { type: 'candle' },
          { type: 'tick', bar: { high: h, low: l, close: c } },
        ] });
        const raised = live.alerts.filter(alert => kind.test(alert.title));
        assert.deepEqual(raised.map(alert => alert.title), expected);
        assert.equal(raised[0].barIndex, at + 1, 'raised on the first update of the next bar');
      });
    }
  }
});
