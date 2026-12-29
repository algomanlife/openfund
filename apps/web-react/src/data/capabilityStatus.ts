/* What each capability IS today, from the customer's point of view (OPS S1).
   One registry, mirrored from docs/product/FEATURE_STATUS.md, so a page can
   never present a dormant capability as active even when its CMS copy is
   stale. The states are distinct on purpose: informational, simulated,
   trial, disabled, Arbitrum Sepolia, scheduled, planned and production are
   never shown with the same words. Added-locale wording is AI-written and
   listed for native review in docs/reviews/v0.9.4/TRANSLATION_REVIEW.md. */
import { LOCALES, type AppLocale } from '../i18n/locales'

export type CapabilityState = 'production' | 'simulated' | 'trial' | 'informational' | 'disabled' | 'arbitrum-sepolia' | 'not-active' | 'scheduled' | 'planned'
export type CapabilityId = 'perpetual' | 'protocol' | 'smart-contracts' | 'governance' | 'council-nft' | 'ambassador' | 'coach' | 'premium-league' | 'mobile' | 'metatrader' | 'ctrader'

type Localized = Record<AppLocale, string>
const L = (v: Localized) => v

/** The label of each state: distinct in every locale. */
export const STATE_LABELS: Record<CapabilityState, Localized> = {
  production: L({ en: 'In production', fa: 'در حال اجرا', ar: 'قيد التشغيل', ru: 'Работает', 'zh-CN': '已上线', es: 'En producción', fr: 'En production', de: 'In Betrieb' }),
  simulated: L({ en: 'Simulated', fa: 'شبیه‌سازی‌شده', ar: 'محاكاة', ru: 'Симуляция', 'zh-CN': '模拟', es: 'Simulado', fr: 'Simulé', de: 'Simuliert' }),
  trial: L({ en: 'Trial', fa: 'آزمایشی', ar: 'تجريبي', ru: 'Пробный режим', 'zh-CN': '试用', es: 'Prueba', fr: 'Essai', de: 'Testphase' }),
  informational: L({ en: 'Informational · read-only', fa: 'اطلاع‌رسانی · فقط خواندنی', ar: 'للعلم فقط · للقراءة فقط', ru: 'Информационно · только чтение', 'zh-CN': '仅供参考 · 只读', es: 'Informativo · solo lectura', fr: 'Informatif · lecture seule', de: 'Informativ · nur Lesen' }),
  disabled: L({ en: 'Disabled', fa: 'غیرفعال', ar: 'معطّل', ru: 'Отключено', 'zh-CN': '已停用', es: 'Desactivado', fr: 'Désactivé', de: 'Deaktiviert' }),
  'arbitrum-sepolia': L({ en: 'Arbitrum Sepolia', fa: 'Arbitrum Sepolia', ar: 'Arbitrum Sepolia', ru: 'Arbitrum Sepolia', 'zh-CN': 'Arbitrum Sepolia', es: 'Arbitrum Sepolia', fr: 'Arbitrum Sepolia', de: 'Arbitrum Sepolia' }),
  'not-active': L({ en: 'Not active yet', fa: 'هنوز فعال نیست', ar: 'غير مفعّل بعد', ru: 'Пока не действует', 'zh-CN': '尚未启用', es: 'Aún no activo', fr: 'Pas encore actif', de: 'Noch nicht aktiv' }),
  scheduled: L({ en: 'Scheduled', fa: 'زمان‌بندی‌شده', ar: 'مجدول', ru: 'Запланировано к дате', 'zh-CN': '已排期', es: 'Programado', fr: 'Programmé', de: 'Terminiert' }),
  planned: L({ en: 'Planned', fa: 'برنامه‌ریزی‌شده', ar: 'مخطط له', ru: 'В планах', 'zh-CN': '规划中', es: 'Planificado', fr: 'Prévu', de: 'Geplant' }),
}

export interface CapabilityStatus { state: CapabilityState; note: Localized }

