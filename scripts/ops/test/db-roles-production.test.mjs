import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { tlsUrl, withCredentials, parseRenderBody } from '../db-roles-production.mjs'

/* OF-2026-11-12 production switch: connection strings are rebuilt, never logged */
const owner = 'postgresql://openfund_app:0wner%2Fpw@dpg-x.frankfurt-postgres.render.com/openfund'

test('the Directus connection keeps host and database and swaps only the credentials', () => {
  const next = new URL(withCredentials('postgresql://openfund_app:pw@dpg-x-a/openfund', 'openfund_directus', 'n3w/p@ss:w0rd'))
  assert.equal(next.hostname, 'dpg-x-a'); assert.equal(next.pathname, '/openfund')
  assert.equal(decodeURIComponent(next.username), 'openfund_directus')
  assert.equal(decodeURIComponent(next.password), 'n3w/p@ss:w0rd')
})

test('TLS is verified by default; encrypt-only is an explicit opt-in', () => {
  assert.equal(new URL(tlsUrl(owner, undefined)).searchParams.get('sslmode'), 'verify-full')
  const relaxed = new URL(tlsUrl(owner + '?sslmode=disable', 'encrypt-only'))
  assert.equal(relaxed.searchParams.get('sslmode'), 'require'); assert.equal(relaxed.searchParams.get('uselibpqcompat'), 'true')
})

test('every credential is masked before use, and the workflow gates apply behind an exact confirmation', () => {
  const src = fs.readFileSync(new URL('../db-roles-production.mjs', import.meta.url), 'utf8')
  assert.match(src, /::add-mask::/)
  assert.ok(src.indexOf('mask(password)') < src.indexOf("rolesScript('apply'"))
  assert.ok(!/console\.(log|error)\([^)]*(password|owner|previous|next)\b/i.test(src), 'no credential is logged')
  const wf = fs.readFileSync(new URL('../../../.github/workflows/db-roles-production.yml', import.meta.url), 'utf8')
  assert.match(wf, /environment: production/)
  assert.match(wf, /switch openfund-cms to openfund_directus/)
  assert.ok(!/run:.*\$\{\{\s*inputs\./.test(wf), 'inputs reach the shell only through env')
})

test('an empty Render response body (restart answers 202 with no body) is null, not a JSON error', () => {
  assert.equal(parseRenderBody(''), null)
  assert.equal(parseRenderBody('  \n'), null)
  assert.deepEqual(parseRenderBody('{"key":"DB_CONNECTION_STRING"}'), { key: 'DB_CONNECTION_STRING' })
  assert.throws(() => parseRenderBody('<html>'), SyntaxError)
})

test('apply refuses to start without a passing backup drill from the last 24 hours', async () => {
  const { checkBackupDrill } = await import('../db-roles-production.mjs')
  const now = Date.parse('2026-12-07T20:00:00Z')
  const sha = 'a'.repeat(64)
  assert.deepEqual(checkBackupDrill({ sha256: sha.toUpperCase(), at: '2026-12-07T18:00:00.000Z' }, now), { sha256: sha, drillAt: '2026-12-07T18:00:00.000Z' })
  assert.throws(() => checkBackupDrill({ sha256: '', at: '2026-12-07T18:00:00Z' }, now), /backup_drill_sha256/)
  assert.throws(() => checkBackupDrill({ sha256: 'abc', at: '2026-12-07T18:00:00Z' }, now), /backup_drill_sha256/)
  assert.throws(() => checkBackupDrill({ sha256: sha, at: '' }, now), /backup_drill_at/)
  assert.throws(() => checkBackupDrill({ sha256: sha, at: 'yesterday' }, now), /backup_drill_at/)
  assert.throws(() => checkBackupDrill({ sha256: sha, at: '2026-12-06T19:59:00Z' }, now), /older than 24 hours/)
  assert.throws(() => checkBackupDrill({ sha256: sha, at: '2026-12-07T21:00:00Z' }, now), /future/)
  const src = fs.readFileSync(new URL('../db-roles-production.mjs', import.meta.url), 'utf8')
  /* the drill check runs before anything reads credentials or changes production */
  assert.ok(src.indexOf('checkBackupDrill({ sha256: process.env') < src.indexOf("byName('postgres'"))
  const wf = fs.readFileSync(new URL('../../../.github/workflows/db-roles-production.yml', import.meta.url), 'utf8')
  assert.match(wf, /BACKUP_DRILL_SHA256: \$\{\{ inputs\.backup_drill_sha256 \}\}/)
})
