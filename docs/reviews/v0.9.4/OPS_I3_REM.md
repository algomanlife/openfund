# OPS I3-rem: runtime identity evidence

Main inspected before changes: `e397b35b5377b2075b31bee2984e41a08c205381`.
The existing implementation already preferred `RENDER_GIT_COMMIT`, but did not
report the source, an unknown runtime identity, or an explicitly stale manifest.
This remaining work was not implemented on that main.

The original manifest is preserved. The existing mismatch status and HTTP 503
remain intact; no identity or successful release is fabricated. New diagnostics
name the runtime evidence, a stale manifest and effective official status.

## Verification

- `node --test scripts/release/test/release-identity.test.mjs scripts/release/test/verify-runtime.test.mjs`: 8 passed, exit 0.
- `npm run test:release`: 50 passed, exit 0.
- `npm run docs:write`, `npm run docs:check`, `npm run validate:blueprint`, and `npm --prefix apps/backend run lint`: exit 0.
- No production read, deployment, release or mutation was performed.
- Live runtime identity is unverified. An unset Render identity remains unknown.

## Owner handoff

Touches Owner O10: publish official v0.9.4 through the existing release workflow,
then deploy the exact release after review. Read-only smoke: GET /version must
report the intended runtime SHA, manifestStale false, official true and matched
web/API and Backstage identities. This PR neither regenerates the committed
manifest nor executes that procedure.

Rollback: revert this additive diagnostics change; no database change.
