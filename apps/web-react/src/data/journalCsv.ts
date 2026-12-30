import type { ToolError } from '../cms/contentTypes'
import { parseUserNumber } from './calculators'

/**
 * Client-side trading journal import.
 *
 * The CSV is parsed in the browser; nothing is uploaded and nothing is sent to
 * the backend. Column names are matched case-insensitively against a synonym
 * table, numbers accept Latin, Persian and Arabic-Indic digits, and every row
 * that cannot be interpreted is counted and reported rather than dropped
 * silently. This module is pure so it can be tested from Node.
 */
export interface JournalRow {
  index: number
  date: string | null
  symbol: string | null
  side: 'long' | 'short' | null
  qty: number | null
  entry: number | null
  exit: number | null
  /** cost of the trade; negative = money received */
  fees: number | null
  pnl: number
  derived: boolean
}

export interface JournalMetrics {
  trades: number
  skipped: number
  netPnl: number
  grossProfit: number
  grossLoss: number
  wins: number
  losses: number
  breakeven: number
  winRatePct: number
  profitFactor: number | null
  expectancy: number | null
  avgWin: number | null
  avgLoss: number | null
  payoff: number | null
  bestTrade: number | null
  worstTrade: number | null
  maxDrawdown: number
  maxDrawdownPct: number | null
  longestWinStreak: number
  longestLossStreak: number
  largestDayProfit: number
  consistencySharePct: number | null
  holdingDays: number | null
}

export interface JournalDay {
  date: string
  pnl: number
  trades: number
}

/** A note about the file, as a code with its values; the page words it in the reader's language. */
export type JournalWarning =
  | { code: 'net_assumed'; column: string }
  | { code: 'row_skipped'; row: number }
  | { code: 'fee_sign'; costs: 'negative' | 'positive' }
  | { code: 'file_order' }

export type JournalReport =
  | { ok: true; rows: JournalRow[]; days: JournalDay[]; metrics: JournalMetrics; warnings: JournalWarning[]; columns: string[] }
  | { ok: false; errors: ToolError[] }

/* ------------------------------- CSV parsing ----------------------------- */

/** detect the delimiter from the header line, ignoring quoted content */
export function detectDelimiter(sample: string): string {
  const counts: Array<[string, number]> = [',', ';', '\t', '|'].map(d => [d, 0])
  let quoted = false
  for (const ch of sample.trimStart()) {
    if (ch === '"') quoted = !quoted
    if (quoted) continue
    if (ch === '\n' || ch === '\r') break
    for (const pair of counts) if (pair[0] === ch) pair[1]++
  }
  counts.sort((a, b) => b[1] - a[1])
  return counts[0][1] > 0 ? counts[0][0] : ','
}

/** RFC-4180 style split: quoted fields, escaped quotes, embedded separators and newlines */
export function parseCsvRows(text: string, delimiter = ','): string[][] {
  return parseCsvLines(text, delimiter).map(row => row.cells)
}

/** The rows that hold something, each with the line of the file it starts on */
function parseCsvLines(text: string, delimiter: string): Array<{ cells: string[]; line: number }> {
  const rows: Array<{ cells: string[]; line: number }> = []
  let line = 1, startedAt = 1
  let field = ''
  let row: string[] = []
  let quoted = false
  const source = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text

  for (let i = 0; i < source.length; i++) {
    const ch = source[i]
    if (ch === '\n') line++
    if (quoted) {
      if (ch === '"') {
        if (source[i + 1] === '"') { field += '"'; i++ } else quoted = false
      } else field += ch
      continue
    }
    if (ch === '"') { quoted = true; continue }
    if (ch === delimiter) { row.push(field); field = ''; continue }
    if (ch === '\n') { row.push(field); rows.push({ cells: row, line: startedAt }); startedAt = line; row = []; field = ''; continue }
    if (ch === '\r') continue
    field += ch
  }
  if (field.length || row.length) { row.push(field); rows.push({ cells: row, line: startedAt }) }
  return rows.filter(r => r.cells.some(cell => cell.trim().length))
}

