/* Open Chart symbol catalogue: names, categories and icon styles for every
   Open Oracle market (GET /api/oracle/markets and /overview).

   The icons are Openfund's own generated badges (SymbolIcon.tsx): drawn
   flags for currencies, metal and energy marks for commodities and colour
   monograms for crypto, stocks and indices. No third-party logo file is
   copied or downloaded; a market without a curated entry still gets a
   deterministic badge, so the catalogue is complete for any new market. */

export type SymbolGroup = 'crypto' | 'forex' | 'stocks' | 'indices' | 'commodities'
export const GROUPS: readonly SymbolGroup[] = ['crypto', 'forex', 'stocks', 'indices', 'commodities']

export type MarketRow = {
  symbol: string
  base: string
  quote: string
  group: SymbolGroup
  isOpen: boolean
  price: number | null
  change: number | null
  maxLeverage: number | null
  /** price 24 hours ago and the 24h traded volume (USD) of the joined venues, when known */
  prevDay?: number | null
  dayVolume?: number | null
}

/* Crypto: project name and brand colour (colour used only for the badge). */
const CRYPTO: Record<string, [name: string, color: string]> = {
  BTC: ['Bitcoin', '#F7931A'], ETH: ['Ethereum', '#627EEA'], SOL: ['Solana', '#9945FF'], XRP: ['XRP', '#23292F'],
  BNB: ['BNB', '#F3BA2F'], DOGE: ['Dogecoin', '#C2A633'], ADA: ['Cardano', '#0033AD'], TRX: ['TRON', '#EB0029'],
  AVAX: ['Avalanche', '#E84142'], LINK: ['Chainlink', '#2A5ADA'], DOT: ['Polkadot', '#E6007A'], MATIC: ['Polygon', '#8247E5'],
  POL: ['Polygon', '#8247E5'], LTC: ['Litecoin', '#345D9D'], BCH: ['Bitcoin Cash', '#0AC18E'], SHIB: ['Shiba Inu', '#E42D04'],
  TON: ['Toncoin', '#0098EA'], UNI: ['Uniswap', '#FF007A'], ATOM: ['Cosmos', '#2E3148'], XLM: ['Stellar', '#14B6E7'],
  ETC: ['Ethereum Classic', '#328332'], XMR: ['Monero', '#FF6600'], NEAR: ['NEAR Protocol', '#00C08B'], APT: ['Aptos', '#2ED8A7'],
  ARB: ['Arbitrum', '#28A0F0'], OP: ['Optimism', '#FF0420'], SUI: ['Sui', '#4DA2FF'], FIL: ['Filecoin', '#0090FF'],
  ICP: ['Internet Computer', '#29ABE2'], HBAR: ['Hedera', '#222222'], VET: ['VeChain', '#15BDFF'], INJ: ['Injective', '#00A3FF'],
  AAVE: ['Aave', '#B6509E'], MKR: ['Maker', '#1AAB9B'], SNX: ['Synthetix', '#00D1FF'], CRV: ['Curve', '#3466A5'],
  LDO: ['Lido DAO', '#00A3FF'], GMX: ['GMX', '#2D42FC'], DYDX: ['dYdX', '#6966FF'], PEPE: ['Pepe', '#3D8130'],
  WIF: ['dogwifhat', '#B08A5B'], BONK: ['Bonk', '#F8A800'], FLOKI: ['Floki', '#F0A500'], TIA: ['Celestia', '#7B2BF9'],
  SEI: ['Sei', '#9B1C2E'], STX: ['Stacks', '#5546FF'], RNDR: ['Render', '#E0201B'], FET: ['Fetch.ai', '#1D2343'],
  TAO: ['Bittensor', '#2A2A2A'], WLD: ['Worldcoin', '#1C1C1C'], JUP: ['Jupiter', '#1ABC9C'], PYTH: ['Pyth Network', '#7142CF'],
  ENA: ['Ethena', '#2B2B2B'], ONDO: ['Ondo', '#0C1C3A'], HYPE: ['Hyperliquid', '#0F3933'], TRUMP: ['Official Trump', '#C9A227'],
  ALGO: ['Algorand', '#2A2A2A'], EOS: ['EOS', '#2A2A2A'], XTZ: ['Tezos', '#2C7DF7'], ZEC: ['Zcash', '#ECB244'],
  DASH: ['Dash', '#008CE7'], NEO: ['Neo', '#00E599'], THETA: ['Theta Network', '#2AB8E6'], SAND: ['The Sandbox', '#00ADEF'],
  MANA: ['Decentraland', '#FF2D55'], AXS: ['Axie Infinity', '#0055D5'], APE: ['ApeCoin', '#0054FA'], GRT: ['The Graph', '#6747ED'],
  FTM: ['Fantom', '#1969FF'], S: ['Sonic', '#1A1A1A'], CHZ: ['Chiliz', '#CD0124'], QNT: ['Quant', '#000000'],
  IOTA: ['IOTA', '#131F37'], IMX: ['Immutable', '#17B5CB'], EGLD: ['MultiversX', '#23F7DD'], KAVA: ['Kava', '#FF433E'],
  GALA: ['Gala', '#1A1A1A'], FLOW: ['Flow', '#00EF8B'], MINA: ['Mina', '#E39844'], COMP: ['Compound', '#00D395'],
  YFI: ['yearn.finance', '#006AE3'], SUSHI: ['SushiSwap', '#FA52A0'], BAT: ['Basic Attention Token', '#FF5000'], ZRX: ['0x', '#231815'],
  '1INCH': ['1inch', '#1B314F'], ENS: ['Ethereum Name Service', '#5298FF'], PENDLE: ['Pendle', '#1B2B44'], STRK: ['Starknet', '#EC796B'],
  ZK: ['ZKsync', '#1E69FF'], ZRO: ['LayerZero', '#1A1A1A'], EIGEN: ['EigenLayer', '#1A0C6D'], KAS: ['Kaspa', '#70C7BA'],
  OKB: ['OKB', '#2A2A2A'], CRO: ['Cronos', '#103F68'], MNT: ['Mantle', '#1A1A1A'], BERA: ['Berachain', '#814625'],
  WLFI: ['World Liberty Financial', '#C9A227'], PUMP: ['Pump.fun', '#58C18B'], FARTCOIN: ['Fartcoin', '#8BBF3F'], PENGU: ['Pudgy Penguins', '#3A7BD5'],
  VIRTUAL: ['Virtuals Protocol', '#2AD4C5'], AERO: ['Aerodrome', '#0433FF'], RUNE: ['THORChain', '#00CCAB'], CAKE: ['PancakeSwap', '#1FC7D4'],
  JASMY: ['JasmyCoin', '#F28C30'], NOT: ['Notcoin', '#1A1A1A'], DOGS: ['Dogs', '#1A1A1A'], LUNA: ['Terra', '#172852'],
}

