/* Real rendered React routes and the existing terminal iframe. This test
   never intercepts calendar data: CI runs against freshly scraped PG cache. */
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const BASE = (process.env.TEST_FRONTEND_URL || 'http://127.0.0.1:8080').replace(/\/$/, '');
const locales = ['en', 'fa', 'ar', 'ru', 'zh-CN', 'es', 'fr', 'de'];
const headers = ['Actual', 'واقعی', 'الفعلي', 'Факт', '实际值', 'Actual', 'Réel', 'Ist'];
const browser = awaitBrowser();
async function awaitBrowser() { return chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}); }
(async () => {
 const instance = await browser;
 let cases = 0;
 try {
  for (const [index, locale] of locales.entries()) for (const theme of ['dark', 'light']) {
   const width = theme === 'light' ? 390 : 1440;
   const context = await instance.newContext({ viewport: { width, height: 900 }, colorScheme: theme });
   const oldProvider = [];
   context.on('request', request => { if (/tradingview\.com|tradingview-widget\.com/.test(request.url())) oldProvider.push(request.url()); });
   await context.addInitScript(({theme, locale}) => {
    localStorage.setItem('of-theme', theme); localStorage.setItem('of-theme-choice', theme); localStorage.setItem('of-language', locale);
   }, {theme, locale});
   const page = await context.newPage();
   for (const terminal of [false, true]) {
    const observation = page.waitForResponse(response => response.url().includes('/api/calendar/events?') && response.request().method() === 'GET');
    await page.goto(`${BASE}/${locale}/${terminal ? 'prop/trade' : 'news'}`, { waitUntil: 'domcontentloaded' });
    const root = terminal ? page.frameLocator('iframe.of-trading-workspace') : page;
    if (terminal) {
     await page.waitForFunction(() => !!document.querySelector('iframe.of-trading-workspace')?.contentWindow?.OpenfundTerminalInspect);
     const compact = root.locator('[data-workspace-view="news"]');
     if (await compact.isVisible()) await compact.click();
     else await root.locator('#tab-news').click();
     await root.locator('#news-panel').waitFor({ state: 'visible' });
     assert.equal(await root.locator('#tab-news').getAttribute('aria-selected'), 'true');
    }
    const response = await observation;
    assert.equal(response.status(), 200);
    const data = await response.json();
    assert.ok(['ready', 'stale'].includes(data.state));
    assert.equal(data.source.name, 'Forex Factory');
    assert.ok(data.events.length > 0, 'upstream access is required for real-data acceptance');
    await root.locator('.calendar-scroll tbody tr').first().waitFor({ timeout: 30000 });
    assert.equal(await root.locator('.calendar-scroll th').nth(4).innerText(), headers[index]);
    const first = root.locator('.calendar-scroll tbody tr').first();
    assert.ok((await first.locator('td').nth(3).innerText()).includes(data.events[0].title));
    for (const [column, field] of [[4, 'actual'], [5, 'forecast'], [6, 'previous']])
     assert.equal(await first.locator('td').nth(column).innerText(), String(data.events[0][field] ?? '—'));
    const populated = data.events.findIndex(event => ['actual', 'forecast', 'previous'].every(field => event[field] != null));
    assert.ok(populated >= 0, 'fresh real retrieval must contain a release with all three values');
    const release = root.locator('.calendar-scroll tbody tr').nth(populated);
    for (const [column, field] of [[4, 'actual'], [5, 'forecast'], [6, 'previous']])
     assert.equal(await release.locator('td').nth(column).innerText(), String(data.events[populated][field]), 'populated ' + field + ' survives actual browser rendering');
    assert.ok(await root.locator('.calendar-scroll tbody td:nth-child(4)').count() > 0, 'genuine economic events rendered');
    assert.equal(await root.locator('.calendar-metadata a').innerText(), 'Forex Factory');
    assert.match(await root.locator('.calendar-metadata a').getAttribute('href'), /^https:\/\/www\.forexfactory\.com\/calendar/);
    assert.equal(await root.locator('html').getAttribute('dir'), ['fa', 'ar'].includes(locale) ? 'rtl' : 'ltr');
    assert.equal(await root.locator('html').getAttribute('data-theme'), theme);
    assert.equal(await root.locator('iframe[src*="tradingview"],script[src*="tradingview"],a[href*="tradingview.com/news"]').count(), 0);
    if (!terminal) {
     assert.ok(await page.locator(`a[href="/${locale}/news"]`).count() > 0, 'website menu has locale-correct internal destination');
     const dimensions = await page.evaluate(() => ({ width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }));
     assert.ok(dimensions.scroll <= dimensions.width + 1, 'mobile scrolling remains inside the table');
    }
    cases++;
   }
   assert.deepEqual(oldProvider, [], 'no obsolete TradingView news traffic');
   await context.close();
  }
  console.log(`News replacement: ${cases} actual website/terminal locale-theme cases passed; calendar requests were not mocked.`);
 } finally { await instance.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
