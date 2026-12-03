# OPS N5 — logging, tracing, pool exhaustion, readiness and liveness

Main inspected: `2398736dba6f8385cbc4842b879166c5f7136c76`. Before: unhandled errors were written with
`console.error(err)` (whole error objects, which can include query values in
PostgreSQL `detail`); requests carried no id; `/health` and `/ready` each ran
their own unbounded `SELECT 1`; nothing reported connection-pool pressure.

## Changes (`apps/backend/logger.js`)

- **Structured logs:** one JSON line per event (`ts`, `level`, `event`, fields).
  Field names naming a password, secret, token, key, signature, cookie,
  authorization, credential or database/RPC URL are replaced by `[redacted]`;
  values shaped like `scheme://user:password@host`, a bearer token, a 64-hex key
  or a JWT are redacted too. Query strings are never logged.
- **Tracing:** every request gets `req.id` and an `X-Request-Id` response header
  (a well-formed incoming id is kept). Server errors and requests slower than
  1 s are logged with the id, method, path, status and duration; unhandled
  errors are logged by code, constraint and status — never `detail`.
- **Pool exhaustion:** `/ready` reports `pools.api` and `pools.loop`
  (`max`, `total`, `idle`, `inUse`, `waiting`, `saturated`), and the admin
  metrics raise `db_pool_saturated` when requests wait with every connection in use.
- **Readiness and liveness:** `/health` (Render's health check) and `/ready` use
  the same 3-second bounded database check, so they agree and neither hangs on a
  saturated pool; `/live` reports the process only (no dependency).

## Verification

- `test/logging.test.mjs` (in `test:all`): 6 pass — redaction by name and value,
  error fields without query values, request ids kept/replaced and 5xx/slow lines
  without the query, pool saturation alert, bounded check, shared check.
- Booted backend: `/health` 200, `/live` 200, `/ready` with `pools`, incoming
  `X-Request-Id: trace-abcdef12` echoed.
- Full backend suite (CI backend job mirrored locally): exit 0, zero failures.
