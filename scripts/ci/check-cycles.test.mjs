import { fileURLToPath } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { importsOf, findCycles, graphOf } from './check-cycles.mjs';

test('value imports and re-exports count; type-only and dynamic imports do not', () => {
  const source = `
    import a from './a.js'
    import { b } from "../b"
    import type { C } from './c'
    import { type D, type E } from './d'
    import { type F, g } from './fg'
    export { h } from './h.js'
    export type { I } from './i'
    export * from './j'
    import './side-effect.css'
    const lazy = () => import('./lazy')
    // import x from './commented'
    /* import y from './block' */
    import pkg from 'react'`;
  assert.deepEqual(importsOf(source), ['./a.js', '../b', './fg', './h.js', './j', './side-effect.css']);
});

test('cycles are found with their path; an acyclic graph has none', () => {
  const graph = new Map([['a', ['b']], ['b', ['c']], ['c', ['a']], ['d', ['a']]]);
  assert.deepEqual(findCycles(graph), [['a', 'b', 'c', 'a']]);
  assert.deepEqual(findCycles(new Map([['a', ['b']], ['b', []]])), []);
});

test('files on disk resolve with and without extensions, and test folders are ignored', () => {
  const dir = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'cycles-'));
  fs.writeFileSync(path.join(dir, 'one.js'), "import { two } from './two.js'\nexport const one = 1\n");
  fs.writeFileSync(path.join(dir, 'two.ts'), "import { one } from './one'\nexport const two = one\n");
  fs.mkdirSync(path.join(dir, 'test'));
  fs.writeFileSync(path.join(dir, 'test', 'x.test.mjs'), "import '../one.js'\n");
  const graph = graphOf(dir);
  assert.equal(graph.size, 2);
  assert.equal(findCycles(graph).length, 1);
});

test('the repository has no import cycle (ADR 0068, TD-08/TD-09)', () => {
  const root = new URL('../../', import.meta.url);
  for (const dir of ['apps/backend', 'apps/web-react/src']) {
    const cycles = findCycles(graphOf(fileURLToPath(new URL(dir, root))));
    assert.deepEqual(cycles.map(c => c.map(f => path.basename(f)).join(' > ')), [], dir);
  }
});
