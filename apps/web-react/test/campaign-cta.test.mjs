/* Sales-campaign landing (/fa/campaign, /en/campaign) and the two landing
   CTAs into the one shared checkout. */
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { sanitizeUtm, checkoutHref } from '../src/features/campaign/campaignTracking.ts'

const read = f => readFileSync(new URL(f, import.meta.url), 'utf8')
/* code only: block and line comments removed (explanatory comments may name what the code avoids) */
const code = src => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
const page = read('../src/features/campaign/Campaign.tsx')
const home = read('../src/features/home/Home.tsx')
const wallet = read('../src/wallet/ChallengeWalletPanel.tsx')

/* Route, direction, sections in order, the onboarding steps, every purchase
   call to action into the shared checkout, catalog prices and the risk
   statements are checked by rendering the page: components-campaign.test.mjs
   (ADR 0068, TD-04). The checks below are source policies. */
test('campaign route: one React route, no legacy /react/ copy', () => {
  assert.doesNotMatch(code(read('../src/main.tsx')), /'\/react\/[^']*campaign/)
})

test('campaign content: no hard-coded price and no profit promises in the source', () => {
  assert.doesNotMatch(page, /\$\d{2,}|\d+ دلار'/)                     /* no hard-coded price */
  assert.doesNotMatch(code(page).replace(/Profits are not guaranteed/g, ''), /guarantee(d)? (profit|return|payout)|risk[- ]free|success rate|win rate|تضمین سود|بدون ریسک/i)
  /* genuine screenshots referenced by the page exist and are listed in the screenshot manifest */
  const manifest = read('../../../docs/assets/screenshots/manifest.json')
  for (const f of [...new Set([...page.matchAll(/IMG\(`([a-z]+)-\$\{lang\}\.jpg`\)/g)].map(m => m[1]))].flatMap(n => [`${n}-fa.jpg`, `${n}-en.jpg`])) {
    assert.ok(existsSync(new URL(`../public/assets/campaign/${f}`, import.meta.url)), f)
    assert.ok(manifest.includes(`campaign/${f}`), `${f} has no provenance entry`)
  }
})

test('campaign SEO: indexable fa/en page with a share card', () => {
  const seo = read('../src/features/loading/seoHead.ts')
  assert.match(seo, /\|campaign\|/)
  assert.match(seo, /\(\?:whitepaper\|campaign\|open-bot\)/)
  assert.match(page, /og:image/)
  assert.match(page, /twitter:card/)
  /* the title comes from the one registry (docs/website/PAGE_TITLES.md) */
  assert.match(read('../src/titles/pageNames.ts'), /\n  campaign: \{\n    en: 'Openfund Prop Challenges/)
  assert.match(page, /description=\{t\(/)
})

test('campaign attribution keeps only safe utm_* values and never personal data', () => {
  assert.deepEqual(sanitizeUtm({ utm_source: 'telegram', utm_medium: 'post', utm_campaign: 'nov-2026', email: 'a@b.c', wallet: '0xabc', utm_term: 'x y<script>' }),
    { utm_source: 'telegram', utm_medium: 'post', utm_campaign: 'nov-2026' })
  assert.equal(checkoutHref('fa', { utm_source: 'x' }, 'standard', 10000), '/fa/checkout?plan=standard&size=10000&utm_source=x')
  assert.equal(checkoutHref('en', {}), '/en/checkout')
  const tracking = read('../src/features/campaign/campaignTracking.ts')
  assert.doesNotMatch(code(tracking), /walletAddress|email|orderId|fetch\(/)
})

test('landing CTA 1: the gateway presents the four products; the shared checkout route stays one constant', () => {
  /* owner request 2026-12-08: the three gateway buttons gave way to the product tiles */
  /* the retired buttons are gated in docs/development/RETIRED.json (home-gateway-actions) */
  assert.match(home, /OPENFUND_PRODUCTS\.map\(product =>/)
  assert.match(home, /data-cta=\{`home-product-\$\{product\.id\}`\}/)
  assert.match(home, /export const CHECKOUT_HREF = \(locale: string\) => `\/\$\{locale\}\/checkout`/)
})

test('landing CTA 2: the connected-wallet card adds "Buy Challenge" under "Ready to choose a challenge"', () => {
  const ready = wallet.indexOf("t('آماده انتخاب چالش', 'Ready to choose a challenge')")
  const buy = wallet.indexOf("t('خرید چالش', 'Buy Challenge')")
  assert.ok(ready > 0 && buy > ready)
  /* client-side navigation: the wallet connection and the signed-in session are kept */
  assert.match(wallet, /<Link className="uk-button uk-button-primary button wallet-buy" to=\{`\/\$\{locale\}\/checkout`\}/)
  assert.doesNotMatch(wallet.slice(buy - 300, buy), /signIn|openConnect/)
})
