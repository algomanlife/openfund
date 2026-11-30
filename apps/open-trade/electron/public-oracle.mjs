/* Public market-data bridge for the sandboxed desktop renderer.
 * The custom app origin serves only these read-only Open Oracle routes.
 * Financial requests remain on the authenticated IPC boundary. */
import { backendOrigin, MAX_RESPONSE_BYTES } from "./policy.mjs";

const SIMPLE = new Set(["/api/oracle/markets", "/api/oracle/prices", "/api/oracle/stream"]);
const CANDLES = /^\/api\/oracle\/markets\/[A-Za-z0-9._-]{1,100}\/candles$/;

export async function publicOracleResponse(request, origin, { fetchImpl = fetch, maxBytes = MAX_RESPONSE_BYTES } = {}) {
  const url = new URL(request.url);
  if (url.protocol !== "open-trade:" || url.host !== "app" || url.username || url.password || url.hash)
    return new Response("", { status: 403 });
  if (request.method !== "GET") return new Response("", { status: 405 });
  const candles = CANDLES.test(url.pathname);
  if ((!SIMPLE.has(url.pathname) && !candles) ||
      [...url.searchParams.keys()].some(key => !candles || !["interval", "from", "to"].includes(key)))
    return new Response("", { status: 404 });
  if (!origin) return new Response("", { status: 503 });
  const stream = url.pathname === "/api/oracle/stream";
  try {
    const target = backendOrigin(origin) + url.pathname + url.search;
    const signal = stream ? request.signal : AbortSignal.any([request.signal, AbortSignal.timeout(15000)]);
    /* Do not forward renderer headers, cookies, authorization or redirects. */
    const response = await fetchImpl(target, {
      method: "GET", headers: { Accept: stream ? "text/event-stream" : "application/json" },
      redirect: "error", credentials: "omit", signal,
    });
    const headers = { "Content-Type": response.headers.get("content-type") || "application/json", "Cache-Control": "no-store" };
    if (stream) return new Response(response.body, { status: response.status, headers });
    const declared = Number(response.headers.get("content-length"));
    if (Number.isFinite(declared) && declared > maxBytes) {
      await response.body?.cancel();
      return new Response("", { status: 502 });
    }
    const reader = response.body?.getReader(), chunks = [];
    let size = 0;
    if (reader) for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) { await reader.cancel(); return new Response("", { status: 502 }); }
      chunks.push(value);
    }
    return new Response(Buffer.concat(chunks), { status: response.status, headers });
  } catch {
    return new Response("", { status: 502 });
  }
}
