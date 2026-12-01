# Rulebook and catalog comparison

Verified 2026-11-30 from the linked primary help articles. Original factual summaries, not copied policy wording.
Research and isolated simulation only. No active pricing, leverage, eligibility or frozen account rules were changed.

The requested objectives page returned HTTP 403. Paid undiscounted base prices are UNVERIFIED, not zero and not historical promotional prices.

| Reference model | Sizes USD | Undiscounted base price USD | Targets % | Daily loss % | Max loss % / mode | Minimum days | FX leverage |
| --- | --- | --- | --- | --- | --- | --- | --- |
| [2 Step Standard](https://help.fundingpips.com/hc/en-us/articles/34501809112081-2-Step-Standard) | 5000, 10000, 25000, 50000, 100000 | UNVERIFIED | 8 / 5 | 3 / 5 | 10 / static | 3 per phase; 0 with the 3% daily-loss variant | 100x |
| [1 Step Flex](https://help.fundingpips.com/hc/en-us/articles/34501697434385-1-Step-Flex) | 5000, 10000, 25000, 50000, 100000 | UNVERIFIED | 12 | 2 / 3 | 12 / static | 0 | 100x |
| [2 Step Pro](https://help.fundingpips.com/hc/en-us/articles/34502027344017-2-Step-Pro-Model) | 5000, 10000, 25000, 50000, 100000, 200000 | UNVERIFIED | 6 / 6 | 3 | 6 / static | 0 for current new/reset accounts; historical account terms differ | 100x |
| [2 Step Flex](https://help.fundingpips.com/hc/en-us/articles/47835196271249-2-Step-Flex) | 5000, 10000, 25000, 50000, 100000 | UNVERIFIED | 10 / 8 | 4 | 12 / static | 1 for 80% split; 3 profitable days at 0.5% for 95% variant | 100x |
| [Zero](https://help.fundingpips.com/hc/en-us/articles/34502157694865-FundingPips-Zero) | 5000, 10000, 25000, 50000, 100000, 200000 | UNVERIFIED | No evaluation | 3 | 5 / trailing; locks at starting balance after 5% profit | 7 profitable days per rolling 30 days | 50x |
| [1 Step Labs](https://help.fundingpips.com/hc/en-us/articles/53187088949777-1-Step-Labs) | UNVERIFIED full range | UNVERIFIED | 5 | 1 | 3 / end-of-day trailing; locks at starting balance | 0 | 100x |
| [Free Trial](https://help.fundingpips.com/hc/en-us/articles/45363484760209-Free-Trial) | 5000, 10000, 25000, 50000, 100000 | 0 | 8 / 5 | 5 | 10 / static for Standard variant; Pro variant uses 6% static and 3% daily | Selected parent model; Standard 3; Pro 0 in current article | Selected parent model |

## Variants and source discrepancies

- **2 Step Standard:** Weekly 60%; biweekly 80%; on-demand 100%.
- **1 Step Flex:** Biweekly 80%; on-demand 100%.
  Master crypto temporarily 1x; Master metals/indices/energies have dynamic tiers; swing/swap-free variants differ.
- **2 Step Pro:** Weekly 80%; on-demand 100%.
  Master crypto temporarily 1x; Master metals/indices/energies have dynamic tiers; swing/swap-free variants differ.
- **2 Step Flex:** Biweekly 80% or 95% variant; terms selected at purchase.
  Master crypto temporarily 1x; Master metals/indices/energies have dynamic tiers; swing/swap-free variants differ.
- **Zero:** Biweekly 95%; model-specific consistency/news restrictions.
- **1 Step Labs:** Daily 85%; 3% profit threshold; 1000 USD profit cap per request; 200 USD daily profit requirement.
  Source gives 100000 USD worked examples; complete size range not verified. Rules apply from 2026-11-19.
- **Free Trial:** No rewards or conversion to Master; 14 calendar days per phase; one active trial.
  Pro trial additionally offers 200000 USD and 6%/6% targets. Leverage follows selected parent model; no standalone rate inferred.

- Current fetched Pro article says zero minimum days; an older indexed extract said two. Historical pre-2026-08-26 account terms remain distinct.
- Current Flex article says 10%/8% and 80% variant; the explicitly labelled Legacy Rules page says 10%/6% and 85%. Do not combine generations.
- Current footer additionally links 1 Step Lite and 2 Step Lite. Their unverified terms are outside this seven-row historical mapping.
- Openfund has four active catalog entries, not seven offers. This reference adds no sellable plan and changes no snapshot.
- Openfund reference leverage is not adopted: its own Prop caps remain 50x conventional assets, 20x BTC/ETH and 15x other crypto.

## Openfund authority and cross-surface consistency

- Source catalog: apps/web-react/src/data/challengePlans.ts; backend mirror: apps/backend/plan-catalog.js. Neither imports this reference fixture.
- Rulebook and whitepaper table blocks read the shared catalog; product-rules tests compare catalog, seed and normalized engine rules.
- Account rules_snapshot is authoritative after purchase. New reference observations do not mutate historical snapshots.
- Standard, One-phase, Instant and Free Trial are existing mappings. Pro, Flex and Labs reference rows do not create Openfund offers.
- Current Openfund catalog retains news/holding conduct, inactivity and rewardCycles. Earlier dated research describing their absence is historical.
- Primary source leverage is model/phase/variant-specific. The detailed matrices remain in fundingpips-reference.json; never substitute a single marketing ratio for all assets.
- Native-language review and undiscounted paid price verification remain open. The existing product-rule and locale contracts must stay green.

Machine-readable source: [fundingpips-reference.json](fundingpips-reference.json).
Regenerate with node scripts/reviews/rulebook-reference.mjs --write; --check rejects drift.

## Field comparison against the existing catalog

All seven source observations and complete mapped catalog configurations are retained in [catalog-reference-diff.json](catalog-reference-diff.json).
DIFFERENT describes an observed difference, not authority to alter Openfund. Unverified prices stay unverified; textual variants require review.

| Reference model | Existing catalog model | Observed differences | Unverified / variant review |
| --- | --- | --- | --- |
| 2 Step Standard | standard | forexLeverage | drawdownConditions: VARIANT_REVIEW_REQUIRED, minimumDays: VARIANT_REVIEW_REQUIRED, rewards: VARIANT_REVIEW_REQUIRED, basePricesUsd: UNVERIFIED_REFERENCE |
| 1 Step Flex | one-phase | forexLeverage, evaluationLeverage.forex, evaluationLeverage.metals, evaluationLeverage.energies, evaluationLeverage.indices, evaluationLeverage.crypto | drawdownConditions: VARIANT_REVIEW_REQUIRED, minimumDays: VARIANT_REVIEW_REQUIRED, rewards: VARIANT_REVIEW_REQUIRED, leverageCaveat: VARIANT_REVIEW_REQUIRED, basePricesUsd: UNVERIFIED_REFERENCE |
| 2 Step Pro | NO CATALOG MODEL | Entire model absent; no sellable offer created | All reference fields retained for isolated review |
| 2 Step Flex | NO CATALOG MODEL | Entire model absent; no sellable offer created | All reference fields retained for isolated review |
| Zero | instant | evaluationLeverage.metals, evaluationLeverage.energies, evaluationLeverage.indices, evaluationLeverage.crypto | drawdownConditions: VARIANT_REVIEW_REQUIRED, minimumDays: VARIANT_REVIEW_REQUIRED, rewards: VARIANT_REVIEW_REQUIRED, basePricesUsd: UNVERIFIED_REFERENCE |
| 1 Step Labs | NO CATALOG MODEL | Entire model absent; no sellable offer created | All reference fields retained for isolated review |
| Free Trial | free-trial | No direct numeric difference | drawdownConditions: VARIANT_REVIEW_REQUIRED, minimumDays: VARIANT_REVIEW_REQUIRED, rewards: VARIANT_REVIEW_REQUIRED, variantCaveat: VARIANT_REVIEW_REQUIRED, forexLeverage: VARIANT_REVIEW_REQUIRED |
