# PostgreSQL 18 upgrade runbook (production)

Moves `openfund-db` (Render Postgres, Frankfurt, plan `0.5c-1g`) from
PostgreSQL 17 to **18**, using Render's in-place upgrade
([Render docs](https://render.com/docs/postgresql-upgrading)).

**What the in-place upgrade does**

- It always targets the newest major version that Render supports. That is
  18, which is also Render's default for new databases.
- It needs **downtime**: the database is unavailable while it runs. Render
  says it usually takes less than an hour, depending on size.
- It starts from the dashboard (database → Info → the version number). There
  is no Blueprint or CLI command for it.

**Repository side (this pull request)**

- CI, the release workflow, the scheduled jobs and the local compose files
  use `postgres:18-alpine`. The backup job uses PostgreSQL 18 client tools,
  and `render.yaml` declares `postgresMajorVersion: "18"`.
- Merge it only **after** the production database runs 18. If it merged
  first, the Blueprint sync would ask Render to reconcile a version that the
  database does not have yet. This is the same rule as for the plans in #383:
  `render.yaml` names what production actually runs.

## Record

- 2026-12-08: the owner upgraded production `openfund-db` from 17 to 18 in place from the Render dashboard. Afterwards `https://openfi.cloud/ready` reported `database.ok: true` and the site answered 200.

## Before (owner)

1. **Green CI on this pull request.** Every backend, browser, Directus,
   database-role and backup-restore suite runs on PostgreSQL 18 here.
2. **Rehearsal on a clone.** Render → `openfund-db` → **Clone this database**
   (point-in-time recovery), then upgrade the clone the same way as step 6.
   Point a local check at the clone:
   `DATABASE_URL=<clone external URL>?sslmode=require npm --prefix apps/backend run migrate`
   (idempotent), then `node scripts/ops/db-roles.mjs verify` with the clone's
   owner URL. Delete the clone afterwards, because it is billed while it
   exists.
3. **Backup.** Take a logical export (`pg_dump --format=custom`). The client
   must be **PostgreSQL 18** (`brew install postgresql@18`): `pg_dump` must be
   at least the server version after the upgrade, and an 18 client also reads
   17. Keep the export and note the Render recovery point.
4. **Window.** Choose a quiet hour. Trading, sign-in, checkout and the CMS
   stop for the duration. The site's `/cms` snapshot keeps serving the last
   content.
5. **No other change in the same window.** Do not combine this with the
   Directus 12 upgrade (#389) or a release.

## Upgrade

6. Render → `openfund-db` → **Info** → click the PostgreSQL version →
   upgrade to 18. Follow the log explorer until it reports completion.
   `openfund`, `openfund-cms` and `openfund-backstage` reconnect on their own.
   Restart one if `/ready` stays red for more than a few minutes after the
   database is back.

## Verify

7. Check:
   - Render shows PostgreSQL 18 on `openfund-db`.
   - `https://openfi.cloud/ready` is ok, and `/version` is unchanged.
   - `node scripts/ops/db-roles.mjs verify` (owner URL with `?sslmode=require`)
     → `ok: true`, `problems: []`. The roles and grants survive a major
     upgrade, but check anyway.
   - `npm run ops:cms-reads` → `29/29 live`.
   - `/chain/status` → `failed: 0`, and the queue drains.
   - A sign-in and a page with account data load.
8. Merge this pull request (the owner confirms first, because it touches
   `render.yaml`), then record the evidence (times, the version, the check
   outputs) in docs/status/status.json.

## Rollback

There is no in-place downgrade. If the upgraded database is unusable,
restore the step 3 export into a new PostgreSQL 17 database, or use Render's
point-in-time recovery to a new instance from before the upgrade. Then point
the services at it. Keep this pull request unmerged in that case.

## Local development

PostgreSQL 18 Docker images keep data under `/var/lib/postgresql`. The compose
files now mount `./data/database-18` (and `staging-data/database-18`), so a
local 17 data directory is left untouched. Start fresh, or move existing
local data with `pg_upgrade`.
