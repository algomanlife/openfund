import QRCode from 'qrcode'
import { CERTIFICATE_SIZE, drawCertificate } from '../../../../../packages/openfund-certificates/paint.mjs'
import { planDisplayName } from '../../data/planNames'
import { pickRecord, type AppLocale } from '../../i18n/locales'
import { certificateCopy as copy, type Certificate, type CertificateKind } from './content'
export const verificationUrl = (serial: string, locale: AppLocale) => new URL(`/${locale}/certificate-verification?serial=${encodeURIComponent(serial)}`, window.location.origin).href
let certificateFont: Promise<void> | undefined
const loadImage = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => { const image = new Image(); image.onload = () => resolve(image); image.onerror = reject; image.src = src })
let markImage: Promise<HTMLImageElement> | undefined
/* The Persian face (Dastkhat, variable) is limited to the Arabic script; Latin text and every digit
   in an LTR string (amounts, serials, dates) fall through to Ubuntu, as on the site. */
const ARABIC_RANGE = 'U+0600-06FF, U+0750-077F, U+08A0-08FF, U+FB50-FDFF, U+FE70-FEFF, U+200C-200F, U+066B-066C'
const loadFont = () => certificateFont ??= Promise.all([
  new FontFace('Dastkhat Certificate', `url(${import.meta.env.BASE_URL}assets/fonts/dastkhat/Dastkhat-Variable.woff2)`, { weight: '100 900', unicodeRange: ARABIC_RANGE }).load(),
  ...[400, 700].map(weight => new FontFace('Ubuntu Certificate', `url(${import.meta.env.BASE_URL}assets/ubuntu-${weight}.ttf)`, { weight: String(weight) }).load()),
]).then(fonts => { fonts.forEach(font => document.fonts.add(font)) }).catch(error => { certificateFont = undefined; throw error })

export { CERTIFICATE_SIZE }

/**
 * Paint a certificate. With `certificate` it is the issued record (holder,
 * amount, dates, serial and a QR that resolves to its verification page).
 * Without it the canvas is an anonymous template preview: placeholder bars,
 * no identity, no amount, no serial and no QR code.
 */
export async function paintCertificate(canvas: HTMLCanvasElement, certificate: Certificate | null, locale: AppLocale, previewKind?: CertificateKind) {
  const kind = certificate?.kind ?? previewKind ?? 'purchase'
  await loadFont()
  const mark = await (markImage ??= loadImage(`${import.meta.env.BASE_URL}assets/mark.svg`).catch(error => { markImage = undefined; throw error }))
  let qr: HTMLCanvasElement | null = null
  if (certificate) {
    qr = document.createElement('canvas')
    await QRCode.toCanvas(qr, verificationUrl(certificate.serial, locale), { width: 300, margin: 2, errorCorrectionLevel: 'M' })
  }
  drawCertificate({ canvas, mark, qr, kind, locale,
    certificate: certificate && { ...certificate, plan: planDisplayName(locale, certificate.plan) },
    createCanvas: (width, height) => { const layer = document.createElement('canvas'); layer.width = width; layer.height = height; return layer },
    t: (key: keyof typeof copy) => pickRecord(locale, copy[key]),
    fontStack: () => `'Dastkhat Certificate', 'Ubuntu Certificate', system-ui, sans-serif` })
}

const previewCache = new Map<string, Promise<string>>()
/** Anonymous template preview as an image URL (cached per kind and locale). */
export function certificateTemplate(kind: CertificateKind, locale: AppLocale) {
  const key = `${kind}:${locale}`
  let cached = previewCache.get(key)
  if (!cached) {
    cached = (async () => { const c = document.createElement('canvas'); await paintCertificate(c, null, locale, kind); return c.toDataURL('image/webp', 0.86) })()
    cached.catch(() => previewCache.delete(key))
    previewCache.set(key, cached)
  }
  return cached
}
const download = (blob: Blob, name: string) => { const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60_000) }
export async function downloadPng(canvas: HTMLCanvasElement, serial: string) {
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('image_export_failed')), 'image/png'))
  download(blob, `openfund-${serial}.png`)
}
/** Embed the same rendered image in a square PDF page; preserves RTL shaping. */
export function downloadPdf(canvas: HTMLCanvasElement, serial: string) {
  const raw = atob(canvas.toDataURL('image/jpeg', 0.98).split(',')[1])
  const bytes = Uint8Array.from(raw, c => c.charCodeAt(0)), encoder = new TextEncoder()
  const parts: Uint8Array[] = [], offsets = [0]; let length = 0
  const add = (v: string | Uint8Array) => { const b = typeof v === 'string' ? encoder.encode(v) : v; parts.push(b); length += b.length }
  const object = (id: number, body: string) => { offsets[id] = length; add(`${id} 0 obj\n${body}\nendobj\n`) }
  add('%PDF-1.4\n')
  object(1, '<< /Type /Catalog /Pages 2 0 R >>')
  object(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>')
  object(3, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 720 720] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>')
  offsets[4] = length
  add(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>\nstream\n`)
  add(bytes); add('\nendstream\nendobj\n')
  const stream = 'q 720 0 0 720 0 0 cm /Im0 Do Q\n'
  object(5, `<< /Length ${encoder.encode(stream).length} >>\nstream\n${stream}endstream`)
  const xref = length
  add('xref\n0 6\n0000000000 65535 f \n')
  offsets.slice(1).forEach(offset => add(`${String(offset).padStart(10, '0')} 00000 n \n`))
  add(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`)
  download(new Blob(parts as BlobPart[], { type: 'application/pdf' }), `openfund-${serial}.pdf`)
}
