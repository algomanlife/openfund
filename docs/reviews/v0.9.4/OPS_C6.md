# OPS C6 — SIWE and session tests

Main inspected before changes: `59c74cb9`. C6 was planned to run after C1. C1
(the wallet-library upgrade) is blocked upstream; see *Relation to C1* below.
These tests cover the server's sign-in path, which does not depend on the
browser wallet libraries, so they run now and will act as the regression gate
for C1.

## What already existed

`apps/backend/test/siwe.test.mjs` covers:

- a valid sign-in, the HttpOnly cookie, `/auth/me` and logout;
- a wrong signer and a garbage signature;
- nonce reuse, the wrong domain and wrong chains;
- one wallet per user, and the suspended user.

## Added: `apps/backend/test/siwe-session.test.mjs` (11 cases)

The suite runs in `test:all` and `test:security`. It uses real viem wallets,
the running test backend, and the isolated test database (only to age nonces
and sessions).

| # | Case | Expected |
| --- | --- | --- |
| 1 | Replay of an accepted signed message | 400 `nonce_reused`, no cookie |
| 2 | Unknown nonce / nonce past `expires_at` | 400 `unknown_nonce` / `nonce_expired` |
| 3 | Another wallet uses a nonce issued for wallet A | 400 `nonce_address_mismatch`; A can still use it |
| 4 | `issuedAt` 5 min ahead or 11 min old, `expirationTime` past, `notBefore` future | 400 `invalid_message_time`; a future `expirationTime` is accepted |
| 5 | URI on another host or a non-http(s) scheme; a domain that is not allowed | 400 `invalid_uri` / `invalid_domain` |
| 6 | `POST /auth/nonce` and `/auth/verify` from a foreign `Origin` | 403 `invalid_origin`; the nonce is not burned |
| 7 | Cookie flags outside production | `HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age` ≤ 30 days, no `Domain` |
| 8 | Session past `expires_at`; a forged session id | 401 (the row is stored by the SHA-256 of the id) |
| 9 | Two sessions for one wallet; logout one | Only that session ends |
| 10 | Two wallets | Each session sees only its own wallet and orders; a query parameter cannot switch user |
| 11 | Production-mode backend (`NODE_ENV=production`, `OPENFUND_ROLES=http`, same test DB) | `http://` message URI refused (`invalid_uri`); `https://` accepted; cookie has `Secure`, `HttpOnly`, `SameSite=Lax` |

Result, run locally against a test backend on a disposable database:
**11/11 pass**. No server code changed. No defect was found.

## Sign-in regression surface (for C1 review)

Any wallet-library upgrade (wagmi, RainbowKit, Reown/WalletConnect) must
re-check these areas:

1. **Server.** The SIWE message format from `viem/siwe` `createSiweMessage`:
   domain, URI, version, chainId 42161 and nonce. The server parses it with
   `parseSiweMessage` and recovers EOA signatures locally. EIP-1271 and
   ERC-6492 contract wallets go through the Arbitrum RPC. These suites cover
   it: `siwe.test.mjs` and `siwe-session.test.mjs`.
2. **Web, sign-in flow:**
   - `apps/web-react/src/wallet/` (`config.ts` `getDefaultConfig` and the
     injected-only fallback, `RainbowConnect.tsx`, `WalletPicker.tsx`);
   - the RainbowKit authentication adapter and the session reload after verify;
   - the Arbitrum-only `WALLET_CHAINS`.

   These browser tests cover it: `test-purchase-flow.cjs`,
   `test-terminal-completion.cjs`, `test-payment-resume.cjs` (A5) and
   `test-depay-checkout.cjs`, all with an EIP-6963 injected signer.
3. **WalletConnect v2 (mobile wallets).** Pairing, the QR/deep link, the
   reconnect after a page reload, and the chain switch to Arbitrum. No
   automated test covers this; it needs the production project ID and a real
   relay.
4. **Payment signing (Openfund Pay).** The `useWriteContract` ERC-20
   `transfer`, `useSwitchChain` to the payment network, and
   `usePublicClient` fee estimates (`OpenfundPay.tsx`).
5. **Disconnect and account change.** Wagmi `accountsChanged` and `disconnect`
   handling: the reconnect warning, and the session wallet mismatch shown as
   `wallet_mismatch` (A5 covers disconnect and reconnect).

## Relation to C1

- C1 cannot be completed as specified. wagmi 3 is the release that clears the
  advisories, and RainbowKit 2.2.11 (the latest) supports only wagmi `^2.9.0`.
- Even `@reown/appkit-wallet` 2.0.0 pins `zod` 3.22.4, and the zod advisory
  needs zod 4.6.6 or later.
- The decode-uri-component advisory reaches the app only through
  `@walletconnect/utils` 2.21 → `query-string` 7. WalletConnect 2.26.1 no
  longer depends on `query-string`.
- Details and options are recorded with C1.

## Not verified

- WalletConnect pairing with real mobile wallets.
- Contract-wallet (EIP-1271/ERC-6492) sign-in against the real Arbitrum RPC.
- The deployed cookie behind Cloudflare (`Secure` was verified on a local
  production-mode process).
