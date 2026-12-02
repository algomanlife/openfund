# OPS I1 — release identity comparison

Main inspected before changes: `1baefe20b284d4a10ce19c9cae7c670d2a7d018f`. No
identity comparison command existed (`launch:check` reports configuration and
workers, `/version` reports one service); this was not implemented on main.

## Command

```bash
npm run ops:identity            # human-readable
npm run ops:identity -- --json  # machine-readable
npm run ops:identity -- --commit <sha>   # where one commit stands
npm run ops:identity -- --offline        # Git, render.yaml and status.json only
```

Read-only: local Git plumbing, `git ls-remote`, and HTTP `GET` of `/version`,
`/react/release-manifest.json`, Backstage `/health`, CMS `/server/ping` and
`/server/info`, plus three feature probes. It reads no environment variable,
sends no credential and performs no mutation.

## What it separates

| Stage | Evidence used |
| --- | --- |
| implemented | the commit exists in the clone |
| tested | not inferred — read CI for the exact SHA (`gh run list --commit <sha>`) |
| merged | ancestor of the remote `main` |
| released | ancestor of the newest `vX.Y.Z` tag on the remote |
| deployed | ancestor of the **runtime** commit (`RENDER_GIT_COMMIT` via `/version`), or of the newest merge a feature probe proves is running |
| verified | deployed, and `/version` official + matched, manifest not stale, web = API = Backstage commit |

## Stale-manifest detection

`/version` before OPS I3-rem reports `RENDER_GIT_COMMIT || manifest.commit`, so a
manifest commit can be all it shows. The script never reports that commit as
the deployed commit. It names the stale-manifest case when:

- `/version` reports a runtime commit that differs from the manifest (post-I3), or
- a feature probe proves the running code contains a merge the manifest commit
  does not contain (pre-I3). Probes: `/version` `commitSource` (#301),
  `termsVersion` in `/purchases/plans` (#300), public support thread 404
  `message_not_found` (#299).

When the manifest is consistent with the probes but not proven, it is shown as
an *unproven candidate*, and the deployed commit stays UNKNOWN.

## Live reading (2026-12-02, read-only)

```text
Openfund identity · 2026-12-02T10:59:46.227Z

Source (Git)
  main            1baefe20b284d4a10ce19c9cae7c670d2a7d018f  2026-12-02T14:20:05+04:00
  latest release  v0.9.3 → 2d511a8aa67bdbfece7dd9aeadbc207acc9ab633  2026-11-29T19:18:11+04:00
  render.yaml     openfund-db(), openfund-cms(image autoDeploy=off), openfund(node instances=1 autoDeploy=off), openfund-backstage(node instances=1 autoDeploy=off)
  status.json     updated 2026-12-02; recorded: openfund=0.9.3@2d511a8a (verified 2026-11-29T16:24:42Z); openfund-backstage=0.9.3@2d511a8a (verified 2026-11-29T16:24:42Z); openfund-cms=directus/directus:11.17.4@— (verified 2026-11-18T07:40:00Z)

Runtime (read 2026-12-02T10:59:46.151Z)
  /version        HTTP 200 matched · reported e397b35b5377b2075b31bee2984e41a08c205381 · source not reported (pre-I3 runtime) · official false
  manifest        0.9.3 @ e397b35b5377b2075b31bee2984e41a08c205381
  web manifest    HTTP 200 0.9.3 @ e397b35b5377b2075b31bee2984e41a08c205381
  Backstage       HTTP 200 @ 2d511a8aa67bdbfece7dd9aeadbc207acc9ab633
  CMS             ping 200 · version not public
  probe           absent  OPS I3-rem /version commitSource (#301)
  probe           present FIX2 termsVersion in /purchases/plans (#300)
  probe           present SP public support thread by reference (#299)

Deployed identity
  web/API commit  UNKNOWN (basis: none — the reported commit equals the manifest commit, so it may be the manifest alone) · unproven candidate e397b35b5377b2075b31bee2984e41a08c205381
  ! Manifest e397b35b is consistent with the feature probes but is not runtime evidence; treat it as unproven.
  ! Deployed commit UNKNOWN; the running code is at least e397b35b (FIX2 termsVersion in /purchases/plans (#300)).
  ! Backstage runs 2d511a8a while the web/API service reports e397b35b: the two services are not on the same code.

Where 1baefe20b284 stands
  implemented  yes (commit exists)
  tested       not determined here — read the CI result for this exact SHA (gh run list --commit)
  merged       yes (in main 1baefe20)
  released     no (latest release v0.9.3)
  deployed     unknown (no runtime commit)
  verified     no — needs official matched /version, a non-stale manifest and equal web/API/Backstage commits
```

Findings from this reading (not changed by this PR):

- The web/API service now reports manifest `e397b35b` (the FIX merge), consistent
  with the FIX2 and SP probes; it is still not runtime-proven because the
  running code predates I3-rem (no `commitSource`).
- **Backstage runs `2d511a8a` (v0.9.3)** while the web/API service is at least
  `e397b35b`. Backstage therefore lacks FIX8's operator sign-in
  (`X-Admin-Operator-Token`); once any operator exists, that Backstage build
  cannot act on the API. Owner O10 (official v0.9.4 release deploying both
  services at one commit) resolves it.
- `status.json` still records v0.9.3 for both services (verified 2026-11-29);
  it is not updated here because this reading is not a verified deployment.

## Verification

- `node --test scripts/ops/test/identity.test.mjs` — 9 pass (stale manifest pre- and
  post-I3, unproven candidate, Backstage mismatch, verified rule, unreachable,
  stages, argument safety, no environment/credential use).
- `npm run ops:identity` against production — exit 0, output above.

## Owner handoff

Touches O10: after the official v0.9.4 deploy, `npm run ops:identity -- --commit <v0.9.4 sha>`
must show `verified yes`.
