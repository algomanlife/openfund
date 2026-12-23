# Forex Factory economic calendar

Forex Factory is the owner-selected provider. The actual
[ehsanrs2/forexfactory-scraper](https://github.com/ehsanrs2/forexfactory-scraper)
is pinned at `3fefefd14307df704629b4db85e23275c36c97e3` in
`third_party/forexfactory-scraper/`. No further provider selection is needed.
The calendar display is informational. The same retrieval also feeds the
trading-rule calendar ([below](#trading-rule-calendar), ADR 0074); it never sets
prices or fills.

## Real retrieval and scheduling

`apps/backend/forexfactory.js` invokes `scripts/calendar/forexfactory.py` in a
separate Python process. The runner uses the pinned scraper's actual JSON parser,
normalizer and HTML provider, with bounded ordinary HTTP transport. The provider
is fixed to Forex Factory and its public weekly export at
`https://nfs.faireconomy.media/ff_calendar_thisweek.json`.

The market-data process starts refresh at startup and every 15 minutes. Explicit
simulation test servers do not start the real background worker. First refresh
requests 30 past days and 14 upcoming days; later passes request seven past days
and 14 upcoming days. Previously collected history remains persistent. The runner
accepts explicit historical windows of up to 93 days. Shutdown stops scheduling
and aborts its child process.

`CALENDAR_SCRAPER_PYTHON` optionally selects the interpreter (default python3).
Render's reviewed build installs pinned interpreter dependencies into
`.calendar-python`; the image recipe includes Python and these dependencies.
The release payload includes runner, upstream source, GPL text and provenance.
No deployment or release was performed to introduce this source change.

```sh
python3 -m pip install --target .calendar-python -r scripts/calendar/requirements.txt
PYTHONPATH=.calendar-python python3 scripts/calendar/forexfactory.py --from 2026-11-01 --to 2026-12-14 --evidence output/forexfactory.json
```

The scheduled/manual/PR Actions workflow performs real reads and preserves
retrieval evidence, including upstream restrictions. It does not publish a
release, deploy, modify financial records or replace failures with sample events.

## Actual observations — 2026-11-30

Direct web retrieval of the public weekly JSON returned 106 real events dated
2026-11-29 through 2026-12-04, with explicit UTC offsets, Forecast and Previous.
None of those 106 entries included a populated Actual field. Both the main
calendar and a dated calendar request returned HTTP 403 Forbidden.

This verifies weekly-source availability from that access path, not execution
of the application scraper. The actual scraper workflow passed at ac2a0963 in run
[46445069656](https://github.com/algomanlife/openfund/actions/runs/46445069656)
and stored the genuine retrieval artifact. A subsequent workflow step prints
normalized counts and upstream diagnostics for direct review.
Historical HTML/Actual collection remains restricted until a legitimate request
succeeds. No alternate provider, saved sample, CAPTCHA solver, credential spoof
or fabricated observation is used.

Forex Factory defaults HTML timezone by visitor location. The adapter rejects
HTML without explicit supported IANA timezone metadata rather than silently
interpreting local times as UTC. The actual source may declare
`America/Los_Angeles`; its date-specific daylight-saving offset is preserved by
the upstream normalizer. Missing, conflicting or invalid timezone names are
refused. JSON entries require their own explicit offset. Incomplete windows stay
labelled incomplete; rule coverage comes only from the proven windows below.

## API, persistence and display

`GET /api/calendar/events?from=...&to=...&currency=USD,EUR&impact=high&locale=fa`
supports all eight locales. Ranges are bounded to 93 days and responses to 1,000
rows with a truncation flag. Coverage is half-open. Numbers retain source strings
and units; zero survives the reference normalizer's truthiness behavior.

The five-minute request cache and 15-minute schedule share one in-process
refresh. A pass runs the scraper once; a failed pass is logged with its reason
and retried after five and a half minutes. The operations metrics raise
`news_calendar_stale` when the last success is more than 60 minutes old. A two-MiB body limit, 15-second HTTP timeout and 120-second child-process
ceiling bound work. Redirects and unapproved destinations are refused. Access
denial stops the HTML provider; the independently public weekly export is not
a challenge bypass.

The additive `informational_calendar_cache` table is inaccessible to the CMS
role. Per-feed advisory transaction locks serialize writes; restart restores the
last valid snapshot. Revised observations update Actual, Forecast and Previous.
History outside incoming windows is retained for up to 365 days, capped at 10,000
events. No union completeness is invented. External IDs survive rescheduling;
a source without IDs needs later reconciliation for reschedules. Invalid or failed
snapshots cannot replace good observations.

Responses distinguish ready, stale and unavailable, exposing attribution,
retrieval diagnostics, timestamps and coverage. Initial failure returns 503.
An old generated snapshot remains stale after retrieval. The API uses the existing
distributed rate limit and no-store.

## Trading-rule calendar

Every successful refresh also writes the retrieved events to `economic_events`
and the proven window to `economic_calendar_coverage` under the source
`Forex Factory (automatic)` (`apps/backend/news-coverage.js`,
[ADR 0074](../decisions/0074-news-rule-calendar.md)). Only High impact is
restricted. The rules, the news windows and the plans are unchanged.

This retrieval is the only rule-calendar source
([ADR 0079](../decisions/0079-single-source-news-calendar.md)): there is no
operator import, and earlier operator rows are inert. The export window alone
proves coverage when the HTML week pages are refused. News-dependent plans sell
while the last automatic retrieval is within `NEWS_CALENDAR_MAX_AGE_MINUTES`
(default 1440, one day,
[ADR 0089](../decisions/0089-news-calendar-outage-sales-limit.md)); outside proven coverage the rules stay conservative (pre-trade
refusal, `news_unverified`, reward ineligibility). `npm run ops:news-coverage`
reports today's coverage and the last retrieval age.

The terminal uses existing workspace colors, light/dark themes and responsive
RTL styles. Filters and column labels have eight translations in the existing
CMS pipeline. Event translations select available localized title/description
fields and retain originals. Untranslated originals are explicitly marked.
Curated economic terminology translates all 91 distinct titles in the observed
106-event weekly export into all seven added locales, preserving proper names
and period notation. Published title overrides take priority. New unknown
titles remain explicitly original and fail the live workflow translation gate.
Source descriptions are displayed when provided; absent descriptions are never
invented. Native editorial review remains open. Provider content
uses text nodes, never executable HTML.

## Licensing and validation

Upstream Python and GPL-3.0 text remain unmodified with SHA-256 provenance. The
runner is GPL-3.0-only and runs separately, exchanging JSON. Python is not bundled
into the browser. Preserve corresponding source and interpreter dependency
licenses when distributing. Software licensing and data terms are separate.

Offline Node tests cover normalization, timestamps, identity, caching, stale
data, restrictions, translations, scheduling and subprocess boundaries.
PostgreSQL tests assert persistence, the rule calendar, its coverage and the
sales gate (`news-coverage.test.mjs`).
DOM tests cover safe rendering, filters, localization, stale/unavailable states
and obsolete responses. Python tests execute the actual reference parser on
clearly labelled synthetic fixtures; only live runs establish real retrieval.

Status: IN PROGRESS. Weekly-source availability is observed; application runtime,
historical/Actual collection, full event translation and independent device
acceptance are not yet all verified. The informational integration is not complete.


## Verified historical retrieval — 2026-12-01

A complete ordinary HTTPS runner invocation for 2026-11-01 through 2026-12-15
retrieved 614 real events: 446 past and 168 upcoming at observation, including
316 Actual, 320 Forecast and 443 Previous values. Every title passed the
seven-added-locale gate (English remains original). Weekly JSON and all eight
requested ordinary HTML pages returned 200. This supersedes the earlier access
observation without implying unrestricted future access. See the
[recorded counts and implementation hashes](../reviews/v0.9.4/forexfactory-real-retrieval.json).
The local interpreter was Python 3.14.5/dateutil 2.9; CI separately installs the
pinned dateutil 2.9.0.post0 and verifies actual PostgreSQL cache restart and terminal
DOM rendering in all eight locales. No sampled event list is a production feed.

The source includes untimed labels such as `18th-24th`, tentative and all-day
releases. They are omitted from this instant-based API rather than converted to
a guessed midnight or timezone. Coverage stays explicitly incomplete. Valid
weeks survive a later timeout or restriction; further HTML requests stop at the
first such error. Forecast/Previous and Actual are only values observed at the
source, never inferred. Missing descriptions are not invented; any descriptions
provided by the source or editorial translations remain text-only. Native
editorial review is still separate acceptance.


## Website and terminal news replacement

The website menu links to /:locale/news for every supported locale. The page
and the existing terminal News tab share the same same-origin calendar panel,
localized events, filter behavior and theme tokens. The old news provider’s
footer destination and script/frame CSP origins are removed. Historic decisions
retain their dated implementation description.

The real-source workflow builds the complete application, starts the backend
on its disposable PostgreSQL database and runs e2e/test-news-replacement.cjs.
It checks the rendered website and terminal iframe in eight locales, both
themes, desktop/mobile layouts, actual/forecast/previous values against the
real API response, attribution and absence of old news requests. No calendar
request is intercepted and no synthetic event is substituted. Source access
restrictions cause real-data acceptance to fail; they are not bypassed.
