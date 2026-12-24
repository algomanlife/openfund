/**
 * Openfund — Telegram notification channel (ADR 0088).
 *
 *   TELEGRAM_BOT_TOKEN       bot token from @BotFather (secret, render.yaml sync:false)
 *   TELEGRAM_WEBHOOK_SECRET  secret Telegram echoes in X-Telegram-Bot-Api-Secret-Token (secret)
 *   TELEGRAM_BOT_USERNAME    public bot username, used for the t.me deep link
 *   TELEGRAM_UPDATES_MODE    'webhook' (default) or 'polling' (local development)
 *
 * Without a token and username the channel is off: the routes report
 * `available: false`, nothing is queued and no worker starts.
 *
 * Design rules:
 *  - Linking: a signed-in user asks for a one-time code (128 bits, 10 minutes,
 *    only its SHA-256 hash is stored) and opens t.me/<bot>?start=<code>. The
 *    bot binds that private chat to the user. /stop, unlinking from the site,
 *    or Telegram answering 403 (bot blocked) ends delivery.
 *  - Sources: committed rows only. The trade relay reads the append-only
 *    `trading_events` table with a cursor (order_filled, position_closed); the
 *    risk scan reads the challenge risk tables and applies the rules of
 *    record through `evaluateRules`. Nothing here runs inside, locks or
 *    mutates a trading transaction, so a Telegram failure cannot affect trading.
 *  - Delivery: every message is persisted in `telegram_outbox` first. The
 *    sender claims at most one due message per chat per pass and at most
 *    25 per pass (Telegram: about 30 messages/s overall, 1/s per chat),
 *    honours 429 retry_after, retries a first 5xx or network failure after
 *    about a second and then backs off exponentially, and stops a chat on
 *    403 / chat-not-found. Every failed attempt is logged (token scrubbed).
 *    Requests share one keep-alive HTTPS connection; a webhook reply is sent
 *    straight after it is queued instead of waiting for the next pass.
 *  - Content: market, side, size, prices, PnL and limits of the user's own
 *    simulated account. No wallet, e-mail, token or full account id; the bot
 *    token never appears in a log line.
 */
import crypto from 'node:crypto'
import https from 'node:https'
import { Router } from 'express'
import { D } from './trading-math.js'
import { evaluateRules, challengeDay } from './evaluation.js'
import { chainRecordsConfig, txUrl } from './chain-records.js'
import { publicOrigin } from './public-origin.js'
import { renderTradeImage } from './trade-image.js'
import { TELEGRAM_LOCALES, TELEGRAM_MESSAGES, localeFromTelegram } from './telegram-messages.js'

const fail = (status, error) => Object.assign(new Error(error), { status })
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res)).catch(next)

/** Per-event preferences: every key defaults on except the daily summary. */
export const TELEGRAM_PREFERENCES = Object.freeze({
  opened: true, closed: true, sl: true, tp: true, auto_close: true, protection: true,
  near_fail: true, challenge: true, purchases: true, payouts: true, support: true, tournaments: true,
  daily_summary: false,
})
/** Near-fail warning levels (share of a loss limit used) and the re-arm ratio. */
export const RISK_LEVELS = Object.freeze([0.7, 0.9])
export const RISK_REARM = 0.5
export const LINK_CODE_TTL_MS = 10 * 60_000
/* events whose transaction started less than this ago are left for the next
   pass, so a transaction that took a lower id but committed later is not
   skipped by the cursor (engine trade transactions take milliseconds) */
export const RELAY_SETTLE_MS = 3_000
const MAX_ATTEMPTS = 8
const RELAY = 'telegram_trading_events'
/** Every in-app notification kind → preference group, message key and icon.
 *  A test keeps this in step with notifications.js NOTIFICATION_KINDS. */
export const NOTIFICATION_FORWARD = Object.freeze({
  challenge_passed: { pref: 'challenge', key: 'challengePassed', icon: '🏁' },
  challenge_failed: { pref: 'challenge', key: 'challengeFailed', icon: '🏁' },
  challenge_expired: { pref: 'challenge', key: 'challengeExpired', icon: '🏁' },
  challenge_stage_passed: { pref: 'challenge', key: 'challengeStagePassed', icon: '🏁' },
  purchase_paid: { pref: 'purchases', key: 'purchasePaid', icon: '🧾' },
  payout_approved: { pref: 'payouts', key: 'payoutApproved', icon: '💸' },
  payout_rejected: { pref: 'payouts', key: 'payoutRejected', icon: '💸' },
  payout_paid: { pref: 'payouts', key: 'payoutPaid', icon: '💸' },
  payout_simulated: { pref: 'payouts', key: 'payoutSimulated', icon: '💸' },
  support_reply: { pref: 'support', key: 'supportReply', icon: '💬' },
  tournament_registered: { pref: 'tournaments', key: 'tournamentRegistered', icon: '🏆' },
  tournament_started: { pref: 'tournaments', key: 'tournamentStarted', icon: '🏆' },
})

export function telegramConfig(env = process.env) {
  const token = String(env.TELEGRAM_BOT_TOKEN || '').trim()
  const username = String(env.TELEGRAM_BOT_USERNAME || '').trim().replace(/^@/, '')
  const secret = String(env.TELEGRAM_WEBHOOK_SECRET || '').trim()
  const mode = String(env.TELEGRAM_UPDATES_MODE || 'webhook').trim().toLowerCase() === 'polling' ? 'polling' : 'webhook'
  const tokenOk = /^\d{5,16}:[A-Za-z0-9_-]{30,64}$/.test(token)
  const usernameOk = /^[A-Za-z][A-Za-z0-9_]{3,31}$/.test(username)
  /* webhook mode also needs a secret Telegram can echo (1–256 chars of A-Z a-z 0-9 _ -) */
  const secretOk = /^[A-Za-z0-9_-]{16,256}$/.test(secret)
  const configured = tokenOk && usernameOk && (mode === 'polling' || secretOk)
  return { configured, token: configured ? token : '', username: usernameOk ? username : '', secret: secretOk ? secret : '', mode }
}

export const hashLinkCode = code => crypto.createHash('sha256').update(String(code)).digest('hex')
const scrub = (text, token) => String(text ?? '').split(token || '\u0000').join('[token]').replace(/bot\d+:[A-Za-z0-9_-]+/g, 'bot[token]').slice(0, 200)

/* One keep-alive connection pool to api.telegram.org, so a message does not
   open a cold TLS connection. Idle sockets close after 25 s, before the
   server's own idle timeout, which avoids reusing a socket the server closed. */
const telegramAgent = new https.Agent({ keepAlive: true, keepAliveMsecs: 10_000, maxSockets: 8, maxFreeSockets: 4, timeout: 25_000, scheduling: 'lifo' })

/** Minimal fetch over the keep-alive agent: POST JSON, no redirects. */
function keepAliveFetch(url, { method = 'POST', headers = {}, body = '', signal } = {}) {
  return new Promise((resolve, reject) => {
    const req = https.request(url, { method, agent: telegramAgent, headers: { ...headers, 'content-length': Buffer.byteLength(body) }, signal }, res => {
      const chunks = []
      res.on('data', chunk => chunks.push(chunk))
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8')
        const status = res.statusCode || 0
        resolve({ ok: status >= 200 && status < 300, status, json: async () => JSON.parse(text) })
      })
      res.on('error', reject)
    })
    req.on('error', reject)
    req.end(body)
  })
}

/** Network failure class without its message: the code (ECONNRESET, ETIMEDOUT…) or the error name. */
const networkClass = error => {
  if (error?.name === 'TimeoutError' || error?.name === 'AbortError') return 'timeout'
  const code = error?.code || error?.cause?.code
  return /^[A-Z0-9_]{2,40}$/.test(code || '') ? code : (error?.name || 'network_error')
}

