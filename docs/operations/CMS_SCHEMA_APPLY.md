# Applying the Directus schema to production (owner action, issue #347)

**Status:** owner action. Nothing on this page has been run against
production by an agent. Production Directus is changed only by the owner,
from a trusted machine, with the credentials in the owner's secret manager.

## Why

The production Directus (`openfund-cms`) has drifted behind the repository
schema. On 2026-12-07, `node scripts/ops/cms-public-read-check.mjs https://openfi.cloud`
reported **14 of 29** public reads live and **15 failing**. Through the
same-origin `/cms/` proxy the failing reads return `503 content_unavailable`,
because Directus answers 403 ("collection does not exist or no permission"):

| Failing read | Effect on the site |
| --- | --- |
| `site_campaigns` | campaigns and announcements never appear |
| `navigation_items` (field `icon`) | header navigation always uses the built-in copy |
| `site_settings` (contact e-mail fields) | contact addresses fall back to the bundle |
| `developer_docs` | the Developers page shows the bundled copy |
| `search_synonyms`, `search_suggestions` | site search has no editorial synonyms or suggestions |
| `governance_milestones`, `governance_content_blocks` | governance pages use fallbacks |
| `site_guides`, `bug_bounty_tiers`, `bug_bounty_hall_of_fame` | those sections use fallbacks or show "unavailable" |
| `whitepaper_documents`, `whitepaper_chapters`, `whitepaper_datasets`, `whitepaper_references` | the Whitepaper uses the bundled edition |

Every one of these collections, fields and public read permissions is
created by `apps/backstage/scripts/apply_schema.py`. The script is idempotent:
it skips collections, fields and permissions that already exist and never
changes items.

## Prerequisites (do not start without all of them)

