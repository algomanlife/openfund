#!/usr/bin/env node
/* Builds the Openfund UIkit stylesheet (ADR 0081).
 *
 *   node scripts/build-uikit.mjs          write the generated files
 *   node scripts/build-uikit.mjs --check  fail when a generated file is stale
 *
 * Source: src/styles/uikit/openfund.scss (the theme) on top of UIkit's own
 * Sass (node_modules/uikit/src/scss, pinned in package.json).
 *
 * Three steps, all deterministic:
 *  1. Colour functions in UIkit's variable files (color.adjust, color.mix,
 *     rgba($var, a)) are rewritten to CSS color-mix(), so every colour can be a
 *     design-system custom property (var(--ds-*)) and html[data-theme] keeps
 *     switching dark/light at runtime. Sass cannot darken a var().
 *  2. postcss-rtlcss turns physical left/right rules into [dir] pairs, so one
 *     file serves the LTR and the RTL locales (the site flips dir at runtime).
 *  3. The result is wrapped in `@layer uikit`, after the statement
 *     `@layer base, uikit;` that fixes the order of the two layers. This file
 *     is the first stylesheet the site loads, so the order holds even though
 *     public/legacy/style.css (which fills `base`) arrives later.
 *     - `base` holds the site's element defaults (`a`, `button`, `th`…). UIkit
 *       classes win over them: an element default must never repaint a UIkit
 *       component (an unlayered `a{color:inherit}` once hid the text of every
 *       primary link button).
 *     - Unlayered site CSS (feature and page rules) still wins over UIkit, so
 *       a page keeps its own layout hooks.
 *
 * Outputs (committed, checked by `npm run generate -- --check`):
 *  - apps/web-react/src/styles/uikit/uikit.css            the website
 *  - apps/backstage/operations/public/vendor/uikit.css    Backstage (the same, minified)
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as sass from 'sass-embedded';
import postcss from 'postcss';
import rtlcss from 'postcss-rtlcss';
import { transform } from 'esbuild';

const app = fileURLToPath(new URL('../', import.meta.url));
const repo = path.join(app, '../../');
const uikitRoot = path.join(app, 'node_modules/uikit');
const uikitScss = path.join(uikitRoot, 'src/scss');
const uikitVersion = JSON.parse(readFileSync(path.join(uikitRoot, 'package.json'), 'utf8')).version;

/* ---------- 1. colour functions -> color-mix() ---------- */

/** split a call's argument list at top-level commas */
function splitArgs(src) {
  const out = []; let depth = 0; let cur = '';
  for (const ch of src) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = ''; continue; }
    cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

/** find `name(` at i and return the index after its matching `)` */
function closeParen(src, open) {
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if (src[i] === '(') depth++;
    else if (src[i] === ')') { depth--; if (depth === 0) return i; }
  }
  throw new Error('unbalanced parentheses in UIkit source');
}

const pct = n => `${+(n * 100).toFixed(2)}%`;

function convertCall(name, args) {
  if (name === 'rgba' && args.length === 2) {
    return `color-mix(in srgb, ${args[0]} ${pct(Number(args[1]))}, transparent)`;
  }
  if (name === 'color.mix') {
    const weight = args[2] ? parseFloat(args[2]) : 50;
    return `color-mix(in srgb, ${args[0]} ${weight}%, ${args[1]})`;
  }
  if (name === 'color.adjust') {
    const [base, ...opts] = args;
    let result = base;
    for (const opt of opts) {
      const m = opt.match(/^\$(lightness|alpha|hue)\s*:\s*(-?[\d.]+)(%|deg)?$/);
      if (!m) throw new Error(`unsupported color.adjust option: ${opt}`);
      const v = parseFloat(m[2]);
      if (m[1] === 'hue') {
        result = `oklch(from ${result} l c calc(h + ${v}))`;
      } else if (m[1] === 'lightness') {
        result = v < 0
          ? `color-mix(in srgb, ${result} ${100 + v}%, #000)`
          : `color-mix(in srgb, ${result} ${100 - v}%, #fff)`;
      } else if (v < 0) {
        result = `color-mix(in srgb, ${result} ${pct(1 + v)}, transparent)`;
      } /* raising alpha of a token is a no-op: tokens are opaque or intentional */
    }
    return result;
  }
  return null;
}