/** Bot API client. Returns { ok, status, result, retryAfter, description }; never throws.
 *  A network failure has status 0 and description `network:<class>`. */
export function createTelegramApi({ token, fetchImpl = keepAliveFetch, timeoutMs = 10_000 } = {}) {
  async function call(method, body = {}, { timeout = timeoutMs } = {}) {
    try {
      const res = await fetchImpl(`https://api.telegram.org/bot${token}/${method}`, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(timeout),
        headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
      })
      let json = null
      try { json = await res.json() } catch { /* non-JSON gateway error */ }
      return { ok: Boolean(res.ok && json?.ok), status: res.status, result: json?.result,
        retryAfter: Number(json?.parameters?.retry_after) || null, description: scrub(json?.description, token) }
    } catch (error) {
      return { ok: false, status: 0, description: scrub(`network:${networkClass(error)}`, token) }
    }
  }
  /* sendPhoto uploads the PNG as multipart/form-data over the same connection */
  async function sendPhoto(chatId, png, caption, replyMarkup = null, { timeout = 20_000 } = {}) {
    const boundary = `openfund${crypto.randomBytes(12).toString('hex')}`
    const field = (name, value) => Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`)
    const body = Buffer.concat([field('chat_id', String(chatId)), field('caption', caption), field('parse_mode', 'HTML'),
      ...(replyMarkup ? [field('reply_markup', JSON.stringify(replyMarkup))] : []),
      Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="photo"; filename="trade.png"\r\nContent-Type: image/png\r\n\r\n`),
      Buffer.from(png), Buffer.from(`\r\n--${boundary}--\r\n`)])
    try {
      const res = await fetchImpl(`https://api.telegram.org/bot${token}/sendPhoto`, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(timeout),
        headers: { 'content-type': `multipart/form-data; boundary=${boundary}` }, body,
      })
      let json = null
      try { json = await res.json() } catch { /* non-JSON gateway error */ }
      return { ok: Boolean(res.ok && json?.ok), status: res.status, result: json?.result,
        retryAfter: Number(json?.parameters?.retry_after) || null, description: scrub(json?.description, token) }
    } catch (error) {
      return { ok: false, status: 0, description: scrub(`network:${networkClass(error)}`, token) }
    }
  }
  return {
    call, sendPhoto,
    sendMessage: (chatId, text, replyMarkup = null) => call('sendMessage', { chat_id: chatId, text, parse_mode: 'HTML',
      link_preview_options: { is_disabled: true }, ...(replyMarkup ? { reply_markup: replyMarkup } : {}) }),
    editMarkup: (chatId, messageId, replyMarkup) => call('editMessageReplyMarkup', { chat_id: chatId, message_id: messageId, reply_markup: replyMarkup }),
  }
}

/* ------------------------------------------------------------------ */
/* message rendering                                                   */
/* ------------------------------------------------------------------ */

const escapeHtml = value => String(value ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c])
const dict = locale => TELEGRAM_MESSAGES[TELEGRAM_LOCALES.includes(locale) ? locale : 'en']
const fill = (template, values = {}) => template.replace(/\{(\w+)\}/g, (m, k) => (k in values ? escapeHtml(values[k]) : m))

function numbers(locale) {
  const tag = locale === 'zh-CN' ? 'zh-CN' : locale
  const money = new Intl.NumberFormat(tag, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const plain = new Intl.NumberFormat(tag, { maximumFractionDigits: 8 })
  const whole = new Intl.NumberFormat(tag, { maximumFractionDigits: 0 })
  const ok = v => v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v))
  return {
    usd: v => ok(v) ? `${money.format(Number(v))} USD` : '—',
    signed: v => ok(v) ? `${Number(v) > 0 ? '+' : ''}${money.format(Number(v))} USD` : '—',
    price: v => ok(v) ? plain.format(Number(v)) : '—',
    pct: v => whole.format(Math.floor(Number(v))),
  }
}

/** Short account label: kind, size and phase, plus the last 4 hex digits of the id. */
export function accountLabel(m, account) {
  const tail = `#${String(account.id).replace(/-/g, '').slice(-4)}`
  if (account.account_type !== 'challenge') return `${m.freeTrial} · ${tail}`
  const n = numbers('en')
  const size = account.account_size_usd ? `$${n.price(Math.round(Number(account.account_size_usd)))}` : ''
  const phase = Number(account.stage) >= 1 ? fill(m.phase, { n: account.stage }) : m.funded
  return [m.challenge, size, phase, tail].filter(Boolean).join(' · ')
}

const line = (label, value) => `${escapeHtml(label)}: ${value}`

function summaryLines(m, n, s) {
  return [line(m.balance, n.usd(s.balance)), line(m.equity, n.usd(s.equity)),
    ...(s.dailyLeft != null ? [line(m.dailyLeft, n.usd(s.dailyLeft))] : []),
    ...(s.maxLeft != null ? [line(m.maxLeft, n.usd(s.maxLeft))] : [])]
}

export function renderOpened(locale, { account, position }) {
  const m = dict(locale), n = numbers(locale)
  return [`<b>🟢 ${escapeHtml(m.opened)}</b>`, line(m.account, escapeHtml(accountLabel(m, account))),
    line(m.market, escapeHtml(position.market)), line(m.side, position.side === 'short' ? m.short : m.long),
    line(m.size, n.price(position.quantity)), line(m.entry, n.price(position.entry_price)),
    line(m.leverage, `${n.price(position.leverage)}×`), line(m.margin, n.usd(position.margin)),
    line(m.stopLoss, position.sl_price ? n.price(position.sl_price) : m.none),
    line(m.takeProfit, position.tp_price ? n.price(position.tp_price) : m.none)].join('\n')
}

/** Close category → preference key and title key. */
export function closeCategory(reason) {
  if (reason === 'sl') return { pref: 'sl', title: 'sl', icon: '🛑' }
  if (reason === 'tp') return { pref: 'tp', title: 'tp', icon: '🎯' }
  if (reason === 'manual') return { pref: 'closed', title: 'closed', icon: '⚪' }
  if (reason === 'partial') return { pref: 'closed', title: 'partial', icon: '⚪' }
  if (reason === 'liquidation') return { pref: 'auto_close', title: 'liquidation', icon: '⚠️' }
  if (reason === 'challenge_settlement') return { pref: 'auto_close', title: 'settlement', icon: '⚠️' }
  if (reason === 'holding_auto_close') return { pref: 'auto_close', title: 'holding', icon: '⚠️' }
  return { pref: 'auto_close', title: 'auto', icon: '⚠️' }
}

export function renderClosed(locale, { account, position, reason, exit, net, summary }) {
  const m = dict(locale), n = numbers(locale), c = closeCategory(reason)
  return [`<b>${c.icon} ${escapeHtml(m[c.title])}</b>`, line(m.account, escapeHtml(accountLabel(m, account))),
    line(m.market, escapeHtml(position.market)), line(m.side, position.side === 'short' ? m.short : m.long),
    line(m.size, n.price(position.quantity)), line(m.entry, n.price(position.entry_price)),
    line(m.exit, n.price(exit)), `<b>${line(m.pnl, n.signed(net))}</b>`,
    '', ...summaryLines(m, n, summary)].join('\n')
}

export function renderRisk(locale, { account, metric, usage, threshold, summary }) {
  const m = dict(locale), n = numbers(locale)
  const head = fill(metric === 'daily_loss' ? m.nearDaily : m.nearMax, { pct: n.pct(usage * 100) })
  return [`<b>🔶 ${head}</b>`, line(m.account, escapeHtml(accountLabel(m, account))),
    escapeHtml(fill(m.limitAt, { value: n.usd(threshold) })), '', ...summaryLines(m, n, summary)].join('\n')
}

