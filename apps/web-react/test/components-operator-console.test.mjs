/* OPS NEW3 guard: Backstage is the only operator console. The public site
 * must not mount an operator route or call the admin API, because that needs
 * the Backstage service token in a browser and, once operators exist (FIX8),
 * a per-operator credential that only Backstage can obtain. */
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'

const root = fileURLToPath(new URL('../src/', import.meta.url))
const files = dir => readdirSync(dir).flatMap(name => {
  const path = join(dir, name)
  return statSync(path).isDirectory() ? files(path) : /\.(tsx?|jsx?)$/.test(name) ? [path] : []
})
const sources = files(root).map(path => ({ path, text: readFileSync(path, 'utf8') }))

test('no public route serves an operator console', () => {
  for (const file of ['main.tsx', 'cms/editorialRoutes.ts']) {
    const text = readFileSync(join(root, file), 'utf8')
    assert.doesNotMatch(text, /['"`]\/:locale\/operations\//, `${file} mounts an operations route`)
  }
})

test('no web source calls the admin API or sends operator headers', () => {
  const offenders = sources.filter(({ text }) =>
    /['"`]\/admin[/'"`?]/.test(text) || /x-admin-(?:actor|operator-token)/i.test(text))
  assert.deepEqual(offenders.map(({ path }) => path.slice(root.length)), [])
})
