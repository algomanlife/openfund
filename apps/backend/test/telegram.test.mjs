/* Telegram notification channel (ADR 0088). Needs an isolated, migrated test
 * DATABASE_URL (the name must contain "test", "_ci" or "audit"). Every row is
 * synthetic and owned by users created here. The Bot API is a local fake:
 * nothing reaches api.telegram.org and no real token is used. */
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import express from 'express'
import pg from 'pg'
import {
  startTelegram, telegramConfig, telegramRoutes, relayTradingEvents, scanRiskWarnings, sendDue, handleUpdate, hashLinkCode,
  telegramNotificationAdapter, renderOpened, createTelegramApi, queueDailySummaries, TELEGRAM_PREFERENCES, retryDelaySeconds,
  NOTIFICATION_FORWARD, renderNotice, RELAY_SETTLE_MS, relayChainLinks, tradeMarkup, CAPTION_LIMIT,
} from '../telegram.js'
import { renderTradeImage, imageLocale, TRADE_IMAGE_WIDTH, TRADE_IMAGE_HEIGHT } from '../trade-image.js'
import { notify, NOTIFICATION_KINDS, registerNotificationAdapter } from '../notifications.js'
import { normalizeRules, challengeDay, ChallengeService } from '../evaluation.js'
import { Engine } from '../engine.js'
import { telegramOutboxHealth } from '../worker-health.js'

const runDb = /test|_ci|audit/.test(process.env.DATABASE_URL || '')
const skip = !runDb && 'needs an isolated test DATABASE_URL'
/* syntactically valid placeholders, not credentials */
const FAKE_ENV = { TELEGRAM_BOT_TOKEN: '123456:' + 'A'.repeat(35), TELEGRAM_BOT_USERNAME: 'openfund_test_bot', TELEGRAM_WEBHOOK_SECRET: 'w'.repeat(32) }
const config = telegramConfig(FAKE_ENV)
let pool, server, base, currentUser = null
const chatIds = new Set()

before(async () => {
  if (!runDb) return
  pool = new pg.Pool({ connectionString: process.env.DATABASE_URL })
  /* history before this suite is never relayed: the cursor starts at the tip */
  await pool.query(`DELETE FROM notification_relay_state WHERE relay='telegram_trading_events'`)
  await relayTradingEvents(pool, { settleMs: 0 })
  const app = express()
  app.use(express.json())
  const requireAuth = (req, res, next) => currentUser ? (req.user = { user_id: currentUser }, next()) : res.status(401).json({ error: 'unauthenticated' })
  app.use(telegramRoutes({ pool, requireAuth, config, log: { error() {} } }))
  app.use((err, req, res, next) => res.status(err.status || 500).json({ error: err.message })) // eslint-disable-line no-unused-vars
  server = app.listen(0)
  base = `http://127.0.0.1:${server.address().port}`
})
after(async () => {
  server?.close()
  await pool?.end()
})

const hex = n => crypto.randomBytes(n).toString('hex')
/* update ids unique per run, so a reused test database never dedupes a reply */
const U = crypto.randomInt(1, 2 ** 40)
const newChat = () => { let id; do { id = 10_000_000 + crypto.randomInt(1, 2 ** 30) } while (chatIds.has(id)); chatIds.add(id); return id }
async function user() {
  const { rows: [u] } = await pool.query(`INSERT INTO openfund_users (wallet_address) VALUES ($1) RETURNING id, wallet_address`, ['0x' + hex(20)])
  return u
}
async function link(userId, { locale = 'en', preferences = {} } = {}) {
  const chatId = newChat()
  await pool.query(`INSERT INTO telegram_links (user_id, chat_id, status, locale, preferences, linked_at) VALUES ($1,$2,'active',$3,$4,now())`,
    [userId, chatId, locale, JSON.stringify(preferences)])
  return chatId
}
async function freeAccount(userId, balance = '100000') {
  const { rows: [a] } = await pool.query(`INSERT INTO demo_accounts (user_id, account_type, balance, currency) VALUES ($1,'free_demo',$2,'USD') RETURNING *`, [userId, balance])
  return a
}
async function challengeAccount(userId, { size = 100000, dailyLossPct = 5, maxTotalLossPct = 10, controlled = false } = {}) {
  const { rows: [plan] } = await pool.query(`INSERT INTO challenge_plans (slug, name, configuration) VALUES ($1,'Telegram test plan',$2) RETURNING id`,
    [`tg-test-${hex(4)}`, JSON.stringify({ dailyLossPct, maxTotalLossPct, phases: 2, phase1TargetPct: 8 })])
  const { rows: [a] } = await pool.query(`INSERT INTO demo_accounts (user_id, account_type, balance, currency) VALUES ($1,'challenge',$2,'USD') RETURNING *`, [userId, size])
  const rules = { ...normalizeRules({ dailyLossPct, maxTotalLossPct, phases: 2, phase1TargetPct: 8 }), ...(controlled ? { controlledTest: true } : {}) }
  const { rows: [c] } = await pool.query(`INSERT INTO openfund_challenges (user_id, challenge_plan_id, status, account_size_usd, stage, rules_snapshot, demo_account_id, started_at)
    VALUES ($1,$2,'started',$3,1,$4,$5,now()) RETURNING *`, [userId, plan.id, size, JSON.stringify(rules), a.id])
  return { account: a, challenge: c }
}
async function equityDay(challengeId, { basis = 100000, equity }) {
  await pool.query(`INSERT INTO challenge_equity_days (challenge_id, day, day_start_balance, day_start_equity, basis, peak_equity, last_equity)
    VALUES ($1,$2,$3,$3,$3,$3,$4) ON CONFLICT (challenge_id, day) DO UPDATE SET last_equity=EXCLUDED.last_equity`, [challengeId, challengeDay(), basis, equity])
}
/* The integration server shares this database and runs the live engine: only fixture markets the
   feed never prices keep its SL/TP and liquidation passes away from these positions (#517). */
async function position(account, { market = 'XTGBTC/USD', side = 'long', qty = '0.5', entry = '60000', sl = null, tp = null } = {}) {
  const { rows: [o] } = await pool.query(`INSERT INTO trading_orders (account_id, user_id, market, side, order_type, margin, leverage, status, filled_price)
    VALUES ($1,$2,$3,$4,'market',3000,10,'filled',$5) RETURNING id`, [account.id, account.user_id, market, side, entry])
  const { rows: [p] } = await pool.query(`INSERT INTO trading_positions (order_id, account_id, user_id, market, side, quantity, entry_price, margin, leverage, sl_price, tp_price)
    VALUES ($1,$2,$3,$4,$5,$6,$7,3000,10,$8,$9) RETURNING *`, [o.id, account.id, account.user_id, market, side, qty, entry, sl, tp])
  return p
}
const event = (accountId, kind, detail, agoSeconds = 60) =>
  pool.query(`INSERT INTO trading_events (account_id, kind, detail, ts) VALUES ($1,$2,$3, now() - make_interval(secs => $4)) RETURNING id`,
    [accountId, kind, JSON.stringify(detail), agoSeconds]).then(r => r.rows[0].id)
