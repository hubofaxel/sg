#!/usr/bin/env bash
# Claude command hooks receive one JSON event on stdin.
set -euo pipefail
root=$(cd "${CLAUDE_PROJECT_DIR:-.}" && pwd -P)
event=$(cat)
file=$(jq -er '.tool_input.file_path // .tool_input.path' <<<"$event")
tool=$(jq -er '.tool_name' <<<"$event")
agent=$(jq -r '.agent_type // "main"' <<<"$event")
# Resolve a relative tool path from the event's working directory.
if [[ "$file" != /* ]]; then
  cwd=$(jq -r '.cwd // empty' <<<"$event")
  file="${cwd:-$root}/$file"
fi
file=$(realpath "$file")
case "$file" in "$root"/*) ;; *) exit 0 ;; esac
relative=${file#"$root"/}
branch=$(git -C "$root" branch --show-current)
mkdir -p "$root/.dev-logs"
jq -cn --arg ts "$(date -u +%FT%TZ)" --arg agent "$agent" --arg branch "$branch" \
  --arg tool "$tool" --arg file "$relative" \
  '{ts:$ts,agent:$agent,branch:$branch,tool:$tool,file:$file}' >> "$root/.dev-logs/agent-audit.jsonl"
case "$relative" in
  *.ts|*.tsx|*.svelte|*.js|*.mjs|*.jsx|*.json|*.css)
    cd "$root"
    "$root/node_modules/.bin/biome" check --write --no-errors-on-unmatched "./$relative" >&2 ;;
esac
