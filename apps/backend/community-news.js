/* Community news (ADR 0090): prominent public X posts about one market.
   Third-party opinions for display only. Nothing here reaches prices, orders,
   conduct rules or the economic calendar. Posts come from the official X API
   recent search with the owner's credential; without one the feature is off. */

const HOUR = 3_600_000
/* X bills every post returned, so a topic is fetched only when somebody opens
   it, at most once per TTL, inside a daily budget shared by every instance. */
export const COMMUNITY_TTL = 2 * HOUR
/* Posts deleted on X must disappear here within 24 hours: a copy never lives longer. */
export const COMMUNITY_MAX_AGE = 23 * HOUR
export const COMMUNITY_RETRY = 15 * 60_000
export const PAGE_SIZE = 25
const MAX_POSTS = 12
const MAX_PER_AUTHOR = 2
const MAX_BYTES = 2 * 1024 * 1024
const SEARCH = 'https://api.x.com/2/tweets/search/recent'
const DEFAULT_DAILY_POSTS = 500

const COMMODITIES = {
  gold: ['XAUUSD', '$XAUUSD', '"gold price"', '"gold prices"', '"spot gold"'],
  silver: ['XAGUSD', '$XAGUSD', '"silver price"', '"silver prices"', '"spot silver"'],
  platinum: ['XPTUSD', '"platinum price"', '"platinum prices"'],
  palladium: ['XPDUSD', '"palladium price"', '"palladium prices"'],
  copper: ['XCUUSD', '"copper price"', '"copper prices"', '"copper futures"'],
  wti: ['USOIL', 'WTI', '"crude oil"', '"oil prices"'],
  brent: ['UKOIL', '"brent crude"', '"brent oil"'],
  natgas: ['NATGAS', '"natural gas prices"', '"natgas prices"', '"henry hub"'],
}
const COMMODITY_TOPIC = { XAU: 'gold', GOLD: 'gold', XAG: 'silver', SILVER: 'silver', XPT: 'platinum', XPD: 'palladium',
  XCU: 'copper', HG: 'copper', COPPER: 'copper', WTI: 'wti', USOIL: 'wti', CL: 'wti', BRENT: 'brent', UKOIL: 'brent',
  NATGAS: 'natgas', NG: 'natgas', XNG: 'natgas' }
const CRYPTO = { BTC: ['$BTC', 'bitcoin'], ETH: ['$ETH', 'ethereum'] }
/* English originals only; reposts, replies, ads and common spam are left out */
const FILTERS = 'lang:en -is:retweet -is:reply -is:nullcast -giveaway -airdrop'
/* invitations to signal groups and messengers are not news */
const SPAM_HOSTS = /(^|\.)(t\.me|telegram\.me|telegram\.org|wa\.me|whatsapp\.com|discord\.gg|discord\.com|bit\.ly|linktr\.ee)$/i

/** The search topic of a market, or null where community news is not offered:
 *  forex, commodities, stocks, and only BTC and ETH among cryptocurrencies. */
export function communityTopic(symbol, meta) {
  const [rawBase, rawQuote = ''] = String(symbol || '').toUpperCase().split('/')
  const base = rawBase.replace(/_\d+$/, ''), quote = rawQuote.replace(/_\d+$/, '')
  const group = String(meta?.group || '').toLowerCase().replace(/-.*$/, '')
  let key, terms
  if (group === 'crypto' && Object.hasOwn(CRYPTO, base)) { key = `crypto:${base}`; terms = CRYPTO[base] }
  else if (group === 'forex' && /^[A-Z]{3}$/.test(base) && /^[A-Z]{3}$/.test(quote)) {
    const pair = base + quote
    key = `forex:${pair}`; terms = [pair, `$${pair}`, `#${pair}`, `"${base}/${quote}"`]
  } else if (group === 'commodities' && Object.hasOwn(COMMODITY_TOPIC, base)) {
    const name = COMMODITY_TOPIC[base]
    key = `commodity:${name}`; terms = COMMODITIES[name]
  } else if (group === 'stocks' && /^[A-Z]{1,6}(\.[A-Z])?$/.test(base)) { key = `stock:${base}`; terms = [`$${base}`] }
  else return null
  return { key, query: `(${terms.join(' OR ')}) ${FILTERS}` }
}

const count = value => (Number.isSafeInteger(value) && value >= 0 ? value : 0)
const unescape = value => value.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&')
const hostOf = value => { try { return new URL(value).hostname } catch { return '' } }

/** How prominent a post is: reach plus reactions, reposts and quotes counting double. */
export const prominence = m => m.likes + 2 * (m.reposts + m.quotes) + m.replies + m.views / 100

/** X search response → the prominent posts, most prominent first. A post that
 *  is incomplete, sensitive, withheld, spam-like or barely seen is dropped. */