const outbox = chatId => pool.query(`SELECT * FROM telegram_outbox WHERE chat_id=$1 ORDER BY id`, [chatId]).then(r => r.rows)
const api = (path, init = {}) => fetch(base + path, { ...init, headers: { 'content-type': 'application/json', ...(init.headers || {}) } })
  .then(async r => ({ status: r.status, body: await r.json() }))

/** A fake Bot API: answers from `script(chatId)` and records each call. */
function fakeApi(script = () => ({ ok: true })) {
  const calls = []
  return { calls, sendMessage: async (chatId, text) => { calls.push({ chatId, text }); return { status: 200, ...script(chatId, calls.length) } } }
}

test('configuration: the channel is off without a valid token, username and webhook secret', () => {
  assert.equal(telegramConfig({}).configured, false)
  assert.equal(telegramConfig({ ...FAKE_ENV, TELEGRAM_BOT_TOKEN: 'not-a-token' }).configured, false)
  assert.equal(telegramConfig({ ...FAKE_ENV, TELEGRAM_WEBHOOK_SECRET: '' }).configured, false, 'webhook mode needs the secret')
  assert.equal(telegramConfig({ ...FAKE_ENV, TELEGRAM_WEBHOOK_SECRET: '', TELEGRAM_UPDATES_MODE: 'polling' }).configured, true)
  assert.equal(config.configured, true)
  assert.equal(telegramConfig({ ...FAKE_ENV, TELEGRAM_BOT_USERNAME: '@openfund_test_bot' }).username, 'openfund_test_bot')
})

test('Bot API client never puts the token into a returned error', async () => {
  const token = FAKE_ENV.TELEGRAM_BOT_TOKEN
  const failing = createTelegramApi({ token, fetchImpl: async url => { throw new Error(`connect failed ${url}`) } })
  const r = await failing.sendMessage(1, 'x')
  assert.equal(r.ok, false)
  assert.ok(!r.description.includes(token) && !r.description.includes(token.split(':')[1]))
})

test('link flow: one-time code, hashed at rest, single use, binds a private chat', { skip }, async () => {
  const u = await user()
  currentUser = u.id
  const off = await api('/notifications/telegram')
  assert.equal(off.status, 200)
  assert.equal(off.body.status, 'none')
  assert.equal(off.body.available, true)
  assert.deepEqual(off.body.preferences, { ...TELEGRAM_PREFERENCES })

  const created = await api('/notifications/telegram/link', { method: 'POST', body: JSON.stringify({ locale: 'fa' }) })
  assert.equal(created.status, 200)
  const url = new URL(created.body.url)
  assert.equal(url.origin + url.pathname, 'https://t.me/openfund_test_bot')
  const code = url.searchParams.get('start')
  assert.match(code, /^[A-Za-z0-9_-]{22}$/)
  const { rows: [stored] } = await pool.query(`SELECT * FROM telegram_links WHERE user_id=$1`, [u.id])
  assert.equal(stored.link_code_hash, hashLinkCode(code))
  assert.ok(!JSON.stringify(stored).includes(code), 'the plain code is never stored')

  const chatId = newChat()
  const start = (updateId, text, type = 'private') => api('/telegram/webhook', { method: 'POST',
    headers: { 'x-telegram-bot-api-secret-token': FAKE_ENV.TELEGRAM_WEBHOOK_SECRET },
    body: JSON.stringify({ update_id: updateId, message: { chat: { id: chatId, type }, from: { language_code: 'en' }, text } }) })

  assert.equal((await api('/telegram/webhook', { method: 'POST', headers: { 'x-telegram-bot-api-secret-token': 'wrong' }, body: '{}' })).status, 401)
  assert.equal((await start(U + 1, `/start ${code}`, 'group')).status, 200)
  assert.equal((await pool.query(`SELECT status FROM telegram_links WHERE user_id=$1`, [u.id])).rows[0].status, 'pending', 'group chats are ignored')

  assert.equal((await start(U + 2, `/start ${code}`)).status, 200)
  const linked = (await api('/notifications/telegram')).body
  assert.equal(linked.status, 'active')
  assert.equal(linked.locale, 'fa')
  assert.equal(linked.linkExpiresAt, null)
  const [confirmation] = await outbox(chatId)
  assert.match(confirmation.body, /اعلان‌های تلگرام/, 'the confirmation follows the locale chosen on the site')

  /* replayed webhook delivery: no second reply; the used code no longer links */
  await start(U + 2, `/start ${code}`)
  assert.equal((await outbox(chatId)).length, 1)
  const other = newChat()
  await handleUpdate(pool, { update_id: U + 3, message: { chat: { id: other, type: 'private' }, from: { language_code: 'de' }, text: `/start ${code}` } })
  const [invalid] = await outbox(other)
  assert.match(invalid.body, /ungültig/, 'an unknown chat is answered in its Telegram language')
  assert.equal((await pool.query(`SELECT chat_id FROM telegram_links WHERE user_id=$1`, [u.id])).rows[0].chat_id, String(chatId))
})

test('an expired code does not link', { skip }, async () => {
  const u = await user()
  const code = crypto.randomBytes(16).toString('base64url')
  await pool.query(`INSERT INTO telegram_links (user_id, link_code_hash, link_code_expires_at) VALUES ($1,$2, now() - interval '1 second')`, [u.id, hashLinkCode(code)])
  const chatId = newChat()
  assert.equal(await handleUpdate(pool, { update_id: U + 10, message: { chat: { id: chatId, type: 'private' }, text: `/start ${code}` } }), 'invalid_code')
  assert.equal((await pool.query(`SELECT status FROM telegram_links WHERE user_id=$1`, [u.id])).rows[0].status, 'pending')
})

test('preferences, locale and unlink through the session API', { skip }, async () => {
  const u = await user()
  currentUser = u.id
  assert.equal((await api('/notifications/telegram', { method: 'PATCH', body: JSON.stringify({ preferences: { opened: false } }) })).status, 404)
  const chatId = await link(u.id)
  assert.equal((await api('/notifications/telegram', { method: 'PATCH', body: JSON.stringify({ preferences: { unknown: true } }) })).status, 400)
  assert.equal((await api('/notifications/telegram', { method: 'PATCH', body: JSON.stringify({ preferences: { opened: 'no' } }) })).status, 400)
  assert.equal((await api('/notifications/telegram', { method: 'PATCH', body: JSON.stringify({ locale: 'xx' }) })).status, 400)
  const patched = await api('/notifications/telegram', { method: 'PATCH', body: JSON.stringify({ locale: 'ru', preferences: { opened: false, daily_summary: true } }) })
  assert.equal(patched.status, 200)
  assert.equal(patched.body.locale, 'ru')
  assert.equal(patched.body.preferences.opened, false)
  assert.equal(patched.body.preferences.daily_summary, true)
  assert.equal(patched.body.preferences.sl, true)
  await pool.query(`INSERT INTO telegram_outbox (user_id, chat_id, kind, body) VALUES ($1,$2,'opened','x')`, [u.id, chatId])
  const removed = await api('/notifications/telegram', { method: 'DELETE' })
  assert.equal(removed.body.status, 'unlinked')
  assert.deepEqual((await outbox(chatId)).map(r => r.status), ['dropped'], 'queued messages are dropped on unlink')
  currentUser = null
  assert.equal((await api('/notifications/telegram')).status, 401)
})

