/* Error documents (400, 401, 403, 404, 405, 410, 429, 500, 502, 503, 504) in
 * the gateway's solar-system theme: the home hero's live scene
 * (features/home/solarScene.ts, built as /assets/error-scene.js) runs on a
 * canvas behind the copy, with the black hole between the message and the
 * routes (owner request 2026-12-11). The page itself is HTML and CSS: until
 * that one same-origin script runs, or when the application build cannot be
 * served, it shows the still frame of the same scene
 * (assets/solar-scene-still.webp) with a slow CSS drift and a pulsing glow.
 * No inline script, so the strict Content-Security-Policy stays. Motion stops
 * under prefers-reduced-motion. The text is in the language of the
 * address (all eight locales); the title follows the site's structure
 * (docs/website/PAGE_TITLES.md); every page links to the four products and to
 * contact. */

const COPY = {
  400: {
    fa: ['درخواست نامعتبر', 'این آدرس را نمی‌توانیم بخوانیم. آن را بررسی کنید یا از صفحهٔ اصلی شروع کنید.'],
    en: ['Bad request', 'We could not read that address. Check it, or start again from the home page.'],
    ar: ['طلب غير صالح', 'تعذّرت علينا قراءة هذا العنوان. تحقّق منه أو ابدأ من الصفحة الرئيسية.'],
    ru: ['Неверный запрос', 'Не удалось прочитать этот адрес. Проверьте его или начните с главной страницы.'],
    'zh-CN': ['请求无效', '我们无法识别该地址。请检查地址，或从首页重新开始。'],
    es: ['Solicitud no válida', 'No pudimos leer esa dirección. Compruébela o empiece de nuevo desde la página de inicio.'],
    fr: ['Requête invalide', 'Nous n’avons pas pu lire cette adresse. Vérifiez-la ou repartez de la page d’accueil.'],
    de: ['Ungültige Anfrage', 'Wir konnten diese Adresse nicht lesen. Prüfen Sie sie oder beginnen Sie auf der Startseite.'],
  },
  401: {
    fa: ['ورود لازم است', 'برای دیدن این صفحه باید با کیف پول خود وارد شوید.'],
    en: ['Sign in required', 'Sign in with your wallet to see this page.'],
    ar: ['يلزم تسجيل الدخول', 'سجّل الدخول بمحفظتك لعرض هذه الصفحة.'],
    ru: ['Требуется вход', 'Войдите с помощью кошелька, чтобы открыть эту страницу.'],
    'zh-CN': ['需要登录', '请使用您的钱包登录以查看此页面。'],
    es: ['Es necesario iniciar sesión', 'Inicie sesión con su billetera para ver esta página.'],
    fr: ['Connexion requise', 'Connectez-vous avec votre portefeuille pour voir cette page.'],
    de: ['Anmeldung erforderlich', 'Melden Sie sich mit Ihrer Wallet an, um diese Seite zu sehen.'],
  },
  403: {
    fa: ['دسترسی ممکن نیست', 'این مدار برای شما بسته است. اگر فکر می‌کنید اشتباهی رخ داده، با ما تماس بگیرید.'],
    en: ['Access denied', 'This orbit is closed to you. If you think this is a mistake, contact us.'],
    ar: ['الوصول مرفوض', 'هذا المدار مغلق أمامك. إن كنت تعتقد أن هناك خطأ، فتواصل معنا.'],
    ru: ['Доступ запрещён', 'Эта орбита для вас закрыта. Если вы считаете это ошибкой, свяжитесь с нами.'],
    'zh-CN': ['拒绝访问', '此轨道未对您开放。如果您认为这是错误，请联系我们。'],
    es: ['Acceso denegado', 'Esta órbita está cerrada para usted. Si cree que es un error, contáctenos.'],
    fr: ['Accès refusé', 'Cette orbite vous est fermée. Si vous pensez qu’il s’agit d’une erreur, contactez-nous.'],
    de: ['Zugriff verweigert', 'Diese Umlaufbahn ist für Sie gesperrt. Wenn Sie das für einen Fehler halten, kontaktieren Sie uns.'],
  },
  404: {
    fa: ['این صفحه در سیاه‌چاله گم شد', 'صفحه‌ای که دنبالش هستید وجود ندارد یا جابه‌جا شده است. از یکی از مسیرهای زیر ادامه دهید.'],
    en: ['This page fell into a black hole', 'The page you are looking for does not exist or has moved. Pick up from one of the routes below.'],
    ar: ['سقطت هذه الصفحة في ثقب أسود', 'الصفحة التي تبحث عنها غير موجودة أو تم نقلها. تابع من أحد المسارات أدناه.'],
    ru: ['Эта страница упала в чёрную дыру', 'Страница, которую вы ищете, не существует или была перемещена. Продолжите по одному из маршрутов ниже.'],
    'zh-CN': ['此页面掉进了黑洞', '您要查找的页面不存在或已被移动。请从下面的路线继续。'],
    es: ['Esta página cayó en un agujero negro', 'La página que busca no existe o se ha movido. Continúe por una de las rutas siguientes.'],
    fr: ['Cette page est tombée dans un trou noir', 'La page que vous cherchez n’existe pas ou a été déplacée. Reprenez par l’une des routes ci-dessous.'],
    de: ['Diese Seite ist in ein schwarzes Loch gefallen', 'Die gesuchte Seite existiert nicht oder wurde verschoben. Machen Sie auf einer der folgenden Routen weiter.'],
  },
  405: {
    fa: ['روش درخواست مجاز نیست', 'این آدرس این نوع درخواست را نمی‌پذیرد.'],
    en: ['Method not allowed', 'This address does not accept that kind of request.'],
    ar: ['طريقة الطلب غير مسموح بها', 'لا يقبل هذا العنوان هذا النوع من الطلبات.'],
    ru: ['Метод не разрешён', 'Этот адрес не принимает запросы такого типа.'],
    'zh-CN': ['不允许的请求方法', '该地址不接受此类请求。'],
    es: ['Método no permitido', 'Esta dirección no acepta ese tipo de solicitud.'],
    fr: ['Méthode non autorisée', 'Cette adresse n’accepte pas ce type de requête.'],
    de: ['Methode nicht erlaubt', 'Diese Adresse akzeptiert diese Art von Anfrage nicht.'],
  },
  410: {
    fa: ['این صفحه دیگر وجود ندارد', 'این محتوا برای همیشه حذف شده است.'],
    en: ['This page is gone', 'This content has been removed for good.'],
    ar: ['لم تعد هذه الصفحة موجودة', 'أُزيل هذا المحتوى نهائيًا.'],
    ru: ['Этой страницы больше нет', 'Этот материал удалён навсегда.'],
    'zh-CN': ['此页面已不存在', '该内容已被永久移除。'],
    es: ['Esta página ya no existe', 'Este contenido se ha eliminado definitivamente.'],
    fr: ['Cette page n’existe plus', 'Ce contenu a été supprimé définitivement.'],
    de: ['Diese Seite gibt es nicht mehr', 'Dieser Inhalt wurde endgültig entfernt.'],
  },
  429: {
    fa: ['درخواست‌ها زیاد است', 'کمی صبر کنید و دوباره تلاش کنید.'],
    en: ['Too many requests', 'Wait a moment and try again.'],
    ar: ['طلبات كثيرة جدًا', 'انتظر قليلًا ثم حاول مرة أخرى.'],
    ru: ['Слишком много запросов', 'Подождите немного и попробуйте снова.'],
    'zh-CN': ['请求过多', '请稍候再试。'],
    es: ['Demasiadas solicitudes', 'Espere un momento e inténtelo de nuevo.'],
    fr: ['Trop de requêtes', 'Patientez un instant, puis réessayez.'],
    de: ['Zu viele Anfragen', 'Warten Sie einen Moment und versuchen Sie es erneut.'],
  },
  500: {
    fa: ['خطای سرور', 'مشکلی پیش آمد. دوباره تلاش کنید؛ اگر ادامه داشت، با ما تماس بگیرید.'],
    en: ['Server error', 'Something went wrong on our side. Try again, and contact us if it keeps happening.'],
    ar: ['خطأ في الخادم', 'حدث خطأ من جانبنا. حاول مرة أخرى، وتواصل معنا إذا استمر.'],
    ru: ['Ошибка сервера', 'У нас что-то пошло не так. Попробуйте снова, а если ошибка повторится, свяжитесь с нами.'],
    'zh-CN': ['服务器错误', '我们这边出了问题。请重试；如果问题持续，请联系我们。'],
    es: ['Error del servidor', 'Algo falló por nuestra parte. Inténtelo de nuevo y contáctenos si continúa.'],
    fr: ['Erreur du serveur', 'Un problème est survenu de notre côté. Réessayez, et contactez-nous si cela persiste.'],
    de: ['Serverfehler', 'Bei uns ist etwas schiefgelaufen. Versuchen Sie es erneut und kontaktieren Sie uns, falls es anhält.'],
  },
  502: {
    fa: ['اتصال برقرار نشد', 'یکی از سرویس‌ها پاسخ نداد. چند لحظهٔ دیگر دوباره تلاش کنید.'],
    en: ['Bad gateway', 'One of our services did not answer. Try again in a moment.'],
    ar: ['تعذّر الاتصال', 'لم تستجب إحدى خدماتنا. حاول مرة أخرى بعد لحظات.'],
    ru: ['Нет связи с сервисом', 'Один из наших сервисов не ответил. Попробуйте снова через минуту.'],
    'zh-CN': ['网关错误', '我们的一项服务没有响应。请稍后重试。'],
    es: ['Error de conexión', 'Uno de nuestros servicios no respondió. Inténtelo de nuevo en un momento.'],
    fr: ['Connexion impossible', 'L’un de nos services n’a pas répondu. Réessayez dans un instant.'],
    de: ['Verbindung fehlgeschlagen', 'Einer unserer Dienste hat nicht geantwortet. Versuchen Sie es gleich noch einmal.'],
  },
  503: {
    fa: ['موقتاً در دسترس نیست', 'در حال به‌روزرسانی یا نگهداری هستیم. به‌زودی برمی‌گردیم.'],
    en: ['Temporarily unavailable', 'We are updating or maintaining the site. Back shortly.'],
    ar: ['غير متاح مؤقتًا', 'نقوم بتحديث الموقع أو صيانته. سنعود قريبًا.'],
    ru: ['Временно недоступно', 'Мы обновляем или обслуживаем сайт. Скоро вернёмся.'],
    'zh-CN': ['暂时不可用', '我们正在更新或维护网站，很快恢复。'],
    es: ['No disponible temporalmente', 'Estamos actualizando o manteniendo el sitio. Volvemos en breve.'],
    fr: ['Temporairement indisponible', 'Nous mettons le site à jour ou en maintenance. De retour bientôt.'],
    de: ['Vorübergehend nicht verfügbar', 'Wir aktualisieren oder warten die Website. Wir sind bald zurück.'],
  },
  504: {
    fa: ['پاسخ دیر رسید', 'سرویس در زمان مقرر پاسخ نداد. دوباره تلاش کنید.'],
    en: ['Gateway timeout', 'A service did not answer in time. Try again.'],
    ar: ['انتهت مهلة الاستجابة', 'لم تستجب إحدى الخدمات في الوقت المحدد. حاول مرة أخرى.'],
    ru: ['Сервис не ответил вовремя', 'Сервис не ответил в отведённое время. Попробуйте снова.'],
    'zh-CN': ['网关超时', '某项服务未及时响应。请重试。'],
    es: ['Tiempo de espera agotado', 'Un servicio no respondió a tiempo. Inténtelo de nuevo.'],
    fr: ['Délai dépassé', 'Un service n’a pas répondu à temps. Réessayez.'],
    de: ['Zeitüberschreitung', 'Ein Dienst hat nicht rechtzeitig geantwortet. Versuchen Sie es erneut.'],
  },
}
/* the home gateway's product dock (apps/web-react/src/features/navigation/products.ts),
   then contact; each product opens its own landing page in every locale */
