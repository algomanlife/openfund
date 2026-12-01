# ADR 0075 — Public read-only support by reference

- Status: Accepted by the owner (Task SP, 2026-12-02); source only, not deployed.
- Extends: [ADR 0029](0029-reward-lifecycle-and-support-queue.md).

## Context

Anonymous submissions have no wallet account, so wallet-scoped inbox reads
cannot deliver their operator replies. Support is internal and no email service
will be added for this flow. The owner chose the existing random reference as
the only credential for unauthenticated reading.

## Decision

- Add public `GET /support/threads/:reference`. Any holder can read the original
  submission and every reply, including closed threads, without a wallet.
- Reuse `readSupportThread(..., false)` for all message content. Expose only
  subject, department, status, creation time and messages with role, message and
  timestamp. No operator identity, contact details, linked identifiers or internal
  fields are returned. User-authored text is displayed as text.
- Use the existing shared PostgreSQL IP limiter: 30 requests per 60 seconds,
  shared across references. Rate-limit before reference validation and lookup.
  Unknown and malformed references both perform one indexed lookup and return
  the same JSON 404. This is comparable work, not a strict wall-clock guarantee.
- Disable caching and referrer disclosure; return static errors without forwarding
  or logging database exceptions. No list endpoint or read-cursor mutation.
- Contact lookup is read-only in all eight locales and tells visitors to keep the
  reference private. Follow-ups stay authenticated and wallet-owned through the
  existing inbox; connecting a wallet does not claim an anonymous request.
- Preserve operator routes, schema and the reference generation algorithm.

## Consequences

The reference is a bearer read credential: anyone receiving it can read the
conversation. Messages may themselves contain information the submitter chose
to write. The public API must never add private database columns. Existing
limiter outage behavior (per-process memory fallback) is retained. Regression
coverage asserts every forbidden field, complete projection, uniform misses,
database-work blocking and anonymous operator-reply delivery. The browser suite
uses a real disposable backend across eight locales. No deployment is authorized.