export function renderSummaries(locale, summaries, { daily = false } = {}) {
  const m = dict(locale), n = numbers(locale)
  if (!summaries.length) return `<b>${escapeHtml(daily ? m.dailySummary : m.summary)}</b>\n${escapeHtml(m.noAccounts)}`
  return [`<b>📊 ${escapeHtml(daily ? m.dailySummary : m.summary)}</b>`,
    ...summaries.flatMap(s => ['', `<b>${escapeHtml(accountLabel(m, s.account))}</b>`, ...summaryLines(m, n, s)])].join('\n')
}

export const renderText = (locale, key) => escapeHtml(dict(locale)[key])

/** One in-app notification. Only a reference code and an amount are filled
 *  in; user-written text (a support subject, a note) is never forwarded. */
export function renderNotice(locale, spec, payload = {}) {
  const m = dict(locale), n = numbers(locale)
  const ref = /^[A-Za-z0-9-]{1,40}$/.test(String(payload?.reference ?? '')) ? payload.reference : ''
  return `<b>${spec.icon} ${fill(m[spec.key], { amount: n.usd(payload?.amountUsd), ref }).replace(/\s{2,}/g, ' ')}</b>`
}

/** SL/TP set or changed, from the committed protection_updated event. */
export function renderProtection(locale, { account, position, sl, tp }) {
  const m = dict(locale), n = numbers(locale)
  return [`<b>🛡 ${escapeHtml(m.protectionUpdated)}</b>`, line(m.account, escapeHtml(accountLabel(m, account))),
    line(m.market, escapeHtml(position.market)), line(m.side, position.side === 'short' ? m.short : m.long),
    line(m.size, n.price(position.quantity)), line(m.entry, n.price(position.entry_price)),
    line(m.stopLoss, sl ? n.price(sl) : m.none), line(m.takeProfit, tp ? n.price(tp) : m.none)].join('\n')
}

const usedLeft = (n, used, left) => `${n.usd(used)} / ${n.usd(left)}`
const clock = ms => new Date(ms).toISOString().slice(11, 16)

/** Dashboard of one account, from the same server state the terminal shows
 *  (engine.state): balance, equity, floating PnL, loss limits used / left,
 *  target progress, trading days, phase and status. */
function dashboardLines(m, n, account, state) {
  const view = state?.account, risk = view?.risk
  if (!view) return null
  const floating = (state.positions || []).reduce((sum, p) => (p.unrealized_pnl == null ? sum : sum.plus(D(p.unrealized_pnl))), D(0))
  const out = [line(m.balance, n.usd(view.balance)), line(m.equity, n.usd(view.equity)),
    line(m.floatingPnl, n.signed(floating.toFixed(2))), line(m.openPositions, n.price((state.positions || []).length))]
  if (risk?.challenge_id) {
    const equity = D(view.equity ?? 0)
    if (risk.daily_threshold != null && risk.daily_limit != null) {
      const left = Decimal_max0(equity.minus(D(risk.daily_threshold)))
      out.push(line(m.dailyUsed, usedLeft(n, Decimal_max0(D(risk.daily_limit).minus(left)).toFixed(2), left.toFixed(2))))
    }
    if (risk.maximum_threshold != null && risk.maximum_limit != null) {
      const left = Decimal_max0(equity.minus(D(risk.maximum_threshold)))
      out.push(line(m.maxUsed, usedLeft(n, Decimal_max0(D(risk.maximum_limit).minus(left)).toFixed(2), left.toFixed(2))))
    }
    if (risk.target?.amount != null && D(risk.target.amount).gt(0)) {
      const pct = Decimal_max0(D(risk.realized_profit ?? 0)).div(D(risk.target.amount)).times(100)
      out.push(line(m.target, `${n.usd(risk.realized_profit)} / ${n.usd(risk.target.amount)} (${n.pct(Math.min(100, Number(pct)))}%)`))
    }
    out.push(line(m.tradingDays, `${n.price(risk.trading_days ?? 0)} / ${n.price(risk.min_trading_days ?? 0)}`))
    out.push(line(m.state, escapeHtml(risk.challenge_status === 'started' ? m.active : String(risk.challenge_status ?? ''))))
  }
  return out
}

/** /status and the daily summary. `states` maps an account id to its
 *  engine.state view; an account without one falls back to the stored summary. */
export function renderDashboard(locale, summaries, states = new Map(), { daily = false, now = Date.now() } = {}) {
  const m = dict(locale), n = numbers(locale)
  const title = escapeHtml(daily ? m.dailySummary : m.summary)
  if (!summaries.length) return `<b>${title}</b>\n${escapeHtml(m.noAccounts)}`
  const blocks = summaries.flatMap(s => ['', `<b>${escapeHtml(accountLabel(m, s.account))}</b>`,
    ...(dashboardLines(m, n, s.account, states.get(s.account.id)) ?? summaryLines(m, n, s))])
  const asOf = [...states.values()].map(st => Number(st?.as_of)).find(Number.isFinite)
  return [`<b>📊 ${title}</b>`, ...blocks, ...(asOf ? ['', `<i>${escapeHtml(fill(m.pricesAt, { time: clock(asOf ?? now) }))}</i>`] : [])].join('\n')
}

/** /positions: open positions of every active account, floating PnL at the
 *  terminal's live mark, with the time of that state. */
export function renderPositions(locale, summaries, states = new Map()) {
  const m = dict(locale), n = numbers(locale)
  const blocks = []
  for (const s of summaries) {
    const positions = states.get(s.account.id)?.positions || []
    if (!positions.length) continue
    blocks.push('', `<b>${escapeHtml(accountLabel(m, s.account))}</b>`)
    for (const p of positions) {
      blocks.push(`${p.side === 'short' ? '🔴' : '🟢'} <b>${escapeHtml(p.market)}</b> ${escapeHtml(p.side === 'short' ? m.short : m.long)} ${n.price(p.quantity)} · ${escapeHtml(m.leverage)} ${n.price(p.leverage)}×`,
        `${escapeHtml(m.entry)} ${n.price(p.entry_price)} · ${escapeHtml(m.stopLoss)} ${p.sl_price ? n.price(p.sl_price) : escapeHtml(m.none)} · ${escapeHtml(m.takeProfit)} ${p.tp_price ? n.price(p.tp_price) : escapeHtml(m.none)}`,
        `${escapeHtml(m.floatingPnl)}: ${p.unrealized_pnl == null ? escapeHtml(m.noPrice) : n.signed(p.unrealized_pnl)}`)
    }
  }
  if (!blocks.length) return `<b>${escapeHtml(m.openPositions)}</b>\n${escapeHtml(m.noPositions)}`
  const asOf = [...states.values()].map(st => Number(st?.as_of)).find(Number.isFinite)
  return [`<b>📈 ${escapeHtml(m.openPositions)}</b>`, ...blocks, ...(asOf ? ['', `<i>${escapeHtml(fill(m.pricesAt, { time: clock(asOf) }))}</i>`] : [])].join('\n')
}

/* ------------------------------------------------------------------ */
/* account figures (read-only)                                          */
/* ------------------------------------------------------------------ */

/** Risk view of one challenge from its committed risk rows: equity, the
 *  daily / maximum loss thresholds of record, the share of each used. */
