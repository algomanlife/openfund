import type { AppLocale } from '../i18n/locales'
import type { RouteView } from '../cms/editorialRoutes'
import { interfaceRecord } from '../i18n/interfaceContent'

/* The name of every page, in every locale: the one source of browser-tab
   titles (contract: docs/website/PAGE_TITLES.md).

   Keys are the `view` names of cms/editorialRoutes.ts. A route without a name
   here is a type error and fails test/page-titles.test.mjs, and so is a missing
   locale. The brand is added by pageTitles.ts, never written here, except on
   the publications listed in VERBATIM. The server's copy
   (apps/backend/page-titles.json) is generated: npm run titles:write. */

/** views that only redirect: the address they lead to has the title */
export const REDIRECT_VIEWS = [
  'root-redirect', 'economy-redirect', 'product-shell', 'chart', 'terminal-redirect', 'openchart-redirect',
  'portfolio-redirect', 'journal-redirect', 'legacy-product-redirect', 'legacy-anchor', 'fallback',
] as const
export type TitledView = Exclude<RouteView, typeof REDIRECT_VIEWS[number]> | 'load-error'

/** complete search titles that already carry the brand */
export const VERBATIM: readonly TitledView[] = ['home', 'campaign', 'whitepaper']

export const PAGE_NAMES: Record<TitledView, Record<AppLocale, string>> = {
  home: {
    en: 'Openfund | Prop Trading Challenges and Trading Terminal', fa: 'اوپن‌فاند | پراپ تریدینگ، چلنج معاملاتی و ترمینال معاملات',
    ar: 'Openfund | تحديات التداول الممول ومنصة التداول', ru: 'Openfund | Проп-трейдинг: челленджи и торговый терминал', 'zh-CN': 'Openfund | 自营交易挑战与交易终端',
    es: 'Openfund | Desafíos de trading prop y terminal de trading', fr: 'Openfund | Challenges de prop trading et terminal de trading', de: 'Openfund | Prop-Trading-Challenges und Trading-Terminal',
  },
  campaign: {
    en: 'Openfund Prop Challenges | Trading Terminal & Transparent Evaluation', fa: 'چالش‌های پراپ اوپن‌فاند | ترمینال معاملاتی و ارزیابی شفاف',
    ar: 'تحديات Openfund Prop | منصة تداول وتقييم شفاف', ru: 'Проп-челленджи Openfund | Торговый терминал и прозрачная оценка', 'zh-CN': 'Openfund 自营交易挑战 | 交易终端与透明评估',
    es: 'Desafíos prop de Openfund | Terminal de trading y evaluación transparente', fr: 'Challenges prop Openfund | Terminal de trading et évaluation transparente', de: 'Openfund Prop-Challenges | Trading-Terminal und transparente Bewertung',
  },
  whitepaper: {
    en: 'Openfund Whitepaper v1.0 — Open trading infrastructure and transparent economics', fa: 'وایت‌پیپر اوپن‌فاند نسخهٔ ۱٫۰ — زیرساخت معاملاتی باز و اقتصاد شفاف',
    ar: 'ورقة Openfund البيضاء v1.0 — بنية تداول مفتوحة واقتصاد شفاف', ru: 'Whitepaper Openfund v1.0 — открытая торговая инфраструктура и прозрачная экономика', 'zh-CN': 'Openfund 白皮书 v1.0 — 开放的交易基础设施与透明的经济模型',
    es: 'Whitepaper de Openfund v1.0 — Infraestructura de trading abierta y economía transparente', fr: 'Livre blanc Openfund v1.0 — Infrastructure de trading ouverte et économie transparente', de: 'Openfund Whitepaper v1.0 — Offene Handelsinfrastruktur und transparente Ökonomie',
  },
  challenges: {
    en: 'Buy a Prop Trading Challenge with Transparent Rules', fa: 'خرید چلنج پراپ تریدینگ با قوانین شفاف',
    ar: 'شراء تحدي تداول ممول بقواعد شفافة', ru: 'Купить проп-челлендж с прозрачными правилами', 'zh-CN': '购买规则透明的自营交易挑战',
    es: 'Compra un desafío de trading prop con reglas transparentes', fr: 'Achetez un challenge de prop trading aux règles transparentes', de: 'Prop-Trading-Challenge mit transparenten Regeln kaufen',
  },
  checkout: {
    en: 'Buy a Challenge', fa: 'خرید چلنج',
    ar: 'شراء تحدٍّ', ru: 'Купить челлендж', 'zh-CN': '购买挑战',
    es: 'Comprar un desafío', fr: 'Acheter un challenge', de: 'Challenge kaufen',
  },
  news: {
    en: 'Economic news', fa: 'اخبار اقتصادی',
    ar: 'الأخبار الاقتصادية', ru: 'Экономические новости', 'zh-CN': '经济新闻',
    es: 'Noticias económicas', fr: 'Actualités économiques', de: 'Wirtschaftsnachrichten',
  },
  markets: {
    en: 'Markets', fa: 'بازارها',
    ar: 'الأسواق', ru: 'Рынки', 'zh-CN': '市场',
    es: 'Mercados', fr: 'Marchés', de: 'Märkte',
  },
  rulebook: {
    en: 'Trading Rules', fa: 'قوانین معاملاتی',
    ar: 'قواعد التداول', ru: 'Правила торговли', 'zh-CN': '交易规则',
    es: 'Reglas de trading', fr: 'Règles de trading', de: 'Trading-Regeln',
  },
  transparency: {
    en: 'Transparency', fa: 'شفافیت',
    ar: 'الشفافية', ru: 'Прозрачность', 'zh-CN': '透明度',
    es: 'Transparencia', fr: 'Transparence', de: 'Transparenz',
  },
  governance: {
    en: 'Governance', fa: 'حاکمیت',
    ar: 'الحوكمة', ru: 'Управление', 'zh-CN': '治理',
    es: 'Gobernanza', fr: 'Gouvernance', de: 'Governance und Rat',
  },
  'governance-new': {
    en: 'New proposal', fa: 'ثبت پیشنهاد',
    ar: 'اقتراح جديد', ru: 'Новое предложение', 'zh-CN': '新提案',
    es: 'Nueva propuesta', fr: 'Nouvelle proposition', de: 'Neuer Vorschlag',
  },
  'governance-workspace': {
    en: 'Council workspace', fa: 'فضای کار شورا',
    ar: 'مساحة عمل المجلس', ru: 'Рабочее пространство совета', 'zh-CN': '理事会工作区',
    es: 'Espacio de trabajo del consejo', fr: 'Espace du conseil', de: 'Rats-Arbeitsbereich',
  },
  'governance-proposal': {
    en: 'Governance proposal', fa: 'پیشنهاد حاکمیتی',
    ar: 'اقتراح حوكمة', ru: 'Предложение по управлению', 'zh-CN': '治理提案',
    es: 'Propuesta de gobernanza', fr: 'Proposition de gouvernance', de: 'Governance-Vorschlag',
  },
  'council-nft': {
    en: 'Council NFT', fa: 'NFT شورا',
    ar: 'NFT المجلس', ru: 'NFT совета', 'zh-CN': '理事会 NFT',
    es: 'NFT del Consejo', fr: 'NFT du Conseil', de: 'Rats-NFT',
  },
  'revenue-model': {
    en: 'Revenue Model', fa: 'مدل درآمدی',
    ar: 'نموذج الإيرادات', ru: 'Модель дохода', 'zh-CN': '盈利模式',
    es: 'Modelo de ingresos', fr: 'Modèle de revenus', de: 'Umsatzmodell',
  },
  'live-market-access': {
    en: 'Live Market Access', fa: 'اتصال به بازار',
    ar: 'الوصول المباشر إلى الأسواق', ru: 'Доступ к реальному рынку', 'zh-CN': '实时市场准入',
    es: 'Acceso al mercado real', fr: 'Accès au marché réel', de: 'Zugang zum Live-Markt',
  },
  ambassador: {
    en: 'Ambassador (IB)', fa: 'سفیر (IB)',
    ar: 'السفير (IB)', ru: 'Амбассадор (IB)', 'zh-CN': '大使 (IB)',
    es: 'Embajador (IB)', fr: 'Ambassadeur (IB)', de: 'Botschafter (IB)',
  },
  coach: {
    en: 'Verified Trading Coach', fa: 'کوچ معاملاتی تأییدشده',
    ar: 'مدرب تداول معتمد', ru: 'Проверенный торговый тренер', 'zh-CN': '认证交易教练',
    es: 'Coach de trading verificado', fr: 'Coach de trading vérifié', de: 'Verifizierter Trading-Coach',
  },
  'certificate-verification': {
    en: 'Certificate Verification', fa: 'راستی‌آزمایی گواهی',
    ar: 'التحقق من الشهادة', ru: 'Проверка сертификата', 'zh-CN': '证书验证',
    es: 'Verificación de certificados', fr: 'Vérification de certificat', de: 'Zertifikatsprüfung',
  },
  applications: {
    en: 'Applications', fa: 'اپلیکیشن‌ها',
    ar: 'التطبيقات', ru: 'Приложения', 'zh-CN': '应用',
    es: 'Aplicaciones', fr: 'Applications de trading', de: 'Apps und Downloads',
  },
  roadmap: {
    en: 'Roadmap', fa: 'نقشه راه',
    ar: 'خارطة الطريق', ru: 'Дорожная карта', 'zh-CN': '路线图',
    es: 'Hoja de ruta', fr: 'Feuille de route', de: 'Fahrplan',
  },
  tournament: {
    en: 'Openfund Premium League', fa: 'لیگ برتر اوپن‌فاند',
    ar: 'دوري Openfund الممتاز', ru: 'Премьер-лига Openfund', 'zh-CN': 'Openfund 超级联赛',
    es: 'Liga Premium de Openfund', fr: 'Ligue Premium Openfund', de: 'Openfund Premium-Liga',
  },
  'tournament-terms': {
    en: 'Openfund Premium League: terms', fa: 'لیگ برتر اوپن‌فاند: قوانین و شرایط',
    ar: 'دوري Openfund الممتاز: الشروط', ru: 'Премьер-лига Openfund: условия', 'zh-CN': 'Openfund 超级联赛：条款',
    es: 'Liga Premium de Openfund: términos', fr: 'Ligue Premium Openfund : conditions', de: 'Openfund Premium-Liga: Bedingungen',
  },
  'trading-objectives': {
    en: 'Trading objectives', fa: 'اهداف معاملاتی',
    ar: 'أهداف التداول', ru: 'Торговые цели', 'zh-CN': '交易目标',
    es: 'Objetivos de trading', fr: 'Objectifs de trading', de: 'Trading-Ziele',
  },
  labs: {
    en: 'Openfund Labs', fa: 'آزمایشگاه اوپن‌فاند',
    ar: 'مختبر Openfund', ru: 'Лаборатория Openfund', 'zh-CN': 'Openfund 实验室',
    es: 'Laboratorio de Openfund', fr: 'Laboratoire Openfund', de: 'Openfund Labor',
  },
  'bug-bounty': {
    en: 'Bug bounty', fa: 'باگ بانتی',
    ar: 'مكافأة الثغرات', ru: 'Баг-баунти', 'zh-CN': '漏洞赏金',
    es: 'Recompensas por errores', fr: 'Prime aux bugs', de: 'Bug-Bounty-Programm',
  },
  airdrop: {
    en: 'Airdrop', fa: 'ایردراپ',
    ar: 'الإسقاط الجوي', ru: 'Аирдроп', 'zh-CN': '空投',
    es: 'Programa de airdrop', fr: 'Programme d’airdrop', de: 'Airdrop-Programm',
  },
  'open-bot': {
    en: 'Open Bot', fa: 'اوپن بات',
    ar: 'روبوت Open Bot', ru: 'Бот Open Bot', 'zh-CN': 'Open Bot 机器人',
    es: 'Bot Open Bot', fr: 'Robot Open Bot', de: 'Open Bot Handelsbot',
  },
  openchart: {
    en: 'Open Chart', fa: 'اوپن چارت',
    ar: 'Open Chart', ru: 'Open Chart', 'zh-CN': 'Open Chart',
    es: 'Open Chart', fr: 'Open Chart', de: 'Open Chart',
  },
  bots: {
    en: 'Open Bot: automated trading on your own DEX accounts', fa: 'اوپن بات: معامله‌گری خودکار روی حساب‌های خودت در صرافی‌های غیرمتمرکز',
    ar: 'Open Bot: تداول آلي على حساباتك الخاصة في المنصات اللامركزية', ru: 'Open Bot: автоматическая торговля на ваших собственных счетах DEX', 'zh-CN': 'Open Bot：在您自己的 DEX 账户上自动交易',
    es: 'Open Bot: trading automatizado en sus propias cuentas DEX', fr: 'Open Bot : trading automatisé sur vos propres comptes DEX', de: 'Open Bot: automatisierter Handel auf Ihren eigenen DEX-Konten',
  },
  charts: {
    en: 'Open Chart: free charts for every market, no sign-up', fa: 'اوپن چارت: نمودار رایگان برای همهٔ بازارها، بدون ثبت‌نام',
    ar: 'Open Chart: رسوم بيانية مجانية لكل الأسواق، دون تسجيل', ru: 'Open Chart: бесплатные графики для всех рынков без регистрации', 'zh-CN': 'Open Chart：覆盖所有市场的免费图表，无需注册',
    es: 'Open Chart: gráficos gratuitos para todos los mercados, sin registro', fr: 'Open Chart : des graphiques gratuits pour tous les marchés, sans inscription', de: 'Open Chart: kostenlose Charts für jeden Markt, ohne Registrierung',
  },
  'trade-landing': {
    en: 'Open Trade: the Openfund trading app for desktop and web', fa: 'اوپن ترید: اپلیکیشن معامله‌گری اوپن‌فاند برای دسکتاپ و وب',
    ar: 'Open Trade: تطبيق التداول من Openfund لسطح المكتب والويب', ru: 'Open Trade: торговое приложение Openfund для компьютера и веба', 'zh-CN': 'Open Trade：Openfund 桌面与网页交易应用',
    es: 'Open Trade: la aplicación de trading de Openfund para escritorio y web', fr: 'Open Trade : l\'application de trading Openfund pour le bureau et le web', de: 'Open Trade: die Trading-App von Openfund für Desktop und Web',
  },
  'smart-contracts': {
    en: 'Smart contracts', fa: 'اسمارت کانترکت‌ها',
    ar: 'العقود الذكية', ru: 'Смарт-контракты', 'zh-CN': '智能合约',
    es: 'Contratos inteligentes', fr: 'Contrats intelligents', de: 'Smart Contracts von Openfund',
  },
  status: {
    en: 'Service status', fa: 'وضعیت سرویس‌ها',
    ar: 'حالة الخدمات', ru: 'Статус сервисов', 'zh-CN': '服务状态',
    es: 'Estado de los servicios', fr: 'État des services', de: 'Dienststatus',
  },
  terms: {
    en: 'Terms of Use', fa: 'شرایط استفاده',
    ar: 'شروط الاستخدام', ru: 'Условия использования', 'zh-CN': '使用条款',
    es: 'Términos de uso', fr: 'Conditions d\'utilisation', de: 'Nutzungsbestimmungen',
  },
  privacy: {
    en: 'Privacy Policy', fa: 'سیاست حریم خصوصی',
    ar: 'سياسة الخصوصية', ru: 'Политика конфиденциальности', 'zh-CN': '隐私政策',
    es: 'Política de privacidad', fr: 'Politique de confidentialité', de: 'Datenschutzerklärung',
  },
  migrate: {
    en: 'Migration to Openfund', fa: 'مهاجرت به اوپن‌فاند',
    ar: 'الانتقال إلى Openfund', ru: 'Переход в Openfund', 'zh-CN': '迁移至 Openfund',
    es: 'Migración a Openfund', fr: 'Migration vers Openfund', de: 'Migration zu Openfund',
  },
  search: {
    en: 'Search', fa: 'جستجو',
    ar: 'بحث', ru: 'Поиск', 'zh-CN': '搜索',
    es: 'Buscar', fr: 'Rechercher', de: 'Suchen',
  },
  about: {
    en: 'About Us', fa: 'دربارهٔ ما',
    ar: 'من نحن', ru: 'О нас', 'zh-CN': '关于我们',
    es: 'Sobre nosotros', fr: 'À propos de nous', de: 'Über uns',
  },
  contact: {
    en: 'Contact Us', fa: 'تماس با ما',
    ar: 'تواصل معنا', ru: 'Контакты', 'zh-CN': '联系我们',
    es: 'Contacto', fr: 'Nous contacter', de: 'Kontakt',
  },
  faq: {
    en: 'FAQ', fa: 'پرسش‌های متداول',
    ar: 'الأسئلة الشائعة', ru: 'Вопросы и ответы', 'zh-CN': '常见问题',
    es: 'Preguntas frecuentes', fr: 'Questions fréquentes', de: 'Häufige Fragen',
  },
  'faq-question': {
    en: 'FAQ', fa: 'پرسش‌های متداول',
    ar: 'الأسئلة الشائعة', ru: 'Вопросы и ответы', 'zh-CN': '常见问题',
    es: 'Preguntas frecuentes', fr: 'Questions fréquentes', de: 'Häufige Fragen',
  },
  tools: {
    en: 'Tools', fa: 'ابزارها',
    ar: 'الأدوات', ru: 'Инструменты', 'zh-CN': '工具',
    es: 'Herramientas', fr: 'Outils', de: 'Trading-Tools',
  },
  tool: {
    en: 'Tools', fa: 'ابزارها',
    ar: 'الأدوات', ru: 'Инструменты', 'zh-CN': '工具',
    es: 'Herramientas', fr: 'Outils', de: 'Trading-Tools',
  },
  developers: {
    en: 'Developer docs', fa: 'مستندات توسعه‌دهندگان',
    ar: 'مستندات المطورين', ru: 'Документация для разработчиков', 'zh-CN': '开发者文档',
    es: 'Documentación para desarrolladores', fr: 'Documentation développeur', de: 'Entwicklerdokumentation',
  },
  learn: {
    en: 'Learn', fa: 'آموزش',
    ar: 'التعلّم', ru: 'Обучение', 'zh-CN': '学习',
    es: 'Aprender', fr: 'Apprendre', de: 'Lernen',
  },
  'learning-path': {
    en: 'Learning path', fa: 'مسیر یادگیری',
    ar: 'مسار التعلّم', ru: 'Учебный путь', 'zh-CN': '学习路径',
    es: 'Ruta de aprendizaje', fr: 'Parcours d\'apprentissage', de: 'Lernpfad',
  },
  lesson: {
    en: 'Lesson', fa: 'درس',
    ar: 'الدرس', ru: 'Урок', 'zh-CN': '课程',
    es: 'Lección', fr: 'Leçon', de: 'Lektion',
  },
  glossary: {
    en: 'Glossary', fa: 'واژه‌نامه',
    ar: 'المصطلحات', ru: 'Глоссарий', 'zh-CN': '术语表',
    es: 'Glosario', fr: 'Glossaire', de: 'Glossar',
  },
  'glossary-term': {
    en: 'Glossary', fa: 'واژه‌نامه',
    ar: 'المصطلحات', ru: 'Глоссарий', 'zh-CN': '术语表',
    es: 'Glosario', fr: 'Glossaire', de: 'Glossar',
  },
  referral: {
    en: 'Referral & Rewards', fa: 'معرفی و پاداش',
    ar: 'الإحالة والمكافآت', ru: 'Рефералы и награды', 'zh-CN': '推荐与奖励',
    es: 'Referidos y recompensas', fr: 'Parrainage et récompenses', de: 'Empfehlungen und Prämien',
  },
  'referral-entry': {
    en: 'Referral invitation', fa: 'دعوت به اوپن‌فاند',
    ar: 'دعوة إحالة', ru: 'Реферальное приглашение', 'zh-CN': '推荐邀请',
    es: 'Invitación de referido', fr: 'Invitation de parrainage', de: 'Empfehlungseinladung',
  },
  dashboard: {
    en: 'Dashboard', fa: 'داشبورد',
    ar: 'لوحة التحكم', ru: 'Панель управления', 'zh-CN': '仪表板',
    es: 'Panel', fr: 'Tableau de bord', de: 'Dashboard',
  },
  trade: {
    en: 'Trading', fa: 'معاملات',
    ar: 'التداول', ru: 'Торговля', 'zh-CN': '交易',
    es: 'Trading', fr: 'Trading', de: 'Trading',
  },
  'terminal-openchart': {
    en: 'Open Chart', fa: 'اوپن چارت',
    ar: 'Open Chart', ru: 'Open Chart', 'zh-CN': 'Open Chart',
    es: 'Open Chart', fr: 'Open Chart', de: 'Open Chart',
  },
  radar: {
    en: 'Trade Radar', fa: 'رادار معاملات',
    ar: 'رادار الصفقات', ru: 'Радар сделок', 'zh-CN': '交易雷达',
    es: 'Trade Radar', fr: 'Trade Radar', de: 'Trade-Radar',
  },
  heatmap: {
    en: 'Heatmap', fa: 'نقشه حرارتی بازار',
    ar: 'الخريطة الحرارية', ru: 'Тепловая карта', 'zh-CN': '热力图',
    es: 'Mapa de calor', fr: 'Carte thermique', de: 'Heatmap',
  },
  portfolio: {
    en: 'Portfolio', fa: 'پورتفولیو',
    ar: 'المحفظة', ru: 'Портфель', 'zh-CN': '投资组合',
    es: 'Cartera', fr: 'Portefeuille', de: 'Portfolio',
  },
  journal: {
    en: 'Journal', fa: 'ژورنال',
    ar: 'السجل', ru: 'Журнал', 'zh-CN': '交易日志',
    es: 'Diario', fr: 'Journal', de: 'Journal',
  },
  inbox: {
    en: 'Inbox', fa: 'صندوق پیام',
    ar: 'صندوق الرسائل', ru: 'Входящие', 'zh-CN': '收件箱',
    es: 'Bandeja de entrada', fr: 'Boîte de réception', de: 'Posteingang',
  },
  certificates: {
    en: 'Certificates', fa: 'سرتیفیکیت‌ها',
    ar: 'الشهادات', ru: 'Сертификаты', 'zh-CN': '证书',
    es: 'Certificados', fr: 'Certificats', de: 'Zertifikate',
  },
  purchases: {
    en: 'Purchases & Invoices', fa: 'خریدها و فاکتورها',
    ar: 'المشتريات والفواتير', ru: 'Покупки и счета', 'zh-CN': '购买与发票',
    es: 'Compras y facturas', fr: 'Achats et factures', de: 'Käufe & Rechnungen',
  },
  withdrawals: {
    en: 'Withdrawal Requests', fa: 'درخواست برداشت',
    ar: 'طلبات السحب', ru: 'Заявки на вывод', 'zh-CN': '提现申请',
    es: 'Solicitudes de retiro', fr: 'Demandes de retrait', de: 'Auszahlungsanträge',
  },
  leaderboard: {
    en: 'Leaderboard', fa: 'لیدربورد',
    ar: 'لوحة المتصدرين', ru: 'Рейтинг', 'zh-CN': '排行榜',
    es: 'Clasificación', fr: 'Classement', de: 'Rangliste',
  },
  rewards: {
    en: 'Rewards', fa: 'ریوارد',
    ar: 'المكافآت', ru: 'Награды', 'zh-CN': '奖励',
    es: 'Recompensas', fr: 'Récompenses', de: 'Belohnungen',
  },
  'load-error': {
    en: 'This page could not be loaded', fa: 'صفحه بارگذاری نشد',
    ar: 'تعذّر تحميل هذه الصفحة', ru: 'Не удалось загрузить страницу', 'zh-CN': '无法加载此页面',
    es: 'No se pudo cargar esta página', fr: 'Impossible de charger cette page', de: 'Diese Seite konnte nicht geladen werden',
  },
}
/* editable like every other interface string (Directus ui_messages) */
for (const name of Object.values(PAGE_NAMES)) interfaceRecord(name)
