/* OPS I1 — read-only identity comparison. Synthetic responses only: no network,
 * no credentials. The stale-manifest case (production on 2026-12-02 reported
 * the committed manifest 3311f488 while serving code from a later merge) must
 * be named, never reported as the deployed commit. */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PROBES, deployedIdentity, liveFacts, parseArgs, renderFacts, report, stages, statusFacts } from '../identity.mjs'

const A = '3311f488c9fe5afdb1d77c09e4b8f5a34c05f338' // old manifest commit
const FIX = 'e397b35b5377b2075b31bee2984e41a08c205381' // merge with the FIX2 probe
const NEW = 'a'.repeat(40), BS = '2d511a8aa67bdbfece7dd9aeadbc207acc9ab633'
const MAIN = 'b'.repeat(40), TAG = 'c'.repeat(40)

/* history: A → TAG → FIX → NEW → MAIN (each an ancestor of the next) */
const order = [A, TAG, BS, '6d95d65f', FIX.slice(0, 8), FIX, '12155033', NEW, MAIN]
const idx = sha => order.findIndex(o => o === sha || (sha && o.startsWith(sha)) || (sha && sha.startsWith(o)))
const gitf = { remoteMain: MAIN, latestTag: 'v0.9.3', latestTagCommit: TAG,
  known: sha => idx(sha) >= 0, ancestor: (a, b) => idx(a) >= 0 && idx(b) >= 0 ? idx(a) <= idx(b) : null }

const fakeFetch = routes => async url => {
  const u = new URL(url), key = u.host + u.pathname
  const r = routes[key]
  if (!r) return new Response('{}', { status: 404 })
  if (r instanceof Error) throw r
  return new Response(JSON.stringify(r.body ?? {}), { status: r.status ?? 200 })
}
const base = { site: 'https://openfi.cloud', backstage: 'https://backstage.openfi.cloud', cms: 'https://cms.openfi.cloud' }
const routes = ({ version, frontend = version?.backend?.commit, backstage = BS, probes = { terms: true, support: true } }) => ({
  'openfi.cloud/version': { body: version },
  'openfi.cloud/react/release-manifest.json': { body: { version: '0.9.3', commit: frontend, official: false } },
  'backstage.openfi.cloud/health': { body: { ok: true, commit: backstage } },
  'cms.openfi.cloud/server/ping': { body: 'pong' },
  'openfi.cloud/purchases/plans': { body: probes.terms ? { termsVersion: '2026-12-02', plans: [] } : { plans: [] } },
  'openfi.cloud/support/threads/OF-000000-AAAAAA': probes.support ? { status: 404, body: { error: 'message_not_found' } } : { status: 404, body: { error: 'not_found' } },
})
const preI3 = commit => ({ status: 'mismatch', version: '0.9.3', commit, backend: { commit }, manifest: { version: '0.9.3', commit, official: false } })

test('stale manifest: an older manifest commit while newer code runs is named, not reported as deployed', async () => {
  const live = await liveFacts(base, fakeFetch(routes({ version: preI3(A) })))
  const d = deployedIdentity(live, gitf)
  assert.equal(d.commit, null, 'the manifest commit is never reported as the deployed commit')
  assert.equal(d.stale, true)
  assert.equal(d.floor.merge, FIX.slice(0, 8))
  assert.ok(d.notes.some(n => n.startsWith('STALE MANIFEST') && n.includes(A.slice(0, 8))), d.notes.join('\n'))
  const out = report({ at: 'now', git: gitf, render: [], status: { updatedAt: null, services: [] }, live, deployed: d, stages: stages(MAIN, gitf, d, live) })
  assert.match(out, /web\/API commit {2}UNKNOWN/)
  assert.match(out, /STALE MANIFEST/)
})

test('post-I3 runtime: RENDER_GIT_COMMIT differing from the manifest is the deployed commit and flags the manifest', async () => {
  const version = { ...preI3(A), commit: NEW, commitSource: 'RENDER_GIT_COMMIT', runtimeCommit: NEW, manifestStale: true,
    identityWarning: 'The running commit differs from release-manifest.json.' }
  const live = await liveFacts(base, fakeFetch(routes({ version })))
  const d = deployedIdentity(live, gitf)
  assert.equal(d.commit, NEW)
  assert.equal(d.stale, true)
  assert.ok(d.notes.some(n => n.startsWith('STALE MANIFEST')))
  assert.match(stages(FIX, gitf, d, live).deployed, /^yes/)
  assert.match(stages(MAIN, gitf, d, live).deployed, /^no/)
})

