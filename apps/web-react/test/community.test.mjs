import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { buildSync } from 'esbuild'

const require = createRequire(import.meta.url)
const root = new URL('../../../', import.meta.url)
const read = path => readFileSync(new URL(path, root), 'utf8')
function load(telegram = '', discord = '', instagram = '') {
  const result = buildSync({ entryPoints: [fileURLToPath(new URL('../src/features/community/TelegramCommunity.tsx', import.meta.url))], bundle: true, write: false, platform: 'node', format: 'cjs', packages: 'external', loader: { '.css': 'empty' }, jsx: 'automatic', define: {
    'import.meta.env.BASE_URL': '"/react/"',
    'import.meta.env.VITE_TELEGRAM_COMMUNITY_URL': JSON.stringify(telegram),
    'import.meta.env.VITE_DISCORD_COMMUNITY_URL': JSON.stringify(discord),
    'import.meta.env.VITE_INSTAGRAM_COMMUNITY_URL': JSON.stringify(instagram),
  } })
  const mod = { exports: {} }
  new Function('require', 'module', 'exports', result.outputFiles[0].text)(require, mod, mod.exports)
  return mod.exports
}
const { JSDOM } = require('jsdom')
function render(component, locale) {
  return new JSDOM(require('react-dom/server').renderToStaticMarkup(require('react').createElement(component, { locale }))).window.document
}

test('Telegram validator keeps named communities and invitation semantics', () => {
  const { communityUrl } = load()
  for (const url of ['https://t.me/ExampleCommunity', 'https://t.me/+ExampleInvite', 'https://t.me/joinchat/ExampleInvite']) assert.equal(communityUrl(url), url)
  for (const url of ['', 'https://telegram.org/', 'https://t.me/', 'https://t.me/share', 'https://t.me/proxy', 'https://t.me/login', 'https://t.me.evil.test/ExampleCommunity', 'https://user@t.me/ExampleCommunity', 'https://t.me/ExampleCommunity?x=1', 'https://t.me/ExampleCommunity#x', 'http://t.me/ExampleCommunity']) assert.equal(communityUrl(url), null)
})

test('Discord validator accepts only HTTPS invitations on authentic hosts', () => {
  const { discordCommunityUrl } = load()
  for (const url of ['https://discord.gg/ExampleInvite', 'https://discord.com/invite/ExampleInvite', 'https://discord.gg/Example-Invite/']) assert.equal(discordCommunityUrl(url), url)
  for (const url of ['', 'https://discord.gg/', 'https://discord.com/', 'https://discord.com/channels/123', 'https://discord.com/invite/', 'https://discord.gg.evil.test/ExampleInvite', 'https://user:pass@discord.gg/ExampleInvite', 'https://discord.gg:8443/ExampleInvite', 'http://discord.gg/ExampleInvite', 'javascript:alert(1)', 'https://discord.gg/ExampleInvite?x=1', 'https://discord.gg/ExampleInvite#x']) assert.equal(discordCommunityUrl(url), null)
})

test('the community group renders only the official Telegram action in every locale', () => {
  const mod = load()
  assert.equal(mod.OFFICIAL_TELEGRAM_URL, 'https://t.me/communitybuopenfund')
  for (const locale of ['en', 'fa', 'ar', 'ru', 'zh-CN']) {
    const doc = render(mod.default, locale)
    assert.equal(doc.querySelectorAll('[role="group"]').length, 1)
    assert.equal(doc.querySelectorAll('.community-button').length, 1)
    assert.equal(doc.querySelector('[data-provider="discord"], .discord-community'), null)
    assert.equal(doc.querySelector('[data-provider="instagram"]'), null)
    const link = doc.querySelector('a[data-provider="telegram"]')
    assert.ok(link)
    assert.equal(link.getAttribute('href'), 'https://t.me/communitybuopenfund')
    assert.equal(link.getAttribute('target'), '_blank')
    assert.equal(link.getAttribute('rel'), 'noopener noreferrer')
    assert.equal(link.querySelector('img').getAttribute('src'), '/react/assets/telegram-logo.svg')
    assert.equal(link.querySelector('img').alt, 'Telegram')
    assert.equal(link.querySelector('small'), null)
    assert.ok(link.getAttribute('aria-label').includes('Telegram'))
    assert.equal(link.getAttribute('data-locale-owned'), 'react')
    if (locale === 'fa') assert.equal(link.querySelector('.community-copy > span').textContent, 'جامعه معامله‌گران')
    if (locale === 'en') assert.equal(link.querySelector('.community-copy > span').textContent, 'Traders talk on')
  }
})

