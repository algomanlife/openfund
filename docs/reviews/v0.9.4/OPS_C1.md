# OPS C1 — Wallet-library advisories (wagmi / RainbowKit / Reown)

Status: **Owner decision 2026-12-03: accept the Reown licence (option 1)** —
implemented by the follow-up pull request ([ADR 0078](../../decisions/0078-reown-walletconnect-community-license.md)).
The original record below was written at `b6c76eb1`.

## Goal

Clear the `zod` and `decode-uri-component` advisories reported by `npm audit`
in `apps/web-react` (20 high findings on main, all in the wallet stack). Then
list the sign-in regression surface for C6 and check the licence of every new
transitive package.

## Findings

| Advisory | Path on main | Upstream fix available? |
| --- | --- | --- |
| `zod` < 4.6.6 (GHSA-mrhx-c7xc-m3w5, memory exhaustion validating oversized collections) | `@reown/appkit-wallet` (pins `zod` 3.22.4), `abitype`, `@coinbase/cdp-sdk` | **No.** The latest `@reown/appkit-wallet` (2.0.0) still pins `zod` 3.22.4. |
| `decode-uri-component` ≤ 0.5.0 (GHSA-vcc3-ghjq-m6fr, DoS on malformed percent-encoding) | `@walletconnect/utils` 2.21 → `query-string` 7 | Only via WalletConnect ≥ 2.23, which drops `query-string`. |
| WalletConnect / Reown chain (`@walletconnect/*` ≤ 2.21.x, `@reown/appkit*`) | `wagmi` 2.19.5 → `@wagmi/connectors` 6.2.0 → `@walletconnect/ethereum-provider` 2.21.1 | Same as above. |

- **wagmi 3 is not a route.**
  - RainbowKit 2.2.11, the latest release (2026-05-06), declares
    `wagmi ^2.9.0`.
  - wagmi 3's connectors (8.2.5) still accept
    `@walletconnect/ethereum-provider ^2.21.1`.
  - Moving to wagmi 3 therefore means replacing RainbowKit, and on its own it
    clears neither advisory.
- **Exposure.** All of this is browser-side code.
  - No zod code is present in the production bundle: no zod error strings in
    `react/assets`, and the AppKit embedded-wallet frame is not shipped.
  - `decode-uri-component` runs only while WalletConnect parses its own pairing
    URIs.
  - Neither runs on the server or handles another user's input.

## What was tried

`overrides: { "@walletconnect/ethereum-provider": "2.26.1" }` on wagmi 2 and
RainbowKit 2. The change was measured, then reverted. Results:

- `npm audit`: 20 → 13 high. `decode-uri-component`, `query-string` and the
  WalletConnect core advisories are cleared; `zod` remains.
- `tsc` 0, production build 0, `npm run test:web` 0.
- Injected-wallet journeys:
  - `test-purchase-flow.cjs`: 19 PASS
  - `test-payment-resume.cjs`: 21/21
  - `test-wallet-connect.cjs`: 32/32
- WalletConnect smoke test with a placeholder project ID: the RainbowKit modal
  and the "Mobile wallet (WalletConnect)" option behave the same as on main,
  with no page errors. Pairing cannot be verified without the production
  project ID and a real relay.

**Licence check, the blocker.** 67 packages are added or changed (licence
inventory:
[`c1/walletconnect-2.26.1-lock-diff-licences.json`](c1/walletconnect-2.26.1-lock-diff-licences.json)).

- 37 are permissive (MIT, ISC, Apache-2.0, BSD-3-Clause, BlueOak-1.0.0).
- **30 are under "SEE LICENSE IN LICENSE.md"**: the *Reown Community License
  Agreement* (AppKit) and the *WalletConnect Community License Agreement*.

On main the same packages (`@reown/appkit` 1.7.8,
`@walletconnect/*` 2.21.1) are **Apache-2.0**. The new licences:

- are proprietary community licences;
- require a **paid commercial licence above 500 monthly active users** (a MAU
  is a unique wallet that connects in 30 days) or above an RPC threshold that
  Reown sets at its discretion;
- **assign to Reown the rights in any modification** of the kit;
- can be terminated.

Adopting them is a legal and commercial decision, not an engineering one.
AGENTS.md also requires upstream licensing to be preserved and reviewed. The
override was therefore **not** committed.

## Options for the owner

1. **Accept the Reown/WalletConnect Community License.** Budget for a
   commercial licence above 500 monthly wallets and ship the override above.
   Before release, verify WalletConnect pairing on staging with the real
   project ID.
2. **Stay on the Apache-2.0 versions** (current main) and record the residual
   browser-side advisories as accepted risk with the exposure above. Re-check
   when RainbowKit supports wagmi 3, or if Reown publishes an Apache-licensed
   fix.
3. **Drop WalletConnect.** Keep only injected wallets (MetaMask, Rabby and
   other EIP-6963 wallets). Mobile users would lose WalletConnect pairing. The
   AppKit packages (and with them the zod and decode-uri-component paths)
   would leave the bundle, but `@wagmi/connectors` would still install them
   unless the connectors are replaced. This is a product decision.

## Sign-in regression surface

Recorded in `OPS_C6.md` (OPS C6 pull request, section "Sign-in regression surface"):
the server SIWE format, the web sign-in flow, WalletConnect pairing, Openfund
Pay signing, and disconnect and account change. The C6 suite
(`apps/backend/test/siwe-session.test.mjs`) and the browser journeys above are
the gate for whichever option is chosen.

## Owner decision and implementation (2026-12-03)

The owner chose option 1. On `3db6e29d`:

- `apps/web-react/package.json` adds
  `overrides: { "@walletconnect/ethereum-provider": "2.26.1" }`.
- `npm audit` goes from 20 to 13 high findings. `decode-uri-component` is no
  longer installed; zod remains.
- The licence texts ship in `apps/web-react/public/assets/notices/`. They are
  listed in `THIRD_PARTY_NOTICES.md`, `docs/legal/LICENSING.md` (inventory and
  legal-review item 2a) and `docs/legal/DEPENDENCY_LICENSES.md` (regenerated).
- [ADR 0078](../../decisions/0078-reown-walletconnect-community-license.md) records
  the decision.

Still open:

- verify WalletConnect pairing on staging with the production project ID
  before release;
- track monthly WalletConnect wallets and contract a commercial licence before
  500 MAU.
