#!/bin/zsh
# Starts the Udaan app. Usage:
#   ./start.sh                  development (http://localhost:3000)
#   ./start.sh prod             build once, then run fast
#   ./start.sh setup-db         create/update the tables in Supabase
#   ./start.sh seed [--reset]   load sample data (--reset wipes everything first)
#   ./start.sh restore <file>   put a backup file back (replaces everything)
cd "$(dirname "$0")"
export PATH="$HOME/.local/node/bin:$PATH"
export NEXT_TELEMETRY_DISABLED=1
NODE_SCRIPT=(node --no-warnings --env-file=.env.local)
case "$1" in
  setup-db) exec $NODE_SCRIPT scripts/setup-db.mts ;;
  seed)     exec $NODE_SCRIPT scripts/seed.mts "${@:2}" ;;
  restore)  exec $NODE_SCRIPT scripts/restore.mts "${@:2}" ;;
  prod)     npx next build && exec npx next start -p "${PORT:-3000}" ;;
  *)        exec npx next dev -p "${PORT:-3000}" ;;
esac
