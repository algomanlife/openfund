#!/usr/bin/env node
/* Fails when a module import cycle appears in the backend or the web app.
 *
 * Cycles make load order matter (a module can see another's exports before
 * they are initialised) and tie modules that should stay independent. The
 * Engineering Modernization baseline had seven; all were removed with leaf
 * modules (ADR 0068, TD-08/TD-09). This check keeps the count at zero.
 *
 * Only static, relative, value imports count: `import type`, `export type`
 * and dynamic `import()` (lazy loading) are not load-time edges.
 * No dependencies; no network.
 *
 *   node scripts/ci/check-cycles.mjs            check apps/backend and apps/web-react/src
 *   node scripts/ci/check-cycles.mjs <dir>...   check other directories */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const SOURCE = /\.(?:m?js|tsx?)$/;
const SKIP = new Set(['node_modules', 'test', 'tests', 'dist', 'build', 'scripts', 'public']);

/** relative value-import specifiers of one module's source */
export function importsOf(source) {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const out = [];
  const re = /^\s*(import|export)\s+(type\s+)?([^'"`;]*?)\s*from\s*['"](\.{1,2}\/[^'"]+)['"]|^\s*import\s*['"](\.{1,2}\/[^'"]+)['"]/gm;
  for (const m of code.matchAll(re)) {
    if (m[5]) { out.push(m[5]); continue; }
    if (m[2]) continue; /* import type / export type */
    const clause = m[3].trim();
    /* `import { type A, type B }` imports types only */
    if (/^\{[^}]*\}$/.test(clause) && clause.slice(1, -1).split(',').map(s => s.trim()).filter(Boolean).every(s => s.startsWith('type '))) continue;
    out.push(m[4]);
  }
  return out;
}

function resolve(from, spec) {
  const base = path.resolve(path.dirname(from), spec.split('?')[0]);
  const candidates = [base, ...['.ts', '.tsx', '.js', '.mjs'].map(ext => base + ext), ...['index.ts', 'index.tsx', 'index.js'].map(f => path.join(base, f))];
  if (/\.js$/.test(base)) candidates.push(base.replace(/\.js$/, '.ts'), base.replace(/\.js$/, '.tsx'));
  return candidates.find(file => SOURCE.test(file) && fs.existsSync(file) && fs.statSync(file).isFile()) || null;
}

function files(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(entry.name) || entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...files(full));
    else if (SOURCE.test(entry.name) && !/\.(test|spec|d)\.[mt]?[jt]sx?$/.test(entry.name)) out.push(full);
  }
  return out;
}

/** every elementary cycle found by depth-first search, as lists of files */
export function findCycles(graph) {
  const cycles = [], state = new Map(), stack = [];
  const visit = node => {
    state.set(node, 'open'); stack.push(node);
    for (const next of graph.get(node) || []) {
      if (state.get(next) === 'open') cycles.push([...stack.slice(stack.indexOf(next)), next]);
      else if (!state.has(next)) visit(next);
    }
    stack.pop(); state.set(node, 'done');
  };
  for (const node of [...graph.keys()].sort()) if (!state.has(node)) visit(node);
  return cycles;
}

export function graphOf(dir) {
  const graph = new Map();
  for (const file of files(dir)) {
    const deps = importsOf(fs.readFileSync(file, 'utf8')).map(spec => resolve(file, spec)).filter(Boolean);
    graph.set(file, [...new Set(deps)]);
  }
  return graph;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dirs = process.argv.slice(2).length ? process.argv.slice(2) : ['apps/backend', 'apps/web-react/src'];
  let total = 0;
  for (const dir of dirs) {
    const graph = graphOf(path.resolve(root, dir));
    const cycles = findCycles(graph);
    total += cycles.length;
    console.log(`${dir}: ${graph.size} modules, ${cycles.length} import cycle(s)`);
    for (const cycle of cycles) console.log(`  ${cycle.map(f => path.relative(path.resolve(root, dir), f)).join(' → ')}`);
  }
  if (total) {
    console.error('\nBreak the cycle by moving what both modules need into a leaf module (see ADR 0068).');
    process.exit(1);
  }
}