const SYNOMS: Record<string, string[]> = {
  date: ['date', 'datetime', 'time', 'timestamp', 'closed at', 'closedat', 'day', 'close_time', 'closetime', 'تاریخ', 'زمان'],
  symbol: ['symbol', 'market', 'pair', 'instrument', 'asset', 'ticker', 'currency', 'نماد', 'بازار'],
  side: ['side', 'direction', 'type', 'position', 'long_short', 'longshort', 'جهت'],
  qty: ['qty', 'quantity', 'size', 'volume', 'contracts', 'amount', 'تعداد', 'حجم'],
  entry: ['entry', 'entry price', 'entryprice', 'open price', 'openprice', 'price_open', 'ورود'],
  exit: ['exit', 'exit price', 'exitprice', 'close price', 'closeprice', 'price_close', 'خروج'],
  pnl: ['pnl', 'net pnl', 'netpnl', 'profit', 'pl', 'p/l', 'realized pnl', 'realizedpnl', 'gross_pnl', 'grosspnl', 'sod', 'سود', 'زیان'],
  fees: ['fee', 'fees', 'commission', 'commissions', 'funding', 'کارمزد'],
  notes: ['notes', 'note', 'comment', 'tags', 'strategy', 'یادداشت'],
}

const normalizeHeader = (value: string) => value.trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ')

export function mapColumns(header: string[]): Record<string, number> {
  const map: Record<string, number> = {}
  const keys = header.map(normalizeHeader)
  const used = new Set<number>()
  for (const exact of [true, false]) {
    for (const [field, synonyms] of Object.entries(SYNOMS)) {
      if (map[field] !== undefined) continue
      const index = keys.findIndex((key, i) => {
        if (used.has(i)) return false
        if (field === 'pnl' && /take *profit|profit target|target profit|stop loss/.test(key)) return false
        return synonyms.some(word => {
          const alias = normalizeHeader(word)
          return exact ? key === alias : (' ' + key + ' ').includes(' ' + alias + ' ')
        })
      })
      if (index >= 0) { map[field] = index; used.add(index) }
    }
  }
  return map
}

const SIDE_WORDS: Record<string, 'long' | 'short'> = {
  long: 'long', buy: 'long', b: 'long', 'خرید': 'long', 'لانگ': 'long',
  short: 'short', sell: 'short', s: 'short', 'فروش': 'short', 'شورت': 'short',
}

/** 1.234,56: only European notation has dots before a decimal comma */
const EUROPEAN = /^[+-]?\p{Nd}{1,3}(\.\p{Nd}{3})+,\p{Nd}+$/u

function parseSignedNumber(raw: string | undefined, european = false): number | null {
  if (raw === undefined) return null
  const value = raw.trim()
  if (!value) return null
  /* parentheses and a trailing minus are common accounting notations */
  const parenthesised = /^\((.*)\)$/.exec(value)
  const trailing = /[-−]$/.test(value)
  let amount = (parenthesised?.[1] ?? value).replace(/[-−]$/, '').replace(/^−/, '-')
    .replace(/[$€%\s]/g, '').replace(/،/g, ',')
  if ((parenthesised || trailing) && /^[+-]/.test(amount)) return null
  if (EUROPEAN.test(amount) || (european && /^[+-]?\p{Nd}{1,3}(\.\p{Nd}{3})+$/u.test(amount))) {
    amount = amount.replace(/\./g, '').replace(',', '.')
  } else if (european && /^[+-]?\p{Nd}+,\p{Nd}+$/u.test(amount)) {
    amount = amount.replace(',', '.')
  } else if (amount.includes(',')) {
    if (/^[+-]?\p{Nd}{1,3}(,\p{Nd}{3})+([.٫]\p{Nd}+)?$/u.test(amount)) {
      amount = amount.replace(/,/g, '')
    } else if (/^[+-]?\p{Nd}+,\p{Nd}+$/u.test(amount)) {
      amount = amount.replace(',', '.')
    } else return null
  }
  const n = parseUserNumber(amount)
  return n !== null && (parenthesised || trailing) ? -n : n
}

