import { decimal, mul, ln, abs, format } from './decimal.ts';
/**
 * Cross-provider equivalence for the Openfund pricing service.
 *
 * A rule joins a Gains crypto market to at most one Hyperliquid main-dex perp,
 * one GMX oracle token on one network, one active dYdX v4 BASE-USD perpetual
 * and one active Lighter perp. Ticker similarity alone is
 * never accepted: every member needs
 *   1. a structural identity (Gains base and USD quote, Hyperliquid default-dex
 *      USD oracle, GMX network-scoped token address with a unique symbol, dYdX
 *      ACTIVE BASE-USD ticker, Lighter active perp with a unique symbol), and
 *   2. price confirmation: a live observation whose unit-normalized price is
 *      within `maxDeviation` (log distance) of the Gains price taken in the
 *      same discovery window.
 * Members that fail either check stay source-scoped. Forex and metals join
 * only through the reviewed `SYMBOL_ALIASES` table below (ADR 0087), never by
 * ticker similarity; stocks, indices and energy are never joined.
 * Stablecoins are excluded: their USD price is the quantity under test.
 */
export const STABLECOINS = Object.freeze(new Set(['USDC', 'USDT', 'DAI', 'USDE', 'FDUSD', 'TUSD', 'USDC.E', 'USDS', 'PYUSD', 'FRAX', 'LUSD', 'GHO', 'USD1', 'RLUSD']));
/** Hyperliquid lists some low-priced assets per 1,000 units (kPEPE = 1,000 PEPE). */
const HL_THOUSANDS = /^k([A-Z0-9]+)$/;
/** Lighter (and dYdX, where used) list some low-priced assets per 1,000 units (1000PEPE). */
const THOUSANDS = /^1000([A-Z0-9]+)$/;

/**
 * Reviewed venue symbols for Gains forex and metal markets (ADR 0087). Each entry names the one venue market that
 * tracks the same spot underlying in the same orientation (USD/JPY is yen per dollar on every venue). An alias is an
 * identity claim, not a price: every member still needs price confirmation within `aliasMaxDeviation` of Gains.
 * Verified against the public market lists on 2026-12-11: Lighter `orderBookDetails` (active perps) and the Hyperliquid
 * `xyz` builder dex (`metaAndAssetCtxs`, not delisted). Deliberately absent:
 *   - PAXG and XAUT (Hyperliquid main dex, Lighter, dYdX): tokenized gold with its own premium and issuer risk;
 *   - NATGAS, WTI, BRENT (energy futures): contract months differ by venue (NATGAS was 12 % from Gains);
 *   - xyz:KRW and xyz:DXY: delisted; every other Hyperliquid builder dex lists these markets only as delisted.
 * Hyperliquid names are builder-dex coins (`dex:COIN`); the service must poll that dex (`builderDexs`).
 */
export const SYMBOL_ALIASES = Object.freeze({
  'XAU/USD': Object.freeze({ lighter: 'XAU', hyperliquid: 'xyz:GOLD' }),
  'XAG/USD': Object.freeze({ lighter: 'XAG', hyperliquid: 'xyz:SILVER' }),
  'XPT/USD': Object.freeze({ lighter: 'XPT', hyperliquid: 'xyz:PLATINUM' }),
  'XPD/USD': Object.freeze({ lighter: 'XPD', hyperliquid: 'xyz:PALLADIUM' }),
  'HG/USD': Object.freeze({ lighter: 'XCU', hyperliquid: 'xyz:COPPER' }),
  'EUR/USD': Object.freeze({ lighter: 'EURUSD', hyperliquid: 'xyz:EUR' }),
  'GBP/USD': Object.freeze({ lighter: 'GBPUSD', hyperliquid: 'xyz:GBP' }),
  'USD/JPY': Object.freeze({ lighter: 'USDJPY', hyperliquid: 'xyz:JPY' }),
  'USD/CHF': Object.freeze({ lighter: 'USDCHF' }),
  'USD/CAD': Object.freeze({ lighter: 'USDCAD' }),
  'AUD/USD': Object.freeze({ lighter: 'AUDUSD' }),
  'NZD/USD': Object.freeze({ lighter: 'NZDUSD' }),
  'USD/KRW': Object.freeze({ lighter: 'USDKRW' }),
});
/** The builder dexes the alias table needs, so a host polls no more Hyperliquid dexes than it uses. */
export const aliasBuilderDexs = (aliases = SYMBOL_ALIASES) => [...new Set(Object.values(aliases).map(a => a.hyperliquid?.split(':')[0]).filter(Boolean))].sort();
const upper = value => typeof value === 'string' ? value.trim().toUpperCase() : '';
const isCrypto = market => /crypto/i.test(String(market.assetClass ?? market.raw?.group ?? market.raw?.category ?? ''));
const distance = (a, b) => abs(ln(a) - ln(b));
const positive = value => { try { const n = decimal(String(value)); return n > 0n ? n : null; } catch { return null; } };

