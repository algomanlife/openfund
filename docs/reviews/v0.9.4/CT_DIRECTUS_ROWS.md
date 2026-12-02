# Task CT: Directus rows that need an Owner-approved refresh

Status: 2026-12-01, source only. Seeds never overwrite an existing Directus row,
so merging this change does not update production. A row that still holds an
unedited earlier default is shown as its current default by
`apps/web-react/src/cms/retiredCopy.ts`; a row an editor changed keeps its text
until an editor, or an approved refresh, changes it. Nothing here was run
against production, and production rows were not read.

| Collection | Rows | Change |
|---|---|---|
| `trading_rules` | `overview`, `terminology`, `configurations`, `stages`, `targets`, `daily-loss`, `maximum-loss`, `violations`, `conditions`, `fees`, `conduct`, `practices`, `support` | status `current` (the page no longer reads another value) and final paragraphs |
| FAQ hub items | `what-is-openfund`, `is-openfund-trustworthy`, `do-i-need-to-deposit`, `payout-minimum`, `referral-program`, `qualified-referral`, `how-openfund-transparent`, `capital-handling`, `risk-management-system` | answer |
| Learning lessons | `drawdown-and-high-water-mark`, `sizing-for-survival`, `funded-accounts-how-they-work`, `reading-a-rulebook`, `consistency-and-payout-conditions`, `psychology-of-loss`, `automated-systems-and-limits`, `proof-of-reserves-explained` | cycles from the catalog; demo wording removed |
| `tools` | `prop-drawdown` | one note: limits are enforced by the server |
| `faqs` (`faq_categories` hub) | keys above, matched by `slug` | see above |
| `legal_documents` | `simulated-environment`, `terms`, `privacy` | eight languages; database-role and email-provider claims removed |
| Tournament terms | the tournament terms record | wallet identity; 4 January 2027 unchanged |
| `site_guides` / steps | `terminal-basics`, step 2 body, and the subtitle files of both videos | "demo account" wording |
| `ui_messages` | the seven `public/translations.json` keys changed in this pull request | draft notice, purchase availability, simulated accounts |
| Editorial interface records | 70 new, 566 changed and 80 removed registry records (`apps/backstage/content-registry.json`; most changes are source positions) | re-run the interface seed |
| `developer_docs` | `editorial-content` | developer documentation |
| `challenge_plans` (Directus) | none changed in source; check `standard`, `one-phase`, `instant` for stale reward cycles and leverage | figures must equal `challengePlans.ts` |
| `home_content`, `faqs`, `footer_links`, `navigation_items`, `pages` | no seed change; check for editor text with the retired phrases | review only |

Not data: the landing's fixed "5×" was in `landing-body.html` and changes with
the application release. The two guide videos are recordings of the terminal;
text visible inside the frames was not re-recorded.

Conditions: an approved content operator, a database backup, and a review of the
rows before `seed_production_content.mjs --refresh` (it overwrites **every**
editor change in its collections, so a per-row edit is safer).

**OPS NEW2 (2026-12-02):** the §16 `fees` row no longer decides the published
commission. The page renders the commission statements from
`packages/openfund-commission` (the schedule the engine charges) and does not
render a row paragraph or table that states a commission, so a stale row cannot
contradict the engine. Refreshing the row (O2) is still recommended so Directus
itself holds the current text, but it is no longer a blocker for §16.

## OPS NEW1 coordination with Owner O2

The Rulebook reserves the stable `configurations` anchor for its catalog-derived
block. It excludes every `trading_rules` row with section_key configurations
from editorial rendering, regardless of its stored title or paragraphs. Refresh
the row if needed for content consistency; do not create a second configurations
key. Do not delete production rows. Other rule sections remain CMS-owned.
