# ADR 0068 — Openfund Engineering Modernization Program

- Status: Accepted (requested by the owner, 2026-11-29).
- Register: [Technical debt and baseline](../development/TECHNICAL_DEBT.md).

## Context

Pull requests fail more often than they should, and technical debt is growing.
A technical audit of `main` on 2026-11-29 measured why. The full figures are
in the register.

- In the 100 failed pull-request runs since 2026-11-14, *Release package gates*
  failed 32 times and *PR description* failed 18 times. The gates failures
  have three causes:
  - generated files that were not regenerated;
  - unit tests that assert on source text;
  - browser suites that time out.
- 36 of the 43 frontend unit-test files read source files and match strings.
  No test renders a component and checks what it does.
- The web app compiles with `strict: false`. Enabling strict mode reports
  1,018 errors.
- There are seven circular module dependencies: two in the web app, five in
  the backend.
- Four backend files are larger than 950 lines.

## Decision

1. Openfund runs one engineering modernization program. It has four tracks:
   - documentation;
   - refactoring;
   - standardization;
   - architecture optimization.

   They run in this order:
   1. audit;
   2. documentation;
   3. standardization;
   4. core refactoring;
   5. architecture optimization;
   6. production hardening;
   7. final validation against the baseline.
2. The architecture stays a **modular monolith**:
   - one Express backend;
   - one React application;
   - Directus for content;
   - one Render Blueprint and one Liara deployment, which differ only in
     configuration.

   No service is split out unless an ADR shows that the split pays for itself.
3. These rules are non-negotiable for every change in the program:
   - no feature is removed without the owner's approval;
   - no database data is lost; migrations stay additive first;
   - no regression in any product; appearance and content stay as they are;
   - nothing is rewritten without a measured reason;
   - the Iran (IRAN) and international (GLOBAL) environments stay compatible;
   - every architectural decision is recorded as an ADR;
   - required checks pass before merge, and no check is weakened to pass;
   - each item is measured before and after;
   - every significant change can be rolled back.
4. The work ships as small pull requests. Each one has a single purpose and is
   green before merge. Each one updates the register entry it addresses with
   its before and after measurement. A refactor that changes behavior is a
   defect and is reverted.
5. The first deliverable removes the most common cause of red pull requests:
   - `npm run generate` regenerates every derived file that CI compares with
     its source;
   - `npm run verify` runs the fast, database-free CI gates locally in about
     two minutes, instead of a 15-minute CI round trip.

   The content registry stays check-only. Writing it would accept new
   untranslated copy into the baseline.
6. The program has no release of its own. Releases follow the normal batch
   process in [Releases](../deployment/RELEASES.md).

## Alternatives considered

- **Rewrite or split into microservices.** Rejected. It risks regressions and
  data loss, and the audit found no scaling limit that requires it.
- **Turn on TypeScript strict mode and fix all 1,018 errors at once.** Rejected.
  A pull request that size cannot be reviewed. Strictness is staged by flag
  and by directory instead.
- **Delete the source-text tests.** Rejected. They guard real rules. Each one
  is replaced by a behavioral test that covers the same rule before it is
  retired.

## Consequences

- Contributors and agents run `npm run generate` and `npm run verify` before
  pushing. [Pull requests](../development/PULL_REQUESTS.md) and
  [Testing](../development/TESTING.md) say so.
- The register is a living document. Its baseline values are kept, so the
  final validation can compare against them.
