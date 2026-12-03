# OPS C7 — CSRF, CORS, security headers and CSP

Main inspected: `1baefe20b284d4a10ce19c9cae7c670d2a7d018f`. Existing coverage: `security-pentest.test.mjs` PT-06
(four POST routes from a foreign origin, one GET, one preflight, cookie flags) and
PT-09 (headers on `/` and `/auth/me`). Not covered on main: every state-changing
route, every response kind, look-alike origins, the CSP directive content, and
Backstage. Added as `apps/backend/test/web-security.test.mjs` (in `test:all`,
which CI runs against the booted backend).

## What the matrix asserts

| Area | Assertion |
| --- | --- |
| CSRF | Every POST/PUT/PATCH/DELETE route literal in `apps/backend/*.js` (143), with its own method plus POST and DELETE, from a foreign `Origin` and a forged cookie → `403 invalid_origin` before any handler |
| CORS | Foreign, `null` and look-alike origins (`openfi.cloud.attacker.example`, `localhost:8080.attacker.example`) never get `Access-Control-Allow-Origin` or credentials, on GET or preflight |
| Headers | Page, API, 404, 4xx error and static asset all carry `nosniff`, `strict-origin-when-cross-origin`, the Permissions-Policy, no `X-Powered-By` |
| CSP | `default-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors` without a wildcard, no inline script and no wildcard script origin; API responses never get `'unsafe-eval'` |
| Cookie | `HttpOnly`, `SameSite=Lax`, `Path=/` |
| Backstage | `default-src 'none'`, `frame-ancestors 'none'`, `base-uri 'none'`, `no-referrer`, `noindex`, `no-store` on page, API and 404; a foreign-origin POST is 403 |

## Results

- Local backend (disposable database): 6 pass.
- Negative control: with `https://attacker.example` added to `CORS_ORIGINS`, the
  CSRF and CORS tests fail, as they must.
- No code change was needed: the implementation already meets every assertion.

## Findings recorded, not changed (owner or follow-up decision)

1. `connect-src` and `img-src` allow any `https:` origin. Wallet relays, RPC
   endpoints and CMS images rely on it; narrowing needs an inventory of wallet
   connectors (relates to O12, MetaMask SDK) and is a separate change.
2. `style-src 'unsafe-inline'` (Vite and component styles; documented in `server.js`).
3. No `Cross-Origin-Opener-Policy`. `same-origin-allow-popups` would isolate the
   site from cross-origin openers while keeping wallet pop-ups; it needs a wallet
   sign-in regression pass (C6 surface) before it is set.
4. CSRF protection is the Origin check plus `SameSite=Lax`; a request without
   `Origin` is not refused (browsers send `Origin` on cross-site POST).
5. HSTS is set only in production and without `preload`.