/** Every capability the task names; none is in production today. */
export const CAPABILITIES: Record<CapabilityId, CapabilityStatus> = {
  perpetual: { state: 'informational', note: L({
    en: 'A read-only view of a Gains account. Order execution is disabled.',
    fa: 'نمای فقط‌خواندنی حساب Gains. اجرای سفارش غیرفعال است.',
    ar: 'عرض للقراءة فقط لحساب Gains. تنفيذ الأوامر معطّل.',
    ru: 'Просмотр счёта Gains только для чтения. Исполнение ордеров отключено.',
    'zh-CN': 'Gains 账户的只读视图。下单执行已停用。',
    es: 'Vista de solo lectura de una cuenta de Gains. La ejecución de órdenes está desactivada.',
    fr: 'Vue en lecture seule d’un compte Gains. L’exécution des ordres est désactivée.',
    de: 'Nur-Lese-Ansicht eines Gains-Kontos. Die Orderausführung ist deaktiviert.' }) },
  protocol: { state: 'planned', note: L({
    en: 'Research source code only: no quotes, routing or execution.',
    fa: 'فقط کد منبع پژوهشی: بدون قیمت‌دهی، مسیریابی یا اجرا.',
    ar: 'شيفرة مصدرية بحثية فقط: لا تسعير ولا توجيه ولا تنفيذ.',
    ru: 'Только исследовательский исходный код: без котировок, маршрутизации и исполнения.',
    'zh-CN': '仅为研究性源代码：没有报价、路由或执行。',
    es: 'Solo código fuente de investigación: sin cotizaciones, enrutamiento ni ejecución.',
    fr: 'Code source de recherche uniquement : ni cotation, ni routage, ni exécution.',
    de: 'Nur Forschungs-Quellcode: keine Kurse, kein Routing, keine Ausführung.' }) },
  'smart-contracts': { state: 'arbitrum-sepolia', note: L({
    en: 'Public records only: the contracts hold no funds and move no money.',
    fa: 'فقط ثبت عمومی: این قراردادها هیچ وجهی نگه نمی‌دارند و پولی جابه‌جا نمی‌کنند.',
    ar: 'سجلات عامة فقط: لا تحتفظ العقود بأي أموال ولا تنقل أي مال.',
    ru: 'Только публичные записи: контракты не хранят средства и не переводят деньги.',
    'zh-CN': '仅为公开记录：这些合约不持有资金，也不转移任何款项。',
    es: 'Solo registros públicos: los contratos no guardan fondos ni mueven dinero.',
    fr: 'Enregistrements publics uniquement : les contrats ne détiennent aucun fonds et ne déplacent aucun argent.',
    de: 'Nur öffentliche Einträge: Die Verträge halten keine Gelder und bewegen kein Geld.' }) },
  governance: { state: 'not-active', note: L({
    en: 'No council is seated yet. Proposals and votes shown here are examples or empty states.',
    fa: 'هنوز شورایی مستقر نشده است. پیشنهادها و رأی‌های اینجا نمونه یا خالی‌اند.',
    ar: 'لم يُشكَّل أي مجلس بعد. المقترحات والأصوات المعروضة هنا أمثلة أو فارغة.',
    ru: 'Совет ещё не сформирован. Предложения и голоса здесь — примеры или пустые состояния.',
    'zh-CN': '尚未组建理事会。此处的提案和投票仅为示例或为空。',
    es: 'Aún no hay consejo constituido. Las propuestas y votos que se muestran son ejemplos o están vacíos.',
    fr: 'Aucun conseil n’est encore constitué. Les propositions et votes affichés sont des exemples ou des états vides.',
    de: 'Es ist noch kein Rat eingesetzt. Vorschläge und Abstimmungen hier sind Beispiele oder leer.' }) },
  'council-nft': { state: 'planned', note: L({
    en: 'Nothing is on sale yet. No collection or contract address has been announced.',
    fa: 'هنوز چیزی برای فروش نیست. هیچ مجموعه یا آدرس قراردادی معرفی نشده است.',
    ar: 'لا شيء معروض للبيع بعد. لم يُعلَن عن أي مجموعة أو عنوان عقد.',
    ru: 'Продажи ещё не начались. Коллекция и адрес контракта не объявлены.',
    'zh-CN': '尚未开售。尚未公布任何系列或合约地址。',
    es: 'Todavía no hay nada a la venta. No se ha anunciado ninguna colección ni dirección de contrato.',
    fr: 'Rien n’est encore en vente. Aucune collection ni adresse de contrat n’a été annoncée.',
    de: 'Noch ist nichts im Verkauf. Es wurde keine Sammlung oder Vertragsadresse bekannt gegeben.' }) },
  ambassador: { state: 'not-active', note: L({
    en: 'Applications are reviewed by people; applying is not approval and nothing is paid before approval.',
    fa: 'درخواست‌ها را انسان بررسی می‌کند؛ ثبت درخواست به معنای پذیرش نیست و پیش از پذیرش چیزی پرداخت نمی‌شود.',
    ar: 'يراجع البشر الطلبات؛ تقديم الطلب ليس قبولاً، ولا يُدفع شيء قبل القبول.',
    ru: 'Заявки рассматривают люди; подача заявки — не одобрение, и до одобрения ничего не выплачивается.',
    'zh-CN': '申请由人工审核；提交申请不等于获批，获批前不会支付任何款项。',
    es: 'Las solicitudes las revisan personas; solicitar no es aprobación y no se paga nada antes de la aprobación.',
    fr: 'Les candidatures sont examinées par des personnes ; postuler n’est pas une approbation et rien n’est versé avant l’approbation.',
    de: 'Bewerbungen werden von Menschen geprüft; eine Bewerbung ist keine Zusage, und vor der Zusage wird nichts ausgezahlt.' }) },
  coach: { state: 'not-active', note: L({
    en: 'Coach applications are reviewed by people; no coach revenue share is paid before approval.',
    fa: 'درخواست‌های کوچ را انسان بررسی می‌کند؛ پیش از پذیرش هیچ سهمی به کوچ پرداخت نمی‌شود.',
    ar: 'يراجع البشر طلبات المدربين؛ لا تُدفع أي حصة للمدرب قبل القبول.',
    ru: 'Заявки тренеров рассматривают люди; до одобрения доля тренера не выплачивается.',
    'zh-CN': '教练申请由人工审核；获批前不支付任何教练分成。',
    es: 'Las solicitudes de coach las revisan personas; no se paga ninguna participación antes de la aprobación.',
    fr: 'Les candidatures de coach sont examinées par des personnes ; aucune part n’est versée avant l’approbation.',
    de: 'Coach-Bewerbungen werden von Menschen geprüft; vor der Zusage wird kein Coach-Anteil ausgezahlt.' }) },
  'premium-league': { state: 'scheduled', note: L({
    en: 'Starts on 4 January 2027. Registration opens when the tournament terms are published.',
    fa: 'از ۱۴ دی ۱۴۰۵ (۴ ژانویهٔ ۲۰۲۷) آغاز می‌شود. ثبت‌نام با انتشار قوانین مسابقه باز می‌شود.',
    ar: 'يبدأ في 4 يناير 2027. يُفتح التسجيل عند نشر شروط البطولة.',
    ru: 'Старт 4 января 2027 года. Регистрация откроется после публикации условий турнира.',
    'zh-CN': '将于 2027 年 1 月 4 日开始。比赛条款发布后开放报名。',
    es: 'Empieza el 4 de enero de 2027. La inscripción se abre cuando se publiquen las condiciones del torneo.',
    fr: 'Débute le 4 janvier 2027. Les inscriptions ouvrent à la publication du règlement du tournoi.',
    de: 'Beginnt am 4. Januar 2027. Die Anmeldung öffnet, sobald die Turnierbedingungen veröffentlicht sind.' }) },
  mobile: { state: 'planned', note: L({
    en: 'Mobile apps are planned; there is no published store listing.',
    fa: 'اپ‌های موبایل برنامه‌ریزی شده‌اند؛ هیچ نسخه‌ای در فروشگاه‌ها منتشر نشده است.',
    ar: 'تطبيقات الجوال مخطط لها؛ لا يوجد إدراج منشور في المتاجر.',
    ru: 'Мобильные приложения в планах; в магазинах их нет.',
    'zh-CN': '移动应用在规划中；尚未在应用商店上架。',
    es: 'Las apps móviles están planificadas; no hay ninguna publicada en las tiendas.',
    fr: 'Les applications mobiles sont prévues ; aucune n’est publiée dans les boutiques.',
    de: 'Mobile Apps sind geplant; es gibt keinen veröffentlichten Store-Eintrag.' }) },
  metatrader: { state: 'planned', note: L({
    en: 'MetaTrader is not available; licensing and integration are only being investigated.',
    fa: 'متاتریدر در دسترس نیست؛ مجوز و یکپارچه‌سازی آن فقط در حال بررسی است.',
    ar: 'ميتاتريدر غير متاح؛ الترخيص والتكامل قيد الدراسة فقط.',
    ru: 'MetaTrader недоступен; лицензирование и интеграция только изучаются.',
    'zh-CN': 'MetaTrader 不可用；许可和集成仅在调研中。',
    es: 'MetaTrader no está disponible; la licencia y la integración solo se están estudiando.',
    fr: 'MetaTrader n’est pas disponible ; la licence et l’intégration sont seulement à l’étude.',
    de: 'MetaTrader ist nicht verfügbar; Lizenz und Integration werden nur geprüft.' }) },
  ctrader: { state: 'planned', note: L({
    en: 'cTrader is not available; licensing and integration are only being investigated.',
    fa: 'سی‌تریدر در دسترس نیست؛ مجوز و یکپارچه‌سازی آن فقط در حال بررسی است.',
    ar: 'سي تريدر غير متاح؛ الترخيص والتكامل قيد الدراسة فقط.',
    ru: 'cTrader недоступен; лицензирование и интеграция только изучаются.',
    'zh-CN': 'cTrader 不可用；许可和集成仅在调研中。',
    es: 'cTrader no está disponible; la licencia y la integración solo se están estudiando.',
    fr: 'cTrader n’est pas disponible ; la licence et l’intégration sont seulement à l’étude.',
    de: 'cTrader ist nicht verfügbar; Lizenz und Integration werden nur geprüft.' }) },
}

/** Public pages whose hero states the capability they present. */
export const PAGE_CAPABILITIES: Partial<Record<string, CapabilityId[]>> = {
  governance: ['governance'],
  'council-nft': ['council-nft'],
  ambassador: ['ambassador', 'coach'],
  'smart-contracts': ['smart-contracts'],
  tournament: ['premium-league'],
}

export const capabilityLocales = LOCALES
