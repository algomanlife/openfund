#!/usr/bin/env node
/* Builds the Open Chart symbol logos (public/assets/symbols/) from three
   licensed icon packages, unpacked outside the repository:

     cryptocurrency-icons 0.18.1  CC0-1.0  coin logos (svg/color)
     flag-icons 7.6.0             MIT      currency flags (flags/1x1)
     simple-icons 16.40.0         CC0-1.0  company and project brand marks

   Usage:
     node scripts/build-symbol-logos.mjs <markets.json> <cryptocurrency-icons dir> <flag-icons dir> <simple-icons dir>

   <markets.json> is a saved GET /api/oracle/markets reply. Only the files of
   Open Oracle markets are copied; the mapping is written to
   src/features/open-chart/symbol-logos.json. A market without a logo keeps
   the generated badge (SymbolIcon.tsx). Brand marks are explicit, reviewed
   ticker → slug pairs, never guessed from a ticker alone (e.g. GMX the mail
   provider, Render the host and Riot Games are not the listed markets). */
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync, copyFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const [marketsFile, cryptoDir, flagsDir, brandsDir] = process.argv.slice(2)
if (!brandsDir) { console.error('usage: build-symbol-logos.mjs <markets.json> <cryptocurrency-icons> <flag-icons> <simple-icons>'); process.exit(2) }
const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const out = join(root, 'public/assets/symbols')

const CURRENCY_FLAG = { USD: 'us', EUR: 'eu', JPY: 'jp', GBP: 'gb', CHF: 'ch', AUD: 'au', CAD: 'ca', NZD: 'nz', CNH: 'cn', SGD: 'sg', SEK: 'se', KRW: 'kr', NOK: 'no', INR: 'in', MXN: 'mx', TWD: 'tw', ZAR: 'za', BRL: 'br' }
/* crypto markets missing from cryptocurrency-icons whose project mark is in simple-icons */
const CRYPTO_BRAND = { POL: 'polygon', OP: 'optimism', SUI: 'sui', HBAR: 'hedera', FTM: 'fantom', IOTA: 'iota', TON: 'ton', NEAR: 'near', ENS: 'ens', OKB: 'okx' }
/* stocks: the listed company's own brand mark */
const STOCK_BRAND = {
  AAPL: 'apple', META: 'meta', FB: 'meta', GOOGL: 'google', TSLA: 'tesla', SNAP: 'snapchat', NVDA: 'nvidia', V: 'visa', MA: 'mastercard',
  KO: 'cocacola', NKE: 'nike', AMD: 'amd', PYPL: 'paypal', ABNB: 'airbnb', BA: 'boeing', SBUX: 'starbucks', INTC: 'intel', MCD: 'mcdonalds',
  COIN: 'coinbase', HOOD: 'robinhood', NFLX: 'netflix', PLTR: 'palantir', BIDU: 'baidu', ROKU: 'roku', AVGO: 'broadcom', SAMSUNG: 'samsung',
  BB: 'blackberry', JPM: 'chase', TTWO: 'taketwointeractivesoftware', ANTH: 'anthropic', SPCX: 'spacex',
}

const markets = JSON.parse(readFileSync(marketsFile, 'utf8')).data
const root_ = s => s.replace(/_\d+$/, '')
const si = JSON.parse(readFileSync(join(brandsDir, 'data/simple-icons.json'), 'utf8'))
const brands = new Map((Array.isArray(si) ? si : si.icons).map(i => [i.slug, i]))

rmSync(out, { recursive: true, force: true })
for (const d of ['crypto', 'flags', 'brands']) mkdirSync(join(out, d), { recursive: true })
const map = { crypto: {}, flags: {}, brands: {} }

/* a brand mark on its brand colour, readable glyph colour */
function brandBadge(slug) {
  const icon = brands.get(slug)
  if (!icon) throw new Error(`simple-icons has no ${slug}`)
  const path = readFileSync(join(brandsDir, 'icons', `${slug}.svg`), 'utf8').match(/<path d="([^"]+)"/)[1]
  const hex = icon.hex
  const [r, g, b] = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16))
  const light = (0.299 * r + 0.587 * g + 0.114 * b) > 170
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><title>${icon.title}</title><circle cx="16" cy="16" r="16" fill="#${hex}"/><g transform="translate(7 7) scale(.75)"><path fill="${light ? '#111' : '#fff'}" d="${path}"/></g></svg>\n`
}

const missing = []
for (const m of markets) {
  const base = root_(m.base)
  if (m.group === 'crypto') {
    const file = join(cryptoDir, 'svg/color', `${base.toLowerCase()}.svg`)
    if (existsSync(file)) { copyFileSync(file, join(out, 'crypto', `${base.toLowerCase()}.svg`)); map.crypto[base] = `crypto/${base.toLowerCase()}.svg` }
    else if (CRYPTO_BRAND[base]) { writeFileSync(join(out, 'brands', `${CRYPTO_BRAND[base]}.svg`), brandBadge(CRYPTO_BRAND[base])); map.crypto[base] = `brands/${CRYPTO_BRAND[base]}.svg` }
    else missing.push(base)
  } else if (m.group === 'forex') {
    for (const ccy of [base, m.quote]) {
      const code = CURRENCY_FLAG[ccy]
      if (!code) { missing.push(ccy); continue }
      copyFileSync(join(flagsDir, 'flags/1x1', `${code}.svg`), join(out, 'flags', `${code}.svg`))
      map.flags[ccy] = `flags/${code}.svg`
    }
  } else if (m.group === 'stocks' && STOCK_BRAND[base]) {
    writeFileSync(join(out, 'brands', `${STOCK_BRAND[base]}.svg`), brandBadge(STOCK_BRAND[base]))
    map.brands[base] = `brands/${STOCK_BRAND[base]}.svg`
  } else if (m.group !== 'commodities' && m.group !== 'indices') missing.push(base)
}
for (const k of Object.keys(map)) map[k] = Object.fromEntries(Object.entries(map[k]).sort())
writeFileSync(join(root, 'src/features/open-chart/symbol-logos.json'), JSON.stringify(map, null, 1) + '\n')
console.log(`crypto ${Object.keys(map.crypto).length}, currencies ${Object.keys(map.flags).length}, stocks ${Object.keys(map.brands).length}; without a logo: ${[...new Set(missing)].length}`)