export function normalizePosts(body) {
  if (!body || typeof body !== 'object' || (body.data !== undefined && !Array.isArray(body.data))) throw Error('community_provider_format')
  const users = new Map((Array.isArray(body.includes?.users) ? body.includes.users : []).map(u => [String(u?.id), u]))
  const posts = []
  for (const raw of body.data ?? []) {
    const user = users.get(String(raw?.author_id)), createdAt = Date.parse(raw?.created_at)
    if (!/^\d{1,25}$/.test(raw?.id ?? '') || typeof raw.text !== 'string' || !raw.text.trim() || !Number.isFinite(createdAt)) continue
    if (!/^\w{1,15}$/.test(user?.username ?? '') || typeof user.name !== 'string') continue
    if (raw.possibly_sensitive === true || raw.withheld) continue
    const links = (Array.isArray(raw.entities?.urls) ? raw.entities.urls : [])
      .filter(u => /^https:\/\/t\.co\/\w+$/.test(u?.url ?? '') && typeof u.display_url === 'string')
    if (links.some(u => SPAM_HOSTS.test(hostOf(u.unwound_url || u.expanded_url)))) continue
    if ((raw.entities?.cashtags?.length ?? 0) > 5) continue
    const p = raw.public_metrics ?? {}
    const metrics = { likes: count(p.like_count), reposts: count(p.retweet_count), quotes: count(p.quote_count), replies: count(p.reply_count), views: count(p.impression_count) }
    if (metrics.likes < 10 && metrics.views < 2000) continue
    const avatar = String(user.profile_image_url ?? '')
    posts.push({
      id: raw.id, text: unescape(raw.text), createdAt: new Date(createdAt).toISOString(),
      edited: Array.isArray(raw.edit_history_tweet_ids) && raw.edit_history_tweet_ids.length > 1,
      url: `https://x.com/${user.username}/status/${raw.id}`,
      author: { name: user.name, username: user.username, url: `https://x.com/${user.username}`,
        avatar: /^https:\/\/pbs\.twimg\.com\/[\w./-]+$/.test(avatar) ? avatar : null },
      links: links.map(u => ({ url: u.url, display: u.display_url })), metrics,
    })
  }
  posts.sort((a, b) => prominence(b.metrics) - prominence(a.metrics) || b.createdAt.localeCompare(a.createdAt))
  const authors = new Map(), texts = new Set()
  return posts.filter(post => {
    const text = post.text.replace(/https:\/\/t\.co\/\w+/g, '').replace(/\s+/g, ' ').trim().toLowerCase(), mine = authors.get(post.author.username) ?? 0
    if (texts.has(text) || mine >= MAX_PER_AUTHOR) return false
    texts.add(text); authors.set(post.author.username, mine + 1)
    return true
  }).slice(0, MAX_POSTS)
}

async function readBody(response) {
  let size = 0
  const parts = []
  for await (const part of response.body ?? []) {
    size += part.byteLength
    if (size > MAX_BYTES) throw Error('community_provider_size')
    parts.push(Buffer.from(part))
  }
  return JSON.parse(Buffer.concat(parts).toString('utf8'))
}

/** Daily ceiling on billed posts; anything that is not a whole number falls back to the default. */
export function dailyPostBudget(value) {
  return /^\d{1,6}$/.test(String(value ?? '').trim()) ? Number(value) : DEFAULT_DAILY_POSTS
}

export class CommunityNews {
  constructor({ pool, token, dailyPosts, markets, fetch: fetcher = globalThis.fetch, now = Date.now, log = console }) {
    this.pool = pool
    this.token = String(token ?? '').trim()
    this.dailyPosts = dailyPostBudget(dailyPosts)
    this.markets = markets /* () => Map(symbol → market metadata) */
    this.fetcher = fetcher
    this.now = now
    this.log = log
    this.pending = new Map()
  }

  get enabled() { return Boolean(this.token) && this.dailyPosts >= PAGE_SIZE }

  topic(symbol) {
    const meta = this.markets().get(symbol)
    return meta ? communityTopic(symbol, meta) : null
  }

  covered() {
    if (!this.enabled) return []
    return [...this.markets()].filter(([symbol, meta]) => communityTopic(symbol, meta)).map(([symbol]) => symbol)
  }

  async read(key) {
    const { rows } = await this.pool.query('SELECT posts, fetched_at FROM community_news_cache WHERE topic=$1', [key])
    const at = rows[0]?.fetched_at ? new Date(rows[0].fetched_at).getTime() : NaN
    return Number.isFinite(at) && this.now() - at < COMMUNITY_MAX_AGE ? { posts: rows[0].posts, at } : null
  }

