# Claude Code roster

Generated from the project’s Claude configuration. Run `pnpm agents:sync` after changing agent, skill, command or hook definitions. The [portable agent guide](../AGENTS.md) contains the rules shared across harnesses.

## Agents

| Agent | Model | Memory setting | Description |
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
| asset-generation | Produce, verify and promote Ship Game image and audio assets. |
| browser-debugging | Use dev server logs and Chrome DevTools MCP to diagnose runtime browser errors. Load when debugging 500 errors, blank pages, or UI issues. |
| mobile-adaptation | Mobile adaptation architecture context — four size domains, input intent, settings bridge, pause model, HUD scaling, orientation. Load when working on any mobile-related task. |
| monorepo-conventions | pnpm workspace structure, tsconfig references, and cross-package conventions. Load when scaffolding packages or modifying workspace config. |
| phaser4 | Phaser runtime conventions for the legacy campaign and the First Contact pilot. |
| pwa-delivery | PWA configuration using @vite-pwa/sveltekit. Load when working on service worker, manifest, or install UX. |
| sveltekit-phaser-seam | Integration contract between SvelteKit app shell and Phaser 4 game runtime. Load when working on GameCanvas.svelte or mountGame. |
| trunk-based-dev | Branch strategy and atomic shipping workflow. Load when committing, branching, or shipping changes. |
| zod4-content-schemas | Schema-first content architecture using Zod 4. Load when creating or modifying schemas in packages/contracts/. |

## Hooks

| Hook | Matcher | Action |
|---|---|---|
| SessionStart | startup\|resume | Locate build and browser diagnostics |
| SubagentStart | * | Log subagent start to .dev-logs/agent-sessions.jsonl |
| SubagentStop | * | Log subagent stop to .dev-logs/agent-sessions.jsonl |
| PreToolUse | Edit\|MultiEdit\|Write | Block edits on main branch |
| PostToolUse | Edit\|MultiEdit\|Write | Record the edited file and run Biome for supported files |
| PostToolUse | Edit\|MultiEdit\|Write | Check vite dev log for errors after .svelte/.ts/.js/.css edits |

## Commands (`.claude/commands/`)

| Command | Purpose |
|---|---|
| /add-asset | Add a new asset key to the asset pipeline. |
| /add-scene | Create a new Phaser 4 scene and wire it into the game runtime. |
| /add-schema | Create a new Zod 4 schema, its tests, and sample content. |
| /check | Run the repository quality gates and report their results. |
| /land | Ship current changes to main using trunk-based workflow. |
| /status | Show agentic development status — a single-command view of project state. |
| /tasks | Read and manage the structured task list. |

## Instruction size

Word counts include the shared root guides. Package instructions and runtime context add to these totals.

| Agent | Declared skills | Words |
|---|---|---:|
| asset-pipeline | asset-generation, monorepo-conventions | 1424 |
| diagnostician | browser-debugging | 1987 |
| phaser-integrator | phaser4, sveltekit-phaser-seam | 2190 |
| pr-shipper | trunk-based-dev | 1426 |
| schema-validator | zod4-content-schemas | 1416 |
| svelte-shell | monorepo-conventions, sveltekit-phaser-seam | 2020 |
| test-runner | - | 1159 |
