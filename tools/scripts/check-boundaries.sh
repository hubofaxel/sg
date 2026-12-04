#!/usr/bin/env bash
# check-boundaries.sh — enforce architecture boundaries
# Phaser imports must only appear inside packages/game/
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
violations=0

# Rule 1: Phaser imports only in packages/game/
phaser_outside=$(grep -rn "from ['\"]phaser['\"]" \
	--include='*.ts' --include='*.svelte' \
	"$ROOT/apps" "$ROOT/packages/contracts" "$ROOT/packages/content" "$ROOT/packages/ui" \
	2>/dev/null || true)

if [ -n "$phaser_outside" ]; then
	echo "BOUNDARY VIOLATION: Phaser imported outside packages/game/"
	echo "$phaser_outside"
	violations=$((violations + 1))
fi

# Rule 2: @sg/game internals not imported (only barrel export allowed)
game_internals=$(grep -rn "from ['\"]@sg/game/src" \
	--include='*.ts' --include='*.svelte' \
	"$ROOT/apps" "$ROOT/packages" \
	2>/dev/null || true)

if [ -n "$game_internals" ]; then
	echo "BOUNDARY VIOLATION: @sg/game internals imported (use barrel export)"
	echo "$game_internals"
	violations=$((violations + 1))
fi

# Rule 3: Svelte runes only in .svelte or .svelte.ts files (not plain .ts)
rune_in_ts=$(grep -rn '\$state\b\|\$derived\b\|\$effect\b' \
	--include='*.ts' \
	"$ROOT/apps" "$ROOT/packages" \
	2>/dev/null | grep -v '\.svelte\.ts:' | grep -v 'node_modules' | grep -v '\.svelte-kit' || true)

if [ -n "$rune_in_ts" ]; then
	echo "BOUNDARY VIOLATION: Svelte runes used in plain .ts file (must be .svelte.ts)"
	echo "$rune_in_ts"
	violations=$((violations + 1))
fi

if ! node "$ROOT/tools/scripts/check-sim-boundaries.mjs"; then
	violations=$((violations + 1))
fi

if ! node "$ROOT/tools/scripts/check-field-prompts.mjs"; then
	violations=$((violations + 1))
fi

if [ "$violations" -gt 0 ]; then
	echo ""
	echo "$violations boundary violation(s) found."
	exit 1
fi

echo "Boundary checks passed."
