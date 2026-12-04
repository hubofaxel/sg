# ship-game -- Agentic Configuration

> Auto-generated from `.claude/` source files. Do not edit manually.
> Run `pnpm agents:sync` to regenerate.

## Work in this checkout

Read `README.md` for setup and the nearest package guide for the files being changed. Select the intended contributor's checkout before editing. On the shared Mac, verify `git var GIT_AUTHOR_IDENT` and `git gh api user --jq .login` before publishing under that account.

Use the Node and pnpm versions declared in `.mise.toml`. Install with `mise exec -- pnpm install --frozen-lockfile`. For browser tests, install Chromium and WebKit with `mise exec -- pnpm --filter @sg/web exec playwright install chromium webkit`. To verify a First Contact recording in Node, run `mise exec -- pnpm -s sim replay <file.jsonl>`. Run `mise exec -- pnpm validate` for type checks, lint, build, unit and browser tests, asset validation, and architecture checks. Those commands work without provider credentials. Run `mise exec -- pnpm observe` for a production-path build and Chromium smoke against the actual Pages files. Read the printed runtime JSONL file and the build log in `.dev-logs/`. In dev, Vite forwards browser warnings and errors to `.dev-logs/vite-dev.log`.

Ship Game targets portrait. Use the [design decision and landscape recovery point](docs/PORTRAIT_DIRECTION.md) for gameplay work. The current landscape manifest, ordinary Play route and legacy rotate tests describe the campaign awaiting migration.

Review release notes before refreshing tool pins. Use `pnpm -r outdated` to find changes and `pnpm audit` to check the resulting lockfile. Keep the public Pages base path in the build smoke test.

## Agents

| Agent | Model | Memory | Description |
|---|---|---|---|
| asset-pipeline | opus | project | Manages asset generation, manifests, and placeholder pipeline |
| diagnostician | sonnet | project | Diagnoses runtime errors by reading dev server logs, browser console, and network state. Delegate when something renders wrong or crashes. |
| phaser-integrator | opus | project | Implements Phaser 4.2 game features within the isolation boundary |
| pr-shipper | sonnet | - | Atomic trunk-based shipping — branch, commit, land |
| schema-validator | sonnet | - | Validates content JSON against Zod 4 contracts and enforces schema-first development |
| svelte-shell | sonnet | - | Builds and maintains the SvelteKit app shell around the Phaser game |
| test-runner | sonnet | - | Runs and maintains the test suite across Vitest and Playwright |

### MCP Server Scoping

| Agent | MCP Servers |
|---|---|
| diagnostician | chrome-devtools |
| test-runner | playwright |

## Skills (`.claude/skills/`)

| Skill | Trigger |
|---|---|
| asset-generation | Read the [project asset workflow](../../../docs/asset-generation-advice.md) before generating images. It owns the art direction, Sunburst model decision, approved reference policy, batch commands and engine acceptance steps. Match the running game’s frame order, rendering scale, pivot and collision geometry. |
| browser-debugging | Browser Debugging Workflow |
| mobile-adaptation | Mobile Adaptation — Architecture Context |
| monorepo-conventions | Monorepo Conventions |
| phaser4 | Phaser 4.2 — Working Notes |
| pwa-delivery | PWA Delivery with @vite-pwa/sveltekit |
| sveltekit-phaser-seam | SvelteKit <-> Phaser Integration Seam |
| trunk-based-dev | Trunk-Based Development |
| zod4-content-schemas | Zod 4 Content Schema Patterns |

## Hooks

| Hook | Matcher | Action |
|---|---|---|
| SessionStart | startup|resume | Locate build and browser diagnostics |
| SubagentStart | * | Log subagent start to .dev-logs/agent-sessions.jsonl |
| SubagentStop | * | Log subagent stop to .dev-logs/agent-sessions.jsonl |
| PreToolUse | Edit|MultiEdit|Write | Block edits on main branch |
| PostToolUse | Edit|MultiEdit|Write | Auto-format with Biome |
| PostToolUse | Edit|MultiEdit|Write | Check vite dev log for errors after .svelte/.ts/.js/.css edits |
| PostToolUse | Edit|MultiEdit|Write | Append to session audit log (.dev-logs/agent-audit.jsonl) |

## Commands (`.claude/commands/`)

| Command | Purpose |
|---|---|
| /add-asset | Add a new asset key to the asset pipeline. |
| /add-scene | Create a new Phaser 4 scene and wire it into the game runtime. |
| /add-schema | Create a new Zod 4 schema, its tests, and sample content. |
| /bootstrap | Scaffold the complete ship-game monorepo from scratch. |
| /check | Run the full quality gate sweep and report results. |
| /land | Ship current changes to main using trunk-based workflow. |
| /status | Show agentic development status — a single-command view of project state. |
| /tasks | Read and manage the structured task list. |
| /vertical-slice | Build the Stage 3 vertical slice — one complete playable loop. |

Note: `/commit` is a built-in skill, not a custom command file.

## Context Budget

Estimated instruction tokens loaded per agent session (~0.75 tokens/word). Root CLAUDE.md is always loaded.

| Agent | Agent def | Skills | Est. tokens |
|---|---|---|---|
| asset-pipeline | 81 | asset-generation (88), monorepo-conventions (165) | ~0.8k |
| diagnostician | 241 | browser-debugging (516) | ~1.2k |
| phaser-integrator | 295 | phaser4 (507), sveltekit-phaser-seam (431) | ~1.7k |
| pr-shipper | 182 | trunk-based-dev (142) | ~0.8k |
| schema-validator | 117 | zod4-content-schemas (211) | ~0.8k |
| svelte-shell | 183 | monorepo-conventions (165), sveltekit-phaser-seam (431) | ~1.2k |
| test-runner | 129 | (none) | ~0.6k |

**Guideline:** Avoid loading more than 2 skills simultaneously. If a task spans multiple skill domains, break it into sequential steps.
