import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'

/* Every environment variable the backend reads is documented for operators
   (AGENTS.md, Render deployment rule 4; ADR 0068 TD-12). A variable read in
   code but missing from docs/deployment/ENVIRONMENT.md fails here. */
const dir = new URL('../', import.meta.url)
const docs = readFileSync(new URL('../../../docs/deployment/ENVIRONMENT.md', import.meta.url), 'utf8')

export function envReads(source) {
  const names = new Set()
  for (const m of source.matchAll(/process\.env\.([A-Z][A-Z0-9_]*)|process\.env\[['"]([A-Z][A-Z0-9_]*)['"]\]/g)) names.add(m[1] || m[2])
  return names
}

test('environment reads are found in both forms', () => {
  assert.deepEqual([...envReads("a = process.env.PORT; b = process.env['DATABASE_URL']; c = process.env.lower")], ['PORT', 'DATABASE_URL'])
})

test('every variable the backend reads is documented in ENVIRONMENT.md', () => {
  const read = new Set()
  for (const file of readdirSync(dir).filter(f => /\.(m?js)$/.test(f))) for (const name of envReads(readFileSync(new URL(file, dir), 'utf8'))) read.add(name)
  assert.ok(read.size > 30, `found ${read.size} variables`)
  const missing = [...read].filter(name => !new RegExp(`\\b${name}\\b`).test(docs))
  assert.deepEqual(missing, [], 'document these in docs/deployment/ENVIRONMENT.md')
})
