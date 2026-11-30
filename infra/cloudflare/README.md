# Cloudflare domain policy

[policy.mjs](policy.mjs) declares the desired DNS, TLS and canonical redirects
for `openfi.cloud` and `openfund.cloud`. Render is the sole application
infrastructure provider ([ADR 0071](../../docs/decisions/0071-single-global-region.md)).
Cloudflare provides DNS and proxying; it does not host another runtime.

## Desired behavior

- `openfi.cloud` serves the canonical website in every supported language.
- Browser document navigation on configured aliases redirects with status 301
  to `https://openfi.cloud`, preserving path and query.
- APIs, auth, callbacks, streams, WebSocket upgrades, probes and assets are
  outside the application redirect allowlist. Existing sessions and requests
  are never forwarded between regions.
- Country selects an initial language only. There is no geographic redirect
  rule and no region-choice cookie writer.
- CMS and Backstage operational hosts are not website redirect sources.

## External application and acceptance — BLOCKED

No cloud or DNS mutation has been performed by the v0.9.4 work branch.
The policy is desired state, not evidence that public DNS matches it.

Before accepting the retired-domain rollout, the owner must:

1. Review existing zone snapshots, domain bindings and certificates.
2. Point `iran.openfi.cloud` and `iran.openfund.cloud` to the Render origin,
   enable proxying and apply the canonical rules from `policy.mjs`.
3. Remove the old geographic redirect rule, including any disabled copy.
4. Configure `openfi.live` and `www.openfi.live` with valid TLS and permanent
   redirects to `openfi.cloud`, preserving paths and queries. Their external
   DNS provider is outside the two Cloudflare zones managed here.
5. Verify pages in all locales and exercise API/session/callback behavior
   before redirect-only hosts are accepted. Domain bindings or edge policies
   can behave differently from origin middleware.

Do not delete cloud resources or historical records as part of this code change.

## Verification

```bash
node --test apps/backend/test/regional-routing.test.mjs scripts/cloudflare/test/*.test.mjs
node scripts/cloudflare/check-live.mjs --from-file snapshot.json
node scripts/cloudflare/verify-public.mjs --retired-aliases
```

The first command uses offline regression fixtures. The drift checker accepts
a read-only snapshot or an existing read-only API credential. Public probes
must be run separately from a network that can reach the domains; local
fixtures do not establish production acceptance.

## Rollback

Revert the reviewed source commit to restore the previous declarations.
DNS, certificate and edge-rule application require the owner's captured
configuration and a separate rollback decision. Reverting Git alone does not
revert external infrastructure. The v0.9.4 work branch changes none of it.

## Historical — November 17 domain configuration

The initial canonical and disabled geographic rules were applied and
rechecked on November 17 under ADR 0043. Those observations describe the
former architecture only; they are not evidence for the ADR 0071 rollout.
The old two-runtime setup is superseded.
