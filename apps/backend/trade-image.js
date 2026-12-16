/**
 * Server-rendered trade cards for Telegram (ADR 0088, second stage).
 *
 * One PNG per committed "position opened" or "stop loss / take profit
 * updated" event, drawn on the same headless Skia canvas as the certificate
 * images (@napi-rs/canvas, already a backend dependency). Only the bundled
 * Ubuntu and Dastkhat faces are registered and named, the official mark
 * (`mark.svg`) is drawn at its own aspect ratio, and Persian and Arabic are
 * laid out right to left. Every figure comes from the stored event payload;
 * nothing is fetched or estimated here.
 */
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas'
import { TELEGRAM_MESSAGES } from './telegram-messages.js'

export const TRADE_IMAGE_WIDTH = 1200
export const TRADE_IMAGE_HEIGHT = 675

/* the source tree has public/assets; the release payload ships the built react/assets */
const asset = name => {
  for (const base of ['../web-react/public/assets/', '../../react/assets/']) {
    const path = fileURLToPath(new URL(base + name, import.meta.url))
    if (fs.existsSync(path)) return path
  }
  throw new Error(`trade_image_asset_missing ${name}`)
}

let assets
const loadAssets = () => assets ??= (async () => {
  for (const [file, family] of [['ubuntu-400.ttf', 'Ubuntu Trade 400'], ['ubuntu-700.ttf', 'Ubuntu Trade 700'],
    ['fonts/dastkhat/Dastkhat-Variable.woff2', 'Dastkhat Trade']])
    if (!GlobalFonts.registerFromPath(asset(file), family)) throw new Error(`trade_image_font_failed ${file}`)
  return { mark: await loadImage(asset('mark.svg')) }
})().catch(error => { assets = undefined; throw error })

/* Ubuntu has no CJK glyphs and only Ubuntu / Dastkhat may be used, so a
   Chinese chat gets an English card (its caption stays Chinese). */
export const imageLocale = locale => (locale === 'zh-CN' || !TELEGRAM_MESSAGES[locale] ? 'en' : locale)
const numberTag = locale => (locale === 'fa' ? 'fa-IR' : locale === 'en' ? 'en-GB' : locale)

const COLORS = Object.freeze({
  top: '#0f2a22', bottom: '#050d0b', panel: 'rgba(255,255,255,0.05)', line: 'rgba(130,231,189,0.22)',
  text: '#f4fffa', soft: '#b9cbc2', accent: '#82e7bd', long: '#3ddc97', short: '#ff6b6b',
})

/**
 * PNG bytes of a trade card.
 * @param {{ kind: 'opened'|'protection', locale: string, account: string, market: string, side: 'long'|'short',
 *   leverage?: number|string, quantity?: string, entry?: string, margin?: string|null, sl?: string|null, tp?: string|null, at?: string }} trade
 */