test('relay: committed fills and closes become trade messages with key details and account summary', { skip }, async () => {
  const u = await user()
  const chatId = await link(u.id)
  const account = await freeAccount(u.id)
  const p = await position(account, { market: 'XTGBTC/USD', side: 'long', qty: '0.5', entry: '60000', sl: '59000', tp: '63000' })
  await event(account.id, 'order_filled', { position: p.id, market: p.market, entry: '60000', qty: '0.5' })
  await pool.query(`UPDATE trading_positions SET status='closed', exit_price=63000, exit_reason='tp', realized_pnl=1490 WHERE id=$1`, [p.id])
  await pool.query(`INSERT INTO trading_ledger (account_id, user_id, event, position_id, amount, balance_after, meta) VALUES ($1,$2,'close',$3,1490,101490,$4)`,
    [account.id, u.id, p.id, JSON.stringify({ equity: '101490.00' })])
  await event(account.id, 'position_closed', { position: p.id, market: p.market, reason: 'tp', entry: '60000', exit: '63000', net: '1490' })
  /* a fresh event is left for the next pass (commit-order safety) */
  const recent = await position(account, { market: 'XTGETH/USD' })
  await event(account.id, 'order_filled', { position: recent.id }, 0)

  await relayTradingEvents(pool)
  const rows = await outbox(chatId)
  assert.deepEqual(rows.map(r => r.kind), ['opened', 'tp'])
  const [opened, closed] = rows.map(r => r.body)
  for (const fact of ['Position opened', 'XTGBTC/USD', 'Long', '0.5', '60,000', '10×', '59,000', '63,000']) assert.ok(opened.includes(fact), fact)
  for (const fact of ['Take profit hit', 'Exit: 63,000', '+1,490.00 USD', 'Balance: 101,490.00 USD', 'Equity: 101,490.00 USD']) assert.ok(closed.includes(fact), fact)
  for (const body of [opened, closed]) {
    assert.ok(!body.includes(u.wallet_address) && !body.includes(account.id), 'no wallet or full account id')
    assert.ok(body.includes(`#${account.id.replace(/-/g, '').slice(-4)}`))
  }
  await relayTradingEvents(pool)
  assert.equal((await outbox(chatId)).length, 2, 'a second pass does not repeat')
  await relayTradingEvents(pool, { settleMs: 0 })
  assert.equal((await outbox(chatId)).length, 3, 'the settled event follows')
})

test('relay: preferences, unlinked users and controlled-test challenges are skipped; SL is its own category', { skip }, async () => {
  const quiet = await user()
  const quietChat = await link(quiet.id, { preferences: { opened: false } })
  const a = await freeAccount(quiet.id)
  const p = await position(a, { side: 'short' })
  await event(a.id, 'order_filled', { position: p.id })
  await event(a.id, 'position_closed', { position: p.id, reason: 'sl', exit: '61000', net: '-510' })

  const nobody = await user()
  const b = await freeAccount(nobody.id)
  const q = await position(b)
  await event(b.id, 'order_filled', { position: q.id })

  const tester = await user()
  const testerChat = await link(tester.id)
  const { account: controlled } = await challengeAccount(tester.id, { controlled: true })
  const r = await position(controlled)
  await event(controlled.id, 'order_filled', { position: r.id })

  await relayTradingEvents(pool, { settleMs: 0 })
  const rows = await outbox(quietChat)
  assert.deepEqual(rows.map(x => x.kind), ['sl'])
  assert.match(rows[0].body, /Stop loss hit/)
  assert.match(rows[0].body, /Short/)
  assert.match(rows[0].body, /-510\.00 USD/)
  assert.equal((await pool.query(`SELECT count(*)::int AS n FROM telegram_outbox WHERE user_id=$1`, [nobody.id])).rows[0].n, 0)
  assert.equal((await outbox(testerChat)).length, 0)
})

test('near fail: 70% and 90% of the daily and maximum loss limits warn once per level, re-arm after recovery', { skip }, async () => {
  const u = await user()
  const chatId = await link(u.id, { locale: 'fa' })
  const { challenge } = await challengeAccount(u.id, { size: 100000, dailyLossPct: 5, maxTotalLossPct: 10 })
  const warnings = async () => (await outbox(chatId)).filter(r => r.kind === 'near_fail')

  await equityDay(challenge.id, { equity: 96500 }) /* daily 70%, max 35% */
  await scanRiskWarnings(pool)
  let w = await warnings()
  assert.equal(w.length, 1)
  assert.match(w[0].body, /هشدار ضرر روزانه/)
  assert.match(w[0].body, /۷۰/)
  await scanRiskWarnings(pool)
  assert.equal((await warnings()).length, 1, 'the same level is not repeated')

  await equityDay(challenge.id, { equity: 95400 }) /* daily 92% */
  await scanRiskWarnings(pool)
  assert.equal((await warnings()).length, 2)

  await equityDay(challenge.id, { equity: 99000 }) /* recovered below 50% */
  await scanRiskWarnings(pool)
  await equityDay(challenge.id, { equity: 96400 })
  await scanRiskWarnings(pool)
  assert.equal((await warnings()).length, 3, 'a recovery re-arms the warning')

  /* maximum loss: the day basis moves down with the account, so only the maximum limit is near */
  await pool.query(`UPDATE challenge_equity_days SET basis=92000, last_equity=92000 WHERE challenge_id=$1`, [challenge.id])
  await scanRiskWarnings(pool)
  w = await warnings()
  assert.equal(w.length, 4)
  assert.match(w[3].body, /هشدار ضرر کل/)
  assert.match(w[3].body, /۹۰٬۰۰۰٫۰۰/, 'the breach level of record (static: 90% of the starting balance)')

  await pool.query(`UPDATE telegram_links SET preferences='{"near_fail": false}' WHERE user_id=$1`, [u.id])
  await pool.query(`UPDATE challenge_equity_days SET basis=100000, last_equity=95100 WHERE challenge_id=$1`, [challenge.id])
  await pool.query(`DELETE FROM telegram_risk_alerts WHERE challenge_id=$1`, [challenge.id])
  await scanRiskWarnings(pool)
  assert.equal((await warnings()).length, 4, 'the near-fail preference turns warnings off')
})

