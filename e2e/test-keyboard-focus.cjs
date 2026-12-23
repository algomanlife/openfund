/* OPS O3: keyboard navigation and focus on the purchase and dashboard pages.
 * Tabbing through each page, every stop must be visible, named and show a
 * visible focus indicator; focus must keep moving (no trap); a dialog-style
 * menu opened from the keyboard closes with Escape and returns focus to its
 * trigger. Colour contrast and labels are also covered by axe in the
 * responsive matrix. Run against a local build:
 *   TEST_FRONTEND_URL=http://127.0.0.1:8080 node e2e/test-keyboard-focus.cjs */
const { chromium } = require('playwright')
const BASE = (process.env.TEST_FRONTEND_URL || 'http://127.0.0.1:8080').replace(/\/$/, '')
const PAGES = ['/en/checkout', '/fa/checkout', '/en/challenges', '/en/prop/dashboard', '/en/prop/purchases']
const TICKERS = ['BTC', 'ETH', 'USDT'].map((s, i) => ({ symbol: `${s}_IRT`, price: String(1000000 * (i + 1)), daily_change_price: 1.5, timestamp: 1767225600 }))
const STOPS = 200 /* upper bound; a pass ends when focus wraps to its first stop */
let failures = 0
const check = (ok, label, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'} ${label}${ok ? '' : ' — ' + detail}`) }

/* wait for the state itself, not a fixed time: a busy machine may draw the
   dialog or return focus later, and only a state that never comes is a failure */
const reached = (page, state, arg) => page.waitForFunction(state, arg, { timeout: 5000 }).then(() => true, () => false)

async function focusInfo(page) {
  return page.evaluate(() => {
    const el = document.activeElement
    if (!el || el === document.body) return null
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el)
    const name = (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') && document.getElementById(el.getAttribute('aria-labelledby'))?.textContent
      || el.getAttribute('title') || el.textContent || el.getAttribute('placeholder') || el.value || el.querySelector?.('img[alt]')?.alt || '').trim()
    const labelled = name || (el.id && document.querySelector(`label[for="${el.id}"]`)?.textContent?.trim()) || el.closest('label')?.textContent?.trim()
    const indicator = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || (cs.boxShadow && cs.boxShadow !== 'none')
    return { tag: el.tagName.toLowerCase(), key: el.outerHTML.slice(0, 80), visible: r.width > 0 && r.height > 0 && cs.visibility !== 'hidden',
      named: Boolean(labelled), indicator, inDialog: Boolean(el.closest('[role=dialog],dialog')) }
  })
}

;(async () => {
  const browser = await chromium.launch()
  for (const path of PAGES) {
    const page = await browser.newPage({ viewport: { width: 1366, height: 900 } })
    /* the Persian price strip becomes a Tab stop once prices arrive; fixed
       prices make it present (and checked) in every run */
    await page.route('https://api.bitpin.ir/**', route => route.fulfill({ status: 200, contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(TICKERS) }))
    await page.goto(BASE + path, { waitUntil: 'load' })
    await page.waitForTimeout(1500)
    const seen = new Set(), problems = []
    let first = null
    for (let i = 0; i < STOPS; i++) {
      await page.keyboard.press('Tab')
      const f = await focusInfo(page)
      if (!f) continue
      if (first === f.key && seen.size > 1) break
      first ??= f.key
      seen.add(f.key)
      if (!f.visible) problems.push(`hidden stop ${f.key}`)
      if (!f.named) problems.push(`unnamed stop ${f.key}`)
      if (!f.indicator) problems.push(`no focus indicator ${f.key}`)
    }
    /* every visible focusable element is reached (no trap, nothing skipped) */
    const reachable = await page.evaluate(() => [...document.querySelectorAll('a[href],button:not([disabled]),input:not([type=hidden]):not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')]
      .filter(e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && !e.closest('[inert],[aria-hidden="true"]')
        /* content of a closed <details> is rendered but skipped by Tab until it is opened */
        && e.checkVisibility({ contentVisibilityAuto: true, visibilityProperty: true }) })
      .map(e => e.outerHTML.slice(0, 80)))
    /* a radio group is one Tab stop (arrow keys move inside it) */
    const group = k => (k.match(/type="radio"[^>]*name="([^"]+)"|name="([^"]+)"[^>]*type="radio"/) || []).slice(1).find(Boolean)
    const seenGroups = new Set([...seen].map(group).filter(Boolean))
    const missed = reachable.filter(k => !seen.has(k) && !(group(k) && seenGroups.has(group(k))))
    check(!missed.length, `${path}: Tab reaches every visible control (${seen.size} stops)`, missed.slice(0, 4).join(' ; '))
    check(!problems.length, `${path}: every stop is visible, named and shows focus`, [...new Set(problems)].slice(0, 6).join(' ; '))
    /* the site menu: opens with Enter, closes with Escape, focus returns to the trigger */
    const menu = page.locator('.openfund-header .menu').first()
    if (await menu.count() && await menu.isVisible()) {
      await menu.focus(); await page.keyboard.press('Enter')
      const trigger = await menu.elementHandle()
      await reached(page, el => el.getAttribute('aria-expanded') === 'true', trigger)
      const opened = await menu.getAttribute('aria-expanded')
      await page.keyboard.press('Escape')
      await reached(page, el => el.getAttribute('aria-expanded') === 'false' && el === document.activeElement, trigger)
      const closed = await menu.getAttribute('aria-expanded'), back = await menu.evaluate(el => el === document.activeElement)
      check(opened === 'true' && closed === 'false' && back, `${path}: menu opens with Enter, closes with Escape, focus returns`, `opened=${opened} closed=${closed} focusBack=${back}`)
    }
    /* site search: a dialog opened from the keyboard closes with Escape and returns focus */
    const search = page.locator('.of-search-trigger').first()
    if (await search.count() && await search.isVisible()) {
      await search.focus(); await page.keyboard.press('Enter')
      const trigger = await search.elementHandle()
      const dialog = await reached(page, () => Boolean(document.querySelector('[role=dialog]:not([hidden]), dialog[open]')))
      const inside = await reached(page, () => Boolean(document.activeElement?.closest('[role=dialog],dialog')))
      await page.keyboard.press('Escape')
      await reached(page, el => el === document.activeElement && el.getAttribute('aria-expanded') === 'false', trigger)
      const back = await search.evaluate(el => el === document.activeElement)
      const expanded = await search.getAttribute('aria-expanded')
      check(dialog && inside && back, `${path}: search dialog takes focus, closes with Escape, focus returns`, `dialog=${dialog} focusInside=${inside} focusBack=${back}`)
      check(expanded === 'false', `${path}: search trigger reports aria-expanded`, `aria-expanded=${expanded}`)
    }
    await page.close()
  }
  await browser.close()
  console.log(failures ? `keyboard focus: ${failures} failure(s)` : 'keyboard focus: all checks passed')
  process.exitCode = failures ? 1 : 0
})().catch(e => { console.error(e.message); process.exit(1) })
