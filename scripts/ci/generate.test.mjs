import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { GENERATORS, plan } from './generate.mjs';
import { jobs } from './verify.mjs';

const root = new URL('../../', import.meta.url);
const exists = (cwd, file) => fs.existsSync(new URL(`${cwd ? cwd + '/' : ''}${file}`, root));

test('every generator script exists and has a check mode', () => {
  for (const step of GENERATORS) {
    assert.ok(step.check?.length, `${step.name}: check command`);
    assert.ok(exists(step.cwd, step.check[0]), `${step.name}: ${step.check[0]}`);
    if (step.write) assert.ok(exists(step.cwd, step.write[0]), `${step.name}: ${step.write[0]}`);
  }
});

test('check mode never writes; write mode writes every writable output', () => {
  for (const step of plan('check')) assert.ok(!step.args.includes('--write'), `${step.name} must not write in check mode`);
  const writes = plan('write');
  assert.equal(writes.length, GENERATORS.length);
  for (const [i, step] of writes.entries()) assert.deepEqual(step.args, GENERATORS[i].write ?? GENERATORS[i].check);
});

test('the content registry is never rewritten by the generator (it would hide new findings)', () => {
  const registry = GENERATORS.find(step => step.check.includes('scripts/content-registry.mjs'));
  assert.ok(registry && !registry.write);
  for (const mode of ['check', 'write']) assert.ok(plan(mode).find(step => step.name === registry.name).args.includes('--check'));
});

test('the README is generated last, after the status register it reads', () => {
  const names = GENERATORS.map(step => step.name);
  assert.ok(names.indexOf('runtime status pages') < names.indexOf('README blocks and graphics'));
  assert.equal(names.at(-1), 'README blocks and graphics');
});

test('verify mirrors the CI unit gates and only builds on request', () => {
  const labels = jobs().map(job => job.label);
  for (const label of ['docs', 'typecheck', 'web units', 'import cycles', 'backend lint', 'backend static', 'release', 'blueprint']) assert.ok(labels.includes(label), label);
  assert.ok(!labels.includes('build'));
  assert.ok(jobs({ build: true }).some(job => job.label === 'build'));
  const pkg = JSON.parse(fs.readFileSync(new URL('package.json', root), 'utf8'));
  for (const job of jobs({ build: true })) {
    const i = job.args.indexOf('run');
    const prefix = job.args[0] === '--prefix' ? job.args[1] : '';
    const scripts = prefix ? JSON.parse(fs.readFileSync(new URL(`${prefix}/package.json`, root), 'utf8')).scripts : pkg.scripts;
    if (i >= 0) assert.ok(scripts[job.args[i + 2]], `${job.label}: npm script ${job.args[i + 2]} exists`);
  }
});
