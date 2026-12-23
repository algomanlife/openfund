/* Community news in the terminal's market-data panel (ADR 0090). The API is
 * answered here with clearly synthetic posts: the suite never contacts X. It
 * checks that the tab appears only for covered markets, that the posts are
 * drawn in the page over the reserved space and never inside the frame, that
 * a dialog, another tab or another market takes them away, the stale, empty
 * and unavailable states, RTL, phones and small screens. */
const { chromium } = require('playwright')
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict')
const BASE = (process.env.TEST_FRONTEND_URL || (process.env.CI ? 'http://localhost:8080' : process.exit(console.error('TEST_FRONTEND_URL is required outside CI: point it at a disposable test server, never the official app on :8080') || 2))).replace(/\/$/, '')
const OUT = path.resolve(process.env.OUTPUT_DIR || path.join(__dirname, '../output/playwright/community-news'))
fs.mkdirSync(OUT, { recursive: true })
let n = 0
const ok = (name, value, info = '') => { assert.ok(value, `${name} ${info}`); n++; console.log('PASS - ' + name) }
const ago = hours => new Date(Date.now() - hours * 3_600_000).toISOString()
const post = (id, hours, text, likes) => ({ id: String(id), text, createdAt: ago(hours), edited: id === 2, url: `https://x.com/sample_${id}/status/${id}`,
  author: { name: `Sample account ${id}`, username: `sample_${id}`, url: `https://x.com/sample_${id}`, avatar: null },
  links: [{ url: 'https://t.co/sample', display: 'example.com/chart' }], metrics: { likes, reposts: 40, quotes: 2, replies: 9, views: likes * 90 } })
const POSTS = [post(1, 3, 'SAMPLE POST, not a real one. Text of a prominent post about this market, shown in full. https://t.co/sample', 1530), post(2, 26, 'SAMPLE POST, not a real one.\nA second line stays a second line.', 320),
  ...[3, 4, 5, 6].map(i => post(i, 20 + i, `SAMPLE POST ${i}, not a real one.`, 100 - i))]

