# ADR 0084 — Soft launch before the commercial launch

- Status: Accepted by the owner (2026-12-10). A record of a product stage;
  it changes no code, copy or runtime behaviour.

## Context

v0.14.0 runs on GLOBAL with purchases open. The owner is still reporting
visual issues on the website and in the products and is fixing them for
0.15.0. The owner had to decide whether sales should stop until that work and
a full test are finished, or stay open while the service is not yet
commercial.

## Decision

1. Openfund is in a **soft launch**. The service is not yet in its
   commercial launch. The soft launch exists to find bugs and problems with
   real use.
2. The commercial launch happens only after two things:
   - the website, the products and the visual issues are fully fixed;
   - one complete end-to-end test of the service has passed.
3. Sales stay open during the soft launch. A user can buy a challenge, and
   the existing purchase, payment and provisioning paths apply unchanged.
4. The owner decided that nothing changes for the soft launch: no banner,
   no notice, no change to purchase copy and no sales switch. This ADR is
   the only record.

## Consequences

- No release note, status record or page may describe Openfund as being in
  its commercial launch before the owner accepts the full test.
- The full test is the gate for the commercial launch. It is not a gate for
  0.15.0, which is a normal release of fixes.
- The owner can still stop new paid orders with the existing payment-method
  settings in Backstage, or by unsetting `PURCHASE_PAYMENT_RECEIVER`
  ([operations](../operations/README.md#incidents-and-rollback)). This
  decision adds no new switch.
- The public service status page ([ADR 0085](0085-public-service-status-page.md))
  supports the soft launch by making outages visible while bugs are found.
