# ADR 0085 — Public service status page

- Status: Requested by the owner (2026-12-10). Implemented on
  `agent/claude/service-status-page`. Not merged, released or deployed.
- Related: [ADR 0084](0084-soft-launch-before-commercial-launch.md) (soft
  launch), [operations: alerts](../operations/README.md#alerts-gap),
  [ADR 0086](0086-status-probe-in-a-second-region.md) (a second outside
  check, from Ohio).

## Context

The owner wants the state of every service to be public and clear: each
product and tool, the website, the API, the servers and the data services.
The page must show how much downtime there has been. Before this decision:

- the backend answered `/health`, `/ready` and `/live` for the current moment
  only;
- nothing kept a history of checks, so no uptime figure existed;
- the operations runbook listed an uptime monitor as an open gap.

The owner chose to build the page into Openfund instead of using an external
monitoring service.

## Decision

1. **One check per component per minute.** The backend process with the
   `http` role runs a monitor (`apps/backend/service-status.js`). Every
   minute it checks:
   - the website and the API, by requesting this process's own `/en/home`
     and `/live`;
   - the database;
   - the CMS (`/server/ping`);
   - Backstage (`/health`), when `STATUS_BACKSTAGE_ORIGIN` is set;
   - market data (fresh marks), Open Oracle and the trading engine;
   - the economic calendar, the payment monitor, the notification relay and
     chain records (each only while it runs in this deployment).

   It writes one row per component for that minute. A component that a
   deployment does not run is shown as "Not monitored", never as up.
2. **Products are derived.** The Prop terminal, the Perpetual terminal, Open
   Chart, challenge purchase and the website tools take the worst state of
   the components they depend on. They are stored with the same history, so
   their uptime is also recorded.
3. **The website is also checked from outside.** Backstage requests the
   backend's `/health` every minute and keeps the last 24 hours in memory.
   The backend imports those results (`GET /status/probes` on Backstage,
   with the service token the two services already share) as the
   `public-access` component. After an outage of the backend, the minutes
   it missed are filled from Backstage's own observations.
4. **No data is never uptime.** A minute without a row is shown in grey.
   - Uptime is the share of measured minutes that were operational or
     degraded.
   - Coverage (measured minutes over elapsed minutes) is published beside
     uptime for 24 hours, 7, 30 and 90 days.
   - A product with a missing dependency has no data for that minute, unless
     a dependency is down.
5. **Incidents.**
   - An incident is a run of degraded or down minutes. It ends at the next
     operational minute.
   - If a component reports nothing for 30 minutes, its incident ends at
     the last observed minute.
   - Worker-based checks are skipped during the first two minutes after a
     start, so a deploy does not record a false outage.
6. **Storage and retention.**
   - Minute rows: `service_status_samples`, kept 48 hours.
   - Daily minute counts: `service_status_daily`, kept 400 days.
   - Incidents: `service_status_incidents`.
   - A minute is counted once. A second instance during a deploy or a
     re-imported external result does not count it twice.
7. **The public view is bounded.**
   - `GET /api/status` is computed at most once every 30 seconds.
   - It carries states, latencies, bounded reason codes (for example
     `timeout` or `http_503`) and times.
   - It never carries host names, addresses or error text.
   - Per component it also carries 24 hourly minute counts and the last
     60 minutes (one state and one response time per minute), so the page
     can show the last day, a live strip and response-time statistics.
   - The page is `/:locale/status`, linked from the Resources menu
     (Company) and the footer.
8. `STATUS_MONITOR=off` turns the monitor off. The page then shows no data.

## Consequences

- The owner sets `STATUS_BACKSTAGE_ORIGIN` on the web service (in
  `render.yaml`: `https://backstage.openfi.cloud`). Without it, Backstage
  and the outside check are "Not monitored".
- The monitor is part of the backend process. If the whole Render region is
  unreachable from outside while the process runs, only the Backstage check
  sees it. An independent external monitor remains an option for later
  (operations runbook).
- The page starts empty after deployment and fills minute by minute. No
  history is invented for the time before it.
- Checks add about one small query per worker each minute, plus two local
  HTTP requests and three remote ones.