export async function renderTradeImage(trade) {
  const { mark } = await loadAssets()
  const locale = imageLocale(trade.locale)
  const m = TELEGRAM_MESSAGES[locale]
  const rtl = locale === 'fa' || locale === 'ar'
  const W = TRADE_IMAGE_WIDTH, H = TRADE_IMAGE_HEIGHT, pad = 64
  const canvas = createCanvas(W, H)
  const ctx = canvas.getContext('2d')
  const font = (size, weight = 400) => `${weight >= 600 ? 700 : 400} ${size}px 'Ubuntu Trade ${weight >= 600 ? 700 : 400}', 'Dastkhat Trade'`
  const num = new Intl.NumberFormat(numberTag(locale), { maximumFractionDigits: 8 })
  const money = new Intl.NumberFormat(numberTag(locale), { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const ok = v => v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v))
  /* LRI…PDI keeps a number or a market symbol whole inside a right-to-left line */
  const iso = text => (rtl ? `⁦${text}⁩` : text)
  const price = v => (ok(v) ? iso(num.format(Number(v))) : m.none)
  /* in Dastkhat a middle dot reads like the Persian zero (۰), so right-to-left
     cards separate with a bar, and Latin segments ($10,000, #9c1e) are isolated */
  const sep = rtl ? ' | ' : ' · '
  const label = text => String(text).split(' · ').map(part => (/[\u0600-\u06FF]/.test(part) ? part : iso(part))).join(sep)

  const bg = ctx.createLinearGradient(0, 0, W, H)
  bg.addColorStop(0, COLORS.top); bg.addColorStop(1, COLORS.bottom)
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H)
  ctx.direction = rtl ? 'rtl' : 'ltr'
  ctx.textBaseline = 'alphabetic'
  const start = rtl ? W - pad : pad, end = rtl ? pad : W - pad
  const alignStart = rtl ? 'right' : 'left', alignEnd = rtl ? 'left' : 'right'

  /* header: the official mark at its own aspect ratio, the word mark and the event */
  const markH = 52, markW = markH * ((mark.width || 1) / (mark.height || 1))
  ctx.drawImage(mark, rtl ? W - pad - markW : pad, pad - 8, markW, markH)
  ctx.fillStyle = COLORS.text; ctx.font = font(30, 700); ctx.textAlign = alignStart
  ctx.fillText('Openfund', rtl ? W - pad - markW - 16 : pad + markW + 16, pad + 30)
  ctx.fillStyle = COLORS.accent; ctx.font = font(30, 700); ctx.textAlign = alignEnd
  ctx.fillText(trade.kind === 'protection' ? m.protectionUpdated : m.opened, end, pad + 30)

  /* market, side and leverage */
  const sideColor = trade.side === 'short' ? COLORS.short : COLORS.long
  ctx.textAlign = alignStart; ctx.fillStyle = COLORS.text; ctx.font = font(72, 700)
  ctx.fillText(iso(String(trade.market)), start, 210)
  const marketWidth = ctx.measureText(iso(String(trade.market))).width
  const chip = `${trade.side === 'short' ? m.short : m.long}${ok(trade.leverage) ? `${sep}${iso(`${num.format(Number(trade.leverage))}×`)}` : ''}`
  ctx.font = font(30, 700)
  const chipW = ctx.measureText(chip).width + 40, chipX = rtl ? start - marketWidth - 28 - chipW : start + marketWidth + 28
  ctx.fillStyle = sideColor + '2e'; ctx.strokeStyle = sideColor; ctx.lineWidth = 2
  ctx.beginPath(); ctx.roundRect(chipX, 166, chipW, 54, 27); ctx.fill(); ctx.stroke()
  ctx.fillStyle = sideColor; ctx.textAlign = 'center'; ctx.fillText(chip, chipX + chipW / 2, 204)

  /* figures */
  const cells = [[m.size, price(trade.quantity)], [m.entry, price(trade.entry)],
    [m.stopLoss, price(trade.sl), ok(trade.sl) && COLORS.short], [m.takeProfit, price(trade.tp), ok(trade.tp) && COLORS.long]]
  if (trade.kind === 'opened' && ok(trade.margin)) cells.splice(1, 0, [m.margin, iso(`${money.format(Number(trade.margin))} USD`)])
  const top = 270, cellH = 150, gap = 20, cols = cells.length, cellW = (W - 2 * pad - gap * (cols - 1)) / cols
  cells.forEach(([name, value, color], i) => {
    const x = rtl ? W - pad - (i + 1) * cellW - i * gap : pad + i * (cellW + gap)
    ctx.fillStyle = COLORS.panel; ctx.strokeStyle = COLORS.line; ctx.lineWidth = 1.5
    ctx.beginPath(); ctx.roundRect(x, top, cellW, cellH, 18); ctx.fill(); ctx.stroke()
    const tx = rtl ? x + cellW - 24 : x + 24
    ctx.textAlign = alignStart
    ctx.fillStyle = COLORS.soft; ctx.font = font(24); ctx.fillText(name, tx, top + 50)
    ctx.fillStyle = color || COLORS.text
    let size = 40
    ctx.font = font(size, 700)
    while (ctx.measureText(value).width > cellW - 48 && size > 22) { size -= 2; ctx.font = font(size, 700) }
    ctx.fillText(value, tx, top + 112)
  })

  /* footer: account label, simulated-account notice and the event time */
  ctx.fillStyle = COLORS.soft; ctx.font = font(26); ctx.textAlign = alignStart
  ctx.fillText(`${m.account}: ${label(trade.account)}`, start, H - pad - 44)
  ctx.font = font(22); ctx.fillText(m.simulated, start, H - pad)
  if (trade.at && Number.isFinite(Date.parse(trade.at))) {
    ctx.textAlign = alignEnd
    ctx.fillText(iso(`${new Date(trade.at).toISOString().slice(0, 16).replace('T', ' ')} UTC`), end, H - pad)
  }
  return canvas.encode('png')
}
