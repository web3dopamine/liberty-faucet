#!/usr/bin/env bash
# Alerts when faucet balance drops below a threshold.
# Add to crontab on Finland, e.g. every 30 min:
#   */30 * * * * /root/liberty-faucet/scripts/balance-alert.sh

set -e

cd "$(dirname "$0")/.."

# Threshold in whole LBRTY
THRESHOLD="${BALANCE_THRESHOLD:-10}"

# Discord/Slack webhook for alerts (optional)
ALERT_WEBHOOK="${ALERT_WEBHOOK:-}"

# Source .env for FAUCET_PRIVATE_KEY and RPC_URL
if [ -f .env ]; then
  set -o allexport
  # shellcheck disable=SC1091
  source .env
  set +o allexport
fi

# Derive faucet address from private key
ADDR=$(docker compose exec -T faucet node -e "
import('viem/accounts').then(m => {
  console.log(m.privateKeyToAccount(process.env.FAUCET_PRIVATE_KEY).address);
});
" 2>/dev/null | tr -d '\r\n')

# Query balance
BAL_HEX=$(curl -sS "$RPC_URL" \
  -H "Content-Type: application/json" \
  --data "{\"jsonrpc\":\"2.0\",\"method\":\"eth_getBalance\",\"params\":[\"$ADDR\",\"latest\"],\"id\":1}" \
  | sed -E 's/.*"result":"([^"]+)".*/\1/')

# Hex wei → LBRTY (integer part only, good enough for alerting)
BAL_WEI_DEC=$(printf "%d" "$BAL_HEX")
BAL_LBRTY=$(echo "$BAL_WEI_DEC / 1000000000000000000" | bc)

echo "Faucet $ADDR balance: $BAL_LBRTY LBRTY"

if [ "$BAL_LBRTY" -lt "$THRESHOLD" ]; then
  MSG="⚠️ Liberty Faucet balance LOW: ${BAL_LBRTY} LBRTY (threshold: ${THRESHOLD}). Address: ${ADDR}"
  echo "$MSG"
  if [ -n "$ALERT_WEBHOOK" ]; then
    curl -sS -X POST "$ALERT_WEBHOOK" \
      -H "Content-Type: application/json" \
      --data "{\"content\": \"$MSG\"}" > /dev/null
  fi
fi
