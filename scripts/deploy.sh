#!/usr/bin/env bash
# One-shot deploy on Finland server.
# Usage: ./scripts/deploy.sh

set -euo pipefail

cd "$(dirname "$0")/.."

if [ ! -f .env ]; then
  echo "Missing .env file. Copy .env.example and fill in values."
  exit 1
fi

echo "Building containers…"
docker compose build

echo "Starting…"
docker compose up -d

echo "Waiting for health…"
sleep 5
docker compose ps

echo ""
echo "Logs (Ctrl+C to exit):"
docker compose logs -f --tail=50 faucet
