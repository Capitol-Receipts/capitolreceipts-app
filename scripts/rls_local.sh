#!/usr/bin/env bash
# Row-level security test on a throwaway local Supabase. Never connects to production.
# Used by the "rls" job in .github/workflows/ci.yml. By hand: bash scripts/rls_local.sh (needs Docker, psql and the
# Supabase CLI). Refuses to start if a local Supabase is already running.
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
base=20261211220000 # the last migration already inside supabase/tests/schema.sql
db=postgresql://postgres:postgres@127.0.0.1:54322/postgres

work=$(mktemp -d)
cd "$work"
supabase init --force >/dev/null
sed -i.bak 's/^project_id = .*/project_id = "rls-test"/' supabase/config.toml
trap 'supabase stop --no-backup >/dev/null 2>&1 || true; rm -rf "$work"' EXIT
supabase db start

run() { echo "· ${1#"$root"/}"; psql "$db" -X -q -v ON_ERROR_STOP=1 -f "$1" >/dev/null; }
run "$root/supabase/tests/schema.sql"
psql "$db" -X -q -v ON_ERROR_STOP=1 -c 'set client_min_messages = warning; create extension if not exists pg_cron'
for f in "$root"/supabase/migrations/*.sql; do
  v=$(basename "$f"); v=${v%%_*}
  # older files are named by date only (20261110): pad them so they compare as numbers
  while [ ${#v} -lt 14 ]; do v="${v}0"; done
  if [ "$v" -gt "$base" ]; then run "$f"; fi
done
run "$root/supabase/tests/seed.sql"
run "$root/supabase/tests/rls.sql"
echo "Row-level security test passed."
