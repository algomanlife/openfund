export const journalFileLimit = 2 * 1024 * 1024

/** Each part is an independent v1 backup, including the original account scope. */
export function journalParts(metadata: { product: string; accountRef: string; exportedAt: string }, entries: unknown[]) {
  const encoder = new TextEncoder()
  const prefix = JSON.stringify({ format: 'openfund-journal-v1', ...metadata }).slice(0, -1) + ',"entries":['
  const overhead = encoder.encode(prefix).length + 2
  const parts: string[] = []
  let rows: string[] = []
  let size = overhead
  for (const entry of entries) {
    const row = JSON.stringify(entry)
    const bytes = encoder.encode(row).length
    if (overhead + bytes > journalFileLimit) throw new Error('import_too_large')
    if (size + bytes + Number(rows.length > 0) > journalFileLimit) {
      parts.push(prefix + rows.join(',') + ']}')
      rows = []
      size = overhead
    }
    size += bytes + Number(rows.length > 0)
    rows.push(row)
  }
  parts.push(prefix + rows.join(',') + ']}')
  return parts
}
