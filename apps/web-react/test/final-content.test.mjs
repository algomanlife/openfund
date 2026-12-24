/* Owner decision CT (2026-12-01): public content is final and published. The
 * guards fail on a draft label, on future tense for a shipped capability and on a
 * figure that does not come from the challenge catalog, in all eight locales. */
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { build, buildSync } from 'esbuild'

const path = f => fileURLToPath(new URL(`../${f}`, import.meta.url))
const read = f => fs.readFileSync(path(f), 'utf8')
const load = f => { const { outputFiles } = buildSync({ entryPoints: [path(f)], bundle: true, platform: 'node', format: 'cjs', write: false, logLevel: 'silent', define: { 'import.meta.env': '{}' }, loader: { '.html': 'text' } }); const m = { exports: {} }; new Function('module', 'exports', 'require', outputFiles[0].text)(m, m.exports, () => ({})); return m.exports }
const { LOCALES } = load('src/i18n/locales.ts')
const OTHER = LOCALES.filter(l => l !== 'en' && l !== 'fa')
const dictionary = Object.fromEntries(OTHER.map(l => [l, JSON.parse(read(`src/i18n/content/${l}.json`))]))
const source = JSON.parse(read('src/i18n/content/source.json'))
const strings = v => typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(strings) : []

/* the owner's phrases and their form in every locale */
const FORBIDDEN = {
  en: /\bdrafts?\b|not active\b|\bplanned\b|coming soon|opens soon|\bdemo (?:tournament )?accounts?\b|pending (?:owner )?review|will activate|with the commercial launch|being built|virtual DAI|free_demo|100% monthly|monthly (?:path|cycle|100%|share)|repl(?:y|ies) by email|five languages|^reviewed \d/i,
  fa: /پیش‌نویس · غیرفعال|حساب‌?(?:های)? دمو|در حال پیاده‌سازی|با (?:عرضهٔ|راه‌اندازی) تجاری|دای مجازی|۱۰۰٪ ماهانه|مسیرِ? ماهانه|از طریق ایمیل پاسخ/,
  ar: /مسودة · غير|حساب(?:ات)? تجريبي|الإطلاق التجاري|قيد البناء|DAI افتراضي|100% شهري|المسار الشهري|الرد عبر البريد/,
  ru: /Черновик · не|демо-сч[её]т|коммерческ\S+ запуск|виртуальн\S+ DAI|100% ежемесячно|ежемесячном пути|отвечаем по (?:электронной почте|email)/i,
  'zh-CN': /草稿 · 未|演示账户|商业上线|正在(?:构建|开发)中|虚拟 DAI|100% 每月|每月路径|通过(?:电子)?邮件回复/,
  es: /Borrador · no|cuentas? demo\b|lanzamiento comercial|DAI virtuales|100% mensual|vía mensual|respondemos por correo/i,
  fr: /Brouillon · in|comptes? (?:de )?démo|lancement commercial|DAI virtuels|100 % (?:par mois|mensuel)|voie mensuelle|répondons par e-?mail/i,
  de: /Entwurf · nicht|Demokont|kommerzielle[nr]? Start|virtuelle DAI|100 % monatlich|monatlichen (?:Weg|Pfad)|antworten per E-Mail/i,
}
/* Reviewed exceptions: the capability is really not shipped, or the word is a
   state or an ordinary verb. Each is an exact string prefix with its reason. */
