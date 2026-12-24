/* ADR 0065: Openfund runs no KYC. Every user-facing string in the sources
 * (pages, Directus seeds, terminal copy) that mentions KYC, identity documents
 * or identity checks, in English or Persian, must deny them. A page that asks
 * for an identity document, or promises an identity check before a payout,
 * contradicts the Terms of Use and fails here. Retired defaults (retiredCopy.ts)
 * and the generated dictionaries are excluded: they are replaced on display. */
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const root = fileURLToPath(new URL('..', import.meta.url))
const files = dir => readdirSync(dir).flatMap(name => {
  const p = join(dir, name)
  if (statSync(p).isDirectory()) return name === 'content' && dir.endsWith('i18n') ? [] : files(p)
  return /\.(tsx?|js)$/.test(name) && !p.endsWith('retiredCopy.ts') ? [p] : []
})
const sources = [...files(join(root, 'src')), ...files(join(root, 'public/legacy'))]

const MENTION = /\bKYC\b|identity[- ](?:document|verification|check)|verify (?:your )?identity|verification of identity|احراز هویت|مدرک هویت|مدارک هویت|بررسی هویت/i
/* The Persian word for identity verification is also the usual word for
   signing in (authentication); that sense is not KYC. It is recognised by the
   wallet sign-in words around it, or, for the whitepaper's stack table, by
   its English counterpart "Authentication". */
const WALLET_SIGN_IN = /احراز هویت(?: با| در)? (?:«ورود با اتریوم»|کیف پول|امضا)|^احراز هویت، اجرای شبیه‌سازی‌شده/
const DENIAL = /\bno KYC\b|not run KYC|runs no KYC|no identity|never asks|never requested|not (?:an? )?identity[- ]document|does not (?:ask|collect|run)|Do I need identity verification\?|identity verification \(KYC\)$|بدون (?:احراز هویت|مدرک هویت)|احراز هویت(?: \(KYC\)| KYC)? (?:ندارد|انجام نمی‌دهد)|نمی‌خواهد|نمی‌خواهیم|آیا احراز هویت لازم است|درخواست نمی‌شود|نیست/i

test('every mention of KYC or identity checks in user-facing copy denies them', () => {
  const offenders = []
  for (const file of sources) {
    const text = readFileSync(file, 'utf8')
    for (const [literal] of text.matchAll(/'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`|"(?:[^"\\\n]|\\.)*"/g)) {
      const s = literal.slice(1, -1)
      if (s.length < 8 || !MENTION.test(s) || /^[\w./-]+$/.test(s)) continue
      if (!DENIAL.test(s) && !WALLET_SIGN_IN.test(s)) offenders.push(`${relative(root, file)}: ${s.slice(0, 160)}`)
    }
  }
  assert.deepEqual(offenders, [])
})

test('the rule catches an identity requirement (self-check)', () => {
  for (const bad of ['An identity document whose name matches the firm’s documents (KYC)', 'Cash prizes are paid after winner identity checks (KYC).', 'جوایز پس از احراز هویت پرداخت می‌شوند.', 'Where verification of identity is required before a reward is paid, we will ask for it.'])
    assert.ok(MENTION.test(bad) && !DENIAL.test(bad), bad)
})