export function challengeRisk({ rules, stage, accountSize, balance, day, trailingPeak, today = challengeDay() }) {
  if (!rules?.evaluationCapable || !day) return null
  const equity = D(day.last_equity)
  const dayBasis = day.day === today || String(day.day).slice(0, 10) === today ? day.basis : null
  const { metrics } = evaluateRules({ rules, stage, startingBalance: accountSize, balance, equity: equity.toString(),
    dayBasis, trailing: trailingPeak != null ? { peakEquity: trailingPeak } : null })
  const allowed = D(accountSize).times(D(rules.maxTotalLossPct).div(100))
  const floor = D(metrics.trailing?.floor ?? metrics.maximum?.threshold)
  const out = { equity: equity.toFixed(2), maxThreshold: floor.toFixed(2), maxLeft: Decimal_max0(equity.minus(floor)).toFixed(2),
    maxUsage: allowed.gt(0) ? Number(D(1).minus(equity.minus(floor).div(allowed))) : 0, dailyLeft: null, dailyUsage: 0, dailyThreshold: null }
  if (metrics.daily) {
    const limit = D(metrics.daily.limit), threshold = D(metrics.daily.threshold)
    out.dailyThreshold = threshold.toFixed(2)
    out.dailyLeft = Decimal_max0(equity.minus(threshold)).toFixed(2)
    out.dailyUsage = limit.gt(0) ? Number(D(1).minus(equity.minus(threshold).div(limit))) : 0
  }
  return out
}
const Decimal_max0 = v => (v.lt(0) ? D(0) : v)

const ACCOUNT_SQL = `SELECT a.id, a.user_id, a.account_type, a.balance, a.status,
    c.id AS challenge_id, c.stage, c.account_size_usd, c.rules_snapshot, c.status AS challenge_status,
    d.day, d.basis, d.last_equity, t.peak_equity AS trailing_peak, r.last_equity AS risk_equity
  FROM demo_accounts a
  LEFT JOIN openfund_challenges c ON c.demo_account_id = a.id
  LEFT JOIN LATERAL (SELECT day::text AS day, basis, last_equity FROM challenge_equity_days WHERE challenge_id = c.id ORDER BY day DESC LIMIT 1) d ON true
  LEFT JOIN challenge_trailing t ON t.challenge_id = c.id
  LEFT JOIN account_equity_risk r ON r.account_id = a.id`

function summaryOf(row, { balance, equity } = {}) {
  const risk = row.challenge_id && row.challenge_status === 'started'
    ? challengeRisk({ rules: row.rules_snapshot, stage: row.stage, accountSize: row.account_size_usd, balance: row.balance,
      day: row.day ? { day: row.day, basis: row.basis, last_equity: equity ?? row.last_equity } : null, trailingPeak: row.trailing_peak })
    : null
  return { account: row, balance: balance ?? row.balance,
    equity: equity ?? risk?.equity ?? row.last_equity ?? row.risk_equity ?? row.balance,
    dailyLeft: risk?.dailyLeft ?? null, maxLeft: risk?.maxLeft ?? null, risk }
}

/** Active accounts of a user with their summaries (for /status and the daily summary). */
export async function accountSummaries(db, userId) {
  const { rows } = await db.query(`${ACCOUNT_SQL}
    WHERE a.user_id = $1 AND a.status = 'active' AND (c.id IS NULL OR c.status = 'started')
      AND NOT coalesce(c.rules_snapshot ? 'controlledTest', false)
    ORDER BY a.created_at`, [userId])
  return rows.map(row => summaryOf(row))
}

/* ------------------------------------------------------------------ */
/* outbox                                                               */
/* ------------------------------------------------------------------ */

export async function enqueue(db, { userId = null, chatId, kind, body, dedupeKey = null, payloadKind = 'text', payload = null, positionId = null, chainLink = null }) {
  const { rows: [row] } = await db.query(
    `INSERT INTO telegram_outbox (user_id, chat_id, kind, body, dedupe_key, payload_kind, payload, position_id, chain_link) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
     ON CONFLICT (dedupe_key) DO NOTHING RETURNING id`,
    [userId, chatId, kind, String(body).slice(0, 4096), dedupeKey, payloadKind, payload == null ? null : JSON.stringify(payload), positionId, chainLink])
  return row?.id ?? null
}

/** Facts of a trade card, all from the committed event and position row. */
function tradeCard(kind, locale, account, position, { sl, tp, at }) {
  return { card: kind, locale, account: accountLabel(dict(locale), account), market: position.market, side: position.side,
    leverage: position.leverage, quantity: String(position.quantity), entry: String(position.entry_price),
    margin: kind === 'opened' ? String(position.margin) : null, sl: sl == null ? null : String(sl), tp: tp == null ? null : String(tp),
    at: new Date(at).toISOString() }
}

/** On-chain trade records exist only for challenge accounts outside controlled tests (openfund_chain_trade). */
const hasChainRecord = account => account.account_type === 'challenge' && Boolean(account.challenge_id) && !account.rules_snapshot?.controlledTest

const prefsOf = link => ({ ...TELEGRAM_PREFERENCES, ...(link?.preferences || {}) })

/** Adapter for notifications.notify(): forwards every in-app notification to a
 *  linked chat inside the caller's transaction (savepoint, so a failure here
 *  never aborts the in-app notification), subject to its preference group. */
export const telegramNotificationAdapter = {
  name: 'telegram',
  async deliver(row, db) {
    const spec = NOTIFICATION_FORWARD[row.kind]
    if (!spec || !db) return
    const savepoint = typeof db.release === 'function' || db.constructor?.name === 'Client'
    if (savepoint) await db.query('SAVEPOINT telegram_adapter')
    try {
      const { rows: [link] } = await db.query(`SELECT chat_id, locale, preferences FROM telegram_links WHERE user_id=$1 AND status='active'`, [row.user_id])
      if (link && prefsOf(link)[spec.pref])
        await enqueue(db, { userId: row.user_id, chatId: link.chat_id, kind: spec.pref, body: renderNotice(link.locale, spec, row.payload), dedupeKey: `notification:${row.id}` })
      if (savepoint) await db.query('RELEASE SAVEPOINT telegram_adapter')
    } catch (error) {
      if (savepoint) await db.query('ROLLBACK TO SAVEPOINT telegram_adapter').catch(() => {})
      throw error
    }
  },
}

/* ------------------------------------------------------------------ */
/* trade relay                                                          */
/* ------------------------------------------------------------------ */

