/**
 * Server-rendered certificate images (ADR 0073).
 *
 * The image is drawn by the same code as the browser certificate
 * (packages/openfund-certificates) on a headless Skia canvas
 * (@napi-rs/canvas, pinned exactly: Skia is also Chrome's renderer). The
 * output is byte-stable: the same inputs, pinned renderer and bundled fonts
 * give the same PNG, and system fonts are never named in the font stack.
 *
 * The first render is stored in PostgreSQL (`certificate_images`, append-only)
 * and is the image of record: later renders never replace it, so the stored
 * bytes always match the hash recorded on chain. The holder is the name the
 * trader confirmed for public verification (certificate_identities).
 */
import fs from 'node:fs'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas'
import QRCode from 'qrcode'
import { publicOrigin } from './public-origin.js'
import { planHalves } from '../../packages/openfund-certificates/plan-name.mjs'
import { CERTIFICATE_SIZE, PALETTES, drawCertificate } from '../../packages/openfund-certificates/paint.mjs'

/* the source tree has public/assets; the release payload ships the built react/assets */
const asset = name => {
  for (const base of ['../web-react/public/assets/', '../../react/assets/']) {
    const path = fileURLToPath(new URL(base + name, import.meta.url))
    if (fs.existsSync(path)) return path
  }
  throw new Error(`certificate_asset_missing ${name}`)
}

/* English of record; test/certificate-image.test.mjs keeps it equal to the web copy */
export const CERTIFICATE_IMAGE_COPY = Object.freeze({
  purchaseTitle: 'Certificate of Enrollment',
  completionTitle: 'Certificate of Achievement',
  payoutTitle: 'Certificate of Payout',
  trialTitle: 'Certificate of Free Trial',
  stage_passTitle: 'Certificate of Phase Pass',
  trial_passTitle: 'Certificate of Free Trial Pass',
  lead: 'This is to certify that:',
  purchaseBody: 'has enrolled in the Openfund Challenge and begun a disciplined evaluation of their trading skill in a simulated environment.',
  completionBody: 'has successfully completed the Openfund Challenge — demonstrating the skill and consistency required for an Openfund performance account.',
  payoutBody: 'has received a recorded payout from Openfund.',
  trialBody: 'has started a 14-day Openfund Free Trial — the same rules as a real challenge, on a simulated account, with no rewards or withdrawals.',
  stage_passBody: 'has passed phase 1 of an Openfund evaluation and moved on to phase 2.',
  trial_passBody: 'has passed the Openfund Free Trial under the rules of a real challenge, on a simulated account.',
  accountSize: 'Account size',
  totalPayout: 'Total payout',
  issueDate: 'Issued on',
  legal: "Simulated environment. Hypothetical performance does not represent actual trading. Rewards are discretionary, not guaranteed, and subject to Openfund's approval. Verify the current status with the QR code.",
})

export const CERTIFICATE_IMAGE_MIME = 'image/png'
export const certificateImageKind = kind => Object.hasOwn(PALETTES, kind)

let assets
const loadAssets = () => assets ??= (async () => {
  for (const [file, family] of [['ubuntu-400.ttf', 'Ubuntu Certificate 400'], ['ubuntu-700.ttf', 'Ubuntu Certificate 700'],
    ['fonts/dastkhat/Dastkhat-Variable.woff2', 'Dastkhat Certificate']])
    if (!GlobalFonts.registerFromPath(asset(file), family)) throw new Error(`certificate_font_failed ${file}`)
  return { mark: await loadImage(asset('mark.svg')) }
})().catch(error => { assets = undefined; throw error })

/** PNG bytes of an issued certificate row (`certificates` columns). */
export async function renderCertificateImage(row, { origin = publicOrigin() } = {}) {
  if (!certificateImageKind(row.kind)) throw new Error('certificate_kind_has_no_image')
  const { mark } = await loadAssets()
  const qr = createCanvas(300, 300)
  await QRCode.toCanvas(qr, `${origin}/en/certificate-verification?serial=${encodeURIComponent(row.serial)}`,
    { width: 300, margin: 2, errorCorrectionLevel: 'M' })
  const canvas = createCanvas(CERTIFICATE_SIZE, CERTIFICATE_SIZE)
  drawCertificate({ canvas, createCanvas, mark, qr, kind: row.kind, locale: 'en',
    /* the issued state: a later revocation never changes the recorded image */
    certificate: { serial: row.serial, kind: row.kind, status: 'valid', holder: row.holder, plan: planHalves(row.plan).en || 'Challenge account',
      amount: String(row.amount), currency: row.currency, issuedAt: new Date(row.issued_at).toISOString() },
    t: key => CERTIFICATE_IMAGE_COPY[key],
    /* CSS picks the 400 face for weight 500; Skia keeps one face per family
       name, so each Ubuntu weight is its own family */
    fontStack: weight => `'Ubuntu Certificate ${weight < 600 ? 400 : 700}', 'Dastkhat Certificate'` })
  return canvas.encode('png')
}

export const sha256Hex = bytes => `0x${createHash('sha256').update(bytes).digest('hex')}`

/** Render and store the image of a certificate once; returns the stored sha256 (0x…) or null. */
export async function ensureCertificateImage(pool, serial) {
  const stored = async () => (await pool.query('SELECT sha256 FROM certificate_images WHERE serial=$1', [serial])).rows[0]?.sha256 ?? null
  const existing = await stored()
  if (existing) return existing
  const row = (await pool.query('SELECT * FROM certificates WHERE serial=$1', [serial])).rows[0]
  if (!row || !certificateImageKind(row.kind)) return null
  const bytes = await renderCertificateImage(row)
  await pool.query(`INSERT INTO certificate_images (serial, mime, bytes, sha256) VALUES ($1,$2,$3,$4) ON CONFLICT (serial) DO NOTHING`,
    [serial, CERTIFICATE_IMAGE_MIME, bytes, sha256Hex(bytes)])
  return stored() /* a concurrent render may have stored first */
}