test('sender: delivers once per chat per pass, honours 429, backs off on 5xx and stops a blocked chat', { skip }, async () => {
  const ok = await user(), limited = await user(), broken = await user(), blocked = await user()
  const chats = { ok: await link(ok.id), limited: await link(limited.id), broken: await link(broken.id), blocked: await link(blocked.id) }
  for (const [name, chat] of Object.entries(chats)) {
    const userId = { ok, limited, broken, blocked }[name].id
    await pool.query(`INSERT INTO telegram_outbox (user_id, chat_id, kind, body) VALUES ($1,$2,'opened','first'),($1,$2,'opened','second')`, [userId, chat])
  }
  const mine = new Set(Object.values(chats).map(Number))
  const fake = fakeApi(chatId => chatId === chats.limited ? { ok: false, status: 429, retryAfter: 7 }
    : chatId === chats.broken ? { ok: false, status: 502 }
    : chatId === chats.blocked ? { ok: false, status: 403, description: 'Forbidden: bot was blocked by the user' } : { ok: true })
  /* other suites' rows are not ours: only count calls to this test's chats */
  const logged = []
  await sendDue(pool, fake, { batch: 1000, log: { error: line => logged.push(line) } })
  const ours = fake.calls.filter(c => mine.has(c.chatId))
  for (const chat of [chats.limited, chats.broken, chats.blocked]) {
    const [row] = await outbox(chat)
    assert.ok(logged.some(line => line.includes(`outbox=${row.id} `) && line.includes('attempt=1')), `failure of outbox ${row.id} is logged`)
  }
  assert.ok(logged.some(line => line.includes('http_429')) && logged.some(line => line.includes('http_502')) && logged.some(line => line.includes('http_403')))
  assert.equal(ours.length, 4, 'one message per chat per pass')
  assert.ok(ours.every(c => c.text === 'first'), 'oldest first')

  const state = async chat => (await outbox(chat)).map(r => `${r.status}:${r.attempts}`)
  assert.deepEqual(await state(chats.ok), ['sent:1', 'pending:0'])
  assert.deepEqual(await state(chats.limited), ['pending:1', 'pending:0'])
  const [limitedRow] = await outbox(chats.limited)
  assert.ok(new Date(limitedRow.next_attempt_at) > new Date(Date.now() + 5000), 'retry_after is honoured')
  assert.deepEqual(await state(chats.broken), ['pending:1', 'pending:0'])
  assert.equal((await outbox(chats.broken))[0].last_error, 'http_502')
  const delay = (new Date((await outbox(chats.broken))[0].next_attempt_at) - Date.now()) / 1000
  assert.ok(delay > 0 && delay < 1.6, `a first 5xx is retried after about a second (${delay.toFixed(2)} s)`)
  assert.deepEqual(await state(chats.blocked), ['dropped:1', 'dropped:0'])
  const { rows: [b] } = await pool.query(`SELECT status, chat_id FROM telegram_links WHERE user_id=$1`, [blocked.id])
  assert.deepEqual(b, { status: 'blocked', chat_id: null })

  /* per-chat pacing: the second message waits at least a second after the first */
  fake.calls.length = 0
  await sendDue(pool, fake, { batch: 1000 })
  assert.equal(fake.calls.filter(c => c.chatId === chats.ok).length, 0)
  await pool.query(`UPDATE telegram_outbox SET sent_at = now() - interval '2 seconds' WHERE chat_id=$1 AND status='sent'`, [chats.ok])
  await sendDue(pool, fake, { batch: 1000 })
  assert.deepEqual(fake.calls.filter(c => c.chatId === chats.ok).map(c => c.text), ['second'])

  /* a retry exhausted after eight attempts fails for good */
  await pool.query(`UPDATE telegram_outbox SET attempts=7, next_attempt_at=now() WHERE chat_id=$1 AND status='pending'`, [chats.broken])
  await sendDue(pool, fake, { batch: 1000 })
  assert.equal((await outbox(chats.broken))[0].status, 'failed')
})

test('sender: a row is claimed when its turn comes, and a lost claim writes no result', { skip }, async () => {
  const a = await user(), b = await user()
  const first = await link(a.id), second = await link(b.id)
  for (const [u, chat] of [[a, first], [b, second]]) await pool.query(`INSERT INTO telegram_outbox (user_id, chat_id, kind, body) VALUES ($1,$2,'opened','x')`, [u.id, chat])
  const seen = {}
  const fake = fakeApi(() => ({ ok: true }))
  const send = fake.sendMessage
  fake.sendMessage = async (chatId, ...rest) => {
    if (Number(chatId) === Number(first)) {
      seen.other = (await outbox(second))[0].status
      /* the lease ran out and another worker took the row */
      await pool.query(`UPDATE telegram_outbox SET attempts=attempts+1 WHERE chat_id=$1`, [first])
      return { ok: false, status: 502 }
    }
    return send(chatId, ...rest)
  }
  await sendDue(pool, fake, { batch: 1000, log: { error() {} } })
  assert.equal(seen.other, 'pending', 'the next row is not claimed while this one is sent')
  const [lost] = await outbox(first)
  assert.deepEqual([lost.status, lost.attempts], ['sending', 2], 'the other worker owns the row')
  assert.equal((await outbox(second))[0].status, 'sent')
  await pool.query('DELETE FROM telegram_outbox WHERE chat_id=$1', [first])
})

test('retry delay: one second after a first failure, then exponential up to 15 minutes', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(retryDelaySeconds), [1, 5, 10, 20, 40])
  assert.equal(retryDelaySeconds(30), 900)
})

/** A fetch whose first call fails like a dropped connection, with the token in the message. */
function flakyFetch(token) {
  let calls = 0
  const fetchImpl = async url => {
    calls++
    if (calls === 1) throw Object.assign(new Error(`read ECONNRESET ${url} bot${token}`), { code: 'ECONNRESET' })
    return { ok: true, status: 200, json: async () => ({ ok: true, result: { message_id: calls } }) }
  }
  return { fetchImpl, calls: () => calls }
}

test('sender: a first network failure is logged without the token and retried within about a second', { skip }, async () => {
  const token = FAKE_ENV.TELEGRAM_BOT_TOKEN
  const u = await user()
  const chatId = await link(u.id)
  await pool.query(`INSERT INTO telegram_outbox (user_id, chat_id, kind, body) VALUES ($1,$2,'reply','hello')`, [u.id, chatId])
  const flaky = flakyFetch(token)
  const client = createTelegramApi({ token, fetchImpl: flaky.fetchImpl })
  const logged = []
  const log = { error: line => logged.push(line) }
  const started = Date.now()
  await sendDue(pool, client, { chatId, log })
  let [row] = await outbox(chatId)
  assert.equal(row.status, 'pending')
  assert.equal(row.attempts, 1)
  assert.equal(row.last_error, 'network:ECONNRESET')
  assert.equal(row.last_failure, 'network:ECONNRESET')
  const delay = (new Date(row.next_attempt_at) - Date.now()) / 1000
  assert.ok(delay > 0 && delay < 1.6, `retried after about a second, not five (${delay.toFixed(2)} s)`)
  assert.equal(logged.length, 1)
  assert.match(logged[0], /^\[telegram\] send failed method=sendMessage outbox=\d+ kind=reply attempt=1 network:ECONNRESET$/)
  assert.ok(logged.every(line => !line.includes(token) && !line.includes(token.split(':')[1])), 'no token in the log')

  /* the sender's next passes deliver it once due */
  while (Date.now() - started < 3000 && row.status !== 'sent') {
    await new Promise(done => setTimeout(done, 200))
    await sendDue(pool, client, { chatId, log });
    [row] = await outbox(chatId)
  }
  assert.equal(row.status, 'sent')
  assert.equal(row.attempts, 2)
  assert.ok(Date.now() - started < 2500, `delivered within about a second of the failure (${Date.now() - started} ms)`)
  assert.equal(row.last_error, null, 'success clears last_error')
  assert.equal(row.last_failure, 'network:ECONNRESET', 'last_failure survives the success')
  assert.ok(row.last_failure_at)
  assert.equal(flaky.calls(), 2)
})

