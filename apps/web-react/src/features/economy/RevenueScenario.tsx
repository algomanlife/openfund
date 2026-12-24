/* The editable planning scenario of the Revenue Model page. Hypothetical
   inputs only; it never shows company figures (see scenario.ts). */
import { useEffect, useMemo, useState } from 'react'
import { number, text as t, type Locale } from '../information/content'
import { apiFetch } from '../../session/useOpenfundSession'
import { Field, Kpi, usd } from './ui'
import { SIZES, runScenario, type Inputs } from './scenario'

const ASSUMPTIONS = [
  { label: t('Conservative', 'محافظه‌کارانه'), values: { passRatePct: 6, activationRatePct: 75, firstPayoutRatePct: 20, avgTotalPayoutUsd: 600, attributedIbPct: 10, averageTraderSplitPct: 85 } },
  { label: t('Base', 'پایه'), values: { passRatePct: 10, activationRatePct: 85, firstPayoutRatePct: 33, avgTotalPayoutUsd: 1000, attributedIbPct: 20, averageTraderSplitPct: 85 } },
  { label: t('Stress', 'تنش'), values: { passRatePct: 20, activationRatePct: 95, firstPayoutRatePct: 55, avgTotalPayoutUsd: 1800, attributedIbPct: 70, averageTraderSplitPct: 75 } },
] as const

