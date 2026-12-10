# ADR 0086 — Outside status check from a second region (Ohio)

- Status: Requested by the owner (2026-12-10). Implemented on
  `agent/claude/status-probe`. Not merged, released or deployed.
- Related: [ADR 0085](0085-public-service-status-page.md) (public service
  status page).

## Context

ADR 0085 checks every component from the Openfund backend and the public
website from Backstage. All of these run in Render's Frankfurt region:

- when the whole region or the backend is down, no check runs and those
  minutes have no data, so an outage would not show as downtime;
- Backstage's outside check helps only while Backstage itself is up, and it
  shares the region with the backend.

The owner asked for a very light service, separate from the Openfund server,
that checks the status from somewhere else. Render has no New York region; the
owner chose Ohio ("anywhere but Frankfurt").

## Decision

1. **A separate Render web service in Ohio.** `openfund-status-probe`
   (`apps/status-probe/`, Starter plan, one instance) runs no database and
   has no dependencies. The free plan sleeps when idle, so it cannot check
   every minute.
   - It is a web service, not a background worker. A worker has no address,
     so the backend could not read its results after an outage.
2. **What it checks.** Once a minute it requests `/health` on the public
   website (`STATUS_PROBE_TARGET`, `https://openfi.cloud`) and records one
   result per minute:
   - `up`;
   - `degraded` above 3 seconds;
   - `down` with a bounded reason code (`timeout`, `unreachable`,
     `http_<status>`).

   It keeps the last 24 hours in memory. The component is `public-access-us`
   ("Public access from the US"), shown as checked from "Ohio, US, from
   outside".
3. **How the backend reads it.**
   - Each minute the backend reads `GET /probes` on the probe's Render host,
     with a generated service token.
   - Render gives the backend both values through `fromService`:
     `STATUS_PROBE_HOST` from `RENDER_EXTERNAL_HOSTNAME`, and
     `STATUS_PROBE_TOKEN` from the probe's generated `STATUS_PROBE_TOKEN`.
     No owner-entered secret is needed.
   - After an outage of the backend it imports the minutes it missed, up to
     24 hours.
4. **Only the probe's own component is imported.** Each outside checker
   (`backstage`, `ohio`) may report only the components it owns. A checker
   that fails does not stop the others.
5. **One shared probe implementation.**
   - `packages/status-probe/` holds the probe and the constant-time token
     check.
   - Backstage (`public-access`, Frankfurt) and the Ohio service
     (`public-access-us`) both use it.
6. **Nothing else is exposed.**
   - The service answers `GET /health` (`{ "ok": true }`), and `GET /probes`
     only with the token.
   - Every other request is `404`.
   - It never returns the target address or error text.
7. **The Blueprint enforces the region.** `infra/render/validate-blueprint.mjs`
   fails when the probe runs in the API's region, when the API does not read
   both values from it, or when the token is not generated.

## Consequences

- Downtime of the Frankfurt region or of the backend is measured from Ohio
  and appears on the status page once the backend is back.
- The status page itself is still served by the backend. A fallback page
  served from the probe while the backend is down is a separate decision,
  and is not part of this change.
- One more paid Render service (Starter). It starts only after the owner
  applies the Blueprint and deploys it; until then `public-access-us` shows
  as not monitored.
- `openfi.cloud` is behind Cloudflare. If Cloudflare challenges requests from
  Render's addresses, the probe records `http_403` and the owner must allow
  it. This has not been verified yet.