/**
 * @param {{gains: object[], hyperliquid?: object[], gmx?: object[], dydx?: object[], lighter?: object[]}} inventories adapter inventories
 * @param {{gains: Map<string,string>, hyperliquid?: Map<string,string>, gmx?: Map<string,string>, dydx?: Map<string,string>, lighter?: Map<string,string>}} prices latest raw price per sourceMarketId
 * @param {{gmxNetwork?: string, maxDeviation?: string, exclude?: string[], at?: number}} options
 * @returns {{rules: object[], rejected: object[]}}
 */
export function buildEquivalences(inventories, prices, { gmxNetwork = 'arbitrum', maxDeviation = '0.1', exclude = [], at = Date.now(),
  aliases = SYMBOL_ALIASES, aliasMaxDeviation = '0.03' } = {}) {
  const limit = decimal(maxDeviation), excluded = new Set(exclude.map(upper)), rules = [], rejected = [];
  // Hyperliquid main-dex perps by unit; a unit listed twice is ambiguous and never joined.
  const hl = new Map(), hlCount = new Map();
  for (const m of inventories.hyperliquid ?? []) {
    if (m.dex !== '' || !m.identityVerified || m.delisted || m.instrumentType !== 'PERPETUAL_UNDERLYING' || m.quoteAsset !== 'USD') continue;
    const coin = String(m.coin ?? '');
    const thousand = HL_THOUSANDS.exec(coin);
    const unit = thousand ? thousand[1] : upper(coin);
    hlCount.set(unit, (hlCount.get(unit) ?? 0) + 1);
    hl.set(unit, { market: m, multiplier: thousand ? '0.001' : '1' });
  }
  // GMX oracle tokens on one network by symbol; duplicated symbols are ambiguous.
  const gmx = new Map(), gmxCount = new Map();
  for (const m of inventories.gmx ?? []) {
    if (m.network !== gmxNetwork || m.instrumentType !== 'TOKEN_REFERENCE' || !m.identityVerified || m.quoteAsset !== 'USD' || !m.unit) continue;
    const unit = upper(m.symbol);
    gmxCount.set(unit, (gmxCount.get(unit) ?? 0) + 1);
    gmx.set(unit, m);
  }
  // dYdX and Lighter perps by unit (a 1000-prefixed ticker is per 1,000 units); a unit listed twice is ambiguous.
  const perps = source => {
    const byUnit = new Map(), count = new Map();
    for (const m of inventories[source] ?? []) {
      if (!m.identityVerified || m.delisted || m.instrumentType !== 'PERPETUAL_UNDERLYING' || m.quoteAsset !== 'USD') continue;
      const coin = upper(m.coin ?? m.baseAsset), thousand = THOUSANDS.exec(coin), unit = thousand ? thousand[1] : coin;
      if (!unit) continue;
      count.set(unit, (count.get(unit) ?? 0) + 1);
      byUnit.set(unit, { market: m, multiplier: thousand ? '0.001' : '1' });
    }
    return { byUnit, count };
  };
  const dydx = perps('dydx'), lighter = perps('lighter');
  const seenBase = new Map();
  for (const g of inventories.gains ?? []) if (isCrypto(g) && g.quoteAsset === 'USD' && g.identityVerified) seenBase.set(upper(g.baseAsset), (seenBase.get(upper(g.baseAsset)) ?? 0) + 1);

  for (const g of inventories.gains ?? []) {
    const base = upper(g.baseAsset);
    if (!isCrypto(g) || g.quoteAsset !== 'USD' || !g.identityVerified || !base || excluded.has(base) || STABLECOINS.has(base)) continue;
    if (seenBase.get(base) > 1) { rejected.push({ market: g.sourceMarketId, source: 'gains', reason: 'gains_base_not_unique' }); continue; }
    const reference = positive(prices.gains?.get(g.sourceMarketId));
    if (!reference) { rejected.push({ market: g.sourceMarketId, source: 'gains', reason: 'no_reference_price' }); continue; }
    const members = [{ source: 'gains', sourceMarketId: g.sourceMarketId }], evidence = [`gains:${g.sourceMarketId} base ${base}/USD (catalog)`];
    const candidate = (source, sourceMarketId, raw, multiplier, sourceUnit, why) => {
      const p = positive(raw);
      if (!p) { rejected.push({ market: g.sourceMarketId, source, sourceMarketId, reason: 'no_candidate_price' }); return; }
      const normalized = multiplier === '1' ? p : mul(p, decimal(multiplier));
      const d = distance(normalized, reference);
      if (d > limit) { rejected.push({ market: g.sourceMarketId, source, sourceMarketId, reason: 'price_unconfirmed', distance: format(d) }); return; }
      members.push({ source, sourceMarketId, ...(multiplier === '1' ? {} : { priceMultiplier: multiplier }), ...(sourceUnit ? { sourceUnit } : {}) });
      evidence.push(`${source}:${sourceMarketId} ${why}; price within ${format(d)} log distance of Gains at ${new Date(at).toISOString()}`);
    };
    const h = hl.get(base);
    if (h && hlCount.get(base) === 1) candidate('hyperliquid', h.market.sourceMarketId, prices.hyperliquid?.get(h.market.sourceMarketId), h.multiplier,
      h.market.unit, h.multiplier === '1' ? 'default-dex USD perp oracle' : 'default-dex USD perp oracle quoted per 1,000 units');
    else if (h) rejected.push({ market: g.sourceMarketId, source: 'hyperliquid', reason: 'ambiguous_unit' });
    const x = gmx.get(base);
    if (x && gmxCount.get(base) === 1) candidate('gmx', x.sourceMarketId, prices.gmx?.get(x.sourceMarketId), '1', x.unit, `${gmxNetwork} oracle token ${x.unit} (unique symbol)`);
    else if (x) rejected.push({ market: g.sourceMarketId, source: 'gmx', reason: 'ambiguous_symbol' });
    for (const [source, set, why] of [['dydx', dydx, 'v4 ACTIVE BASE-USD perpetual oracle'], ['lighter', lighter, 'active perp USD index price']]) {
      const c = set.byUnit.get(base);
      if (c && set.count.get(base) === 1) candidate(source, c.market.sourceMarketId, prices[source]?.get(c.market.sourceMarketId), c.multiplier,
        c.market.unit, c.multiplier === '1' ? why : `${why} quoted per 1,000 units`);
      else if (c) rejected.push({ market: g.sourceMarketId, source, reason: 'ambiguous_unit' });
    }
    if (members.length > 1) rules.push({ canonicalId: g.sourceMarketId, quoteAsset: 'USD', unit: g.unit ?? g.baseAsset, members,
      evidence: `Openfund service equivalence (structural identity + price confirmation ≤ ${maxDeviation}): ${evidence.join(' | ')}` });
  }
  rules.push(...aliasRules(inventories, prices, { aliases, maxDeviation: aliasMaxDeviation, excluded, at }, rejected));
  return { rules, rejected };
}

