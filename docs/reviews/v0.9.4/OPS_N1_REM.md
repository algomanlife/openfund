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

Pending exact-head CI measurement. No new number or limit is claimed here.
The first CI run (46850905223) correctly failed the all-stops assertion: the
fixture had retained the prior size's 101.5 mark, so later short entries
were 101.5 and their stops at 102.515 did not cross the intended 102 gap.
Resetting fixture marks to entry 100 before each grow step makes the documented
scenario exact. The assertion is retained; no engine behavior changes.
Local initdb cannot allocate shared memory (Operation not permitted); loopback
psql also fails with Operation not permitted. The PR remains a draft until its
four sizes and simultaneous-exit measurements are retrieved from CI and recorded.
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
