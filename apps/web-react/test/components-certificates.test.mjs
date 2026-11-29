/* Behavior of public certificate verification: anyone can check a serial
 * and must get an honest answer. A network or rate-limit failure is never
 * reported as "not found" or "invalid". The backend is a fetch mock. */
import test, { afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { loadPage, cleanup, mockFetch, waitFor, type } from './support/dom.mjs'

const { mount } = await loadPage('../src/features/certificates/CertificateVerificationPage.tsx')
afterEach(cleanup)

const SERIAL = '0123456789abcdef0123456789abcdef'
const open = (locale = 'en', serial = '') => mount(`/${locale}/certificate-verification${serial ? `?serial=${serial}` : ''}`, '/:locale/certificate-verification')
const verdict = view => waitFor(() => {
  const box = view.container.querySelector('.of-cert-result')
  if (!box) throw Error('no verdict yet')
  return { status: box.getAttribute('data-status'), heading: box.querySelector('h2').textContent, box }
})

test('entering a serial asks the backend and shows a revoked certificate with its serial', async () => {
  const calls = mockFetch([['/certificates/verify', { body: { status: 'revoked', serial: SERIAL, revokedAt: '2026-11-01T00:00:00Z' } }]])
  const view = await open()
  const input = await waitFor(() => view.getByLabel('Certificate serial'))
  await type(input, SERIAL.toUpperCase())
  await view.click(view.getByRole('button', 'Verify certificate'))
  const result = await verdict(view)
  assert.equal(result.status, 'revoked'); assert.equal(result.heading, 'Revoked')
  const request = calls.find(c => c.url.includes('/certificates/verify'))
  assert.deepEqual(JSON.parse(request.init.body), { serial: SERIAL }, 'the serial is sent trimmed and lower-cased')
  assert.equal(request.init.method, 'POST')
  assert.match(result.box.textContent, new RegExp(SERIAL))
  assert.match(result.box.textContent, /Revoked on/)
})

test('a shared link with ?serial= verifies on arrival', async () => {
  mockFetch([['/certificates/verify', { status: 404, body: { status: 'not_found' } }]])
  const view = await open('en', SERIAL)
  const result = await verdict(view)
  assert.equal(result.status, 'not_found'); assert.equal(result.heading, 'Certificate not found')
})

test('a backend failure is "unavailable" with a retry, never "not found"', async () => {
  let answer = { status: 503, body: { error: 'down' } }
  mockFetch([['/certificates/verify', () => answer]])
  const view = await open('en', SERIAL)
  const failed = await verdict(view)
  assert.equal(failed.status, 'unavailable'); assert.equal(failed.heading, 'Verification unavailable')
  answer = { body: { status: 'not_found' } }
  await view.click(view.getByRole('button', 'Try again'))
  await waitFor(() => assert.equal(view.container.querySelector('.of-cert-result')?.getAttribute('data-status'), 'not_found'))
})

test('a rate limit says so plainly', async () => {
  mockFetch([['/certificates/verify', { status: 429, body: { error: 'rate_limited' } }]])
  const view = await open('en', SERIAL)
  const result = await verdict(view)
  assert.equal(result.status, 'unavailable')
  assert.match(result.box.textContent, /Too many attempts/)
})

test('a dropped connection is "unavailable" too', async () => {
  mockFetch([['/certificates/verify', () => new TypeError('network down')]])
  const view = await open('en', SERIAL)
  assert.equal((await verdict(view)).status, 'unavailable')
})

test('the Persian page is right-to-left and the serial field stays left-to-right', async () => {
  mockFetch([[/./, { status: 503, body: {} }]])
  const view = await open('fa')
  const input = await waitFor(() => view.getByLabel('شمارهٔ گواهی'))
  assert.equal(input.getAttribute('dir'), 'ltr')
  assert.equal(view.container.querySelector('.of-cert-verify').getAttribute('dir'), 'rtl')
  assert.equal(input.getAttribute('pattern'), '[a-fA-F0-9]{32}', 'only a 32-character hexadecimal serial is accepted')
})
