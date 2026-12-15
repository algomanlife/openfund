-- Read-only inventory for operators. A match is not proof of payment.
SELECT a.id AS attempt_id, a.purchase_order_id, a.chain_id, a.first_seen_at,
       a.last_attempt_at, a.error_code, a.review_status AS attempt_review,
       t.match_status, t.review_status AS transaction_review
FROM payment_attempts a
JOIN payment_transactions t USING (chain_id, tx_hash)
WHERE a.status = 'pending' AND a.retryable AND a.first_seen_at <= now() - interval '24 hours'
  AND t.source = 'watcher' AND t.status = 'observed'
  AND NOT EXISTS (SELECT 1 FROM payment_allocations x WHERE x.transaction_id = t.id)
ORDER BY a.first_seen_at, a.id;