;(async () => {
  const browser = await chromium.launch(), errors = []
  const open = async ({ locale, theme = 'dark', width = 1440, height = 900, reply }) => {
    const page = await browser.newPage({ viewport: { width, height }, colorScheme: theme })
    page.on('pageerror', e => errors.push(String(e)))
    await page.addInitScript(t => { try { localStorage.setItem('of-theme-choice', t); localStorage.setItem('of-theme', t) } catch {} }, theme)
    await page.route('**/api/community-news/markets', route => route.fulfill({ json: { markets: ['BTC/USD', 'ETH/USD', 'XAU/USD'] } }))
    await page.route('**/api/community-news?*', route => route.fulfill(reply?.() ?? { json: { state: 'ready', posts: POSTS, updatedAt: ago(1) } }))
    await page.goto(`${BASE}/${locale}/prop/trade`, { waitUntil: 'domcontentloaded' })
    const frame = page.frameLocator('iframe.of-trading-workspace')
    await frame.locator('#cur-pair').waitFor({ state: 'attached', timeout: 30000 })
    /* with a market feed the terminal selects its own first market; let it finish */
    await frame.locator('#cur-pair').filter({ hasText: '/' }).waitFor({ timeout: 6000 }).catch(() => {})
    return { page, frame, tab: frame.locator('#book-tab-community'), panel: page.locator('.of-community') }
  }
  /* the selected market is what #cur-pair shows; the suite needs no market feed */
  const select = (frame, market) => frame.locator('#cur-pair').evaluate((el, m) => { el.textContent = m }, market)
  try {
    await Promise.all([['en', 'ltr', 'dark'], ['fa', 'rtl', 'light']].map(async ([locale, dir, theme]) => {
      const { page, frame, tab, panel } = await open({ locale, theme })
      await select(frame, 'XAU/USD'); await tab.waitFor()
      ok(`${locale}: a covered market offers the tab; no posts before it is chosen`, await panel.count() === 0)
      const bar = await frame.locator('.book-panel .panel-tabs').evaluate(el => ({ over: el.scrollWidth - el.clientWidth, tabs: el.querySelectorAll('button').length }))
      ok(`${locale}: the three tabs fit the panel`, bar.over <= 0 && bar.tabs === 3, JSON.stringify(bar))
      await tab.click(); await panel.locator('article').first().waitFor()
      const slot = await frame.locator('#community-view').boundingBox(), box = await panel.boundingBox()
      ok(`${locale}: the panel covers its reserved space exactly`, ['x', 'y', 'width', 'height'].every(k => Math.abs(slot[k] - box[k]) < 1), JSON.stringify([slot, box]))
      ok(`${locale}: no post is inside the frame (X terms)`, await frame.locator('#community-view > *').count() === 0 && !(await frame.locator('body').innerText()).includes('SAMPLE POST'))
      const view = await panel.evaluate(el => ({ dir: getComputedStyle(el).direction, articles: el.querySelectorAll('article').length, text: el.querySelector('.of-community-text').textContent,
        over: Math.max(...[...el.querySelectorAll('*')].map(x => x.scrollWidth - x.clientWidth).filter((_, i, a) => a.length)), small: [...el.querySelectorAll('*')].filter(x => x.childNodes.length && parseFloat(getComputedStyle(x).fontSize) < 11).length,
        list: (x => x.scrollWidth - x.clientWidth)(el.querySelector('.of-community-list')),
        links: [...el.querySelectorAll('a')].map(a => [a.href, a.target, a.rel]), logo: !!el.querySelector('header a[href^="https://x.com"] svg'), note: el.querySelector('.of-community-note').textContent }))
      ok(`${locale}: reading direction, full text and every post`, view.dir === dir && view.articles === POSTS.length && view.text === POSTS[0].text.replace('https://t.co/sample', 'example.com/chart'), JSON.stringify(view))
      ok(`${locale}: no sideways scrolling and no text under 11px`, view.list <= 0 && view.small === 0, JSON.stringify([view.list, view.small]))
      ok(`${locale}: X logo, author, permalink and text links open X safely`, view.logo && view.links.some(l => l[0] === POSTS[0].url) && view.links.some(l => l[0] === 'https://x.com/sample_1') && view.links.every(l => l[1] === '_blank' && /noopener/.test(l[2])))
      ok(`${locale}: says the posts are third-party views`, view.note.length > 20)
      await page.screenshot({ path: path.join(OUT, `community-${locale}-1440.png`) })
      await frame.locator('body').evaluate(() => document.getElementById('settings-dialog').showModal())
      await panel.waitFor({ state: 'detached' })
      ok(`${locale}: a workspace dialog is never covered`, true)
      await frame.locator('body').evaluate(() => document.getElementById('settings-dialog').close())
      await panel.waitFor()
      await frame.locator('[data-book-tab="trades"]').click(); await panel.waitFor({ state: 'detached' })
      ok(`${locale}: another tab removes the posts`, await frame.locator('#trades-view').isVisible())
      await tab.click(); await panel.waitFor()
      await select(frame, 'SOL/USD'); await panel.waitFor({ state: 'detached' }); await tab.waitFor({ state: 'hidden' })
      ok(`${locale}: a market without community news returns to the book`, await frame.locator('#book-view').isVisible())
      await page.close()
    }))
    await Promise.all([
      ['stale posts say so', { json: { state: 'stale', posts: POSTS, updatedAt: ago(5) } }, p => p.locator('.of-community-stale time')],
      ['no posts is said plainly', { json: { state: 'ready', posts: [], updatedAt: ago(0) } }, p => p.locator('.of-community-state')],
      ['a failure offers another try', { status: 503, json: { state: 'unavailable', posts: [], updatedAt: null } }, p => p.locator('.of-community-state button')],
    ].map(async ([name, first, find]) => {
      let answer = first
      const { page, frame, tab, panel } = await open({ locale: 'en', reply: () => answer })
      await select(frame, 'XAU/USD'); await tab.click(); await find(panel).waitFor()
      ok(name, true)
      if (first.status) { answer = null; await find(panel).click(); await panel.locator('article').first().waitFor(); ok('trying again shows the posts', true) }
      await page.close()
    }))
    await Promise.all([['fa', 390, 844], ['de', 768, 1024], ['ru', 1024, 768]].map(async ([locale, width, height]) => {
      const { page, frame, tab, panel } = await open({ locale, width, height })
      await select(frame, 'XAU/USD')
      const views = frame.locator('button[data-workspace-view="book"]')
      if (await views.isVisible()) await views.click()
      await tab.click(); await panel.locator('article').first().waitFor()
      const slot = await frame.locator('#community-view').boundingBox(), box = await panel.boundingBox()
      ok(`${locale} ${width}px: the panel fits its space`, Math.abs(slot.x - box.x) < 1 && Math.abs(slot.width - box.width) < 1 && box.x >= 0 && box.x + box.width <= width + 1, JSON.stringify([slot, box]))
      ok(`${locale} ${width}px: the page does not scroll sideways`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await page.screenshot({ path: path.join(OUT, `community-${locale}-${width}.png`) })
      if (await views.isVisible()) { await frame.locator('button[data-workspace-view="chart"]').click(); await panel.waitFor({ state: 'detached' }); ok(`${locale} ${width}px: the chart view removes the posts`, true) }
      await page.close()
    }))
    ok('no page error', errors.length === 0, errors.join('\n'))
    console.log(`${n} checks passed`)
  } finally { await browser.close() }
})().catch(e => { console.error(e); process.exit(1) })
