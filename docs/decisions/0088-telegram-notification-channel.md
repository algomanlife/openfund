# ADR 0088 — Telegram notification channel

- Status: Requested by the owner (2026-12-14: send trade status, stop loss,
  take profit, near-fail warnings, the details of each trade and account
  information to the user's Telegram, which the user adds from the
  notification settings). Design approved by the owner on 2026-12-14, with a
  Telegram button added beside the terminal account switch. Implemented on
  `agent/claude/telegram-notifications`. Not merged, released or deployed.
- Amended 2026-12-16 (owner-approved second stage): stop loss / take profit
  changes, every in-app notification kind, an account dashboard in `/status`,
  `/positions` and the daily summary, and a faster relay (items 3, 5, 6);
  trade cards with the Arbiscan link of the on-chain trade record (item 8).
- Extends: the in-app notifications of `apps/backend/notifications.js`
  (outbound adapters). Trading, evaluation and challenge rules are unchanged;
  `apps/backend/engine.js` is not modified.

## Context

Openfund notified traders only in the in-app inbox. Prop traders asked for
their trading events where they already are, and the owner chose Telegram.
Telegram must never be able to delay, fail or change a trade, and its rate
limits (about 30 messages per second overall, about one per second per chat,
`429 retry_after`) must be respected across restarts.

## Decision

1. **Linking.** A signed-in user asks `POST /notifications/telegram/link` for a
   one-time code (16 random bytes, base64url, valid 10 minutes). Only its
   SHA-256 hash is stored in `telegram_links`. The user opens
   `https://t.me/<bot>?start=<code>`; the bot binds that **private** chat to
   the user, clears the code and replies in the locale chosen on the site. One
   chat belongs to one user. `/stop`, unlinking on the site, removing the bot
   (`my_chat_member` kicked/left) or Telegram answering 403 / chat not found
   end delivery and drop queued messages.
2. **Updates by webhook.** Production receives updates at
   `POST /telegram/webhook`, accepted only with the registered
   `X-Telegram-Bot-Api-Secret-Token` (constant-time compare). The owner
   registers it with `npm run telegram:set-webhook -- --origin <https host>`.
   Long polling (`TELEGRAM_UPDATES_MODE=polling`) exists for local development
   only: it conflicts with a webhook and with more than one instance.
3. **Committed sources only.** Nothing runs inside a trade transaction.
   - A relay reads the append-only `trading_events` table with its own cursor
     (`notification_relay_state` row `telegram_trading_events`, started at the
     current tip so history is never replayed). `order_filled` becomes
     "position opened"; `position_closed` becomes manual / partial close,
     stop loss, take profit, or a system close (liquidation, challenge
     settlement, holding limit); `protection_updated` (written by
     `updateProtection` after the levels change) becomes "stop loss / take
     profit updated" with the committed levels, unless the position has
     closed since. The relay runs every second and wakes the sender when it
     queues a message. Events whose transaction started less than 3 seconds
     ago wait for the next pass so a transaction that took a lower id but
     committed later is not skipped (15 seconds before 2026-12-16).
   - A near-fail scan (every 30 s) reads the latest `challenge_equity_days`
     row and `challenge_trailing`, and applies the rules of record through
     `evaluateRules`, so the thresholds are exactly the ones that fail the
     challenge (daily basis, static or trailing floor). It warns at **70%**
     and **90%** of the daily and the maximum loss limit, once per level per
     UTC+3 day (daily) or per challenge (maximum); falling below **50%**
     re-arms the warning (`telegram_risk_alerts`).
   - Every in-app notification reaches Telegram: `server.js` registers the
     Telegram adapter as a default adapter of `notify()`, so challenge
     results, purchases, payouts, support replies, tournaments and any later
     kind queue a message in the caller's transaction (savepoint) and commit
     with the notification. `NOTIFICATION_FORWARD` maps each kind to its
     preference group; a test fails when a kind has none. Only a reference
     code and an amount are forwarded, never a support subject or a note.
   - An opt-in daily summary is queued once per UTC+3 day in its first hour;
     `/status` answers with the same dashboard and `/positions` lists the open
     positions.
   - Controlled-test challenges never send.
