# Informational economic calendar

The terminal calendar is a read-only information boundary, separate from
prices, executions, evaluation and the commercial news-rule sales gate.
An unavailable, incomplete or stale informational feed never establishes
verified trading coverage. Operator imports in `conduct.js` remain authoritative
for that separate purpose.

## Approved feed contract

Set `CALENDAR_INFORMATIONAL_URL` on the API service only after the owner has
approved the provider and the right to redistribute its data. HTTPS is required
in production. No default provider, demo feed or fabricated event is configured.
No provider credential is exposed in browser configuration. Redirects, HTML
challenges and access-denied responses are refused; there is no CAPTCHA bypass.

The endpoint must return JSON with this shape (example values are synthetic):

```json
{
  "version": 1,
  "source": {"name": "approved-provider", "url": "https://example.test/calendar"},
  "generatedAt": "2035-03-01T00:00:00Z",
  "coverage": {"from": "2035-03-01T00:00:00Z", "to": "2035-03-08T00:00:00Z", "complete": false},
  "events": [{
    "externalId": "synthetic-1",
    "startsAt": "2035-03-05T12:30:00Z",
    "currency": "USD",
    "title": "Synthetic event",
    "impact": "high",
    "actual": "0",
    "forecast": "2.10%",
    "previous": "2.00%",
    "titles": {"de": "Synthetisches Ereignis"}
  }]
}
```

All times need an explicit UTC offset. Coverage is half-open, from inclusive
to exclusive. A complete empty window is only acceptable when the provider
actually confirms completeness. Missing or ambiguous event times are refused,
not guessed. Numeric observations remain strings with their original units;
zero is preserved. Event titles remain original unless an approved translation
exists. The UI identifies untranslated originals.

`GET /api/calendar/events?from=...&to=...&currency=USD,EUR&impact=high&locale=fa`
accepts the eight application locales. Ranges are bounded to 93 days and
responses to 1,000 rows with an explicit truncation flag.

## Cache and failure behavior

The five-minute cache persists in the additive `informational_calendar_cache`
table, inaccessible to the CMS role. Updates serialize per feed with a
transaction advisory lock. A process restart restores the last valid snapshot.
Later observations refresh Actual, Forecast and Previous; duplicate identities
collapse. External IDs survive rescheduling; without an ID, a rescheduled event
has a different identity and relies on a subsequent complete window to remove
its old observation.

History outside an incoming window is retained for up to 365 days; total storage
is capped at 10,000 events per feed. The newest window alone determines declared
coverage, never an invented union of complete coverage. Older generated snapshots
are refused. Failed, malformed or oversized responses cannot replace valid data.
Fresh retrieval of an old snapshot still reports stale.

Each refresh allows two attempts at most for network/429/5xx failures, five
seconds per request and a two-MiB body ceiling. 401/403 stop immediately.
In-process callers share refresh work and a failure is cooled down for five
minutes. Replicas coordinate persistence, but can each fetch once per TTL.
Public calls have the existing distributed API rate limit.

Responses distinguish ready, stale and unavailable, include original attribution,
generation/retrieval timestamps and coverage, and always use no-store. Unconfigured
or initially unavailable feeds return 503. Provider error bodies and URLs are
not returned as errors.

## Reference inspection and licensing

Reviewed `ehsanrs2/forexfactory-scraper` at
[`3fefefd14307df704629b4db85e23275c36c97e3`](https://github.com/ehsanrs2/forexfactory-scraper/tree/3fefefd14307df704629b4db85e23275c36c97e3):
normalization, timezone/date handling, HTTP/export/HTML/saved-HTML providers,
incremental/cache/CSV routines, tests and FAQ. Its GPL-3.0 source has not been
copied, imported, vendored or added as a dependency. This implementation uses
an independently defined data contract. A separately operated scraper is an
optional producer only where access and data redistribution are permitted.
Software licensing does not confer source-data redistribution rights.

The reference's normalized UTC/date fields informed compatibility aliases.
Its truthiness-based numeric normalization can lose numeric zero, and its
detail-only incremental cache merge can miss changed observations. Regression
fixtures here explicitly preserve zero and refresh all three observation fields.
Its ordinary HTTP access can encounter verification/denial; there is no
guaranteed official provider API or reliable completeness signal.

## Validation and acceptance

Dependency-free tests cover normalization, offsets, identity, observations,
translations, filters, concurrency, restarts, stale data and access restrictions.
The disposable loopback PostgreSQL suite covers persistence and concurrent
writers and asserts that neither commercial calendar table receives data.
Both are required by backend test:all in Actions.

Live feed licensing, actual-provider completeness, operational freshness and
independent UI/device acceptance remain unverified until an approved source is
configured. These external acceptance requirements do not block implementation
or tests and do not justify weakening commercial eligibility controls.
