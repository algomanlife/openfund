#!/usr/bin/env bash
# OPS A14: sign-up, sign-in and purchase-path load on an isolated local stack.
# Prepares a disposable *_test database (migrate twice, seed plans, a synthetic
# economic-calendar coverage row so news-rule plans are sellable offline),
# starts the mock chain (:18091), the synthetic Gains server and the backend
# (production mode, one process), runs harness/auth-purchase-load.mjs and stops
# everything. Usage: auth-purchase.sh <run-dir>   (env: RATES, STAGE_S, RETURNING)
set -euo pipefail
source "$(dirname "$0")/env.sh"
RUN="${1:?run dir}"; mkdir -p "$RUN"; RUN="$(cd "$RUN" && pwd)"
case "$DATABASE_URL" in *_test) ;; *) echo "refusing: DATABASE_URL must be a *_test database" >&2; exit 1 ;; esac
DB_NAME="${DATABASE_URL##*/}"
export PURCHASE_PAYMENT_RECEIVER=0x000000000000000000000000000000000000a14a
export PURCHASE_PAYMENT_TOKEN=0x00000000000000000000000000000000000a14c0
export PURCHASE_PAYMENT_DECIMALS=6 PURCHASE_PAYMENT_CHAIN=42161 PURCHASE_RPC_URL=http://127.0.0.1:18091

if [ -z "${KEEP_DB:-}" ]; then
  ( cd "$BACKEND_DIR" && npm run -s migrate >/dev/null && npm run -s migrate >/dev/null && npm run -s seed-plans >/dev/null )
  # synthetic, event-free coverage window: the calendar feed is not reachable offline
  psql -q "$DATABASE_URL" -c "INSERT INTO economic_calendar_coverage (source, covers_from, covers_to, event_count, actor)
    VALUES ('Forex Factory (automatic)', now() - interval '1 day', now() + interval '30 days', 0, 'a14-load-test')"
fi

node "$CAP_DIR/harness/mock-chain.mjs" 18091 > "$RUN/mock-chain.log" 2>&1 &
CHAIN_PID=$!
cleanup() {
  kill "$(cat "$RUN/backend.pid" 2>/dev/null)" "$(cat "$RUN/mock.pid" 2>/dev/null)" "$CHAIN_PID" 2>/dev/null || true
}
trap cleanup EXIT
sleep 1
"$CAP_DIR/harness/start-backend.sh" "$RUN"
TARGET="$TARGET" OUT="$RUN/auth-purchase-summary.json" node "$CAP_DIR/harness/auth-purchase-load.mjs" | tee "$RUN/auth-purchase.log"
grep -ciE "error|unhandled" "$RUN/backend.log" | xargs echo "backend log error lines:" || true
echo "database: $DB_NAME"
