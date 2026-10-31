#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."

data="${SANDBOX_DIR:-$HOME/.local/share/sth-life/sandbox}"
mkdir -p "$data"
chmod 700 "$data"

key_file="$data/vault-key"
if [ ! -f "$key_file" ]; then
  (umask 077 && openssl rand 32 | base64 | tr '+/' '-_' | tr -d '=\n' > "$key_file")
fi
key="$(cat "$key_file")"

(cd ../budget && bun run build:client)
(cd ../wish-farm && bun run build:client)

export APPS=budget,wish-farm,ynab
export PORT_BASE="${SANDBOX_PORT_BASE:-3300}"
export TIME_TRAVEL=true
export DATA_DIR="$data"
export CLIENTS_DIR=..
export YNAB_WRITE_ANSWERS=../../packages/ynab/fixtures
if [ "${1:-}" = "--fake" ]; then
  export YNAB_FIXTURES=../../packages/ynab/fixtures
  echo "sandbox: YNAB answers from the fake plan in packages/ynab/fixtures; connect with any token"
fi
export YNAB_TOKEN_KEY="$key"
export WISH_FARM_BUDGET_TOKEN_KEY="$key"

echo "sandbox: budget http://localhost:$((PORT_BASE + 3)), wish farm http://localhost:$((PORT_BASE + 2)), data in $data"
exec bun src/app/server.ts
