# ADR 0070 — Delivery pipeline: one test run per pull request, parallel backend parts

- Status: Accepted (owner request, 2026-11-29: "one clear structure for code,
  pushes and merges so we stop losing our time to failures").
- Follows: [ADR 0068](0068-engineering-modernization-program.md) (engineering
  modernization).
- Pipeline: [Delivery pipeline](../development/DELIVERY_PIPELINE.md);
  details: [CI workflows, tiers and timing](../development/CI.md).

## Context

Measured on 2026-11-29, from the Actions history since 2026-11-15:

- Every pull request ran the backend suite and most browser journeys twice:
  once in CI `Backend (API + engine)` (≈ 39 min, one sequential job) and again in
  `Release package gates` (≈ 27 min). Both are required checks. *Release package
  gates* was the most frequent failing job (21 failed runs), mostly on suites
  `Backend` also ran.
- With branch protection requiring a branch to be current with `main`, every
  merge restarted both suites on every open pull request.
- Re-runs that turned red into green without a code change came from three
  flaky tests, already fixed in #257, #258 and #261, and from two network
  failures while installing Chromium and Foundry.
- A failure in the 39-minute job could only be re-run as a whole.

## Decision

1. **One test run per pull request.** On pull requests only, the release build
   skips the suites the CI `Backend` job runs on the same commit and records
   each one as `skipped-covered-by-ci`
   (`scripts/release/pr-coverage.mjs`). It still runs every install, docs,
   typecheck, unit, build and reproducibility gate, its release-only browser
   suites (wallet connect, payout operations, release identity, public routes,
   challenge lifecycle, locale matrix) and all packaging, SBOM and secret
   checks. `scripts/ci/release-pr-coverage.test.mjs` fails if a skipped suite is
   missing from `ci.yml`. Official builds refuse the flag: pushes to `main` and
   dispatched releases run every gate.
2. **Parallel backend parts.** The `Backend` job becomes a matrix of five parts
   (`api`, `terminal`, `pages-1`, `pages-2`, `presentation`) with the same
   setup and steps, each step in exactly one part. Each part boots its own
   server and database. The required check `Backend (API + engine)` keeps its
   name as an aggregate job that passes only when every part passed.
3. **No hidden test retries.** CI never retries a test automatically. Only
   network-bound tool installs retry, through `scripts/ci/retry.sh`, with an
   annotation for every retry. The release build's existing single, recorded
   retry of a sequential browser journey is unchanged.
4. **Flaky tests are fixed at the cause**: wait for a condition, not a fixed
   time, and choose data deterministically.

Not decided here: a GitHub merge queue (a repository setting; the owner chose
to keep the current branch rule for now).

## Consequences

- Per pull request, the backend suite and the shared browser journeys run once.
  The longest CI part is about 11 minutes of steps plus setup, instead of
  39 minutes.
- A failure names its part, and only that part is re-run.
- A defect that only the full release gates would catch on a pull request is
  still caught by the release run on `main` before any release can be
  published.
- Coverage cannot shrink silently: the coverage test ties the skip list to
  `ci.yml`.
