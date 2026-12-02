import test from 'node:test';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { envPresence, termsState, migrationState, watcherHealth, chainHealth, probeChain, launchCheck } from '../launch-check.mjs';
import { paymentReadinessReport } from '../../../apps/backend/purchases.js';

const address = '0x' + '1'.repeat(40);
const sentinel = randomUUID();
const chain = { chainId: 42161, receiver: address, token: address, tokenDecimals: 6, rpcUrl: 'https://rpc.example/' + sentinel };
const response = result => ({ ok: true, json: async () => ({ result }) });

test('A3: environment output contains presence only, DePay keys are not blockers when new DePay is disabled', () => {
  const env = { DATABASE_URL: sentinel, DEPAY_CONFIG_PRIVATE_KEY: sentinel, PAYMENT_DEPAY_NEW_PAYMENTS: 'false' };
  assert.equal(envPresence(env).DATABASE_URL, true);
  assert.ok(!JSON.stringify(envPresence(env)).includes(sentinel));
  const off = paymentReadinessReport(env);
  assert.equal(off.depayNewPayments, false);
  assert.ok(!off.problems.some(p => /DEPAY_/.test(p)));
  assert.ok(off.chains.every(c => !c.warnings.some(w => /DePay router/.test(w))));
  const on = paymentReadinessReport({ PAYMENT_DEPAY_NEW_PAYMENTS: 'true' });
  assert.ok(on.problems.some(p => /DEPAY_VERIFY_PUBLIC_KEY missing/.test(p)));
  assert.ok(on.problems.some(p => /DEPAY_CONFIG_PRIVATE_KEY missing/.test(p)));
  const dbOff = paymentReadinessReport({ PAYMENT_DEPAY_NEW_PAYMENTS: 'true' }, { methods: { depay: { enabled: false } } });
  assert.equal(dbOff.depayNewPayments, false, 'database setting takes precedence');
});

test('A3: published Directus version, unversioned row and built-in fallback remain distinguishable', async () => {
  const q = rows => ({ query: async sql => ({ rows: /to_regclass/.test(sql) ? [{ t: 'legal_documents' }] : rows }) });
  assert.deepEqual(await termsState(q([{ status: 'published', version: '2026-12-02-v1' }])),
    { source: 'Directus legal_documents', published: true, acceptedVersion: '2026-12-02-v1', issue: null });
  assert.equal((await termsState(q([{ status: 'published', version: null }]))).issue, 'published_terms_version_unset');
  const draft = await termsState(q([{ status: 'draft', version: 'v2' }]));
  assert.equal(draft.acceptedVersion, '2026-12-02');
  assert.equal(draft.issue, 'unpublished_terms_row');
  assert.equal(draft.source, 'built-in');
});

test('A3: migration check catches missing FIX2 CHECK and non-null tournament email', async () => {
  const r = await migrationState({ query: async sql => ({ rows: /pg_tables/.test(sql) ? [{ tablename: 'purchase_orders' }]
    : /information_schema/.test(sql) ? [{ table_name: 'tournament_registrations', column_name: 'email', is_nullable: 'NO' }] : [] }) });
  assert.ok(r.missingTables.includes('admin_operator_sessions'));
  assert.ok(r.missingTables.includes('certificate_images'));
  assert.equal(r.termsColumns, false);
  assert.equal(r.termsCheck, false);
  assert.equal(r.tournamentEmailNullable, false);
});

test('A3: worker tick and every contract address are required evidence, no drain claim from one snapshot', () => {
  const now = Date.now();
  const running = chainHealth({ enabled: true, lastTickAt: new Date(now).toISOString(), contracts: { certificate: address, ledger: address }, queue: { pending: 3, confirmed: 28, failed: 0 } }, now);
  assert.equal(running.state, 'running');
  assert.deepEqual(running.unsetAddresses, ['image', 'account']);
  assert.equal(running.draining, 'unverified_single_snapshot');
  assert.equal(chainHealth({ enabled: true }, now).state, 'stopped_or_stale');
  assert.equal(chainHealth(null).state, 'unknown_unreachable');
});

test('A3: absent, never-successful and stale watcher cursors never pass', async () => {
  const now = Date.now();
  const q = rows => ({ query: async () => ({ rows }) });
  for (const rows of [[], [{ chain_id: 42161, last_success_at: null, failing: false }]])
    assert.equal((await watcherHealth(q(rows), [chain], now))[0].state, 'unknown_no_success');
  assert.equal((await watcherHealth(q([{ chain_id: 42161, last_success_at: new Date(now - 900001), failing: false }]), [chain], now))[0].state, 'stopped_or_stale');
});

test('A3: RPC probes are reads and verify chain and token decimals without disclosing an RPC URL', async () => {
  const methods = [];
  const r = await probeChain(chain, async (url, init) => {
    const b = JSON.parse(init.body); methods.push(b.method);
    return response(b.method === 'eth_chainId' ? '0xa4b1' : '0x06');
  });
  assert.deepEqual(methods, ['eth_chainId', 'eth_call']);
  assert.equal(r.actualDecimals, 6);
  assert.equal(r.decimalsMatch, true);
  assert.ok(!JSON.stringify(r).includes(sentinel));
  assert.equal((await probeChain({ ...chain, tokenDecimals: 18 }, async (u, i) => response(JSON.parse(i.body).method === 'eth_chainId' ? '0xa4b1' : '0x06'))).decimalsMatch, false);
  assert.equal((await probeChain(chain, async () => response('0x01'))).rpc, 'wrong_chain');
  const down = await probeChain(chain, async () => { throw Error(sentinel); });
  assert.ok(!JSON.stringify(down).includes(sentinel));
});

test('A3: full command takes a read-only transaction, rolls back and redacts connection failures', async () => {
  const calls = [];
  const env = { DATABASE_URL: sentinel };
  const r = await launchCheck({ env, clientFactory: () => ({ connect: async () => {}, query: async sql => {
    calls.push(sql); if (sql.startsWith('BEGIN')) return {};
    if (sql === 'ROLLBACK') return {};
    throw Error(sentinel);
  }, end: async () => {} }), news: async args => { assert.deepEqual(args, ['--db']); return { reachesAhead: false, plans: [] }; } });
  assert.match(calls[0], /READ ONLY/);
  assert.equal(calls.at(-1), 'ROLLBACK');
  assert.ok(calls.every(s => /^(BEGIN|SELECT|ROLLBACK)/.test(s)));
  assert.ok(!JSON.stringify(r).includes(sentinel));
  assert.equal(r.ok, false);
  assert.ok(r.issues.includes('database_read_failed'));
  const source = readFileSync(new URL('../launch-check.mjs', import.meta.url), 'utf8');
  assert.match(source, /'ops:news-coverage'/, 'reuse the FIX9 command');
});
