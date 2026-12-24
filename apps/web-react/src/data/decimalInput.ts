/**
 * Reads one number a person typed, for the calculators and the journal tools.
 *
 * This is the same parser as the trading terminal's
 * public/legacy/numeric-input.js (rules and reasons are documented there);
 * test/decimal-input.test.mjs runs both on the same inputs. The terminal file
 * is a plain browser script, so it cannot be imported here.
 */
export type ParsedDecimal =
  | { ok: true; empty: true }
  | { ok: true; empty?: undefined; text: string; value: number }
  | { ok: false; error: 'invalid_number' | 'ambiguous_number' }

const BIDI = /[\u200e\u200f\u202a-\u202e\u2066-\u2069\u061c]/g
const GROUPED = /^[1-9]\d{0,2}(G\d{3})+$/
const INVALID = { ok: false, error: 'invalid_number' } as const

/** Persian (U+06F0–06F9) and Arabic-Indic (U+0660–0669) digits → ASCII */
export const asciiDigits = (value: string): string => value
  .replace(/[۰-۹]/g, ch => String(ch.charCodeAt(0) - 0x06f0))
  .replace(/[٠-٩]/g, ch => String(ch.charCodeAt(0) - 0x0660))

/** Languages that write decimals with a comma. */
export const commaDecimal = (lang?: string): boolean => /^(ru|es|fr|de)\b/i.test(lang || '')

export function parseDecimal(raw: unknown, { lang }: { lang?: string } = {}): ParsedDecimal {
  const s = asciiDigits(String(raw ?? '')).replace(BIDI, '').trim().replace(/،/g, ',')
  if (!s) return { ok: true, empty: true }
  const comma = commaDecimal(lang)
  const count = (ch: string) => s.split(ch).length - 1
  const dots = count('.'), commas = count(','), arabic = count('٫')
  let at = -1 /* index of the decimal separator */
  if (arabic) at = dots || arabic > 1 ? -2 : s.indexOf('٫')
  else if (dots && commas) {
    at = Math.max(s.lastIndexOf('.'), s.lastIndexOf(','))
    if (count(s[at]) > 1) at = -2
  } else if (dots === 1) at = s.indexOf('.')
  else if (dots > 1 && !comma) at = -2
  else if (commas === 1 && comma) {
    if (/^[1-9]\d{0,2},\d{3}$/.test(s)) return { ok: false, error: 'ambiguous_number' }
    at = s.indexOf(',')
  }
  if (at === -2) return INVALID
  let whole = at < 0 ? s : s.slice(0, at)
  const frac = at < 0 ? '' : s.slice(at + 1)
  if (!/^\d*$/.test(frac)) return INVALID
  if (!/^\d*$/.test(whole)) {
    whole = whole.replace(/[.,٬\s]/g, 'G')
    if (!GROUPED.test(whole)) return INVALID
    whole = whole.replace(/G/g, '')
  }
  if (!whole && !frac) return INVALID
  const text = (whole || '0') + (frac ? '.' + frac : '')
  const value = Number(text)
  return Number.isFinite(value) ? { ok: true, text, value } : INVALID
}
