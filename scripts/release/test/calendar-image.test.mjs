/* Exercise the real Docker RUN conditional against legacy and incomplete
   verified payload shapes, without network, root writes or package installs. */
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
const docker = fs.readFileSync(new URL('../../../infra/image/Dockerfile', import.meta.url), 'utf8')
const command = docker.slice(docker.indexOf('RUN if [ -f apps/backend/forexfactory.js ]; then'), docker.indexOf('\nRUN npm ci')).replace(/^RUN /, '').replace(/\\\n/g, '')

test('image recipe accepts legacy payloads and requires complete source for the new scraper component', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'openfund-calendar-image-'))
  const log = path.join(dir, 'install.log'), bin = path.join(dir, 'bin')
  const put = name => { const file = path.join(dir, name); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, '') }
  try {
    fs.mkdirSync(bin)
    for (const name of ['apt-get', 'rm', 'python3']) fs.writeFileSync(path.join(bin, name), '#!/bin/sh\nprintf "%s\\n" "$0 $*" >> "$CALENDAR_INSTALL_LOG"\n', { mode: 0o700 })
    const run = () => spawnSync('/bin/sh', ['-c', command], { cwd: dir, env: { PATH: bin, CALENDAR_INSTALL_LOG: log }, encoding: 'utf8' })
    assert.equal(run().status, 0, 'old official payload has no scraper dependency')
    assert.equal(fs.existsSync(log), false)
    put('apps/backend/forexfactory.js')
    assert.notEqual(run().status, 0, 'declaring the component without its runner must fail')
    assert.equal(fs.existsSync(log), false)
    for (const file of ['scripts/calendar/forexfactory.py', 'scripts/calendar/requirements.txt', 'third_party/forexfactory-scraper/LICENSE']) put(file)
    assert.notEqual(run().status, 0, 'missing provenance must fail before installation')
    put('third_party/forexfactory-scraper/PROVENANCE.json')
    assert.equal(run().status, 0)
    assert.match(fs.readFileSync(log, 'utf8'), /python3 -m pip install .* -r scripts\/calendar\/requirements.txt/)
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
})
