/* Community news (ADR 0090). Synthetic posts only; no request leaves the process.
   Needs a loopback *_test or *_ci PostgreSQL. */
import test, { after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import express from 'express'
import pg from 'pg'
import { CommunityNews, communityNewsRoutes, communityTopic, normalizePosts, dailyPostBudget, COMMUNITY_MAX_AGE, COMMUNITY_RETRY, COMMUNITY_TTL, PAGE_SIZE } from '../community-news.js'

const url = process.env.DATABASE_URL ? new URL(process.env.DATABASE_URL) : null
if (!url || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) || !/_(test|ci)$/.test(url.pathname))
  throw Error('Community news tests require a loopback *_test or *_ci DATABASE_URL')
const pool = new pg.Pool({ connectionString: url.href })
const schema = readFileSync(new URL('../schema.sql', import.meta.url), 'utf8')
for (const [ddl] of schema.matchAll(/CREATE TABLE IF NOT EXISTS community_news_\w+ \([\s\S]*?\n\);/g)) await pool.query(ddl)
beforeEach(() => pool.query('TRUNCATE community_news_cache, community_news_usage'))
after(() => pool.end())

const markets = new Map([['XAU/USD', { group: 'commodities' }], ['BTC/USD', { group: 'crypto' }], ['SOL/USD', { group: 'crypto' }]])
const post = (id, extra = {}) => ({ id: String(id), author_id: '1', text: `Synthetic post ${id}`, created_at: '2026-12-20T10:00:00.000Z',
  public_metrics: { like_count: 50, retweet_count: 1, quote_count: 0, reply_count: 2, impression_count: 5000 }, edit_history_tweet_ids: [String(id)], ...extra })
const users = [{ id: '1', name: 'Synthetic', username: 'synthetic_a', profile_image_url: 'https://pbs.twimg.com/profile_images/1/a_normal.jpg' },
  { id: '2', name: 'Other', username: 'synthetic_b', profile_image_url: 'https://evil.example/a.jpg' }]
const feed = data => ({ data, includes: { users } })
const quiet = { warn() {}, error() {} }
function setup({ data = [post(1)], status = 200, dailyPosts, token = 'synthetic-token' } = {}) {
  const state = { now: Date.parse('2026-12-20T12:00:00Z'), calls: [], data, status }
  const make = () => new CommunityNews({ pool, token, dailyPosts, markets: () => markets, now: () => state.now, log: quiet,
    fetch: async (target, options) => { state.calls.push({ url: new URL(target), options }); return new Response(JSON.stringify(state.status === 200 ? feed(state.data) : { title: 'refused' }), { status: state.status }) } })
  return { state, make, service: make() }
}
const used = async () => (await pool.query('SELECT coalesce(sum(posts),0)::int AS n FROM community_news_usage')).rows[0].n

test('only forex, commodities, stocks, BTC and ETH have a topic', () => {
  const key = (symbol, group) => communityTopic(symbol, { group })?.key ?? null
  assert.equal(key('EUR/USD', 'forex'), 'forex:EURUSD')
  assert.equal(key('XAU/USD', 'commodities'), 'commodity:gold')
  assert.equal(key('XAG/USD', 'commodities'), 'commodity:silver')
  assert.equal(key('WTI/USD', 'commodities'), 'commodity:wti')
  assert.equal(key('NVDA/USD', 'stocks'), 'stock:NVDA')
  assert.equal(key('NVDA_1/USD', 'stocks'), 'stock:NVDA')
  assert.equal(key('BTC/USD', 'crypto'), 'crypto:BTC')
  assert.equal(key('ETH/USD', 'crypto'), 'crypto:ETH')
  for (const [symbol, group] of [['SOL/USD', 'crypto'], ['DOGE/USD', 'crypto'], ['SPX/USD', 'indices'], ['CONSTRUCTOR/USD', 'crypto'], ['A) OR (B/USD', 'stocks'], ['BTC/USD', undefined]])
    assert.equal(key(symbol, group), null, symbol)
})

test('every query stays inside the 512-character self-serve limit and excludes reposts and replies', () => {
  for (const [symbol, group] of [['XAU/USD', 'commodities'], ['XAG/USD', 'commodities'], ['WTI/USD', 'commodities'], ['EUR/USD', 'forex'], ['NVDA/USD', 'stocks'], ['BTC/USD', 'crypto']]) {
    const { query } = communityTopic(symbol, { group })
    assert.ok(query.length <= 512 && query.includes('-is:retweet') && query.includes('-is:reply'), query)
  }
})

