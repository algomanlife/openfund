# ADR 0071 — One global region on Render

- Status: Accepted (owner decision, 2026-11-29).
- Supersedes: [ADR 0031](0031-iran-edge-on-liara.md),
  [ADR 0032](0032-iran-sovereign-regional-runtime.md),
  [ADR 0033](0033-regional-authority-and-synchronization.md),
  [ADR 0042](0042-liara-infrastructure-source-of-truth.md),
  [ADR 0044](0044-cross-region-operation-forwarding.md), and the
  second-region parts of [ADR 0043](0043-canonical-domains-geo-routing-and-locale.md)
  (the canonical domains and the locale rules stay).

## Context

Openfund ran two runtimes: the global one on Render, and a second regional
runtime on Liara with its own database, signed synchronization, account
ownership and fencing, an edge image, a two-region release gate and
geographic routing. On 2026-11-29:

- The second runtime still served v0.6.5 (2026-11-20) and answered HTTP 502
  during the v0.9.2 release; it was never on the current release.
- Its machinery is the largest source of cross-cutting complexity in the
  backend: outbox and inbox synchronization, fencing, reconciliation, account
  handoff, operation forwarding, an IP database, an edge image and a second
  release path. It was also a recurring source of slow and flaky CI.

The owner decided to run Openfund as **one global region on Render**.

## Decision

1. Production is one region: the Render Blueprint (`render.yaml`), with the
   Web/API service, Backstage, the CMS and one PostgreSQL database.
2. The second runtime is retired in three stages, each a reviewed pull
   request with green checks:
   - **A. Deployment paths.** Remove the second runtime's deploy workflows,
     infrastructure (`infra/liara-iran`, `infra/liara-iran-runtime`),
     provisioning and check scripts (`scripts/liara`), the geographic-redirect
     readiness script and their CI steps. The release identity report covers
     the Web/API service and Backstage only.
   - **B. Backend.** Remove the synchronization, account-ownership,
     remote-account and regional admin routes and their workers, and lock the
     runtime to the single region. The process roles (`http`, `engine`,
     `market-data` and the others) stay. Database tables of the retired
     features are **kept** (additive schema) and recorded as retired; no
     table is dropped.
   - **C. Product and documentation.** Remove the second region from the
     frontend, status, feature register, README, developer portal and
     runbooks; record every retired item in
     [RETIRED.json](../development/RETIRED.json).
3. The former second-region hostnames are not left broken: the owner points
   them at the global site with a permanent (301) redirect, path and query
   kept, so old links keep working. The Cloudflare and DNS steps are an owner
   action documented with stage C.
4. Locale selection by visitor country (ADR 0043) stays; it serves the global
   site's language choice.

## Consequences

- One deploy path, one database and one release gate. A release is complete
  when the Web/API service and Backstage run the tagged commit.
- The backend loses its largest cross-cutting subsystem; the engineering
  modernization program (ADR 0068) has fewer files to make strict.
- Historical reports and changelog entries keep their wording.

## Implementation notes

- **Stage B (backend).** `regional-sync.js`, `regional-admin.js`,
  `regional-ownership.js` and `edge-client-ip.js` are removed, with the
  `/sync/v1/*`, `/admin/regional/*` and `/accounts/remote` routes, the sync
  worker, the mode switch (`POST /admin/runtime/mode`), the IRAN request
  guard and the `sync` role. `region.js` accepts only `GLOBAL` and keeps the
  database claim, the process roles and a read-only status. `/runtime/status`
  and `GET /admin/runtime` report `GLOBAL` with the fixed mode
  `GLOBAL_CONNECTED`. Payout transaction claims are local inserts. The
  synchronization, ownership and mode tables and the account ownership fence
  stay in `schema.sql`; with synchronization disabled (the default) the
  outbox triggers write nothing. The canonical-host and geographic-routing
  code is part of stage C.

- **Stage C, routing slice (v0.9.4 work branch, 2026-11-30).** The origin no
  longer writes a region-choice cookie. The shared Cloudflare policy no
  longer exports a geographic redirect and declares retired aliases as
  Render redirect hosts. Drift checks reject a retained geographic rule,
  including a disabled one. Origin redirects preserve paths and queries and
  still exclude APIs, auth, callbacks, streams, upgrades, probes and assets.
  Country-based language defaults remain. DNS/TLS application and external
  acceptance have not occurred. Backstage, frontend/CMS retirement and the
  remaining documentation are tracked in the
  [engineering checklist](../reviews/v0.9.4/ENGINEERING.md).

- **Stage C, application slice.** Backstage's peer probing and its region
  selectors are removed; global response compatibility and financial guards
  stay. The browser CMS source order, guide and tournament presentation no
  longer depend on a second runtime. The old regional-access announcement
  is not seeded, rendered from cached CMS content, or resurrected on outage.
  Existing CMS rows and historical database constraints remain intact.
