/* `new URL(…).pathname` keeps %20 for a space, so a script or test that uses
   it as a file path fails in a folder like "My Projects" (issue 598). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));

test('no script or test turns a module URL into a path with .pathname', () => {
  const files = execFileSync('git', ['ls-files', '*.mjs', '*.cjs', '*.js', '*.ts'], { cwd: root, encoding: 'utf8', maxBuffer: 1e8 }).split('\n')
    .filter(f => f && !f.includes('/public/') && !f.includes('/vendor/') && f !== 'scripts/ci/check-file-paths.test.mjs');
  const offenders = files.filter(f => { try { return /import\.meta\.url\s*\)\s*\.pathname/.test(readFileSync(root + f, 'utf8')); } catch { return false; } });
  assert.deepEqual(offenders, []);
});
