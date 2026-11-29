# Delivery pipeline: code, push, merge, release

One path from a change to production, with one owner per stage. It applies to
people and to agents. The details live in the linked pages; this page is the
order and the rules.

| Stage | Who | Command or place | Passes when |
| --- | --- | --- | --- |
| 1. Branch | author | `git fetch origin && git switch -c agent/<agent>/<task> origin/main` (worktree per agent) | the branch starts from the latest `main` |
| 2. Code | author | the change, its tests and its records (docs, status, CHANGELOG, translations) in the same branch | the change is complete on its own |
| 3. Generate | author | `npm run generate` | it leaves no diff after you commit what it wrote |
| 4. Verify locally | author | `npm run verify -- --pr-body <file> --pr-title "<title>"`, then the browser suites the change touches against a disposable server and database | every local gate passes |
| 5. Push and open the PR | author | push the branch, open the PR from the template | the PR description check passes |
| 6. PR checks | CI | `ci.yml`, `release.yml` and the other workflows | every required check is green |
| 7. Merge | owner | squash merge on GitHub after review | the branch is current with `main` and green |
| 8. `main` checks | CI | the push run on the merge commit | every check is green |
| 9. Release | owner | the release workflow (`publish=true`) after a reviewed batch | [Releases](../deployment/RELEASES.md) |

## Rules that keep the pipeline green

- **Run locally what CI will run.** `npm run verify` runs the docs contract,
  typecheck, unit tests, i18n, lint, import cycles, CI script tests, footprint
  and Blueprint checks in about two minutes. The browser suites run in CI; run
  the ones your change touches locally (see [Testing](TESTING.md)).
- **One test run per pull request.** Each suite runs once per PR commit, in the
  CI `Backend` parts. The release job on a PR repeats only its release-only
  suites and packaging ([CI](CI.md#one-test-run-per-pull-request)).
- **A red check is diagnosed, not re-run blindly.** Read the failing part's log
  first. A real failure is fixed in the branch. A test that fails without a code
  cause is fixed in the test: wait for a condition, not a fixed time; choose data
  deterministically. Re-running an unchanged commit is acceptable only for a
  recorded infrastructure failure (for example a runner or download error).
- **No hidden retries.** Tests are never wrapped in automatic retries in CI.
  Only network-bound tool installs retry ([CI](CI.md#install-retries)). The
  release build's one retry of a sequential browser journey is annotated and
  recorded as `attempts: 2`, and such a journey is fixed.
- **Keep the PR description complete when you open it.** The description check
  reads the PR as it was when the run started; editing it later starts a new run
  but does not clear an old failed entry.
- **Merge one PR at a time.** Branch protection requires a branch to be current
  with `main`. After a merge, update the next branch from `main` once and let
  its checks finish before merging it.
- **`main` must be green before the next merge.** If a push run on `main`
  fails, the next PR is a fix for it.

## When a check fails

1. Open the failing job. In `Backend`, the job name says which part failed:
   `api`, `terminal`, `pages-1`, `pages-2` or `presentation`.
2. Find the first assertion or error in the log.
3. Decide: product defect, test defect or infrastructure. Fix the first two in
   the branch with a test that reproduces them. Re-run only the failed job for
   the third.
4. Record what you found in the PR, so the next failure of the same kind is
   recognised.

Related: [Pull requests and merge readiness](PULL_REQUESTS.md),
[CI workflows, tiers and timing](CI.md), [Testing](TESTING.md),
[Repository governance](REPOSITORY_GOVERNANCE.md).
