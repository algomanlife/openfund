# Status probe core

Outside checks for the service status page. Shared by Backstage
(`apps/backstage/operations/status-probes.js`, component `public-access`,
Frankfurt) and the separate status probe service (`apps/status-probe/`,
component `public-access-us`, Ohio). Pure ES module, no dependencies.
Decision records: ADR 0085 and ADR 0086.

| Export | Purpose |
| --- | --- |
| `createSiteProbe` | Requests `path` on `target` once a minute; one result per minute (`up`, `degraded` above 3 s, `down` with a bounded reason code) for the last 24 hours, in memory |
| `authorized` | Constant-time check of a `Bearer` service token |
| `PROBE_HISTORY`, `SLOW_MS` | 1440 kept results; the 3000 ms slow threshold |

Tests: `apps/backstage/operations/test/server.test.js` and
`apps/status-probe/test/server.test.mjs`.