test('webhook: a reply is sent straight away instead of waiting for the sender pass', { skip }, async () => {
  const fake = fakeApi()
  const app = express()
  app.use(express.json())
  app.use(telegramRoutes({ pool, requireAuth: (req, res, next) => next(), config, api: fake, log: { error() {} } }))
  const local = app.listen(0)
  try {
    const chatId = newChat()
    const res = await fetch(`http://127.0.0.1:${local.address().port}/telegram/webhook`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-telegram-bot-api-secret-token': config.secret },
      body: JSON.stringify({ update_id: U + 900, message: { message_id: 1, date: Math.floor(Date.now() / 1000), text: '/help', chat: { id: chatId, type: 'private' }, from: { language_code: 'en' } } }),
    })
    assert.equal(res.status, 200)
    const started = Date.now()
    while (Date.now() - started < 2000 && !fake.calls.some(c => c.chatId === chatId)) await new Promise(done => setTimeout(done, 20))
    assert.equal(fake.calls.filter(c => c.chatId === chatId).length, 1, 'sent without a sender pass')
    let rows = await outbox(chatId)
    for (let i = 0; i < 50 && rows[0]?.status !== 'sent'; i++) { await new Promise(done => setTimeout(done, 20)); rows = await outbox(chatId) }
    assert.deepEqual(rows.map(r => `${r.kind}:${r.status}:${r.attempts}`), ['reply:sent:1'])
    /* a later sender pass does not send it again */
    await sendDue(pool, fake, { chatId })
    assert.equal(fake.calls.filter(c => c.chatId === chatId).length, 1)
  } finally { local.close() }
})

test('bot commands: /status summarises accounts, /stop and a kicked bot end delivery', { skip }, async () => {
  const u = await user()
  const chatId = await link(u.id)
  const { challenge } = await challengeAccount(u.id)
  await equityDay(challenge.id, { equity: 98000 })
  await freeAccount(u.id, '50000')
  assert.equal(await handleUpdate(pool, { update_id: U + 100, message: { chat: { id: chatId, type: 'private' }, text: '/status' } }), 'status')
  const [status] = await outbox(chatId)
  assert.match(status.body, /Account summary/)
  assert.match(status.body, /Challenge · \$100,000 · Phase 1/)
  assert.match(status.body, /Daily loss left: 3,000\.00 USD/)
  assert.match(status.body, /Maximum loss left: 8,000\.00 USD/)
  assert.match(status.body, /Free trial/)

  assert.equal(await handleUpdate(pool, { update_id: U + 101, message: { chat: { id: chatId, type: 'private' }, text: '/stop' } }), 'stopped')
  assert.equal((await pool.query(`SELECT status FROM telegram_links WHERE user_id=$1`, [u.id])).rows[0].status, 'unlinked')
  assert.equal(await handleUpdate(pool, { update_id: U + 102, message: { chat: { id: chatId, type: 'private' }, text: '/status' } }), 'not_linked')

  const v = await user()
  const vChat = await link(v.id)
  assert.equal(await handleUpdate(pool, { update_id: U + 103, my_chat_member: { chat: { id: vChat, type: 'private' }, new_chat_member: { status: 'kicked' } } }), 'blocked')
  assert.equal((await pool.query(`SELECT status FROM telegram_links WHERE user_id=$1`, [v.id])).rows[0].status, 'blocked')
})

test('every in-app notification kind has a Telegram preference group and message in every locale', () => {
  assert.deepEqual(Object.keys(NOTIFICATION_FORWARD).sort(), [...NOTIFICATION_KINDS].sort())
  for (const spec of Object.values(NOTIFICATION_FORWARD)) {
    assert.ok(spec.pref in TELEGRAM_PREFERENCES, spec.pref)
    assert.equal(TELEGRAM_PREFERENCES[spec.pref], true, 'new groups default on')
    for (const locale of ['fa', 'en', 'ar', 'ru', 'zh-CN', 'es', 'fr', 'de']) {
      const body = renderNotice(locale, spec, { amountUsd: '250', reference: 'SUP-1A2B' })
      assert.ok(!/\{\w+\}/.test(body) && !body.includes('undefined'), `${locale} ${spec.key}`)
    }
  }
  assert.equal(RELAY_SETTLE_MS, 3_000)
})

test('in-app notifications reach Telegram inside the notification transaction, by preference group', { skip }, async () => {
  const u = await user()
  const chatId = await link(u.id, { locale: 'ar' })
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await notify(client, { userId: u.id, kind: 'challenge_passed', dedupeKey: `tg-test:${hex(6)}`, adapters: [telegramNotificationAdapter] })
    await client.query('ROLLBACK')
    assert.equal((await outbox(chatId)).length, 0, 'a rolled-back notification queues nothing')
    await client.query('BEGIN')
    await notify(client, { userId: u.id, kind: 'challenge_failed', dedupeKey: `tg-test:${hex(6)}`, adapters: [telegramNotificationAdapter] })
    await notify(client, { userId: u.id, kind: 'support_reply', payload: { reference: 'SUP-77AA', subject: '<private subject>' }, dedupeKey: `tg-test:${hex(6)}`, adapters: [telegramNotificationAdapter] })
    await client.query('COMMIT')
  } finally { client.release() }
  const rows = await outbox(chatId)
  assert.deepEqual(rows.map(r => r.kind), ['challenge', 'support'])
  assert.match(rows[0].body, /انتهى تحديك/)
  assert.match(rows[1].body, /SUP-77AA/)
  assert.ok(!rows[1].body.includes('private subject'), 'user-written text is not forwarded')

  /* a registered default adapter reaches callers that pass no adapters (payouts, tournaments …) */
  registerNotificationAdapter(telegramNotificationAdapter)
  const v = await user()
  const vChat = await link(v.id, { locale: 'fa', preferences: { tournaments: false } })
  await notify(pool, { userId: v.id, kind: 'payout_paid', payload: { amountUsd: '1250.5', note: 'private note' }, dedupeKey: `tg-test:${hex(6)}` })
  await notify(pool, { userId: v.id, kind: 'tournament_started', dedupeKey: `tg-test:${hex(6)}` })
  const vRows = await outbox(vChat)
  assert.deepEqual(vRows.map(r => r.kind), ['payouts'], 'a group turned off is not sent')
  assert.match(vRows[0].body, /برداشت ۱٬۲۵۰٫۵۰ USD شما پرداخت شد/)
  assert.ok(!vRows[0].body.includes('private note'))
})

