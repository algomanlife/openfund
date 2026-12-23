/* Every installed lockfile downloads from the official npm registry (#560): a
 * mirror adds a third party to each install. Integrity hashes stay as they are.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
/* imported and dormant: never installed (protocol-dormant.test.mjs), kept as received */
const DORMANT = 'packages/openfund-protocol/package-lock.json';

export function foreignSources(lock) {
  return Object.entries(lock.packages ?? {})
    .filter(([, p]) => /^[a-z+]+:/i.test(p.resolved ?? '') && !/^(https:\/\/registry\.npmjs\.org\/|file:)/.test(p.resolved))
    .map(([name, p]) => `${name}: ${p.resolved}`);
}

test('the check finds a mirror and accepts the official registry and local links', () => {
  const at = resolved => ({ packages: { 'node_modules/x': { resolved } } });
  assert.equal(foreignSources(at('https://registry.npmmirror.com/x/-/x-1.0.0.tgz')).length, 1);
  assert.equal(foreignSources(at('git+ssh://git@example.com/x.git#1')).length, 1);
  assert.deepEqual(foreignSources(at('https://registry.npmjs.org/x/-/x-1.0.0.tgz')), []);
  assert.deepEqual(foreignSources(at('file:../x')), []);
});

test('installed lockfiles use the official npm registry only', () => {
  const files = execFileSync('git', ['ls-files', '-z', '*package-lock.json'], { cwd: root, encoding: 'utf8' }).split('\0').filter(f => f && f !== DORMANT);
  assert.ok(files.length >= 6);
  for (const file of files) assert.deepEqual(foreignSources(JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'))), [], file);
});
