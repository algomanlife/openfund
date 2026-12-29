# ADR 0093 — One page-title system

- **Status:** Accepted
- **Date:** 2026-12-29
- **Contract:** [PAGE_TITLES.md](../website/PAGE_TITLES.md)

## Context

Each page wrote `document.title` itself and put the previous title back when it
closed. A page that wrote nothing, such as the terminal, kept the title of the page
before it. Application routes were served as plain "Openfund", titles followed
several formats, and error pages had two languages. The owner asked for a title per
page in every language, the open symbol with its live price in the terminal and Open
Chart, and a structure that new pages must follow.

## Decision

1. The address decides the title. One registry, keyed by route view, holds each page name in all eight locales; one module writes `document.title`.
2. A page can only add an item name or, on trading and chart pages, the open market. Both end with the address that set them.
3. The chart and terminal documents report their quote to the page. They do not set titles.
4. The server's titles are generated from the same registry and checked in CI.
5. A price that has stopped updating is marked with `⏸`.

## Consequences

- A route without a name in every locale fails the type check and the tests.
- `seo-pages.json` no longer holds titles. The suffix that named the language of a repeated title is gone; the names themselves are distinct.
- Per-item pages carry only the page name in the server's HTML.
- Names added for Spanish, French, German, Russian, Arabic and Chinese have not been reviewed by native speakers.