/** Deterministic market feed with the MarketData surface the engine uses. */
class FakeMarket {
  constructor() { this.prices = new Map() }
  set(symbol, price) { this.prices.set(symbol, String(price)) }
  marketMeta(symbol) { return symbol === 'XSOL/USD' ? { symbol, group: 'crypto', base: 'SOL', quote: 'USD', maxLeverage: 100, isOpen: true } : null }
  mark(symbol) { const p = this.prices.get(symbol); return p == null ? null : { mark: p, at: Date.now(), injected: true } }
  tradeable(symbol) {
    const meta = this.marketMeta(symbol), m = this.mark(symbol)
    if (!meta) return { ok: false, reason: 'unknown_market' }
    return m ? { ok: true, meta, mark: m.mark } : { ok: false, reason: 'stale_price' }
  }
}
async function engineChallenge(userId, size = 5000) {
  const configuration = { accountSizesUsd: [size], phases: 2, phase1TargetPct: 8, phase2TargetPct: 5, dailyLossPct: 5, maxTotalLossPct: 10,
    drawdownMode: 'static', minTradingDays: 4, referenceLeverageX: 10, timeLimitDays: null }
  const { rows: [plan] } = await pool.query(`INSERT INTO challenge_plans (slug, name, configuration) VALUES ($1,'Telegram engine plan',$2) RETURNING id`,
    [`tg-engine-${hex(4)}`, JSON.stringify(configuration)])
  const { rows: [ch] } = await pool.query(`INSERT INTO openfund_challenges (user_id, challenge_plan_id, status, account_size_usd) VALUES ($1,$2,'created',$3) RETURNING *`, [userId, plan.id, size])
  const svc = new ChallengeService(pool), c = await pool.connect()
  try {
    await c.query('BEGIN'); await svc.provisionTx(c, { ...ch, plan_configuration: configuration }); await svc.startTx(c, ch); await c.query('COMMIT')
  } catch (e) { await c.query('ROLLBACK'); throw e } finally { c.release() }
  return (await pool.query(`SELECT demo_account_id FROM openfund_challenges WHERE id=$1`, [ch.id])).rows[0].demo_account_id
}

test('engine: an SL/TP change becomes a message with the committed levels; /status and /positions show the terminal state', { skip }, async () => {
  const md = new FakeMarket(), engine = new Engine(pool, md)
  const u = await user()
  const chatId = await link(u.id)
  const accountId = await engineChallenge(u.id)
  md.set('XSOL/USD', 100)
  const r = await engine.submitOrder(u.id, { order_type: 'market', market: 'XSOL/USD', side: 'long', margin: '1000', leverage: 5 }, crypto.randomUUID(), accountId)
  assert.equal(r.ok, true)
  const { rows: [p] } = await pool.query(`SELECT * FROM trading_positions WHERE account_id=$1 AND status='open'`, [accountId])
  await engine.updateProtection(u.id, p.id, { sl: '95', tp: '120' }, accountId)
  await relayTradingEvents(pool, { settleMs: 0 })
  const rows = await outbox(chatId)
  assert.deepEqual(rows.map(x => x.kind), ['opened', 'protection'])
  for (const fact of ['Stop loss / take profit updated', 'XSOL/USD', 'Long', 'Stop loss: 95', 'Take profit: 120', 'Entry: 100']) assert.ok(rows[1].body.includes(fact), fact)

  /* a disabled group stays quiet */
  await pool.query(`UPDATE telegram_links SET preferences = preferences || '{"protection":false}' WHERE user_id=$1`, [u.id])
  await engine.updateProtection(u.id, p.id, { sl: '96', tp: '120' }, accountId)
  await relayTradingEvents(pool, { settleMs: 0 })
  assert.equal((await outbox(chatId)).length, 2)

  md.set('XSOL/USD', 110)
  const dashboard = (userId, id) => engine.state(userId, id)
  const state = await engine.state(u.id, accountId)
  assert.equal(await handleUpdate(pool, { update_id: U + 300, message: { chat: { id: chatId, type: 'private' }, text: '/status' } }, { dashboard }), 'status')
  assert.equal(await handleUpdate(pool, { update_id: U + 301, message: { chat: { id: chatId, type: 'private' }, text: '/positions' } }, { dashboard }), 'positions')
  const [status, positions] = (await outbox(chatId)).slice(2).map(x => x.body)
  const usd = v => `${Number(v).toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD`
  for (const fact of [`Balance: ${usd(state.account.balance)}`, `Equity: ${usd(state.account.equity)}`, 'Floating PnL: +500.00 USD', 'Open positions: 1',
    'Trading days: 1 / 4', 'Status: Active', 'Profit target:', 'Daily loss used:', 'Maximum loss used:', 'Prices as of']) assert.ok(status.includes(fact), fact)
  for (const fact of ['XSOL/USD', 'Long', 'Entry 100', 'Stop loss 96', 'Take profit 120', 'Floating PnL: +500.00 USD']) assert.ok(positions.includes(fact), fact)

  /* a failing state source falls back to the stored summary rather than failing the reply */
  assert.equal(await handleUpdate(pool, { update_id: U + 302, message: { chat: { id: chatId, type: 'private' }, text: '/status' } },
    { dashboard: async () => { throw new Error('boom') } }), 'status')
  assert.match((await outbox(chatId)).at(-1).body, /Balance:/)
})

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const ORIGIN = 'https://openfund.example'
/** A fake Bot API with photos and edits; message ids count up from 500. */
function cardApi({ photo = () => ({ ok: true }) } = {}) {
  const calls = []
  let next = 500
  const ok = extra => ({ status: 200, ok: true, result: { message_id: next++ }, ...extra })
  return { calls,
    sendMessage: async (chatId, text, markup) => { calls.push({ method: 'sendMessage', chatId, text, markup }); return ok() },
    sendPhoto: async (chatId, png, caption, markup) => { calls.push({ method: 'sendPhoto', chatId, png, caption, markup }); const r = photo(); return r.ok ? ok() : { ok: false, ...r } },
    editMarkup: async (chatId, messageId, markup) => { calls.push({ method: 'editMarkup', chatId, messageId, markup }); return { status: 200, ok: true, result: true } } }
}