const REVIEWED = [
  ['Coming Soon', 'mobile applications and community links that do not exist yet'], ['Coming soon', 'same'],
  ['Desktop app for macOS, Windows and Linux; mobile coming soon.', 'no mobile application is published'],
  ['Draft: add evidence, then submit.', 'state of the visitor’s own migration request'], ['Drafts stay hidden', 'Backstage editor help'],
  ['Your proposal starts as a private draft', 'state of a council proposal'], ['Create draft', 'council action'], ['Draft', 'state of a council proposal'],
  ['A proposal receives a permanent OFP number', 'council lifecycle'], 
  ['Planned', 'roadmap, risk-calculator and milestone label'],
  ['Independent review and audit are planned', 'no audit exists'], ['All four structures above', 'no independent review exists'],
  ['The Transparency page publishes sales', 'no independent review exists'], ['The published rules of record are open', 'public verification tooling does not exist'],
  ['You can verify the published terms', 'audit and proof of reserves do not exist'], ['Where that leaves Openfund', 'audit and proof of reserves do not exist'],
  ['Verify independently, and read', 'audit and proof of reserves do not exist'],
  ['Our roadmap moves toward', 'roadmap statement'], ['The Perpetual Trading product reads public', 'Openfund Protocol is not deployed'],
  ['PROTOCOL RESEARCH', 'Openfund Protocol is not deployed'], ['The core business. Openfund allocates', 'Live Market Access is not enabled'],
  ['Verified strategies, signals or aggregate data', 'licensing is not offered'], ['Misleading attribution', 'forbids describing planned features as available'],
  ['Keep account accounting separate', 'definition of an account state'],
  ['Payment is not active yet', 'live payment state'], ['Your council membership is not active', 'live state'], ['Your account is not active', 'live state'],
  ['The verdict includes the planned day', 'calculator input'], ['Risk per unit is the distance', 'calculator: planned money at risk'],
  ['Not planned', 'governance is not planned'], ['Optional on-chain governance', 'governance is not planned'],
]
const reviewed = s => REVIEWED.some(([p]) => s.startsWith(p))