export default function RevenueScenario({ locale }: { locale: Locale }) {
  const [inputs, setInputs] = useState<Inputs>({ challengesSold: 1000, mix: { 10000: 40, 25000: 30, 50000: 20, 100000: 10 }, prices: { 10000: 0, 25000: 0, 50000: 0, 100000: 0 },
    ...ASSUMPTIONS[1].values, ambassadorSharePct: 20, operatingCostsUsd: 20000, reservePct: 25, refundRatePct: 2, existingPayoutLiabilitiesUsd: 0 })
  const [priceSource, setPriceSource] = useState<'catalog' | 'manual' | 'loading'>('loading')
  useEffect(() => {
    void apiFetch('/purchases/plans').then(r => {
      const plan = (r.data?.plans || []).find((p: { slug: string }) => p.slug === 'standard')
      if (plan?.priceUsd) { setInputs(v => ({ ...v, prices: Object.fromEntries(SIZES.map(k => [k, Number(plan.priceUsd[k]) || 0])) })); setPriceSource('catalog') } else setPriceSource('manual')
    }).catch(() => setPriceSource('manual'))
  }, [])
  const out = useMemo(() => runScenario(inputs), [inputs])
  const num = (key: keyof Inputs) => ({ type: 'number', min: 0, step: 'any', value: String(inputs[key]), onChange: (e: { target: { value: string } }) => setInputs(v => ({ ...v, [key]: Math.max(0, Number(e.target.value) || 0) })) })
  const rate = (key: keyof Inputs, min = 0, max = 100) => ({ ...num(key), min, max, onChange: (e: { target: { value: string } }) => setInputs(v => ({
    ...v, [key]: Math.max(min, Math.min(max, Number(e.target.value) || 0)),
  })) })
  const nested = (group: 'mix' | 'prices', k: string) => ({ type: 'number', min: 0, step: 'any', value: String(inputs[group][k]), onChange: (e: { target: { value: string } }) => { setInputs(v => ({ ...v, [group]: { ...v[group], [k]: Math.max(0, Number(e.target.value) || 0) } })); if (group === 'prices') setPriceSource('manual') } })
  return <div className="econ-calc">
    <div className="uk-card uk-card-default uk-card-body econ-panel">
      <div className="econ-banner" role="note">{t('SCENARIO ONLY. Every input is hypothetical and editable. Results are not company figures, not treasury balances and not forecasts. Defaults for pass and payout rates are illustrative values informed by, but not equal to, the sources below.', 'فقط سناریو. همهٔ ورودی‌ها فرضی و قابل ویرایش‌اند. نتایج، آمار شرکت، موجودی خزانه یا پیش‌بینی نیستند. مقادیر پیش‌فرض نرخ قبولی و پرداخت، نمایشی و الهام‌گرفته از منابع زیرند و با آن‌ها برابر نیستند.')[locale]}</div>
      <div className="econ-form">
        {ASSUMPTIONS.map(preset => <button key={preset.label.en} type="button" className="uk-button uk-button-primary button" onClick={() =>
          setInputs(previous => ({ ...previous, ...preset.values }))}>{preset.label[locale]}</button>)}
        <Field label={t('Challenges sold', 'تعداد چلنج فروخته‌شده')[locale]}><input className="uk-input" {...num('challengesSold')} /></Field>
        <Field label={t('Refunds, % of gross', 'بازپرداخت، ٪ ناخالص')[locale]}><input className="uk-input" {...rate('refundRatePct')} /></Field>
        {SIZES.map(k => <Field key={'m' + k} label={`${t('Mix weight', 'وزن ترکیب')[locale]} ${Number(k) / 1000}K`}><input className="uk-input" {...nested('mix', k)} /></Field>)}
        {SIZES.map(k => <Field key={'p' + k} label={`${t('Price', 'قیمت')[locale]} ${Number(k) / 1000}K (USD)`} hint={priceSource === 'catalog' ? t('Loaded from the live catalog', 'بارگیری‌شده از کاتالوگ فعلی')[locale] : undefined}><input className="uk-input" {...nested('prices', k)} /></Field>)}
        <Field label={t('Pass rate %', 'نرخ قبولی ٪')[locale]}><input className="uk-input" {...rate('passRatePct')} /></Field>
        <Field label={t('First payout rate % (of activated accounts)', 'نرخ اولین پاداش ٪ (از حساب‌های فعال‌شده)')[locale]}><input className="uk-input" {...rate('firstPayoutRatePct')} /></Field>
        <Field label={t('Average total payout per paid trader (USD)', 'میانگین کل پاداش هر دریافت‌کننده (دلار)')[locale]}><input className="uk-input" {...num('avgTotalPayoutUsd')} /></Field>
        <Field label={t('Sales eligible for ambassador commission %', 'فروش مشمول کمیسیون سفیر ٪')[locale]}><input className="uk-input" {...rate('ambassadorSharePct')} /></Field>
        <Field label={t('Funded activation rate %', 'نرخ فعال‌سازی حساب فاندد ٪')[locale]}><input className="uk-input" {...rate('activationRatePct')} /></Field>
        <Field label={t('IB-attributed share of payouts %', 'سهم پرداخت‌های منتسب به IB ٪')[locale]}><input className="uk-input" {...rate('attributedIbPct')} /></Field>
        <Field label={t('Average trader profit share %', 'میانگین سهم سود تریدر ٪')[locale]}><input className="uk-input" {...rate('averageTraderSplitPct', 75)} /></Field>
        <Field label={t('Existing payout liabilities (USD)', 'تعهدات پرداخت موجود (دلار)')[locale]}><input className="uk-input" {...num('existingPayoutLiabilitiesUsd')} /></Field>
        <Field label={t('Operating costs (USD)', 'هزینه‌های عملیاتی (دلار)')[locale]}><input className="uk-input" {...num('operatingCostsUsd')} /></Field>
        <Field label={t('Reserves, % of remaining', 'ذخایر، ٪ از باقی‌مانده')[locale]}><input className="uk-input" {...rate('reservePct')} /></Field>
      </div>
    </div>
    <div className="uk-card uk-card-default uk-card-body econ-panel" aria-live="polite">
      <h3>{t('Scenario result', 'نتیجهٔ سناریو')[locale]}</h3>
      <div className="econ-list">
        {([
          [t('Gross Revenue', 'درآمد ناخالص'), out.gross],
          [t('Net Revenue', 'درآمد خالص'), out.net],
          [t('Trader Payouts', 'پرداخت به معامله‌گران'), -out.payouts],
          [t('Ambassador Commissions (10%)', 'کمیسیون سفیران (۱۰٪)'), -out.commissions],
          [t('Operating Costs', 'هزینه‌های عملیاتی'), -out.opex],
          [t('Remaining Capital', 'سرمایهٔ باقی‌مانده'), out.remaining],
          [t('Reserves', 'ذخایر'), -out.reserves],
        ] as const).map(([k, v]) => <div key={k.en}><span>{k[locale]}</span><span>{usd(v, locale)}</span></div>)}
        <div className="total"><span>{t('Available Allocatable Capital', 'سرمایهٔ قابل تخصیص موجود')[locale]} ({t('scenario', 'سناریو')[locale]})</span><span>{usd(out.available, locale)}</span></div>
      </div>
      <dl className="econ-list">
        <div><dt>{t('Expected funded activations', 'فعال‌سازی‌های مورد انتظار')[locale]}</dt><dd>{number(out.funded, locale, { maximumFractionDigits: 1 })}</dd></div>
        <div><dt>{t('Expected payout recipients', 'دریافت‌کنندگان مورد انتظار')[locale]}</dt><dd>{number(out.recipients, locale, { maximumFractionDigits: 1 })}</dd></div>
        <div><dt>{t('Associated IB payout obligations', 'تعهدات پرداخت به IB')[locale]}</dt><dd>{usd(out.ibPayouts, locale)}</dd></div>
        <div><dt>{t('Total payout obligations', 'کل تعهدات پرداخت')[locale]}</dt><dd>{usd(out.payoutLiabilities, locale)}</dd></div>
        <div><dt>{t('Illustrative treasury allocation (59%)', 'تخصیص نمونه به خزانه (۵۹٪)')[locale]}</dt><dd>{usd(out.estimatedTreasuryAllocation, locale)}</dd></div>
        <div><dt>{t('Illustrative operating allocation (41%)', 'تخصیص نمونه به عملیات (۴۱٪)')[locale]}</dt><dd>{usd(out.estimatedOperationsAllocation, locale)}</dd></div>
        <div><dt>{t('Payout coverage from modeled allocation', 'پوشش پرداخت با تخصیص سناریو')[locale]}</dt><dd>{out.payoutCoverage === null ? '—' : number(out.payoutCoverage, locale, { style: 'percent', maximumFractionDigits: 1 })}</dd></div>
      </dl>
      <p className="econ-source">{t('This scenario applies 59/41 to sales net of modeled refunds. The operating policy still requires confirmation of the allocation base. Trader payout estimates multiply sales, pass rate, activation rate, payout rate and average total payout.', 'در این سناریو، تقسیم ۵۹/۴۱ پس از کسر بازپرداخت فرضی اعمال می‌شود. مبنای تخصیص عملیاتی هنوز نیازمند تأیید است. پرداخت تخمینی از ضرب فروش، نرخ قبولی، نرخ فعال‌سازی، نرخ پرداخت و میانگین پرداخت به دست می‌آید.')[locale]}</p>
      <div style={{ marginTop: 14 }}><Kpi label={t('Live program threshold', 'آستانهٔ برنامهٔ بازار واقعی')[locale]} value={usd(500000, locale, 0)} note={t('Real eligibility uses verified treasury data only — see Transparency.', 'احراز واقعی فقط از دادهٔ تأییدشدهٔ خزانه استفاده می‌کند؛ صفحهٔ شفافیت را ببین.')[locale]} /></div>
    </div>
  </div>
}
