#!/usr/bin/env bash
# Claude supplies a JSON event on stdin. Other agents can read the same checkout log.
set -eu
file=$(jq -r '.tool_input.file_path // .tool_input.path // empty')
case "$file" in *.svelte|*.ts|*.js|*.css) ;; *) exit 0 ;; esac
log="${CLAUDE_PROJECT_DIR:-.}/.dev-logs/vite-dev.log"
[[ -f "$log" ]] || exit 0
messages=$(tail -40 "$log" | grep -Ei 'error|exception|failed|cannot find| 500 ' | tail -5 || true)
if [[ -n "$messages" ]]; then
  jq -cn --arg text "$messages" '{hookSpecificOutput:{hookEventName:"PostToolUse",additionalContext:("Recent entries in this checkout’s Vite log:\n"+$text)}}'
fi
