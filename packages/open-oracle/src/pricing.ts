import { SCALE, decimal, format, mul, divide, divRound, abs, clamp, ln, exp, LN2, median } from './decimal.ts';
import type { Source, Observation, OraclePrice, SourceContribution, OracleConfig, PricingMode } from './types.ts';
export const DEFAULT_CONFIG: OracleConfig = Object.freeze({
  version: 'gaacp-research-2', algorithmVersion: 'GAACP-v2', confidenceVersion: 'quality-v1',
  baseWeights: Object.freeze({ gains: '0.4', hyperliquid: '0.3', gmx: '0.3', dydx: '0.3', lighter: '0.3' }),
  halfLifeMs: 2000, maxAgeMs: 10000, maxAlignmentMs: 2000,
  sigmaFloor: '0.0001', huberK: '2.5', dualTolerance: '0.01', hardDeviation: '0.05',
  allowReceiptTimestamps: false, reliabilityWindowMs: 300000, watermarkMs: 2000,
});
/* A frozen configuration cannot change after validation, so it is validated and parsed once (evaluation hot path). */
const validated = new WeakSet<OracleConfig>();
const deeplyFrozen = (c: OracleConfig): boolean => Object.isFrozen(c) && Object.isFrozen(c.baseWeights) &&
  (!c.sourcePolicies || (Object.isFrozen(c.sourcePolicies) && Object.values(c.sourcePolicies).every(p => Object.isFrozen(p))));
export function validateConfig(c: OracleConfig): void {
  if (validated.has(c)) return;
  for (const n of [c.halfLifeMs, c.maxAgeMs, c.maxAlignmentMs, c.reliabilityWindowMs, c.watermarkMs])
    if (!Number.isSafeInteger(n) || n <= 0) throw new RangeError('invalid_time_policy');
  if (c.maxAgeMs / c.halfLifeMs > 64) throw new RangeError('freshness_domain');
  for (const n of [c.sigmaFloor, c.huberK, c.dualTolerance, c.hardDeviation])
    if (decimal(n) <= 0n) throw new RangeError('invalid_threshold');
  for (const [, weight] of Object.entries(c.baseWeights))
    if (weight === undefined || decimal(weight) < 0n) throw new RangeError('negative_base_weight');
  for (const policy of Object.values(c.sourcePolicies ?? {}))
    if (!Number.isSafeInteger(policy.halfLifeMs) || !Number.isSafeInteger(policy.maxAgeMs) || policy.halfLifeMs <= 0 || policy.maxAgeMs <= 0 || policy.maxAgeMs / policy.halfLifeMs > 64 ||
        (policy.allowReceiptTimestamps !== undefined && typeof policy.allowReceiptTimestamps !== 'boolean')) throw new RangeError('invalid_source_policy');
  if (c.outlierQuorum !== undefined && (!Number.isSafeInteger(c.outlierQuorum) || c.outlierQuorum < 0 || c.outlierQuorum === 1)) throw new RangeError('invalid_outlier_quorum');
  if (c.maxSpread !== undefined && decimal(c.maxSpread) <= 0n) throw new RangeError('invalid_threshold');
  if (!c.version || !c.algorithmVersion || !c.confidenceVersion) throw new RangeError('unversioned_config');
  if (deeplyFrozen(c)) validated.add(c);
}
interface Thresholds { sigmaFloor: bigint; huberK: bigint; dualTolerance: bigint; hardDeviation: bigint; maxSpread: bigint | null; weights: Map<string, bigint> }
const parsed = new WeakMap<OracleConfig, Thresholds>();
function thresholds(c: OracleConfig): Thresholds {
  const hit = parsed.get(c);
  if (hit) return hit;
  const t = { sigmaFloor: decimal(c.sigmaFloor), huberK: decimal(c.huberK), dualTolerance: decimal(c.dualTolerance), hardDeviation: decimal(c.hardDeviation),
    maxSpread: c.maxSpread === undefined ? null : decimal(c.maxSpread), weights: new Map(Object.entries(c.baseWeights).map(([k, v]) => [k, decimal(v!)])) };
  if (validated.has(c)) parsed.set(c, t);
  return t;
}
/*
 * Bounded memo tables for pure integer functions. Every market is evaluated every second with mostly unchanged inputs:
 * a price string, its logarithm and a freshness factor for one age and half-life always give the same value, so
 * they are computed once. Results are identical; a full table is cleared, never grown.
 */
