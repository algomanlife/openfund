# Community news (X)

Prominent public posts from X about the selected market, in the terminal's
market-data panel beside Book and Trades. Third-party opinions for display
only; official news is the [economic calendar](ECONOMIC_CALENDAR.md). Decision
and limits: [ADR 0090](../decisions/0090-community-news-from-x.md).

## Which markets

| Market group | Offered | Search |
| --- | --- | --- |
| Forex | every pair | pair name, `EUR/USD` form, cashtag and hashtag |
| Commodities | gold, silver, platinum, palladium, copper, WTI, Brent, natural gas | contract name and price phrases |
| Stocks | every listed ticker | cashtag (`$NVDA`) |
| Crypto | BTC and ETH only | cashtag and name |
| Other crypto, indices | no | — |

Searches cover English originals of the last seven days, without replies,
reposts or ads.

## Turning it on

1. Create a project in the [X developer console](https://console.x.com), add
   credit, set a spending limit there and describe the use truthfully: showing
   public posts to visitors of a trading website.
2. Put the app's bearer token in `X_BEARER_TOKEN` on the `openfund` service in
   Render. Never in Git, chat or an issue.
3. Optionally change `X_DAILY_POSTS`, the largest number of posts to pay for
   per UTC day (default 500; below 25 turns the feature off).
4. Open a covered market, choose the Community tab and compare a post with the
   original on X.

Remove the token to turn it off: the tab disappears.

## API

| Route | Answer |
| --- | --- |
| `GET /api/community-news/markets` | `{ markets }`: covered symbols; empty while off |
| `GET /api/community-news?market=XAU/USD` | `{ state, posts, updatedAt }`; `state` is `ready` or `stale` (200) or `unavailable` (503); 404 for a market that is not covered |

## Operation

- Tables: `community_news_cache` (one copy per topic, deleted after 23 hours)
  and `community_news_usage` (posts per UTC day, kept 90 days).
- A topic is requested at most every two hours, and 15 minutes after a failure.
- Failures are logged as `[community-news] <topic> refresh failed:
  community_provider_status_<code>`: 401 or 403 means the token or its access
  level, 402 missing credit, 429 X's rate limit.
- When the daily limit is used, stored copies are served until they expire.

## Tests

```sh
DATABASE_URL=postgres://…/openfund_ci npm --prefix apps/backend run test:community-news
npm --prefix apps/web-react run test:components
TEST_FRONTEND_URL=http://localhost:8080 npm run test:browser:community-news
```

They use synthetic posts and never contact X.
