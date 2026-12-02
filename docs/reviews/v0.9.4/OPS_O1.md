# OPS O1 — es, fr and de in the browser locale and responsive matrices

Main inspected: `2398736dba6f8385cbc4842b879166c5f7136c76`. The locale matrix (`e2e/test-locale-matrix.cjs`), the
responsive matrix (`e2e/test-responsive-matrix.cjs`, CI) and the responsive
navigation script covered fa, en, ar, ru and zh-CN only.

## Changes

- All three now cover **es, fr and de** as well (eight locales, LTR for the new ones).
- The locale matrix's "no English fragment" rule flagged any run of three
  Latin-script words; on es/fr/de pages that is every sentence. For those locales
  an English fragment is now a run with two or more English-only function words
  (the, and, your, with, …); the same rule applies to page titles.
- CI responsive matrix: 3 → 5 shards; release build locale shards: 5 → 8
  (the work grows by 8/5).

## Defect found and fixed

On `prop/trade` and `perpetual/trade` in de (and es, fr), already-translated text
was reported as untranslated and the visible "not yet translated" notice appeared.
A DOM pass translates text it has already translated; for ar/ru/zh-CN that text
has no Latin letters and is skipped, but German, Spanish and French translations
look like English. `translateSource` now leaves text that is already one of the
locale's translation values unchanged and unreported
(`test/i18n-already-translated.test.mjs`, fails on main). The legacy depth label
(`public/legacy/market-depth.js`) used its own es/fr wording; the es/fr
dictionary entries for "Depth denomination" now match it, as de already did.

## Results (local build served by the backend, disposable database)

| Run | Before | After |
| --- | --- | --- |
| Locale matrix es, fr, de (desktop + mobile) | 1579/1647 | es 555/555, fr 555/555, de 0 failures |
| Locale matrix fa, en, ar, ru, zh-CN (desktop) | — | 1294/1294 |
| Responsive matrix es, fr, de (10 widths, both themes, axe) | — | 7338 checks, 0 failed |

`test-responsive-navigation.cjs` (not run by CI or the release build) fails on
**fa**, the first locale, at the menu button before reaching any new locale — a
pre-existing problem, not changed here.

## Follow-up after merging main (composite strings)

After main was merged into this branch, the release locale matrix failed on
`/challenges` in es, fr and de. The legacy challenge builder joins translated
parts into one text node, for example `5% (nachlaufend)`,
`Forex 100× · Krypto 2×` and `Bewertungsgebühr: $80`. The DOM pass then sent
the whole string to `translateSource`, and the exact-match guard did not
recognise it.

The guard now also accepts a composite when every part is a known translation
or language-neutral (numbers removed, split on `· | : ; ( )`). A composite with
an English part is still reported (`test/i18n-already-translated.test.mjs`,
4 cases). Locally, es/fr/de desktop passed 780/780.