/* Stocks and ETFs: company names. */
const STOCKS: Record<string, string> = {
  AAPL: 'Apple Inc.', MSFT: 'Microsoft Corporation', GOOGL: 'Alphabet Inc.', AMZN: 'Amazon.com, Inc.', META: 'Meta Platforms, Inc.',
  FB: 'Meta Platforms, Inc.', TSLA: 'Tesla, Inc.', NVDA: 'NVIDIA Corporation', AMD: 'Advanced Micro Devices, Inc.', INTC: 'Intel Corporation',
  AVGO: 'Broadcom Inc.', MU: 'Micron Technology, Inc.', MRVL: 'Marvell Technology, Inc.', SNDK: 'Sandisk Corporation', NFLX: 'Netflix, Inc.',
  V: 'Visa Inc.', MA: 'Mastercard Incorporated', PYPL: 'PayPal Holdings, Inc.', JPM: 'JPMorgan Chase & Co.', COIN: 'Coinbase Global, Inc.',
  HOOD: 'Robinhood Markets, Inc.', MSTR: 'Strategy Inc.', PLTR: 'Palantir Technologies Inc.', PFE: 'Pfizer Inc.', KO: 'The Coca-Cola Company',
  DIS: 'The Walt Disney Company', GME: 'GameStop Corp.', NKE: 'NIKE, Inc.', ABNB: 'Airbnb, Inc.', BA: 'The Boeing Company',
  SBUX: 'Starbucks Corporation', WMT: 'Walmart Inc.', MCD: "McDonald's Corporation", SNAP: 'Snap Inc.', BIDU: 'Baidu, Inc.',
  ROKU: 'Roku, Inc.', LMT: 'Lockheed Martin Corporation', RIOT: 'Riot Platforms, Inc.', MARA: 'MARA Holdings, Inc.', WPM: 'Wheaton Precious Metals Corp.',
  CRCL: 'Circle Internet Group, Inc.', SBET: 'SharpLink Gaming, Inc.', TTWO: 'Take-Two Interactive Software, Inc.', SAMSUNG: 'Samsung Electronics Co., Ltd.', SKHYNIX: 'SK hynix Inc.',
  BB: 'BlackBerry Limited', BE: 'Bloom Energy Corporation', NBIS: 'Nebius Group N.V.', CRWV: 'CoreWeave, Inc.', IREN: 'IREN Limited',
  OPENAI: 'OpenAI (pre-IPO)', ANTH: 'Anthropic (pre-IPO)', SPCX: 'SpaceX (pre-IPO)',
  SPY: 'SPDR S&P 500 ETF Trust', QQQ: 'Invesco QQQ Trust', IWM: 'iShares Russell 2000 ETF', DIA: 'SPDR Dow Jones Industrial Average ETF',
  GDX: 'VanEck Gold Miners ETF', URA: 'Global X Uranium ETF', URNM: 'Sprott Uranium Miners ETF',
  SPX500: 'S&P 500', NAS100: 'Nasdaq 100', USA30: 'Dow Jones Industrial Average',
}
const STOCK_COLOR: Record<string, string> = {
  AAPL: '#1D1D1F', MSFT: '#00A4EF', GOOGL: '#4285F4', AMZN: '#FF9900', META: '#0866FF', FB: '#0866FF', TSLA: '#CC0000',
  NVDA: '#76B900', AMD: '#1A1A1A', INTC: '#0071C5', AVGO: '#CC092F', NFLX: '#E50914', V: '#1A1F71', MA: '#EB001B',
  PYPL: '#003087', JPM: '#1A1A1A', COIN: '#0052FF', HOOD: '#00C805', PLTR: '#1A1A1A', KO: '#F40009', DIS: '#113CCF',
  NKE: '#111111', ABNB: '#FF5A5F', SBUX: '#00704A', WMT: '#0071DC', MCD: '#DA291C', SNAP: '#E8D600', BA: '#0039A6',
  SAMSUNG: '#1428A0', SKHYNIX: '#E4002B', OPENAI: '#10A37F', ANTH: '#C96442', SPCX: '#1A1A1A',
}

