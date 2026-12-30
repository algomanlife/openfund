import { compileTranslationTemplate, applyTranslationTemplate, type TranslationTemplate } from '../template'
import { BRAND_WORDMARK } from '../../brand/wordmark'
import { ar } from './ar'
import { ru } from './ru'
import { zhCN } from './zh-CN'
import { es } from './es'
import { fr } from './fr'
import { de } from './de'

type Dictionary = Record<string, string>
const DICTIONARIES: Record<'ar' | 'ru' | 'zh-CN' | 'es' | 'fr' | 'de', Dictionary> = { ar, ru, 'zh-CN': zhCN, es, fr, de }

/* Call sites that interpolate (`Balance · ${unit}`) reach the lookup with
   the value already substituted, so keys containing `${…}` are matched as
   templates and their captured values are re-inserted by placeholder name. */
const TEMPLATES = Object.fromEntries(Object.entries(DICTIONARIES).map(([locale, dict]) => [locale, templatesOf(dict)])) as Record<keyof typeof DICTIONARIES, TranslationTemplate[]>

type Added = keyof typeof DICTIONARIES

/* ---- editorial content dictionaries (i18n/content/<locale>.json) ----
   Large, so each loads on demand; AppFrame waits for the route locale's
   dictionary before rendering, so no English flash and no false misses. */
const CONTENT: Partial<Record<Added, Dictionary>> = {}
const CONTENT_TEMPLATES: Partial<Record<Added, TranslationTemplate[]>> = {}
const LOADERS: Record<Added, () => Promise<{ default: Dictionary }>> = {
  ar: () => import('../content/ar.json'),
  ru: () => import('../content/ru.json'),
  'zh-CN': () => import('../content/zh-CN.json'),
  es: () => import('../content/es.json'),
  fr: () => import('../content/fr.json'),
  de: () => import('../content/de.json'),
}
const pendingLoads: Partial<Record<Added, Promise<void>>> = {}
export const contentLoaded = (locale: string) => locale === 'fa' || locale === 'en' || Boolean(CONTENT[locale as Added])
export function ensureLocaleContent(locale: string): Promise<void> {
  if (contentLoaded(locale)) return Promise.resolve()
  const key = locale as Added
  return pendingLoads[key] ||= LOADERS[key]().then(module => {
    const dict = module.default
    CONTENT[key] = dict
    CONTENT_TEMPLATES[key] = templatesOf(dict)
  })
}
function templatesOf(dict: Dictionary): TranslationTemplate[] {
  return Object.entries(dict).flatMap(([key, value]) => {
    const template = compileTranslationTemplate(key, value)
    return template ? [template] : []
  })
}
function applyTemplates(list: TranslationTemplate[] | undefined, english: string) {
  for (const template of list || []) {
    const value = applyTranslationTemplate(template, english)
    if (value !== undefined) return value
  }
  return undefined
}

export function lookup(locale: Added, english: string): string | undefined {
  const direct = DICTIONARIES[locale][english] ?? CONTENT[locale]?.[english]
  if (direct !== undefined) return direct
  const trimmed = english.trim()
  if (trimmed !== english) {
    const inner = DICTIONARIES[locale][trimmed] ?? CONTENT[locale]?.[trimmed]
    if (inner !== undefined) return english.replace(trimmed, inner)
  }
  const templated = applyTemplates(TEMPLATES[locale], english) ?? applyTemplates(CONTENT_TEMPLATES[locale], english)
  if (templated !== undefined) return templated
  /* display copy set in capitals in the markup (eyebrows, taglines) */
  if (trimmed === trimmed.toUpperCase() && /[A-Z]{3}/.test(trimmed)) {
    const hit = caseless(locale).get(trimmed.toLowerCase())
    if (hit !== undefined) return english.replace(trimmed, locale === 'ru' || locale === 'es' || locale === 'fr' || locale === 'de' ? hit.toUpperCase() : hit)
  }
  return undefined
}
const caselessIndex: Partial<Record<Added, { size: number; map: Map<string, string> }>> = {}
function caseless(locale: Added) {
  const size = Object.keys(CONTENT[locale] || {}).length
  let entry = caselessIndex[locale]
  if (!entry || entry.size !== size) {
    const map = new Map<string, string>()
    for (const dict of [DICTIONARIES[locale], CONTENT[locale] || {}]) for (const [k, v] of Object.entries(dict)) map.set(k.toLowerCase(), v)
    caselessIndex[locale] = entry = { size, map }
  }
  return entry.map
}

