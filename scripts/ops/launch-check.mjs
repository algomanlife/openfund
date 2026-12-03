#!/usr/bin/env node
/* OPS A3. GET and allowlisted JSON-RPC reads; database in one READ ONLY
 * transaction. Reuses the FIX9 command rather than recalculating coverage.
 * Errors are constant codes: exception messages can contain bound credentials. */
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { paymentChains, paymentReadinessReport } from '../../apps/backend/purchases.js';
import { paymentMethodSettings } from '../../apps/backend/payment-ledger.js';
import { chainRecordsConfig } from '../../apps/backend/chain-records.js';
import { BUILT_IN_TERMS_VERSION } from '../../apps/backend/terms.js';
import { workerHealth } from '../../apps/backend/worker-health.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const requireBackend = createRequire(new URL('../../apps/backend/package.json', import.meta.url));
const ENV_NAMES = ['DATABASE_URL', 'PURCHASE_PAYMENT_CHAINS', 'PURCHASE_PAYMENT_RECEIVER', 'PURCHASE_PAYMENT_TOKEN',
  'PURCHASE_RPC_URL', 'PURCHASE_RPC_URLS', 'DEPAY_VERIFY_PUBLIC_KEY', 'DEPAY_CONFIG_PRIVATE_KEY', 'CHAIN_RECORDS_PRIVATE_KEY',
  'CHAIN_RECORDS_CERTIFICATE_ADDRESS', 'CHAIN_RECORDS_LEDGER_ADDRESS', 'CHAIN_RECORDS_IMAGE_ADDRESS', 'CHAIN_RECORDS_ACCOUNT_ADDRESS'];
const address = v => typeof v === 'string' && (/^0x[0-9a-fA-F]{40}$/.test(v) || /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(v)) ? v : null;
const version = v => typeof v === 'string' && /^[\w.\-+/: ]{1,120}$/.test(v) ? v : null;
const age = (at, now) => Number.isFinite(Date.parse(at)) ? Math.max(0, now - Date.parse(at)) : null;
export const envPresence = env => Object.fromEntries(ENV_NAMES.map(name => [name, Boolean(env[name])]));

export async function termsState(q) {
  const exists = (await q.query("SELECT to_regclass('public.legal_documents') AS t")).rows[0].t;
  const rows = exists ? (await q.query("SELECT status, version FROM legal_documents WHERE doc_type='terms' ORDER BY id DESC")).rows : [];
  const published = rows.find(r => r.status === 'published');
  return { source: published ? 'Directus legal_documents' : 'built-in', published: Boolean(published),
    acceptedVersion: published ? version(published.version) : BUILT_IN_TERMS_VERSION,
    issue: published ? (version(published.version) ? null : 'published_terms_version_unset') : 'unpublished_terms_row' };
}

export async function migrationState(q) {
  const schema = readFileSync(new URL('../../apps/backend/schema.sql', import.meta.url), 'utf8')
    + readFileSync(new URL('../../apps/backend/footprint/schema.sql', import.meta.url), 'utf8');
  const expected = [...new Set([...schema.matchAll(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([a-z_][a-z0-9_]*)/gi)].map(m => m[1]))];
  const actual = new Set((await q.query("SELECT tablename FROM pg_tables WHERE schemaname='public'")).rows.map(r => r.tablename));
  const columns = (await q.query("SELECT table_name,column_name,is_nullable FROM information_schema.columns WHERE table_schema='public' AND table_name IN ('purchase_orders','tournament_registrations')")).rows;
  const has = (table, col) => columns.some(r => r.table_name === table && r.column_name === col);
  const check = (await q.query("SELECT convalidated,pg_get_constraintdef(oid) AS definition FROM pg_constraint WHERE conrelid=to_regclass('public.purchase_orders') AND conname='purchase_orders_terms_check'")).rows[0];
  return { scope: 'backend table inventory and FIX1/FIX2 migration assertions; not a full schema diff', expectedTables: expected.length,
    missingTables: expected.filter(t => !actual.has(t)),
    termsColumns: has('purchase_orders', 'terms_version') && has('purchase_orders', 'terms_accepted_at'),
    termsCheck: Boolean(check?.convalidated && /terms_version/.test(check.definition) && /terms_accepted_at/.test(check.definition)),
    tournamentEmailNullable: columns.some(r => r.table_name === 'tournament_registrations' && r.column_name === 'email' && r.is_nullable === 'YES') };
}

export async function watcherHealth(q, chains, now = Date.now()) {
  const cursors = (await q.query('SELECT chain_id,last_success_at,last_error IS NOT NULL AS failing FROM payment_monitor_cursors')).rows;
  return chains.map(c => {
    const rows = cursors.filter(r => Number(r.chain_id) === c.chainId);
    const ages = rows.map(r => age(r.last_success_at, now));
    return { chainId: c.chainId, cursors: rows.length, lastSuccessAgeMs: ages.length && ages.every(a => a !== null) ? Math.max(...ages) : null,
      state: !rows.length || ages.some(a => a === null) ? 'unknown_no_success' : rows.some(r => r.failing) || ages.some(a => a > 900000) ? 'stopped_or_stale' : 'recent_success' };
  });
}