/* Currencies: names and the flag drawn for each (SymbolIcon.tsx). */
export const CURRENCIES: Record<string, string> = {
  USD: 'U.S. Dollar', EUR: 'Euro', JPY: 'Japanese Yen', GBP: 'British Pound', CHF: 'Swiss Franc', AUD: 'Australian Dollar',
  CAD: 'Canadian Dollar', NZD: 'New Zealand Dollar', CNH: 'Chinese Yuan (offshore)', SGD: 'Singapore Dollar', SEK: 'Swedish Krona',
  KRW: 'South Korean Won', NOK: 'Norwegian Krone', INR: 'Indian Rupee', MXN: 'Mexican Peso', TWD: 'New Taiwan Dollar',
  ZAR: 'South African Rand', BRL: 'Brazilian Real',
}

export const COMMODITIES: Record<string, [name: string, kind: 'metal' | 'oil' | 'gas', color: string]> = {
  XAU: ['Gold', 'metal', '#D4AF37'], XAG: ['Silver', 'metal', '#B8BEC6'], XPT: ['Platinum', 'metal', '#D9DDE2'],
  XPD: ['Palladium', 'metal', '#A8ADB8'], HG: ['Copper', 'metal', '#B87333'],
  WTI: ['WTI Crude Oil', 'oil', '#2B2B2B'], BRENT: ['Brent Crude Oil', 'oil', '#3A3226'], NATGAS: ['Natural Gas', 'gas', '#2F6FED'],
}

/** a ticker without the venue suffix ("GOOGL_1" → "GOOGL") */
export const rootTicker = (base: string) => base.replace(/_\d+$/, '')

/** the ticker as shown in the list ("BTCUSD", "EURUSD", "XAUUSD", "AAPL") */
export const displayTicker = (row: Pick<MarketRow, 'base' | 'quote' | 'group'>) =>
  row.group === 'stocks' || row.group === 'indices' ? rootTicker(row.base) : rootTicker(row.base) + row.quote

