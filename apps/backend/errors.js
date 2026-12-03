/* Error documents (400, 401, 403, 404, 405, 410, 429, 500, 502, 503, 504) in
 * the gateway's solar-system theme: a still frame of the home hero scene
 * (assets/solar-scene-still.webp, rendered from features/home/solarScene.ts)
 * with a slow CSS drift and a pulsing glow at the black hole. Pure HTML and CSS, no script,
 * so the page renders even when the application bundle cannot load, under
 * the strictest Content-Security-Policy. Animation stops under
 * prefers-reduced-motion. The text is Persian on /fa and /ar addresses and
 * English elsewhere; every page links back into the site. */

const COPY = {
  400: { fa: ['درخواست نامعتبر', 'این آدرس را نمی‌توانیم بخوانیم. آن را بررسی کنید یا از صفحهٔ اصلی شروع کنید.'], en: ['Bad request', 'We could not read that address. Check it, or start again from the home page.'] },
  401: { fa: ['ورود لازم است', 'برای دیدن این صفحه باید با کیف پول خود وارد شوید.'], en: ['Sign in required', 'Sign in with your wallet to see this page.'] },
  403: { fa: ['دسترسی ممکن نیست', 'این مدار برای شما بسته است. اگر فکر می‌کنید اشتباهی رخ داده، با ما تماس بگیرید.'], en: ['Access denied', 'This orbit is closed to you. If you think this is a mistake, contact us.'] },
  404: { fa: ['این صفحه در سیاه‌چاله گم شد', 'صفحه‌ای که دنبالش هستید وجود ندارد یا جابه‌جا شده است. از یکی از مسیرهای زیر ادامه دهید.'], en: ['This page fell into a black hole', 'The page you are looking for does not exist or has moved. Pick up from one of the routes below.'] },
  405: { fa: ['روش درخواست مجاز نیست', 'این آدرس این نوع درخواست را نمی‌پذیرد.'], en: ['Method not allowed', 'This address does not accept that kind of request.'] },
  410: { fa: ['این صفحه دیگر وجود ندارد', 'این محتوا برای همیشه حذف شده است.'], en: ['This page is gone', 'This content has been removed for good.'] },
  429: { fa: ['درخواست‌ها زیاد است', 'کمی صبر کنید و دوباره تلاش کنید.'], en: ['Too many requests', 'Wait a moment and try again.'] },
  500: { fa: ['خطای سرور', 'مشکلی پیش آمد. دوباره تلاش کنید؛ اگر ادامه داشت، با ما تماس بگیرید.'], en: ['Server error', 'Something went wrong on our side. Try again, and contact us if it keeps happening.'] },
  502: { fa: ['اتصال برقرار نشد', 'یکی از سرویس‌ها پاسخ نداد. چند لحظهٔ دیگر دوباره تلاش کنید.'], en: ['Bad gateway', 'One of our services did not answer. Try again in a moment.'] },
  503: { fa: ['موقتاً در دسترس نیست', 'در حال به‌روزرسانی یا نگهداری هستیم. به‌زودی برمی‌گردیم.'], en: ['Temporarily unavailable', 'We are updating or maintaining the site. Back shortly.'] },
  504: { fa: ['پاسخ دیر رسید', 'سرویس در زمان مقرر پاسخ نداد. دوباره تلاش کنید.'], en: ['Gateway timeout', 'A service did not answer in time. Try again.'] },
}
const LINKS = {
  fa: [['home', 'صفحهٔ اصلی'], ['challenges', 'چلنج‌های معاملاتی'], ['faq', 'پرسش‌های متداول'], ['contact', 'تماس با ما']],
  en: [['home', 'Home'], ['challenges', 'Trading challenges'], ['faq', 'FAQ'], ['contact', 'Contact us']],
}
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
export const ERROR_STATUSES = Object.keys(COPY).map(Number)