/* ------------------------------- analysis -------------------------------- */

export function analyzeJournal(text: string, startingCapital = 0): JournalReport {
  const trimmed = (text || '').trim()
  if (!trimmed) return { ok: false, errors: [{ field: 'csv', code: 'required' }] }

  const delimiter = detectDelimiter(trimmed)
  /* blank lines above the header count too: a warning names the line of the file */
  const lines = parseCsvLines(text.trimEnd(), delimiter)
  const rows = lines.map(row => row.cells)
  if (!rows.length) return { ok: false, errors: [{ field: 'csv', code: 'empty' }] }

  let columns = mapColumns(rows[0])
  let start = 1
  /* a file without a header row still parses when the first line is numeric */
  if (columns.pnl === undefined && columns.exit === undefined) {
    const firstLineLooksNumeric = rows[0].some(cell => parseSignedNumber(cell) !== null)
    if (firstLineLooksNumeric) {
      columns = { pnl: rows[0].length - 1 }
      start = 0
    } else {
      return { ok: false, errors: [{ field: 'csv', code: 'unbalanced' }] }
    }
  }

  const parsed: JournalRow[] = []
  const warnings: JournalWarning[] = []
  let skipped = 0
  let assumedNet = false
  const header = (rows[start - 1] || []).map(cell => normalizeHeader(cell))
  const profitHeader = header[columns.pnl] || ''
  const profitIsGross = /gross|raw|before/i.test(profitHeader)

  /* one unmistakably European amount decides how 1.234 and 1,234 read in the file */
  const numeric = [columns.pnl, columns.entry, columns.exit, columns.qty, columns.fees]
  const european = rows.slice(start).some(cells => numeric.some(c => EUROPEAN.test((cells[c] || '').replace(/[$€%\s()]/g, '').replace(/^[-−]|[-−]$/g, ''))))
  const number = (cell: string | undefined) => parseSignedNumber(cell, european)

  /* Exports disagree on the sign of a fee. The column decides: mostly negative
     amounts are costs, otherwise positive ones are. The other sign is money
     received (a rebate, or funding), and it raises the profit. */
  const feeCells = rows.slice(start).map(cells => number(cells[columns.fees]) ?? 0)
  const negativeFees = feeCells.filter(n => n < 0).length
  const costsAreNegative = negativeFees > feeCells.filter(n => n > 0).length
  const costOf = (fee: number) => fee === 0 ? 0 : costsAreNegative ? -fee : fee
  let feesApplied = false

  for (let i = start; i < rows.length; i++) {
    const cells = rows[i]
    const rawPnl = number(cells[columns.pnl])
    const entry = number(cells[columns.entry])
    const exit = number(cells[columns.exit])
    const qty = number(cells[columns.qty])
    const fees = number(cells[columns.fees])
    const direction = normalizeHeader(cells[columns.side] || '')
    const side = Object.hasOwn(SIDE_WORDS, direction) ? SIDE_WORDS[direction] : null
    let pnl: number | null = rawPnl
    let derived = false

    if (pnl === null && side && entry !== null && exit !== null && qty !== null) {
      pnl = (side === 'short' ? entry - exit : exit - entry) * qty
      derived = true
      if (fees !== null) { pnl -= costOf(fees); feesApplied = true }
    } else if (pnl !== null && fees !== null) {
      if (profitIsGross) { pnl -= costOf(fees); feesApplied = true }
      else if (!assumedNet) {
        assumedNet = true
        warnings.push({ code: 'net_assumed', column: (rows[start - 1] || [])[columns.pnl] || '' })
      }
    }

    if (pnl === null) {
      skipped++
      if (warnings.length < 8) warnings.push({ code: 'row_skipped', row: lines[i].line })
      continue
    }
    parsed.push({
      index: lines[i].line,
      date: (cells[columns.date] || '').trim() || null,
      symbol: (cells[columns.symbol] || '').trim() || null,
      side, qty, entry, exit,
      fees: fees === null ? null : costOf(fees),
      pnl,
      derived,
    })
  }

  if (!parsed.length) return { ok: false, errors: [{ field: 'csv', code: 'empty' }] }
  if (feesApplied && negativeFees) warnings.push({ code: 'fee_sign', costs: costsAreNegative ? 'negative' : 'positive' })
  if (parsed.length > 1 && !chronological(parsed)) warnings.push({ code: 'file_order' })
  const metrics = summarize(parsed, startingCapital)
  metrics.skipped = skipped
  return { ok: true, rows: parsed, days: byDay(parsed), metrics, warnings, columns: rows[start - 1] || [] }
}