/** the description line of a market ("Bitcoin", "Euro / U.S. Dollar", "Apple Inc.") */
export function describe(row: Pick<MarketRow, 'base' | 'quote' | 'group'>): string {
  const base = rootTicker(row.base)
  if (row.group === 'forex') return `${CURRENCIES[base] || base} / ${CURRENCIES[row.quote] || row.quote}`
  if (row.group === 'commodities') return COMMODITIES[base]?.[0] || `${base} / ${row.quote}`
  if (row.group === 'stocks' || row.group === 'indices') return STOCKS[base] || `${base} / ${row.quote}`
  return CRYPTO[base]?.[0] || `${base} / ${row.quote}`
}

/** stable colour from a ticker for markets without a curated colour */
export function hashColor(key: string): string {
  let h = 0
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return `hsl(${h % 360} 52% 42%)`
}

/* currency signs drawn in the badge instead of a letter */
const GLYPH: Record<string, string> = { BTC: '₿', ETH: 'Ξ', LTC: 'Ł', DOGE: 'Ð', XMR: 'ɱ' }

export type IconSpec =
  | { kind: 'mono'; text: string; color: string; shape: 'circle' | 'square' }
  | { kind: 'pair'; a: string; b: string }
  | { kind: 'commodity'; type: 'metal' | 'oil' | 'gas'; color: string }

/** how SymbolIcon draws a market */
export function iconSpec(row: Pick<MarketRow, 'base' | 'quote' | 'group'>): IconSpec {
  const base = rootTicker(row.base)
  if (row.group === 'forex') return { kind: 'pair', a: base, b: row.quote }
  if (row.group === 'commodities' && COMMODITIES[base]) return { kind: 'commodity', type: COMMODITIES[base][1], color: COMMODITIES[base][2] }
  if (row.group === 'stocks' || row.group === 'indices')
    return { kind: 'mono', text: base.slice(0, base.length <= 2 ? 2 : 1), color: STOCK_COLOR[base] || hashColor(base), shape: 'square' }
  return { kind: 'mono', text: GLYPH[base] || (/^\d/.test(base) ? base.slice(0, 2) : base.slice(0, 1)), color: CRYPTO[base]?.[1] || hashColor(base), shape: 'circle' }
}

/** case-insensitive match on ticker, symbol and name; tickers that start with the query first */
export function search(rows: readonly MarketRow[], query: string, group: SymbolGroup | 'all'): MarketRow[] {
  const q = query.trim().toLowerCase().replace(/[\s/_-]+/g, '')
  const pool = group === 'all' ? rows : rows.filter(r => r.group === group)
  if (!q) return [...pool]
  const scored: [number, MarketRow][] = []
  for (const r of pool) {
    const ticker = r.base.toLowerCase(), pair = (r.base + r.quote).toLowerCase(), name = describe(r).toLowerCase().replace(/[\s/_-]+/g, '')
    const score = ticker === q ? 0 : pair === q ? 1 : ticker.startsWith(q) ? 2 : pair.startsWith(q) ? 3 : name.startsWith(q) ? 4 : pair.includes(q) ? 5 : name.includes(q) ? 6 : -1
    if (score >= 0) scored.push([score, r])
  }
  return scored.sort((a, b) => a[0] - b[0]).map(([, r]) => r)
}

/** the overview reply → picker rows (markets the catalogue does not know are kept) */
export function toRows(data: unknown): MarketRow[] {
  if (!Array.isArray(data)) return []
  const rows: MarketRow[] = []
  for (const m of data as Record<string, unknown>[]) {
    if (!m || typeof m.symbol !== 'string' || typeof m.base !== 'string') continue
    const group = (GROUPS as readonly string[]).includes(String(m.group)) ? m.group as SymbolGroup : 'crypto'
    const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v !== '' && Number.isFinite(Number(v)) ? Number(v) : null)
    const price = num(m.price)
    /* a closed market without a last price reports 0: show it as unknown */
    rows.push({ symbol: m.symbol, base: m.base, quote: typeof m.quote === 'string' ? m.quote : 'USD', group, isOpen: m.isOpen !== false, price: price && price > 0 ? price : null, change: num(m.change), maxLeverage: num(m.maxLeverage), prevDay: num(m.prevDay), dayVolume: num(m.dayVolume) })
  }
  return rows
}
