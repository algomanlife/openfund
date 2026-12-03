# OPS N4 — stopped workers and stale queues

Main inspected: `2398736dba6f8385cbc4842b879166c5f7136c76`. Before: `launch:check` (A3) read the payment-watcher
cursors and one `/chain/status` snapshot ("draining: unverified_single_snapshot");
the admin payment overview raised `payment_watcher_behind`; nothing detected a
stopped notification relay, a stale calendar refresh or a chain-records queue
that does not drain.

## Detector

`apps/backend/worker-health.js` reads what each worker records (SELECTs only):

| Worker | Evidence | Interval | Limit | States |
| --- | --- | --- | --- | --- |
| Payment watcher | `payment_monitor_cursors.last_success_at`, `last_error_at` | 30 s | 15 min | running / stale (old success or newer error) / unknown |
| Notification relay | `notification_relay_state.updated_at` (written every pass), backlog in `challenge_events` | 30 s | 5 min | running / stale / stalled (events waiting) / unknown |
| Calendar refresh | newest `informational_calendar_cache.fetched_at` | 15 min | 45 min | running / stale / unknown |
| Chain records | due `pending`/`sending` rows of sendable kinds, newest `confirmed_at` | ~1 s | 10 min | running / idle / stalled |

Image and account records do not count as due while their contract address is
unset (Owner O1): they are reported as `waitingForContract`.

## Where it shows

- **In-app (Backstage → Payments summary):** a *Background workers* table and the
  alerts `payment_watcher_stale`, `notification_relay_stale|stalled`,
  `calendar_stale`, `chain_records_stalled` (from `GET /admin/payments/overview`).
- **`npm run launch:check`:** `workers` in the report, read in the same read-only
  transaction, and an issue `worker_<name>_<state>` for anything not running or idle.

## Verification

- `test/worker-health.test.mjs` (in `test:all`): 6 pass on a migrated disposable
  database (never reported, running, stale/stalled with alerts, watcher error,
  waiting-for-contract records, limits).
- `launch:check` against that database printed the four workers and named the
  three that never reported. `launch-check.test.mjs` 7 pass, Backstage 29 pass,
  backend lint 0.

No email or external alerting is added (owner decision: alerts are in-app only).