test('every Rulebook section is current and no draft badge or review date is rendered', () => {
  for (const s of load('src/features/rulebook/content.ts').ruleSections) assert.equal(s.status, 'current', s.id)
  const page = read('src/features/rulebook/Rulebook.tsx')
  assert.doesNotMatch(page, /labels\.(?:draft|planned|updated)|status-\$\{|status-draft|section\.status/)
  assert.doesNotMatch(read('src/features/faq/Faq.tsx'), /labels\.updated/)
  assert.match(read('src/cms/client.ts'), /status: 'current',/)
  assert.deepEqual(Object.keys(load('src/features/information/content.ts').labels).filter(k => ['draft', 'planned', 'updated'].includes(k)), [])
})

test('no forbidden phrase in English or in any translation of a live string', () => {
  const bad = []
  for (const s of source) {
    if (reviewed(s)) continue
    if (FORBIDDEN.en.test(s)) bad.push(`en: ${s}`)
    for (const l of OTHER) if (FORBIDDEN[l].test(dictionary[l][s] ?? '')) bad.push(`${l}: ${s.slice(0, 60)} => ${dictionary[l][s].slice(0, 120)}`)
  }
  assert.deepEqual(bad, [])
})

test('no forbidden phrase in Persian', () => {
  const registry = strings(JSON.parse(read('../backstage/content-registry.json'))).filter(s => FORBIDDEN.fa.test(s))
  assert.deepEqual(registry, [])
  assert.doesNotMatch(read('src/pages/landing-body.html'), FORBIDDEN.fa)
})

/* public text that no dictionary or registry holds */
test('no forbidden phrase in the guide, its subtitles or the server-rendered page text', () => {
  const guides = fs.readdirSync(path('public/assets/guides')).filter(f => /\.vtt$/.test(f)).map(f => `public/assets/guides/${f}`)
  assert.ok(guides.length >= 4)
  const guide = JSON.parse(read('public/assets/guides/guide.json')).steps
  for (const s of [...guides.map(read), ...strings(guide), ...strings(load('src/features/guide/guide.ts').OFFLINE_GUIDE)]) { assert.doesNotMatch(s, FORBIDDEN.en); assert.doesNotMatch(s, FORBIDDEN.fa) }
  for (const p of Object.values(JSON.parse(read('../backend/seo-pages.json')).pages)) for (const [l, v] of Object.entries(p))
    if (FORBIDDEN[l]) for (const s of strings(v)) if (!reviewed(s)) assert.doesNotMatch(s, FORBIDDEN[l])
})

test('every reviewed exception is still used', () => {
  const all = [...source, ...strings(JSON.parse(read('../backstage/content-registry.json')))]
  assert.deepEqual(REVIEWED.filter(([p]) => !all.some(s => s.startsWith(p))).map(([p]) => p), [])
})

/* FIX5 (owner decision 2026-12-02): rewards are paid manually after review. The
   retired "payouts are not enabled" wording never returns, in any locale. */
const RETIRED_PAYOUT = {
  en: /payouts? (?:are|is) not (?:yet )?(?:enabled|active)|funded accounts and payouts are not enabled|payout stage is not yet active|lets you place a live payout|no active funded account to charge|not enabled in this release\.?$/im,
  fa: /برداشت[^.؛]{0,40}(?:در این نسخه )?(?:هنوز )?فعال نیست|برداشت در این نسخه فعال نیست|حساب فاندشده و برداشت در این نسخه/,
  ar: /(?:مدفوعات|السحوبات من) الحسابات الممولة غير مفعّلة|ومرحلة الدفع غير مفعّلة/,
  ru: /выплаты по финансируемым счетам в этом выпуске не включены|этап выплат в этом выпуске/,
  'zh-CN': /本版本未启用资助账户(?:支付|提款)|本版本中支付阶段尚未启用/,
  es: /los pagos de las cuentas fondeadas no están habilitados|la etapa de pago aún no está activa/,
  fr: /les paiements des comptes financés ne sont pas activés|l'étape de paiement n'est pas encore active/,
  de: /Auszahlungen aus finanzierten Konten sind in (?:dieser Version|diesem Release) nicht|Auszahlungsstufe ist in diesem Release noch nicht aktiv/,
}
test('the retired payout wording is gone in every locale', () => {
  assert.equal(Object.keys(RETIRED_PAYOUT).length, LOCALES.length)
  const bad = source.filter(s => RETIRED_PAYOUT.en.test(s) && /payout|withdraw|reward/i.test(s))
  for (const l of OTHER) for (const s of source) if (RETIRED_PAYOUT[l].test(dictionary[l][s] ?? '')) bad.push(`${l}: ${s.slice(0, 60)}`)
  bad.push(...strings(JSON.parse(read('../backstage/content-registry.json'))).filter(s => RETIRED_PAYOUT.fa.test(s)))
  for (const p of Object.values(JSON.parse(read('../backend/seo-pages.json')).pages)) for (const [l, v] of Object.entries(p))
    if (RETIRED_PAYOUT[l]) for (const s of strings(v)) if (RETIRED_PAYOUT[l].test(s)) bad.push(`seo ${l}: ${s.slice(0, 60)}`)
  assert.deepEqual(bad, [])
  for (const [l, s] of Object.entries({ en: 'funded-account payouts are not enabled in this release', fa: 'برداشت از حساب فاندشده در این نسخه فعال نیست', ar: 'ومدفوعات الحسابات الممولة غير مفعّلة', ru: 'выплаты по финансируемым счетам в этом выпуске не включены', 'zh-CN': '本版本未启用资助账户支付', es: 'los pagos de las cuentas fondeadas no están habilitados', fr: 'les paiements des comptes financés ne sont pas activés', de: 'Auszahlungen aus finanzierten Konten sind in dieser Version nicht aktiviert' }))
    assert.ok(RETIRED_PAYOUT[l].test(s), `the ${l} guard recognises the retired phrase`)
})

test('the guard catches each owner phrase in every locale', () => {
  for (const s of ['Draft · not active', 'This feature is planned', 'Coming soon to you', 'Your demo account', 'pending owner review', 'It will activate later', 'starts with the commercial launch', 'is being built', '100,000 virtual DAI', '80% · 100% monthly', 'we reply by email'])
    assert.ok(FORBIDDEN.en.test(s), s)
  for (const [l, s] of Object.entries({ fa: 'حساب دمو', ar: 'حساب تجريبي', ru: 'демо-счёт', 'zh-CN': '演示账户', es: 'cuenta demo', fr: 'compte démo', de: 'Demokonto' })) assert.ok(FORBIDDEN[l].test(s), l)
  assert.equal(Object.keys(FORBIDDEN).length, LOCALES.length)
})

test('Terms and Privacy name exactly the published locales, in every locale', () => {
  const NAMES = {
    en: { en: 'English', fa: 'Persian', ar: 'Arabic', ru: 'Russian', 'zh-CN': 'Chinese', es: 'Spanish', fr: 'French', de: 'German' },
    fa: { en: 'انگلیسی', fa: 'فارسی', ar: 'عربی', ru: 'روسی', 'zh-CN': 'چینی', es: 'اسپانیایی', fr: 'فرانسوی', de: 'آلمانی' },
    ar: { en: 'بالإنجليزية', fa: 'الفارسية', ar: 'العربية', ru: 'الروسية', 'zh-CN': 'الصينية', es: 'الإسبانية', fr: 'الفرنسية', de: 'الألمانية' },
    ru: { en: 'английском', fa: 'персидском', ar: 'арабском', ru: 'русском', 'zh-CN': 'китайском', es: 'испанском', fr: 'французском', de: 'немецком' },
    'zh-CN': { en: '英语', fa: '波斯语', ar: '阿拉伯语', ru: '俄语', 'zh-CN': '中文', es: '西班牙语', fr: '法语', de: '德语' },
    es: { en: 'inglés', fa: 'persa', ar: 'árabe', ru: 'ruso', 'zh-CN': 'chino', es: 'español', fr: 'francés', de: 'alemán' },
    fr: { en: 'anglais', fa: 'persan', ar: 'arabe', ru: 'russe', 'zh-CN': 'chinois', es: 'espagnol', fr: 'français', de: 'allemand' },
    de: { en: 'Englisch', fa: 'Persisch', ar: 'Arabisch', ru: 'Russisch', 'zh-CN': 'Chinesisch', es: 'Spanisch', fr: 'Französisch', de: 'Deutsch' },
  }
  assert.deepEqual(Object.keys(NAMES).sort(), [...LOCALES].sort())
  const pairs = []
  const walk = v => { if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') { if (typeof v.en === 'string' && typeof v.fa === 'string') pairs.push(v); else Object.values(v).forEach(walk) } }
  walk(load('src/features/legal/content.ts'))
  const found = pairs.filter(p => /published in .*(?:Persian|English)/.test(p.en))
  assert.ok(found.length >= 1)
  for (const p of found) for (const l of LOCALES) {
    const text = l === 'en' ? p.en : l === 'fa' ? p.fa : dictionary[l][p.en]
    for (const other of LOCALES) assert.ok(text.includes(NAMES[l][other]), `${l} must name ${other}: ${text}`)
  }
})

test('Privacy does not claim the database role separation before it is applied', () => {
  assert.doesNotMatch(read('src/features/legal/content.ts'), /least-privilege|کمترین سطح دسترسی/)
})

test('the removed funded payout table never returns', () => {
  assert.doesNotMatch(read('src/features/economy/RevenueModel.tsx'), /Funded payout policy|75\s*\/\s*85\s*\/\s*90/)
})

/* ---------------------------------------------- figures come from the catalog */
const PAGES = ['src/features/rulebook/content.ts', 'src/cms/seed/learning/pathC.ts', 'src/cms/seed/faqContent.ts', 'src/cms/seed/faqSiteContent.ts']
const cache = new Map()
async function page(file, changes = []) {
  const key = file + JSON.stringify(changes); if (cache.has(key)) return cache.get(key)
  let applied = 0
  const { outputFiles } = await build({ entryPoints: [path(file)], bundle: true, platform: 'node', format: 'cjs', write: false, logLevel: 'silent', define: { 'import.meta.env': '{}' }, loader: { '.html': 'text' },
    plugins: [{ name: 'catalog', setup(b) { b.onLoad({ filter: /src\/data\/(?:challengePlans|leveragePolicy)\.ts$/ }, a => { let s = fs.readFileSync(a.path, 'utf8'); for (const [x, y] of changes) if (s.includes(x)) { s = s.replace(x, y); applied++ } return { contents: s, loader: 'ts' } }) } }] })
  if (changes.length) assert.equal(applied, changes.length, 'every mutation was applied')
  const m = { exports: {} }; new Function('module', 'exports', 'require', outputFiles[0].text)(m, m.exports, () => ({}))
  cache.set(key, m.exports); return m.exports
}

test('mutation: a changed reward cycle changes every page that states it', async () => {
  const change = [["{ key: 'weekly', splitPct: 60,", "{ key: 'weekly', splitPct: 61,"]]
  for (const file of PAGES) {
    const before = strings(await page(file)).join('\n'), after = strings(await page(file, change)).join('\n')
    assert.match(before, /weekly 60%|Weekly 60%/i, file); assert.match(before, /هفتگی ۶۰٪/, file)
    assert.match(after, /weekly 61%/i, file); assert.match(after, /هفتگی ۶۱٪/, file)
    assert.doesNotMatch(after, /weekly 60%/i, `${file} still states the old figure`); assert.doesNotMatch(after, /هفتگی ۶۰٪/, file)
  }
})

test('mutation: a changed leverage changes the Rulebook, the landing and the objectives page', async () => {
  const change = [['standard: { forex: 100, metals: 30, energies: 10, indices: 20, crypto: 2 }', 'standard: { forex: 77, metals: 30, energies: 10, indices: 20, crypto: 2 }']]
  const text = async c => strings((await page('src/features/rulebook/content.ts', c)).ruleSections.find(s => s.id === 'leverage')).join('\n')
  assert.match(await text([]), /forex 100×/); assert.match(await text(change), /forex 77×/); assert.match(await text(change), /فارکس ۷۷/)
  assert.doesNotMatch((await text(change)).split('One-phase evaluations')[0], /forex 100×/)
  const legacy = async c => { const m = await page('src/data/challengePlans.ts', c); return m.serializeForLegacy(m.publishedPlans()).standard }
  assert.equal((await legacy([])).leverage.forex, 100); assert.equal((await legacy(change)).leverage.forex, 77)
  const rows = async c => { const p = await page('src/data/planCopy.ts', c); return p.leverageRows(p.catalogPlan('standard').referenceLeverageX).map(r => [r.asset, r.x]) }
  assert.deepEqual((await rows(change))[0], ['forex', 77])
  const objectives = read('src/features/objectives/TradingObjectivesPage.tsx')
  assert.match(objectives, /leverageRows\(r\.referenceLeverageX\)/)
})

test('pages that render from the catalog at runtime hold no figure of their own', () => {
  const landing = read('src/pages/landing-body.html')
  assert.match(landing, /id="fact-leverage">—</); assert.doesNotMatch(landing, /[\d۰-۹]\s*×/)
  assert.match(read('public/legacy/app.js'), /#fact-leverage.*Object\.values\(p\.leverage\)/)
  const features = read('public/legacy/features.js'), app = read('public/legacy/app.js')
  assert.match(features, /p\.cycles\.map\(/); assert.match(app, /p\.cycles\.map\(/); assert.match(features, /Object\.entries\(p\.leverage\)/)
  for (const s of [features, app]) assert.doesNotMatch(s, /splitMonthly|ماهانه|monthly/)
  for (const f of ['src/features/rulebook/Rulebook.tsx', 'src/features/company/About.tsx', 'src/features/objectives/TradingObjectivesPage.tsx']) assert.doesNotMatch(read(f), /profitSplitMonthlyPct|\b\d+×|\d+% (?:weekly|bi-weekly|on.demand)/, f)
})

/* The transparency page looks each backend sentence up by its exact English
   text, so a sentence reworded only in the backend would show untranslated. */
test('every definition the transparency API returns has its translation', () => {
  const { BACKEND_COPY } = load('src/features/economy/backendCopy.ts')
  const api = read('../backend/economy.js')
  const sentences = [...api.matchAll(/\b(?:source|definition|fundedDefinition|passRateDefinition|\w*Definition): '([^']+)'/g)].map(m => m[1])
  assert.ok(sentences.length > 3)
  assert.deepEqual(sentences.filter(s => s.includes(' ') && !BACKEND_COPY[s]), [])
})