/** rewrite colour calls bottom-up so nested calls become nested color-mix() */
export function rewriteColourFunctions(src) {
  const pattern = /(color\.adjust|color\.mix|rgba)\(/g;
  let out = ''; let last = 0; let m;
  while ((m = pattern.exec(src))) {
    const open = m.index + m[1].length;
    const close = closeParen(src, open);
    const inner = rewriteColourFunctions(src.slice(open + 1, close));
    const args = splitArgs(inner);
    /* rgba() with a literal colour list (r, g, b, a) is plain CSS: keep it */
    const replacement = m[1] === 'rgba' && (args.length !== 2 || !args[0].startsWith('$')) ? null : convertCall(m[1], args);
    out += src.slice(last, m.index) + (replacement ?? `${m[1]}(${inner})`);
    last = close + 1;
    pattern.lastIndex = close + 1;
  }
  return out + src.slice(last);
}

const REWRITTEN = new Set(['variables.scss', 'variables-theme.scss']);

/** resolves `uikit/...` to UIkit's Sass, rewriting the two variable files */
const uikitImporter = {
  canonicalize(url) {
    if (!url.startsWith('uikit/') && !url.startsWith('file://')) return null;
    if (url.startsWith('file://')) return url.startsWith(pathToFileURL(uikitScss).href) ? new URL(url) : null;
    const rel = url.slice('uikit/'.length);
    for (const candidate of [rel, `${rel}.scss`, path.join(path.dirname(rel), `_${path.basename(rel)}.scss`)]) {
      const file = path.join(uikitScss, candidate);
      if (existsSync(file)) return pathToFileURL(file);
    }
    return null;
  },
  load(canonical) {
    const file = fileURLToPath(canonical);
    let contents = readFileSync(file, 'utf8');
    if (REWRITTEN.has(path.basename(file))) contents = rewriteColourFunctions(contents);
    return { contents, syntax: 'scss' };
  },
};

/* UIkit's components import siblings by relative path; route those through
 * the same importer so the rewritten variable files are the ones used. */
const relativeImporter = {
  canonicalize(url, context) {
    if (!context?.containingUrl || !context.containingUrl.href.startsWith(pathToFileURL(uikitScss).href)) return null;
    if (url.includes(':')) return null;
    const dir = path.dirname(fileURLToPath(context.containingUrl));
    for (const candidate of [url, `${url}.scss`, path.join(path.dirname(url), `_${path.basename(url)}.scss`)]) {
      const file = path.join(dir, candidate);
      if (existsSync(file)) return pathToFileURL(file);
    }
    return null;
  },
  load: uikitImporter.load,
};

/* ---------- 2a. one owner for bare elements ---------- */

/* UIkit's Base component styles bare elements (a, h1-h6, p, ul, img, :focus,
 * ::selection…). Openfund already has one document base (design-system.css
 * and legacy/style.css: Dastkhat/Ubuntu, 1.9 leading, links inherit colour,
 * visible focus rings). Two bases would fight, and UIkit's `img {object-fit:
 * cover}` or `:focus {outline:none}` would silently change pages. So bare
 * element selectors are dropped from UIkit's output; everything addressed by
 * a class (.uk-h1, .uk-link, .uk-list, .uk-table…) or a uk-* attribute stays.
 * :root custom properties (UIkit's breakpoints) stay too. */
const ELEMENT_ONLY = /^(?:::?[\w-]+(?:\([^)]*\))?|\*|[a-z][a-z0-9]*|[a-z][a-z0-9]*(?:\[[^\]]+\])*(?:::?[\w-]+(?:\([^)]*\))?)*|[a-z][a-z0-9]*\s*[>+~ ]\s*[a-z][a-z0-9 >+~:()-]*)$/i;

export function isElementSelector(selector) {
  const s = selector.trim();
  if (s === ':root') return false;
  if (/[.#]/.test(s) || /\[(?:uk-|class|dir)/.test(s)) return false;
  return ELEMENT_ONLY.test(s) || /^[a-z0-9\s>+~:*()\-[\]="]+$/i.test(s);
}

const elementBaseOwnedByOpenfund = () => ({
  postcssPlugin: 'openfund-element-base',
  Rule(rule) {
    if (rule.parent?.type === 'atrule' && /keyframes/i.test(rule.parent.name)) return;
    const keep = rule.selectors.filter(sel => !isElementSelector(sel));
    if (keep.length === rule.selectors.length) return;
    if (keep.length) rule.selectors = keep;
    else rule.remove();
  },
  AtRuleExit(atRule) { if (atRule.nodes && atRule.nodes.length === 0 && !/layer|font-face/.test(atRule.name)) atRule.remove(); },
});
elementBaseOwnedByOpenfund.postcss = true;

/* ---------- build ---------- */

export async function buildCss() {
  const entry = path.join(app, 'src/styles/uikit/openfund.scss');
  const compiled = await sass.compileAsync(entry, {
    importers: [relativeImporter, uikitImporter],
    style: 'expanded',
    silenceDeprecations: ['import', 'global-builtin', 'mixed-decls', 'color-functions', 'slash-div'],
    quietDeps: true,
    logger: { warn() {}, debug() {} },
  });
  const scoped = await postcss([elementBaseOwnedByOpenfund()]).process(compiled.css, { from: undefined });
  const rtl = await postcss([rtlcss({ mode: 'combined', ltrPrefix: '[dir="ltr"]', rtlPrefix: '[dir="rtl"]', bothPrefix: '[dir]', processUrls: false })])
    .process(scoped.css, { from: undefined });
  const header = `/* GENERATED by apps/web-react/scripts/build-uikit.mjs from src/styles/uikit/openfund.scss
   on UIkit ${uikitVersion} (MIT, https://github.com/uikit/uikit). Do not edit by hand. */\n`;
  /* @charset is only valid as a file's first bytes, never inside a layer; the file is UTF-8 anyway */
  const body = rtl.css.replace(/@charset "UTF-8";\s*/g, '').trim();
  return `${header}@layer base, uikit;\n@layer uikit {\n${body}\n}\n`;
}

export async function outputs() {
  const css = await buildCss();
  /* Backstage serves files as they are (no bundler): ship it minified */
  const header = css.slice(0, css.indexOf('*/') + 3);
  const minified = header + (await transform(css, { loader: 'css', minify: true, legalComments: 'none' })).code;
  return new Map([
    [path.join(app, 'src/styles/uikit/uikit.css'), css],
    [path.join(repo, 'apps/backstage/operations/public/vendor/uikit.css'), minified],
  ]);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const check = process.argv.includes('--check');
  const stale = [];
  for (const [file, body] of await outputs()) {
    const current = existsSync(file) ? readFileSync(file, 'utf8') : null;
    if (current === body) continue;
    if (check) { stale.push(path.relative(repo, file)); continue; }
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, body);
    console.log(`wrote ${path.relative(repo, file)} (${(body.length / 1024).toFixed(1)} KiB)`);
  }
  if (stale.length) {
    console.error(`UIkit output is stale: ${stale.join(', ')}. Run \`npm --prefix apps/web-react run build:uikit\` and commit the result.`);
    process.exit(1);
  }
  if (check) console.log('UIkit output is current.');
}
