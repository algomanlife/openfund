# ADR 0079 — Single-source news calendar and feed-health sales gate

- Status: Accepted by the owner (2026-12-03); deployed in v0.9.4 (GLOBAL, 4c54371, verified 2026-12-03).
- Amends: [ADR 0074](0074-news-rule-calendar.md) (the operator import and the
  seven-day sales horizon are superseded; identity, revisions and High-only
  restriction stay).
- Amended by: [ADR 0089](0089-news-calendar-outage-sales-limit.md) (default sales
  limit one day instead of 60 minutes).

## Context

On GLOBAL, forexfactory.com refuses the HTML week pages, while the public JSON
export keeps succeeding. ADR 0074 sold paid plans only while proven coverage
reached seven days ahead, which needs the HTML pages of the following weeks.
Every news-dependent plan (`standard`, `one-phase`, `instant`) was therefore
unavailable (`news_calendar_unavailable`). An operator import existed at
`/admin/calendar` but had no Backstage UI and no callers.

## Decision

1. The only trading-rule calendar source is the existing Forex Factory
   retrieval (`scripts/calendar/forexfactory.py` → `apps/backend/forexfactory.js`
   → `news-coverage.js`). No other provider and no manual step.
2. The operator calendar import is removed: `validateCalendarImport`,
   `calendarAdminRoutes`, `MAX_IMPORT_EVENTS`, `MAX_COVERAGE_DAYS`, the
   `/admin/calendar` mount and its 2 MB body parser. `economic_events` and
   `economic_calendar_coverage` stay; historical operator rows are kept but
   inert: `calendarCovered()` and `restrictedEvents()` read only the source
   `Forex Factory (automatic)`.
3. The seven-day sales horizon (`COVERAGE_AHEAD_DAYS`) is removed. A
   news-dependent plan sells while an automatic coverage row exists and the last
   automatic retrieval is fresh: within `NEWS_CALENDAR_MAX_AGE_MINUTES`
   (default 60; the refresh runs every 15 minutes). `salesBlockers()` keeps the
   `news_calendar_unavailable` reason and `purchases.js` is unchanged.
4. Coverage comes from every retrieved window: the export proves the span from
   its first to its last event, an HTML week page its seven days. Where a week's
   HTML was retrieved, its timed events win over export rows in that span;
   export-only tentative High entries restrict at the time the export states.
   The scraper boundary is unchanged: no challenge solving, no cookie spoofing.
5. No trading rule changes. Windows, modes (`deduct`/`prohibit`), stages,
   High-only restriction and every per-model parameter stay as catalog v5 /
   rules v4 define them. No price, percentage or plan changes.

## Weekends and quiet days

Coverage is the span of retrieved events. A retrieval whose own time lies past
the export's last event (for example Saturday) proves no window: no coverage is
written or extended, but the retrieval time is recorded on the latest automatic
row, so sales stay open while the feed answers. An empty answer records nothing:
an empty calendar is never proof. Outside coverage, enforcement stays
conservative: Instant pre-trade refusal (`news_calendar_unavailable`),
`news_unverified` in evaluation and reward ineligibility
(`news_calendar_verified`).

## Consequences

- HTML refusal no longer blocks sales; only a stopped or failing refresh does
  (within one hour). OPS N4 still alerts on a stopped calendar refresh.
- `npm run ops:news-coverage` reports today's coverage and the last retrieval
  age instead of the seven-day horizon.
- `/ready` `informationalCalendar.state` reports a healthy 15-minute refresh as
  `ready` between passes (stale after one interval plus the 5-minute TTL);
  reporting only.
- In `SIM_TEST_MODE` with a test database, the fixture writes an empty
  automatic-source coverage row and keeps its retrieval time fresh; production
  never reaches that code.
