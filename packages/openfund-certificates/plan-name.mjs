/* Stored plan names are bilingual ("Persian half, em dash, English half") and
 * certificates freeze them. Nothing may show the joined form: a reader sees
 * one language. */
const ARABIC = /[\u0600-\u06FF]/
/** The Persian and English halves of a stored plan name ('' when absent). */
export function planHalves(name) {
  const text = String(name ?? '').trim()
  /* a name in one language is never split, whatever dashes it contains */
  if (!ARABIC.test(text)) return { fa: '', en: text }
  const parts = text.split(/\s+[\u2014\u2013]\s+/)
  return { fa: parts.filter(p => ARABIC.test(p)).join(' \u2013 '), en: parts.filter(p => !ARABIC.test(p)).join(' \u2013 ') }
}
