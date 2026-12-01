/* The certificate drawing, shared by the browser preview/download
 * (apps/web-react/src/features/certificates/export.ts) and the server image
 * recorded on chain (apps/backend/certificate-image.js), so both are the same
 * design. The caller supplies the canvas, the loaded mark, the QR code, the
 * copy and the font stack; this module only draws. */
export const CERTIFICATE_SIZE = 2000
/* One square composition, one finish per kind: silver (purchase), mint (completion), lime (payout), and the ADR 0062 kinds below. */
export const PALETTES = {
  purchase: { top: '#4a4f4c', mid: '#0b1a16', glow: '#9fd9c0', accent: '#82e7bd', soft: '#b9cbc2', metal: ['#f8fffb', '#a9b8b1', '#ffffff', '#6f8a7f', '#e9fff5', '#b4c9c0', '#f3fff9'] },
  completion: { top: '#24463a', mid: '#061511', glow: '#82e7bd', accent: '#82e7bd', soft: '#b9cbc2', metal: ['#effff7', '#82e7bd', '#ffffff', '#3c8f6c', '#d9fff0', '#82e7bd', '#f4fffa'] },
  payout: { top: '#3f4a17', mid: '#0c1206', glow: '#c6ff52', accent: '#c6ff52', soft: '#cfd9b8', metal: ['#fbffef', '#c6ff52', '#ffffff', '#6d8a2a', '#f4ffd6', '#b9f04a', '#fdfff4'] },
  /* ADR 0062: Free Trial start (sky), phase pass (teal), Free Trial pass (violet) */
  trial: { top: '#1f3a4a', mid: '#061019', glow: '#8fd3ff', accent: '#8fd3ff', soft: '#b8cad6', metal: ['#f2fbff', '#8fd3ff', '#ffffff', '#3f7a9c', '#dff4ff', '#9bd8ff', '#f6fcff'] },
  stage_pass: { top: '#1d4446', mid: '#051314', glow: '#6fe3d6', accent: '#6fe3d6', soft: '#b5d0cd', metal: ['#effffd', '#6fe3d6', '#ffffff', '#2f8a80', '#d6fffa', '#7be9dd', '#f4fffe'] },
  trial_pass: { top: '#352a4d', mid: '#0d0918', glow: '#c3a6ff', accent: '#c3a6ff', soft: '#cbc2db', metal: ['#f8f3ff', '#c3a6ff', '#ffffff', '#6d55a3', '#ece2ff', '#c9b0ff', '#fbf8ff'] },
}

/** Draw the Openfund mark with a brushed-metal gradient and a soft glow. */
function metalMark(createCanvas, ctx, mark, x, y, w, h, palette, glow) {
  const layer = createCanvas(Math.ceil(w), Math.ceil(h))
  const l = layer.getContext('2d')
  const g = l.createLinearGradient(0, 0, w, h * 0.55)
  palette.metal.forEach((color, i) => g.addColorStop(i / (palette.metal.length - 1), color))
  l.fillStyle = g; l.fillRect(0, 0, w, h)
  l.globalCompositeOperation = 'destination-in'; l.drawImage(mark, 0, 0, w, h)
  ctx.save()
  if (glow) { ctx.shadowColor = palette.glow + '88'; ctx.shadowBlur = w * 0.12 }
  ctx.drawImage(layer, x, y)
  ctx.restore()
}
/** Split text into lines no wider than `max` using the canvas shaping engine. */
function wrap(ctx, text, max) {
  const words = text.split(/\s+/), lines = []
  let current = ''
  for (const word of words) {
    const next = current ? `${current} ${word}` : word
    if (ctx.measureText(next).width > max && current) { lines.push(current); current = word } else current = next
  }
  if (current) lines.push(current)
  return lines
}
/* amounts and dates use the same digits as the language of the certificate */
const numberLocale = locale => locale === 'fa' ? 'fa-IR' : locale === 'en' ? 'en-GB' : locale
const money = (amount, currency, locale) => {
  const value = Number(amount).toLocaleString(numberLocale(locale), { minimumFractionDigits: Number(amount) % 1 ? 2 : 0, maximumFractionDigits: 2 })
  /* LRI…PDI keeps the currency sign on the correct side inside RTL lines */
  return '⁦' + (currency === 'USD' ? `$${value}` : `${value} ${currency}`) + '⁩'
}

/**
 * Paint a certificate on `canvas`. With `certificate` it is the issued record
 * (holder, amount, dates, serial and a QR code); without it the canvas is an
 * anonymous template preview: placeholder bars, no identity, no amount, no
 * serial and no QR code.
 */
