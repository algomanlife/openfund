# ADR 0074 — Trading-rule calendar from the Forex Factory retrieval

- Status: Accepted by the owner (task NW, 2026-12-01); source only, not deployed.
- Extends: [ADR 0029](0029-reward-lifecycle-and-support-queue.md) (conduct rules).
- Amended by: [ADR 0079](0079-single-source-news-calendar.md) (2026-12-03). The
  operator import and the seven-day sales horizon below are **superseded**; the
  proven-coverage, identity, revision, withdrawal and High-only decisions stay.

## Context

The scraper filled `informational_calendar_cache`, while the news rules and the
sales gate read `economic_events` and `economic_calendar_coverage`, which only an
operator import wrote. Every paid plan was therefore unavailable
(`news_calendar_unavailable`). Owner decisions: the retrieved public data is the
rule calendar, there is no other provider or manual step, and no trading rule
changes.

## Decision

- Each successful refresh applies its retrieval to the rule tables. Only events
  the source marks High are restricted. Holidays and unknown impacts are not
  rule events.
- **Proven coverage.** The runner reports the windows it really retrieved. An
  HTML page proves the seven consecutive days its own day headers show, in the
  page's time zone, when they are the requested week and it has a timed event.
  The export states no boundaries and proves the span from its first to its last
  event. Coverage is the unbroken run of windows around the retrieval time: a
  failed, skipped, short or different week ends it. Untimed entries never extend
  it. A later failure moves the end back; the proven past is kept.
- **Untimed entries.** Where the page was retrieved only its timed events count,
  because the export gives tentative and all-day entries a clock time.
- **Identity.** The source has no event id. A retrieved event is matched to the
  stored row of the same currency and title with the nearest time, at most three
  and a half days away and inside the retrieved run, so a revised time updates
  the row and a past event is never moved by a later one (#628; until December
  2026 the id was the nth occurrence of the title in a week). An event the
  source withdrew keeps its row and stops restricting. Automatic rows have their
  own source name; operator imports are never touched. *(Superseded by ADR 0079:
  the import is removed and earlier operator rows are inert.)*
- The calendar display does not depend on this: a failure here is logged and
  claims nothing.
- The sales gate was already enforced in the order transaction
  (`planPrice` in `purchases.js`, since 2026-11-13). It is unchanged and now has
  regression tests, including a 100% coupon and an idempotency key.

## Consequences

- *(Superseded by ADR 0079: plans sell while the automatic retrieval is fresh.)*
  Paid plans are sold only while the proven window reaches seven days ahead. That
  needs the HTML pages of the next weeks: the export alone covers one week. If the
  host is refused the HTML pages, plans become unavailable again.
- When every source fails nothing is written and the last proven window remains
  until it no longer reaches seven days ahead.
- If only the export succeeds, a tentative High entry is restricted at the time
  the export states.
- Speeches have no published end: the window is measured from the start.
