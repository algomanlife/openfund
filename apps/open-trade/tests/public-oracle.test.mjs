import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { publicOracleResponse } from "../electron/public-oracle.mjs";

const appRequest = (path, init) => new Request("open-trade://app" + path, init);

test("desktop catalog, prices and candle reads reach the configured backend without renderer credentials", async () => {
  const seen = [];
  const bars = Array.from({ length: 120 }, (_, i) => ({ time: i * 3600000, open: 100, high: 102, low: 99, close: 101 }));
  const server = createServer((req, res) => {
    seen.push({ url: req.url, cookie: req.headers.cookie, auth: req.headers.authorization });
    res.writeHead(200, { "Content-Type": "application/json", "Set-Cookie": "private=not-for-renderer" });
    res.end(JSON.stringify({ data: req.url.includes("/candles") ? bars : [{ symbol: "BTC/USD" }] }));
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  try {
    const origin = "http://127.0.0.1:" + server.address().port;
    for (const path of ["/api/oracle/markets", "/api/oracle/prices", "/api/oracle/markets/BTC-USD/candles?interval=1h&from=0&to=500000000"]) {
      const response = await publicOracleResponse(appRequest(path, { headers: { Cookie: "secret=session", Authorization: "Bearer secret" } }), origin);
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("set-cookie"), null);
      const json = await response.json();
      assert.equal(json.data.length, path.includes("/candles") ? 120 : 1);
    }
    assert.equal(seen.length, 3);
    assert.ok(seen.every(r => !r.cookie && !r.auth));
    assert.equal(seen[2].url, "/api/oracle/markets/BTC-USD/candles?interval=1h&from=0&to=500000000");
  } finally { await new Promise(resolve => server.close(resolve)); }
});

test("market bridge refuses writes, private endpoints, foreign origins and unexpected query fields before fetching", async () => {
  let calls = 0;
  const options = { fetchImpl: async () => { calls++; throw Error("must not fetch"); } };
  for (const request of [
    appRequest("/api/oracle/markets", { method: "POST" }),
    appRequest("/admin/withdrawals"),
    appRequest("/api/oracle/admin"),
    appRequest("/api/oracle/markets/BTC-USD/candles?url=https://evil.example"),
    appRequest("/api/oracle/prices?token=secret"),
    new Request("https://evil.example/api/oracle/prices"),
    new Request("open-trade://evil/api/oracle/prices"),
    appRequest("/api/oracle/markets/%2Fadmin/candles"),
  ]) assert.ok((await publicOracleResponse(request, "https://openfi.cloud", options)).status >= 400);
  assert.equal(calls, 0);
});

test("public bridge preserves upstream failures, omits credentials and refuses redirects", async () => {
  let captured;
  const response = await publicOracleResponse(appRequest("/api/oracle/markets"), "https://openfi.cloud", {
    fetchImpl: async (url, options) => { captured = { url, options }; return new Response('{"error":"unavailable"}', { status: 503 }); },
  });
  assert.equal(response.status, 503);
  assert.equal(captured.url, "https://openfi.cloud/api/oracle/markets");
  assert.equal(captured.options.redirect, "error");
  assert.equal(captured.options.credentials, "omit");
  assert.deepEqual(captured.options.headers, { Accept: "application/json" });
  assert.equal((await publicOracleResponse(appRequest("/api/oracle/markets"), "", { fetchImpl: () => assert.fail() })).status, 503);
  assert.equal((await publicOracleResponse(appRequest("/api/oracle/markets"), "https://openfi.cloud", { fetchImpl: async () => { throw Error("redirect or network error"); } })).status, 502);
});

test("public market responses have a byte limit for declared and streamed bodies", async () => {
  for (const headers of [{ "Content-Length": "100" }, {}]) {
    const response = await publicOracleResponse(appRequest("/api/oracle/markets"), "https://openfi.cloud", {
      maxBytes: 8, fetchImpl: async () => new Response("123456789", { headers }),
    });
    assert.equal(response.status, 502);
  }
});

test("oracle SSE remains streamed and does not forward private response headers", async () => {
  const response = await publicOracleResponse(appRequest("/api/oracle/stream"), "https://openfi.cloud", {
    fetchImpl: async (_url, options) => {
      assert.equal(options.headers.Accept, "text/event-stream");
      return new Response("event: prices\\ndata: {}\\n\\n", { headers: { "Content-Type": "text/event-stream", "Set-Cookie": "private=1" } });
    },
  });
  assert.equal(response.headers.get("content-type"), "text/event-stream");
  assert.equal(response.headers.get("set-cookie"), null);
  assert.ok((await response.text()).startsWith("event: prices"));
});
