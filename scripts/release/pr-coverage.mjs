/* Pull requests only (never main pushes or dispatched releases): release gate
 * suites that the required CI "Backend (API + engine)" job already runs on the
 * same commit are not run a second time by "Release package gates". Each skip
 * is recorded as skipped-covered-by-ci in the verification evidence, and
 * scripts/ci/release-pr-coverage.test.mjs fails if a listed suite is ever
 * missing from .github/workflows/ci.yml. Release-only suites (wallet connect,
 * payout operations, release identity, public routes, challenge lifecycle,
 * locale matrix) and all packaging always run. Official builds refuse the flag. */
export const COVERED_BY_CI_ON_PR = Object.freeze([
  'test:backend',
  'test:browser:website',
  'test:browser:audit',
  'test:browser:completion',
  'test:browser:risk',
  'test:browser:layout',
  'test:browser:charts',
  'test:browser:journeys',
  'polish',
])

export function coveredByCiOnPr(name, env = process.env, { candidate }) {
  if (env.RELEASE_PR_COVERED_BY_CI !== '1') return false
  if (!candidate) throw Error('RELEASE_PR_COVERED_BY_CI is for pull-request candidates only; official builds run every gate.')
  return COVERED_BY_CI_ON_PR.includes(name)
}
