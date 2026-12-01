import test from 'node:test'
import assert from 'node:assert/strict'
import { createEmailSender } from '../email.js'
const env = { EMAIL_PROVIDER: 'resend', EMAIL_API_KEY: 'k'.repeat(24), EMAIL_FROM: 'Openfund <no-reply@example.test>', NODE_ENV: 'test' }
const message = { to: 'synthetic@example.test', subject: 'Synthetic verification', text: 'Synthetic fixture only' }
test('invalid recipients and missing/oversized template fields are refused before any provider call', async () => {
  const sender = createEmailSender(env, { fetchImpl() { assert.fail('invalid input reached a provider') } })
  for (const to of ['', 'not-an-address', 'a@b', 'a b@example.test', 'a@example.test\r\nBcc:x@example.test', 'a'.repeat(255) + '@example.test'])
    await assert.rejects(sender.send({ ...message, to }), /invalid_email/)
  for (const fields of [{ subject: null }, { subject: {} }, { subject: '' }, { subject: 'x\r\nBcc:' }, { subject: 'x'.repeat(201) }, { text: null }, { text: ' ' }, { text: 'x'.repeat(131073) }])
    await assert.rejects(sender.send({ ...message, ...fields }), /invalid_email_template/)
})
test('plain-text localized templates stay plain text and a valid provider ID means accepted, never delivered', async () => {
  const sender = createEmailSender(env, { fetchImpl: async (url, options) => {
    assert.equal(url, 'https://api.resend.com/emails')
    assert.equal(options.redirect, 'error')
    const body = JSON.parse(options.body)
    assert.equal(body.text, '<b>کد آزمایشی</b>')
    assert.equal(body.html, undefined)
    assert.deepEqual(body.to, [message.to])
    return Response.json({ id: 'synthetic-provider-id' })
  } })
  assert.deepEqual(await sender.send({ ...message, text: '<b>کد آزمایشی</b>' }), { id: 'synthetic-provider-id', status: 'accepted' })
  assert.deepEqual(sender.outbox, [])
})
test('empty or malformed successful provider responses cannot pretend to send', async () => {
  for (const body of [{}, { id: '' }, { id: 42 }]) {
    const sender = createEmailSender(env, { fetchImpl: async () => Response.json(body) })
    await assert.rejects(sender.send(message), /email_unavailable/)
  }
  const invalid = createEmailSender(env, { fetchImpl: async () => new Response('not JSON', { status: 200 }) })
  await assert.rejects(invalid.send(message), /email_unavailable/)
})
test('production rejects logging delivery and unavailable/denied providers remain explicit errors', async () => {
  const disabled = createEmailSender({ EMAIL_PROVIDER: 'log', NODE_ENV: 'production' })
  await assert.rejects(disabled.send(message), /email_not_configured/)
  for (const fetchImpl of [async () => { throw Error('offline') }, async () => new Response('', { status: 429 })]) {
    const sender = createEmailSender(env, { fetchImpl })
    await assert.rejects(sender.send(message), /email_unavailable|email_rejected/)
    assert.deepEqual(sender.outbox, [])
  }
})