/* ---- untranslated text is reported, never hidden ---- */
/** Text that is the same in every language: numbers, symbols, tickers, URLs, brand names. */
const LANGUAGE_NEUTRAL = /^(?:[^A-Za-z]*|[A-Z0-9]{2,10}(?:[/:-][A-Z0-9]{2,10})?|https?:\/\/\S+|\S+@\S+\.\S+|Openfund(?: (?:Prop|Perpetual))?|Open Oracle|Gains(?: Network)?|gTrade|Vela(?: by LuxAlgo)?|LuxAlgo|WalletConnect|MetaMask|Rabby|Hyperliquid|GMX|dYdX|Lighter|Forex Factory|Telegram|Discord|Instagram|Directus|Arbitrum(?: One| Sepolia)?|Sepolia|Ethereum|Pyth|Chainlink|USDC|USDT|DAI|ETH|BTC|EIP-\d+|SIWE|CSV|PNG|API|ID|P&L|PnL|ROI|KYC|AML|A-Book|B-Book)$/
const misses = new Map<string, Set<string>>()
let missNotify = 0
export function reportMiss(locale: string, english: string) {
  if (!contentLoaded(locale)) return
  let set = misses.get(locale)
  if (!set) misses.set(locale, set = new Set())
  if (set.has(english)) return
  set.add(english)
  if (typeof window !== 'undefined') {
    ;(window as Window & { __ofI18nMisses?: Record<string, string[]> }).__ofI18nMisses = Object.fromEntries([...misses].map(([k, v]) => [k, [...v]]))
    if (!missNotify) missNotify = requestAnimationFrame(() => { missNotify = 0; dispatchEvent(new CustomEvent('of-i18n-miss')) })
  }
}
export const missesFor = (locale: string) => [...(misses.get(locale) || [])]
/* numbers with unit letters (100x, 00y 02m, 5K), key names, the lowercase wordmark */
const NEUTRAL_EXTRA = /^(?:openfund|penfund|[\w.-]+\.trade|UTC[+-]\d{1,2}|\d\d:\d\d(?::\d\d)?\s+UTC[+-]\d{1,2}|\d{4}-\d\d-\d\dT\S+|Windows|macOS|Linux|TradingView|GitHub|Render|Liara|Bitpin|Reown|DePay|S&P|Au|\/?USD|[A-Z]|App Store — iOS|Google Play — Android|[\d.,]+[a-zA-Z]{0,2}(?:\s+[\d.,]+[a-zA-Z]{0,2})*|Enter|Esc|Tab|Shift|Alt|Ctrl|Cmd|⌘[A-Z])$/
export const isLanguageNeutral = (text: string) => {
  const core = text.replace(/[↗↘↙↖→←↑↓·•|]+/g, ' ') /* arrow-glyphs: allow (normalizer) */
    .replace(/\s+/g, ' ').trim().replace(/^\/ | \/$/g, '') /* "OPENFUND /" before a translated part */
  /* the brand wordmark is a name and is never translated */
  const neutral = (part: string) => part === BRAND_WORDMARK || LANGUAGE_NEUTRAL.test(part) || NEUTRAL_EXTRA.test(part)
  return neutral(core) || core.split(' / ').every(neutral)
}

/* OPS O1: values already translated into a locale. A DOM pass may see text it
   translated before; in the Latin-script locales (es, fr, de) that text looks
   like English, so it was re-looked-up and reported as a miss. */
const translatedIndex: Partial<Record<Added, { size: number; set: Set<string> }>> = {}
function alreadyTranslated(locale: Added, text: string) {
  const size = Object.keys(CONTENT[locale] || {}).length
  let entry = translatedIndex[locale]
  if (!entry || entry.size !== size) {
    const set = new Set<string>()
    for (const dict of [DICTIONARIES[locale], CONTENT[locale] || {}]) for (const v of Object.values(dict)) if (typeof v === 'string') set.add(v.trim())
    translatedIndex[locale] = entry = { size, set }
  }
  const whole = text.trim()
  if (entry.set.has(whole)) return true
  /* composites the legacy builder joins from translated parts ("5% (nachlaufend)",
     "Forex 100× · Krypto 2×", "Bewertungsgebühr: $80"): every part, numbers removed,
     must itself be a translation or language-neutral; plain English never passes */
  const parts = whole.split(/\s*(?:[·|:;()]|\s—\s)\s*/)
    .map(p => p.replace(/(?:^|\s)[$€£]?[\d.,]+(?:\s?[%×x]|[KkMm])?(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim())
    .filter(Boolean)
  return parts.length > 0 && (parts.length > 1 || parts[0] !== whole) && parts.every(p => entry.set.has(p) || isLanguageNeutral(p))
}

/** English source → text for an added locale; misses are reported and shown in English. */
export function translateSource(locale: Added, english: string, _hint = ''): string {
  if (!english) return english
  /* a word with its own entry is not a ticker, however it is written (COUNCIL, FAQ) */
  const own = DICTIONARIES[locale][english] ?? CONTENT[locale]?.[english]
  if (own !== undefined) return own
  if (isLanguageNeutral(english)) return english
  if (locale === 'ru' && /[А-Яа-яЁё]/.test(english) && !/[A-Za-z][a-z]{2,}(?:\s+[A-Za-z][a-z]{2,})+/.test(english)) return english
  /* already this locale's text (and not also an English source with its own entry) */
  if (lookup(locale, english) === undefined && alreadyTranslated(locale, english)) return english
  const value = lookup(locale, english)
  if (value !== undefined) return value
  reportMiss(locale, english)
  return english
}
