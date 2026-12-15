import test from "node:test";
import assert from "node:assert/strict";
import {
  backendOrigin,
  validateRequest,
  retryDelay,
  acceptSnapshot,
  instrumentPrice,
  cancellationOutcome,
  trustedFrame,
} from "../electron/policy.mjs";
test("backend configuration rejects credential-bearing, insecure and path URLs", () => {
  for (const url of [
    "http://example.com",
    "file:///tmp/x",
    "https://u:p@host",
    "https://host/path",
    "https://host/?secret=x",
  ])
    assert.throws(() => backendOrigin(url));
  assert.equal(backendOrigin("https://openfi.cloud"), "https://openfi.cloud");
  assert.equal(backendOrigin("http://127.0.0.1:9011"), "http://127.0.0.1:9011");
});
test("renderer cannot reach arbitrary paths, inject queries or submit without a duplicate guard", () => {
  for (const r of [
    { method: "GET", path: "https://other.test" },
    { method: "GET", path: "/auth/me?x=1" },
    { method: "POST", path: "/internal/inject-price" },
    { method: "POST", path: "/trading/order", body: {} },
    { method: "GET", path: "/trading/state", account: "../admin" },
  ])
    assert.throws(() => validateRequest(r));
  assert.equal(
    validateRequest({
      method: "POST",
      path: "/trading/order",
      key: "00000000-0000-4000-8000-000000000001",
      body: { margin: 10 },
    }).path,
    "/trading/order",
  );
});
test("reconnect delay is bounded and snapshots do not move backwards", () => {
  assert.equal(retryDelay(100), 30000);
  assert.equal(acceptSnapshot({ as_of: 200 }, { as_of: 100 }), false);
  assert.equal(acceptSnapshot(null, { as_of: 200 }), true);
  assert.equal(acceptSnapshot(null, { as_of: "bad" }), false);
});
test("only the packaged application origin is trusted", () => {
  assert.equal(trustedFrame("open-trade://app/index.html"), true);
  for (const u of [
    "https://app/index.html",
    "open-trade://evil/index.html",
    "file:///app/index.html",
    "invalid",
  ])
    assert.equal(trustedFrame(u), false);
});

test("cancellation recovery only resolves the exact owned terminal order", () => {
  const id = "a".repeat(36), account = "b".repeat(36);
  const path = "/trading/orders/" + id;
  assert.throws(() => validateRequest({ method: "GET", path }));
  validateRequest({ method: "GET", account, path });
  assert.throws(() => validateRequest({ method: "POST", account, path }));
  for (const status of ["cancelled", "filled", "rejected"]) {
    const row = { id, account_id: account, status };
    assert.equal(cancellationOutcome(row, id, account), status);
    assert.equal(cancellationOutcome(row, id, "other"), null);
    assert.equal(cancellationOutcome(row, "other", account), null);
  }
  assert.equal(cancellationOutcome({ id, account_id: account, status: "pending" }, id, account), null);
});

test("quotes and protection levels preserve market precision", () => {
  assert.deepEqual([1.08342, 1.0831, 1.0847].map(v => instrumentPrice(v, 5)), ["1.08342", "1.08310", "1.08470"]);
  assert.equal(instrumentPrice("0.000018", undefined), "0.000018");
  assert.equal(instrumentPrice(null, 5), "—");
});

test("challenge recovery distinguishes selection and trading IDs across restart", () => {
  const selection = { type: "challenge", id: "challenge", tradingAccountId: "demo" };
  const row = { id: "o", account_id: "demo", status: "cancelled" };
  assert.equal(cancellationOutcome(row, "o", selection), "cancelled");
  assert.equal(cancellationOutcome(row, "o", selection, "demo"), "cancelled");
  assert.equal(cancellationOutcome(row, "o", selection, "previous"), null);
  assert.equal(cancellationOutcome(row, "o", { ...selection, tradingAccountId: null }), null);
  assert.equal(cancellationOutcome(row, "o", { type: "free_trial", id: "demo" }), "cancelled");
});

test("a protection reply can be resolved by an exact closed trade only", async () => {
  const { closedProtectionTarget } = await import("../electron/policy.mjs");
  for (const ofExitReason of ["sl", "tp", "manual"]) {
    const trade = { ofExitReason, ofClosedAt: new Date().toISOString(), ofPositionId: "p", accountId: "a", ofStatus: "closed" };
    assert.equal(closedProtectionTarget(trade, "p", "a"), ofExitReason);
    for (const invalid of [null, { ...trade, accountId: "b" }, { ...trade, ofPositionId: "q" }, { ...trade, ofStatus: "open" }])
      assert.equal(closedProtectionTarget(invalid, "p", "a"), null);
  }
});
