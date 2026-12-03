# OPS D4 — Backstage CSRF, XSS, session expiry and lockout

Main inspected: `2398736dba6f8385cbc4842b879166c5f7136c76`. All four controls already exist in
`apps/backstage/operations/server.js` and `public/app.js`; `server.test.js`
covered a missing CSRF token, the 30-minute idle expiry, logout and the lockout
after ten failures. Added: `operations/test/session-security.test.js` (run by
`npm --prefix apps/backstage test` in the CI web job).

| Control | Implementation | New assertion |
| --- | --- | --- |
| CSRF | Same-origin `Origin` check on every POST, per-session `X-CSRF-Token`, `SameSite=Strict` `__Host-` cookie | A valid token from a foreign Origin, no token, and another session's token are refused; refused requests do not end the session |
| Session expiry | 30-minute idle, 8-hour absolute, one session per operator | Continuous activity keeps a session alive only until 8 hours; signing in again ends the previous session |
| Lockout | 10 failures per account name per 5 minutes, 100 overall, 2 concurrent hashes | The locked name is refused even with the right password, another name is not locked, the lock lifts after the window |
| XSS | One DOM builder that appends strings as text nodes; CSP `default-src 'none'; script-src 'self'; frame-ancestors 'none'` | No `innerHTML`/`outerHTML`/`insertAdjacentHTML`/`document.write`/`eval`/`new Function` in the console scripts, no inline script in `index.html`, the text-node builder is present, and the policy is on page, API and 404 responses |

## Results

- Backstage suite: 34 pass (29 existing + 5 new). No code change was needed.
- First run: the CSRF test used a session after signing in again, which had
  (correctly) ended it; the test order was fixed.

The backend step-up for money-moving calls is OPS D3 (#321).