test('a manifest consistent with the probes stays an unproven candidate; Backstage on other code is named', async () => {
  const live = await liveFacts(base, fakeFetch(routes({ version: preI3(FIX) })))
  const d = deployedIdentity(live, gitf)
  assert.equal(d.commit, null)
  assert.equal(d.candidate, FIX)
  assert.notEqual(d.stale, true)
  assert.ok(d.notes.some(n => /consistent with the feature probes but is not runtime evidence/.test(n)))
  assert.ok(d.notes.some(n => n.includes(`Backstage runs ${BS.slice(0, 8)}`)))
  assert.match(stages(FIX, gitf, d, live).verified, /^no/)
})

test('verified only with official matched /version, a fresh manifest and equal web, API and Backstage commits', async () => {
  const version = { status: 'matched', version: '0.9.4', commit: NEW, commitSource: 'RENDER_GIT_COMMIT', runtimeCommit: NEW, manifestStale: false, official: true,
    backend: { commit: NEW }, manifest: { version: '0.9.4', commit: NEW, official: true } }
  let live = await liveFacts(base, fakeFetch(routes({ version, backstage: NEW })))
  assert.match(stages(NEW, gitf, deployedIdentity(live, gitf), live).verified, /^yes/)
  live = await liveFacts(base, fakeFetch(routes({ version, backstage: BS })))
  assert.match(stages(NEW, gitf, deployedIdentity(live, gitf), live).verified, /^no/)
})

test('unreachable runtime is unknown, never a deployed claim', async () => {
  const live = await liveFacts(base, async () => { throw Object.assign(new Error('x'), { name: 'TypeError' }) })
  const d = deployedIdentity(live, gitf)
  assert.equal(d.commit, null)
  assert.equal(d.basis, 'unreachable')
  assert.match(stages(MAIN, gitf, d, live).deployed, /^unknown/)
})

test('stages separate merged and released', () => {
  const s = stages(FIX, gitf, { commit: null, floor: null, stale: null }, null)
  assert.match(s.merged, /^yes/)
  assert.match(s.released, /^no \(latest release v0\.9\.3\)/)
  assert.match(s.tested, /not determined here/)
  assert.match(stages(A, gitf, { commit: null, floor: null, stale: null }, null).released, /^yes/)
})

test('probes are ordered newest first and are GET-only paths', () => {
  assert.deepEqual(PROBES.map(p => p.merge), ['12155033', 'e397b35b', '6d95d65f'])
  for (const p of PROBES) assert.match(p.path, /^\/[\w/.-]+$/)
})

test('arguments: https only (loopback excepted), hex commit, unknown flags refused', () => {
  assert.throws(() => parseArgs(['--site', 'http://openfi.cloud']), /https/)
  assert.equal(parseArgs(['--site', 'http://localhost:8080']).site, 'http://localhost:8080')
  assert.throws(() => parseArgs(['--commit', 'main;rm']), /hex/)
  assert.throws(() => parseArgs(['--token', 'x']), /unknown argument/)
})

test('repository facts parse; the script reads no environment and sends no credential', () => {
  const render = renderFacts(readFileSync(new URL('../../../render.yaml', import.meta.url), 'utf8'))
  assert.ok(render.some(r => r.name === 'openfund' && r.numInstances === '1'))
  assert.ok(render.some(r => r.name === 'openfund-backstage'))
  const status = statusFacts(readFileSync(new URL('../../../docs/status/status.json', import.meta.url), 'utf8'))
  assert.ok(status.services.some(s => s.id === 'openfund'))
  const src = readFileSync(new URL('../identity.mjs', import.meta.url), 'utf8')
  assert.doesNotMatch(src, /process\.env/)
  assert.doesNotMatch(src, /authorization|method:\s*'(POST|PUT|PATCH|DELETE)'/i)
})
