import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const policy = require('../electron/policy.cjs')
const O = 'https://openfi.cloud'

test('the site origin is HTTPS (HTTP only on loopback) with no path or credentials', () => {
  assert.equal(policy.siteOrigin(undefined), O)
  assert.equal(policy.siteOrigin('https://openfund.cloud/'), 'https://openfund.cloud')
  assert.equal(policy.siteOrigin('http://localhost:5180'), 'http://localhost:5180')
  for (const bad of ['http://openfi.cloud', 'https://openfi.cloud/fa', 'https://u:p@openfi.cloud', 'https://openfi.cloud/?x=1', 'file:///etc/passwd'])
    assert.throws(() => policy.siteOrigin(bad), bad)
})

test('the OS language picks the site locale', () => {
  assert.equal(policy.localeFor('fa-IR'), 'fa')
  assert.equal(policy.localeFor('zh-Hans-CN'), 'zh-CN')
  assert.equal(policy.localeFor('de_DE'), 'de')
  assert.equal(policy.localeFor('ja-JP'), 'en')
  assert.equal(policy.appUrl(O, 'fa'), 'https://openfi.cloud/fa/openchart')
  assert.equal(policy.appUrl(O, 'xx'), 'https://openfi.cloud/en/openchart')
})

test('only Open Chart pages of the site stay in the window; https links open in the browser; the rest is refused', () => {
  assert.equal(policy.route(O, 'https://openfi.cloud/fa/openchart'), 'app')
  assert.equal(policy.route(O, 'https://openfi.cloud/en/openchart/'), 'app')
  assert.equal(policy.route(O, 'https://openfi.cloud/en/home'), 'external')
  assert.equal(policy.route(O, 'https://openfi.cloud.evil.example/en/openchart'), 'external')
  assert.equal(policy.route(O, 'https://evil.example/fa/openchart'), 'external')
  assert.equal(policy.route(O, 'http://openfi.cloud/fa/openchart'), 'deny')
  assert.equal(policy.route(O, 'wc:abc@2?relay-protocol=irn'), 'external')
  for (const bad of ['file:///etc/passwd', 'javascript:alert(1)', 'smb://host/share', 'https://u:p@evil.example/', 'not a url'])
    assert.equal(policy.route(O, bad), 'deny', bad)
  assert.equal(policy.openChartLocale(O, 'https://openfi.cloud/xx/openchart'), null)
})

test('device permissions are refused', () => {
  for (const p of ['media', 'geolocation', 'notifications', 'midi', 'openExternal', 'clipboard-read', 'hid', 'serial', 'usb'])
    assert.equal(policy.allowPermission(p), false, p)
  assert.equal(policy.allowPermission('clipboard-sanitized-write'), true)
})

test('the window is sandboxed, isolated and has no Node access, preload or webviews', () => {
  const main = readFileSync(new URL('../electron/main.cjs', import.meta.url), 'utf8')
  assert.match(main, /sandbox: true, contextIsolation: true, nodeIntegration: false, webviewTag: false/)
  assert.doesNotMatch(main, /preload:/)
  assert.match(main, /setWindowOpenHandler/)
  assert.match(main, /'will-navigate', guard/)
  assert.match(main, /will-attach-webview', event => event\.preventDefault\(\)/)
  assert.match(main, /setPermissionRequestHandler/)
})

test('installers: unsigned internal builds for macOS, Windows and Linux', () => {
  const yml = readFileSync(new URL('../electron-builder.yml', import.meta.url), 'utf8')
  assert.match(yml, /appId: cloud\.openfund\.openchart/)
  assert.match(yml, /internal-unsigned/)
  assert.match(yml, /target: dmg/); assert.match(yml, /target: nsis/); assert.match(yml, /\[AppImage, deb\]/)
  assert.match(yml, /publish: null/)
})
