#!/usr/bin/env bash
# Install only into the repository-owned default hooks directory.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
if git config --get core.hooksPath >/dev/null; then
  echo 'Custom core.hooksPath detected. Add pnpm precommit to the existing pre-commit chain.' >&2
  exit 1
fi
hook=$(git rev-parse --git-path hooks/pre-commit)
source_hook=tools/scripts/pre-commit-hook
if [[ -e "$hook" || -L "$hook" ]]; then
  if [[ -f "$hook" && -x "$hook" ]] && cmp -s "$hook" "$source_hook"; then
    echo "Ship Game pre-commit is already installed."
    exit 0
  fi
  echo "Existing $hook preserved. Add pnpm precommit to its pre-commit chain." >&2
  exit 1
fi
mkdir -p "$(dirname "$hook")"
# Linking a finished temporary file installs atomically without overwriting another hook.
tmp=$(mktemp "$(dirname "$hook")/.ship-precommit.XXXXXX")
trap 'rm -f "$tmp"' EXIT
cp "$source_hook" "$tmp"
chmod 755 "$tmp"
ln "$tmp" "$hook"
echo "Installed $hook"
