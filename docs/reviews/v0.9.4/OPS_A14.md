# OPS A14 — Load on sign-up, sign-in and the purchase path

Main inspected before changes: `59c74cb9` (after #327).

## Method

`scripts/capacity/harness/auth-purchase.sh <run-dir>` runs the unmodified
backend on an isolated local stack, the same one the capacity harness uses:

- production mode, one process, the default PostgreSQL pool (10);
- the synthetic Gains server and a mock EVM RPC (`harness/mock-chain.mjs`);
- a disposable `*_test` database, migrated twice and seeded.

The payment settings are placeholders, so the wallet method is offered.

The economic-calendar feed can't be reached offline, so the script inserts one
synthetic coverage row with no events. Without it, every paid plan refuses
sales with `plan_unavailable` (`news_calendar_unavailable`), which is the
intended production behaviour.

`harness/auth-purchase-load.mjs` sends open-loop arrivals at fixed rates. Each
stage lasts 30 s and drains before the next one starts.

- **New user (70 %), 7 requests:**
  1. `POST /auth/nonce`
  2. `POST /auth/verify`, with an EIP-4361 message signed by a throwaway key (this is the sign-up)
  3. `GET /auth/me`
  4. `GET /purchases/plans`
  5. `POST /purchases/orders` (server-priced)
  6. `POST /purchases/orders/:id/intents` (wallet payment request)
  7. `GET /purchases/orders/:id/payment-status`
- **Returning user (30 %):** nonce, verify and me only.

Every wallet has its own synthetic client IP (`X-Forwarded-For`, one trusted
hop, as behind Render). Nothing is paid, nothing leaves the machine, and keys
are never written to disk.

Machine: Apple M4 (10 cores, 16 GB), Node 26.13.0, PostgreSQL 17.11. The load
generator signs on the same machine.

## Results

Raw summaries: [`a14-load/stages-2-40.json`](a14-load/stages-2-40.json),
[`a14-load/stages-80-320.json`](a14-load/stages-80-320.json).

| Arrivals/s (target → achieved) | Journeys | Errors | Journey p50 / p95 / p99 ms | verify p95 | order p95 | intent p95 |
| --- | --- | --- | --- | --- | --- | --- |
| 2 → 2.0 | 59 | 0 | 36 / 59 / 137 | 15 | 16 | 9 |
| 5 → 5.0 | 149 | 0 | 30 / 43 / 47 | 11 | 9 | 8 |
| 10 → 9.9 | 297 | 0 | 29 / 43 / 62 | 13 | 10 | 7 |
| 20 → 19.7 | 590 | 0 | 29 / 43 / 66 | 13 | 9 | 7 |
| 40 → 39.0 | 1,171 | 0 | 24 / 36 / 55 | 9 | 9 | 7 |
| 80 → 81.3 | 2,438 | 0 | 20 / 31 / 46 | 7 | 8 | 7 |
| 160 → 163.3 | 4,899 | 0 | 22 / 37 / 53 | 7 | 10 | 8 |
| 320 → 267.1 | 8,279 | 0 | 1,706 / 2,190 / 2,253 | 400 | 656 | 281 |

- At 160 arrivals/s (about 1,000 HTTP requests/s), every step stays under
  50 ms at p99 with no errors or retries.
- At a target of 320/s the backend saturates. The backend's own metrics show
  the PostgreSQL pool at 10/10 with **246 requests waiting**, and one CPU core
  at ~96–107 %. Latency grows to ~2 s, still with **no errors**. 1,226 arrivals
  were dropped by the generator's 400-in-flight cap, so the achieved rate is
  267/s.
- Every request also writes a rate-limit counter. Those counters live in
  PostgreSQL (`configureRateLimitStore(pool)`), so they share the same pool.
  This is likely part of the per-request database cost, but it was not measured
  separately.
- The backend log had no error lines.

## Limits that apply to real users (from the code, not this run)

- `POST /auth/nonce` and `POST /auth/verify` allow 60 requests per minute per
  client IP and path. Many users behind one public IP (carrier-grade NAT, an
  office) can therefore start at most about 60 sign-ins per minute in total.
  This run gave each wallet its own IP, so it does not exercise that limit.
- Wallet payment requests: 30 per minute per IP (`purchases.intent`).
  Payment-status: 120 per minute (`purchases.status`).

## Not verified

- Render hardware. These numbers come from one Apple M4 process; a Render
  instance is slower. The capacity harness's CPU throttle
  (`harness/throttle.mjs`) was not applied in this run.
- Real Directus, the real calendar feed, real RPC providers and network latency.
- Sustained runs longer than 30 s per stage.
- Shared-IP behaviour (see above).
- The DePay and manual-transfer paths, and the browser itself.
