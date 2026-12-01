/* Wording built from the challenge catalog (challengePlans.ts). Every public
   leverage and reward-cycle figure comes from here, so a page can never state a
   number the catalog does not hold. */
import { challengePlans, type ChallengePlan } from './challengePlans'
import { FP_DYNAMIC_TIERS, FP_MASTER_LEVERAGE } from './leveragePolicy'

type Pair = { en: string; fa: string }
const fa = (v: number) => new Intl.NumberFormat('fa-IR', { useGrouping: false }).format(v)
const CYCLE = { weekly: ['weekly', 'هفتگی'], biweekly: ['bi-weekly', 'دوهفته‌ای'], on_demand: ['on-demand', 'درخواستی'] } as const
const ASSET = { forex: ['forex', 'فارکس'], metals: ['metals', 'فلزات'], energies: ['energies', 'انرژی'], indices: ['indices', 'شاخص'], crypto: ['crypto', 'رمزارز'] } as const
export const catalogPlan = (slug: string): ChallengePlan => challengePlans.find(p => p.slug === slug)!
const or = (xs: string[], word: string, sep: string) => xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(sep)} ${word} ${xs[xs.length - 1]}`

/** "weekly 60%, bi-weekly 80% or on-demand 100%" */
export function cycleSentence(slug: string): Pair {
  const c = catalogPlan(slug).rewardCycles
  return { en: or(c.map(x => `${CYCLE[x.key][0]} ${x.splitPct}%`), 'or', ', '), fa: or(c.map(x => `${CYCLE[x.key][1]} ${fa(x.splitPct)}٪`), 'یا', '، ') }
}
/** "Weekly 60% · Bi-weekly 80% · On demand 100%" (the Rulebook table form) */
export function cycleCell(slug: string): Pair {
  const name = { weekly: 'Weekly', biweekly: 'Bi-weekly', on_demand: 'On demand' }
  const c = catalogPlan(slug).rewardCycles
  return c.length ? { en: c.map(x => `${name[x.key]} ${x.splitPct}%`).join(' · '), fa: c.map(x => `${CYCLE[x.key][1]} ${fa(x.splitPct)}٪`).join(' · ') } : { en: 'None', fa: 'ندارد' }
}
/** The share range a plan's cycles pay: [lowest, highest]. */
export const cycleRange = (p: Pick<ChallengePlan, 'rewardCycles'>): [number, number] | null => {
  const s = p.rewardCycles.map(c => c.splitPct)
  return s.length ? [Math.min(...s), Math.max(...s)] : null
}
/** Asset-class leverage of a plan, in catalog order; null = the Openfund ceilings apply. */
export const leverageRows = (value: ChallengePlan['referenceLeverageX']): Array<{ asset: keyof typeof ASSET; x: number }> | null =>
  value && typeof value === 'object' ? (Object.keys(ASSET) as Array<keyof typeof ASSET>).filter(a => Number(value[a]) > 0).map(asset => ({ asset, x: Number(value[asset]) })) : null

const matrix = (slug: string) => leverageRows(catalogPlan(slug).referenceLeverageX)!
/* classes with the same ratio are named together, as published */
const grouped = (slug: string, f: (names: string, x: number) => string, i: 0 | 1, join: string) => {
  const out: Array<[string[], number]> = []
  for (const r of matrix(slug)) { const last = out[out.length - 1]; if (last && last[1] === r.x) last[0].push(ASSET[r.asset][i]); else out.push([[ASSET[r.asset][i]], r.x]) }
  return out.map(([names, x]) => f(names.join(join), x))
}
/** The leverage paragraph of the Rulebook. */
export function leverageParagraph(): Pair {
  const tiers = FP_DYNAMIC_TIERS.map(t => t[1])
  const en = (slug: string) => grouped(slug, (n, x) => `${n} ${x}×`, 0, '/').join(', ')
  const faText = (slug: string) => { const parts = grouped(slug, (n, x) => `${n} ${fa(x)}`, 1, ' و '); return or(parts, 'و', '، ') }
  const same = JSON.stringify(catalogPlan('standard').referenceLeverageX) === JSON.stringify(catalogPlan('one-phase').referenceLeverageX)
  return {
    en: `New ${same ? 'Standard and One-phase evaluations: ' + en('standard') : `Standard evaluations: ${en('standard')}. One-phase evaluations: ${en('one-phase')}`}. Instant base: ${en('instant')}. Standard and One-phase Master crypto is ${FP_MASTER_LEVERAGE.standard.crypto}×. Master metals, energies and indices use cumulative lot tiers: ${tiers.join('/')}×. Previously issued accounts retain their frozen terms.`,
    fa: `ارزیابی جدید ${same ? 'استاندارد و تک‌مرحله‌ای: ' + faText('standard') : `استاندارد: ${faText('standard')}؛ تک‌مرحله‌ای: ${faText('one-phase')}`} برابر. پایهٔ آنی: ${faText('instant')} برابر. رمزارز مستر استاندارد و تک‌مرحله‌ای ${fa(FP_MASTER_LEVERAGE.standard.crypto)} برابر است. مارجین فلزات و انرژی و شاخص مستر با پله‌های تجمعی ${tiers.map(fa).join('/')} محاسبه می‌شود. حساب‌های قبلی تابع شرایط ثابت زمان صدور هستند.`,
  }
}
