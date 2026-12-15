# Execution and recovery checks

Use a read-only replica or read-only session for triage. Record the environment,
commit, UTC interval and aggregate counts. Keep customer evidence private.
The queries flag candidates for investigation. They cannot prove a historical
market price, a lost crossing or a wrong award.

## Accepted payments

```sql
BEGIN READ ONLY;
SELECT count(*) AS missing_handoffs,
       max(now() - i.submitted_at) AS oldest_missing
FROM payment_intents i
LEFT JOIN payment_attempts a ON a.purchase_order_id=i.purchase_order_id
 AND a.chain_id=i.chain_id AND a.tx_hash=i.tx_hash
WHERE i.status='submitted' AND a.id IS NULL;

SELECT retryable, review_status, count(*) AS pending,
       max(now()-first_seen_at) AS oldest_pending,
       max(now()-last_attempt_at) AS longest_idle, max(attempts) AS most_attempts
FROM payment_attempts WHERE status='pending' GROUP BY retryable, review_status;

SELECT a.status, count(*) AS disagreements
FROM payment_attempts a
WHERE a.status <> 'confirmed' AND EXISTS (
 SELECT 1 FROM payment_transactions t JOIN payment_allocations l ON l.transaction_id=t.id
 WHERE t.chain_id=a.chain_id AND t.tx_hash=a.tx_hash
 AND l.purchase_order_id=a.purchase_order_id AND l.kind='order')
GROUP BY a.status;
ROLLBACK;
```

1. Compare the oldest idle age to the recovery interval and backoff. Check
   the payment-recovery role, verifier configuration, provider and worker failures.
   The worker claims a bounded batch by advancing last_attempt_at under row lock.
   It releases locks before RPC. A crash delays the next claim until eligibility
   returns. Slow overlapping calls still rely on ledger uniqueness.
2. With owner oversight, restore the worker and observe two sweeps. It repairs
   eligible submitted intents on payable pending or expired orders. Recent
   retries back off up to eight times the configured age. The stranded sweep
   handles older evidence after 24 hours with a five-minute minimum interval.
   Pending escalation is separate. Re-run the read-only checks.
3. For any unresolved case compare the original order, chain, payer, token,
   recipient, finality, allocations, invoice and challenge in Backstage.
   Use audited re-verification for verified ownership only. Preserve permanent
   denials and review decisions. Escalate discrepancies to the owner. Never
   infer credit from a hash, rewrite an allocation or request a second transfer.

## Trading and market continuity

An omitted account on submission means the default demo. Explicit account
references must resolve to the owned trading account. Use one reference per
request. Legacy object mutations without scope retain ownership checks. Send
an explicit reference on new clients. Investigate conflicts using the original
order and account before retrying.

Check failed engine passes alongside worker progress. Compare current inventory,
Oracle records and mirror snapshots. A removed instrument must lose its mark.
Keep pending orders and exposure blocked without a fresh executable quote.
Investigate missing quotes promptly. Restore the feed and verify fresh evidence
before resuming valuation. Escalate permanent removal or gaps to the owner for
a documented decision. Do not invent fills, replay stale prices or assume
transient crossings between observed marks were executed.

## Tournament review

```sql
BEGIN READ ONLY;
SELECT s.tournament_id, count(*) AS outside_window
FROM tournament_snapshots s JOIN tournaments t ON t.id=s.tournament_id
WHERE s.observed_at >= t.ends_at OR s.observed_at < t.starts_at
GROUP BY s.tournament_id;

SELECT tournament_id, registration_id, observed_at, count(*) AS conflicting_samples
FROM tournament_snapshots
GROUP BY tournament_id, registration_id, observed_at
HAVING count(DISTINCT (balance,equity)) > 1;
ROLLBACK;
```

Live ranks use provisional samples. Each worker reads the candidate list once,
then locks eligibility, reads account and positions in one statement, and
conditionally inserts before the database cutoff in a short transaction per
registration. Check lock waits and sample freshness under load. Missing marks
skip valuation. Compare flagged samples with the ledger, open quantities,
fees, archived quotes, UTC+3 closing days and frozen tie-breaks. Request owner
review before any remediation. Leave frozen prizes unchanged.
