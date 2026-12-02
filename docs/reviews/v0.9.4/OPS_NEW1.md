# OPS NEW1: one configurations block

Inspected main `e397b35b5377b2075b31bee2984e41a08c205381` before starting.
Not already implemented: Rulebook maps every CMS trading_rules row, including
configurations, then unconditionally appends its catalog under the same anchor.
That produces both stale editorial figures and duplicate DOM IDs / TOC targets.

The catalog owns this stable anchor. Editorial rows with that key are excluded
before rendering; the single catalog receives its actual ordinal and the section
count includes it. All other content stays CMS-owned. No price, rule, leverage,
withdrawal term, production record or resource is changed.

## Guard and results

The real Rulebook and CMS parser render fixtures with two configurations rows
and an unrelated overview in all eight locales. Assertions cover a single section,
a single heading, one desktop and mobile TOC entry, absent stale text, retained
overview, unique anchors and keyboard focus at the catalog after TOC navigation.
The component suite runs automatically through the existing components glob.

`node --test --test-timeout=20000 test/components-rulebook.test.mjs` in apps/web-react:
8/8 passed, exit 0, no skips. Remaining exact commands/results are in the PR.

A browser launch in this sandbox fails with Target page, context or browser has
been closed. No genuine browser screenshot or production visual acceptance is
claimed. Existing responsive/browser CI checks are retained unchanged.

## Owner handoff and rollback

Touches Owner O2 only. The CT_DIRECTUS_ROWS.md refresh plan names the reserved
stable key; refreshing or retaining that row cannot recreate the duplicate.
No production row is removed or refreshed here. An operator should inspect the
published Rulebook after their separately executed CMS refresh and confirm one
configurations anchor and catalog-derived reward cycles. Revert this PR to roll
back; no migration or snapshot rewrite.
