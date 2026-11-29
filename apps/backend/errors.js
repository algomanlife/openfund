/* Error documents (400, 401, 403, 404, 405, 410, 429, 500, 502, 503, 504) in
 * the gateway's solar-system theme: a dusty orbital disc, a few planets on
 * their orbits and a black hole at the centre. Pure HTML and CSS, no script,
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
:root{color-scheme:dark;--bg:#020806;--mint:#82e7bd;--text:#eaf6ef;--muted:#9fb8aa}
*{box-sizing:border-box}html,body{margin:0;height:100%}
body{background:radial-gradient(ellipse 120% 80% at 0% 50%,#173627 0,#0b2219 30%,#06150e 60%,var(--bg) 100%);color:var(--text);
font:16px/1.7 Ubuntu,'Dastkhat',system-ui,sans-serif;overflow:hidden;display:grid;place-items:center}
[dir=rtl] body,html[dir=rtl] body{font-family:'Dastkhat',Ubuntu,system-ui,sans-serif}
.stars{position:fixed;inset:0;background-image:radial-gradient(1px 1px at 12% 18%,#d6ffec66 50%,transparent 51%),radial-gradient(1px 1px at 72% 12%,#d6ffec55 50%,transparent 51%),radial-gradient(1.5px 1.5px at 88% 64%,#d6ffec66 50%,transparent 51%),radial-gradient(1px 1px at 30% 82%,#d6ffec44 50%,transparent 51%),radial-gradient(1px 1px at 56% 40%,#d6ffec44 50%,transparent 51%),radial-gradient(1px 1px at 8% 66%,#d6ffec55 50%,transparent 51%);pointer-events:none}
.scene{position:fixed;inset:0;display:grid;place-items:center;pointer-events:none;transform:translateY(26vh)}
.disc{position:absolute;width:min(150vw,1700px);aspect-ratio:1;border-radius:50%;transform:scaleY(.25) rotate(3deg);
background:repeating-radial-gradient(circle,#f4deb60d 0 2px,transparent 2px 14px),radial-gradient(circle,#fff0c840 0,#c9c09a1a 30%,#82e7bd0d 60%,transparent 70%)}
.orbit{position:absolute;border-radius:50%;border:1px solid #82e7bd1f;transform:scaleY(.25) rotate(3deg)}
.orbit i{position:absolute;top:50%;left:50%;width:100%;height:100%;margin:-50% 0 0 -50%;border-radius:50%;animation:spin var(--t) linear infinite}
.orbit i::after{content:"";position:absolute;top:-1.5vmin;left:50%;width:3vmin;height:3vmin;margin-left:-1.5vmin;border-radius:50%;background:var(--c);
box-shadow:inset -.8vmin -.6vmin 1.2vmin #000a,0 0 2vmin #82e7bd40;transform:scaleY(4)}
.o1{width:44vmin;height:44vmin}.o2{width:80vmin;height:80vmin}.o3{width:120vmin;height:120vmin}
.o1 i{animation-delay:-9s}.o2 i{animation-delay:-31s}.o3 i{animation-delay:-62s}
.hole{position:absolute;width:18vmin;height:18vmin;border-radius:50%;background:radial-gradient(circle,#000 0 58%,#000 60%,transparent 61%);
box-shadow:0 0 0 .4vmin #fff6e4cc,0 0 3vmin 1.2vmin #ffd79066,0 0 9vmin 3vmin #82e7bd22}
.hole::before{content:"";position:absolute;left:50%;top:50%;width:60vmin;height:60vmin;margin:-30vmin 0 0 -30vmin;border-radius:50%;
background:radial-gradient(circle,transparent 0 31%,#fff4da 32%,#ffc97a99 36%,#e8a06040 42%,#82e7bd12 50%,transparent 60%);transform:scaleY(.22) rotate(3deg);animation:pulse 6s ease-in-out infinite}
main{position:relative;z-index:1;max-width:640px;padding:0 20px;text-align:center;transform:translateY(-16vh)}
.code{font:700 clamp(64px,16vw,150px)/1 Ubuntu,system-ui,sans-serif;letter-spacing:-.04em;margin:0;background:linear-gradient(180deg,#fff,#82e7bd);-webkit-background-clip:text;background-clip:text;color:transparent;text-shadow:0 0 40px #82e7bd33}
h1{font-size:clamp(22px,4vw,34px);line-height:1.35;margin:.2em 0 .3em}
p{color:var(--muted);margin:0 auto 1.4em;max-width:52ch}
nav{display:flex;flex-wrap:wrap;gap:10px;justify-content:center}
nav a{color:var(--text);text-decoration:none;padding:10px 18px;border-radius:999px;border:1px solid #82e7bd55;background:#06110c99}
nav a:first-child{background:linear-gradient(135deg,#82e7bd,#12965d);color:#04140c;border:0;font-weight:700}
nav a:hover,nav a:focus-visible{border-color:var(--mint);outline:none}
.brand{position:fixed;top:18px;inset-inline-start:22px;color:var(--text);text-decoration:none;font-weight:700;letter-spacing:.02em;z-index:1}
@keyframes spin{to{transform:rotate(360deg)}}@keyframes pulse{50%{opacity:.75}}
@media (prefers-reduced-motion:reduce){.orbit i,.hole::before{animation:none}}
@media (max-width:560px){main{transform:translateY(-18vh)}.scene{transform:translateY(22vh)}}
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
<div class="stars" aria-hidden="true"></div>
<div class="scene" aria-hidden="true"><div class="disc"></div>
<div class="orbit o1"><i style="--t:26s;--c:radial-gradient(circle at 35% 35%,#bfe8ff,#3f8fd0 50%,#123257)"></i></div>
<div class="orbit o2"><i style="--t:48s;--c:radial-gradient(circle at 35% 35%,#fff1dc,#d9b48c 50%,#5b3d22)"></i></div>
<div class="orbit o3"><i style="--t:80s;--c:radial-gradient(circle at 35% 35%,#e6fbff,#8fd3df 50%,#24545e)"></i></div>
<div class="hole"></div></div>
<a class="brand" href="/${esc(base)}/home">Openfund</a>
<main>
<p class="code">${code}</p>
<h1>${esc(title)}</h1>
<p>${esc(message)}</p>
<nav aria-label="${lang === 'fa' ? 'مسیرهای پیشنهادی' : 'Suggested routes'}">${links}</nav>
</main>
</body>
</html>
`
}
