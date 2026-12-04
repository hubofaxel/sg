#!/usr/bin/env bash
# Generate the Claude-specific inventory. AGENTS.md is maintained by hand.
set -euo pipefail
export LC_ALL=C
cd "$(git rev-parse --show-toplevel)"
target=docs/claude-roster.md
case "${1-}" in
  ""|--check) ;;
  *) echo "Usage: pnpm agents:sync [--check]" >&2; exit 2 ;;
esac
OUT="$(mktemp)"
trap 'rm -f "$OUT"' EXIT
cat > "$OUT" <<'HEADER'
# Claude Code roster

Generated from the project’s Claude configuration. Run `pnpm agents:sync` after changing agent, skill, command or hook definitions. The [portable agent guide](../AGENTS.md) contains the rules shared across harnesses.

## Agents

| Agent | Model | Memory setting | Description |
|---|---|---|---|
HEADER

# Parse agent frontmatter
for f in .claude/agents/*.md; do
  name="" model="" desc="" memory="-"
  in_frontmatter=false
  while IFS= read -r line; do
    if [[ "$line" == "---" ]]; then
      if $in_frontmatter; then break; fi
      in_frontmatter=true
      continue
    fi
    if $in_frontmatter; then
      case "$line" in
        name:*) name="${line#name: }" ;;
        model:*) model="${line#model: }" ;;
        memory:*) memory="${line#memory: }" ;;
        description:*) desc="${line#description: }" ;;
      esac
    fi
  done < "$f"
  printf '| %s | %s | %s | %s |\n' "$name" "$model" "$memory" "$desc" >> "$OUT"
done

# MCP server scoping
echo "" >> "$OUT"
echo "### MCP Server Scoping" >> "$OUT"
echo "" >> "$OUT"
has_mcp=false
for f in .claude/agents/*.md; do
  name=""
  mcps=()
  in_frontmatter=false
  in_mcp=false
  while IFS= read -r line; do
    if [[ "$line" == "---" ]]; then
      if $in_frontmatter; then break; fi
      in_frontmatter=true
      continue
    fi
    if $in_frontmatter; then
      case "$line" in
        name:*) name="${line#name: }" ;;
        mcpServers:*) in_mcp=true ;;
        "  - "*)
          if $in_mcp; then
            mcps+=("${line#  - }")
          fi
          ;;
        *) in_mcp=false ;;
      esac
    fi
  done < "$f"
  if [[ ${#mcps[@]} -gt 0 ]]; then
    if ! $has_mcp; then
      echo "| Agent | MCP Servers |" >> "$OUT"
      echo "|---|---|" >> "$OUT"
      has_mcp=true
    fi
    printf '| %s | %s |\n' "$name" "${mcps[*]}" >> "$OUT"
  fi
done
if ! $has_mcp; then
  echo "No agents have scoped MCP servers." >> "$OUT"
fi

cat >> "$OUT" <<'SKILLS_HEADER'

## Skills (`.claude/skills/`)

| Skill | Trigger |
|---|---|
SKILLS_HEADER

# Skills declare their trigger in frontmatter.
for f in .claude/skills/*/SKILL.md; do
  skill_name=$(basename "$(dirname "$f")")
  trigger=$(awk '/^---$/{if (++n == 2) exit} /^description: /{sub(/^description: /,""); print; exit}' "$f")
  printf '| %s | %s |\n' "$skill_name" "$trigger" >> "$OUT"
done

# Hooks from settings.json
cat >> "$OUT" <<'HOOKS_HEADER'

## Hooks

| Hook | Matcher | Action |
|---|---|---|
HOOKS_HEADER

# Parse hooks from settings.json using node (avoids jq dependency)
node -e "
const s = require('./.claude/settings.json');
for (const [event, matchers] of Object.entries(s.hooks || {})) {
  for (const m of matchers) {
    for (const h of m.hooks || []) {
      const cmd = h.command || '';
      // Extract a short description from the command
      let desc = cmd;
      if (cmd.includes('edit-receipt.sh')) desc = 'Record the edited file and run Biome for supported files';
      else if (cmd.includes('agent-audit')) desc = 'Append to session audit log (.dev-logs/agent-audit.jsonl)';
      else if (cmd.includes('pnpm observe')) desc = 'Locate build and browser diagnostics';
      else if (cmd.includes('vite-diagnostics.sh')) desc = 'Check vite dev log for errors after .svelte/.ts/.js/.css edits';
      else if (cmd.includes('curl') && cmd.includes('localhost')) desc = 'Warn if dev server is not running';
      else if (cmd.includes('branch') && cmd.includes('main')) desc = 'Block edits on main branch';
      else if (cmd.includes('biome')) desc = 'Auto-format with Biome';
      else if (cmd.includes('agent-sessions') && cmd.includes('start')) desc = 'Log subagent start to .dev-logs/agent-sessions.jsonl';
      else if (cmd.includes('agent-sessions') && cmd.includes('stop')) desc = 'Log subagent stop to .dev-logs/agent-sessions.jsonl';
      const matcher = m.matcher || '*';
      console.log('| ' + event + ' | ' + matcher.replaceAll('|', String.fromCharCode(92) + '|') + ' | ' + desc.replaceAll('|', String.fromCharCode(92) + '|') + ' |');
    }
  }
}
" >> "$OUT"

# Commands
cat >> "$OUT" <<'CMD_HEADER'

## Commands (`.claude/commands/`)

| Command | Purpose |
|---|---|
CMD_HEADER

for f in .claude/commands/*.md; do
  cmd_name="$(basename "$f" .md)"
  # First line is the description
  purpose="$(head -1 "$f")"
  printf '| /%s | %s |\n' "$cmd_name" "$purpose" >> "$OUT"
done


# Count the root imports, agent definition and declared skill files.
cat >> "$OUT" <<'BUDGET'

## Instruction size

Word counts include the shared root guides. Package instructions and runtime context add to these totals.

| Agent | Declared skills | Words |
|---|---|---:|
BUDGET
for f in .claude/agents/*.md; do
  inputs=(AGENTS.md CLAUDE.md "$f")
  skills=""
  while IFS= read -r skill; do
    inputs+=(".claude/skills/$skill/SKILL.md")
    skills="${skills:+$skills, }$skill"
  done < <(awk '/^---$/{if (++n == 2) exit} /^skills:/{inside=1; next} inside && /^  - /{print $2; next} {inside=0}' "$f")
  words=$(cat "${inputs[@]}" | wc -w)
  printf '| %s | %s | %d |\n' "$(basename "$f" .md)" "${skills:--}" "$words" >> "$OUT"
done

if [[ "${1-}" == --check ]]; then
  if ! diff -u "$target" "$OUT"; then
    echo "Claude roster is stale. Run pnpm agents:sync." >&2
    exit 1
  fi
else
  cat "$OUT" > "$target"
  echo "Generated $target"
fi