/** One pass over committed trading events. Returns the number of events read. */
export async function relayTradingEvents(pool, { settleMs = RELAY_SETTLE_MS, limit = 500, onQueued = null } = {}) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    /* first run starts at the current tip: history is never replayed into Telegram */
    const { rows: [cursor] } = await client.query(
      `INSERT INTO notification_relay_state (relay, last_event) VALUES ($1, (SELECT coalesce(max(id),0) FROM trading_events))
       ON CONFLICT (relay) DO UPDATE SET relay=EXCLUDED.relay RETURNING last_event`, [RELAY])
    const { rows: events } = await client.query(
      `SELECT e.id, e.kind, e.detail, e.account_id, e.ts, (e.ts < now() - make_interval(secs => $3)) AS settled,
              l.chat_id, l.locale, l.preferences, l.user_id
         FROM trading_events e
         LEFT JOIN demo_accounts a ON a.id = e.account_id
         LEFT JOIN telegram_links l ON l.user_id = a.user_id AND l.status = 'active'
        WHERE e.id > $1 AND e.kind IN ('order_filled','position_closed','protection_updated')
        ORDER BY e.id LIMIT $2`, [cursor.last_event, limit, settleMs / 1000])
    let last = Number(cursor.last_event), read = 0, queuedNow = 0
    for (const event of events) {
      if (!event.settled) break
      last = Number(event.id); read++
      if (!event.chat_id) continue
      const prefs = prefsOf(event)
      const { rows: [account] } = await client.query(`${ACCOUNT_SQL} WHERE a.id = $1`, [event.account_id])
      if (!account || account.rules_snapshot?.controlledTest) continue
      const { rows: [position] } = await client.query(`SELECT * FROM trading_positions WHERE id=$1`, [event.detail?.position])
      if (!position) continue
      let body = null, kind = null, card = null
      if (event.kind === 'order_filled' && prefs.opened) {
        kind = 'opened'; body = renderOpened(event.locale, { account, position })
        card = tradeCard('opened', event.locale, account, position, { sl: position.sl_price, tp: position.tp_price, at: position.opened_at ?? event.ts })
      } else if (event.kind === 'protection_updated') {
        /* an SL/TP edit on a position that is already closed again is stale */
        if (!prefs.protection || position.status !== 'open') continue
        const sl = event.detail?.sl ?? null, tp = event.detail?.tp ?? null
        kind = 'protection'; body = renderProtection(event.locale, { account, position, sl, tp })
        card = tradeCard('protection', event.locale, account, position, { sl, tp, at: event.ts })
      } else if (event.kind === 'position_closed') {
        const reason = event.detail?.reason
        const category = closeCategory(reason)
        if (!prefs[category.pref]) continue
        const { rows: [ledger] } = await client.query(
          `SELECT balance_after, meta FROM trading_ledger WHERE position_id=$1 AND event IN ('close','liquidation') ORDER BY id DESC LIMIT 1`, [position.id])
        const summary = summaryOf(account, { balance: ledger?.balance_after, equity: ledger?.meta?.equity ?? undefined })
        kind = category.pref
        body = renderClosed(event.locale, { account, position, reason, exit: event.detail?.exit ?? position.exit_price,
          net: event.detail?.net ?? position.realized_pnl, summary })
      }
      if (body && await enqueue(client, { userId: event.user_id, chatId: event.chat_id, kind, body, dedupeKey: `trading_event:${event.id}`,
        ...(card ? { payloadKind: 'photo', payload: card, positionId: position.id, chainLink: hasChainRecord(account) ? 'waiting' : null } : {}) })) queuedNow++
    }
    await client.query(`UPDATE notification_relay_state SET last_event=$1, updated_at=now() WHERE relay=$2`, [last, RELAY])
    await client.query('COMMIT')
    if (queuedNow) onQueued?.()
    return read
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {})
    throw error
  } finally { client.release() }
}

/* ------------------------------------------------------------------ */
/* near-fail scan and daily summary                                     */
/* ------------------------------------------------------------------ */

const levelOf = usage => RISK_LEVELS.reduce((level, t, i) => (usage >= t ? i + 1 : level), 0)

/** One pass: warn linked users whose started challenge has used 70% / 90% of
 *  its daily or maximum loss limit. Returns the number of warnings queued. */
export async function scanRiskWarnings(pool, { today = challengeDay() } = {}) {
  const client = await pool.connect()
  let queued = 0
  try {
    await client.query('BEGIN')
    const { rows } = await client.query(`${ACCOUNT_SQL}
      JOIN telegram_links l ON l.user_id = a.user_id AND l.status = 'active'
      WHERE c.status = 'started' AND a.status = 'active' AND d.day IS NOT NULL
        AND NOT coalesce(c.rules_snapshot ? 'controlledTest', false)`)
    const links = new Map((await client.query(`SELECT user_id, chat_id, locale, preferences FROM telegram_links WHERE status='active'`)).rows.map(l => [l.user_id, l]))
    for (const row of rows) {
      const link = links.get(row.user_id)
      if (!link) continue
      const summary = summaryOf(row)
      const risk = summary.risk
      if (!risk) continue
      for (const metric of ['daily_loss', 'max_loss']) {
        const usage = metric === 'daily_loss' ? risk.dailyUsage : risk.maxUsage
        const period = metric === 'daily_loss' ? today : 'all'
        const { rows: [state] } = await client.query(
          `SELECT period, level FROM telegram_risk_alerts WHERE challenge_id=$1 AND metric=$2 FOR UPDATE`, [row.challenge_id, metric])
        let stored = state && state.period === period ? state.level : 0
        if (usage < RISK_REARM) stored = 0
        const level = levelOf(usage)
        if (level > stored && prefsOf(link).near_fail) {
          await enqueue(client, { userId: row.user_id, chatId: link.chat_id, kind: 'near_fail',
            body: renderRisk(link.locale, { account: row, metric, usage, summary,
              threshold: metric === 'daily_loss' ? risk.dailyThreshold : risk.maxThreshold }),
            dedupeKey: null /* telegram_risk_alerts is the once-per-level guard */ })
          queued++
          stored = level
        }
        if (!state || state.period !== period || state.level !== stored)
          await client.query(`INSERT INTO telegram_risk_alerts (challenge_id, metric, period, level) VALUES ($1,$2,$3,$4)
            ON CONFLICT (challenge_id, metric) DO UPDATE SET period=EXCLUDED.period, level=EXCLUDED.level, updated_at=now()`,
          [row.challenge_id, metric, period, stored])
      }
    }
    await client.query('COMMIT')
    return queued
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {})
    throw error
  } finally { client.release() }
}

/** engine.state views of the given accounts, keyed by account id. A failure
 *  leaves that account to its stored summary; it never fails the reply. */
export async function dashboardStates(dashboard, userId, summaries, log = console) {
  const states = new Map()
  if (typeof dashboard !== 'function') return states
  for (const s of summaries) {
    try {
      const state = await dashboard(userId, s.account.account_type === 'challenge' ? s.account.id : null)
      if (state?.account?.id === s.account.id) states.set(s.account.id, state)
    } catch (error) { log.error?.('[telegram] dashboard state failed', error?.message) }
  }
  return states
}

/** Daily summary for opted-in users, once per UTC+3 day, in the first hour of the day. */
export async function queueDailySummaries(pool, { now = Date.now(), dashboard = null } = {}) {
  const hour = new Date(now + 3 * 3_600_000).getUTCHours()
  if (hour !== 0) return 0
  const day = challengeDay(now)
  const { rows: links } = await pool.query(
    `SELECT user_id, chat_id, locale FROM telegram_links WHERE status='active' AND coalesce((preferences->>'daily_summary')::boolean, false)`)
  let queued = 0
  for (const link of links) {
    const summaries = await accountSummaries(pool, link.user_id)
    if (!summaries.length) continue
    if (await enqueue(pool, { userId: link.user_id, chatId: link.chat_id, kind: 'daily_summary',
      body: renderDashboard(link.locale, summaries, await dashboardStates(dashboard, link.user_id, summaries), { daily: true }),
      dedupeKey: `daily_summary:${link.user_id}:${day}` })) queued++
  }
  return queued
}

/* ------------------------------------------------------------------ */
/* on-chain trade record links                                          */
/* ------------------------------------------------------------------ */

const sameLevel = (a, b) => (a == null || a === '' ? b == null || b === '' : b != null && b !== '' && D(a).eq(D(b)))
export const CHAIN_LINK_TTL_HOURS = 24

/** Once the on-chain record of a sent trade card is confirmed, queue an edit
 *  that adds its Arbiscan link. Opened cards match the position's `open`
 *  record; SL/TP cards match a `modify` record with the same levels, each
 *  record used once. Nothing is linked before the record has a tx hash. */
export async function relayChainLinks(pool, { chain = chainRecordsConfig(), limit = 100 } = {}) {
  let queued = 0
  for (let after = '0'; ;) {
    const page = await relayChainLinkPage(pool, { chain, limit, after })
    queued += page.queued
    if (page.last === null) return queued
    after = page.last
  }
}

/** One page of cards that have a result (or are too old). Cards that still
 *  wait for the chain are not read, so they cannot hold back newer ones. */