/**
 * Forex and metal rules from the reviewed alias table. The table supplies the identity (one named venue market per
 * Gains market); each member must still be live, unambiguous on its venue and within `maxDeviation` of the Gains price.
 * The members keep their own unit and quote labels (Lighter `EURUSD` quotes in USD, a Hyperliquid builder-dex coin has
 * no quote label), so the registry accepts them only for the market the table names.
 */
function aliasRules(inventories, prices, { aliases, maxDeviation, excluded, at }, rejected) {
  const limit = decimal(maxDeviation), rules = [];
  const index = (rows, key, keep) => {
    const byKey = new Map(), count = new Map();
    for (const m of rows ?? []) { if (!keep(m)) continue; const k = key(m); count.set(k, (count.get(k) ?? 0) + 1); byKey.set(k, m); }
    return { byKey, count };
  };
  const venues = {
    lighter: index(inventories.lighter, m => String(m.coin ?? m.symbol), m => m.identityVerified && !m.delisted && m.instrumentType === 'PERPETUAL_UNDERLYING'),
    // Builder-dex coins are unverified by the adapter (no default-dex USD semantics); the alias table is their identity.
    hyperliquid: index(inventories.hyperliquid, m => String(m.coin), m => m.dex && !m.delisted && m.instrumentType === 'PERPETUAL_UNDERLYING' && String(m.coin).startsWith(`${m.dex}:`)),
  };
  for (const g of inventories.gains ?? []) {
    const names = Object.hasOwn(aliases, g.sourceMarketId) ? aliases[g.sourceMarketId] : null;
    if (!names || !g.identityVerified || isCrypto(g) || excluded.has(upper(g.baseAsset))) continue;
    const reference = positive(prices.gains?.get(g.sourceMarketId));
    if (!reference) { rejected.push({ market: g.sourceMarketId, source: 'gains', reason: 'no_reference_price' }); continue; }
    const members = [{ source: 'gains', sourceMarketId: g.sourceMarketId }], evidence = [`gains:${g.sourceMarketId} (catalog)`];
    for (const source of ['hyperliquid', 'lighter']) {
      const name = names[source];
      if (!name) continue;
      const set = venues[source], m = set.byKey.get(name);
      if (!m) { rejected.push({ market: g.sourceMarketId, source, reason: 'alias_not_listed', alias: name }); continue; }
      if (set.count.get(name) > 1) { rejected.push({ market: g.sourceMarketId, source, reason: 'ambiguous_unit', alias: name }); continue; }
      const p = positive(prices[source]?.get(m.sourceMarketId));
      if (!p) { rejected.push({ market: g.sourceMarketId, source, sourceMarketId: m.sourceMarketId, reason: 'no_candidate_price' }); continue; }
      const d = distance(p, reference);
      if (d > limit) { rejected.push({ market: g.sourceMarketId, source, sourceMarketId: m.sourceMarketId, reason: 'price_unconfirmed', distance: format(d) }); continue; }
      members.push({ source, sourceMarketId: m.sourceMarketId, sourceUnit: m.unit ?? null, sourceQuote: m.quoteAsset ?? null });
      evidence.push(`${source}:${m.sourceMarketId} reviewed alias ${name}; price within ${format(d)} log distance of Gains at ${new Date(at).toISOString()}`);
    }
    if (members.length > 1) rules.push({ canonicalId: g.sourceMarketId, quoteAsset: g.quoteAsset, unit: g.unit ?? g.baseAsset, members,
      evidence: `Openfund reviewed symbol alias (ADR 0087) + price confirmation ≤ ${maxDeviation}: ${evidence.join(' | ')}` });
  }
  return rules;
}
