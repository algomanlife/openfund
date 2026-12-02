import test from 'node:test';
import assert from 'node:assert/strict';
import { releaseDiagnostics } from '../../../apps/backend/release.js';

const manifest = { version: '0.9.3', commit: 'a'.repeat(40), official: true, frontend: { id: 'front' }, backend: { id: 'back' } };
const report = (env, front = manifest, back = manifest) => releaseDiagnostics({ env,
  read: path => path.startsWith('../../react/') ? front : back });

test('I3-rem: running Render identity takes precedence over a stale committed manifest', () => {
  const running = 'b'.repeat(40), r = report({ RENDER_GIT_COMMIT: running });
  assert.equal(r.commit, running);
  assert.equal(r.runtimeCommit, running);
  assert.equal(r.commitSource, 'RENDER_GIT_COMMIT');
  assert.equal(r.manifestStale, true);
  assert.equal(r.official, false);
  assert.equal(r.status, 'mismatch');
  assert.match(r.identityWarning, /manifest is stale/);
  assert.equal(r.manifest.commit, manifest.commit, 'never rewrite the evidence to make it match');
});

test('I3-rem: absent runtime identity stays unknown even when both manifests match', () => {
  const r = report({});
  assert.equal(r.commit, manifest.commit, 'preserve the existing local-release interface');
  assert.equal(r.runtimeCommit, null);
  assert.equal(r.manifestStale, null);
  assert.equal(r.commitSource, 'release-manifest.json');
  assert.match(r.identityWarning, /does not prove/);
});

test('I3-rem: matched official runtime and candidate remain distinct', () => {
  const env = { RENDER_GIT_COMMIT: manifest.commit };
  assert.equal(report(env).official, true);
  assert.equal(report(env).manifestStale, false);
  assert.equal(report(env).identityWarning, null);
  const candidate = { ...manifest, official: false };
  assert.equal(report(env, candidate, candidate).official, false);
  const otherFront = { ...manifest, commit: 'c'.repeat(40) };
  assert.equal(report(env, otherFront).official, false);
  assert.equal(report(env, otherFront).status, 'mismatch');
});

test('I3-rem: missing manifests never fabricate a release or a runtime identity', () => {
  const r = report({}, null, null);
  assert.equal(r.status, 'unversioned');
  assert.equal(r.commit, null);
  assert.equal(r.runtimeCommit, null);
  assert.equal(r.official, false);
  assert.equal(r.commitSource, 'unavailable');
});
