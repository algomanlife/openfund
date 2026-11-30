# ADR 0066 — Openfund owns the chart indicators and publishes them as open source

- Status: Accepted by the owner (2026-11-28).
- Supersedes the open licensing item of
  [ADR 0048](0048-pine-indicator-optimization-and-provenance.md) and
  [Licensing item 3](../legal/LICENSING.md#pine-indicator-sources).

## Decision

The three proprietary indicators added to the Openfund Vela chart (Open Algo
V5, Price Action Concepts and Smart Money Concepts) and their two libraries
(`Overlayslibrary`, `sdk`) are owned by Openfund and published as open source.

| File | Licence |
| --- | --- |
| `indicators/Open algo v5.pine` | Apache-2.0, "Copyright 2026 Openfund" |
| `indicators/pac v1.pine` | Apache-2.0, "Copyright 2026 Openfund" |
| `indicators/Overlayslibrary.pine` | Apache-2.0, "Copyright 2026 Openfund" |
| `indicators/sdk.pine` | Apache-2.0, "Copyright 2026 Openfund" |
| `indicators/smc-v1.pine` | Apache-2.0, "Copyright 2026 Openfund" (since 2026-11-29; previously CC BY-NC-SA 4.0) |

## Consequences

- Each Apache-2.0 file carries an `SPDX-License-Identifier` header;
  `indicators/LICENSE` holds the licence text. The Terms of Use state the
  ownership.
- `smc-v1.pine` moved from CC BY-NC-SA 4.0 to Apache-2.0 on 2026-11-29 by
  owner decision. The owner confirmed that Openfund wrote the file
  independently, from scratch: it takes its concepts (market structure,
  order blocks, fair value gaps, equal highs and lows, premium and discount
  zones) from general Smart Money Concepts practice, which copyright does not
  protect, and copies no third-party code. Concepts and names of
  well-known trading techniques are not anyone's property; code is.
- The Openfund name and logo stay outside the open-source grant
  ([ADR 0060](0060-open-source-license.md)).
- The indicators remain observational: no signal feeds orders, accounts, risk
  limits or payouts.
- The earlier provenance review is kept as a
  [historical record](../legal/history/PINE_PROVENANCE_REVIEW_2026-11.md).