test('trade image: a PNG card in every locale, English for Chinese (no CJK face is allowed)', async () => {
  const trade = { kind: 'opened', account: 'Challenge · $10,000 · Phase 1 · #9c1e', market: 'BTC/USD', side: 'long', leverage: 10,
    quantity: '0.15', entry: '96432.5', margin: '1446.49', sl: '94000', tp: null, at: '2026-12-16T15:04:00Z' }
  for (const locale of ['fa', 'en', 'ar', 'ru', 'zh-CN', 'es', 'fr', 'de']) {
    const png = await renderTradeImage({ ...trade, locale })
    assert.ok(png.subarray(0, 8).equals(PNG), locale)
    assert.equal(png.readUInt32BE(16), TRADE_IMAGE_WIDTH)
    assert.equal(png.readUInt32BE(20), TRADE_IMAGE_HEIGHT)
  }
  assert.equal(imageLocale('zh-CN'), 'en')
  assert.equal(imageLocale('fa'), 'fa')
})

test('Bot API sendPhoto uploads multipart with caption and buttons and never returns the token', async () => {
  const token = FAKE_ENV.TELEGRAM_BOT_TOKEN
  let seen
  const client = createTelegramApi({ token, fetchImpl: async (url, init) => { seen = { url, init }; return { ok: true, status: 200, json: async () => ({ ok: true, result: { message_id: 7 } }) } } })
  const r = await client.sendPhoto(42, PNG, '<b>Position opened</b>', tradeMarkup('en', { origin: ORIGIN }))
  assert.equal(r.ok, true)
  assert.equal(r.result.message_id, 7)
  assert.ok(seen.url.endsWith('/sendPhoto'))
  assert.match(seen.init.headers['content-type'], /^multipart\/form-data; boundary=openfund[0-9a-f]{24}$/)
  const body = seen.init.body.toString('latin1')
  for (const part of ['name="chat_id"\r\n\r\n42', 'name="parse_mode"\r\n\r\nHTML', 'filename="trade.png"', 'Open in terminal', `${ORIGIN}/en/prop/trade`]) assert.ok(body.includes(part), part)
  const failing = createTelegramApi({ token, fetchImpl: async url => { throw new Error(`connect failed ${url}`) } })
  const f = await failing.sendPhoto(1, PNG, 'x')
  assert.ok(!f.description.includes(token.split(':')[1]))
  assert.equal(tradeMarkup('en', { origin: 'http://localhost:8080' }), null, 'Telegram buttons need https')
  assert.equal(CAPTION_LIMIT, 1024)
})

test('trade cards: sent as a photo with the message as caption; a refused photo falls back to text', { skip }, async () => {
  const u = await user()
  const chatId = await link(u.id)
  const account = await freeAccount(u.id)
  const p = await position(account, { sl: '59000', tp: '63000' })
  await event(account.id, 'order_filled', { position: p.id })
  await relayTradingEvents(pool, { settleMs: 0 })
  const [row] = await outbox(chatId)
  assert.equal(row.payload_kind, 'photo')
  assert.equal(row.chain_link, null, 'free trials have no on-chain record')
  assert.equal(row.payload.market, 'XTGBTC/USD')
  assert.deepEqual([row.payload.entry, row.payload.sl, row.payload.tp].map(Number), [60000, 59000, 63000], 'the committed position levels')
  /* keep what the sender logs: a swallowed render error made a CI failure unexplainable (#517) */
  const errors = [], log = { error: (...args) => errors.push(args.join(' ')) }
  const fake = cardApi()
  await sendDue(pool, fake, { chatId, origin: ORIGIN, log })
  assert.deepEqual(errors, [], 'the first card renders and sends without errors')
  assert.equal(fake.calls[0].method, 'sendPhoto', errors.join(' | '))
  assert.ok(fake.calls[0].png.subarray(0, 8).equals(PNG))
  assert.equal(fake.calls[0].caption, row.body)
  assert.deepEqual(fake.calls[0].markup, { inline_keyboard: [[{ text: 'Open in terminal', url: `${ORIGIN}/en/prop/trade` }]] })
  const [sent] = await outbox(chatId)
  assert.equal(sent.status, 'sent')
  assert.equal(Number(sent.message_id), 500)

  const q = await position(account, { market: 'XTGETH/USD' })
  await event(account.id, 'order_filled', { position: q.id })
  await relayTradingEvents(pool, { settleMs: 0 })
  const refusing = cardApi({ photo: () => ({ ok: false, status: 400, description: 'Bad Request: IMAGE_PROCESS_FAILED' }) })
  /* one message per chat per second: age the sent card in the database instead of sleeping on the wall clock */
  await pool.query(`UPDATE telegram_outbox SET sent_at = sent_at - interval '5 seconds' WHERE chat_id=$1 AND status='sent'`, [chatId])
  errors.length = 0
  await sendDue(pool, refusing, { chatId, origin: ORIGIN, log })
  assert.deepEqual(refusing.calls.map(c => c.method), ['sendPhoto', 'sendMessage'], errors.join(' | '))
  assert.ok(errors.length === 1 && errors[0].includes('sendPhoto refused'), errors.join(' | '))
  assert.equal((await outbox(chatId))[1].status, 'sent')
})

