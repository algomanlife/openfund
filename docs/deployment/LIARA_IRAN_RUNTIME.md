# Iran regional runtime on Liara — deployment and operations

> **Retired (2026-11-29, [ADR 0071](../decisions/0071-single-global-region.md)).** Openfund runs as one global region on Render. This page is kept as a historical record of the second runtime; its workflows, manifest, scripts and infrastructure were removed.

The Iran runtime is the **same Openfund release** as Render, running independently on Liara with its own database ([ADR 0032](../decisions/0032-iran-sovereign-regional-runtime.md), [ADR 0033](../decisions/0033-regional-authority-and-synchronization.md)). It is different from the Iran edge ([LIARA_IRAN.md](LIARA_IRAN.md)), which is a proxy to Render.

**Status (2026-11-17):** production is provisioned and serves v0.6.5 (`a87804a`); staging is declared but not provisioned; regional sync is not configured. Evidence and open items: [infrastructure audit](../reviews/liara-iran-infrastructure/AUDIT.md). Every production step below needs explicit owner approval.

## Naming and environments (single source of truth)

`infra/liara-iran-runtime/stack.json` is the only place identifiers are defined ([ADR 0042](../decisions/0042-liara-infrastructure-source-of-truth.md)). Production names predate the convention and are kept, because renaming a Liara app, network or database recreates it.

| Scope | Web / API | Worker | PostgreSQL | CMS | Network | GitHub environment | State |
|---|---|---|---|---|---|---|---|
| GLOBAL production (Render) | `openfund` | in `openfund` | `openfund-db` | `openfund-cms` | Render private | `production` | live |
| IRAN production (Liara) | `openfund-iran` | `openfund-iran-worker` | `openfund-iran-db` | `openfund-iran-cms` (not provisioned; content comes from the GLOBAL CMS snapshot) | `staging` (a legacy name; it is the production network) | `liara-iran-runtime` | live |
| IRAN staging (Liara) | `openfund-iran-staging` | `openfund-iran-staging-worker` | `openfund-iran-staging-db` | `openfund-iran-staging-cms` | `openfund-iran-staging-net` | `liara-iran-runtime-staging` | declared, not provisioned |
| Legacy edge (dormant) | `openfund-iran-edge` / `openfund-iran-edge-staging` | — | — | — | — | `liara-iran` / `liara-iran-staging` | never deployed |

Checks (`npm run infra:check`, also in CI) fail when a workflow uses another environment name, two scopes share an identifier, a worker is public or migrates, the web app is not deployed before the worker, the upload filter drifts, or these docs name something the manifest does not. `npm run infra:check -- --live` (with `LIARA_API_TOKEN` and `gh`) also compares the live account and GitHub environments: database hosts (never Render), worker exposure, domains, role variables, required reviewers, and with `--expect-commit` the deployed commit. Both deploy workflows run `check-infra.mjs --guard` before deploying: the runtime workflow accepts only the manifest's provisioned apps for the target, and the edge workflow refuses every runtime app.

## Topology