export function chainHealth(body, now = Date.now()) {
  const names = ['certificate', 'ledger', 'image', 'account'];
  const addresses = Object.fromEntries(names.map(n => [n, address(body?.contracts?.[n])]));
  const lastTickAgeMs = age(body?.lastTickAt, now);
  return { enabled: body?.enabled === true, lastTickAgeMs, contracts: addresses, unsetAddresses: names.filter(n => !addresses[n]),
    state: !body ? 'unknown_unreachable' : body.enabled !== true ? 'disabled' : lastTickAgeMs === null || lastTickAgeMs > 30000 ? 'stopped_or_stale' : 'running',
    queue: Object.fromEntries(['pending', 'confirmed', 'failed'].map(k => [k, Number.isSafeInteger(body?.queue?.[k]) ? body.queue[k] : null])),
    draining: 'unverified_single_snapshot' };
}

async function rpc(url, method, params, fetchImpl) {
  const r = await fetchImpl(url, { method: 'POST', redirect: 'error', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw Error('rpc_unreachable');
  const b = await r.json();
  if (b.error || b.result === undefined) throw Error('rpc_failed');
  return b.result;
}
export async function probeChain(c, fetchImpl = fetch) {
  const result = { chainId: c.chainId, receiver: address(c.receiver), token: address(c.token), configuredDecimals: c.tokenDecimals,
    rpc: c.rpcUrl ? 'unreachable' : 'unset', actualDecimals: null, decimalsMatch: null };
  if (!c.rpcUrl) return result;
  try {
    if (c.solana) {
      await rpc(c.rpcUrl, 'getHealth', [], fetchImpl);
      result.rpc = 'reachable';
      if (address(c.token)) {
        const mint = await rpc(c.rpcUrl, 'getAccountInfo', [c.token, { encoding: 'jsonParsed', commitment: 'finalized' }], fetchImpl);
        const decimals = mint?.value?.data?.parsed?.info?.decimals;
        if (!Number.isInteger(decimals) || decimals < 0 || decimals > 255) throw Error('invalid_decimals');
        result.actualDecimals = decimals;
      }
    } else {
      const id = await rpc(c.rpcUrl, 'eth_chainId', [], fetchImpl);
      if (Number(BigInt(id)) !== c.chainId) { result.rpc = 'wrong_chain'; return result; }
      result.rpc = 'reachable';
      if (address(c.token)) {
        const d = await rpc(c.rpcUrl, 'eth_call', [{ to: c.token, data: '0x313ce567' }, 'latest'], fetchImpl);
        const decimals = Number(BigInt(d));
        if (!Number.isInteger(decimals) || decimals < 0 || decimals > 255) throw Error('invalid_decimals');
        result.actualDecimals = decimals;
      }
    }
    result.decimalsMatch = result.actualDecimals === null ? null : c.tokenDecimals === null || c.tokenDecimals === result.actualDecimals;
  } catch { result.error = 'rpc_or_token_read_failed'; }
  return result;
}

function newsCoverage(mode) {
  const r = spawnSync('npm', ['run', '--silent', 'ops:news-coverage', '--', ...mode], { cwd: root, encoding: 'utf8', timeout: 45000, maxBuffer: 1024 * 1024 });
  try {
    const b = JSON.parse(r.stdout);
    return { exitCode: r.status, feedFresh: b.feedFresh ?? null, todayCovered: b.todayCovered ?? null,
      lastRetrievalAgeMinutes: Number.isFinite(b.lastRetrievalAgeMinutes) ? b.lastRetrievalAgeMinutes : null,
      coveredUntil: Number.isFinite(Date.parse(b.coveredUntil)) ? b.coveredUntil : null,
      windows: Array.isArray(b.ruleCoverage) ? b.ruleCoverage.map(w => ({ from: Number.isFinite(Date.parse(w.from)) ? w.from : null, to: Number.isFinite(Date.parse(w.to)) ? w.to : null })) : null,
      plans: (b.plans ?? []).map(p => ({ slug: /^[a-z0-9-]+$/.test(p.slug) ? p.slug : 'invalid_slug', available: p.available === true,
        reasons: (p.reasons ?? []).map(x => typeof x === 'string' && /^[a-z0-9_:-]+$/i.test(x) ? x : 'sales_blocker') })) };
  } catch { return { exitCode: r.status, error: 'news_coverage_unavailable', plans: [] }; }
}

export async function launchCheck({ origin = null, env = process.env, fetchImpl = fetch, clientFactory, news = newsCoverage } = {}) {
  const report = { checkedAt: new Date().toISOString(), readOnly: true, environment: envPresence(env), issues: [] };
  const chains = paymentChains();
  report.payment = paymentReadinessReport(env);
  report.chains = await Promise.all(chains.map(c => probeChain(c, fetchImpl)));
  const cfg = chainRecordsConfig(env);
  report.chainConfiguration = { chainId: cfg.chainId, enabled: cfg.requested, privateKeyPresent: Boolean(cfg.privateKey),
    contracts: { certificate: address(cfg.certificateAddress), ledger: address(cfg.ledgerAddress), image: address(cfg.imageAddress), account: address(cfg.accountAddress) } };
  report.chainWorker = chainHealth(null);
  report.terms = { source: 'unknown', published: null, acceptedVersion: null, issue: 'terms_unverified' };
  if (origin) {
    const base = new URL(origin);
    if (base.username || base.password || base.search || base.hash || (base.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(base.hostname))) throw Error('invalid_public_origin');
    try {
      const r = await fetchImpl(new URL('/chain/status', base), { method: 'GET', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(15000) });
      report.chainWorker = chainHealth(r.ok ? await r.json() : null);
    } catch { report.issues.push('chain_status_unreachable'); }
  }
  if (env.DATABASE_URL) {
    const client = clientFactory ? clientFactory() : new (requireBackend('pg').Client)({ connectionString: env.DATABASE_URL, connectionTimeoutMillis: 10000 });
    try {
      await client.connect();
      await client.query('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
      report.migration = await migrationState(client);
      report.terms = await termsState(client);
      if (!report.migration.missingTables.length) {
        const methods = await paymentMethodSettings(client);
        report.payment = paymentReadinessReport(env, { methods });
        report.payment.methods = Object.fromEntries(Object.entries(methods).map(([k, v]) => [k, { enabled: v.enabled, source: v.source }]));
        report.watcher = await watcherHealth(client, chains);
        /* OPS N4: every background worker, from the database, in the same read-only transaction */
        report.workers = await workerHealth(client, { kinds: ['certificate', 'certificate_status', 'trade',
          ...(cfg.imageAddress ? ['certificate_image'] : []), ...(cfg.accountAddress ? ['account'] : [])] });
      }
    } catch { report.issues.push('database_read_failed'); }
    finally { await client.query('ROLLBACK').catch(() => {}); await client.end().catch(() => {}); }
  } else report.issues.push('DATABASE_URL_unset_migration_terms_watcher_unverified');
  report.news = await news(env.DATABASE_URL ? ['--db'] : origin ? ['--url', origin] : []);
  const methodsOn = report.payment.methods ? Object.values(report.payment.methods).some(m => m.enabled) : null;
  report.plans = report.news.plans.map(p => ({ ...p, available: p.available && report.payment.paymentsEnabled && methodsOn !== false,
    reasons: [...p.reasons, ...(!report.payment.paymentsEnabled ? ['settlement_not_ready'] : []), ...(methodsOn === false ? ['all_payment_methods_disabled'] : [])] }));
  if (report.terms?.issue) report.issues.push(report.terms.issue);
  for (const [name, value] of Object.entries(report.chainConfiguration.contracts)) if (!value) report.issues.push(`CHAIN_RECORDS_${name.toUpperCase()}_ADDRESS_unset`);
  if (report.news.feedFresh !== true) report.issues.push('news_calendar_feed_unverified_or_stale');
  if (report.chainWorker.state !== 'running') report.issues.push(`chain_worker_${report.chainWorker.state}`);
  for (const w of report.workers ?? []) if (!['running', 'idle'].includes(w.state)) report.issues.push(`worker_${w.worker}_${w.state}`);
  if (env.DATABASE_URL && !report.workers) report.issues.push('workers_unverified');
  if (!report.watcher?.length || report.watcher.some(w => w.state !== 'recent_success')) report.issues.push('payment_watcher_unverified_or_stale');
  if (report.chains.some(c => c.rpc !== 'reachable' || (c.token && c.actualDecimals === null) || c.decimalsMatch === false)) report.issues.push('payment_rpc_or_decimals_not_ready');
  if (report.migration && (report.migration.missingTables.length || !report.migration.termsColumns || !report.migration.termsCheck || !report.migration.tournamentEmailNullable)) report.issues.push('migration_incomplete');
  report.ok = !report.issues.length && !report.payment.problems.length && report.plans.length > 0 && report.plans.every(p => p.available);
  return report;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const i = process.argv.indexOf('--url');
    const report = await launchCheck({ origin: i >= 0 ? process.argv[i + 1] : process.env.RELEASE_PUBLIC_URL || null });
    console.log(JSON.stringify(report, null, 2));
    process.exitCode = report.ok ? 0 : 2;
  } catch { console.error(JSON.stringify({ ok: false, error: 'launch_check_failed' })); process.exitCode = 1; }
}
