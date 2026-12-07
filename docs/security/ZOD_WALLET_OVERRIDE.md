# zod override for the Reown wallet frame (issue #341)

**Decision (2026-12-07):** `apps/web-react/package.json` overrides `zod` to
`^4.6.7` **only under `@reown/appkit-wallet`**. It is not a global override:
every other package keeps the `zod` version it asks for. `npm audit fix --force`
was not used. It proposes a breaking `wagmi` downgrade.

## Why

`npm audit --omit=dev` in `apps/web-react` reported 11 high findings. All of
them came from one copy of `zod@3.22.4` (GHSA-mrhx-c7xc-m3w5, fixed only in
`zod >= 4.6.6`). It was pulled in by `@reown/appkit-wallet@1.8.19`, through:

- `@reown/appkit@1.8.19`;
- `@walletconnect/ethereum-provider@2.26.1`;
- `@wagmi/connectors@6.2.0`;
- `wagmi@2.19.5`.

The other `zod` users (`@coinbase/cdp-sdk`, `abitype` and others) already
resolve to `zod@4.6.7`.

## Upstream (checked 2026-12-07 with `npm view`)

| Package | Latest | `zod` |
| --- | --- | --- |
| `@reown/appkit-wallet` | 2.0.0 | **pins `3.22.4`** |
| `@reown/appkit`, `@reown/appkit-adapter-wagmi` | 2.0.0 | via `@reown/appkit-wallet` |
| `@walletconnect/ethereum-provider` | 2.26.1 | via `@reown/appkit` |
| `wagmi` / `@wagmi/connectors` | 3.7.12 / 8.2.5 | none directly |
| `@coinbase/cdp-sdk` | 1.64.0 | `^4.6.7` |
| `abitype` | 1.3.0 | peer `^3.22.0 \|\| ^4.0.0` |

Upstream has not moved to `zod >= 4.6.6`, so there is no upgrade that removes
the advisory. Moving to wagmi 3 or AppKit 2 would not fix it either.

## Compatibility

`@reown/appkit-wallet` uses `zod` only in `W3mFrameSchema.js` and
`W3mFrameTypes.js`, to validate messages between the app and the embedded
wallet frame. The calls it makes are `z.object`, `.extend`, `.or`, `.and`,
`z.literal`, `z.enum`, `z.string`, `z.number`, `z.boolean`, `z.array`, `z.any`,
`z.optional`, `.nullable`, the two-argument `z.record(key, value)` and
`.safeParse`. All of these keep their behaviour in zod 4. Under the override,
the schemas load and:

- accept a valid app event and a valid frame event;
- reject a wrongly typed payload and an unknown event type.

## Verification (local, 2026-12-07)

- `npm audit --omit=dev` (apps/web-react): **found 0 vulnerabilities** (was 11 high).
- `npm ls zod --all`: only `zod@4.6.7`.
- `npm run build:web`: built. The AppKit chunk is still emitted.
- `npm run test:browser:wallet` (server as in `scripts/release/build.mjs`): 32/32 checks passed.
- `npm run test:browser:depay`: 40 passed.

**Not verified:** a live WalletConnect / Reown pairing with a mobile wallet.
Production does set a WalletConnect project ID (`walletConnectProjectId` in
`https://openfi.cloud/runtime-config.js`), so the AppKit path is live there.
The pairing is listed as an owner action
(`docs/operations/PENDING_OWNER_ACTIONS.md`). Run it on the release that
carries this override.

## Removal

Delete the override when `@reown/appkit-wallet` depends on `zod >= 4.6.6`.
