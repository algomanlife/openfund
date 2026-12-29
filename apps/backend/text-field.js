/**
 * One free-text request field: trimmed text, or null when it is absent or
 * holds only spaces. A required field that is empty after trimming is a 400.
 */
const fail = error => Object.assign(new Error(error), { status: 400 })

export function textField(value, max, required = false) {
  if (value != null && typeof value !== 'string') throw fail('invalid_field')
  const text = (value ?? '').trim()
  if (!text) { if (required) throw fail('missing_field'); return null }
  if (text.length > max) throw fail('invalid_field')
  return text
}
