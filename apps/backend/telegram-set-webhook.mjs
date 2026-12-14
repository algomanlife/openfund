#!/usr/bin/env node
/**
 * Owner-run: register (or inspect / remove) the Telegram webhook (ADR 0088).
 *
 *   npm run telegram:set-webhook -- --origin https://openfi.cloud
 *   npm run telegram:set-webhook -- --info
 *   npm run telegram:set-webhook -- --delete
 *
 * Reads TELEGRAM_BOT_TOKEN and TELEGRAM_WEBHOOK_SECRET from the environment.
 * The webhook is <origin>/telegram/webhook; Telegram sends the secret back in
 * X-Telegram-Bot-Api-Secret-Token. Prints no token or secret.
 */
import { telegramConfig, createTelegramApi } from './telegram.js'

const args = process.argv.slice(2)
const config = telegramConfig({ ...process.env, TELEGRAM_UPDATES_MODE: 'webhook' })
if (!config.configured) {
  console.error('TELEGRAM_BOT_TOKEN, TELEGRAM_BOT_USERNAME and TELEGRAM_WEBHOOK_SECRET must be set and valid.')
  process.exit(1)
}
const api = createTelegramApi({ token: config.token })
const report = (label, r) => {
  if (!r.ok) { console.error(`${label} failed: HTTP ${r.status} ${r.description || ''}`); process.exit(1) }
  console.log(`${label}: ok`)
}

if (args.includes('--info')) {
  const r = await api.call('getWebhookInfo')
  if (!r.ok) report('getWebhookInfo', r)
  const { url, pending_update_count, last_error_date, last_error_message } = r.result || {}
  console.log(JSON.stringify({ url, pending_update_count, last_error_date, last_error_message }, null, 2))
} else if (args.includes('--delete')) {
  report('deleteWebhook', await api.call('deleteWebhook', { drop_pending_updates: false }))
} else {
  const at = args.indexOf('--origin')
  const origin = at >= 0 ? args[at + 1] : ''
  let url
  try { url = new URL('/telegram/webhook', origin) } catch { url = null }
  if (!url || url.protocol !== 'https:') { console.error('Pass --origin https://<public host> (HTTPS required by Telegram).'); process.exit(1) }
  report(`setWebhook ${url.href}`, await api.call('setWebhook', {
    url: url.href, secret_token: config.secret, allowed_updates: ['message', 'my_chat_member'], max_connections: 10,
  }))
  report('setMyCommands', await api.call('setMyCommands', { commands: [
    { command: 'status', description: 'Account summary' },
    { command: 'stop', description: 'Turn notifications off' },
  ] }))
}
