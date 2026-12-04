#!/usr/bin/env bash
# Managed background alternative to foreground pnpm dev. State belongs to this checkout.
set -euo pipefail
root=$(cd "$(dirname "$0")/../.." && pwd -P)
cd "$root"
web="$root/apps/web"
logs="$root/.dev-logs"
state="$logs/vite-dev.pid"
mkdir -p "$logs"
if ! mkdir "$logs/vite-control.lock" 2>/dev/null; then
  echo "Another start or stop is in progress ($logs/vite-control.lock)." >&2
  exit 1
fi
child=
cleanup() {
  if [[ -n "$child" ]]; then kill "$child" 2>/dev/null || true; wait "$child" 2>/dev/null || true; fi
  rmdir "$logs/vite-control.lock"
}
trap cleanup EXIT
trap 'exit 130' INT TERM HUP
cli="$web/node_modules/vite/bin/vite.js"
pid=
port=
owns_server() {
  [[ "$pid" =~ ^[1-9][0-9]+$ && "$port" =~ ^[0-9]+$ ]] || return 1
  local command
  command=$(ps -ww -p "$pid" -o command= 2>/dev/null) || return 1
  [[ "$command" == *"/node $cli dev --host 127.0.0.1 --port $port --strictPort --clearScreen false" ]]
}
if [[ -f "$state" ]]; then read -r pid port < "$state" || true; fi
case "${1:-start}" in
  status)
    if owns_server; then echo "Game server at http://127.0.0.1:$port (PID $pid)"; else exit 1; fi
    ;;
  stop)
    if owns_server; then
      kill -TERM "$pid"
      for ((i=0; i<50; i++)); do owns_server || break; sleep 0.1; done
      if owns_server; then echo "Server is still stopping (PID $pid)." >&2; exit 1; fi
      echo "Stopped game server $pid"
    else echo "No managed server for this checkout."; fi
    rm -f "$state"
    ;;
  start)
    if owns_server; then echo "Already running at http://127.0.0.1:$port"; exit 0; fi
    port=${DEV_PORT:-5173}
    if ! [[ "$port" =~ ^[1-9][0-9]{0,4}$ ]] || ((port>65535)); then echo "Invalid DEV_PORT." >&2; exit 2; fi
    node=$(mise which node)
    log=$(mktemp "$logs/vite-dev-XXXXXX")
    ln -sfn "$(basename "$log")" "$logs/vite-dev.log"
    cd "$web"
    nohup "$node" "$cli" dev --host 127.0.0.1 --port "$port" --strictPort --clearScreen false </dev/null >"$log" 2>&1 &
    child=$!
    for ((i=0; i<150; i++)); do
      if ! kill -0 "$child" 2>/dev/null; then cat "$log" >&2; exit 1; fi
      if grep -q 'Local:' "$log"; then
        echo "$child $port" > "$state"
        child=
        echo "Game server at http://127.0.0.1:$port · log $log"
        exit 0
      fi
      sleep 0.1
    done
    tail -20 "$log" >&2
    exit 1
    ;;
  *) echo "Usage: dev-server.sh [start|status|stop]" >&2; exit 2 ;;
esac
