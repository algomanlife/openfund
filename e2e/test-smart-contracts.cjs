/* Smart contracts page: the recording state is the live /chain/status answer.
 * A disabled, failing or malformed answer is never shown as "On", the state
 * changes with the answer, and all eight locales name Arbitrum Sepolia and
 * never a test network. */
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const BASE = (process.env.TEST_FRONTEND_URL || (process.env.CI ? 'http://localhost:8080' : process.exit(console.error('TEST_FRONTEND_URL is required outside CI: point it at a disposable test server, never the official app on :8080') || 2))).replace(/\/$/, '')
const LOCALES = ['en', 'fa', 'ar', 'ru', 'zh-CN', 'es', 'fr', 'de']
const FORBIDDEN = /testnet|test network|تست.?نت|شبکهٔ? آزمایشی|شبكة (?:ال)?اختبار|тестов\S* сет|测试网|red de prueba|réseau de test|testnetz/i
/* the answer production gave while the worker was off */
const status = enabled => ({ enabled, configurationProblems: [], network: 'Arbitrum Sepolia', chainId: 421614, explorerUrl: 'https://sepolia.arbiscan.io',
  contracts: { certificate: '0x' + '1'.repeat(40), ledger: '0x' + '2'.repeat(40), image: null, account: null },
  operator: null, balanceEth: null, lowBalance: null, queue: { pending: 1, confirmed: 23, failed: 0 }, lastTickAt: null })
const json = (body, code = 200) => ({ status: code, contentType: 'application/json', body: JSON.stringify(body) })

;(async () => {
  const browser = await chromium.launch()
  const show = async (locale, answer) => {
    const context = await browser.newContext({ serviceWorkers: 'block' }), page = await context.newPage(), errors = []
    page.on('pageerror', e => errors.push(String(e)))
    let calls = 0
    await page.route('**/chain/status', route => { calls++; return answer === 'abort' ? route.abort() : route.fulfill(answer) })
    await page.goto(`${BASE}/${locale}/smart-contracts`, { waitUntil: 'load' })
    const badge = page.locator('[data-recording]:not([data-recording="loading"])')
    await badge.waitFor({ timeout: 30000 })
    const result = { state: await badge.getAttribute('data-recording'), text: (await badge.innerText()).trim(),
      body: await page.locator('body').innerText(), calls }
    assert.deepEqual(errors, [], `${locale} page errors`)
    await context.close()
    return result
  }
  try {
    const off = await show('en', json(status(false)))
    assert.deepEqual([off.state, off.text], ['off', 'Recording: Off'], 'enabled:false is shown as Off')
    assert.ok(off.calls >= 1, 'the page asked /chain/status')
    const on = await show('en', json(status(true)))
    assert.deepEqual([on.state, on.text], ['on', 'Recording: On'])
    for (const [name, answer] of [['HTTP 500', json({ error: 'x' }, 500)], ['network failure', 'abort'], ['missing field', json({ network: 'Arbitrum Sepolia' })],
      ['a string is not a state', json({ ...status(false), enabled: 'false' })]]) {
      const r = await show('en', answer)
      assert.equal(r.state, 'unavailable', name); assert.doesNotMatch(r.text, /: On$/, name)
    }
    for (const locale of LOCALES) {
      const r = await show(locale, json(status(false)))
      assert.equal(r.state, 'off', locale)
      assert.match(r.body, /Arbitrum Sepolia/, locale)
      assert.doesNotMatch(r.body, FORBIDDEN, locale)
      console.log(`PASS - ${locale}: ${r.text}`)
    }
    console.log('PASS - smart contracts page follows the live recording state')
  } finally { await browser.close() }
})().catch(error => { console.error(error); process.exit(1) })