function memo<K, V>(limit: number): (key: K, compute: () => V) => V {
  const table = new Map<K, V>();
  return (key, compute) => {
    let value = table.get(key);
    if (value === undefined) { value = compute(); if (table.size >= limit) table.clear(); table.set(key, value); }
    return value;
  };
}
const parsedPrice = memo<string, bigint>(16384), logarithm = memo<bigint, bigint>(16384), decay = memo<string, bigint>(4096);
const MAD_SCALE = decimal('1.4826'), DUAL_COVERAGE = decimal('0.8'), SINGLE_COVERAGE = decimal('0.5');
interface Factors { freshness: bigint; reliability: bigint; deviation: bigint; independence: bigint }
interface Row { o: Observation; p: bigint; c: SourceContribution; f: Factors; log?: bigint; w?: bigint; weight?: bigint }
/** Evaluate only observations known by event time AND receipt time; inputs are immutable. */
export function calculatePrice(marketId: string, observations: Observation[], evaluationTime: number,
  config: OracleConfig = DEFAULT_CONFIG, previous: OraclePrice | null = null,
  session = 'UNKNOWN', configuredSourceCount = 3): OraclePrice {
  validateConfig(config);
  const t = thresholds(config);
  if (!Number.isSafeInteger(evaluationTime) || evaluationTime <= 0) throw new RangeError('invalid_evaluation_time');
  const seen = new Set<Source>();
  const rows: Row[] = [];
  for (const o of [...observations].sort((a, b) => a.source.localeCompare(b.source))) {
    let reason: string | null = null, p = 0n;
    if (!Object.hasOwn(config.baseWeights, o.source)) continue;
    const policy = config.sourcePolicies?.[o.source] ?? config;
    try { p = parsedPrice(String(o.price), () => decimal(o.price)); if (p <= 0n) reason = 'invalid_price'; } catch { reason = 'invalid_price'; }
    if (o.marketId !== marketId || !o.mappingVerified) reason = 'mapping_unverified';
    else if (!o.quoteValid) reason = 'quote_unverified';
    else if (o.semantics !== 'UNDERLYING_REFERENCE') reason = 'incompatible_semantics';
    else if (!Number.isSafeInteger(o.timestamp) || o.timestamp <= 0 || !Number.isSafeInteger(o.receivedAt) || o.receivedAt <= 0) reason = 'invalid_timestamp';
    else if (o.timestamp > o.receivedAt + 1000) reason = 'clock_skew';
    else if (o.timestamp > evaluationTime || o.receivedAt > evaluationTime) reason = 'future_observation';
    else if (evaluationTime - o.timestamp > policy.maxAgeMs) reason = 'stale';
    else if (o.timestampKind === 'RECEIPT' && !(config.sourcePolicies?.[o.source]?.allowReceiptTimestamps ?? config.allowReceiptTimestamps)) reason = 'timestamp_unverified';
    if (seen.has(o.source)) reason = 'duplicate_source';
    seen.add(o.source);
    let reliability = SCALE;
    try { const text = String(o.reliability ?? '1'); reliability = parsedPrice(text, () => decimal(text)); if (reliability < 0n || reliability > SCALE) reason = 'invalid_reliability'; }
    catch { reason = 'invalid_reliability'; }
    const age = Math.max(0, evaluationTime - o.timestamp);
    const freshness = reason ? 0n : decay(`${age}/${policy.halfLifeMs}`, () => exp(-divRound(LN2 * BigInt(age), BigInt(policy.halfLifeMs))));
    rows.push({ o, p, f: { freshness, reliability: clamp(reliability), deviation: SCALE, independence: SCALE }, c: { source: o.source, sourceMarketId: o.sourceMarketId, rawPrice: o.rawPrice ?? o.price,
      normalizedPrice: o.price, timestamp: o.timestamp, receivedAt: o.receivedAt, timestampKind: o.timestampKind,
      ageMs: age, eligible: !reason, exclusionReason: reason, freshness: format(freshness),
      reliability: format(clamp(reliability)), deviation: '1', independence: '1', dependencyStatus: 'UNVERIFIED',
      dependencyEvidence: o.dependencyEvidence ?? null, calibrated: o.calibrated ?? false,
      residual: '0', rawWeight: '0', weight: '0', rawObservation: o.raw ?? null, microstructure: o.microstructure ?? {} } });
  }
  let eligible = rows.filter(r => r.c.eligible);
  if (eligible.length) {
    const newest = Math.max(...eligible.map(r => r.o.timestamp));
    for (const r of eligible) if (newest - r.o.timestamp > config.maxAlignmentMs) {
      r.c.eligible = false; r.c.exclusionReason = 'timestamp_misaligned';
    }
    eligible = rows.filter(r => r.c.eligible);
  }
  let sigma = t.sigmaFloor, spread = 0n, divergent = false;
  // Natural logs are computed once per input (integer series; the dominant evaluation cost).
  const logOf = (r: Row): bigint => r.log ??= logarithm(r.p, () => ln(r.p));
  // Robust step for three or more sources (GAACP-v2 generalises the v1 triple rule; three sources behave exactly as before).
  if (eligible.length >= 3) {
    const center = median(eligible.map(r => r.p)), centerLog = logarithm(center, () => ln(center));
    const residuals = eligible.map(r => logOf(r) - centerLog);
    const med = median(residuals);
    sigma = mul(MAD_SCALE, median(residuals.map(r => abs(r - med))));
    if (sigma < t.sigmaFloor) sigma = t.sigmaFloor;
    const hard: Row[] = [];
    eligible.forEach((r, i) => {
      const residual = residuals[i]!; r.c.residual = format(residual);
      const z = divide(abs(residual), sigma);
      r.f.deviation = z <= t.huberK ? SCALE : divide(t.huberK, z); r.c.deviation = format(r.f.deviation);
      if (abs(residual) <= t.hardDeviation) return;
      // A agreeing pair must carry explicit independent evidence; correlation is insufficient.
      const peers = eligible.filter(p => p !== r);
      const first = peers[0]!.o.dependencyGroup;
      const independent = peers.every(p => p.o.independentEvidence) && !(first && peers.every(p => p.o.dependencyGroup === first));
      // The widest pairwise log distance among the peers is their largest log minus their smallest.
      const logs = peers.map(logOf);
      const peersAgree = logs.reduce((a, b) => b > a ? b : a) - logs.reduce((a, b) => b < a ? b : a) <= t.dualTolerance;
      if (independent && peersAgree) { r.c.eligible = false; r.c.exclusionReason = 'independently_confirmed_outlier'; }
      else { divergent = true; hard.push(r); }
    });
    // GAACP-v3 quorum rule: a minority of sources beyond the hard deviation is excluded, instead of halting the
    // market, when at least `outlierQuorum` other sources (a strict majority) agree within the two-source tolerance.
    const quorum = config.outlierQuorum ?? 0;
    if (divergent && quorum > 0) {
      const inliers = eligible.filter(r => r.c.eligible && !hard.includes(r)), logs = inliers.map(logOf);
      if (inliers.length >= quorum && inliers.length * 2 > eligible.length &&
          logs.reduce((a, b) => b > a ? b : a) - logs.reduce((a, b) => b < a ? b : a) <= t.dualTolerance) {
        for (const r of hard) { r.c.eligible = false; r.c.exclusionReason = 'quorum_outlier'; }
        divergent = false;
      }
    }
    eligible = rows.filter(r => r.c.eligible);
  }
  if (eligible.length === 2) {
    spread = abs(logOf(eligible[0]!) - logOf(eligible[1]!));
    divergent ||= spread > t.dualTolerance;
    // Re-evaluate the source set; triple-source residual weights no longer apply.
    for (const r of eligible) { r.f.deviation = SCALE; r.c.deviation = '1'; r.c.residual = '0'; }
  } else if (eligible.length >= 3 && t.maxSpread !== null) {
    // GAACP-v3 agreement bound: the published sources may not differ from one another by more than `maxSpread`
    // (a split market is DIVERGENT, never priced at a midpoint no source quotes).
    const logs = eligible.map(logOf);
    spread = logs.reduce((a, b) => b > a ? b : a) - logs.reduce((a, b) => b < a ? b : a);
    divergent ||= spread > t.maxSpread;
  }
  const groups = new Map<string, number>();
  for (const r of eligible) if (r.o.dependencyGroup && r.o.dependencyEvidence)
    groups.set(r.o.dependencyGroup, (groups.get(r.o.dependencyGroup) ?? 0) + 1);
  for (const r of eligible) {
    if (r.o.dependencyGroup && r.o.dependencyEvidence) {
      r.f.independence = divRound(SCALE, BigInt(groups.get(r.o.dependencyGroup)!)); r.c.independence = format(r.f.independence);
      r.c.dependencyStatus = 'DOCUMENTED';
    }
    // The contribution strings are the formatted factors; the arithmetic uses the same exact integers.
    let w = t.weights.get(r.o.source)!;
    for (const factor of [r.f.freshness, r.f.reliability, r.f.deviation, r.f.independence]) w = mul(w, factor);
    r.w = w; r.c.rawWeight = format(w);
  }
  const total = eligible.reduce((s, r) => s + r.w!, 0n);
  let mode: PricingMode = session === 'CLOSED' ? 'MARKET_CLOSED' : divergent ? 'DIVERGENT' :
    !eligible.length || total === 0n ? 'UNAVAILABLE' : eligible.length >= 4 ? 'MULTI_SOURCE' : eligible.length === 3 ? 'TRIPLE_SOURCE' : eligible.length === 2 ? 'DUAL_SOURCE' : 'SINGLE_SOURCE';
  let price: string | null = null, confidence = 0, referenceTimestamp: number | null = null;
  if (total > 0n && !divergent && session !== 'CLOSED') {
    // Report weights sum exactly to 1; assign the bounded rounding residue to the largest weight.
    const largest = eligible.reduce((a, b) => a.w! >= b.w! ? a : b);
    let used = 0n;
    for (const r of eligible) if (r !== largest) { r.weight = divide(r.w!, total); r.c.weight = format(r.weight); used += r.weight; }
    largest.weight = SCALE - used; largest.c.weight = format(largest.weight);
    const weighted = eligible.reduce((s, r) => s + r.p * r.weight!, 0n);
    price = format(divRound(weighted, SCALE)); referenceTimestamp = Math.min(...eligible.map(r => r.o.timestamp));
    let quality = 0n;
    for (const r of eligible) {
      let q = r.weight!;
      for (const factor of [r.f.freshness, r.f.reliability, r.f.deviation, r.f.independence]) q = mul(q, factor);
      quality += q;
    }
    const coverage = eligible.length >= 3 ? SCALE : eligible.length === 2 ? DUAL_COVERAGE : SINGLE_COVERAGE;
    confidence = Number(format(mul(clamp(mul(quality, coverage)), 100n * SCALE)));
  }
  let stale = false;
  if (price === null && previous?.price !== null && previous?.price !== undefined &&
      previous.marketId === marketId && previous.timestamp <= evaluationTime) {
    price = previous.price; referenceTimestamp = previous.referenceTimestamp; stale = true;
    if (mode === 'UNAVAILABLE') mode = 'STALE';
  }
  return { marketId, price, timestamp: evaluationTime, referenceTimestamp, pricingMode: mode,
    confidence, sources: rows.map(r => r.c), algorithmVersion: config.algorithmVersion,
    configurationVersion: config.version, confidenceVersion: config.confidenceVersion,
    stale, eligibleSourceCount: eligible.length, configuredSourceCount, dispersion: format(sigma),
    spread: format(spread), marketSession: session };
}