1. **Backup: database and media together**, taken immediately before, per
   [Directus backup and restore](../backstage/BACKUP_RESTORE.md#logical-backup):
   - a Render snapshot of `openfund-db`;
   - a logical dump, with its SHA-256 recorded:
     `pg_dump --format=custom --no-owner --file=openfund-pre-schema-apply.dump "$OPENFUND_DB_URL"`;
   - a copy of the `directus-uploads` disk;
   - an inventory: `node apps/backstage/upgrade/cms-check.mjs inventory --url <cms origin> --out inventory-before.json`
     (admin credentials from the environment).
2. A trusted machine with the repository checked out **at the deployed
   release tag** (the commit `GET https://openfi.cloud/version` reports),
   Node 26, Python 3, and `npm ci --prefix apps/web-react`.
3. The admin e-mail and password in environment variables taken from the
   secret manager, never as command-line arguments or in shell history.
4. The production `openfund-cms` environment variable `FILES_MIME_TYPE_ALLOW_LIST`
   matches `render.yaml` (images, PDF, `video/mp4`, `video/webm`, `text/vtt`).
   `apply_schema.py` uploads the terminal guide seed (MP4/WebM video, JPEG
   poster, WebVTT subtitles). With the older image/PDF-only list it stops with
   `HTTP 400 ... File is of invalid content type` before the guide is created.
   Nothing is half-applied then: fix the variable (Render → openfund-cms →
   Environment, save; the service restarts) and run the script again.
5. A short window agreed for the change. The schema steps add collections,
   fields and permissions only. They do not need the backend paused.

## Order

Run from the repository root. Every step is idempotent and preserves editor
values.

```bash
export DIRECTUS_URL=<cms https origin>
export DIRECTUS_ADMIN_EMAIL=<admin>        # from the secret manager
export DIRECTUS_ADMIN_PASSWORD=<password>  # from the secret manager

# 1. Before: record the drift (read-only; expected to fail today).
node scripts/ops/cms-public-read-check.mjs https://openfi.cloud

# 2. Schema, fields, translations and public read permissions,
#    followed by the bootstrap seeds (steps 1/9 to 9/9).
bash apps/backstage/scripts/bootstrap-cms.sh

# 3. Editor roles for the newer collections (search, guides, bug bounty, campaigns).
python3 apps/backstage/scripts/register_backstage_editor.py --dry-run   # review the plan
python3 apps/backstage/scripts/register_backstage_editor.py

# 4. Developer documentation rows (from docs/developer-portal/sections.json).
node apps/backstage/scripts/seed_developer_docs.mjs --dry-run
node apps/backstage/scripts/seed_developer_docs.mjs

# 5. Interface strings (new rows are created as drafts only).
python3 apps/backstage/scripts/seed_interface_content.py --dry-run
python3 apps/backstage/scripts/seed_interface_content.py
```

If a script prints `HTTP 4xx/5xx` and stops, stop there. Do not continue to
the next step. Record the output (it contains no secrets) and use
[Rollback](#rollback) if anything was half-applied in a way that breaks reads.

Steps 3 to 5 read `DIRECTUS_URL`, `DIRECTUS_ADMIN_EMAIL` and
`DIRECTUS_ADMIN_PASSWORD` from the environment and offer `--dry-run`. Review
each dry run before the real run. `bootstrap-cms.sh` passes the credentials to
its child scripts itself.

## Verification

```bash
# Every public read must now be live (exit 0).
node scripts/ops/cms-public-read-check.mjs https://openfi.cloud
# Existing release publication gate.
CMS_PUBLIC_URL=<cms https origin> node scripts/release/check-public-cms.mjs
# Content unchanged apart from the additions.
node apps/backstage/upgrade/cms-check.mjs verify --url <cms origin> --baseline inventory-before.json
```

You can also start the read-only **CMS public read check** workflow
(`.github/workflows/cms-public-read.yml`) from the Actions tab. Its run log is
the evidence to attach to issue #347. Close #347 only after a green run.

## Production run, 2026-12-08

The owner ran the order above on production; #347 is closed. What went wrong and how it was fixed, for the next environment:

- **Guide video refused** (`HTTP 400 File is of invalid content type`): `FILES_MIME_TYPE_ALLOW_LIST` lacked `video/mp4`, `video/webm` and `text/vtt` (#382 plus the same value on Render).
- **`site_*` collections returned 403 on `/fields`**: the four `site_*` tables were owned by `openfund_app`. Directus, connected as `openfund_directus`, ignored them. Fix: `ALTER TABLE ... OWNER TO openfund_directus` for `site_campaigns`, `site_campaign_translations`, `site_guides` and `site_guide_steps`, then restart the CMS. Directus caches the schema in memory, so every database-side fix needs a restart.
- **Coupon relations** (`must be owner of table`): Directus rewrites a foreign key when relation metadata is attached. The seven `directus_relations` rows for the coupon foreign keys were inserted with SQL, followed by a restart (see "New environments" in [DATABASE_ROLES.md](../security/DATABASE_ROLES.md)).
- **`seed_developer_docs.mjs` `VALUE_TOO_LONG`**: a pasted paragraph had replaced the `releases` slug (#384). A docs gate now checks every slug.
- **`seed_interface_content.py` `Token expired`**: 5299 strings outlive the ~15-minute access token. The script now signs in again when its token expires. Re-running is safe: existing records are kept.

Result: 29 of 29 public reads live (`npm run ops:cms-reads`; *CMS public read check* run 48032215976).

## Rollback

- **Normal case: nothing to roll back.** The script only adds collections,
  fields and public *read* permissions. A new empty collection does nothing
  until an editor publishes items.
- **A permission is wrong** (for example, a field exposed that should not be
  public): remove that single permission in Directus *Settings → Access
  Policies → Public*, then re-run the verification. Do not restore the
  database for a permission fix.
- **The CMS is broken after the change** (the API errors, or editors cannot
  sign in): restore the pre-change dump and media from Prerequisite 1 into a
  new database first, as [Restore](../backstage/BACKUP_RESTORE.md#restore-into-a-new-database-rehearsal-and-recovery)
  describes, then follow [Rollback limits](../backstage/BACKUP_RESTORE.md#rollback-limits).
  Restoring the shared database also rolls back the application tables, so
  anything written after the backup is lost. That is why the backup is taken
  immediately before the change.

## Ongoing drift detection

`scripts/ops/cms-public-read-check.mjs` is read-only and idempotent. It
requests each collection and field that the public pages and the site search
index query (29 reads), through the same-origin proxy, and fails on:

- any non-200 response;
- a response served from the stored snapshot (`X-Openfund-Content: snapshot`);
- a body without `data`.

`scripts/ops/test/cms-public-read-check.test.mjs` runs in CI. It fails on
seeded drift, and it fails when the web sources start reading a collection
the check does not cover. The **CMS public read check** workflow runs it:

- daily at 06:17 UTC;
- on demand: start it from the Actions tab right after a production deploy.

It is a report, not a release gate: a release is not blocked by it while #347
is open. A `workflow_run` trigger after each release was left out on purpose,
because zizmor rejects that trigger (`dangerous-triggers`). Running it
automatically after each deploy, or making it a blocking gate, is a separate,
owner-approved change after #347 is closed. Either would add a step to
`deploy-release.yml` or `release.yml`.
