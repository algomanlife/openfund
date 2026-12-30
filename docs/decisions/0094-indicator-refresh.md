# ADR 0094 — Indicators report closed candles, under one Openfund name

- **Status:** Accepted
- **Date:** 2026-12-30
- **Evidence:** [Indicator refresh report](../reviews/indicator-refresh/README.md)

## Context

The owner asked for the three Openfund indicators to be corrected and refreshed:
order blocks were drawn wrongly, alerts were unreliable, the former brand was
still visible, and signals should be more accurate. The review found blocks
labelled `NaN`, ignored timeframe settings, alerts that could never fire, and
signals that appeared on a forming candle and vanished at its close.

## Decision

1. Events are recorded on closed candles only and raised as an alert on the first update of the next candle. PineTS fires alerts only on the last, live candle, so an alert tied to the closing update itself would be lost.
2. Every `alertcondition` goes through `raised(enabled, event)`. PineTS evaluates `enabled and event[1]` to false when it is written inside the call.
3. Every group of alerts has its own switch, because the chart shows all script alerts.
4. Higher-timeframe values come from the last completed candle.
5. Drawings show true prices. A value the feed does not supply is left out, never printed as `NaN`.
6. Targets and stop scale with ATR, so they fit every market.
7. Input keys are never renamed or removed without a migration: they are the keys of saved workspaces.
8. Open Algo imports its libraries by their Openfund names; `checkOpenAlgoImports` replaces the in-memory rewrite.
9. A change that claims better accuracy must hold on a period it was not chosen on. None did, so no filter was added.

## Consequences

- Signals appear at the candle's close, not earlier.
- A saved Open Algo *Strength* value now means a stop distance in ATR, so its targets move.
- The regression snapshot was regenerated: every configuration changed by design.
- The PAC compatibility patch no longer matches the shipped script. It stays for users who paste an earlier copy into the Pine editor.
- Parity with TradingView remains unverified.