4. **Persisted, rate-limited delivery.** Every message is inserted into
   `telegram_outbox` first (dedupe key per source event). The sender claims
   with a lease, at most one due message per chat and none to a chat sent to
   in the last second, at most 25 per pass (about one pass per second). 429
   waits `retry_after`; a first 5xx or network error is retried after one
   second, later ones back off 5 s × 2ⁿ up to 15 minutes for 8 attempts;
   other 4xx fail; 403 stops the chat. Requests share one keep-alive HTTPS
   connection, the webhook sends its reply right after queuing it, and every
   failed attempt is logged (token scrubbed) and kept in `last_failure`
   (amended 2026-12-16 after a first production reply took 7.2 s).
5. **Content and language.** Messages carry market, side, size, entry, exit,
   leverage, margin, SL/TP, net PnL, balance, equity and the loss room left.
   `/status`, `/positions` and the daily summary read the same server state as
   the terminal (`engine.state`): balance, equity, floating PnL at the live
   mark, open positions, daily and maximum loss used and left, profit-target
   progress, trading days and status, stamped with the time of that state. If
   the state cannot be read, the stored summary is sent instead.
   Accounts are labelled by kind, size, phase and the last four hex digits of
   the id. No wallet, e-mail, token or full id. Templates exist for all eight
   interface locales; the user picks the language (default: the page locale).
6. **Preferences.** `opened`, `closed`, `sl`, `tp`, `auto_close`,
   `protection`, `near_fail`, `challenge`, `purchases`, `payouts`, `support`,
   `tournaments` (on by default) and `daily_summary` (off).
7. **Configuration.** `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET` (secrets)
   and `TELEGRAM_BOT_USERNAME` are `sync: false`. Without them the channel is
   off and the inbox says it opens soon. The token never appears in logs or
   returned errors. Workers run with the `engine` role; Backstage shows the
   queue as the `telegram` worker (stalled after 10 minutes without a send
   while messages are due).

8. **Trade cards and the on-chain record.** "Position opened" and "stop loss /
   take profit updated" are sent as a picture (`sendPhoto`, multipart upload)
   with the message as its caption (Telegram allows 1024 characters; a longer
   text goes out as a message). The outbox row stores the committed facts in
   `payload` (`payload_kind = 'photo'`); `apps/backend/trade-image.js` draws
   the 1200×675 PNG at send time on the certificate renderer
   (`@napi-rs/canvas`), with only Ubuntu and Dastkhat, the official mark at its
   own proportions and right-to-left layout for Persian and Arabic; a Chinese
   chat gets an English card because no CJK face is allowed. No image bytes
   are stored. If drawing fails, or Telegram refuses the photo with 400, the
   same text is sent as a message. A button opens the terminal
   (`/<locale>/prop/trade`, https origins only). For challenge accounts the
   card waits (`chain_link = 'waiting'`) for the on-chain trade record that
   `openfund_chain_trade` queues in the same transaction (`open`, or `modify`
   with the same levels). Once `chain-records.js` confirms it with a tx hash,
   an `edit_markup` row adds "View on Arbiscan"
   (`<CHAIN_RECORDS_EXPLORER_URL>/tx/<hash>`) to the sent message
   (`editMessageReplyMarkup`, using the stored `message_id`); each record is
   used once. A record that fails or is not confirmed within 24 hours leaves
   the card without the link. Free trials and controlled-test challenges have
   no on-chain record, so no link is shown or invented (owner decision
   2026-12-16).

## Consequences

- A Telegram outage or a blocked bot only fills or drops outbox rows; trading
  and the in-app inbox are unaffected.
- Delivery is near-real-time (relay every second plus the 3 s settle window,
  about 3–4 s after the trade; 15–21 s before 2026-12-16), not instant. A trade transaction open for longer than the settle window
  could be missed by the cursor; trade transactions are short and locked per
  account, so this is accepted.
- Messages are queued in the user's language at the time of the event.
- The Arbiscan link arrives seconds to minutes after the card, when the
  testnet record confirms; it points to Arbitrum Sepolia records of a
  simulated account, not to a real trade.
- Perpetual (wallet) trading is out of scope; only Prop accounts are covered.
- Translations other than Persian and English are dictionary drafts for the
  owner's translator to review.