test('configured community settings can neither replace Telegram nor add Discord', () => {
  // Synthetic destinations exercise isolation, not Openfund ownership.
  for (const [telegram, discord] of [['https://t.me/ExampleCommunity', ''], ['', 'https://discord.gg/ExampleInvite'], ['https://t.me/ExampleCommunity', 'https://discord.com/invite/ExampleInvite']]) {
    const doc = render(load(telegram, discord).default, 'en')
    assert.equal(doc.querySelectorAll('.community-button').length, 1)
    assert.equal(doc.querySelectorAll('a').length, 1)
    assert.equal(doc.querySelector('a').getAttribute('href'), 'https://t.me/communitybuopenfund')
    assert.equal(doc.querySelector('.discord-community'), null)
  }
})

test('the public page lists no unreleased app downloads and ten service credits including Hyperliquid, Lighter, Render, Bitpin, Reown and Arbitrum Sepolia', () => {
  const doc = new JSDOM(read('apps/web-react/src/pages/landing-body.html')).window.document
  assert.equal(doc.querySelectorAll('#desktop, .desktop-btns').length, 0)
  assert.equal(doc.querySelectorAll('.credits-row .service-logo-slot').length, 10)
  assert.deepEqual([...doc.querySelectorAll('.credits-row > a b')].map(b => b.textContent), ['Gains', 'Vela', 'Forex Factory', 'GMX', 'Render', 'Bitpin', 'Hyperliquid', 'Lighter', 'Reown', 'Arbitrum Sepolia'])
  /* brands with separate light and dark artwork ship both; the theme shows one */
  const themed = (href, dark, light) => {
    const a = doc.querySelector(`.credits-row a[href="${href}"]`)
    assert.equal(a.querySelector('img.logo-on-dark').getAttribute('src'), dark)
    assert.equal(a.querySelector('img.logo-on-light').getAttribute('src'), light)
  }
  /* ADR 0063: the on-chain records network, official logomark (unchanged Offchain Labs SVG) */
  const arbitrum = doc.querySelector('.credits-row a[href="https://sepolia.arbiscan.io"]')
  themed('https://sepolia.arbiscan.io', 'assets/arbitrum-logo-on-dark.svg', 'assets/arbitrum-logo.svg')
  assert.equal(arbitrum.querySelector('.service-description').textContent, 'بلاکچین و دفتر توزیع‌شدهٔ ثبت اطلاعات')
  assert.equal(doc.querySelectorAll('.credits-row a[href="https://bitpin.ir"] img[src="assets/bitpin-logo.svg"]').length, 1)
  assert.equal(doc.querySelector('.credits-row a[href="https://bitpin.ir"] .service-description').textContent, 'داده‌های بازار و عمق بازار ایران')
  /* Reown (WalletConnect) wallet connection; its official AppKit logo */
  const reown = doc.querySelector('.credits-row a[href="https://reown.com"]')
  assert.equal(reown.getAttribute('rel'), 'noopener noreferrer')
  themed('https://reown.com', 'assets/reown-logo-on-dark.svg', 'assets/reown-logo-on-light.svg')
  assert.equal(reown.querySelector('.service-description').textContent, 'اتصال کیف پول')
  /* Hyperliquid restored and Lighter added (owner request, 2026-12-04): Open Oracle price sources */
  themed('https://hyperliquid.xyz', 'assets/hyperliquid-logo-on-dark.svg', 'assets/hyperliquid-logo-on-light.svg')
  themed('https://lighter.xyz', 'assets/lighter-logo-on-dark.svg', 'assets/lighter-logo-on-light.svg')
  /* Forex Factory: its own logo, not a generic calendar icon */
  assert.equal(doc.querySelectorAll('.credits-row a[href="https://www.forexfactory.com/calendar"] img[src="assets/forexfactory-logo.svg"]').length, 1)
  themed('https://github.com/LuxAlgo/Vela', 'assets/vela-logo-on-dark.svg', 'assets/vela-logo.svg')
  themed('https://render.com', 'assets/render-logo-on-dark.svg', 'assets/render-logo-on-light.svg')
  assert.equal(doc.querySelectorAll('.credits-row a[href="https://liara.ir"] img[src="assets/liara-logo.svg"]').length, 0)
})