export function drawCertificate({ canvas, createCanvas, mark, qr, certificate, kind, locale, t, fontStack }) {
  const S = CERTIFICATE_SIZE, u = S / 100, p = PALETTES[kind]
  canvas.width = S; canvas.height = S
  const ctx = canvas.getContext('2d')
  const rtl = locale === 'fa' || locale === 'ar'
  const font = (size, weight = 500) => `${weight} ${size}px ${fontStack(weight)}`
  ctx.direction = rtl ? 'rtl' : 'ltr'

  // background: vertical wash, glow behind the emblem, faint engineering grid
  const bg = ctx.createLinearGradient(0, 0, 0, S)
  bg.addColorStop(0, p.top); bg.addColorStop(0.46, p.mid); bg.addColorStop(1, '#030504')
  ctx.fillStyle = bg; ctx.fillRect(0, 0, S, S)
  const glow = ctx.createRadialGradient(S / 2, 30 * u, 0, S / 2, 30 * u, 52 * u)
  glow.addColorStop(0, p.glow + '3a'); glow.addColorStop(1, p.glow + '00')
  ctx.fillStyle = glow; ctx.fillRect(0, 0, S, S)
  ctx.save(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2
  for (let i = 6 * u; i < S; i += 6 * u) {
    const fade = Math.max(0, 1 - Math.hypot(i - S / 2, 0) / (55 * u))
    ctx.globalAlpha = 0.035 * fade
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 70 * u); ctx.stroke()
    if (i < 70 * u) { ctx.globalAlpha = 0.035 * Math.max(0, 1 - Math.abs(i - 30 * u) / (40 * u)); ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(S, i); ctx.stroke() }
  }
  ctx.restore()

  // corners mirror with the reading direction: emblem at the start, QR at the end
  const start = (x, w) => rtl ? S - x - w : x
  const box = 9.5 * u, bx = start(6.5 * u, box), by = 6 * u
  ctx.strokeStyle = '#ffffff2e'; ctx.lineWidth = 3; ctx.strokeRect(bx, by, box, box)
  ctx.fillStyle = '#ffffff08'; ctx.fillRect(bx, by, box, box)
  metalMark(createCanvas, ctx, mark, bx + (box - 5.6 * u) / 2, by + (box - 6.2 * u) / 2, 5.6 * u, 6.2 * u, PALETTES.purchase, false)
  const qs = 11.5 * u, qx = rtl ? 6.5 * u : S - 6.5 * u - qs, qy = 6 * u
  if (qr) {
    ctx.fillStyle = '#ffffff'; ctx.fillRect(qx, qy, qs, qs); ctx.drawImage(qr, qx, qy, qs, qs)
    ctx.fillStyle = p.soft; ctx.font = font(1.7 * u); ctx.textAlign = 'center'
    ctx.save(); ctx.direction = 'ltr'
    ctx.fillText(certificate.serial.slice(0, 8).toUpperCase().split('').join(' '), qx + qs / 2, qy + qs + 3 * u)
    ctx.restore()
  } else {
    ctx.save(); ctx.setLineDash([12, 10]); ctx.strokeStyle = '#ffffff44'; ctx.strokeRect(qx, qy, qs, qs); ctx.setLineDash([])
    const cell = (qs - 4.2 * u) / 2
    for (const [cx, cy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { ctx.strokeStyle = '#ffffff30'; ctx.lineWidth = 0.6 * u; ctx.strokeRect(qx + 1.4 * u + cx * (cell + 1.4 * u), qy + 1.4 * u + cy * (cell + 1.4 * u), cell, cell) }
    ctx.restore()
  }

  // hero emblem
  const mw = 25 * u, mh = mw * 644 / 581
  metalMark(createCanvas, ctx, mark, (S - mw) / 2, 8 * u, mw, mh, p, true)

  const bar = (cx, y, w, h, color = '#ffffff26') => {
    ctx.save(); ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(cx - w / 2, y - h / 2, w, h, h / 2); ctx.fill(); ctx.restore()
  }
  const line = (text, y, size, color, weight = 500, max = 84 * u) => {
    ctx.font = font(size, weight); let actual = size
    while (ctx.measureText(text).width > max && actual > 16) ctx.font = font(--actual, weight)
    ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.fillText(text, S / 2, y)
  }
  const paragraph = (text, y, size, color, weight, max, lh = 1.55) => {
    ctx.font = font(size, weight); ctx.fillStyle = color; ctx.textAlign = 'center'
    const lines = wrap(ctx, text, max)
    lines.forEach((l, i) => ctx.fillText(l, S / 2, y + i * size * lh))
    return y + lines.length * size * lh
  }
  const titleColor = kind === 'payout' ? '#e9ffc4' : '#cdf5e3'
  const payout = kind === 'payout'
  let y = payout ? 47 * u : 45 * u
  line(t(`${kind}Title`), y, payout ? 5 * u : 4.4 * u, titleColor, 500)
  y += payout ? 4.5 * u : 4.6 * u
  if (!payout) { line(t('lead'), y, 2.6 * u, p.soft); y += 6.5 * u } else y += 4 * u
  if (certificate) line(certificate.holder, y, 6.6 * u, '#f7faf8', 700)
  else bar(S / 2, y - 2.2 * u, 34 * u, 5 * u)
  y += payout ? 9 * u : 5.6 * u
  if (!payout) {
    y = paragraph(t(`${kind}Body`), y, 2.25 * u, '#eef5f1', 700, 74 * u) + 1.8 * u
    const label = `${t('accountSize')}:`
    ctx.font = font(3.4 * u)
    if (certificate) line(`${label} ${money(certificate.amount, certificate.currency, locale)}  ·  ⁨${certificate.plan}⁩`, y, 3.2 * u, p.soft)
    else { line(label, y, 3.4 * u, p.soft); bar(S / 2, y + 4.2 * u, 16 * u, 3.6 * u, p.accent + '44') }
  } else {
    line(t('totalPayout'), y, 4.2 * u, p.soft)
    y += 10 * u
    if (certificate) line(money(certificate.amount, certificate.currency, locale), y, 10 * u, p.accent, 700)
    else bar(S / 2, y - 3.4 * u, 26 * u, 8 * u, p.accent + '44')
    if (certificate) line(certificate.plan, y + 5 * u, 2.6 * u, p.soft)
  }

  // disclaimer, serial and footer
  // the disclaimer is anchored above the serial, however many lines it wraps to
  ctx.font = font(1.6 * u); const legalLines = wrap(ctx, t('legal'), 82 * u).length
  paragraph(t('legal'), 86.4 * u - (legalLines - 1) * 1.6 * u * 1.6, 1.6 * u, '#ffffff8c', 500, 82 * u, 1.6)
  const fy = 94 * u
  ctx.strokeStyle = '#ffffff30'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(S / 2, fy - 3 * u); ctx.lineTo(S / 2, fy + 2 * u); ctx.stroke()
  ctx.font = font(2.2 * u); ctx.fillStyle = '#ffffffcc'
  ctx.textAlign = rtl ? 'right' : 'left'
  ctx.save(); ctx.direction = 'ltr'; ctx.textAlign = rtl ? 'right' : 'left'; ctx.fillText('openfund.cloud', rtl ? S - 7 * u : 7 * u, fy); ctx.restore()
  const date = (s) => new Date(s).toLocaleDateString(numberLocale(locale), { year: 'numeric', month: 'short', day: '2-digit', timeZone: 'UTC' })
  ctx.textAlign = rtl ? 'left' : 'right'
  const dateX = rtl ? 7 * u : S - 7 * u
  if (certificate) ctx.fillText(`${t('issueDate')}: ${date(certificate.issuedAt)}`, dateX, fy)
  else {
    const label = `${t('issueDate')}:`; ctx.fillText(label, rtl ? dateX + 14 * u : dateX - 14 * u, fy)
    bar(rtl ? dateX + 6.5 * u : dateX - 6.5 * u, fy - 0.8 * u, 13 * u, 2.2 * u)
  }
  if (certificate) { ctx.font = font(1.45 * u); ctx.fillStyle = '#ffffff6b'; ctx.textAlign = 'center'; ctx.save(); ctx.direction = 'ltr'; ctx.fillText(certificate.serial, S / 2, 89.6 * u); ctx.restore() }

  if (certificate?.status === 'revoked') {
    ctx.save(); ctx.translate(S / 2, 62 * u); ctx.rotate(-0.18)
    ctx.strokeStyle = '#eeb2a4'; ctx.lineWidth = 8; ctx.font = font(9 * u, 700)
    const w = ctx.measureText(t('revoked')).width + 8 * u
    ctx.strokeRect(-w / 2, -8 * u, w, 11 * u); ctx.fillStyle = '#eeb2a4'; ctx.textAlign = 'center'; ctx.fillText(t('revoked'), 0, 0); ctx.restore()
  }
}
