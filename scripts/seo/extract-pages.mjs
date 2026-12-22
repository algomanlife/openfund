#!/usr/bin/env node
/* Builds the server-side SEO page catalog from the real rendered pages.
 *
 * Serves a static `react/` build (no backend, no CMS: every page renders its
 * built-in published copy), opens each public route in each locale in a
 * headless browser and records what the page itself shows: the document
 * title, the meta description, the single H1 and the lead paragraph. The
 * result, apps/backend/seo-pages.json, is what the server writes into the
 * HTML before any JavaScript runs (titles, descriptions, Open Graph, the
 * pre-rendered main text). It also prints an audit: pages with no or several
 * H1s, images without alt text, internal links that point nowhere, and the
 * slowest pages.
 *
 *   npm run build:web
 *   node scripts/seo/extract-pages.mjs            # writes the catalog
 *   node scripts/seo/extract-pages.mjs --audit    # prints the audit only
 *
 * CHROME_PATH selects a browser binary when Playwright's own is missing.
 */
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { PUBLIC_SITE_ROUTES, SITE_LOCALES, localesFor } from '../../apps/backend/seo.js'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')
const repo = fileURLToPath(new URL('../../', import.meta.url))
const ROOT = path.join(repo, 'react')
const OUT = path.join(repo, 'apps/backend/seo-pages.json')
const AUDIT_ONLY = process.argv.includes('--audit')
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.mp3': 'audio/mpeg' }

if (!fs.existsSync(path.join(ROOT, 'index.html'))) { console.error('react/index.html missing: run npm run build:web first'); process.exit(1) }

const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0])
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

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {})
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: 'dark' })
await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort())

const clean = s => String(s || '').replace(/\s+/g, ' ').trim()
const catalog = {}, audit = []
for (const route of PUBLIC_SITE_ROUTES) {
  for (const locale of localesFor(route)) {
    const page = await context.newPage()
    const started = Date.now()
    await page.goto(`${BASE}/${locale}/${route}`, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('h1', { timeout: 15000 }).catch(() => {})
    await page.waitForTimeout(700)
    const info = await page.evaluate(() => {
      const main = document.querySelector('main') || document.body
      const h1s = [...document.querySelectorAll('main h1, h1')].filter((h, i, all) => all.indexOf(h) === i).filter(h => h.offsetParent !== null || getComputedStyle(h).position === 'fixed')
      /* textContent ignores <br>, which would join the words around it */
      const text = el => { const copy = el.cloneNode(true); copy.querySelectorAll('br').forEach(br => br.replaceWith(' ')); return copy.textContent }
      const lead = [...main.querySelectorAll('p')].map(p => text(p).replace(/\s+/g, ' ').trim()).find(t => t.length >= 50) || ''
      const imgs = [...document.images].filter(i => !i.hasAttribute('alt')).map(i => i.getAttribute('src'))
      const links = [...document.querySelectorAll('a[href^="/"]')].map(a => ({ href: a.getAttribute('href').split('#')[0].split('?')[0], text: a.textContent.replace(/\s+/g, ' ').trim() || a.getAttribute('aria-label') || '' }))
      const headings = [...main.querySelectorAll('h1,h2,h3,h4')].map(h => +h.tagName[1])
      let skipped = 0
      for (let i = 1; i < headings.length; i++) if (headings[i] - headings[i - 1] > 1) skipped++
      return {
        title: document.title, description: document.querySelector('meta[name="description"]')?.content || '',
        h1: h1s.map(h => h.innerText.replace(/\s+/g, ' ').trim()), lead, imgsNoAlt: imgs, links, skipped,
        lang: document.documentElement.lang, dir: document.documentElement.dir,
      }
    })
    const ms = Date.now() - started
    catalog[route] ??= {}
    catalog[route][locale] = { title: clean(info.title), description: clean(info.description), h1: clean(info.h1[0] || ''), lead: clean(info.lead).slice(0, 600) }
    audit.push({ route, locale, ms, h1Count: info.h1.length, imgsNoAlt: info.imgsNoAlt, skipped: info.skipped, links: info.links })
    await page.close()
  }
}
await browser.close(); server.close()

/* internal links that resolve to no known page */
const known = new Set(Object.entries(catalog).flatMap(([route, byLocale]) => Object.keys(byLocale).map(l => `/${l}/${route}`)))
const dynamic = /^\/(?:fa|en|ar|ru|zh-CN|es|fr|de)\/(?:prop|perpetual|checkout|tools\/|learn\/|faq\/q\/|governance\/|tournament(?:\/terms)?$|trading-objectives$|labs$|migrate$|search$|certificate-verification$|ref\/|operations\/)/
const broken = new Map(), inbound = new Map()
for (const a of audit) for (const l of a.links) {
  inbound.set(l.href, (inbound.get(l.href) || 0) + 1)
  if (!known.has(l.href) && !dynamic.test(l.href) && l.href !== '/') broken.set(l.href, `${a.locale}/${a.route}`)
}
console.log(`pages: ${audit.length}`)
console.log('H1 problems:', audit.filter(a => a.h1Count !== 1).map(a => `${a.locale}/${a.route}=${a.h1Count}`).join(' ') || 'none')
console.log('skipped heading levels:', audit.filter(a => a.skipped).map(a => `${a.locale}/${a.route}`).join(' ') || 'none')
console.log('images without alt:', [...new Set(audit.flatMap(a => a.imgsNoAlt))].join(' ') || 'none')
console.log('links to unknown pages:', [...broken].map(([h, from]) => `${h} (from ${from})`).join(' ') || 'none')
console.log('pages nobody links to:', [...known].filter(k => !inbound.get(k)).join(' ') || 'none')
console.log('empty anchor text:', [...new Set(audit.flatMap(a => a.links.filter(l => !l.text).map(l => l.href)))].join(' ') || 'none')
console.log('slowest:', audit.slice().sort((a, b) => b.ms - a.ms).slice(0, 25).map(a => `${a.locale}/${a.route} ${a.ms}ms`).join(', '))
console.log('missing title/description/h1:', Object.entries(catalog).flatMap(([r, b]) => Object.entries(b).filter(([, v]) => !v.description || !v.h1 || /^Openfund$/.test(v.title)).map(([l, v]) => `${l}/${r}[${!v.description ? 'desc ' : ''}${!v.h1 ? 'h1 ' : ''}${/^Openfund$/.test(v.title) ? 'title' : ''}]`)).join(' ') || 'none')
if (!AUDIT_ONLY) {
  fs.writeFileSync(OUT, JSON.stringify({ $comment: 'Generated by scripts/seo/extract-pages.mjs from the rendered pages; do not edit by hand. The server writes these into the HTML before JavaScript runs.', locales: SITE_LOCALES, pages: catalog }, null, 2) + '\n')
  console.log(`wrote ${path.relative(repo, OUT)}`)
}
