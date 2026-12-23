/* Owner decision 2026-12-01: on-chain recording is always enabled. The guard
   must fail on every seeded way of switching it off or half-configuring it. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import * as yaml from 'js-yaml';
import { root, releasePayloadFiles } from '../lib.mjs';
import { chainRecordsProblems, CHAIN_RECORDS_COMPONENT, CHAIN_RECORDS_PROMPTED } from '../../../infra/render/chain-records-gate.mjs';

const source = fs.readFileSync(path.join(root, 'render.yaml'), 'utf8');
const blueprint = () => yaml.load(source);
const env = doc => doc.services.find(s => s.name === 'openfund').envVars;
const problems = (mutate, files = releasePayloadFiles()) => { const doc = blueprint(); mutate(doc); return chainRecordsProblems(doc, files); };

test('the committed Blueprint and release payload pass', () => {
  assert.ok(releasePayloadFiles().includes(CHAIN_RECORDS_COMPONENT), 'the component is in the payload');
  assert.deepEqual(problems(() => {}), []);
});

test('any value other than the literal "1" fails', () => {
  for (const value of ['0', '', 'true', '01', ' 1', 1, true, null, undefined])
    assert.ok(problems(d => { env(d).find(v => v.key === 'CHAIN_RECORDS_ENABLED').value = value; }).some(p => /literal "1"/.test(p)), JSON.stringify(value));
});

test('removing, duplicating, moving or prompting the switch fails', () => {
  const key = v => v.key === 'CHAIN_RECORDS_ENABLED';
  assert.ok(problems(d => { env(d).splice(env(d).findIndex(key), 1); }).length);
  assert.ok(problems(d => { env(d).push({ key: 'CHAIN_RECORDS_ENABLED', value: '1' }); }).length);
  assert.ok(problems(d => { const e = env(d).find(key); delete e.value; e.sync = false; }).length);
  assert.ok(problems(d => { d.services.find(s => s.name === 'openfund-cms').envVars.push({ key: 'CHAIN_RECORDS_ENABLED', value: '1' }); }).length);
  assert.ok(problems(d => { d.envVarGroups = [{ name: 'g', envVars: [{ key: 'CHAIN_RECORDS_ENABLED', value: '0' }] }]; }).length);
});

test('the component in the payload requires every declaration', () => {
  for (const name of [...CHAIN_RECORDS_PROMPTED, 'CHAIN_RECORDS_CHAIN_ID']) {
    const drop = d => { env(d).splice(env(d).findIndex(v => v.key === name), 1); };
    assert.ok(problems(drop).some(p => p.includes(name)), name);
    assert.deepEqual(problems(drop, releasePayloadFiles().filter(f => f !== CHAIN_RECORDS_COMPONENT)), [], `${name} is only required with the component`);
  }
});

test('the Blueprint validator exits 1 on a seeded "0" and 0 at "1"', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chain-gate-')), file = path.join(dir, 'render.yaml');
  const run = text => { fs.writeFileSync(file, text); return spawnSync(process.execPath, [path.join(root, 'infra/render/validate-blueprint.mjs'), file], { encoding: 'utf8' }); };
  try {
    const seeded = source.replace(/(- key: CHAIN_RECORDS_ENABLED\n\s+value: )"1"/, '$1"0"');
    assert.notEqual(seeded, source, 'the violation was seeded');
    const bad = run(seeded);
    assert.equal(bad.status, 1); assert.match(bad.stdout, /CHAIN_RECORDS_ENABLED must be the literal "1"/);
    assert.equal(run(source).status, 0);
  } finally { fs.rmSync(dir, { recursive: true }); }
});