test('posts are ranked by prominence, unaltered, and unsuitable ones are dropped', () => {
  const quietPost = { like_count: 1, impression_count: 100 }
  const posts = normalizePosts(feed([
    post(1, { text: 'Gold &gt; 4000 &amp; rising https://t.co/abc', entities: { urls: [{ url: 'https://t.co/abc', display_url: 'example.com/a', expanded_url: 'https://example.com/a' }] } }),
    post(2, { author_id: '2', public_metrics: { like_count: 900, impression_count: 90000 }, edit_history_tweet_ids: ['0', '2'] }),
    post(3, { public_metrics: quietPost }), post(4, { possibly_sensitive: true }), post(5, { author_id: '9' }),
    post(6, { entities: { urls: [{ url: 'https://t.co/x', display_url: 't.me/signals', expanded_url: 'https://t.me/signals' }] } }),
    post(7, { entities: { cashtags: Array(6).fill({ tag: 'A' }) } }),
    post(8, { author_id: '2', text: 'Synthetic post 2' }), post(9, { withheld: { country_codes: ['DE'] } }),
    post(10, { text: 'second by the same author' }), post(11, { text: 'third by the same author' }), { id: 'x' },
  ]))
  assert.deepEqual(posts.map(p => p.id), ['2', '1', '10'])
  assert.equal(posts[0].edited, true)
  assert.equal(posts[0].author.avatar, null, 'an avatar outside pbs.twimg.com is not loaded')
  assert.equal(posts[1].text, 'Gold > 4000 & rising https://t.co/abc')
  assert.deepEqual(posts[1].links, [{ url: 'https://t.co/abc', display: 'example.com/a' }])
  assert.equal(posts[1].url, 'https://x.com/synthetic_a/status/1')
  assert.deepEqual(normalizePosts({ meta: { result_count: 0 } }), [])
  assert.throws(() => normalizePosts({ data: 'x' }))
})

test('one request serves everybody until the copy is due, across instances', async () => {
  const { state, service, make } = setup()
  const [a, b] = await Promise.all([service.news('XAU/USD'), service.news('XAU/USD')])
  assert.equal(a.state, 'ready'); assert.equal(b.posts.length, 1)
  assert.equal((await make().news('XAU/USD')).state, 'ready')
  assert.equal(state.calls.length, 1)
  assert.equal(state.calls[0].url.origin, 'https://api.x.com')
  assert.equal(state.calls[0].options.headers.Authorization, 'Bearer synthetic-token')
  assert.equal(await used(), 1, 'only the posts that X returned count')
  state.now += COMMUNITY_TTL
  await service.news('XAU/USD')
  assert.equal(state.calls.length, 2)
})

test('a failure keeps the last copy as stale, retries later and drops it before 24 hours', async () => {
  const { state, service } = setup()
  await service.news('XAU/USD')
  state.status = 429; state.now += COMMUNITY_TTL
  assert.equal((await service.news('XAU/USD')).state, 'stale')
  await service.news('XAU/USD')
  assert.equal(state.calls.length, 2, 'no retry before the retry interval')
  assert.equal(await used(), 1, 'a refused request is refunded')
  state.now += COMMUNITY_RETRY
  await service.news('XAU/USD')
  assert.equal(state.calls.length, 3)
  state.now += COMMUNITY_MAX_AGE
  assert.deepEqual(await service.news('XAU/USD'), { state: 'unavailable', posts: [], updatedAt: null })
  assert.ok(COMMUNITY_MAX_AGE < 24 * 3_600_000)
  await service.purge()
  assert.equal((await pool.query('SELECT 1 FROM community_news_cache')).rowCount, 0)
})

test('the daily budget is a hard ceiling and starts again the next day', async () => {
  const { state, service } = setup({ dailyPosts: String(PAGE_SIZE), data: Array.from({ length: PAGE_SIZE }, (_, i) => post(i + 1)) })
  assert.equal((await service.news('XAU/USD')).state, 'ready')
  assert.equal((await service.news('BTC/USD')).state, 'unavailable')
  assert.equal(state.calls.length, 1)
  state.now += 24 * 3_600_000
  assert.equal((await service.news('BTC/USD')).state, 'ready')
  assert.deepEqual([undefined, '', 'abc', '-1', '40', '0'].map(dailyPostBudget), [500, 500, 500, 500, 40, 0])
})

test('HTTP: off without a credential, 404 for other markets, posts for covered ones', async () => {
  const serve = async (service, run) => {
    const app = express(); app.use('/api/community-news', communityNewsRoutes({ Router: express.Router, service }))
    const server = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)) })
    const get = async path => { const r = await fetch(`http://127.0.0.1:${server.address().port}/api/community-news${path}`); return { status: r.status, body: await r.json() } }
    try { await run(get) } finally { await new Promise(resolve => server.close(resolve)) }
  }
  const off = setup({ token: '' })
  await serve(off.service, async get => {
    assert.deepEqual((await get('/markets')).body, { markets: [] })
    assert.equal((await get('?market=XAU/USD')).status, 503)
    assert.equal(off.state.calls.length, 0)
  })
  await serve(setup().service, async get => {
    assert.deepEqual((await get('/markets')).body, { markets: ['XAU/USD', 'BTC/USD'] })
    const ok = await get('?market=XAU/USD')
    assert.equal(ok.status, 200); assert.equal(ok.body.posts[0].author.username, 'synthetic_a')
    assert.doesNotMatch(JSON.stringify(ok.body), /synthetic-token/)
    assert.equal((await get('?market=SOL/USD')).status, 404)
    assert.equal((await get('')).status, 400)
  })
})
