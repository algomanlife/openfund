/** Server-rendered certificate image (ADR 0073): byte stability and parity with the web copy. */
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { PALETTES, CERTIFICATE_SIZE } from '../../../packages/openfund-certificates/paint.mjs'
import { certificateCopy } from '../../web-react/src/features/certificates/content.ts'
import { CERTIFICATE_IMAGE_COPY, renderCertificateImage, sha256Hex } from '../certificate-image.js'

const row = { serial: '0123456789abcdef0123456789abcdef', kind: 'purchase', holder: 'Synthetic Trader \u0622\u0632\u0645\u0627\u06cc\u0634', plan: 'Standard',
  amount: '25000.00', currency: 'USD', issued_at: '2026-11-28T10:00:00Z', status: 'valid' }
const options = { origin: 'https://example.test' }

test('identical inputs give identical bytes, in one process and across processes', async () => {
  const child = () => execFileSync(process.execPath, ['--input-type=module', '-e',
    `import { renderCertificateImage, sha256Hex } from ${JSON.stringify(new URL('../certificate-image.js', import.meta.url).href)}
     process.stdout.write(sha256Hex(await renderCertificateImage(${JSON.stringify(row)}, ${JSON.stringify(options)})))`],
  { encoding: 'utf8', cwd: fileURLToPath(new URL('..', import.meta.url)) })
  const first = await renderCertificateImage(row, options), second = await renderCertificateImage(row, options)
  assert.ok(first.equals(second))
  assert.equal(child(), sha256Hex(first)); assert.equal(child(), sha256Hex(first))
})

test('every kind renders a 2000x2000 PNG and every printed input changes the bytes', async () => {
  const hashes = new Set()
  for (const kind of Object.keys(PALETTES)) {
    const png = await renderCertificateImage({ ...row, kind }, options)
    assert.equal(png.subarray(1, 4).toString(), 'PNG')
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [CERTIFICATE_SIZE, CERTIFICATE_SIZE])
    hashes.add(sha256Hex(png))
  }
  const variants = [{ serial: 'f'.repeat(32) }, { holder: 'Other' }, { plan: 'One-phase' }, { amount: '25000.50' }, { issued_at: '2026-11-29T10:00:00Z' }]
  for (const change of variants) hashes.add(sha256Hex(await renderCertificateImage({ ...row, ...change }, options)))
  assert.equal(hashes.size, Object.keys(PALETTES).length + variants.length)
  /* a later revocation never changes the recorded image */
  assert.ok((await renderCertificateImage({ ...row, status: 'revoked' }, options)).equals(await renderCertificateImage(row, options)))
  await assert.rejects(renderCertificateImage({ ...row, kind: 'tournament' }, options), /certificate_kind_has_no_image/)
})

test('the printed copy equals the English web certificate', () => {
  for (const [key, value] of Object.entries(CERTIFICATE_IMAGE_COPY)) assert.equal(value, certificateCopy[key].en, key)
})
