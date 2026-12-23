# ADR 0090 — Community news from X in the terminal

- Status: Requested by the owner (2026-12-23: show prominent, high-engagement
  X posts about the selected market beside the order book, apart from the
  official news). The design below is the implementation proposed for that
  request; it is accepted when the owner merges it. Not released or deployed,
  and off until the owner sets an X API credential.
- Extends: the market-data panel of the terminal (Book, Trades). The official
  economic calendar ([ADR 0079](0079-single-source-news-calendar.md)) is
  unchanged and stays in News & info.

## Context

Traders read what others say about a market on X. The owner wants that next to
the order book for forex, commodities (gold, silver…), stocks, and only BTC and
ETH among cryptocurrencies. X sells access to its posts per post returned, and
its developer terms limit how posts may be stored and shown.

## Decision

1. **Official API only.** The backend calls X API v2 recent search with the
   owner's bearer token (`X_BEARER_TOKEN`, a Render secret). There is no
   scraping and no third-party reseller. Without the token the tab is not
   offered at all; posts are never invented.
2. **Coverage is decided by the server** (`communityTopic` in
   `apps/backend/community-news.js`): forex pairs, listed commodities, stocks
   by cashtag, BTC and ETH. Other cryptocurrencies and indices have no tab.
3. **Prominence.** X ranks by relevancy. Posts with fewer than 10 likes and
   2,000 views are dropped, as are replies, reposts, sensitive or withheld
   posts, links to messenger groups and cashtag lists. The rest is ordered by
   reactions and views, at most two posts per author and twelve in all. No
   sentiment is computed: a bullish/bearish figure would need a source we do
   not have.
4. **Cost ceiling.** A topic is fetched only when somebody opens it, at most
   every two hours, and one copy in PostgreSQL serves every visitor and
   instance. `X_DAILY_POSTS` (default 500) is a hard daily limit, reserved
   before each request.
5. **Copies are short-lived.** X requires posts deleted there to disappear
   within 24 hours. A copy is never served after 23 hours and is then deleted.
6. **Posts are drawn outside the frame.** X's developer agreement forbids its
   content inside an iframe, and the trading workspace is one. The tab and an
   empty reserved space live in the workspace; the React shell draws the posts
   in the page itself over that space, and removes them while a dialog or menu
   of the workspace lies over it.
7. **Display.** Full, unaltered text, author name, handle and picture, the time
   linked to the post, the X logo, and a note that these are third-party views
   and neither official news nor investment advice.
8. Nothing here reaches prices, orders, news rules or eligibility.

## Consequences

- The owner needs an X developer account with pay-per-use credit. At the
  published third-party figures of late 2026 ($0.005 per post and $0.010 per
  author record) the default limit costs at most about $7.50 a day; X's own
  console shows the real price and can cap spending.
- The visitor's browser loads author pictures from `pbs.twimg.com` (without a
  referrer) when the tab is open.
- `docs.x.com` could not be opened from the build environment. The terms and
  the API shape were read through search excerpts of the official pages, and
  the first real request has not been made. Check both when the credential is
  added: [developer agreement](https://docs.x.com/developer-terms/agreement),
  [display requirements](https://docs.x.com/developer-terms/display-requirements),
  [recent search](https://docs.x.com/x-api/posts/search-recent-posts).
- X removed engagement operators from recent search, so quiet posts are paid
  for and then dropped.

## Alternatives rejected

- Official X embeds: they are iframes with third-party scripts, which the
  site's Content-Security-Policy excludes.
- Rendering inside the workspace frame: against the agreement.
- AI summaries as on other platforms: another paid provider, and a summary is
  not the author's text.
