#!/usr/bin/env bash
# Keep stderr, stdout, elapsed time and the real Vite exit status for each run.
set -euo pipefail
root=$(cd "$(dirname "$0")/../.." && pwd)
mode=${1:?Expected dev, preview or build}
shift
case "$mode" in dev|preview|build) ;; *) echo "Unknown Vite mode $mode" >&2; exit 2 ;; esac
directory="$root/.dev-logs"
mkdir -p "$directory"
log=$(mktemp "$directory/vite-$mode-XXXXXX")
ln -sfn "$(basename "$log")" "$directory/vite-$mode.log"
echo "sg $mode log: $log"
{
  echo "sg $mode · $(date -u '+%FT%TZ') · base=${BASE_PATH:-/}"
  time -p vite "$mode" --clearScreen false "$@"
} 2>&1 | tee "$log"
