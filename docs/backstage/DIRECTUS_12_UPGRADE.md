# Directus 12 upgrade runbook (production)

Moves `openfund-cms` from Directus 11.17.4 to **12.7.0**
(`sha256:f197911d949a37d882f781b0381955b851c86625435014cd67bdaf3eabcff2a7`).
It closes the 11.x advisories that are fixed only in 12.x (OF-2026-11-11,
[assessment](DIRECTUS_12_ASSESSMENT.md)).

**Licence.** Without a licence, Directus 12 runs on the Core tier, which allows
25 collections and has no field- or row-level rules. Openfund needs 43
collections and status-filtered public reads, so an unlicensed 12.x locks the
site's content. The owner obtained an **Open Innovation Grant** key on
2026-12-08.

**Merging the pull request is the deployment.** It changes the
`openfund-cms` image in `render.yaml`, so the Blueprint sync deploys 12.7.0 as
soon as it merges ([RENDER.md](../deployment/RENDER.md)). Directus 12 migrates
its own `directus_*` tables on start, and those migrations are not reversible.
Rolling back means restoring the database backup.

## Before merging (owner)

1. **GitHub secret.** Settings → Secrets and variables → Actions → New
   repository secret, named `DIRECTUS_LICENSE_KEY`, with the licence key as its value.
   CI and the release workflow boot Directus 12 with it and with
   `PUBLIC_URL=http://127.0.0.1:8055` (a licence needs an absolute
   `PUBLIC_URL`; without one the instance stays on Core). Every Directus job
   stops with a clear error while the secret is missing. Never paste the key
   into chat, an issue or a commit.

   CI does not use up activations. A new activation is pending for 24 hours
   and counts only if the instance is still running after that; every CI
   instance has a fresh database and is stopped within the job
   ([Directus licensing](https://directus.com/docs/licensing/open-innovation-grant)).
   The grant allows 5 activations per project (local, staging, production).
2. **Green CI** on the pull request with that secret set. This covers the
   bootstrap twice, the Backstage editor role, the database-role switch, the
   OF-2026-11-11 controls (`directus-hardening.test.mjs`), the campaigns
   browser suite and the release package's bilingual CMS seed. All of them run
   on 12.7.0 with the licence.
3. **Backup.** Render → `openfund-db` → Recovery → note the current recovery
   point, and take a logical export as for #347
   ([CMS_SCHEMA_APPLY.md](../operations/CMS_SCHEMA_APPLY.md), prerequisite 1).
   Keep the export until the upgrade is verified.
4. **Inventory before.** `node apps/backstage/upgrade/cms-check.mjs inventory > inventory-before-12.json`
   with the admin credentials, as in the #347 run.
5. **Licence on Render.** Render → `openfund-cms` → Environment: check that
   `PUBLIC_URL` is `https://cms.openfi.cloud` (the licence binds to it), then
   add `LICENSE_KEY` = the key → **Save**. 11.17.4 ignores it, so this is safe
   before the upgrade. This is the environment-variable activation; the key
   is then read-only under Settings → License in the Studio.

## Merge and verify

6. Merge the pull request. Render deploys `openfund-cms` with 12.7.0, and the
   first start runs the Directus migrations (about a minute). The site reads
   the CMS through the `/cms` snapshot, so public pages keep their last-known
   content during the restart.
7. **Backstage editor permissions.** Right after the deploy, rerun
   `python3 apps/backstage/scripts/register_backstage_editor.py --url https://cms.openfi.cloud`
   with the admin credentials in the environment. Directus 12 filters folder
   reads on `directus_folders.type`, and the editor policy needs read access
   to that field; without it every Backstage image upload (campaigns, guides,
   content) answers "The CMS refused the change".
8. Check:
   - `https://cms.openfi.cloud/server/ping` → `pong`.
   - The admin signs in at `https://cms.openfi.cloud/admin`. Settings →
     License shows the grant tier, not Core. A collection limit of at least 43
     and custom permission rules enabled.
   - `npm run ops:cms-reads` → `29/29 live`.
   - `node apps/backstage/upgrade/cms-check.mjs verify --baseline inventory-before-12.json`
     → no lost collection, field, relation, item, file or permission. Verify
     mode uploads and deletes one temporary file.
   - Backstage: edit a draft and publish it; the coupon form opens for the
     Commerce Admin.
9. Record the evidence (times, the licence tier, the check outputs) in the
   assessment and close OF-2026-11-11 in the security plan.

If Settings → License still shows Core a few minutes after the deploy, read
the `openfund-cms` logs for the licence warning (an invalid `PUBLIC_URL` is
the usual cause). Directus keeps running and retries every hour, and a
project above the Core limits gets a 30-day grace period after the upgrade
to 12, so content is not locked while the licence is fixed. Licence
enforcement never deletes data.

## Rollback

- **Before the migrations ran** (the deploy failed to start): revert the
  pull request. The Blueprint sync returns the image to 11.17.4.
- **After the migrations ran:** restore the database from the step 3 backup,
  then revert the pull request. 11.17.4 cannot read a 12-migrated schema.
- Before destroying a licensed instance for good, deactivate it under
  Settings → License → Deactivate License; removing the variable alone does
  not free the activation.

## Known differences on 12.x

- The rich-text editor is rebuilt on Tiptap (12.2.0). Legacy HTML may prompt
  before saving, and `<div>` wrappers are dropped on edit.
- Telemetry to `telemetry.directus.com` cannot be disabled on Core. Grant
  tiers may allow it; outbound access is expected either way.
- `/server/health` needs a token. Render, `release.yml`, the release scripts
  (`build.mjs`, `check-public-cms.mjs`, `verify.mjs`, `deploy.mjs`,
  `deploy-candidate.mjs`) and the Cloudflare public check use `/server/ping`.
- `IP_TRUST_PROXY` defaults to `false` on 12. `render.yaml` sets it to `true`.