test('owned styles remove logo recoloring and support shared reduced motion', () => {
  const community = read('apps/web-react/src/features/community/community.css')
  assert.match(community, /prefers-reduced-motion: reduce/)
  assert.match(community, /\.community-button, \.community-button img \{ transition: none/)
  assert.ok(!/filter\s*:/.test(community))
  for (const path of ['apps/web-react/public/legacy/style.css']) {
    const css = read(path).split('/* Public platform and service presentation; terminal styling stays separate. */')[1]
    assert.ok(css)
    assert.ok([...css.matchAll(/filter:\s*([^;]+);/g)].every(match => match[1].trim() === 'none'))
    assert.ok(!css.includes('google-play.png'))
  }
  assert.match(read('apps/web-react/public/assets/discord-logo.svg'), /#5865[Ff]2/)
  assert.match(read('apps/web-react/public/assets/gains-logo.svg'), /linearGradient/)
})


test('Instagram accepts only HTTPS profile destinations and never infers ownership', () => {
  const { instagramCommunityUrl } = load()
  for (const username of ['ExampleCommunity', 'example.community', 'example_1', 'x']) {
    assert.equal(instagramCommunityUrl(`https://instagram.com/${username}`), `https://instagram.com/${username}/`)
  }
  for (const value of ['', 'http://instagram.com/example/', 'https://www.instagram.com/example/', 'https://instagram.com.evil.test/example/', 'https://user@instagram.com/example/', 'https://instagram.com:8443/example/', 'https://instagram.com/', 'https://instagram.com/explore/', 'https://instagram.com/accounts/', 'https://instagram.com/p/123/', 'https://instagram.com/reels/', 'https://instagram.com/foo../', 'https://instagram.com/.foo/', 'https://instagram.com/foo./', 'https://instagram.com/foo/?x=1', 'https://instagram.com/foo/#x', 'https://instagram.com/' + 'x'.repeat(31), 'javascript:alert(1)']) assert.equal(instagramCommunityUrl(value), null, value)
  for (const locale of ['en', 'fa']) {
    // The Instagram promo button was retired: even a valid configured profile renders nothing.
    const doc = render(load('', '', 'https://instagram.com/ExampleCommunity/').default, locale)
    assert.equal(doc.querySelectorAll('a').length, 1)
    assert.equal(doc.querySelector('[data-provider="instagram"]'), null)
    assert.equal(doc.querySelectorAll('button[aria-disabled="true"]').length, 0)
  }
})

test('all footer marks and community glyphs are actual vectors without raster payloads', () => {
  for (const file of ['apps/web-react/src/pages/landing-body.html']) {
    const doc = new JSDOM(read(file)).window.document
    for (const card of doc.querySelectorAll('.credits-row > a')) {
      assert.ok(card.querySelector('.service-heading > .service-logo-slot > img'))
      assert.ok(card.querySelector('.service-heading > b'))
      assert.ok(card.querySelector(':scope > .service-description'))
      const asset = card.querySelector('img').getAttribute('src')
      const svg = read(`apps/web-react/public/${asset}`)
      assert.match(svg, /<path\b/)
      assert.ok(!/<(?:image|foreignObject)\b|data:image|base64/i.test(svg), asset)
    }
  }
  for (const provider of load().communityProviders) {
    const svg = read(`apps/web-react/public/assets/${provider.icon}`)
    assert.ok(!/<image\b|data:image|base64/i.test(svg), provider.id)
  }
  assert.equal((read('apps/web-react/public/assets/depay-logo.svg').match(/<path\b/g) || []).length, 23)
  const css = read('apps/web-react/src/features/community/community.css')
  assert.match(css, /height: 44px; min-height: 44px/)
  assert.match(css, /flex-wrap: wrap/)
  assert.match(css, /width: fit-content/)
  assert.match(css, /padding: 8px 12px/)
  assert.match(css, /width: 20px; height: 20px/)
  assert.match(css, /background: none; border: 0; border-radius: 0; padding: 0/)
  assert.equal(read('.env.example').includes('VITE_INSTAGRAM_COMMUNITY_URL='), true)
  assert.equal(read('render.yaml').includes('key: VITE_INSTAGRAM_COMMUNITY_URL'), true)
})
