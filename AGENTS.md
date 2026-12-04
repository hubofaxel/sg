# Working on Ship Game

Ship Game is a portrait arcade shooter built around one-finger relative movement, auto-fire and interception. Campaign formations should repeat across attempts. A separate run seed drives drops and future draft offers as those systems reach the simulation. Keep the signed landscape reference `landscape-baseline-2026-12-04` available for the owner's future project. [Portrait decision](docs/PORTRAIT_DIRECTION.md)

## Before editing

Read the nearest package guides, the current delivery milestone and the task's acceptance criteria. Write a short impact list naming the packages, play path, player surfaces and dormant features your change depends on. Use the generated inventory to locate definitions and the reviewed feature register to find their consumers. Record any unexpected behavior in the handoff and correct the affected map, guide or register in the same change. [System map](docs/SYSTEM_MAP.md) · [Feature register](docs/FEATURE_REGISTER.md) · [Delivery plan](docs/DELIVERY_PLAN.md) · [Tasks](docs/tasks.json)

## Two playable paths

| | Legacy campaign | First Contact pilot |
|---|---|---|
| Entry | Home → Play and bare `/play` | `/play?engine=sim` |
| Rules | Phaser timers, Arcade Physics, unseeded scatter and drops | Pure TypeScript simulation, fixed 60 Hz ticks, seeded layouts and replay |
| Content | Two stages, six levels, 19 waves, two bosses and drops | Three waves in the first level |
| Field | Centered 800×600 safe zone in a world up to 1340 units wide | Fixed dimensions from the selected profile |

The pilot parser reads `engine`, `profile`, `runSeed`, `breach`, `follow` and `replay`. The seed defaults to 42, the breach penalty to `life`, and follow to `uncapped`. Live portrait launches default to `portrait-trial`. Other launches and named replay requests default to `landscape-baseline`. An explicit valid profile takes precedence. The golden names are `idle`, `intercept` and `sweep`. Settings include touch gain. [Route parser](apps/web/src/lib/trial.ts) · [Phone trial](docs/RESPONSIVE_GAMEPLAY.md#first-contact-phone-trial)

Compare 3:4 and 9:16 fields on the same phone before recording the chosen portrait reference. The owner decides field dimensions, movement and breach tuning. The wider simulation ADR remains proposed. Home, ordinary Play, and the installed launch move to portrait together when the campaign is ready. Only settings persist today. [Simulation ADR](docs/adr/0001-deterministic-sim-core.md)

## Where work belongs

| Package | Responsibility |
|---|---|
| [web](apps/web/AGENTS.md) | SvelteKit shell, routes, settings, UI and game mount |
| [game](packages/game/AGENTS.md) | Phaser runtime, legacy rules and pilot view |
| [sim](packages/sim/AGENTS.md) | Tick rules, encounter state, replay and hashing |
| [contracts](packages/contracts/AGENTS.md) and [content](packages/content/AGENTS.md) | Validated schemas, authored encounters and versioned tuning |
| [ui](packages/ui/AGENTS.md) | Reusable Svelte components |
| [sim CLI](tools/sim/AGENTS.md) | Node recording and replay verification |
| [asset generation](tools/asset-gen/AGENTS.md) and [scripts](tools/scripts/AGENTS.md) | Media pipeline, build helpers and project checks |

SvelteKit owns the DOM and settings. Import the game through its package entry. Phaser stays inside the game package. Resolve validated content outside the simulation and pass it in. Within production sim sources the syntax checker allows local imports and type-only contract imports. It checks clocks, timers, dynamic dependency loads, host randomness, selected math functions and exponentiation. The sim typecheck excludes DOM and Node types. Check stable entity ordering, seed choice, authored tuning and outcome-independent feedback in review. [Boundary checker](tools/scripts/check-boundaries.sh) · [Sim rules](tools/scripts/check-sim-boundaries.mjs)

## Working and verifying

Use the project pins in `.mise.toml` and `mise exec --` when needed. Install with `pnpm install --frozen-lockfile`. Install test browsers with `pnpm --filter @sg/web exec playwright install chromium webkit`.

| Purpose | Command |
|---|---|
| Start the game | `pnpm dev` |
| Full local gate | `pnpm validate` |
| Production Pages smoke at the deployed base path | `pnpm observe` |
| Regenerate system map or Claude roster | `pnpm map` or `pnpm agents:sync` |
| Verify inventories | `pnpm awareness:check` |
| Check staged work and branch | `pnpm precommit` |
| Play a recording in Node | `pnpm -s sim replay <file.jsonl>` |
| Validate runtime media offline | `pnpm asset:validate` |

Run `pnpm hooks:install` in a fresh checkout. If a custom hook chain already exists, add `pnpm precommit` to the repository’s existing pre-commit hook alongside the workstation identity gate. Preserve existing hook behavior and configuration. Use `git var GIT_AUTHOR_IDENT`, the workstation's `git-identity-gate .` and checkout-routed `git gh api user --jq .login` to verify the contributor before publication. Use signed conventional commits on feature branches. Pushes, merges, tags and branch deletion follow the owner's current session authorization. A push to main triggers Pages deployment. The shared workspace has separate contributor checkouts, including an older audio branch. Keep edits in the selected Git root.

Use the repo's Biome configuration. Check changelogs when changing dependency pins. Provider-backed generation uses the project's command-scoped secret injection and authorized spend. Ordinary build and test commands run without provider keys. [Setup and logs](README.md) · [Media workflow](docs/asset-generation-advice.md)

## Player surfaces and evidence

- Exercise the affected action with touch and keyboard. Use `fieldPrompt` for field instructions. Verify the wording, when it appears and where the interaction actually takes the player. Buttons, settings and accessibility labels can name the control they expose.
- Check the affected phone and desktop viewports, safe areas, rotation, reduced motion, sound-off cues and any change to the installed launch or Pages base path. For gameplay changes compare identical content, tuning, seeds and intents. Physical phone observations establish feel.
- Read the runtime JSONL printed by `pnpm observe`. Local debug output, screenshots and handoff notes live in ignored `.dev-logs/`. Commit the fixtures, commands and decisions that another checkout needs to reproduce a result.
- Write delegated handoffs to `.dev-logs/handoffs/<branch>.json` with agent, branch, status, files, blockers, notes and timestamp. Include the impact list and surprises. For a replay discrepancy identify the profile, sim version, content hash, seeds and first divergent tick with expected and actual events.
