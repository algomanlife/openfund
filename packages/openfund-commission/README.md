# Commission schedule (shared)

One trading-commission schedule, used by:

- the simulated engine: `apps/backend/fp-policy.js` (`fpCommission`, FundingPips classes) and
  `apps/backend/trading-math.js` (`feePct`, markets with no FundingPips class and pre-parity snapshots);
- the Rulebook fee section (`apps/web-react/src/data/commissionCopy.ts`), in all eight locales.

Plain ES module with types in `index.d.mts`; no dependencies. Introduced by OPS NEW2 so the public
fee text is derived from what orders are charged.
