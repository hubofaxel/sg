# Delivery Plan

Single source of planning truth for the ship-game repo.

## Near-Term Priorities

### First Contact pilot

**Product direction.** The owner chose portrait for Ship Game on December 4. New encounter and presentation work targets a tall field. The signed landscape reference is `landscape-baseline-2026-12-04` at `b179d8f`. The next playable slice is the complete portrait First Contact launch-to-retry loop. [Design implications, preservation and promotion plan](PORTRAIT_DIRECTION.md)

**Decision, December 4, 2026.** Axel and Verlyn want players to learn formations across attempts. The regular campaign will resolve scatter and boss minion positions from a single versioned campaign seed. The run seed controls drops and future card offers. The baseline at `40f4df3` still uses unseeded scatter in 17 of its 43 spawn groups. The [proposed simulation contract](adr/0001-deterministic-sim-core.md) distinguishes this decision from the open field dimensions, movement and breach settings.

| Order | Deliverable | Evidence needed to advance |
|---|---|---|
| Start | Fix the current engine’s boss phase, minion and duplicate-score regressions. In parallel prepare the pilot schema, pure simulation and touch controls. | A real encounter enters both later phases, spawns its own minion, and ends once with one kill award. The opening row and idle escape sequence have characterization fixtures. |
| Prove the opening | Run First Contact through the same `step` in Node and a flagged Phaser scene. | The same replay produces the same ordered events and hashes in Node, Chromium and WebKit. A mismatched run identifies the first different tick. The normal play route still passes its Pages smoke check. |
| Play on a phone | Refine the three portrait waves with one-finger movement. Compare gain and follow, then the legacy escape penalty with a recoverable breach rule. | Verify a portrait recording in both browser engines and record control and breach observations in the [phone trial](RESPONSIVE_GAMEPLAY.md#first-contact-phone-trial). The owner can then accept or revise the wider architecture. |
| Extend | Port both stages, extend the pilot CLI and view, and verify campaign replay before cutover. | One start, defeat and score award per boss. Campaign fixtures agree across supported engines. The owner plays the sim-backed stage on a phone before the default changes. |
| Tune | Use paired runs for difficulty, then design one draft at a safe break. | Keep the shipping layout in the control group. An optional wave-three study compares candidate layout seeds offline and reports the consequences of a proposed content change. |

#### Pilot verification

The opt-in route and CLI use the same First Contact rules at sim version 1. The three recordings below use the landscape field, one life per escape, uncapped follow, layout seed 1 and run seed 42. Node, Chromium and WebKit matched every tick and ordered event. The [golden recordings](../packages/sim/golden/) can be replayed from a fresh checkout.

| Recording | Last tick | Events | Final state hash | What happened |
|---|---:|---:|---|---|
| `first-contact.jsonl` | 436 | 42 | `604adbdcfed209d3` | Three escapes ended the idle run. |
| `intercept.jsonl` | 275 | 30 | `01c6c718f458df52` | Four kills cleared the opening wave with all three lives. |
| `sweep.jsonl` | 826 | 90 | `b719983c8a78552a` | A fast crossing hit a moving bullet during wave three. |

Changing the idle input to move right makes the CLI exit 1 at tick 1. The first firing event moves from x=400 to x=405. The production-path smoke writes the verified interception tick and hash to its runtime JSONL alongside the normal campaign boot result.

A second scripted pilot followed the oldest live enemy from the normal starting position and cleared all three waves with three lives and 185 points in both fields. The last clear occurred at tick 940 in landscape and 943 in portrait. Both breach rules gave those results. The boss regressions run against the default Phaser scene. It still uses its original randomness for scatter and drops until the campaign migration.

**Agent handoffs.** Use the [task list](tasks.json) for prerequisites and the existing branch handoff for work in progress. The feature branch supplies the boss regression fixtures, tuning schemas, input controls, three-wave simulation and replay comparison. The next agent task is `portrait-field-comparison`. After the matched 3:4 and 9:16 phone trial, `owner-portrait-field` records the field selection and unblocks `portrait-replay-reference`. The owner task `owner-decisions-feel` covers touch feel and recovery on the portrait field. Save each player’s settings, counts and observations before tuning further waves.

| Responsibility | Owner and handoff |
|---|---|
| Content and seeds | `schema-validator` owns schema coverage. Record the resolved layout seed, field profile and content hash. Balance changes include a paired result and the affected waves. |
| Simulation and CLI | Verlyn owns core and CLI implementation until an approved roster change transfers it. Keep one owner for tick ordering, entity lifetime and hashing. The proposed `sim-engineer` and `balance-analyst` profiles are a later tooling task. Existing contributors can run the pilot. |
| Playable view and UI | `phaser-integrator` owns the scene and input adapter. Coordinate Svelte controls with `svelte-shell`. Hand over the replay, route, settings and the first differing tick when an engine disagrees. |
| Verification and taste | `test-runner` checks replay outputs, browser diagnostics and production-path smoke. Axel and Verlyn supply the phone observations. The owner decides the shipping controls, breach values and full ADR acceptance. |

For a replay or sweep, identify the task, commit, sim version, content hash, field and breach profiles, layout/run seeds, and bot seed when used. Put large local receipts under `.dev-logs/`. Keep reviewed golden inputs, concise decisions and test commands in the repo so a fresh checkout can repeat the check. A mismatch handoff includes the expected and actual event or state at the first divergent tick. Performance numbers and owner decisions become evidence when measured or recorded.

### 1. Agent Teams integration (Phase 5 — experimental)

The original infrastructure proposal is in `docs/agentic-infra.md`. The Claude roster records which agents request project memory. Hook receipts depend on the harness invoking them. Current Claude-specific work includes:

- No auto-dispatch from `/check` to responsible agents
- Agent Teams feature flag not yet enabled
- See `docs/agentic-infra.md` §6 and §10 Phase 5 for implementation details

### 2. Responsive test infrastructure

Current unit tests cover HudScale (9 devices), SafeZone (8 aspect ratios), and SafeAreaInsets (iPhone/Pixel profiles). E2e tests use ad-hoc viewports. No systematic device matrix.

**Concrete next steps:**
- Add Playwright `devices` profiles to `playwright.config.ts` (iPhone 13, Pixel 8, iPad Pro)
- Add e2e viewport matrix test: HUD readable at scale extremes (0.6x floor, 1.5x ceiling)
- Add `mountGame()` resize handler test (debounce, registry update, safe zone recompute)

### 3. Ongoing maintenance

- Keep `pnpm validate` green on trunk
- Keep the portable guides, feature register and generated inventories in sync with the implementation
- Update this plan after each shipped priority

## March 2026 delivery snapshot

- Phase 9 complete (gameplay loop, boss encounters, drops/currency, stage progression)
- Mobile Phase B + V2 complete (edge-to-edge canvas, safe area insets, dynamic world sizing, relative touch input, HUD scaling, orientation overlay)
- Documentation consolidated — single planning doc, all CLAUDE.md files verified, no stale references
- 382 unit tests, 22 e2e tests — all green
- 31 asset keys cataloged, all on disk (0 validation errors)
- 2-stage campaign (6 levels, 19 waves, 2 bosses)
- `pnpm validate` green on trunk
- App is purely client-side (no SSR, no API routes, no server load functions)

## Completed

### Agentic infrastructure Phases 1-4

Full implementation of `docs/agentic-infra.md` Phases 1-4:
- **Phase 1 (foundation):** Persistent memory on 3 agents, automated context budget, enhanced audit log (agent + branch per entry)
- **Phase 2 (state layer):** File-based HANDOFF relay, `audit-query.sh`, SubagentStart/Stop session tracking
- **Phase 3 (task architecture):** `docs/tasks.json` structured tasks, `/tasks` command, `/check` + `/land` task integration
- **Phase 4 (observability):** `/status` command, MCP server scoping per agent (diagnostician → chrome-devtools, test-runner → playwright, pr-shipper → github)

Prior: HANDOFF protocol, `gen-agents-md.sh` + `pnpm agents:sync`, PostToolUse audit log hook, context budget table, GitHub MCP server (shipped f5df028).

### GitHub Pages hosting (shipped cf63924)

Live at https://hubofaxel.github.io/sg/. `@sveltejs/adapter-static`, `BASE_PATH` from CI, `404.html` SPA fallback, auto-deploy on push to main (`.github/workflows/deploy.yml`).

## Backlog

### Stage presentation polish
Intro cards, transitions, scene pacing. Currently: MenuScene has fade transitions, GameScene has `cameras.main.fadeIn()` and brief text banners. Missing: per-stage intro card system, choreographed entry sequences.

### Audio polish
Boss music crossfade, low-health warning. Currently: AudioManager does stop/start only — no crossfade, no fade-out. The pilot plays `sfx-low-health` as breach feedback. The legacy campaign lacks the low-health warning, and `music-boss` has no runtime consumer. For integration, review Axel’s tested legacy implementation on `feat/audio-polish` at `7c9b577` against the current boss and audio lifecycle.

### PWA polish
Offline install, low-end performance profiling. Currently: no service worker, no `@vite-pwa/sveltekit`. `pwa-delivery` skill has setup code ready. Missing: Vite PWA plugin integration, service worker registration, Lighthouse baseline.

### VFX sprites
Generated hit/death effects. Currently: all effects are code-drawn tweens (flash, shake, scale-up). The pilot uses `sprite-telegraph` to mark enemies approaching the breach line. See `docs/vfx-prompt-library.md` for prompt templates.

### Deferred gameplay
`beam` attack type (in schemas, no `case 'beam'` in EnemyAttack.ts), weak point damage multiplier (no implementation), VFX sprite pools (no pooling for effects).

## Asset integration by play path

| Key | Phase | Status |
|-----|-------|--------|
| `music-boss` | 10 | On disk, composition plan ready |
| `sfx-low-health` | 10 | First Contact pilot |
| `sfx-telegraph` | 12 | First Contact pilot |
| `sprite-telegraph` | 12 | First Contact pilot |

## Planning Rules

- `main` is always releasable
- Feature work ships in small, reviewable branches
- Stale planning docs get archived or removed, not left active
- Runtime behavior wins over doc claims — update docs immediately after behavior changes
- One canonical doc per concern: this plan (planning), `agentic-infra.md` (agent infrastructure), `RESPONSIVE_GAMEPLAY.md` (mobile/responsive), `asset-contracts.md` (assets), `branding.md` (brand)
