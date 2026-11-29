/* "Release package gates" skips on pull requests only the suites the required
 * CI Backend job runs on the same commit (scripts/release/pr-coverage.mjs).
 * This keeps that promise true: every skipped suite must be run by
 * .github/workflows/ci.yml, the release-only suites are never skipped, and
 * an official build refuses the flag. */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { COVERED_BY_CI_ON_PR, coveredByCiOnPr } from '../release/pr-coverage.mjs'

const ci = readFileSync(new URL('../../.github/workflows/ci.yml', import.meta.url), 'utf8')
const release = readFileSync(new URL('../../.github/workflows/release.yml', import.meta.url), 'utf8')
const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'))

test('every suite skipped on a pull request is run by the CI workflow', () => {
  for (const name of COVERED_BY_CI_ON_PR) {
    if (name === 'test:backend') {
      assert.equal(pkg.scripts['test:backend'], 'npm --prefix apps/backend run test:all')
      assert.match(ci, /run: npm run test:all\b/, 'CI runs the backend suite')
    } else if (name === 'polish') {
      for (const shard of ['1/4', '2/4', '3/4', '4/4']) assert.ok(ci.includes(`POLISH_PART=matrix POLISH_SHARD=${shard}`), `polish shard ${shard}`)
      assert.ok(ci.includes('POLISH_PART=tail'), 'polish tail')
    } else {
      assert.ok(ci.includes(`npm run ${name}`) || ci.includes(pkg.scripts[name]), `CI runs ${name}`)
    }
  }
  assert.ok(ci.includes('TEST_LAYOUT_AUTH=1 npm run test:browser:layout'), 'CI runs the authenticated layout pass')
})

test('release-only suites are never skipped', () => {
  for (const name of ['test:browser:wallet', 'test:browser:payout-operations', 'test:browser:release', 'test:browser:routes', 'test:browser:challenge', 'locale'])
    assert.ok(!COVERED_BY_CI_ON_PR.includes(name), name)
})

test('the flag applies to pull-request candidates only', () => {
  assert.equal(coveredByCiOnPr('test:backend', {}, { candidate: true }), false, 'off unless set')
  assert.equal(coveredByCiOnPr('test:backend', { RELEASE_PR_COVERED_BY_CI: '1' }, { candidate: true }), true)
  assert.equal(coveredByCiOnPr('test:browser:wallet', { RELEASE_PR_COVERED_BY_CI: '1' }, { candidate: true }), false)
  assert.throws(() => coveredByCiOnPr('test:backend', { RELEASE_PR_COVERED_BY_CI: '1' }, { candidate: false }), /official builds run every gate/)
  assert.match(release, /RELEASE_PR_COVERED_BY_CI: \$\{\{ github\.event_name == 'pull_request' && '1' \|\| '' \}\}/, 'release.yml sets it for pull requests only')
})