async function relayChainLinkPage(pool, { chain, limit, after }) {
  const { rows } = await pool.query(
    `SELECT * FROM (
       SELECT o.id, o.user_id, o.chat_id, o.kind, o.position_id, o.payload, o.created_at < now() - make_interval(hours => $2) AS stale
         FROM telegram_outbox o WHERE o.chain_link = 'waiting' AND o.id > $3::bigint) w
      WHERE w.stale OR EXISTS (SELECT 1 FROM chain_records r WHERE r.kind = 'trade' AND r.position_id = w.position_id
              AND r.payload->>'action' = CASE WHEN w.kind = 'opened' THEN 'open' ELSE 'modify' END AND r.status IN ('confirmed', 'failed'))
      ORDER BY w.id LIMIT $1`, [limit, CHAIN_LINK_TTL_HOURS, after])
  let queued = 0
  for (const row of rows) {
    const { rows: records } = await pool.query(
      `SELECT id, status, tx_hash, payload FROM chain_records
        WHERE kind = 'trade' AND position_id = $1 AND payload->>'action' = $2
          AND NOT EXISTS (SELECT 1 FROM telegram_outbox t WHERE t.dedupe_key = 'chain_link:' || chain_records.id)
        ORDER BY id`, [row.position_id, row.kind === 'opened' ? 'open' : 'modify'])
    const record = row.kind === 'opened' ? records[0]
      : records.find(r => sameLevel(r.payload?.stopLoss, row.payload?.sl) && sameLevel(r.payload?.takeProfit, row.payload?.tp))
    if (record?.status === 'confirmed' && record.tx_hash) {
      const client = await pool.connect()
      try {
        await client.query('BEGIN')
        const id = await enqueue(client, { userId: row.user_id, chatId: row.chat_id, kind: 'chain_link', body: 'chain_link',
          dedupeKey: `chain_link:${record.id}`, payloadKind: 'edit_markup', payload: { of: Number(row.id), url: txUrl(chain, record.tx_hash) } })
        await client.query(`UPDATE telegram_outbox SET chain_link = 'queued' WHERE id = $1`, [row.id])
        await client.query('COMMIT')
        if (id) queued++
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {})
        throw error
      } finally { client.release() }
    } else if (row.stale || record?.status === 'failed') {
      await pool.query(`UPDATE telegram_outbox SET chain_link = 'expired' WHERE id = $1`, [row.id])
    }
  }
  return { queued, last: rows.length === limit ? rows.at(-1).id : null }
}

/** Buttons under a trade card: the Arbiscan record (once confirmed) and the
 *  terminal. Telegram accepts only https button links. */
export function tradeMarkup(locale, { arbiscan = null, origin = publicOrigin() } = {}) {
  const m = dict(locale), rows = []
  if (arbiscan && /^https:\/\//.test(arbiscan)) rows.push([{ text: m.arbiscan, url: arbiscan }])
  if (/^https:\/\//.test(origin)) rows.push([{ text: m.openTerminal, url: `${origin}/${TELEGRAM_LOCALES.includes(locale) ? locale : 'en'}/prop/trade` }])
  return rows.length ? { inline_keyboard: rows } : null
}

/* ------------------------------------------------------------------ */
/* sender                                                               */
/* ------------------------------------------------------------------ */

/* A first failure is often a dropped or cold connection: retry after a
   second, then 5, 10, 20 … s up to 15 minutes. */
export const retryDelaySeconds = attempts => attempts <= 1 ? 1 : Math.min(5 * 2 ** (attempts - 2), 900)
const failureText = r => (r.status ? `http_${r.status}${r.description ? `: ${r.description}` : ''}` : r.description || 'network:network_error').slice(0, 200)
const isGone = r => r.status === 403 || (r.status === 400 && /chat not found|user is deactivated|bot was blocked|bot was kicked/i.test(r.description || ''))

/** Stop delivery to a chat that blocked the bot or no longer exists. */
export async function stopChat(db, chatId, status = 'blocked') {
  await db.query(`UPDATE telegram_links SET status=$2, chat_id=NULL, link_code_hash=NULL, link_code_expires_at=NULL, unlinked_at=now(), updated_at=now()
                   WHERE chat_id=$1`, [chatId, status])
  await db.query(`UPDATE telegram_outbox SET status='dropped', lease_until=NULL WHERE chat_id=$1 AND status IN ('pending','sending')`, [chatId])
}

/** One send pass: at most one due message per chat (and none to a chat sent
 *  to within the last second), at most `batch` in all. `chatId` limits the
 *  pass to one chat (the webhook's immediate reply). Claiming is a single
 *  UPDATE on pending rows, so concurrent passes never send a row twice. */
/* Telegram caption limit; a longer card text is sent as a message instead */
export const CAPTION_LIMIT = 1024

/** One outbox row → one Bot API call. A photo card is drawn now from its
 *  stored facts; if drawing fails the same text goes out as a message. */
async function deliver(pool, api, row, { origin, log }) {
  if (row.payload_kind === 'edit_markup') {
    const { rows: [original] } = await pool.query(`SELECT status, message_id, payload FROM telegram_outbox WHERE id=$1`, [row.payload?.of])
    if (original?.status === 'pending' || original?.status === 'sending') return { wait: 2 }
    if (original?.status !== 'sent' || !original.message_id) return { skip: true }
    return api.editMarkup(Number(row.chat_id), Number(original.message_id),
      tradeMarkup(original.payload?.locale, { arbiscan: row.payload?.url, origin }) ?? { inline_keyboard: [] })
  }
  if (row.payload_kind === 'photo' && row.payload && typeof api.sendPhoto === 'function') {
    const markup = tradeMarkup(row.payload.locale, { origin })
    if (row.body.length <= CAPTION_LIMIT) {
      let png = null
      try { png = await renderTradeImage({ ...row.payload, kind: row.payload.card }) } catch (error) {
        log.error?.(`[telegram] trade image failed outbox=${row.id}`, error?.message)
      }
      if (png) {
        const r = await api.sendPhoto(Number(row.chat_id), png, row.body, markup)
        /* a photo Telegram refuses (bad request, not a blocked chat) still goes out as text */
        if (r.ok || r.status !== 400 || isGone(r)) return r
        log.error?.(`[telegram] sendPhoto refused outbox=${row.id} ${failureText(r)}; sending text`)
      }
    }
    return api.sendMessage(Number(row.chat_id), row.body, markup)
  }
  return api.sendMessage(Number(row.chat_id), row.body)
}

export async function sendDue(pool, api, { batch = 25, chatId = null, log = console, origin = publicOrigin() } = {}) {
  await pool.query(`UPDATE telegram_outbox SET status='pending', lease_until=NULL WHERE status='sending' AND lease_until < now()`)
  /* each row is claimed directly before it is sent, so a slow send never uses
     up the lease of the rows behind it */
  const served = [] /* chats of this pass: one message each */
  const claimNext = async () => (await pool.query(
    `UPDATE telegram_outbox o SET status='sending', lease_until=now() + interval '60 seconds', attempts=o.attempts + 1
      WHERE o.id IN (
        SELECT id FROM (
          SELECT DISTINCT ON (p.chat_id) p.id, p.chat_id FROM telegram_outbox p
           WHERE p.status='pending' AND p.next_attempt_at <= now() AND ($1::bigint IS NULL OR p.chat_id = $1) AND NOT (p.chat_id = ANY($2::bigint[]))
           ORDER BY p.chat_id, p.id) s
         WHERE NOT EXISTS (SELECT 1 FROM telegram_outbox x WHERE x.chat_id = s.chat_id
                             AND (x.status = 'sending' OR (x.status = 'sent' AND x.sent_at > now() - interval '1 second')))
         ORDER BY id LIMIT 1)
        AND o.status='pending'
      RETURNING o.id, o.chat_id, o.kind, o.body, o.attempts, o.payload_kind, o.payload`, [chatId, served])).rows[0]
  /* a result is written only while the row still belongs to this claim */
  const own = `status='sending' AND attempts=`
  const results = { sent: 0, retried: 0, failed: 0, dropped: 0 }
  for (let n = 0; n < batch; n++) {
    const row = await claimNext()
    if (!row) break
    served.push(row.chat_id)
    const r = await deliver(pool, api, row, { origin, log })
    if (r.wait) {
      /* an edit waits for its message without spending an attempt */
      await pool.query(`UPDATE telegram_outbox SET status='pending', lease_until=NULL, attempts=attempts - 1,
          next_attempt_at=now() + make_interval(secs => $2) WHERE id=$1 AND ${own}$3`, [row.id, r.wait, row.attempts])
      continue
    }
    if (r.skip) {
      await pool.query(`UPDATE telegram_outbox SET status='dropped', lease_until=NULL WHERE id=$1 AND ${own}$2`, [row.id, row.attempts])
      results.dropped++
      continue
    }
    if (!r.ok) {
      /* every failed attempt is visible in the log and kept in last_failure,
         which a later success does not clear (the token is already scrubbed) */
      const failure = failureText(r)
      const method = row.payload_kind === 'edit_markup' ? 'editMessageReplyMarkup' : row.payload_kind === 'photo' ? 'sendPhoto' : 'sendMessage'
      log.error?.(`[telegram] send failed method=${method} outbox=${row.id} kind=${row.kind} attempt=${row.attempts} ${failure}`)
      await pool.query(`UPDATE telegram_outbox SET last_failure=$2, last_failure_at=now() WHERE id=$1`, [row.id, failure])
    }
    if (r.ok) {
      const messageId = Number(r.result?.message_id)
      await pool.query(`UPDATE telegram_outbox SET status='sent', sent_at=now(), lease_until=NULL, last_error=NULL,
          message_id=coalesce($2, message_id) WHERE id=$1 AND (status='pending' OR ${own}$3)`, [row.id, Number.isSafeInteger(messageId) ? messageId : null, row.attempts])
      results.sent++
    } else if (r.status === 429) {
      const wait = Math.min(Math.max(r.retryAfter || 5, 1), 3600)
      await pool.query(`UPDATE telegram_outbox SET status=CASE WHEN attempts >= 30 THEN 'failed' ELSE 'pending' END, lease_until=NULL,
          next_attempt_at=now() + make_interval(secs => $2), last_error='rate_limited' WHERE id=$1 AND ${own}$3`, [row.id, wait, row.attempts])
      results.retried++
    } else if (isGone(r)) {
      await stopChat(pool, row.chat_id)
      results.dropped++
    } else if (r.status >= 400 && r.status < 500) {
      await pool.query(`UPDATE telegram_outbox SET status='failed', lease_until=NULL, last_error=$2 WHERE id=$1 AND ${own}$3`, [row.id, failureText(r), row.attempts])
      results.failed++
    } else {
      const final = row.attempts >= MAX_ATTEMPTS
      await pool.query(`UPDATE telegram_outbox SET status=$2, lease_until=NULL, next_attempt_at=now() + make_interval(secs => $3), last_error=$4 WHERE id=$1 AND ${own}$5`,
        [row.id, final ? 'failed' : 'pending', retryDelaySeconds(row.attempts), failureText(r), row.attempts])
      results[final ? 'failed' : 'retried']++
    }
  }
  return results
}

/* ------------------------------------------------------------------ */
/* incoming updates (webhook or long poll)                              */
/* ------------------------------------------------------------------ */

const CODE = /^[A-Za-z0-9_-]{16,64}$/

/** Handle one Telegram update. Replies are queued in the outbox. */
export async function handleUpdate(pool, update, { dashboard = null } = {}) {
  if (!Number.isSafeInteger(update?.update_id) || update.update_id < 0) return 'ignored'
  const member = update.my_chat_member
  const blocked = member?.chat?.type === 'private' && ['kicked', 'left'].includes(member.new_chat_member?.status)
  const message = blocked ? member : update.message
  const chatId = message?.chat?.id
  if (message?.chat?.type !== 'private' || !Number.isSafeInteger(chatId) ||
      !Number.isSafeInteger(message.date ?? 0) || (!blocked && typeof message.text !== 'string')) return 'ignored'
  const replyKey = `update:${update.update_id}:${chatId}:${message.date ?? 0}`
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    // Serialize redelivery before touching a link. The outbox entry commits with the command.
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [replyKey])
    const seen = await client.query('SELECT 1 FROM telegram_outbox WHERE dedupe_key=$1', [replyKey])
    let result = 'duplicate'
    if (!seen.rowCount) {
      if (blocked) {
        await stopChat(client, chatId)
        // Record a non-deliverable receipt for membership updates that have no reply.
        await client.query(`INSERT INTO telegram_outbox (chat_id, kind, body, dedupe_key, status)
          VALUES ($1, 'reply', 'blocked', $2, 'dropped')`, [chatId, replyKey])
        result = 'blocked'
      } else result = await handleCommand(client, message, chatId, replyKey, dashboard)
    }
    await client.query('COMMIT')
    return result
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {})
    throw error
  } finally { client.release() }
}

