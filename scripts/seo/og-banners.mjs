#!/usr/bin/env node
/* Link-preview banners (Open Graph and Twitter images), one per public page
 * in Persian and English: a genuine screenshot of the page, framed in the
 * gateway's solar-system theme with the Openfund mark and the page's own H1.
 * Written to apps/web-react/public/assets/og/<route>-<fa|en>.jpg (1200x630),
 * plus logo-512.png for the Organization schema. Persian banners are used
 * for fa and ar pages, English ones for en, ru and zh-CN (site-pages.js).
 *
 *   npm run build:web && node scripts/seo/extract-pages.mjs
 *   node scripts/seo/og-banners.mjs [route …]     # all routes by default
 *
 * Captures render the static build with no backend or CMS (the pages'
 * published built-in copy); announcement bars and the price strip are hidden.
 * CHROME_PATH selects a browser binary when Playwright's own is missing.
 */
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { PUBLIC_SITE_ROUTES } from '../../apps/backend/seo.js'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')
const repo = fileURLToPath(new URL('../../', import.meta.url))
const ROOT = path.join(repo, 'react')
const OUT = path.join(repo, 'apps/web-react/public/assets/og')
const catalog = JSON.parse(fs.readFileSync(path.join(repo, 'apps/backend/seo-pages.json'), 'utf8')).pages
const only = process.argv.slice(2)
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.jpg': 'image/jpeg' }
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

let template = ''
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0])
  if (url === '/__og') { res.setHeader('content-type', 'text/html; charset=utf-8'); return res.end(template) }
  if (url.endsWith('runtime-config.js')) { res.setHeader('content-type', 'text/javascript'); return res.end('window.__OPENFUND_RUNTIME_CONFIG__={cmsUrl:"http://127.0.0.1:9"}') }
  /* resolved inside the build folder only (no ../ escapes) */
  let file = path.resolve(ROOT, `.${path.posix.normalize(`/${url}`)}`)
  if (file !== ROOT && !file.startsWith(ROOT + path.sep)) { res.statusCode = 404; return res.end() }
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    if (path.extname(url)) { res.statusCode = 404; return res.end() }
    if (!/^\/(?:fa|en|ar|ru|zh-CN|es|fr|de)\//.test(url)) { res.statusCode = 404; res.setHeader('content-type', 'application/json'); return res.end('{}') }
    file = path.join(ROOT, 'index.html')
  }
  res.setHeader('content-type', TYPES[path.extname(file)] || 'application/octet-stream')
  fs.createReadStream(file).pipe(res)
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const BASE = `http://127.0.0.1:${server.address().port}`

