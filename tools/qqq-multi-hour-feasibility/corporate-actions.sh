#!/usr/bin/env bash
# QQQ corporate actions from the existing authorized provider (Alpaca Market Data v1 corporate actions; the repository's
# .env credentials, never printed). Splits / unit splits / stock dividends / name and CUSIP changes are requested for the
# whole stored history 2016-01-01 → 2026-10-30 (metadata: was there any price-basis event?); CASH DIVIDENDS ONLY for the
# development window 2016-01-01 → 2024-12-31 (no validation-period amounts are requested).
# Usage (repository root): tools/qqq-multi-hour-feasibility/corporate-actions.sh <out-dir>
set -euo pipefail
OUT=${1:?out-dir}
mkdir -p "$OUT"
set -a; . ./.env; set +a
: "${ALPACA_API_KEY:?}" "${ALPACA_SECRET_KEY:?}"
fetch() {
  local name=$1 types=$2 start=$3 end=$4 token="" page=0
  : > "$OUT/$name.jsonl"
  while :; do
    local args=(--data-urlencode "symbols=QQQ" --data-urlencode "types=$types" --data-urlencode "start=$start"
      --data-urlencode "end=$end" --data-urlencode "limit=1000")
    [ -n "$token" ] && args+=(--data-urlencode "page_token=$token")
    local body
    body=$(curl -fsS --retry 5 --retry-all-errors -G "https://data.alpaca.markets/v1/corporate-actions" \
      -H "APCA-API-KEY-ID: $ALPACA_API_KEY" -H "APCA-API-SECRET-KEY: $ALPACA_SECRET_KEY" "${args[@]}")
    echo "$body" | jq -c '.' >> "$OUT/$name.jsonl"
    page=$((page + 1))
    token=$(echo "$body" | jq -r '.next_page_token // empty')
    [ -z "$token" ] && break
  done
  echo "$name: $page page(s)"
}
fetch price-basis "forward_split,reverse_split,unit_split,stock_dividend,stock_and_cash_merger,stock_merger,spin_off,name_change" 2016-01-01 2026-10-30
fetch dividends-development "cash_dividend" 2016-01-01 2024-12-31
date -u +%FT%TZ > "$OUT/retrievedAt.txt"
sha256sum "$OUT"/*.jsonl
