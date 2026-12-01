# Task FP implementation evidence

Source branch: `agent/codex/fp-parity`. Authority: [ADR 0072](../../decisions/0072-fundingpips-parity.md).
This record describes source changes and synthetic tests, not deployment.

## Read-only account preflight

Executed against the repository's production database on 2026-12-01 before
implementing the trailing change. Only aggregate counts were retrieved.

```sql
SELECT count(*) FILTER (WHERE stage=0 OR funded_from_challenge_id IS NOT NULL) AS funded_total, count(*) FILTER (WHERE (stage=0 OR funded_from_challenge_id IS NOT NULL) AND rules_snapshot->>'drawdownMode'='trailing') AS funded_trailing, count(*) FILTER (WHERE (stage=0 OR funded_from_challenge_id IS NOT NULL) AND rules_snapshot->>'drawdownMode'='trailing' AND EXISTS (SELECT 1 FROM withdrawal_requests w WHERE w.challenge_id=c.id AND w.kind='reward' AND w.status IN ('paid','simulated_settled'))) AS trailing_processed_reward, count(*) FILTER (WHERE rules_snapshot ? 'fundedPayoutVersion') AS payout_version_snapshots FROM openfund_challenges c
```

```json
{"funded_total":0,"funded_trailing":0,"trailing_processed_reward":0,"payout_version_snapshots":0}
```

## Before and after

| Item | Before | After (new paid snapshots only) |
| --- | --- | --- |
| FP1 | One global Prop table | Per-model base/evaluation matrices; backend, browser, catalog and independent official-source fixture |
| FP2 | Same evaluation/Master crypto ratio | Standard and One-phase crypto 2 to 1 at Master; Instant retains its official 2 |
| FP3 | One whole-order margin ratio | Cumulative Master metals/energies/indices volume tiers; all size modes, preview and pending execution |
| FP4 | Entire Instant profit withdrawable | Starting-size 3% cushion excluded from the withdrawal basis and minimum eligibility |
| FP5 | No largest-trade check | Completed single-trade net losses, including partial closes and fees, cannot exceed the largest net win; reward-only block |
| FP6 | Reward lowered/reset trailing state | New floors never reset and lock permanently at starting size; pre-parity state and behavior retained |
| FP7 | No lot maximum | 20 lots per trade, crypto 1; enforced on lot, quantity and implied collateral sizes |
| FP8 | Alternate new-sale cycles overwrote catalog | Override module and environment removed; purchased cycles and IB remainder preserved; old issued cycle arrays readable |
| FP9 | Notional percentage tiers | Model per-lot forex/metals fees, zero energies/indices, crypto lots times price times 0.04%; position commission model frozen |
| FP10 | No add-on field in catalog | No add-on implemented or sold; existing Master auto-close retained; source regression prevents advertising an add-on |

## Verification

The new pure suite is `apps/backend/test/fp-parity.test.mjs`. Its matrix fixture
is independently transcribed from the three official help articles. Hand
calculations cover all five tier boundaries and the final unbounded tier.
Commission constants do not call production code to generate expected values.

`apps/backend/test/fp-engine.test.mjs` uses synthetic accounts in a disposable
PostgreSQL database. It checks preview versus market fills, pending fills,
partial closes, cap rejection, historical fees, unchanged snapshot bytes and
persistent trailing state through reward adjustment and later higher equity.

Full local and exact-head Actions outcomes belong in the PR description and
delivery report. No release, tag, deployment or production mutation is included.
