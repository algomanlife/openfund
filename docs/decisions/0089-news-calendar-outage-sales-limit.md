# ADR 0089 — A calendar outage of hours does not stop challenge sales

- Status: Requested by the owner (2026-12-22: fix issue #529 and the sales
  stop). The one-day limit is the implementation proposed for that request; it
  is accepted when the owner merges it. Not released or deployed.
- Amends: [ADR 0079](0079-single-source-news-calendar.md) item 3 (the default
  of `NEWS_CALENDAR_MAX_AGE_MINUTES`). Everything else in ADR 0079 stays.

## Context

On 2026-12-22 production refused to sell Standard, One-phase and Instant
because the last Forex Factory retrieval was more than 60 minutes old
([#529](https://github.com/algomanlife/openfund/issues/529)). The provider's
answer was not logged, so the reason for the failed retrievals is not known.
Two properties of the refresh made an outage worse:

- a failed pass ran the scraper a second time at once, which repeats a refused
  request and would extend a rate limit;
- the next pass then came only after 15 minutes.

The 60-minute limit protects little. One retrieval lists the whole week, and
the trading rules never read its age: they check the proven coverage window at
trade time and stay conservative outside it.

## Decision

1. The default sales limit is 1440 minutes (one day), the largest value the
   setting already allowed. The gate stays: without a retrieval in the last day
   the news-rule plans are not sold.
2. A pass runs the scraper once. A failed pass is retried after five and a half
   minutes, until one succeeds; the regular 15-minute schedule is unchanged.
3. `GET /admin/operations/metrics` reports the feed as `newsCalendar` and raises
   `news_calendar_stale` once the last success is more than 60 minutes old,
   about 23 hours before sales would stop.
4. No trading rule, news window, plan, price or reward check changes.

## Consequences

- A revision published during an outage is unknown until the next success. That
  already applied to open accounts; now it also applies to accounts sold then.
- If an outage crosses the end of the retrieved week, a new Instant account can
  be refused trades (`news_calendar_unavailable`) until the feed returns, as on
  a weekend today.
- The provider-side reason is still open. Each failed pass is now logged with
  it (`[economic-calendar] refresh failed`), readable after the next release.
