#!/usr/bin/env bash
# Inspect an isolated index snapshot so partial staging is respected.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
if [[ "$(git branch --show-current)" == main ]]; then
  echo 'Commit on a feature branch before landing on main.' >&2
  exit 1
fi
root=$PWD
snapshot=$(mktemp -d)
trap 'rm -rf "$snapshot"' EXIT
git checkout-index --all --prefix="$snapshot/"
ln -s "$root/node_modules" "$snapshot/node_modules"
ln -s "$root/apps/web/node_modules" "$snapshot/apps/web/node_modules"
files=()
while IFS= read -r -d '' file; do
  if [[ -f "$snapshot/$file" && ! -L "$snapshot/$file" ]]; then
    files+=("./$file")
  fi
done < <(git diff --cached --diff-filter=ACMRT --name-only -z)
cd "$snapshot"
if (( ${#files[@]} )); then
  "$root/node_modules/.bin/biome" check --no-errors-on-unmatched --files-ignore-unknown=true "${files[@]}"
fi
bash tools/scripts/check-boundaries.sh