async function handleCommand(client, message, chatId, replyKey, dashboard) {
  const [command, arg] = message.text.trim().split(/\s+/, 2)
  const name = command.toLowerCase().replace(/@\w+$/, '')
  const { rows: [linked] } = await client.query(`SELECT user_id, locale FROM telegram_links WHERE chat_id=$1 AND status='active'`, [chatId])
  const locale = linked?.locale ?? localeFromTelegram(message.from?.language_code)
  const reply = (body, kind = 'reply') => enqueue(client, { userId: linked?.user_id ?? null, chatId, kind, body, dedupeKey: replyKey })

  if (name === '/start' && arg) {
    if (!CODE.test(arg)) { await reply(renderText(locale, 'invalidCode')); return 'invalid_code' }
    const { rows: [link] } = await client.query(
      `SELECT user_id, locale FROM telegram_links WHERE link_code_hash=$1 AND link_code_expires_at > now() FOR UPDATE`, [hashLinkCode(arg)])
    if (!link) { await reply(renderText(locale, 'invalidCode')); return 'invalid_code' }
    /* one chat belongs to one Openfund user: a previous binding of this chat ends */
    await client.query(`UPDATE telegram_links SET status='unlinked', chat_id=NULL, unlinked_at=now(), updated_at=now() WHERE chat_id=$1 AND user_id<>$2`, [chatId, link.user_id])
    await client.query(`UPDATE telegram_links SET chat_id=$2, status='active', link_code_hash=NULL, link_code_expires_at=NULL,
        linked_at=now(), unlinked_at=NULL, updated_at=now() WHERE user_id=$1`, [link.user_id, chatId])
    await enqueue(client, { userId: link.user_id, chatId, kind: 'reply', body: renderText(link.locale, 'linked'), dedupeKey: replyKey })
    return 'linked'
  }
  if (name === '/stop') {
    if (linked) {
      await client.query(`UPDATE telegram_links SET status='unlinked', chat_id=NULL, unlinked_at=now(), updated_at=now() WHERE user_id=$1`, [linked.user_id])
      await client.query(`UPDATE telegram_outbox SET status='dropped' WHERE chat_id=$1 AND status='pending'`, [chatId])
    }
    await reply(renderText(locale, 'stopped'))
    return 'stopped'
  }
  if (name === '/status') {
    if (!linked) { await reply(renderText(locale, 'notLinked')); return 'not_linked' }
    const summaries = await accountSummaries(client, linked.user_id)
    await reply(renderDashboard(locale, summaries, await dashboardStates(dashboard, linked.user_id, summaries)), 'status')
    return 'status'
  }
  if (name === '/positions') {
    if (!linked) { await reply(renderText(locale, 'notLinked')); return 'not_linked' }
    const summaries = await accountSummaries(client, linked.user_id)
    await reply(renderPositions(locale, summaries, await dashboardStates(dashboard, linked.user_id, summaries)), 'positions')
    return 'positions'
  }
  await reply(renderText(locale, 'help'))
  return 'help'
}