  /** One instance claims a due topic; the others keep serving the stored copy. */
  async claim(key) {
    const now = this.now()
    const { rowCount } = await this.pool.query(`INSERT INTO community_news_cache (topic, attempted_at) VALUES ($1,$2)
      ON CONFLICT (topic) DO UPDATE SET attempted_at=EXCLUDED.attempted_at WHERE community_news_cache.attempted_at <= $3`,
    [key, new Date(now).toISOString(), new Date(now - COMMUNITY_RETRY).toISOString()])
    return rowCount === 1
  }

  /** Reserve before the request, so concurrent instances cannot overspend. */
  async spend(posts) {
    const day = new Date(this.now()).toISOString().slice(0, 10)
    const { rowCount } = await this.pool.query(`INSERT INTO community_news_usage (day, posts) VALUES ($1,$2)
      ON CONFLICT (day) DO UPDATE SET posts=community_news_usage.posts+EXCLUDED.posts WHERE community_news_usage.posts+EXCLUDED.posts <= $3`,
    [day, posts, this.dailyPosts])
    return rowCount === 1 ? day : null
  }

  async refund(day, posts) {
    if (posts > 0) await this.pool.query('UPDATE community_news_usage SET posts=greatest(0, posts-$2) WHERE day=$1', [day, posts])
  }

  async refresh(topic) {
    const day = await this.spend(PAGE_SIZE)
    if (!day) { this.log.warn(`[community-news] daily budget of ${this.dailyPosts} posts is used; ${topic.key} waits`); return }
    const url = `${SEARCH}?${new URLSearchParams({
      query: topic.query, max_results: String(PAGE_SIZE), sort_order: 'relevancy',
      'tweet.fields': 'created_at,public_metrics,entities,possibly_sensitive,withheld,edit_history_tweet_ids',
      expansions: 'author_id', 'user.fields': 'name,username,profile_image_url',
    })}`
    const response = await this.fetcher(url, { redirect: 'error', signal: AbortSignal.timeout(8000),
      headers: { Accept: 'application/json', Authorization: `Bearer ${this.token}` } })
    if (!response.ok) {
      await response.body?.cancel()
      await this.refund(day, PAGE_SIZE) /* X does not bill a refused request */
      throw Error(`community_provider_status_${response.status}`)
    }
    const body = await readBody(response)
    const posts = normalizePosts(body)
    await this.refund(day, PAGE_SIZE - (body.data?.length ?? 0))
    await this.pool.query('UPDATE community_news_cache SET posts=$2, fetched_at=$3 WHERE topic=$1',
      [topic.key, JSON.stringify(posts), new Date(this.now()).toISOString()])
  }

  async news(symbol) {
    if (!this.enabled) return { state: 'unavailable', posts: [], updatedAt: null }
    const topic = this.topic(symbol)
    if (!topic) return null
    let job = this.pending.get(topic.key)
    if (!job) {
      job = this.load(topic).finally(() => this.pending.delete(topic.key))
      this.pending.set(topic.key, job)
    }
    return job
  }

  async load(topic) {
    let stored = await this.read(topic.key)
    if ((!stored || this.now() - stored.at >= COMMUNITY_TTL) && await this.claim(topic.key)) {
      try { await this.refresh(topic) }
      catch (error) { this.log.error(`[community-news] ${topic.key} refresh failed: ${error.message}`) }
      stored = await this.read(topic.key)
    }
    if (!stored) return { state: 'unavailable', posts: [], updatedAt: null }
    return { state: this.now() - stored.at < COMMUNITY_TTL ? 'ready' : 'stale', posts: stored.posts, updatedAt: new Date(stored.at).toISOString() }
  }

  /** Copies past their maximum age are deleted, not only hidden. */
  async purge() {
    await this.pool.query('DELETE FROM community_news_cache WHERE coalesce(fetched_at, attempted_at) < $1', [new Date(this.now() - COMMUNITY_MAX_AGE).toISOString()])
    await this.pool.query('DELETE FROM community_news_usage WHERE day < $1', [new Date(this.now() - 90 * 24 * HOUR).toISOString().slice(0, 10)])
  }

  start(everyMs = HOUR / 2) {
    const run = () => this.purge().catch(error => this.log.error(`[community-news] purge failed: ${error.message}`))
    void run()
    const timer = setInterval(run, everyMs)
    timer.unref()
    return () => clearInterval(timer)
  }
}

export function communityNewsRoutes({ Router, service }) {
  const router = Router()
  router.get('/markets', (_req, res) => res.set('Cache-Control', 'no-store').json({ markets: service.covered() }))
  router.get('/', async (req, res) => {
    res.set('Cache-Control', 'no-store')
    if (typeof req.query.market !== 'string' || req.query.market.length > 40) return res.status(400).json({ error: 'invalid_market' })
    try {
      const result = await service.news(req.query.market)
      if (!result) return res.status(404).json({ error: 'market_not_covered' })
      res.status(result.state === 'unavailable' ? 503 : 200).json(result)
    } catch { res.status(503).json({ error: 'community_news_unavailable' }) }
  })
  return router
}
