# Indicator refresh: what was wrong, what changed, what was measured

Date: 2026-12-30. Baseline: `main` @ `b9581f2b`. Decision record:
[ADR 0094](../../decisions/0094-indicator-refresh.md).

**In short:** the drawings and alerts were wrong in several places and are
fixed. The direction of the signals is **not** more accurate than before: no
filter that looked better on the earlier period survived the later one, so none
was added. What did improve is that a signal or alert no longer appears on a
forming candle and then vanishes.

## Before and after

Real chart engine, real Gains candles up to 2026-12-29, default settings unless
stated. The page served saved candles to the unmodified chart bundle.

| Before | After |
| --- | --- |
| ![Price Action Concepts before: order blocks labelled NaN](pac-before.jpg) | ![Price Action Concepts after: blocks labelled with their timeframe](pac-after.jpg) |
| ![Smart Money Concepts before: unlabelled blocks](smc-before.jpg) | ![Smart Money Concepts after: labelled blocks](smc-after.jpg) |
| ![Open Algo before on EUR/USD: targets thousands of dollars away](open-algo-eurusd-before.jpg) | ![Open Algo after on EUR/USD: targets scaled by volatility](open-algo-eurusd-after.jpg) |

The Open Algo pair has *Show Targets and Stop* turned on. Light theme of the new
Price Action Concepts: [pac-after-light.jpg](pac-after-light.jpg).

## Faults found and fixed

### Price Action Concepts

- Order blocks were labelled `NaN (NaN%)`, because Gains candles have no volume. The label now names the timeframe; volume appears only when it exists.
- The timeframe settings were ignored: rows 2 and 3 always used 15 and 1 minutes, under the label of the chosen timeframe. Each row now requests its own timeframe, and one below the chart falls back to the chart's own once.
- Overlapping blocks had their prices trimmed. Blocks are now drawn at the high and low of their candle, or hidden when half covered by one of the same side.
- Order-block and fair-value-gap alerts could never fire, and swing alerts said "Internal". Alerts now cover new, retested and broken blocks and liquidity sweeps. The fair-value-gap alerts, which nothing ever set, are gone.
- The structure scanner showed a bullish CHoCH before any break had happened. It now says "No break yet" and names its two rows.

### Smart Money Concepts

- Removing blocks and gaps inside a forward loop skipped the next one, and boxes of broken blocks stayed on the chart.
- Blocks on very volatile candles could be drawn upside down.
- Bearish gaps were filled by a different rule than bullish ones.
- Label offsets jumped over weekends.

### Open Algo V5

- Targets and stop were fixed dollar amounts: 1,500 for the first target by default, about 3% of a Bitcoin and meaningless on EUR/USD. They are now multiples of ATR(14).
- The stop was never tracked. A bar that touches both stop and target now counts as a stop.
- It had no alerts; it has 16. Only the last 50 labels were kept.
- Supply/demand zones were rebuilt, the first swing no longer gets a label that compares it with nothing, and a reversal marks the candle on which RSI(14) leaves 30 or 70.

### All three

- Signals, structure breaks and alerts come from closed candles only. An alert is raised on the first update of the next candle, once.
- Each group of alerts has a switch in the settings. Internal structure, equal highs and lows and gaps start switched off in Smart Money Concepts; internal structure starts off in Price Action Concepts.
- The former brand is gone from titles, watermark and import names. One palette serves the light and dark themes. Input groups are named and ordered. No input key was removed or renamed, so saved workspaces keep their values.

## Signals that vanished (old scripts)

Six markets, the last 220 one-hour candles of each, replayed in 15-minute steps.
"Gone" means shown while the candle formed and absent after it closed.

| Event | Shown while forming | Gone at close |
| --- | ---: | ---: |
| SMC structure breaks | 80 | 27 (34%) |
| Open Algo Buy/Sell | 13 | 4 |
| SMC equal highs/lows | 18 | 3 |
| SMC order blocks | 43 | 0 |

