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

ports="${SANDBOX_PORT_BASE:-3300}"

export APPS=budget,wish-farm,ynab
export PORT_BASE="$ports"
export TIME_TRAVEL=true
export DATA_DIR="$data"
export CLIENTS_DIR=..
export YNAB_WRITE_ANSWERS=../../packages/ynab/fixtures
export YNAB_TOKEN_KEY="$key"
export WISH_FARM_BUDGET_TOKEN_KEY="$key"
if [ "${1:-}" = "--fake" ]; then
  plan_spec="${SANDBOX_PLAN:-$HOME/.config/sth-life/sandbox-plan.json}"
  [ -f "$plan_spec" ] || plan_spec=../../packages/ynab/tools/sample-plan.json
  bun ../../packages/ynab/tools/sample-plan.ts "$plan_spec" "$data/ynab-plan"
  export YNAB_FIXTURES="$data/ynab-plan"
  export SANDBOX_START="$(bun -e "console.log((await Bun.file('$plan_spec').json()).start)")"
  echo "sandbox: YNAB answers from the plan in $plan_spec"
fi

trap 'kill 0' EXIT INT TERM

(cd ../budget && bun run build:client && bun run build:watch) &
(cd ../wish-farm && bun run build:client && bun run build:watch) &
until [ -f ../budget/dist/client/index.html ] && [ -f ../wish-farm/dist/client/index.html ]; do sleep 1; done

if [ "${1:-}" = "--fake" ]; then
  bun tools/seed-sandbox.ts "http://localhost:$((ports + 3))" &
fi

echo "sandbox: budget http://localhost:$((ports + 3)), wish farm http://localhost:$((ports + 2)); every save rebuilds the app; data in $data"
bun src/app/server.ts