export function byDay(rows: JournalRow[]): JournalDay[] {
  const map = new Map<string, JournalDay>()
  const dayFirst = dayOrder(rows)
  for (const row of rows) {
    const key = tradeDay(row.date, dayFirst)
    const bucket = map.get(key) || { date: key, pnl: 0, trades: 0 }
    bucket.pnl += row.pnl
    bucket.trades++
    map.set(key, bucket)
  }
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date))
}

/** Calendar day of a trade as YYYY-MM-DD, in the file's own clock (a Unix time
 *  in UTC). An ambiguous or unreadable date keeps its own text. */
function tradeDay(raw: string | null, dayFirst: boolean | null): string {
  const value = (raw || '').trim()
  if (!value) return 'undated'
  const time = tradeTime(value, dayFirst)
  const text = value.split(/[T\s,]/)[0]
  if (time === null) return text
  const iso = (y: string | number, m: string | number, d: string | number) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  if (/^\d+$/.test(value)) return new Date(time).toISOString().slice(0, 10)
  const local = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(text)
  if (local) return dayFirst ? iso(local[3], local[2], local[1]) : iso(local[3], local[1], local[2])
  const ymd = /^(\d{4})[-./](\d{1,2})[-./](\d{1,2})$/.exec(text)
  if (ymd) return iso(ymd[1], ymd[2], ymd[3])
  const named = new Date(time)
  return iso(named.getFullYear(), named.getMonth() + 1, named.getDate())
}

/** Time of a trade date for ordering. `dayFirst` settles 03/11/2026; null = unknown. */
function tradeTime(raw: string | null, dayFirst: boolean | null): number | null {
  const value = (raw || '').trim()
  if (/^\d{10}(\d{3})?$/.test(value)) return Number(value) * (value.length === 10 ? 1000 : 1)
  const local = /^(\d{1,2})([./-])(\d{1,2})\2(\d{4})(.*)$/.exec(value)
  if (local && dayFirst === null) return null
  const iso = local ? `${local[4]}-${dayFirst ? local[3] : local[1]}-${dayFirst ? local[1] : local[3]}${local[5]}` : value
  const parts = /^(\d{4})[-./](\d{1,2})[-./](\d{1,2})(?:[T,\s]+(.*))?$/.exec(iso)
  const time = Date.parse(parts ? `${parts[1]}-${parts[2].padStart(2, '0')}-${parts[3].padStart(2, '0')}T${clock(parts[4])}` : iso)
  return Number.isFinite(time) ? time : null
}

