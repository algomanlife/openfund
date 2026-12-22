#!/usr/bin/env node
/* Local pre-push gate: the fast, database-free checks that CI runs on every
 * pull request, in one command, so a branch is known green before it is
 * pushed rather than after a 15-minute CI round trip.
 *
 *   npm run verify                          generated files, docs, types, unit tests
 *   npm run verify -- --build               also the production frontend build
 *   npm run verify -- --pr-body body.md --pr-title "feat(x): ..."
 *                                           also the PR description and docs-impact
 *                                           checks against origin/main
 *
 * It never writes, never contacts a database or a payment network, and does
 * not replace CI: the backend integration suites (npm run test:backend) and
 * the browser suites still need a disposable PostgreSQL database and a
 * browser (docs/development/TESTING.md). Independent checks run in parallel
 * through run-parallel.mjs, which never retries a failure. */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runParallel } from './run-parallel.mjs';

const repo = fileURLToPath(new URL('../../', import.meta.url));
const node = process.execPath;

/** the parallel jobs for a set of options; each job mirrors one CI step */
export function jobs({ build = false } = {}) {
  const list = [
    { label: 'docs', env: {}, command: 'npm', args: ['run', '--silent', 'docs:check'] },
    { label: 'typecheck', env: {}, command: 'npm', args: ['run', '--silent', 'typecheck'] },
    { label: 'web units', env: {}, command: 'npm', args: ['run', '--silent', 'test:web'] },
    { label: 'web i18n', env: {}, command: 'npm', args: ['--prefix', 'apps/web-react', 'run', '--silent', 'test:i18n'] },
    { label: 'backend lint', env: {}, command: 'npm', args: ['--prefix', 'apps/backend', 'run', '--silent', 'lint'] },
    { label: 'backend static', env: {}, command: 'npm', args: ['--prefix', 'apps/backend', 'run', '--silent', 'test:static'] },
    { label: 'import cycles', env: {}, command: node, args: ['scripts/ci/check-cycles.mjs'] },
    { label: 'ci scripts', env: {}, command: node, args: ['--test', 'scripts/ci/*.test.mjs'] },
    { label: 'release', env: {}, command: 'npm', args: ['run', '--silent', 'test:release'] },
    { label: 'launch diagnostics', env: {}, command: node, args: ['--test', 'scripts/ops/test/launch-check.test.mjs'] },
    { label: 'chain latency arithmetic', env: {}, command: node, args: ['--test', 'scripts/ops/test/chain-latency.test.mjs'] },
    { label: 'release identity comparison', env: {}, command: node, args: ['--test', 'scripts/ops/test/identity.test.mjs'] },
    { label: 'charts', env: {}, command: 'npm', args: ['run', '--silent', 'test:charts'] },
    { label: 'footprint', env: {}, command: 'npm', args: ['run', '--silent', 'test:footprint'] },
    { label: 'blueprint', env: {}, command: 'npm', args: ['run', '--silent', 'validate:blueprint'] },
  ];
  if (build) list.push({ label: 'build', env: {}, command: 'npm', args: ['run', '--silent', 'build:web'] });
  return list;
}

function option(argv, name) {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : undefined;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const argv = process.argv.slice(2);
  const started = Date.now();
  const step = (label, args, env = {}) => {
    const result = spawnSync(node, args, { cwd: repo, stdio: 'inherit', env: { ...process.env, ...env } });
    console.log(`${result.status === 0 ? 'PASS' : 'FAIL'}  ${label}`);
    return result.status === 0;
  };

  /* 1. generated files first: the most common reason a PR goes red */
  let ok = step('generated files are current', ['scripts/ci/generate.mjs', '--check']);

  /* 2. pull request metadata, when a description is given */
  const bodyFile = option(argv, '--pr-body');
  if (bodyFile) {
    const body = fs.readFileSync(path.resolve(bodyFile), 'utf8');
    const title = option(argv, '--pr-title') ?? '';
    ok = step('PR description and title', ['scripts/pr/check-pr-description.mjs'], { PR_BODY: body, PR_TITLE: title }) && ok;
    const base = spawnSync('git', ['merge-base', 'origin/main', 'HEAD'], { cwd: repo, encoding: 'utf8' }).stdout.trim();
    const files = spawnSync('git', ['diff', '--name-only', base || 'origin/main', 'HEAD'], { cwd: repo, encoding: 'utf8' }).stdout;
    const list = path.join(fs.mkdtempSync(path.join(fs.realpathSync(process.env.TMPDIR || '/tmp'), 'openfund-verify-')), 'changed.txt');
    fs.writeFileSync(list, files);
    ok = step('docs impact (committed changes vs origin/main)', ['scripts/docs/check-docs-impact.mjs', list], { PR_BODY: body }) && ok;
  }

  /* 3. everything independent, in parallel */
  const results = await runParallel(jobs({ build: argv.includes('--build') }), { cwd: repo });
  ok = results.every(result => result.ok) && ok;
  console.log(`\n${ok ? 'verify passed' : 'verify FAILED'} in ${Math.round((Date.now() - started) / 1000)}s. Backend integration and browser suites run in CI (docs/development/TESTING.md).`);
  process.exit(ok ? 0 : 1);
}
