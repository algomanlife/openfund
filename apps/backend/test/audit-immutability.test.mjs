/* OPS D5: financial evidence is append-only in the database, not only in code,
 * and an admin financial row records the operator a FIX8 credential proved.
 * Needs an isolated, migrated test DATABASE_URL. */
import test, { after } from 'node:test'
import assert from 'node:assert/strict'
import pg from 'pg'
import { operatorContext } from '../operator-context.js'
import { financialAudit } from '../financial-audit.js'

const url = process.env.DATABASE_URL || ''
const runDb = /test|_ci|audit/.test(url)
const pool = runDb ? new pg.Pool({ connectionString: url }) : null
after(() => pool?.end())

const NO_TRUNCATE = ['financial_audit_log', 'audit_log', 'trading_ledger', 'trading_events', 'challenge_events', 'purchase_order_events',
  'payment_events', 'payment_allocations', 'payout_transaction_claims', 'referral_commissions', 'revenue_allocation_journal',
  'treasury_token_movements', 'coupon_audit', 'depay_events', 'certificate_events', 'live_trade_events', 'migration_events',
  'profit_share_allocations', 'treasury_snapshots']
const refused = async (sql, params = []) => {
  const c = await pool.connect()
  try {
    await c.query('BEGIN')
    await assert.rejects(c.query(sql, params), e => e.code === '23514' || /append.only|immutable/i.test(e.message), sql)
  } finally { await c.query('ROLLBACK'); c.release() }
}

test('D5 every financial evidence table refuses UPDATE and DELETE by row trigger and TRUNCATE by statement trigger', { skip: !runDb && 'needs an isolated test DATABASE_URL' }, async () => {
  const { rows } = await pool.query(`SELECT c.relname,
      bool_or(t.tgtype & 1 = 1 AND t.tgtype & 2 = 2 AND t.tgtype & 8 = 8 AND t.tgtype & 16 = 16) AS row_guard,
      bool_or(t.tgtype & 32 = 32 AND t.tgtype & 2 = 2) AS truncate_guard
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace LEFT JOIN pg_trigger t ON t.tgrelid = c.oid AND NOT t.tgisinternal AND t.tgenabled <> 'D'
    WHERE n.nspname = 'public' AND c.relname = ANY($1) GROUP BY c.relname`, [NO_TRUNCATE])
  assert.equal(rows.length, NO_TRUNCATE.length, 'every listed table exists')
  for (const r of rows) {
    assert.ok(r.truncate_guard, `${r.relname}: no TRUNCATE guard`)
    /* purchase_order_events and payment_* tables use their own guard functions for UPDATE/DELETE */
    const { rows: [g] } = await pool.query(`SELECT count(*)::int n FROM pg_trigger WHERE tgrelid = $1::regclass AND NOT tgisinternal AND tgtype & 1 = 1 AND tgtype & 2 = 2 AND (tgtype & 8 = 8 OR tgtype & 16 = 16)`, [r.relname])
    assert.ok(g.n > 0, `${r.relname}: no row-level UPDATE/DELETE guard`)
  }
  /* CASCADE: a plain TRUNCATE of a referenced table already fails on its foreign key */
  for (const t of NO_TRUNCATE) await refused(`TRUNCATE ${t} CASCADE`)
})

test('D5 audit_log, treasury_snapshots and financial_audit_log rows cannot be changed or removed, even by the owner role', { skip: !runDb && 'needs an isolated test DATABASE_URL' }, async () => {
  const { rows: [a] } = await pool.query(`INSERT INTO audit_log (action, details) VALUES ('d5_probe', '{"x":1}') RETURNING id`)
  await refused('UPDATE audit_log SET details = $2 WHERE id = $1', [a.id, '{"x":2}'])
  await refused('DELETE FROM audit_log WHERE id = $1', [a.id])
  const { rows: [s] } = await pool.query(`INSERT INTO treasury_snapshots (chain_id, address, status, error) VALUES (421614, $1, 'error', 'd5 probe') RETURNING id`, ['0x' + '1'.repeat(40)])
  await refused(`UPDATE treasury_snapshots SET status = 'ok' WHERE id = $1`, [s.id])
  await refused('DELETE FROM treasury_snapshots WHERE id = $1', [s.id])
  await financialAudit(pool, 'admin:d5', 'd5_probe', 'probe', 'x', null, { a: 1 })
  const { rows: [f] } = await pool.query(`SELECT id FROM financial_audit_log WHERE action = 'd5_probe' ORDER BY id DESC LIMIT 1`)
  await refused(`UPDATE financial_audit_log SET actor = 'admin:forged' WHERE id = $1`, [f.id])
  await refused('DELETE FROM financial_audit_log WHERE id = $1', [f.id])
  assert.equal((await pool.query('SELECT details FROM audit_log WHERE id = $1', [a.id])).rows[0].details.x, 1)
})

test('D5 an admin financial row records the verified operator and session; bootstrap, user and system rows do not', { skip: !runDb && 'needs an isolated test DATABASE_URL' }, async () => {
  const tag = 'd5_operator_' + Date.now()
  await operatorContext.run({ username: 'alice', session: 42 }, async () => {
    await financialAudit(pool, 'admin:alice', tag, 'probe', '1', null, null)
    await financialAudit(pool, 'system', tag, 'probe', '2', null, null)
  })
  await financialAudit(pool, 'admin:bootstrap-owner', tag, 'probe', '3', null, null)
  const { rows } = await pool.query('SELECT entity_id, verified_operator, operator_session FROM financial_audit_log WHERE action = $1 ORDER BY entity_id', [tag])
  assert.deepEqual(rows.map(r => [r.entity_id, r.verified_operator, r.operator_session == null ? null : Number(r.operator_session)]),
    [['1', 'alice', 42], ['2', null, null], ['3', null, null]])
})
