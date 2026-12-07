#!/bin/zsh
# Starts the Udaan app. Usage: ./start.sh        (development)
#                               ./start.sh prod   (build once, then run fast)
#                               ./start.sh seed [--reset]  (load sample data)
cd "$(dirname "$0")"
export PATH="$HOME/.local/node/bin:$PATH"
export NEXT_TELEMETRY_DISABLED=1
if [[ "$1" == "seed" ]]; then
  exec node scripts/seed.mts "${@:2}"
elif [[ "$1" == "prod" ]]; then
  npx next build && exec npx next start -p "${PORT:-3000}"
else
  exec npx next dev -p "${PORT:-3000}"
fi