test('Arbiscan link: added to the sent card once its on-chain trade record is confirmed, each record once', { skip }, async () => {
  const md = new FakeMarket(), engine = new Engine(pool, md)
  const u = await user()
  const chatId = await link(u.id, { locale: 'fa' })
  const accountId = await engineChallenge(u.id)
  md.set('XSOL/USD', 100)
  assert.equal((await engine.submitOrder(u.id, { order_type: 'market', market: 'XSOL/USD', side: 'long', margin: '1000', leverage: 5 }, crypto.randomUUID(), accountId)).ok, true)
  const { rows: [p] } = await pool.query(`SELECT * FROM trading_positions WHERE account_id=$1 AND status='open'`, [accountId])
  await engine.updateProtection(u.id, p.id, { sl: '95', tp: '120' }, accountId)
  await relayTradingEvents(pool, { settleMs: 0 })
  let rows = await outbox(chatId)
  assert.deepEqual(rows.map(r => [r.kind, r.chain_link]), [['opened', 'waiting'], ['protection', 'waiting']])

  const chain = { explorerUrl: 'https://sepolia.arbiscan.io' }
  assert.equal(await relayChainLinks(pool, { chain }), 0, 'nothing before the record is confirmed')
  const { rows: records } = await pool.query(`SELECT id, payload->>'action' AS action FROM chain_records WHERE kind='trade' AND position_id=$1 ORDER BY id`, [p.id])
  assert.deepEqual(records.map(r => r.action), ['open', 'modify'])
  const hash = action => '0x' + crypto.createHash('sha256').update(`${p.id}:${action}`).digest('hex')
  for (const r of records) await pool.query(`UPDATE chain_records SET status='confirmed', tx_hash=$2, confirmed_at=now() WHERE id=$1`, [r.id, hash(r.action)])
  assert.equal(await relayChainLinks(pool, { chain }), 2)
  assert.equal(await relayChainLinks(pool, { chain }), 0, 'a second pass adds nothing')
  rows = await outbox(chatId)
  assert.deepEqual(rows.map(r => [r.kind, r.chain_link ?? r.payload_kind]), [['opened', 'queued'], ['protection', 'queued'], ['chain_link', 'edit_markup'], ['chain_link', 'edit_markup']])

  const fake = cardApi()
  for (let i = 0; i < 4; i++) {
    await sendDue(pool, fake, { chatId, origin: ORIGIN, log: { error() {} } })
    await pool.query(`UPDATE telegram_outbox SET sent_at = sent_at - interval '2 seconds', next_attempt_at = now() WHERE chat_id=$1`, [chatId])
  }
  assert.deepEqual(fake.calls.map(c => c.method), ['sendPhoto', 'sendPhoto', 'editMarkup', 'editMarkup'])
  const [opened, protection, edit1, edit2] = fake.calls
  assert.match(protection.caption, /حد ضرر \/ حد سود به‌روز شد/)
  assert.equal(edit1.messageId, 500)
  assert.equal(edit2.messageId, 501)
  assert.deepEqual(edit1.markup.inline_keyboard[0], [{ text: 'مشاهده روی Arbiscan', url: `https://sepolia.arbiscan.io/tx/${hash('open')}` }])
  assert.equal(edit2.markup.inline_keyboard[0][0].url, `https://sepolia.arbiscan.io/tx/${hash('modify')}`)
  assert.equal(edit1.markup.inline_keyboard[1][0].url, `${ORIGIN}/fa/prop/trade`)
  assert.ok(opened.png.length > 1000)

  /* cards that wait for the chain do not hold back a newer card with a result */
  await pool.query(`INSERT INTO telegram_outbox (user_id, chat_id, kind, body, status, message_id, chain_link, position_id, payload)
    SELECT $1, $2, 'opened', 'waits', 'sent', 1, 'waiting', gen_random_uuid(), '{}' FROM generate_series(1, 5)`, [u.id, chatId])
  await engine.updateProtection(u.id, p.id, { sl: '94', tp: '120' }, accountId)
  await relayTradingEvents(pool, { settleMs: 0 })
  await pool.query(`UPDATE chain_records SET status='confirmed', tx_hash=$2, confirmed_at=now() WHERE kind='trade' AND position_id=$1 AND status<>'confirmed'`, [p.id, hash('late')])
  assert.equal(await relayChainLinks(pool, { chain, limit: 2 }), 1)
  await pool.query(`DELETE FROM telegram_outbox WHERE chat_id=$1 AND body='waits'`, [chatId])

  /* a record that never confirms leaves the card as it is after a day */
  await engine.updateProtection(u.id, p.id, { sl: '96', tp: '120' }, accountId)
  await relayTradingEvents(pool, { settleMs: 0 })
  await pool.query(`UPDATE telegram_outbox SET created_at = now() - interval '25 hours' WHERE chat_id=$1 AND chain_link='waiting'`, [chatId])
  await relayChainLinks(pool, { chain })
  assert.equal((await outbox(chatId)).at(-1).chain_link, 'expired')
})

test('daily summary is opt-in and queued once per UTC+3 day in its first hour', { skip }, async () => {
  const on = await user(), offUser = await user()
  const onChat = await link(on.id, { preferences: { daily_summary: true } })
  const offChat = await link(offUser.id)
  await freeAccount(on.id); await freeAccount(offUser.id)
  const midnight = Date.UTC(2026, 11, 14, 21, 10) /* 00:10 UTC+3 */
  await queueDailySummaries(pool, { now: midnight + 3_600_000 })
  assert.equal((await outbox(onChat)).length, 0, 'not outside the first hour')
  await queueDailySummaries(pool, { now: midnight })
  await queueDailySummaries(pool, { now: midnight + 60_000 })
  assert.deepEqual((await outbox(onChat)).map(r => r.kind), ['daily_summary'])
  assert.equal((await outbox(offChat)).length, 0)
})

test('worker health reports a Telegram queue that stops draining', { skip }, async () => {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query(`DELETE FROM telegram_outbox`)
    assert.equal((await telegramOutboxHealth(client)).state, 'idle')
    await client.query(`INSERT INTO telegram_outbox (chat_id, kind, body, created_at) VALUES (1,'opened','x', now() - interval '30 minutes')`)
    assert.equal((await telegramOutboxHealth(client)).state, 'stalled')
    await client.query(`INSERT INTO telegram_outbox (chat_id, kind, body, status, sent_at) VALUES (2,'opened','y','sent', now())`)
    assert.equal((await telegramOutboxHealth(client)).state, 'running')
  } finally { await client.query('ROLLBACK'); client.release() }
})

test('rendering escapes HTML from market names', () => {
  const body = renderOpened('en', { account: { id: '00000000-0000-4000-8000-00000000abcd', account_type: 'free_demo' },
    position: { market: '<b>X</b>&Y', side: 'long', quantity: '1', entry_price: '2', leverage: 5, margin: '10' } })
  assert.ok(body.includes('&lt;b&gt;X&lt;/b&gt;&amp;Y'))
  assert.ok(body.includes('#abcd'))
})

for (const mode of ['webhook', 'polling']) test(mode + ' retries a failed transaction once and deduplicates replay', { skip }, async () => {
  const chatId = newChat()
  const update = { update_id: U + 1200, message: { chat: { type: 'private', id: chatId }, text: '/help' } }
  let failOnce = true
  const db = { connect: async () => {
    const client = await pool.connect()
    return {
      release: () => client.release(),
      query: async (sql, args) => {
        if (failOnce && sql.includes('INSERT INTO telegram_outbox')) {
          failOnce = false
          throw new Error('temporary write failure')
        }
        return client.query(sql, args)
      },
    }
  } }
  const log = { error() {} }
  if (mode === 'webhook') {
    const app = express()
    app.use(express.json(), telegramRoutes({ pool: db, requireAuth: (_, __, next) => next(), config, log }))
    const local = app.listen(0)
    try {
      const post = body => fetch(`http://127.0.0.1:${local.address().port}/telegram/webhook`, {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-telegram-bot-api-secret-token': config.secret },
        body: JSON.stringify(body),
      }).then(r => r.status)
      assert.equal(await post({ message: {} }), 200)
      assert.equal(await post(update), 503)
      assert.deepEqual(await Promise.all([post(update), post(update)]), [200, 200])
    } finally { local.close() }
  } else {
    const offsets = []
    const api = { call: async (_, { offset }) => {
      offsets.push(offset)
      if (offsets.length > 2) return new Promise(() => {})
      return { ok: true, result: [update, update] }
    } }
    const stop = startTelegram(db, { api, config: { ...config, mode }, log, sendMs: 60000 })
    try {
      for (let i = 0; i < 150 && offsets.length < 3; i++) await new Promise(done => setTimeout(done, 20))
      assert.deepEqual(offsets, [0, 0, update.update_id + 1])
    } finally { stop() }
  }
  assert.equal((await outbox(chatId)).length, 1)
})
