/* Types for index.mjs (shared trading-commission schedule). */
export declare const COMMISSION: Readonly<{
  charged: 'open_and_close'
  perLotUsd: Readonly<{ standard: number; 'one-phase': number; instant: number }>
  perLotClasses: readonly string[]
  zeroClasses: readonly string[]
  cryptoNotionalPct: string
  fallbackPct: Readonly<{ btcEth: string; crypto: string; forex: string; other: string }>
}>
export declare function perLotUsd(model: string): number
export declare function fallbackPct(meta: { base?: string; group?: string } | null | undefined, symbol?: string): string
