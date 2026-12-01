import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'

const source = readFileSync(new URL('../public/legacy/economic-calendar.js', import.meta.url), 'utf8')
function fixture(locale = 'fa', fetcher = async () => ({ ok: false })) {
  const dom = new JSDOM('<div id="status" role="status"></div><div id="host"></div>', { runScripts: 'outside-only', url: 'https://example.test/fa/prop/trade' })
  dom.window.eval(source)
  const host = dom.window.document.getElementById('host'), status = dom.window.document.getElementById('status')
  const panel = dom.window.OpenfundCalendar.mount(host, status, { locale, fetch: fetcher, now: () => new Date('2035-03-01T00:00:00Z') })
  return { dom, host, status, panel }
}
const payload = { state: 'stale', scope: 'informational', source: { name: 'Synthetic source', url: 'https://example.test/calendar' },
  lastSuccessfulAt: '2035-03-01T00:00:00Z', coverage: { requestedRangeCovered: false },
  events: [{ startsAt: '2035-03-01T12:30:00Z', currency: 'USD', impact: 'high', title: '<img src=x onerror=alert(1)>', titleLocale: 'original', actual: '0', forecast: '2.10%', previous: '-1K' }] }
test('calendar has complete interface translations in all eight locales and accessible filters', () => {
  const f = fixture()
  const labels = f.dom.window.OpenfundCalendar.labels
  assert.equal(Object.keys(labels).length, 8)
  for (const entries of Object.values(labels)) {
    assert.deepEqual(Object.keys(entries), Object.keys(labels.en))
    assert.ok(Object.values(entries).every(v => typeof v === 'string' && v.length))
  }
  assert.equal(f.host.querySelectorAll('label').length, 4)
  assert.ok(f.host.querySelector('[role=region]').getAttribute('aria-label'))
  assert.equal(f.host.querySelector('button').type, 'submit')
  f.panel.destroy(); f.dom.window.close()
})
test('renders genuine stale observations as text, with attribution, original-title note and separate-coverage notice', async () => {
  const calls = []
  const f = fixture('fa', async (url, opts) => { calls.push([url, opts]); return { ok: true, json: async () => payload } })
  await f.panel.load()
  assert.equal(f.status.dataset.state, 'stale')
  assert.equal(f.host.querySelectorAll('tbody tr').length, 1)
  assert.equal(f.host.querySelector('img'), null)
  assert.ok(f.host.textContent.includes(payload.events[0].title))
  assert.ok(f.host.textContent.includes('عنوان اصلی'))
  assert.ok(f.host.textContent.includes('پوشش ناقص'))
  assert.equal(f.host.querySelector('tbody td:nth-child(5)').textContent, '0')
  assert.equal(f.host.querySelector('tbody td:nth-child(5)').dir, 'ltr')
  assert.equal(f.host.querySelector('a').rel, 'noopener noreferrer')
  assert.ok(calls[0][0].startsWith('/api/calendar/events?'))
  assert.equal(calls[0][1].credentials, 'omit')
  f.panel.destroy(); f.dom.window.close()
})
test('unavailable requests clear old rows and retain an operable retry without fabricated events', async () => {
  let available = true
  const f = fixture('en', async () => ({ ok: available, json: async () => payload }))
  await f.panel.load(); available = false; await f.panel.load()
  assert.equal(f.status.dataset.state, 'unavailable')
  assert.equal(f.host.querySelectorAll('tbody tr').length, 0)
  assert.equal(f.host.querySelector('button').disabled, false)
  f.panel.destroy(); f.dom.window.close()
})
test('a late response from an obsolete request cannot overwrite the selected range', async () => {
  let release, calls = 0
  const f = fixture('en', async () => {
    calls++
    if (calls === 1) await new Promise(resolve => { release = resolve })
    return { ok: true, json: async () => ({ ...payload, events: calls === 1 ? payload.events : [] }) }
  })
  const old = f.panel.load()
  await f.panel.load(); release(); await old
  assert.equal(f.host.querySelector('tbody').textContent, 'No events in this range')
  f.panel.destroy(); f.dom.window.close()
})

test('the terminal keeps no TradingView-era news strings (Forex Factory replaced that source)', () => {
  for (const file of ['../public/legacy/terminal.js', '../public/legacy/terminal-locales.js']) {
    const text = readFileSync(new URL(file, import.meta.url), 'utf8')
    assert.doesNotMatch(text, /['"]news\.(?:loading|unavailable|retry|source|localeNote)['"]\s*:/, `${file}: retired news keys`)
    assert.doesNotMatch(text, /(?:Source|Fuente|Quelle|منبع|المصدر|Источник|来源)\s*[:：]\s*TradingView/, `${file}: TradingView named as the news source`)
  }
})
