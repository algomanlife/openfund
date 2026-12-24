#!/usr/bin/env node
/**
 * Open Oracle HTTP load test: the real server.js (roles http + market-data)
 * on an isolated local PostgreSQL test database, with every provider replaced
 * by the fake providers (providers.mjs, preload.mjs). It measures the public
 * oracle routes, the SSE stream fan-out and the upstream requests a burst
 * causes, with healthy and with slow or failing providers.
 *
 *   DATABASE_URL=postgresql://…/oracle_loadtest node scripts/oracle-load/http.mjs [--seconds 10] [--streams 500] [--out file.json]
 *
 * The database name must contain test, audit or ci (as for every backend
 * test); the user's own database is refused. ORACLE_ROOT runs another
 * checkout's server.js with this harness.
 */
import { fileURLToPath } from 'node:url'
import { spawn, execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { performance } from 'node:perf_hooks'
import { WebSocketServer } from 'ws'
import { createProviders } from './providers.mjs'

const { values: args } = parseArgs({ options: { seconds: { type: 'string', default: '10' }, streams: { type: 'string', default: '500' }, concurrency: { type: 'string', default: '32' }, out: { type: 'string' } } })
const SECONDS = Number(args.seconds), STREAMS = Number(args.streams), CONCURRENCY = Number(args.concurrency)
const dbUrl = process.env.DATABASE_URL || ''
if (!/(?:^|[_-])(test|audit|ci)(?:$|[_-])/.test(new URL(dbUrl || 'postgresql://x/none').pathname.slice(1))) throw new Error('DATABASE_URL must name an isolated test database (…_test, …_audit or …_ci)')
const root = resolve(process.env.ORACLE_ROOT || fileURLToPath(new URL('../../../../', import.meta.url)))
const here = fileURLToPath(new URL('.', import.meta.url))

const quantile = (values, q) => { if (!values.length) return null; const a = [...values].sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(q * a.length))] }
const largest = values => values.reduce((a, b) => b > a ? b : a, 0)
const round = (n, d = 1) => n == null ? null : Number(n.toFixed(d))
const sleep = ms => new Promise(r => setTimeout(r, ms))
let ipCounter = 0
/* a distinct visitor per request: the rate limiter keys on the client address */
const visitor = () => { const n = ++ipCounter; return `10.${(n >> 16) & 255}.${(n >> 8) & 255}.${n & 255}` }

/* fake providers + the Gains price socket */
const providers = createProviders()
const providerPort = await providers.listen()
const wss = new WebSocketServer({ server: providers.server, path: '/gains/ws' })
let seq = 0
providers.onMove(changed => {
  const frame = JSON.stringify({ channel: 'prices', seq: ++seq, data: changed.map(providers.gainsQuote) })
  for (const client of wss.clients) if (client.subscribed) client.send(frame)
})
wss.on('connection', socket => socket.on('message', raw => { try { if (JSON.parse(String(raw)).op === 'subscribe') socket.subscribed = true } catch { /* ignore */ } }))

/* the server under test */
const port = 18000 + Math.floor(Math.random() * 1000)
const child = spawn(process.execPath, ['--import', resolve(here, 'preload.mjs'), 'server.js'], {
  cwd: resolve(root, 'apps/backend'),
  env: { PATH: process.env.PATH, PORT: String(port), DATABASE_URL: dbUrl, OPENFUND_ROLES: 'http,market-data', NODE_ENV: 'development', ORACLE_LOAD_PROVIDER_PORT: String(providerPort) },
  stdio: ['ignore', 'pipe', 'pipe'],
})
let log = ''
child.stdout.on('data', d => { log += d }); child.stderr.on('data', d => { log += d })
const base = `http://127.0.0.1:${port}`
const stop = () => { try { child.kill('SIGKILL') } catch { /* gone */ } }
process.on('exit', stop)
const t0 = Date.now()
for (;;) {
  if (Date.now() - t0 > 90000 || child.exitCode !== null) { console.error(log.slice(-4000)); throw new Error('server did not become ready') }
  try {
    const s = await (await fetch(`${base}/api/oracle/status`, { headers: { 'x-forwarded-for': visitor() } })).json()
    if (s.joinedMarkets > 100 && s.modes?.MULTI_SOURCE > 0) break
  } catch { /* starting */ }
  await sleep(500)
}
await sleep(2000)

