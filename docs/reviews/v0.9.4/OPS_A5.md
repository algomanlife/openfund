# OPS A5 — Resume a wallet payment after a refresh and a wallet reconnect

Main inspected before changes: `a97f6f963cd4d1489e0449e96c436fa68674834c`.

## What is checked

`e2e/test-payment-resume.cjs` (`npm run test:browser:payment-resume`, CI step
*Wallet payment resume after refresh and wallet reconnect* in the `api` backend
part). The script starts its own backend on the job's disposable database, with
these settings:

- placeholder `PURCHASE_PAYMENT_RECEIVER`/`TOKEN`/`DECIMALS`, so the wallet
  method is offered;
- the in-memory mock RPC (`e2e/helpers/mock-evm-rpc.cjs`) as `PURCHASE_RPC_URL`.

It signs in with a disposable EIP-6963 signer. For `eth_sendTransaction` the
signer returns a synthetic hash. Nothing is broadcast and no chain is written.

| # | Scenario | Assertions |
| --- | --- | --- |
| 1 | The wallet returns a hash, and the connection drops before the server is told. Then the page reloads. | The hash is saved first. The server has no attempt with that hash. After the reload, the same hash is submitted, the saved copy is cleared, and the page shows the submitted transaction. |
| 2 | Refresh | `?order=<id>` resumes the same order, and there is exactly one open order. The server records exactly one payment attempt with the hash. |
| 3 | The same hash is re-sent after a reload. | The server accepts it again (202). No second attempt is added. The saved copy is cleared. There is still one open order. |
| 4 | The wallet extension drops the site connection, then reconnects. | The reconnect warning is shown and the order stays on the page. After reconnecting, the session is valid, the same order is resumed and the warning is gone. No order is created and there are no page errors. |

## Defect found and fixed

On every fresh load, checkout starts with every payment method marked off,
until `/purchases/plans` answers. The fallback effect then switched the
selected method from *Pay with Wallet* to *Manual Transfer* and never switched
back. So an order resumed after a refresh or a wallet reconnect opened on
Manual Transfer. The wallet component, which re-sends a transaction hash saved
before the page closed, was never mounted. The buyer's transfer could be on
chain while the order showed nothing submitted.

`CheckoutPage.tsx` now applies the fallback only after the payment methods have
loaded. Without the fix, scenario 1 fails: the page opens on Manual Transfer
and the saved hash stays in storage. With the fix, all 21 checks pass.

## Results (local)

- `DATABASE_URL=…/openfund_a5_test node e2e/test-payment-resume.cjs` (self-started backend, mock chain): exit 0, 21/21.
- The same run against a separately started server (`TEST_FRONTEND_URL`): 21/21.
- `tsc` for the web app: exit 0.

## Not verified

- No real wallet extension, and no real chain or transaction. On-chain
  verification of the submitted hash is out of scope; the payment watcher would
  reject the synthetic hash.
- Not run: mobile WalletConnect deep-link returns, and DePay resume (covered by
  `test:browser:depay`).
