#!/usr/bin/env node
/* One command for every derived file that CI compares with its source.
 *
 * A pull request most often fails because a generated file was not
 * regenerated after its source changed (runtime status pages, the retired
 * register, the README blocks, the site-search sources, the i18n source
 * list). Each generator already has its own script; this runner calls them in
 * dependency order so a contributor only has to remember one command:
 *
 *   npm run generate            regenerate every derived file
 *   npm run generate -- --check fail (without writing) when any is stale
 *
 * The content registry is deliberately check-only: writing it would accept
 * new untranslated copy into the baseline and hide the finding the check
 * exists to report (AGENTS.md, Editorial content). Fix the copy, or run its
 * writer by hand after review. The UIkit theme (ADR 0081) compiles
 * apps/web-react/src/styles/uikit/openfund.scss into the website and Backstage
 * stylesheets. The SEO page catalog is not listed because it
 * needs a production build and a browser (scripts/seo/extract-pages.mjs). */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const repo = fileURLToPath(new URL('../../', import.meta.url));

/* Order matters: the i18n source list feeds nothing else, the search sources
 * read routes and developer docs, the README reads the status register. */
export const GENERATORS = [
  { name: 'i18n source list', cwd: 'apps/web-react', write: ['scripts/i18n-sources.mjs'], check: ['scripts/i18n-sources.mjs', '--check'] },
  { name: 'UIkit theme (website and Backstage)', cwd: 'apps/web-react', write: ['scripts/build-uikit.mjs'], check: ['scripts/build-uikit.mjs', '--check'] },
  { name: 'content registry (check only)', cwd: 'apps/web-react', check: ['scripts/content-registry.mjs', '--check'] },
  { name: 'site search sources', write: ['scripts/search/build-sources.mjs'], check: ['scripts/search/build-sources.mjs', '--check'] },
  { name: 'runtime status pages', write: ['scripts/docs/status.mjs'], check: ['scripts/docs/status.mjs', '--check'] },
  { name: 'retired register', write: ['scripts/docs/check-retired.mjs', '--write'], check: ['scripts/docs/check-retired.mjs'] },
  { name: 'rulebook research comparison', write: ['scripts/reviews/rulebook-reference.mjs', '--write'], check: ['scripts/reviews/rulebook-reference.mjs', '--check'] },
  { name: 'README blocks and graphics', write: ['scripts/docs/check-readme.mjs', '--write'], check: ['scripts/docs/check-readme.mjs'] },
];

/** the node invocations for a mode, in order; check-only steps run in both modes */
export function plan(mode) {
  return GENERATORS.map(step => ({
    name: step.name,
    cwd: step.cwd || '.',
    args: mode === 'check' || !step.write ? step.check : step.write,
  }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const mode = process.argv.includes('--check') ? 'check' : 'write';
  const failed = [];
  for (const step of plan(mode)) {
    const started = Date.now();
    const result = spawnSync(process.execPath, step.args, { cwd: path.join(repo, step.cwd), stdio: 'inherit' });
    const seconds = ((Date.now() - started) / 1000).toFixed(1);
    console.log(`${result.status === 0 ? 'PASS' : 'FAIL'}  ${seconds.padStart(5)}s  ${step.name}`);
    if (result.status !== 0) failed.push(step.name);
  }
  if (failed.length) {
    console.error(`\n${failed.length} generated output(s) need attention: ${failed.join(', ')}.`);
    if (mode === 'check') console.error('Run `npm run generate`, review the diff and commit it.');
    process.exit(1);
  }
  console.log(mode === 'check' ? '\nEvery generated file is current.' : '\nGenerated files written. Review `git diff` and commit them with the change.');
}