const banner = ({ lang, title, lead, shot }) => `<!doctype html><html lang="${lang}" dir="${lang === 'fa' ? 'rtl' : 'ltr'}"><head><meta charset="utf-8">
<link rel="stylesheet" href="/assets/fonts/dastkhat/dastkhat.css">
<style>
*{box-sizing:border-box}html,body{margin:0;width:1200px;height:630px;overflow:hidden}
body{background:radial-gradient(ellipse 90% 120% at ${lang === 'fa' ? '100%' : '0%'} 60%,#173627 0,#0b2219 34%,#06150e 62%,#020806 100%);
color:#eaf6ef;font-family:${lang === 'fa' ? "'Dastkhat',Ubuntu" : "Ubuntu,'Dastkhat'"},sans-serif;position:relative}
.stars{position:absolute;inset:0;background-image:radial-gradient(1.4px 1.4px at 8% 14%,#d6ffec80 50%,transparent 51%),radial-gradient(1px 1px at 40% 8%,#d6ffec66 50%,transparent 51%),radial-gradient(1.4px 1.4px at 58% 90%,#d6ffec66 50%,transparent 51%),radial-gradient(1px 1px at 92% 20%,#d6ffec55 50%,transparent 51%),radial-gradient(1px 1px at 22% 78%,#d6ffec55 50%,transparent 51%)}
.disc{position:absolute;${lang === 'fa' ? 'right' : 'left'}:-520px;top:210px;width:1500px;height:1500px;border-radius:50%;transform:scaleY(.22) rotate(${lang === 'fa' ? -3 : 3}deg);transform-origin:center top;
background:repeating-radial-gradient(circle,#f4deb614 0 2px,transparent 2px 16px),radial-gradient(circle,#fff0c860 0,#c9c09a26 22%,#82e7bd10 55%,transparent 70%)}
.sun{position:absolute;${lang === 'fa' ? 'right' : 'left'}:-120px;top:470px;width:170px;height:170px;border-radius:50%;background:radial-gradient(circle,#fff 0,#fff6d8 45%,#ffe3a0 70%,#ffc87800 100%);box-shadow:0 0 120px 60px #ffc87840}
.hole{position:absolute;${lang === 'fa' ? 'left' : 'right'}:70px;top:46px;width:64px;height:64px;border-radius:50%;background:#000;box-shadow:0 0 0 2px #fff6e4cc,0 0 22px 8px #ffd79055,0 0 60px 20px #82e7bd1a}
.hole::before{content:"";position:absolute;left:50%;top:50%;width:230px;height:230px;margin:-115px 0 0 -115px;border-radius:50%;transform:scaleY(.22);background:radial-gradient(circle,transparent 0 13%,#fff4da 14%,#ffc97a99 19%,#e8a06033 28%,transparent 48%)}
.copy{position:absolute;${lang === 'fa' ? 'right' : 'left'}:64px;top:64px;width:520px;display:grid;gap:18px}
.brand{display:flex;align-items:center;gap:12px;font:700 28px/1 Ubuntu,sans-serif;letter-spacing:.01em;direction:ltr;${lang === 'fa' ? 'justify-content:flex-end' : ''}}
.brand img{width:40px;height:45px}
h1{margin:22px 0 0;font-size:${title.length > 60 ? 40 : title.length > 36 ? 48 : 56}px;line-height:1.3;font-weight:700;letter-spacing:${lang === 'fa' ? 0 : '-.01em'};
background:linear-gradient(180deg,#ffffff,#c9f5df);-webkit-background-clip:text;background-clip:text;color:transparent;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}
p{margin:0;color:#a9c4b6;font-size:21px;line-height:1.65;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.domain{position:absolute;${lang === 'fa' ? 'right' : 'left'}:64px;bottom:44px;padding:9px 18px;border-radius:999px;border:1px solid #82e7bd55;background:#06110ccc;color:#82e7bd;font:600 18px/1 Ubuntu,sans-serif;direction:ltr}
.shot{position:absolute;${lang === 'fa' ? 'left' : 'right'}:-70px;top:120px;width:640px;height:400px;border-radius:16px;overflow:hidden;border:1px solid #82e7bd55;
box-shadow:0 30px 80px #000c,0 0 0 6px #82e7bd12,0 0 90px #82e7bd2a;transform:perspective(1400px) rotateY(${lang === 'fa' ? 14 : -14}deg) rotateZ(${lang === 'fa' ? 1.5 : -1.5}deg);background:#06110c}
.shot .bar{height:26px;background:#0b1712;display:flex;align-items:center;gap:7px;padding:0 12px;direction:ltr}.shot .bar i{width:9px;height:9px;border-radius:50%;background:#82e7bd55}
.shot img{display:block;width:100%;height:calc(100% - 26px);object-fit:cover;object-position:top}
</style></head><body>
<div class="stars"></div><div class="disc"></div><div class="sun"></div><div class="hole"></div>
<div class="shot"><div class="bar"><i></i><i></i><i></i></div><img src="data:image/jpeg;base64,${shot}" alt=""></div>
<div class="copy"><div class="brand"><img src="/assets/mark-mint.svg" alt="">OpenFi</div><h1>${esc(title)}</h1>${lead ? `<p>${esc(lead)}</p>` : ''}</div>
<div class="domain">openfi.cloud</div>
</body></html>`

fs.mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {})
const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, colorScheme: 'dark' })
await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort())
const routes = only.length ? only : PUBLIC_SITE_ROUTES
let written = 0
for (const route of routes) {
  for (const lang of ['fa', 'en']) {
    const text = catalog[route]?.[lang]
    if (!text) { console.warn(`no catalog text for ${lang}/${route}`); continue }
    const page = await context.newPage()
    await page.goto(`${BASE}/${lang}/${route}`, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('h1', { timeout: 15000 }).catch(() => {})
    await page.waitForFunction(() => !document.getElementById('of-boot-loader'), null, { timeout: 15000 }).catch(() => {})
    await page.addStyleTag({ content: '.of-announcement,.bitpin-ticker,.of-promo-dock,#of-boot-loader{display:none!important}' })
    await page.waitForTimeout(1600)
    const shot = (await page.screenshot({ type: 'jpeg', quality: 80 })).toString('base64')
    await page.close()
    template = banner({ lang, title: text.h1 || text.title, lead: text.description || text.lead, shot })
    const art = await context.newPage()
    await art.setViewportSize({ width: 1200, height: 630 })
    await art.goto(`${BASE}/__og`, { waitUntil: 'load' })
    await art.evaluate(() => document.fonts.ready)
    await art.screenshot({ path: path.join(OUT, `${route.replace(/\//g, '-')}-${lang}.jpg`), type: 'jpeg', quality: 78 })
    await art.close()
    written++
  }
}
/* the Organization logo (schema.org): the mark on the brand background */
template = `<!doctype html><html><body style="margin:0;width:512px;height:512px;display:grid;place-items:center;background:radial-gradient(circle,#0b2219,#020806)"><img src="/assets/mark-mint.svg" style="width:300px;height:336px" alt=""></body></html>`
const logo = await context.newPage()
await logo.setViewportSize({ width: 512, height: 512 })
await logo.goto(`${BASE}/__og`, { waitUntil: 'load' })
await logo.screenshot({ path: path.join(OUT, 'logo-512.png') })
await browser.close(); server.close()
console.log(`wrote ${written} banners and logo-512.png to ${path.relative(repo, OUT)}`)