The new scripts do not raise events on a forming candle. The live tests spike
the forming candle 5% both ways and require silence, then exactly one alert
after a genuine break closes, also with a computer clock 90 seconds slow. The
cost is that a signal appears at the close and not earlier.

## Direction accuracy

- **Data:** BTC, ETH, SOL, EUR, GBP and XAU against USD on 15 minutes, 1 hour and 4 hours: 18 series, 87,646 candles, May to December 2026.
- **Rule:** an event is right when price moves 1.5 ATR(14) its way before 1.5 ATR against it, within 60 candles.
- **Base:** the same rule on every third candle, whatever the indicator says.
- **Split:** choices were made on data before 2026-11-10 and checked after it.
- **Intervals** are 95% and treat events as independent. They are not: the markets move together, so the true uncertainty is larger.

| Event | Earlier | Later |
| --- | ---: | ---: |
| *Base, long* | 50.0% (n=16,700) | 45.0% (n=10,487) |
| *Base, short* | 50.0% (n=16,700) | 55.0% (n=10,487) |
| Open Algo Buy | 45.9% ±7.2 (n=183) | 53.1% ±8.6 (n=130) |
| Open Algo Strong Buy | 47.5% ±8.9 (n=120) | 50.9% ±13.2 (n=55) |
| Open Algo Sell | 55.6% ±10.8 (n=81) | 55.0% ±15.4 (n=40) |
| Open Algo Strong Sell | 55.0% ±6.5 (n=222) | 51.0% ±7.9 (n=153) |
| PAC swing BOS up / down | 49.2% (n=59) / 47.9% (n=96) | 56.7% (n=30) / 42.1% (n=76) |
| PAC swing CHoCH up / down | 61.0% (n=100) / 54.4% (n=103) | 46.7% (n=45) / 51.0% (n=49) |
| PAC bullish block retest | 47.3% ±3.9 (n=622) | 45.1% ±5.6 (n=304) |
| PAC bearish block retest | 52.4% ±4.1 (n=573) | 45.9% ±5.5 (n=320) |
| SMC bullish block retest | 46.9% ±3.2 (n=961) | 42.4% ±3.9 (n=615) |
| SMC bearish block retest | 52.1% ±3.2 (n=940) | 48.6% ±4.0 (n=590) |

On closed candles the old and new Open Algo signals and the Price Action Concepts
swing breaks are the same events, so the first rows hold for both versions. Bearish
block retests did worse than the base in the later period.

### What was tried and rejected

About 16 filters (trend, ADX, efficiency, volatility) and signal distances from
2 to 10 were tried on the earlier period. The best filter, EMA(200) slope in
the signal's direction with ADX above 20, gave Open Algo +6.6 points over base
(±9.0, n=117) there and −2.6 points (±10.8, n=83) later. It was not added. No
signal distance was reliably better than the default 5.

**No event type has a demonstrated edge.** These are chart annotations, not
advice, and no result here includes spread, fees or funding.

## Speed

Median of three runs, 5,000 synthetic one-minute candles, default settings:

| Indicator | Before | After |
| --- | ---: | ---: |
| Open Algo V5 | 850 ms | 662 ms |
| Price Action Concepts | 1,277 ms | 1,321 ms |
| Smart Money Concepts | 597 ms | 728 ms |

Smart Money Concepts is about 22% slower; the calculation runs in a worker.

## Limits

- **TradingView was not used.** Nothing here was compiled or run there. The scripts are Pine Script v5 and ran on PineTS 0.13.2, the engine the terminal ships.
- Volume outputs could not be tested on real data, because the feed has none.
- The accuracy sample covers under eight months, and the later part was mostly falling.

## Reproduce

```bash
npm run test:charts
```

```bash
node packages/openfund-charts/bench/signals.mjs --data <candle directory> --ref b9581f2b
```

Leave out `--ref` to measure the working tree. The candles came from the public
Gains candle endpoint and are not committed. `--ref` lists the events the old
scripts could raise; their order-block alerts never fired, so those rows are missing.
