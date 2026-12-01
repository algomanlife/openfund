import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
const script = fileURLToPath(new URL('../engine-load.mjs', import.meta.url))
const safe = 'postgres://synthetic@127.0.0.1:55999/openfund_load_test'
test('load CLI refuses remote, ambiguous, unauthorized and invalid-size targets before connecting', () => {
  const cases = [
    { url:'postgres://synthetic@example.test/openfund_load_test', allow:'1', args:['50'], error:/disposable loopback/ },
    { url:'postgres://synthetic@127.0.0.1:55999/production', allow:'1', args:['50'], error:/disposable loopback/ },
    { url:safe, allow:'0', args:['50'], error:/explicitly enabled/ },
    { url:safe, allow:'1', args:['50','--out'], error:/output path/ },
    { url:safe, allow:'1', args:['50','--out','unused.json','200'], error:/output path/ },
    ...[['0'],['2501'],['1.5'],['10','10'],['50','20'],['NaN']].map(args => ({ url:safe, allow:'1', args, error:/strictly increasing/ })),
  ]
  for (const c of cases) {
    const result = spawnSync(process.execPath, [script,...c.args], { encoding:'utf8', timeout:5000,
      env:{ ...process.env, DATABASE_URL:c.url, OPENFUND_ALLOW_ENGINE_LOAD_FIXTURES:c.allow } })
    assert.equal(result.status, 1, result.stderr)
    assert.match(result.stderr, c.error)
    assert.doesNotMatch(result.stderr, /ECONNREFUSED|ENOTFOUND/, 'refusal must precede any database connection')
  }
})
