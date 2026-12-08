# Chain records queue report — 2026-12-07

**Question:** the chain-records queue's `pending` count grew from 9 to 45
(`failed` 0). Is the worker draining too slowly (OPS QUEUE-1 pace, slow RPC),
or is enqueue outrunning it?

**Answer:** neither. Almost certainly, the pending rows are records whose
contracts are not deployed. The worker is healthy and has nothing it is
allowed to send. No financial behaviour was changed, and nothing was sent.

## Measurements (read-only)

| Probe | Time (UTC) | Result |
| --- | --- | --- |
| `GET https://openfi.cloud/chain/status` | 18:45:54 | `pending 45, confirmed 72, failed 0`, `image: null`, `account: null` |
| `GET https://openfi.cloud/chain/status` | 19:09:21 | `pending 45, confirmed 72, failed 0`; `lastTickAt` 19:09:21 (the worker ticks every second); `balanceEth` 2.3999, `lowBalance: false` |
| `node scripts/ops/chain-latency.mjs --samples 10 --json` | 19:09:21 | RPC round trips p50 ≈ 213–229 ms, p90 ≤ 413 ms; block interval 322 ms; 73 operator transactions, the last at **2026-12-06 11:38:38**; per record inside a pass p50 2.0 s, mean 1.8 s |

What the numbers show:

- **Drain capacity is fine.** About 2 s per record, with batch 50 and a 1 s
  pause (`CHAIN_RECORDS_DEFAULTS`, OPS QUEUE-1), is roughly 29 records a
  minute. 45 records would take under 2 minutes if they were sendable. RPC
  latency is normal for the public Arbitrum Sepolia endpoint.
- **Nothing is being sent.** `confirmed` stayed at 72 for 24 minutes, and
  the operator has sent no transaction since 2026-12-06 11:38 UTC. The worker
  is ticking, and `failed` is 0, so it is not erroring either.

## Why the rows wait

`ChainRecorder.kinds` (`apps/backend/chain-records.js`) claims:

- `certificate`, `certificate_status` and `trade`, which have deployed
  contracts;
- `certificate_image`, only when `CHAIN_RECORDS_IMAGE_ADDRESS` is set;
- `account`, only when `CHAIN_RECORDS_ACCOUNT_ADDRESS` is set.

Production reports both as `null`. Rows of those two kinds are still
enqueued, by database triggers in `apps/backend/schema.sql`:

- `account` on every challenge-account ledger row (provision, open, close,
  liquidation, reward withdrawal or reversal, adjustment), on fee refunds and
  on balance changes;
- `certificate_image` once per issued certificate.

So they accumulate with normal trading activity and stay `pending` until the
owner deploys the two contracts. That is the designed behaviour
(ADR 0063, Owner O1).

**Not verified directly:** the per-kind split of the 45 rows. The public
status does not break them down, and this report did not use production
database access. The owner can confirm it in either of two read-only ways:

- Backstage → Payments summary → *Background workers*: the chain-records row
  shows `due` (sendable) and `waitingForContract`;
- a read-only query:
  `SELECT kind, status, count(*) FROM chain_records GROUP BY 1, 2 ORDER BY 1, 2;`

The expected result is `due = 0` and `waitingForContract = 45`.

## Monitoring

The OPS N4 detector (`apps/backend/worker-health.js`) already covers this. It
raises `chain_records_stalled` only for *due* rows of sendable kinds older than
10 minutes, and reports contract-less rows separately as `waitingForContract`.
An alert on the raw `pending` total would fire permanently today and hide a
real stall, so no new threshold was added.

## Suggestions (no change made)

1. **Owner:** deploy the image and account contracts and set
   `CHAIN_RECORDS_IMAGE_ADDRESS` and `CHAIN_RECORDS_ACCOUNT_ADDRESS`, following
   the [On-chain records runbook](CHAIN_RECORDS.md). The backlog then drains in
   a few minutes at the measured pace. It is also listed
   in `docs/operations/PENDING_OWNER_ACTIONS.md`.
2. **Optional product change (needs approval):** add `due` and
   `waitingForContract` to the public `GET /chain/status` `queue` object, so
   that this question can be answered without database access. It is a
   read-only API addition, with no change to sending.
3. Keep the OPS QUEUE-1 pacing. Nothing measured here argues for a faster or
   slower worker.