const PRODUCTS = [
  ['openfund-prop', 'Openfund Prop', 'challenges'],
  ['open-chart', 'Open Chart', 'charts'],
  ['open-trade', 'Open Trade', 'trade'],
  ['open-bot', 'Open Bot', 'bots'],
]
const CONTACT = { fa: 'تماس با ما', en: 'Contact us', ar: 'تواصل معنا', ru: 'Связаться с нами', 'zh-CN': '联系我们', es: 'Contáctenos', fr: 'Nous contacter', de: 'Kontakt' }
const ROUTES_LABEL = { fa: 'مسیرهای پیشنهادی', en: 'Suggested routes', ar: 'مسارات مقترحة', ru: 'Рекомендуемые маршруты', 'zh-CN': '推荐路线', es: 'Rutas sugeridas', fr: 'Routes suggérées', de: 'Vorgeschlagene Routen' }
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
export const ERROR_STATUSES = Object.keys(COPY).map(Number)

const STYLE = `
:root{color-scheme:dark;--bg:#020806;--mint:#82e7bd;--text:#eaf6ef;--muted:#b4c8bd;--white:#f1f3ef}
*{box-sizing:border-box}html,body{margin:0;height:100%}
body{background:#06150e;color:var(--text);font:16px/1.7 Ubuntu,'Dastkhat',system-ui,sans-serif;overflow:hidden}
[dir=rtl] body,html[dir=rtl] body{font-family:'Dastkhat',Ubuntu,system-ui,sans-serif}
.scene{position:fixed;inset:-3%;background:#06150e url(/assets/solar-scene-still.webp) 50% 55%/cover no-repeat;animation:drift 48s ease-in-out infinite alternate;will-change:transform}
.scene::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,#020806e6 0,#02080699 24%,transparent 44%,transparent 70%,#020806cc 100%)}
/* the live scene (error-scene.js) replaces the still frame once it runs */
.scene-live{position:absolute;inset:0;width:100%;height:100%;display:block;opacity:0;transition:opacity .6s}
.live .scene{inset:0;animation:none;background:radial-gradient(120% 90% at 0% 50%,#173627 0%,#0b2219 30%,#06150e 60%,#020806 100%)}
.live .scene::after{background:linear-gradient(180deg,#02080699 0,#02080640 22%,transparent 38%,transparent 78%,#02080680 100%)}
.live .scene-live{opacity:1}
.live .glow{display:none}
/* the home gateway's miniature (tilt-shift) bands */
.focus{position:fixed;inset-inline:0;pointer-events:none;z-index:0;display:none;-webkit-backdrop-filter:blur(3.5px);backdrop-filter:blur(3.5px)}
.live .focus{display:block}
.focus-top{top:0;height:32%;-webkit-mask:linear-gradient(#000 15%,transparent);mask:linear-gradient(#000 15%,transparent)}
.focus-bottom{bottom:0;height:38%;-webkit-mask:linear-gradient(transparent,#000 75%);mask:linear-gradient(transparent,#000 75%)}
.glow{position:fixed;left:50%;top:55%;width:34vmin;height:34vmin;margin:-17vmin 0 0 -17vmin;border-radius:50%;pointer-events:none;
background:radial-gradient(circle,transparent 0 40%,#ffd79033 48%,#82e7bd1a 60%,transparent 70%);animation:pulse 6s ease-in-out infinite}
.page{position:relative;z-index:1;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:9vh 20px 8vh;text-align:center}
main{max-width:640px}
.code{font:700 clamp(64px,14vw,140px)/1 Ubuntu,system-ui,sans-serif;letter-spacing:-.04em;margin:0;color:#eafff4;text-shadow:0 0 30px #82e7bd59,0 2px 18px #000c}
h1{font-size:clamp(22px,4vw,34px);line-height:1.35;margin:.2em 0 .3em;text-shadow:0 2px 18px #000c}
p{color:var(--muted);margin:0 auto;max-width:52ch;text-shadow:0 1px 12px #000}
nav{display:flex;flex-wrap:wrap;gap:14px;justify-content:center;align-items:center}
/* the products: the home gateway's glass dock of app tiles */
.dock{display:flex;gap:clamp(6px,1.6vw,18px);margin:0;padding:10px clamp(10px,1.6vw,18px);list-style:none;border-radius:26px;
background:#06110c85;border:1px solid #82e7bd38;box-shadow:0 18px 50px -24px #000c,inset 0 1px 0 #ffffff0f;-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
.dock a{display:grid;justify-items:center;gap:6px;min-width:clamp(68px,8vw,92px);padding:6px 8px 4px;border-radius:18px;text-decoration:none;color:#e6fff3;transition:transform .18s ease,background .18s ease}
.dock img{display:block;width:clamp(48px,5.4vw,68px);height:auto;aspect-ratio:1;filter:drop-shadow(0 8px 16px #00000073);transition:filter .18s ease}
.dock span{font:600 clamp(11px,1vw,13px)/1.2 Ubuntu,system-ui,sans-serif;white-space:nowrap}
.dock a:hover{transform:translateY(-3px);background:#82e7bd17}
.dock a:hover img{filter:drop-shadow(0 10px 18px #00000080) drop-shadow(0 0 14px #82e7bd59)}
.dock a:focus-visible{outline:2px solid var(--mint);outline-offset:2px}
/* contact: the website's outline button with the mint sheen */
.contact{display:inline-flex;align-items:center;gap:10px;min-height:52px;padding:8px 22px 8px 10px;border-radius:999px;font-size:13px;font-weight:600;line-height:1.2;color:#e6fff3;text-decoration:none;
background:#06110c85;border:1px solid #82e7bd38;box-shadow:0 18px 50px -24px #000c,inset 0 1px 0 #ffffff0f;-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);transition:transform .18s ease,background .18s ease,border-color .18s ease}
[dir=rtl] .contact{padding:8px 10px 8px 22px}
.contact svg{flex:0 0 34px;width:34px;height:34px;padding:8px;border-radius:50%;background:#82e7bd;color:#06150e}
.contact:hover{transform:translateY(-3px);background:#82e7bd17;border-color:var(--mint)}
.contact:focus-visible{outline:2px solid var(--mint);outline-offset:3px}
@media (max-width:560px){nav{flex-direction:column;gap:10px}.dock{gap:2px;padding:8px 6px;border-radius:22px}.dock a{width:min(76px,calc((100vw - 64px)/4));min-width:0;padding-inline:0}.dock img{width:min(52px,calc((100vw - 64px)/4 - 14px))}.dock span{white-space:normal;font-size:11px;text-align:center}}
.brand{position:fixed;top:16px;inset-inline-start:40px;z-index:2;display:flex;align-items:center;gap:11px;color:var(--white);text-decoration:none}
.brand img{width:31px;height:35px;display:block}
.brand-wordmark{display:flex;flex-direction:column;font:500 26px/1 Ubuntu,system-ui,sans-serif;letter-spacing:-.03em}
.brand-caption{margin-top:7px;font:400 5.2px/1 Ubuntu,system-ui,sans-serif;letter-spacing:.045em;color:#84928e}
@media (max-width:560px){.brand{top:14px;inset-inline-start:18px}}
@keyframes drift{from{transform:scale(1.02) translate3d(-.6%,0,0)}to{transform:scale(1.07) translate3d(.6%,-.8%,0)}}
@keyframes pulse{50%{opacity:.55}}
@media (prefers-reduced-motion:reduce){.scene,.glow,.dock a,.dock img,.contact{animation:none;transition:none}.dock a:hover,.contact:hover{transform:none}}
@media (max-width:560px){.scene{background-size:auto 100%}.page{padding-top:12vh}}
`

