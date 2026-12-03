# ADR 0078 — Accept the Reown / WalletConnect Community License

- Status: Accepted by the owner (2026-12-03, task OPS, item C1). Source only,
  not deployed.
- Context record: [OPS C1](../reviews/v0.9.4/OPS_C1.md).

## Context

`npm audit` in `apps/web-react` reported 20 high-severity findings, all in the
wallet stack. The `decode-uri-component` and WalletConnect/Reown advisories are
fixed only in WalletConnect 2.23 and later, which pulls in Reown AppKit 1.8.
Those releases are no longer Apache-2.0. They use the Reown Community License
(AppKit) and the WalletConnect Community License:

- royalty-free up to 500 monthly active users, or Reown's RPC threshold;
- a paid commercial licence above that;
- any modification of the kit is assigned to Reown;
- the licence can be terminated.

RainbowKit has no release for wagmi 3, so a library upgrade is not an
alternative. The zod advisory is pinned by `@reown/appkit-wallet` and is not
fixed by any release.

## Decision

- Pin `@walletconnect/ethereum-provider` to 2.26.1 with an npm `overrides`
  entry in `apps/web-react/package.json`. Keep wagmi 2.19 and RainbowKit
  2.2.11.
- Accept the two community licences. Ship their texts unmodified in
  `apps/web-react/public/assets/notices/` and list them in
  `THIRD_PARTY_NOTICES.md` and `docs/legal/LICENSING.md`.
- Do not patch any Reown or WalletConnect package; rights in modifications
  would go to Reown.

## Consequences

- `npm audit` falls from 20 to 13 high findings. `decode-uri-component`,
  `query-string` and the WalletConnect core advisories are cleared. The zod
  advisory remains, browser-side only (no zod code is in the production
  bundle), until Reown releases a fix.
- Openfund must track wallets that connect through WalletConnect per month, and
  contract a commercial licence before 500 MAU (or Reown's RPC threshold).
- WalletConnect pairing with real mobile wallets must be verified on staging
  with the production project ID before a release that includes this change.
- Remove the override when wagmi or RainbowKit release with WalletConnect 2.23
  or later.