const safeEqual = (a, b) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b))
  return x.length === y.length && crypto.timingSafeEqual(x, y)
}

/* ------------------------------------------------------------------ */
/* HTTP routes                                                          */
/* ------------------------------------------------------------------ */

export function telegramRoutes({ pool, requireAuth, limit = () => (req, res, next) => next(), config = telegramConfig(), api = null, dashboard = null, log = console }) {
  const router = Router()

  /* Telegram → Openfund. Authenticated by the webhook secret header only. */
  router.post('/telegram/webhook', wrap(async (req, res) => {
    if (!config.configured || config.mode !== 'webhook') throw fail(404, 'not_found')
    if (!safeEqual(req.get('x-telegram-bot-api-secret-token') || '', config.secret)) throw fail(401, 'unauthorized')
    try {
      if (await handleUpdate(pool, req.body, { dashboard }) === 'ignored') return res.json({ ok: true })
    } catch {
      log.error?.('[telegram] update failed')
      return res.status(503).json({ ok: false })
    }
    res.json({ ok: true })
    /* send the reply now rather than on the sender's next pass; the regular
       sender still delivers it if this attempt fails or this process stops */
    const chatId = Number(req.body?.message?.chat?.id)
    if (api && req.body?.message?.chat?.type === 'private' && Number.isSafeInteger(chatId))
      sendDue(pool, api, { batch: 1, chatId, log }).catch(error => log.error?.('[telegram] immediate send failed', scrub(error?.message, config.token)))
  }))

  const view = async userId => {
    const { rows: [link] } = await pool.query(
      `SELECT status, locale, preferences, link_code_expires_at, linked_at FROM telegram_links WHERE user_id=$1`, [userId])
    const pending = link?.link_code_expires_at && new Date(link.link_code_expires_at) > new Date()
    return { available: config.configured, botUsername: config.configured ? config.username : null,
      status: link?.status ?? 'none', locale: link?.locale ?? null, preferences: prefsOf(link),
      linkedAt: link?.linked_at ?? null, linkExpiresAt: pending ? link.link_code_expires_at : null }
  }

  router.get('/notifications/telegram', limit(60), requireAuth, wrap(async (req, res) => {
    res.set('Cache-Control', 'no-store').json(await view(req.user.user_id))
  }))

  router.post('/notifications/telegram/link', limit(10), requireAuth, wrap(async (req, res) => {
    if (!config.configured) throw fail(503, 'telegram_not_configured')
    const locale = TELEGRAM_LOCALES.includes(req.body?.locale) ? req.body.locale : 'en'
    const code = crypto.randomBytes(16).toString('base64url')
    const expires = new Date(Date.now() + LINK_CODE_TTL_MS)
    await pool.query(
      `INSERT INTO telegram_links (user_id, status, locale, link_code_hash, link_code_expires_at) VALUES ($1,'pending',$2,$3,$4)
       ON CONFLICT (user_id) DO UPDATE SET locale=EXCLUDED.locale, link_code_hash=EXCLUDED.link_code_hash,
         link_code_expires_at=EXCLUDED.link_code_expires_at, updated_at=now(),
         status=CASE WHEN telegram_links.status='active' THEN 'active' ELSE 'pending' END`,
      [req.user.user_id, locale, hashLinkCode(code), expires])
    res.set('Cache-Control', 'no-store').json({ url: `https://t.me/${config.username}?start=${code}`, expiresAt: expires.toISOString() })
  }))

  router.patch('/notifications/telegram', limit(30), requireAuth, wrap(async (req, res) => {
    const { locale, preferences } = req.body || {}
    if (locale !== undefined && !TELEGRAM_LOCALES.includes(locale)) throw fail(400, 'invalid_locale')
    if (preferences !== undefined && (!preferences || typeof preferences !== 'object' || Array.isArray(preferences)
      || Object.entries(preferences).some(([k, v]) => !(k in TELEGRAM_PREFERENCES) || typeof v !== 'boolean'))) throw fail(400, 'invalid_preferences')
    const { rowCount } = await pool.query(
      `UPDATE telegram_links SET locale=coalesce($2, locale), preferences=preferences || coalesce($3::jsonb, '{}'::jsonb), updated_at=now() WHERE user_id=$1`,
      [req.user.user_id, locale ?? null, preferences ? JSON.stringify(preferences) : null])
    if (!rowCount) throw fail(404, 'telegram_not_linked')
    res.set('Cache-Control', 'no-store').json(await view(req.user.user_id))
  }))

  router.delete('/notifications/telegram', limit(10), requireAuth, wrap(async (req, res) => {
    await pool.query(`UPDATE telegram_outbox SET status='dropped' WHERE user_id=$1 AND status='pending'`, [req.user.user_id])
    await pool.query(`UPDATE telegram_links SET status='unlinked', chat_id=NULL, link_code_hash=NULL, link_code_expires_at=NULL,
        unlinked_at=now(), updated_at=now() WHERE user_id=$1`, [req.user.user_id])
    res.set('Cache-Control', 'no-store').json(await view(req.user.user_id))
  }))
  return router
}

/* ------------------------------------------------------------------ */
/* workers                                                              */
/* ------------------------------------------------------------------ */

/** Start the relay, risk scan, sender and (polling mode) update loop.
 *  Each loop logs and continues on error; none touches the engine. */
export function startTelegram(pool, { config = telegramConfig(), api = createTelegramApi({ token: config.token }),
  relayMs = 1_000, riskMs = 30_000, sendMs = 1_100, chainMs = 5_000, dashboard = null, log = console } = {}) {
  if (!config.configured) return () => {}
  const timers = []
  const loop = (name, ms, fn) => {
    let running = false
    const timer = setInterval(async () => {
      if (running) return
      running = true
      try { await fn() } catch (error) { log.error?.(`[telegram] ${name} failed`, scrub(error?.message, config.token)) } finally { running = false }
    }, ms)
    timer.unref?.()
    timers.push(timer)
  }
  /* send at once when something was queued, rather than on the next pass;
     one wake-up at a time, and the regular pass still delivers anything left */
  let sending = null
  const wake = () => { sending ??= sendDue(pool, api, { log }).catch(error => log.error?.('[telegram] send failed', scrub(error?.message, config.token))).finally(() => { sending = null }) }
  loop('relay', relayMs, () => relayTradingEvents(pool, { onQueued: wake }))
  loop('chain', chainMs, async () => { if (await relayChainLinks(pool)) wake() })
  loop('risk', riskMs, async () => { if (await scanRiskWarnings(pool)) wake(); if (await queueDailySummaries(pool, { dashboard })) wake() })
  loop('send', sendMs, () => sendDue(pool, api, { log }))
  let stopped = false
  if (config.mode === 'polling') (async () => {
    let offset = 0
    while (!stopped) {
      const r = await api.call('getUpdates', { offset, timeout: 25, allowed_updates: ['message', 'my_chat_member'] }, { timeout: 35_000 })
      if (!r.ok) { log.error?.('[telegram] getUpdates failed', r.status, r.description); await new Promise(done => setTimeout(done, 5_000).unref?.()); continue }
      for (const update of r.result || []) {
        if (!Number.isSafeInteger(update?.update_id)) continue
        try {
          await handleUpdate(pool, update, { dashboard })
          offset = Math.max(offset, update.update_id + 1)
        } catch {
          log.error?.('[telegram] update failed')
          await new Promise(done => setTimeout(done, 1_000).unref?.())
          break
        }
      }
      if (r.result?.length) wake()
    }
  })()
  log.log?.(`[telegram] channel started (${config.mode})`)
  return () => { stopped = true; timers.forEach(clearInterval) }
}
