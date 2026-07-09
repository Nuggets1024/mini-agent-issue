#!/usr/bin/env bash
set -euo pipefail

PROJECT_NAME="${PROJECT_NAME:-mini-agent-issue}"
BUCKET_NAME="${BUCKET_NAME:-mini-agent-issue-attachments}"

echo "==> Checking Wrangler authentication"
npx wrangler whoami

echo "==> Installing dependencies"
npm --prefix worker install
npm --prefix web install

echo "==> Creating D1 database: ${PROJECT_NAME}"
D1_OUTPUT=$(npx wrangler d1 create "$PROJECT_NAME" 2>&1 | tee /dev/stderr)
DB_ID=$(echo "$D1_OUTPUT" | sed -n 's/.*database_id = "\([^"]*\)".*/\1/p' | head -n 1)
if [[ -z "$DB_ID" ]]; then
  echo "Cannot parse database_id. Paste it into worker/wrangler.toml manually." >&2
  exit 1
fi

python - <<PY
from pathlib import Path
p = Path('worker/wrangler.toml')
s = p.read_text()
s = s.replace('database_id = "REPLACE_WITH_YOUR_D1_DATABASE_ID"', 'database_id = "$DB_ID"')
p.write_text(s)
PY

echo "==> Creating R2 bucket: ${BUCKET_NAME}"
npx wrangler r2 bucket create "$BUCKET_NAME"

echo "==> Applying D1 migrations"
npx wrangler d1 execute "$PROJECT_NAME" --file=./worker/migrations/0001_init.sql --remote

if [[ -z "${AUTH_TOKEN:-}" ]]; then
  read -rsp "Enter AUTH_TOKEN for web login: " AUTH_TOKEN
  echo
fi
printf '%s' "$AUTH_TOKEN" | npx wrangler secret put AUTH_TOKEN --config worker/wrangler.toml

echo "==> Deploying Worker"
DEPLOY_OUTPUT=$(npx wrangler deploy --config worker/wrangler.toml 2>&1 | tee /dev/stderr)
WORKER_URL=$(echo "$DEPLOY_OUTPUT" | grep -Eo 'https://[^ ]+\.workers\.dev' | head -n 1 || true)
if [[ -z "$WORKER_URL" ]]; then
  read -rp "Paste Worker URL: " WORKER_URL
fi

echo "VITE_API_BASE=$WORKER_URL" > web/.env
npm --prefix web run build
npx wrangler pages deploy web/dist --project-name="$PROJECT_NAME"

echo "Done. Worker: $WORKER_URL"
