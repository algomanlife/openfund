/* Error documents (400, 401, 403, 404, 405, 410, 429, 500, 502, 503, 504) in
 * the gateway's solar-system theme: the home hero's live scene
 * (features/home/solarScene.ts, built as /assets/error-scene.js) runs on a
 * canvas behind the copy, with the black hole between the message and the
 * routes (owner request 2026-12-11). The page itself is HTML and CSS: until
 * that one same-origin script runs, or when the application build cannot be
 * served, it shows the still frame of the same scene
 * (assets/solar-scene-still.webp) with a slow CSS drift and a pulsing glow.
 * No inline script, so the strict Content-Security-Policy stays. Motion stops
 * under prefers-reduced-motion. The text is Persian on /fa and /ar addresses
 * and English elsewhere; every page links to the four products and to contact. */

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
/* the home gateway's product dock (apps/web-react/src/features/navigation/products.ts),
   then contact; Open Bot has Persian and English pages only */
const PRODUCTS = [
  ['openfund-prop', 'Openfund Prop', 'challenges'],
  ['open-chart', 'Open Chart', 'openchart'],
  ['open-trade', 'Open Trade', 'apps'],
  ['open-bot', 'Open Bot', 'open-bot', true],
]
const CONTACT = { fa: 'تماس با ما', en: 'Contact us' }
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
  const lang = locale === 'fa' || locale === 'ar' ? 'fa' : 'en'
  const [title, message] = COPY[code][lang]
  const base = locale === 'ar' ? 'fa' : locale || 'en'
  const products = PRODUCTS.map(([id, name, page, bilingual]) =>
    `<li><a href="/${esc(bilingual && base !== 'fa' ? 'en' : base)}/${page}"><img src="/assets/products/${id}.svg" width="72" height="72" alt=""><span dir="ltr">${name}</span></a></li>`).join('')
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
<script type="module" src="/assets/error-scene.js"></script>
</head>
<body>
<div class="scene" aria-hidden="true"><canvas class="scene-live"></canvas></div><div class="glow" aria-hidden="true"></div>
<div class="focus focus-top" aria-hidden="true"></div><div class="focus focus-bottom" aria-hidden="true"></div>
<a class="brand" href="/${esc(base)}/home" aria-label="OpenFi"><img src="/assets/mark-mint.svg" width="31" height="35" alt=""><span dir="ltr" class="brand-wordmark">OpenFi<span class="brand-caption" aria-hidden="true">A CLEARER WAY FORWARD</span></span></a>
<div class="page">
<main>
<p class="code">${code}</p>
<h1>${esc(title)}</h1>
<p>${esc(message)}</p>
</main>
<nav aria-label="${lang === 'fa' ? 'مسیرهای پیشنهادی' : 'Suggested routes'}"><ul class="dock">${products}</ul><a class="contact" href="/${esc(base)}/contact"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/></svg>${esc(CONTACT[lang])}</a></nav>
</div>
</body>
</html>
`
}
