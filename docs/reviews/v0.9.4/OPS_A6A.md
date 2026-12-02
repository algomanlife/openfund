# OPS A6a — checkout clarity

Main inspected: `2398736dba6f8385cbc4842b879166c5f7136c76`. Already present and left unchanged: the FIX2 Terms
acceptance control; the network selector; for a wallet payment the exact
amount, network, wallet balance, estimated fee and request expiry, a
wrong-wallet alert and a "Switch network and pay" button; for a manual transfer
the full treasury address with copy and explorer links, the token contract and
the Solana memo.

Added for the wallet payment (`src/features/purchase/OpenfundPay.tsx`):

- an explicit **wrong-network alert** (`role="alert"`) naming the wallet's network
  and the payment's network, shown before the intent exists and after it, until
  the transaction is sent;
- a **Token** line (symbol);
- the **full** token contract and treasury addresses (they were shortened to
  `0x1234…abcd`), with a copy button for the treasury.

Two new strings, translated in the six added locales (AI-written, listed in the
translation review).

## Verification

`components-wallet-payment.test.mjs` 3 pass; `test:components` 79; `test:checkout`
15; `test:content-registry` 21; `i18n-sources --check` complete; typecheck 0.
Not run: a browser run with a connected wallet (the summary needs a signed-in
wallet); the browser checkout suites run in CI.