const sample = () => { const [rss, cpu] = execFileSync('ps', ['-o', 'rss=,%cpu=', '-p', String(child.pid)], { encoding: 'utf8' }).trim().split(/\s+/).map(Number); return { rssMB: round(rss / 1024), cpu } }

/* closed-loop HTTP load on one path */
async function load(name, path, { seconds = SECONDS, concurrency = CONCURRENCY } = {}) {
  const latencies = [], statuses = {}, upstreamBefore = providers.stats.gains.requests
  const end = performance.now() + seconds * 1000
  const usage = []
  const sampler = setInterval(() => usage.push(sample()), 1000)
  await Promise.all(Array.from({ length: concurrency }, async () => {
    while (performance.now() < end) {
      const t = performance.now()
      try {
        const r = await fetch(base + (typeof path === 'function' ? path() : path), { headers: { 'x-forwarded-for': visitor() } })
        await r.arrayBuffer()
        statuses[r.status] = (statuses[r.status] || 0) + 1
      } catch { statuses.error = (statuses.error || 0) + 1 }
      latencies.push(performance.now() - t)
    }
  }))
  clearInterval(sampler)
  const result = { name, path: typeof path === 'function' ? path() : path, requests: latencies.length, rps: round(latencies.length / seconds, 0), statuses,
    gainsUpstreamPerSecond: round((providers.stats.gains.requests - upstreamBefore) / seconds, 1),
    latencyMs: { p50: round(quantile(latencies, 0.5)), p95: round(quantile(latencies, 0.95)), p99: round(quantile(latencies, 0.99)), max: round(largest(latencies)) },
    serverCpuPercent: round(usage.reduce((a, u) => a + u.cpu, 0) / (usage.length || 1)), serverRssMB: Math.max(0, ...usage.map(u => u.rssMB)) }
  console.error(`[${name}] ${result.rps} req/s · ${result.gainsUpstreamPerSecond} Gains upstream/s · p50 ${result.latencyMs.p50} ms · p99 ${result.latencyMs.p99} ms · ${JSON.stringify(statuses)} · cpu ${result.serverCpuPercent} %`)
  return result
}

/* N concurrent SSE clients */
async function streams(n = STREAMS, seconds = SECONDS) {
  const clients = [], lags = []
  let bytes = 0, events = 0, snapshots = 0, refused = 0, closed = 0
  const controller = new AbortController()
  await Promise.all(Array.from({ length: n }, async () => {
    try {
      const r = await fetch(`${base}/api/oracle/stream`, { headers: { accept: 'text/event-stream', 'x-forwarded-for': visitor() }, signal: controller.signal })
      if (!r.ok) { refused++; await r.arrayBuffer(); return }
      clients.push((async () => {
        const decoder = new TextDecoder(); let buffer = ''
        try {
          for await (const chunk of r.body) {
            bytes += chunk.length; buffer += decoder.decode(chunk, { stream: true })
            let cut
            while ((cut = buffer.indexOf('\n\n')) >= 0) {
              const block = buffer.slice(0, cut); buffer = buffer.slice(cut + 2)
              if (block.startsWith('event: snapshot')) { snapshots++; continue }
              if (!block.startsWith('event: prices')) continue
              const data = block.slice(block.indexOf('data: ') + 6)
              const at = Number(/"at":(\d+)/.exec(data)?.[1])
              if (at) { lags.push(Date.now() - at); events++ }
            }
          }
          if (!controller.signal.aborted) closed++ /* the server ended the stream */
        } catch { if (!controller.signal.aborted) closed++ }
      })())
    } catch { refused++ }
  }))
  const before = bytes, usage = [], t = Date.now()
  lags.length = 0; events = 0; snapshots = 0
  const sampler = setInterval(() => usage.push(sample()), 1000)
  await sleep(seconds * 1000)
  clearInterval(sampler)
  const elapsed = (Date.now() - t) / 1000
  controller.abort(); await Promise.allSettled(clients)
  const result = { name: 'sse_fanout', streams: n, connected: n - refused, closedByServer: closed, eventsPerClientPerSecond: round(events / Math.max(1, n - refused) / elapsed, 2),
    snapshotsPerClientPerSecond: round(snapshots / Math.max(1, n - refused) / elapsed, 2),
    kbPerClientPerSecond: round((bytes - before) / 1024 / Math.max(1, n - refused) / elapsed, 1),
    deliveryLagMs: { p50: round(quantile(lags, 0.5)), p99: round(quantile(lags, 0.99)), max: round(largest(lags)) },
    serverCpuPercent: round(usage.reduce((a, u) => a + u.cpu, 0) / (usage.length || 1)), serverRssMB: Math.max(0, ...usage.map(u => u.rssMB)) }
  console.error(`[sse ${n}] ${result.connected} connected · ${closed} closed by server · ${result.snapshotsPerClientPerSecond} snapshots/s · ${result.eventsPerClientPerSecond} ev/s · ${result.kbPerClientPerSecond} KB/s per client · lag p50 ${result.deliveryLagMs.p50} p99 ${result.deliveryLagMs.p99} ms · cpu ${result.serverCpuPercent} %`)
  return result
}

