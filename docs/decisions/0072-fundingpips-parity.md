# ADR 0072: FundingPips parity for new paid accounts

- Status: Accepted by owner task FP (2026-12-01); source implementation, not deployed.
- Supersedes: ADR 0061 for new paid accounts only.

## Authority and boundary

The official [Standard](https://help.fundingpips.com/hc/en-us/articles/34501809112081-2-Step-Standard),
[One-phase](https://help.fundingpips.com/hc/en-us/articles/34501697434385-1-Step-Flex)
and [Zero](https://help.fundingpips.com/hc/en-us/articles/34502157694865-FundingPips-Zero)
articles were read on 2026-12-01. The independent transcription is
`apps/backend/test/fixtures/fundingpips/2026-12-01.json`.

New provisioning freezes rules version 4 and `fpParityVersion: 1`. No migration
rewrites a rules snapshot or an existing trailing row. Descendants inherit the
purchased snapshot; a new funded descendant of an old evaluation retains its
old terms. Existing positions have a NULL commission model and retain their
original opening/closing fee calculation, including partial closes.

## Terms

- Standard and One-phase evaluations: forex 100, metals 30, energies 10,
  indices 20, crypto 2. Master crypto becomes 1; Zero remains 2.
- Instant base: forex 50, metals 10, energies 10, indices 10, crypto 2.
- Task FP3 requires cumulative Master margin for metals, energies and indices:
  lot bands ending at 0.05/0.10/0.15/0.25/0.50 use 50/30/25/20/10,
  then 5 above 0.50. These are marginal volume bands, not a whole-order ratio.
  The scalar order leverage does not replace this automatic calculation.
  The ticket, the review dialog, Quick Trade and positions never present one ratio for
  these orders: they show the tier boundaries, the required margin of the entered size
  and the leverage that margin amounts to. The browser mirrors the calculation exactly
  (`position-sizing.js`, parity tests at every boundary).
- Per-trade maximum: 20 lots; crypto 1. Quantity and collateral modes are
  converted to lots before validation.
- Every market Open Oracle serves is tradable (owner decision D2, 2026-12-01).
  FundingPips parity covers price, rules and leverage, not the instrument
  list. A market with no FundingPips class (stocks, and commodities outside
  the metals and energy lists) keeps the Openfund leverage ceiling
  (`prop-leverage.js`), the percentage commission (`feePct`) and no lot
  ceiling, and its positions carry a NULL commission model.
- Forex/metals commission is 5 USD per lot for Standard/One-phase and 7 for
  Instant; energies/indices zero; crypto lots times entry price times 0.04%.
  Existing open/close accounting retains one charge per leg. Position records
  freeze the model so valuation and partial closing use the same terms.
- Instant leaves 3% of starting size out of the withdrawal basis. Its largest
  losing completed trade cannot exceed its largest winning completed trade;
  this blocks a reward and never breaches an account.
- New trailing floors never reset after reward adjustment and permanently
  stop at starting size once the 5% profit lock is reached. Old snapshots
  keep their stored state and historical reward adjustment.
- New funded rewards use only the purchased model cycles: Standard 60/80/100,
  One-phase 80/100, Instant 95. The attributed IB receives the remainder;
  without an eligible IB the remainder is retained. Existing issued cycle
  arrays and their historical cadence remain readable.
- No Swing or Swap-Free add-on is sold or implemented. Existing daily Master
  auto-close and conduct rules remain unchanged.

## Preflight and acceptance

The read-only production aggregate on 2026-12-01 returned funded total 0,
funded trailing 0, trailing with processed reward 0, and payout-version
snapshots 0. No user records or financial rows were modified by this query.
The exact query and aggregate result are in the FP review evidence.

Prices, model cycle percentages, news, inactivity and daily/max loss terms
are outside this change. Financial tests use synthetic records and a new
local disposable PostgreSQL database. No deploy, release or tag is authorized.