/** a time of day as ISO, UTC unless it names its own offset; unreadable text stays invalid */
function clock(raw = ''): string {
  if (!raw.trim()) return '00:00:00Z'
  const m = /^(\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?\s*([ap]m)?\s*(Z|UTC|GMT|[+-]\d{2}:?\d{2})?$/i.exec(raw.trim())
  if (!m) return 'invalid'
  const hour = m[4] ? Number(m[1]) % 12 + (/p/i.test(m[4]) ? 12 : 0) : Number(m[1])
  const zone = /^[+-]/.test(m[5] || '') ? m[5].replace(/^(...)(\d\d)$/, '$1:$2') : 'Z'
  return `${String(hour).padStart(2, '0')}:${m[2]}:${m[3] || '00'}${zone}`
}

/** Does the file write the day first? null = nothing in it settles 03/11/2026. */
function dayOrder(rows: JournalRow[]): boolean | null {
  for (const row of rows) {
    const m = /^(\d{1,2})([./-])(\d{1,2})\2\d{4}/.exec(row.date || '')
    if (!m) continue
    if (Number(m[1]) > 12 || m[2] === '.') return true
    if (Number(m[3]) > 12) return false
  }
  return null
}

/** Rows oldest first, or null when the dates cannot say. Exports are often
 *  newest first; trades with equal times keep that file's own direction. */
export function chronological(rows: JournalRow[]): JournalRow[] | null {
  const dayFirst = dayOrder(rows)
  const timed: Array<{ row: JournalRow; time: number }> = []
  for (const row of rows) {
    const time = tradeTime(row.date, dayFirst)
    if (time === null) return null
    timed.push({ row, time })
  }
  if (timed.length > 1 && timed[0].time > timed[timed.length - 1].time) timed.reverse()
  return timed.sort((a, b) => a.time - b.time).map(x => x.row)
}

export function summarize(input: JournalRow[], startingCapital: number): JournalMetrics {
  /* drawdown and streaks depend on the order of the trades */
  const rows = chronological(input) ?? input
  const pnls = rows.map(r => r.pnl)
  const wins = pnls.filter(x => x > 0)
  const losses = pnls.filter(x => x < 0)
  const breakeven = pnls.filter(x => x === 0)
  const grossProfit = wins.reduce((a, b) => a + b, 0)
  const grossLoss = Math.abs(losses.reduce((a, b) => a + b, 0))
  const net = pnls.reduce((a, b) => a + b, 0)

  let running = startingCapital
  let highest = startingCapital
  let maxDrawdown = 0
  let maxDrawdownPct: number | null = null
  for (const value of pnls) {
    running += value
    highest = Math.max(highest, running)
    if (highest > 0) maxDrawdownPct = Math.max(maxDrawdownPct ?? 0, (highest - running) / highest * 100)
    maxDrawdown = Math.max(maxDrawdown, highest - running)
  }

  let winStreak = 0, lossStreak = 0, longestWin = 0, longestLoss = 0
  for (const value of pnls) {
    if (value > 0) { winStreak++; lossStreak = 0; longestWin = Math.max(longestWin, winStreak) }
    else if (value < 0) { lossStreak++; winStreak = 0; longestLoss = Math.max(longestLoss, lossStreak) }
    else { winStreak = 0; lossStreak = 0 }
  }

  const days = byDay(rows)
  const profitableDays = days.filter(d => d.pnl > 0)
  const largestDayProfit = profitableDays.reduce((max, d) => Math.max(max, d.pnl), 0)
  const dayFirst = dayOrder(rows)
  const validStamps = rows.map(r => tradeTime(r.date, dayFirst)).filter((t): t is number => t !== null)
  const holdingDays = validStamps.length > 1
    ? (maximum(validStamps) - minimum(validStamps)) / 86_400_000
    : null

  const avgWin = wins.length ? grossProfit / wins.length : null
  const avgLoss = losses.length ? grossLoss / losses.length : null
  const p = pnls.length ? wins.length / pnls.length : 0

  return {
    trades: rows.length,
    skipped: 0,
    netPnl: net,
    grossProfit,
    grossLoss,
    wins: wins.length,
    losses: losses.length,
    breakeven: breakeven.length,
    winRatePct: p * 100,
    profitFactor: grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? null : 0,
    expectancy: pnls.length ? net / pnls.length : null,
    avgWin, avgLoss,
    payoff: avgWin !== null && avgLoss ? avgWin / avgLoss : null,
    bestTrade: pnls.length ? maximum(pnls) : null,
    worstTrade: pnls.length ? minimum(pnls) : null,
    maxDrawdown,
    maxDrawdownPct,
    longestWinStreak: longestWin,
    longestLossStreak: longestLoss,
    largestDayProfit,
    consistencySharePct: net > 0 ? largestDayProfit / net * 100 : null,
    holdingDays,
  }
}

const maximum = (values: number[]) => values.reduce((a, b) => Math.max(a, b))
const minimum = (values: number[]) => values.reduce((a, b) => Math.min(a, b))
