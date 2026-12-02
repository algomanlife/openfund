/* The Rulebook fee section's commission statements (OPS NEW2), built from the
   schedule the simulated engine charges (packages/openfund-commission). Every
   figure below is read from that module, so the published text cannot state a
   commission the engine does not apply. Added-locale wording is AI-written and
   listed for native review in docs/development/TRANSLATION_REVIEW.md. */
import { COMMISSION } from '../../../../packages/openfund-commission/index.mjs'
import { LOCALES, intlLocale, type AppLocale } from '../i18n/locales'

type Localized = Record<AppLocale, string>
const num = (l: AppLocale, v: number | string) => new Intl.NumberFormat(intlLocale(l), { maximumFractionDigits: 3 }).format(Number(v))
const pct = (l: AppLocale, v: string) => l === 'fa' ? `${num(l, v)}٪` : new Intl.NumberFormat(intlLocale(l), { style: 'percent', maximumFractionDigits: 3 }).format(Number(v) / 100)
const usd = (l: AppLocale, v: number) => l === 'fa' ? `${num(l, v)} دلار` : new Intl.NumberFormat(intlLocale(l), { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(v)
const each = (render: (l: AppLocale) => string): Localized => Object.fromEntries(LOCALES.map(l => [l, render(l)])) as Localized

const std = COMMISSION.perLotUsd.standard, one = COMMISSION.perLotUsd['one-phase'], inst = COMMISSION.perLotUsd.instant
const crypto = COMMISSION.cryptoNotionalPct
const f = COMMISSION.fallbackPct
if (std !== one) throw new Error('commissionCopy: Standard and One-phase per-lot commissions differ; update the wording')

/** New accounts: FundingPips classes, then markets with no FundingPips class. */
export const commissionParagraph: Localized = each(l => {
  const s = usd(l, std), i = usd(l, inst), c = pct(l, crypto), o = pct(l, f.other)
  return {
    en: `Trading commission is charged when a position opens and again when it closes. Standard and One-phase: forex and metals ${s} per lot. Instant: ${i} per lot. Energies and indices: no commission. Crypto: lots × price × ${c}. Markets with no FundingPips class (stocks and other commodities): ${o} of the position's notional value. Spread is zero.`,
    fa: `کمیسیون معامله هنگام باز شدن موقعیت و دوباره هنگام بسته شدن آن کسر می‌شود. استاندارد و تک‌مرحله‌ای: فارکس و فلزات ${s} در هر لات. آنی: ${i} در هر لات. انرژی و شاخص‌ها: بدون کمیسیون. رمزارز: لات × قیمت × ${c}. بازارهای بدون دستهٔ FundingPips (سهام و سایر کالاها): ${o} از ارزش اسمی موقعیت. اسپرد صفر است.`,
    ar: `تُحتسب عمولة التداول عند فتح المركز ومرة أخرى عند إغلاقه. القياسي والمرحلة الواحدة: الفوركس والمعادن ${s} لكل لوت. الفوري: ${i} لكل لوت. الطاقة والمؤشرات: بلا عمولة. العملات المشفرة: اللوتات × السعر × ${c}. الأسواق التي ليس لها فئة لدى FundingPips (الأسهم والسلع الأخرى): ${o} من القيمة الاسمية للمركز. الفارق السعري صفر.`,
    ru: `Торговая комиссия взимается при открытии позиции и ещё раз при её закрытии. Standard и One-phase: форекс и металлы — ${s} за лот. Instant: ${i} за лот. Энергоносители и индексы: без комиссии. Криптовалюты: лоты × цена × ${c}. Рынки без класса FundingPips (акции и прочие сырьевые товары): ${o} от номинальной стоимости позиции. Спред нулевой.`,
    'zh-CN': `交易佣金在开仓时收取一次，平仓时再收取一次。标准与单阶段：外汇和金属每手 ${s}。即时：每手 ${i}。能源和指数：无佣金。加密货币：手数 × 价格 × ${c}。没有 FundingPips 类别的市场（股票及其他大宗商品）：仓位名义价值的 ${o}。点差为零。`,
    es: `La comisión de trading se cobra al abrir una posición y de nuevo al cerrarla. Standard y One-phase: forex y metales ${s} por lote. Instant: ${i} por lote. Energía e índices: sin comisión. Cripto: lotes × precio × ${c}. Mercados sin clase de FundingPips (acciones y otras materias primas): ${o} del valor nocional de la posición. El spread es cero.`,
    fr: `La commission de trading est prélevée à l'ouverture d'une position, puis à nouveau à sa clôture. Standard et One-phase : forex et métaux ${s} par lot. Instant : ${i} par lot. Énergies et indices : aucune commission. Crypto : lots × prix × ${c}. Marchés sans classe FundingPips (actions et autres matières premières) : ${o} de la valeur notionnelle de la position. Le spread est nul.`,
    de: `Die Handelskommission wird beim Eröffnen einer Position und erneut beim Schließen berechnet. Standard und One-phase: Forex und Metalle ${s} pro Lot. Instant: ${i} pro Lot. Energie und Indizes: keine Kommission. Krypto: Lots × Preis × ${c}. Märkte ohne FundingPips-Klasse (Aktien und sonstige Rohstoffe): ${o} des Nominalwerts der Position. Der Spread ist null.`,
  }[l]
})

/** Accounts issued before FundingPips parity keep their frozen percentage terms. */
export const legacyCommissionParagraph: Localized = each(l => {
  const [b, c, x, o] = [pct(l, f.btcEth), pct(l, f.crypto), pct(l, f.forex), pct(l, f.other)]
  return {
    en: `Accounts issued before these terms keep their frozen commission: BTC and ETH ${b}, other crypto ${c}, forex ${x} and other markets ${o} of notional value.`,
    fa: `حساب‌هایی که پیش از این شرایط صادر شده‌اند کمیسیون ثابت خود را حفظ می‌کنند: BTC و ETH ${b}، سایر رمزارزها ${c}، فارکس ${x} و سایر بازارها ${o} از ارزش اسمی.`,
    ar: `تحتفظ الحسابات الصادرة قبل هذه الشروط بعمولتها المثبّتة: BTC وETH ${b}، والعملات المشفرة الأخرى ${c}، والفوركس ${x}، والأسواق الأخرى ${o} من القيمة الاسمية.`,
    ru: `Счета, выданные до этих условий, сохраняют зафиксированную комиссию: BTC и ETH — ${b}, прочие криптовалюты — ${c}, форекс — ${x}, прочие рынки — ${o} от номинальной стоимости.`,
    'zh-CN': `在这些条款之前开立的账户保留其冻结的佣金：BTC 和 ETH 为 ${b}，其他加密货币为 ${c}，外汇为 ${x}，其他市场为名义价值的 ${o}。`,
    es: `Las cuentas emitidas antes de estas condiciones conservan su comisión congelada: BTC y ETH ${b}, otras cripto ${c}, forex ${x} y otros mercados ${o} del valor nocional.`,
    fr: `Les comptes émis avant ces conditions conservent leur commission figée : BTC et ETH ${b}, autres cryptos ${c}, forex ${x} et autres marchés ${o} de la valeur notionnelle.`,
    de: `Konten, die vor diesen Bedingungen ausgegeben wurden, behalten ihre festgeschriebene Kommission: BTC und ETH ${b}, sonstige Krypto ${c}, Forex ${x} und sonstige Märkte ${o} des Nominalwerts.`,
  }[l]
})

/** True when an English paragraph states a trading commission (owned by this module, not the CMS). */
export const statesCommission = (en: string) => /\bcommission\b|\bper lot\b|\d\s*%/i.test(en)
