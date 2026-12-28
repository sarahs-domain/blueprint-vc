#!/usr/bin/env bash
# Runs the database rule tests against the local Supabase started with `npx supabase start`.
set -euo pipefail
status=$(npx supabase status -o json)
key() { node -e "process.stdout.write(JSON.parse(process.argv[1])[process.argv[2]])" "$status" "$1"; }
export SUPABASE_URL="$(key API_URL)"
export SUPABASE_ANON_KEY="$(key ANON_KEY)"
export SUPABASE_SERVICE_ROLE_KEY="$(key SERVICE_ROLE_KEY)"
exec npx vitest run --config vitest.db.config.ts "$@"