/* a burst of identical cold requests: how many reach the upstream venue */
async function burst(name, path, n = 200) {
  const before = providers.stats.gains.requests, t = performance.now(), statuses = {}
  await Promise.all(Array.from({ length: n }, async () => {
    try { const r = await fetch(base + path, { headers: { 'x-forwarded-for': visitor() } }); await r.arrayBuffer(); statuses[r.status] = (statuses[r.status] || 0) + 1 }
    catch { statuses.error = (statuses.error || 0) + 1 }
  }))
  const result = { name, requests: n, upstreamRequests: providers.stats.gains.requests - before, durationMs: round(performance.now() - t, 0), statuses }
  console.error(`[${name}] ${n} requests → ${result.upstreamRequests} upstream · ${result.durationMs} ms · ${JSON.stringify(statuses)}`)
  return result
}

const now = Date.now()
const results = []
const readStatus = async () => {
  const s = await (await fetch(`${base}/api/oracle/status`, { headers: { 'x-forwarded-for': visitor() } })).json()
  return { markets: s.markets, joinedMarkets: s.joinedMarkets, modes: s.modes }
}
const statusAtStart = await readStatus()
results.push(await load('health_probe', '/version'))
results.push(await load('prices_all', '/api/oracle/prices'))
results.push(await load('price_one', '/api/oracle/prices/BTC-USD'))
results.push(await load('status', '/api/oracle/status'))
results.push(await load('overview', '/api/oracle/overview'))
results.push(await load('candles', () => `/api/oracle/markets/BTC-USD/candles?interval=1m&from=${now - 3600000}`))
results.push(await load('book', '/api/oracle/markets/BTC-USD/book'))
results.push(await streams())
results.push(await burst('candles_cold_burst', `/api/oracle/markets/ETH-USD/candles?interval=5m&from=${now - 7200000}`))
providers.control.gains.latencyMs = 12000
results.push(await burst('candles_burst_upstream_hanging', `/api/oracle/markets/SOL-USD/candles?interval=15m&from=${now - 7200000}`))
providers.control.gains.latencyMs = 0
providers.control.gains.fail = 503
results.push(await load('candles_upstream_failing', () => `/api/oracle/markets/C010-USD/candles?interval=1h&from=${now - 86400000}`))
providers.control.gains.fail = 0
providers.control.lighter.latencyMs = 8000
providers.control.hyperliquid.fail = 503
await sleep(4000)
results.push(await load('prices_all_degraded_sources', '/api/oracle/prices'))
const statusDegraded = await readStatus()
providers.reset()
await sleep(15000)
const statusRecovered = await readStatus()
stop(); wss.close(); await providers.close()
const report = { generatedAt: new Date().toISOString(), node: process.version, root, seconds: SECONDS, concurrency: CONCURRENCY,
  database: new URL(dbUrl).pathname.slice(1), status: { start: statusAtStart, degraded: statusDegraded, recovered: statusRecovered }, results }
if (args.out) writeFileSync(args.out, JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify(report, null, 2))
process.exit(0)
