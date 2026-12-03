# OPS N1-rem: simultaneous stop-exit measurement

Main inspected: e397b35b5377b2075b31bee2984e41a08c205381. FIX3 improved the
monitoring pass but did not eliminate or define the simultaneous-exit limit.
The existing CI load profile only runs trial accounts without the exit burst.

## Exact scenario and invariants

The existing engine-load command is extended, not replaced. Its workflow keeps
the trial profile and adds the paid-challenge profile, each on a fresh disposable
PostgreSQL 17 database with migrations applied twice. Both run:

```sh
node scripts/ops/engine-load.mjs 50 200 1000 2000 --kind trial --history 20 --exits --out output/engine-load/measurement.json
node scripts/ops/engine-load.mjs 50 200 1000 2000 --kind challenge --history 20 --exits --out output/engine-load/measurement.json
```

Run the commands on separate empty disposable databases. The challenge profile
alternates Standard, One-phase and Instant frozen rules; each account has one
open position and 20 synthetic earlier closed position records. Four deterministic
markets have entry 100; long stops are 99 and short stops 101. Fresh marks gap
together to 98 and 102. One manually awaited monitoring pass must close all 2,000
at their exact stop. Balance must equal the ledger sum, margin must return to
zero, each position must have one close ledger row, and a repeated pass must
leave those close/reconciliation assertions unchanged. All classified financial
tables must retain their pre-fixture fingerprints. The existing CLI safety and
nonempty-database refusal checks remain.

## Measurement status

Completed measurement on the head and workflow identified below. Capacity remains P0.
The first CI run (46850905223) correctly failed the all-stops assertion: the
fixture had retained the prior size's 101.5 mark, so later short entries
were 101.5 and their stops at 102.515 did not cross the intended 102 gap.
Resetting fixture marks to entry 100 before each grow step makes the documented
scenario exact. The assertion is retained; no engine behavior changes.
Local initdb cannot allocate shared memory (Operation not permitted); loopback
psql also fails with Operation not permitted. All four sizes and the simultaneous-exit results are recorded below.
CLI safety checks and Blueprint validation are recorded separately in the PR.

These measurements describe sequential state reads and manually awaited loop
passes, not scheduled cadence, concurrent HTTP users, live upstream latency,
production hardware or an unrestricted sales capacity. Capacity remains P0.

## Single-process boundary

No engine execution code or lock order changes. Keep numInstances at 1. Before
any future multi-instance engine, account-first locking must coordinate across
processes with a transaction-scoped advisory/distributed lock, or durable
account-ownership sharding with fencing and crash recovery. The in-process Map
cannot provide that coordination. This task implements neither alternative.

## Owner handoff

Touches no Owner mutation. Owner O10 may use accepted measurements during the
separate launch review; this does not authorize deployment or instance scaling.
Rollback: revert measurement/assertion/CI additions; no production data changed.

## Accepted measurement (synthetic CI evidence)

Measured code head: ba1feafbcc6e40c7bd4b1fc9931d796abe03bac5.
Workflow run [46852040395](https://github.com/algomanlife/openfund/actions/runs/46852040395)
completed successfully on 2026-12-02. Separate disposable PostgreSQL 17 jobs use
Node 26, pool max 10 and loop pool max 3. Hardware-specific environment is
retained in each workflow measurement artifact; no production hardware
comparison is claimed. Each size has three manually awaited passes.

| Profile | Accounts/open positions | Loop min / median / max (ms) | State p50 / p95 / max (ms) |
| --- | ---: | --- | --- |
| challenge | 50 | 66.4 / 70.4 / 131.3 | 5.1 / 5.9 / 17 |
| challenge | 200 | 139.1 / 158.4 / 215.9 | 4.7 / 5.9 / 8.5 |
| challenge | 1000 | 695 / 697.9 / 914.5 | 5.4 / 6.7 / 16.9 |
| challenge | 2000 | 1241.4 / 1301.1 / 1794 | 5.1 / 5.6 / 16.7 |
| trial | 50 | 30.1 / 30.6 / 48.7 | 4.5 / 6.8 / 10 |
| trial | 200 | 72.7 / 73.6 / 82.5 | 4.1 / 5.3 / 6.8 |
| trial | 1000 | 275 / 291.2 / 292.5 | 4 / 4.6 / 6.8 |
| trial | 2000 | 546.5 / 548.1 / 551 | 4.1 / 4.4 / 7 |

| Profile | Simultaneous stops | Complete pass (ms) | Left open | Exactly-once closes | Unreconciled accounts | Replay unchanged |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| challenge | 2000 | 14099.5 | 0 | 2000 | 0 | true |
| trial | 2000 | 6006 | 0 | 2000 | 0 | true |

**Measured limit, not a launch-capacity claim:** in this exact adverse-price
scenario with 20 history rows per account, 2,000 challenge exits take 14.0995 s;
trial exits take 6.006 s. The challenge monitoring median at 2,000 is 1.3011 s,
already above the configured 1 s cadence. These results do not reproduce the
smaller-history/local-hardware FIX3 numbers and must not be substituted for them.
Unlimited concurrent users or sales capacity is unmeasured; engine capacity
remains P0. No lock, settlement rule or instance-count change was made.

Both profiles pass all 2,000 exact-stop checks, zero remaining open positions,
2,000 unique close ledger rows, zero reconciliation failures, unchanged replay
and unchanged classified-financial-table fingerprints. All existing checks on
the measured head passed; later documentation/integration heads need their own
CI evidence and do not rewrite this observation.