| Unit | Liara resource | Roles / notes |
|---|---|---|
| Web + API + website | Docker app `openfund-iran` (staging `openfund-iran-staging`) | `OPENFUND_ROLES=http,market-data`, `MIGRATE_ON_START=1`. Canonical `https://openfi.live`; `www.openfi.live` (Liara domain redirect), `iran.openfund.cloud` and `iran.openfi.cloud` (application redirect) answer 301 to it ([ADR 0043](../decisions/0043-canonical-domains-geo-routing-and-locale.md)). Serves the signed peer endpoint `/sync/v1/*`. It runs market data because it executes orders and closes; the worker's engine loop runs SL/TP and liquidation, serialized by database row locks |
| Worker | Docker app `openfund-iran-worker` | `OPENFUND_ROLES=engine,market-data,sync`. No public routes; `/health` and `/ready` only |
| CMS | Docker app `openfund-iran-cms` | Directus 11.17.4 image with a `directus-uploads` disk |
| Database | Liara PostgreSQL 17.x `openfund-iran-db` | Private network only. Claimed `IRAN` on first migration |
| Network | `staging` (the private network's name in the production account) | Apps and the database. Apps reach each other by app id |

The desired state is in `infra/liara-iran-runtime/stack.json`. The image is `infra/liara-iran-runtime/Dockerfile`: one image for web and worker. It refuses to start without `OPENFUND_REGION=IRAN`.

## Environment

Plain values are in `stack.json`. Store the secrets listed below in the Liara app environment only. Never commit them.

| Name | Apps | Notes |
|---|---|---|
| `DATABASE_URL` | web, worker | Private connection string of `openfund-iran-db`. **Never the Render database:** the region fence refuses it anyway |
| `ADMIN_API_TOKEN` | web | Operator API, including `/admin/runtime` and `/admin/regional`. Use a value different from Render's |
| `ALLOWED_DOMAINS` | web | `iran.openfund.cloud,iran.openfi.cloud,openfi.live` (staging: `openfund-iran-staging.liara.run`) |
| `CORS_ORIGINS` | web | `https://iran.openfund.cloud,https://iran.openfi.cloud,https://openfi.live` |
| `CMS_PUBLIC_URL` | web, worker | Required in production by the runtime config; without it the worker also exits at boot. On the Iran runtime the browser reads content from the same-origin `/cms` path first, so this is only the direct fallback |
| `PUBLIC_ORIGIN`, `CANONICAL_ALIAS_HOSTS`, `GEO_FALLBACK_LOCALE` | web | Plain values in `stack.json`: canonical origin, alias hosts that 301 to it, and the default language without a trusted country (`fa`). See [ENVIRONMENT.md](ENVIRONMENT.md) |
| `CMS_SNAPSHOT_ORIGIN` | web | Optional. Where `/cms` fetches published content server-to-server and snapshots it (default `CMS_PUBLIC_URL`). Recommended: the centrally edited GLOBAL Directus (`https://openfund-cms.onrender.com` or its custom domain), or the Iran Directus if content is edited there |
| `MARKET_PRICE_SOURCE` | web, worker | Plain value, default `open-oracle` ([ADR 0059](../decisions/0059-open-oracle-pricing-service.md)): each app with the `market-data` role runs the Open Oracle pricing service and needs outbound access to the Gains, Hyperliquid and GMX public APIs (an unreachable provider degrades the affected markets to fewer sources). `gains` = Gains-only marks |
| `OPEN_ORACLE_UPSTREAM` | web | Optional. Only for a process without the `market-data` role: an https origin of another region whose public `/api/oracle/stream` it mirrors |
| `CHAIN_RECORDS_ENABLED`, `CHAIN_RECORDS_PRIVATE_KEY` (**secret**), `CHAIN_RECORDS_CERTIFICATE_ADDRESS`, `CHAIN_RECORDS_LEDGER_ADDRESS` | the app with the `engine` role | Optional ([ADR 0063](../decisions/0063-on-chain-certificates-and-trade-ledger.md)). IRAN records its own accounts' certificates and trades with its own recorder key (never the GLOBAL key). Needs outbound HTTPS to the Arbitrum Sepolia RPC (`CHAIN_RECORDS_RPC_URL`); while unreachable, records wait in the queue. Runbook: [CHAIN_RECORDS.md](../operations/CHAIN_RECORDS.md) |
| `REGION_SYNC_KEYS` | web, worker (Iran) **and** Render `openfund` | JSON `{"<kid>":"<secret ≥32 chars>"}`. The same set on both sides. Rotate by adding a new kid, switching `REGION_SYNC_ACTIVE_KID` on both sides, then removing the old kid |
| `REGION_SYNC_ACTIVE_KID` | web, worker, Render | The key id this side signs with |
| `REGION_SYNC_PEER_URL` | Iran: `https://openfi.cloud`. Render: `https://openfi.live` (the canonical origins; never an alias) | The worker pushes here. Both sides use HTTPS in production. `/sync/` is never redirected on any host |
| `DB_CONNECTION_STRING`, `KEY`, `SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `PUBLIC_URL` | cms | As for Render's Directus |
| `MIGRATION_STORAGE_ENDPOINT`, `MIGRATION_STORAGE_BUCKET`, `MIGRATION_STORAGE_REGION`, `MIGRATION_STORAGE_ACCESS_KEY_ID`, `MIGRATION_STORAGE_SECRET_ACCESS_KEY`, `MIGRATION_STORAGE_PATH_STYLE` | web | Optional. A private bucket **in Iran** (for example Liara object storage, path style) for Migration to Openfund evidence from IRAN users; their requests and files stay in this runtime ([ADR 0051](../decisions/0051-migration-to-openfund.md)). Unset: the form says "opening soon" |
| `LIARA_API_TOKEN` | GitHub environments `liara-iran-runtime-staging` / `liara-iran-runtime` | CI deploy only |

GitHub environment variables: `LIARA_RUNTIME_WEB_APP`, `LIARA_RUNTIME_WORKER_APP`, `LIARA_RUNTIME_PUBLIC_URL` (values must equal the manifest), and for production `OPENFUND_GLOBAL_URL` (the Render origin the release is compared with).

On Render, sync stays off until `REGION_SYNC_*` are set **and** an operator enables it (`POST /admin/regional/sync/enable`). Render runs the `sync` role by default; the worker starts only when a peer URL is configured.

## Provision (staging first)

```bash
export LIARA_API_TOKEN=…            # from the owner's vault; never on the command line
node scripts/liara/provision.mjs --env staging          # plan
node scripts/liara/provision.mjs --env staging --apply  # create missing network, db, apps, disks
```

- The tool uses only Liara CLI 9.6.7 commands confirmed by `--help`.
- It never deletes, resizes or overwrites.
- It refuses to apply while any `plan` in `stack.json` is `null`: the owner chooses the Liara plans.
- Production needs `--confirm PROVISION-IRAN-PRODUCTION`.
- It prints the manual steps the CLI cannot perform:
  - secrets;
  - domains and SSL;
  - database backups;
  - disks on existing apps.

## Deploy

Dispatch **Deploy Iran regional runtime (Liara)** with an exact `main` commit, target `staging` and confirmation `DEPLOY-IRAN-RUNTIME`.

The workflow:

1. Builds the image and boots it as IRAN against a disposable PostgreSQL, with no route to Render.
2. Runs `scripts/liara/verify-runtime.mjs`.
3. After the environment's reviewers approve, runs the deploy guard, then deploys the web app (which migrates) and then the worker. Production also requires an official release tag at the commit and `OPENFUND_GLOBAL_URL`.
4. Verifies the live URL: the region must be `IRAN` (not proxied), the commit must match, and purchases must be refused. Then confirms that both apps' latest ready release is that commit.

Production needs the same commit's successful staging run id.

**First deployment:** deploy the web app first and confirm `/ready` before starting the worker. Only the web app migrates (`MIGRATE_ON_START=1`), and the worker needs the migrated schema.

**Upload filter:** the Liara CLI uploads the repository with `.liaraignore`, which mirrors `infra/liara-iran-runtime/Dockerfile.dockerignore`. Without it the CLI falls back to the root `.dockerignore`, whose bare `brand` pattern also drops `apps/web-react/src/brand` and breaks the web build.

**Rollback:** dispatch again with the previous verified commit. Liara keeps the running release if a build fails. Schema changes are additive, so the previous release runs on the newer schema.

## First activation (owner-supervised)

1. Provision, deploy and smoke-test staging.
2. **Warm the content snapshot while connected.** Open every public page in every locale once on the Iran host. For example, run `TEST_FRONTEND_URL=https://<iran host> EXPECT_CONTENT=1 node e2e/test-iran-isolation.cjs` and the website navigation suites against it. Then check that `GET /cms/items/home_content?fields=*,translations.*` answers 200. An Iran Directus is optional; to use one instead, bootstrap it from the repository seeds (`apps/backstage/scripts/bootstrap-cms.sh`) and point `CMS_SNAPSHOT_ORIGIN` at it.
3. Set `REGION_SYNC_*` on both sides.
4. Enable sync on each side: `POST /admin/regional/sync/enable` with `{"confirm":"ENABLE-REGIONAL-SYNC","reason":"…"}`. Enabling performs the initial state transfer: it briefly locks the financial tables for the snapshot.
5. Watch `GET /admin/regional` until both outboxes drain.
6. Run `POST /admin/regional/reconcile`. It must complete with 0 mismatches.
7. Only then attach production domains (below). Country routing stays off until approved.

No existing account changes region in this process. Moving an account is a separate, explicit handoff ([ADR 0033 §2](../decisions/0033-regional-authority-and-synchronization.md#handoff-protocol)).

## Domains and TLS

| Domain | Records (exact targets come from the Liara console of `openfund-iran`) | Where |
|---|---|---|
| `iran.openfund.cloud` | CNAME to the Liara app target. TXT ownership. CNAME `_acme-challenge.iran` | Cloudflare `openfund.cloud`, **DNS-only (grey cloud)** |
| `iran.openfi.cloud` | as above | Cloudflare `openfi.cloud`, DNS-only |
| `openfi.live` | ALIAS/A for the apex, TXT ownership, `_acme-challenge` CNAME | Liara DNS (zone on Liara nameservers) |

- Do not change the nameservers of `openfund.cloud` or `openfi.cloud`.
- TLS is Let's Encrypt through DNS-01 on Liara. Renewal needs international connectivity, and a certificate lasts 90 days.
- During a long outage, cold DNS resolution of these names is **not guaranteed**: their TLD servers are outside Iran. See [ADR 0033 §6](../decisions/0033-regional-authority-and-synchronization.md#6-dns-and-tls).
- Moving `iran.openfund.cloud` from the edge app to `openfund-iran` is an owner action. The Persian notice on GLOBAL describes the edge, so update its copy at the same time. The IRAN runtime already hides it.

### Country routing (prepared, disabled)

The rule is defined in [ADR 0043](../decisions/0043-canonical-domains-geo-routing-and-locale.md) and
[`infra/cloudflare/policy.mjs`](../../infra/cloudflare/policy.mjs): `openfund_geo_iran` on the
`openfi.cloud` zone, 302 to `https://openfi.live` for top-level document navigations from a trusted
`IR` connection, skipping sessions and an explicit `of-region=global` choice. It exists **disabled**.
Check the gates with the read-only `node scripts/ops/geo-redirect-readiness.mjs`; enabling it needs
explicit owner approval. API, payment callbacks, sync, streams, probes and assets are never redirected.

### Geo-IP database (direct `openfi.live` visitors)

Liara is not behind Cloudflare, so the first-visit language on `openfi.live` comes from an
IP-to-country table (`GEO_COUNTRY_SOURCE=ip-database`, `apps/backend/geo-ipdb.js`). Until it is
configured, every direct visitor without a saved choice gets `GEO_FALLBACK_LOCALE=fa`.

- **Dataset and licence.** Use only a dataset the owner has licensed. The default candidate is DB-IP
  "IP to Country Lite" (CSV `start,end,country`, IPv4 and IPv6, monthly, CC BY 4.0). CC BY requires
  visible attribution ("IP geolocation by DB-IP" with a link to https://db-ip.com) on the site that
  uses it; add that attribution through the content registry before enabling the source. A commercial
  dataset with the same CSV shape works unchanged. Do not commit the dataset to Git.
- **Lookup.** IPv4 and IPv6 ranges are both loaded; an address the table does not list (private,
  reserved, unlisted) is unknown and gets the fallback. `loadIpDatabase` refuses a file with fewer
  than 1000 IPv4 ranges.
- **Spoofing.** Only the `X-Forwarded-For` entry at `GEO_CLIENT_HOP` (counted from the right, written by
  Liara's proxy) is read; entries a client prepends and any `CF-IPCountry` header are ignored
  (`apps/backend/test/geo.test.mjs`, `test/regional-routing.test.mjs`).
- **Enable (owner-approved deploy).** 1. Deploy a release that serves `GET /runtime/ingress` on
  `openfi.live` and read `forwardedHops` from two different networks to measure `GEO_CLIENT_HOP`.
  2. Place the licensed `.csv.gz` on the web app's disk and set `GEOIP_DB_PATH`, `GEO_CLIENT_HOP` and
  `GEO_COUNTRY_SOURCE=ip-database` in `stack.json` and the Liara app. 3. Confirm `/runtime/ingress`
  reports `countrySource: ip-database` and that `/runtime-config.js` returns a country-derived
  `geoLocale`.
- **Update.** Replace the file monthly with the new release of the same dataset, keep the previous
  file for rollback, and restart the web app; a truncated file is refused at boot.

## Backups and restore

- Liara PostgreSQL has daily automatic backups plus a manual backup in the console. Downloading a backup and restoring it are console actions; they are not automated here.
- Before production, run one drill:
  1. Take a manual backup.
  2. Restore it into a staging database.
  3. Run `migrate.js` with `OPENFUND_REGION=IRAN`. The claim must already be `IRAN`.
  4. Boot staging on it and run `verify-runtime.mjs`.
  5. Run `POST /admin/regional/reconcile`.
- A restored database is behind its peer. After a restore:
  - local events newer than the backup are lost;
  - the peer may still hold events for it.

  Put the region in `RECOVERY` and reconcile before reopening. Treat every discrepancy as a manual review.

## Operations

| Task | Endpoint (admin token + `X-Admin-Actor`) |
|---|---|
| Dashboard | `GET /admin/regional` (region, mode, release, engine/market-data, sync queues, peer, ownership, discrepancies, reviews) |
| Readiness | `GET /ready` (public): database and region; market-data status for information only |
| Mode | `GET/POST /admin/runtime[/mode]` (ADR 0032) |
| Reconcile | `POST /admin/regional/reconcile`, then `GET /admin/regional/reconciliation/:id` |
| Discrepancies | `GET /admin/regional/discrepancies`, `POST …/:id/acknowledge` |
| Dead letters | `POST /admin/regional/outbox/:eventId/retry` |
| Account handoff | `POST /admin/regional/accounts/:id/release` (owner), `…/accept` (target), `…/cancel-release`, `…/unquarantine` |

Persian operator guide: [IRAN_RUNTIME_MODES.fa.md](../operations/IRAN_RUNTIME_MODES.fa.md).
