#!/usr/bin/env bash
# Access audit (brief §3.1): is historical SIP quote / trade data reachable with the repository's existing Alpaca
# credentials? One minimal request per endpoint for a fixed 1-second DEVELOPMENT-period window; prints only HTTP status,
# record counts, field names and timestamps (never credentials, never prices of the validation period).
# Usage (repository root): tools/qqq-multi-hour-feasibility/alpaca-probe.sh <out.json>
set -euo pipefail
OUT=${1:?out.json}
set -a; . ./.env; set +a
: "${ALPACA_API_KEY:?}" "${ALPACA_SECRET_KEY:?}"
START=2019-06-12T14:00:00Z
END=2019-06-12T14:00:01Z
probe() {
  local kind=$1 url=$2
  local body code
  body=$(mktemp)
  code=$(curl -sS -o "$body" -w '%{http_code}' -G "$url" \
    -H "APCA-API-KEY-ID: $ALPACA_API_KEY" -H "APCA-API-SECRET-KEY: $ALPACA_SECRET_KEY" \
    --data-urlencode "start=$START" --data-urlencode "end=$END" --data-urlencode "feed=sip" --data-urlencode "limit=5")
  jq -c --arg kind "$kind" --arg code "$code" '{kind:$kind, http:($code|tonumber), records:((.quotes // .trades // []) | length),
    fields:(((.quotes // .trades // [])[0] // {}) | keys), firstTime:(((.quotes // .trades // [])[0] // {}).t),
    hasNextPage:(.next_page_token != null), message:(.message // null)}' "$body" 2>/dev/null \
    || jq -nc --arg kind "$kind" --arg code "$code" '{kind:$kind, http:($code|tonumber), parse:"non-JSON body"}'
  rm -f "$body"
}
{
  probe quotes "https://data.alpaca.markets/v2/stocks/QQQ/quotes"
  probe trades "https://data.alpaca.markets/v2/stocks/QQQ/trades"
} | jq -s --arg at "$(date -u +%FT%TZ)" --arg window "$START → $END (2019-06-12 10:00:00–10:00:01 ET)" \
  '{probedAt:$at, window:$window, feed:"sip", results:.}' > "$OUT"
cat "$OUT"