/** a complete error document for a status code and the request's language */
export function errorPage(status, locale = 'en') {
  const code = COPY[status] ? status : status >= 500 ? 500 : 404
  const lang = Object.hasOwn(CONTACT, locale) ? locale : 'en'
  const [title, message] = COPY[code][lang]
  const products = PRODUCTS.map(([id, name, page]) =>
    `<li><a href="/${lang}/${page}"><img src="/assets/products/${id}.svg" width="72" height="72" alt=""><span dir="ltr">${name}</span></a></li>`).join('')
  return `<!doctype html>
<html lang="${lang}" dir="${lang === 'fa' || lang === 'ar' ? 'rtl' : 'ltr'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#060808">
<title>${code} · ${esc(title)} | Openfund</title>
<link rel="icon" type="image/svg+xml" href="/assets/mark-mint.svg">
<link rel="stylesheet" href="/assets/fonts/dastkhat/dastkhat.css">
<style>${STYLE}</style>
<script type="module" src="/assets/error-scene.js"></script>
</head>
<body>
<div class="scene" aria-hidden="true"><canvas class="scene-live"></canvas></div><div class="glow" aria-hidden="true"></div>
<div class="focus focus-top" aria-hidden="true"></div><div class="focus focus-bottom" aria-hidden="true"></div>
<a class="brand" href="/${lang}/home" aria-label="OpenFi"><img src="/assets/mark-mint.svg" width="31" height="35" alt=""><span dir="ltr" class="brand-wordmark">OpenFi<span class="brand-caption" aria-hidden="true">A CLEARER WAY FORWARD</span></span></a>
<div class="page">
<main>
<p class="code">${code}</p>
<h1>${esc(title)}</h1>
<p>${esc(message)}</p>
</main>
<nav aria-label="${esc(ROUTES_LABEL[lang])}"><ul class="dock">${products}</ul><a class="contact" href="/${lang}/contact"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/></svg>${esc(CONTACT[lang])}</a></nav>
</div>
</body>
</html>
`
}
