# ADR 0092 — Council NFT as the pass to the council

- **Status:** Accepted (policy and page); sale and enforcement not built
- **Date:** 2026-12-29
- **Amends:** [ADR 0017](0017-hybrid-governance.md), which required no NFT
- **Policy source:** [GOVERNANCE.md](../../GOVERNANCE.md) section 4.1

## Context

The owner decided that council entry is reserved for holders of an NFT, that the
number of council NFTs equals the number of council seats, that further NFTs exist
for observers, and that only wallets holding the announced NFTs can vote. Price,
artwork and the publishing platform will be announced later. The owner asked for the
page and its content now.

## Decision

1. Ten council passes, one per seat, and a limited set of observer passes.
2. A council pass is required to enter the council and to vote. It must be in the voting wallet when the vote is cast.
3. The page `/:locale/council-nft`, in the Economy menu, explains this. It sells nothing and shows undecided facts as "To be announced".
4. The Governance page, the whitepaper and the governance documents state the same rule.

## Interpretations to confirm

The owner's request does not settle these points. The text uses the reading that
changes existing policy least.

- Observers attend and do not vote, because the council has ten votes.
- The eligibility rules, constituencies and one-seat-per-person rule stay in force; the pass is an additional condition.
- A pass gives no financial right, consistent with the financial isolation of governance.

## Consequences

- The backend does not check NFT ownership: there is no contract to read. No council is seated, so no vote can be cast without the check today. The check must exist, and refuse when ownership cannot be verified, before a council is seated.
- Votes stay off-chain, one per member. The pass adds no voting weight.
- Directus holds published whitepaper rows; the new text appears there after an editor updates them or the whitepaper seed runs with `--refresh`.
- Sale terms, transfer rules, the end of a six-month term and legal review are open (GOVERNANCE.md section 18, decision H).
