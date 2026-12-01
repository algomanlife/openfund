/* Public acceptance must fail closed on network and redirect failures.
   These are offline response fixtures, never production observations. */
import test from 'node:test'
import assert from 'node:assert/strict'
import { matchesCase, RETIRED_ALIAS_CASES } from '../verify-public.mjs'

test('network failures cannot satisfy an API no-redirect assertion', () => {
  const expected = { statusNot: [301, 302, 307, 308] }
  for (const status of ['error ENOTFOUND', '401', undefined, null, NaN, 0, 600])
    assert.equal(matchesCase(expected, { status }), false, String(status))
  assert.equal(matchesCase(expected, { status: 401 }), true)
  for (const status of expected.statusNot) assert.equal(matchesCase(expected, { status }), false)
})

test('retired aliases require permanent redirects with the exact path and encoded query', () => {
  for (const expected of RETIRED_ALIAS_CASES) {
    assert.equal(new URL(expected.location).origin, 'https://openfi.cloud')
    const source = new URL(expected.url), target = new URL(expected.location)
    assert.equal(target.pathname + target.search, source.pathname + source.search)
    assert.equal(matchesCase(expected, { status: 301, location: expected.location }), true)
    assert.equal(matchesCase(expected, { status: 302, location: expected.location }), false)
    assert.equal(matchesCase(expected, { status: 301, location: 'https://openfi.cloud/' }), false)
    assert.equal(matchesCase(expected, { status: 'error ENOTFOUND' }), false)
  }
})

test('exact-status public checks reject network failures and unexpected HTTP statuses', () => {
  assert.equal(matchesCase({ status: 200 }, { status: 200 }), true)
  assert.equal(matchesCase({ status: 200 }, { status: 503 }), false)
  assert.equal(matchesCase({ status: 200 }, { status: 'error timeout' }), false)
})
