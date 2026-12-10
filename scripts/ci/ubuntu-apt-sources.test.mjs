/* scripts/ci/ubuntu-apt-sources.sh adds the Ubuntu archive only to a runner
   whose apt configuration has none, and leaves a configured runner alone. */
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const script = fileURLToPath(new URL('./ubuntu-apt-sources.sh', import.meta.url))
const runner = (files) => {
  const root = mkdtempSync(join(tmpdir(), 'apt-'))
  mkdirSync(join(root, 'etc/apt/sources.list.d'), { recursive: true })
  writeFileSync(join(root, 'etc/os-release'), 'NAME="Ubuntu"\nVERSION_CODENAME=resolute\n')
  for (const [name, text] of Object.entries(files)) writeFileSync(join(root, 'etc/apt', name), text)
  return root
}
const run = root => execFileSync('bash', [script], { env: { ...process.env, APT_ROOT: root }, encoding: 'utf8' })
const added = root => join(root, 'etc/apt/sources.list.d/openfund-ubuntu.sources')

test('a runner with only the Microsoft source gets the Ubuntu archive for its codename', () => {
  const root = runner({ 'sources.list.d/microsoft-prod.list': 'deb [arch=amd64] https://packages.microsoft.com/ubuntu/26.04/prod resolute main\n' })
  try {
    run(root)
    const text = readFileSync(added(root), 'utf8')
    assert.match(text, /URIs: http:\/\/archive\.ubuntu\.com\/ubuntu\nSuites: resolute resolute-updates resolute-backports\nComponents: main universe/)
    assert.match(text, /URIs: http:\/\/security\.ubuntu\.com\/ubuntu\nSuites: resolute-security/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

for (const [name, files] of [
  ['the Azure mirror list', { 'sources.list.d/ubuntu.sources': 'Types: deb\nURIs: mirror+file:/etc/apt/apt-mirrors.txt\nSuites: resolute\n' }],
  ['a classic sources.list', { 'sources.list': 'deb http://azure.archive.ubuntu.com/ubuntu/ resolute main universe\n' }],
]) test(`a runner with ${name} is left unchanged`, () => {
  const root = runner(files)
  try { run(root); assert.equal(existsSync(added(root)), false) } finally { rmSync(root, { recursive: true, force: true }) }
})