const STYLE = `
:root{color-scheme:dark;--bg:#020806;--mint:#82e7bd;--text:#eaf6ef;--muted:#b4c8bd;--white:#f1f3ef}
*{box-sizing:border-box}html,body{margin:0;height:100%}
body{background:#06150e;color:var(--text);font:16px/1.7 Ubuntu,'Dastkhat',system-ui,sans-serif;overflow:hidden}
[dir=rtl] body,html[dir=rtl] body{font-family:'Dastkhat',Ubuntu,system-ui,sans-serif}
.scene{position:fixed;inset:-3%;background:#06150e url(/assets/solar-scene-still.webp) 50% 55%/cover no-repeat;animation:drift 48s ease-in-out infinite alternate;will-change:transform}
.scene::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,#020806e6 0,#02080699 24%,transparent 44%,transparent 70%,#020806cc 100%)}
.glow{position:fixed;left:50%;top:55%;width:34vmin;height:34vmin;margin:-17vmin 0 0 -17vmin;border-radius:50%;pointer-events:none;
background:radial-gradient(circle,transparent 0 40%,#ffd79033 48%,#82e7bd1a 60%,transparent 70%);animation:pulse 6s ease-in-out infinite}
.page{position:relative;z-index:1;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:9vh 20px 8vh;text-align:center}
main{max-width:640px}
.code{font:700 clamp(64px,14vw,140px)/1 Ubuntu,system-ui,sans-serif;letter-spacing:-.04em;margin:0;background:linear-gradient(180deg,#fff,#82e7bd);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 0 30px #82e7bd40)}
h1{font-size:clamp(22px,4vw,34px);line-height:1.35;margin:.2em 0 .3em;text-shadow:0 2px 18px #000c}
p{color:var(--muted);margin:0 auto;max-width:52ch;text-shadow:0 1px 12px #000}
nav{display:flex;flex-wrap:wrap;gap:10px;justify-content:center}
/* the website's buttons: primary .button (light fill, 6px radius, mint sheen) and outline secondaries */
nav a{position:relative;overflow:hidden;display:inline-flex;align-items:center;min-height:44px;padding:10px 18px;border-radius:6px;font-size:13px;font-weight:600;
color:var(--text);text-decoration:none;border:1px solid #ffffff33;background:#06110cb3;backdrop-filter:blur(8px);transition:transform .4s cubic-bezier(.34,1.56,.64,1),border-color .25s,box-shadow .4s,background .25s}
nav a:first-child{color:#09100c;background:var(--white);border-color:var(--white)}
nav a::before{content:"";position:absolute;inset:0;translate:-140% 0;background:linear-gradient(105deg,transparent 35%,rgba(130,231,189,.55) 50%,transparent 65%);transition:translate .75s cubic-bezier(.16,1,.3,1);pointer-events:none}
nav a:hover,nav a:focus-visible{transform:translateY(-2px);border-color:var(--mint);box-shadow:0 16px 34px -16px #82e7bd55;outline:none}
nav a:first-child:hover{background:#fff}
nav a:hover::before{translate:140% 0}
nav a:focus-visible{outline:2px solid var(--mint);outline-offset:3px}
.brand{position:fixed;top:18px;inset-inline-start:22px;color:var(--text);text-decoration:none;font-weight:700;letter-spacing:.02em;z-index:2}
@keyframes drift{from{transform:scale(1.02) translate3d(-.6%,0,0)}to{transform:scale(1.07) translate3d(.6%,-.8%,0)}}
@keyframes pulse{50%{opacity:.55}}
@media (prefers-reduced-motion:reduce){.scene,.glow,nav a{animation:none;transition:none}}
@media (max-width:560px){.scene{background-size:auto 100%}.page{padding-top:12vh}}
`

/** a complete error document for a status code and the request's language */
export function errorPage(status, locale = 'en') {
  const code = COPY[status] ? status : status >= 500 ? 500 : 404
  const lang = locale === 'fa' || locale === 'ar' ? 'fa' : 'en'
  const [title, message] = COPY[code][lang]
  const base = locale === 'ar' ? 'fa' : locale || 'en'
  const links = LINKS[lang].map(([page, label]) => `<a href="/${esc(base)}/${page}">${esc(label)}</a>`).join('')
  return `<!doctype html>
<html lang="${lang}" dir="${lang === 'fa' ? 'rtl' : 'ltr'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#060808">
<title>${code} — ${esc(title)} | Openfund</title>
<link rel="icon" type="image/svg+xml" href="/assets/mark-mint.svg">
<link rel="stylesheet" href="/assets/fonts/dastkhat/dastkhat.css">
<style>${STYLE}</style>
</head>
<body>
<div class="scene" aria-hidden="true"></div><div class="glow" aria-hidden="true"></div>
<a class="brand" href="/${esc(base)}/home">Openfund</a>
<div class="page">
<main>
<p class="code">${code}</p>
<h1>${esc(title)}</h1>
<p>${esc(message)}</p>
</main>
<nav aria-label="${lang === 'fa' ? 'مسیرهای پیشنهادی' : 'Suggested routes'}">${links}</nav>
</div>
</body>
</html>
`
}
