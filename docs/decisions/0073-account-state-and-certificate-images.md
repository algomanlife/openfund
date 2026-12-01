# ADR 0073 — Always-on recording, certificate images and account state

- Status: Accepted by the owner (task CH, 2026-12-01); source only, contracts
  not deployed.
- Extends: [ADR 0063](0063-on-chain-certificates-and-trade-ledger.md).

## Owner decisions

1. On-chain recording is always enabled. It had been switched off in
   `render.yaml` without permission.
2. The network is called Arbitrum Sepolia in user-facing copy.
3. The certificate image is recorded, not only its fields.
4. Account balance and margin are recorded: the balance granted at
   provisioning and every later change.

## Decision

**Guard.** `infra/render/chain-records-gate.mjs` fails `validate:blueprint`
(CI) and the release build when `CHAIN_RECORDS_ENABLED` is not the literal
`"1"` on the API service, or when the worker is in the release payload without
its variables declared. An enabled worker that is missing a value logs
`NOT RECORDING`; `/chain/status` names the missing values.

**Certificate image.** The drawing code is shared
(`packages/openfund-certificates`). The server uses `@napi-rs/canvas` 1.2.1,
pinned exactly: it is Skia, the renderer Chrome uses, with prebuilt binaries.
node-canvas (Cairo) shapes and blends differently and needs system libraries.
QR codes use the same `qrcode` 1.5.4 as the browser. Fonts are the bundled
files. The same inputs give the same bytes on one platform and pinned version;
the first render is stored in `certificate_images` (PostgreSQL, append-only,
the hash is a CHECK constraint) and is the image of record, so a later renderer
or platform never changes it. Rendering happens when the `certificates` row is
issued, which is after the trader confirms the name printed on it; the worker
renders anything missing. An image is about 1.7 MB.

`GET /chain/certificates/:tokenId` adds `image` and `image_data_hash`;
`GET /chain/certificates/:tokenId/image.png` serves the stored bytes. A revoked
certificate answers 410 and omits `image`, like certificate verification, and
keeps the hash.

**Image hash on chain.** Gas measured on a local Anvil node (whole transaction):

| Approach | Gas per certificate | Deploy |
| :--- | ---: | ---: |
| Today's `issue`, no image | 110,128 | 1,376,080 |
| A. `bytes32` in the Certificate struct, inside `issue` | 132,812 (+22,684) | 1,390,367 |
| B. Event inside `issue` | 112,117 (+1,989) | 1,391,219 |
| C. Extended certificate, later call (packed flag + event) | +33,638 | 1,461,933 |
| D. Companion contract, later call (hash mapping + event) | +53,387 | 368,354 |

An event (B) is the cheapest marginal path, but A and B need the image inside
`issue`. The on-chain certificate is issued when the challenge is created,
before the trader has confirmed the printed name and before a serial exists,
so there is no image to hash; delaying `issue` would stop recording for anyone
who never confirms a name. Of the paths that work after `issue`, C costs 19,749
gas less per certificate, but the deployed contract cannot be changed: C means
a new certificate contract and issuing every existing token again. The extra
deployment (1,093,579 gas) is repaid only after about 55 certificates, plus
about 5.6 for each token issued again, and the existing tokens would be
orphaned. D is chosen: existing tokens, addresses and confirmed records stay
valid and get an image. Extending the certificate contract remains the cheaper
choice if it is ever redeployed for another reason.

**Account state.** `OpenfundAccountLedger.record` emits `AccountStateRecorded`:
event, amount, balance after, used margin and equity, fixed point with 10
decimals, write-once ids. A trigger on `trading_ledger` (one row per
balance-changing event) queues it in the same transaction; a fee refund, which
is paid outside the account, queues the current state with the refund amount.
A deferred constraint trigger on `demo_accounts` queues an `adjustment` for any
balance or margin change that no ledger row recorded, so none can escape.
Equity is the balance when nothing is open, otherwise the balance plus the
unrealized result at fresh marks from the engine. When a mark is not fresh the
record says equity is not known instead of inventing a value.

**Compatibility.** Image and account rows wait in the queue, without delaying
other records, until `CHAIN_RECORDS_IMAGE_ADDRESS` and
`CHAIN_RECORDS_ACCOUNT_ADDRESS` are set. Accounts provisioned earlier are
recorded from their next change; their history is not reconstructed, because
past margin and equity were not stored. Certificates issued earlier are queued
for an image by the migration.

## Consequences

- Balance, margin and equity of every challenge and Free Trial account become
  public and permanent, and the certificate image publishes the name the trader
  confirmed for public verification.
- One more transaction per balance change: the recorder needs more Arbitrum
  Sepolia ETH.
- A render blocks the event loop for about 0.1 s (local measurement).
