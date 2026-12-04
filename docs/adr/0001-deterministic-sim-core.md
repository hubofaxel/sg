# ADR-0001: Deterministic simulation core and tick contract

**Status:** Proposed
**Date:** 2026-12-04
**Deciders:** Jeffrey Johnson (repo owner)
**Baseline:** commit `40f4df3` on `chore/build-runtime-observability`
**Tasks:** [Implementation and playtest tasks](../tasks.json)

**Decision recorded 2026-12-04.** The regular campaign uses one versioned layout seed. Drops and future draft offers use the run seed. This settles D5 for the regular campaign. The owner subsequently selected portrait for Ship Game. The overall simulation architecture is still proposed. Design and preservation are recorded in the [portrait direction](../PORTRAIT_DIRECTION.md). The preferred breach design allows a few recoverable escapes.

## Context

Three goals drive this decision:

1. Run gameplay in bulk (thousands of runs) to tune difficulty, movement demands and learnable tactics.
2. Add a card-draft progression system that can be balanced with data.
3. Let agents verify a gameplay change with a command, without a browser or a person watching.

At the baseline commit, the rules of the game cannot be run outside a live Phaser scene, and no run can be reproduced.

**Rules live in Phaser objects.** Entity state is in `getData`/`setData`, collisions are Arcade overlap callbacks, and timing is `scene.time.delayedCall`, `time.now` and tweens. There are 24 such timer or tween call sites across six gameplay files (`GameScene` 2, `WaveManager` 3, `BossManager` 11, `CombatFeedback` 5, `DropManager` 2, `EnemyMovement` 1). Some tweens gate rules: the invulnerability window ends in a tween's `onComplete`, and the boss spawns when a banner tween finishes.

**Randomness is unseeded.** Six call sites use `Math.random` directly or through `Phaser.Math.Between` (`DropManager` 3, `WaveManager` 2, `BossManager` 1). 17 of the 43 spawn groups in `campaign.json` use `scatter`, so their layout differs on every attempt.

**Logic runs per display frame.** Arcade steps at a fixed 60 Hz (`fixedStep: true`, Phaser's default `fps: 60`), but `GameScene.update()` runs once per rendered frame. Fire cadence and enemy decisions therefore depend on the display refresh rate.

**Behavior depends on the device.** World width ranges from 800 to 1340 by aspect ratio. The ship is clamped to that width, and the sine-wave amplitude is `worldWidth * 0.15`.

**Presentation changes outcomes.** `hitStop` pauses Arcade physics while timers and the touch-driven ship keep running.

**Baseline observations at `40f4df3`.** In an idle 800×600 Chromium run, the four opening drones spawned at x = 184, 328, 472 and 616. From stage creation, escape damage arrived at 6.42, 6.92 and 7.42 seconds. The last two hits occurred during invulnerability. Characterize the causes and ordering in the port. Derive exact ticks from D8. Wall time here describes one browser run.

| Defect | Evidence | Verification |
|---|---|---|
| Iron Sentinel keeps phase 0. Each lower index that matches the HP ratio overwrites the previous match, including the initial phase at threshold 1. | `BossManager.ts`, `checkPhaseTransition` | Staged Chromium encounter at 300, 180 and 75 HP. Each produced phase 0 and zero minion timers. Both bosses have empty initial-phase minion lists. |
| Removing a boss minion can re-enter the final wave transition. The scene constructs another manager. | `WaveManager.onEnemyDestroyed`, `GameScene.startBossEncounter` | The original wave harness counted four encounter callbacks after three minion removals. In a staged Chromium encounter, the fixture advanced to the final transition and supplied one real drone through the boss manager. Killing it via the bullet-hit handler replaced the manager and produced two active boss sprites. Supplying the drone bypassed the separate phase defect. |
| Further lethal hits during the boss death sequence can award its kill score again. | `GameScene.onBulletHitEnemy`, `BossManager.handleBossDefeat` | In a fresh staged Chromium encounter, two hits moved the score from 0 to 500 to 1,000. The body was still enabled. Continued movement and firing during the death window are source observations. |
| Invulnerability is 1.6 s, not the 1.5 s constant (8 yoyo cycles of 200 ms). Overlapping hits stack tweens, and the first to finish ends invulnerability early. | `GameScene.ts:476–499` | By reading |
| Once the global clock exceeds the fire interval, a newly spawned shooter is immediately eligible. Applying a boss phase resets its firing clock to zero. | `EnemyAttack.ts:20–25`, `BossManager.ts:256` | By reading |

**Phaser's headless mode.** Phaser 4.2.1 ships `Game#headlessStep` (`core/Game.js:523`). Its documentation scopes `HEADLESS` to unit testing and states that a DOM is still required.

## Decision

Move the gameplay rules into `packages/sim`: a pure TypeScript, fixed-tick, seeded state machine with serializable state. Phaser becomes a view of that state. The browser, tests, bots and the command line all call the same `step` function.

The contract below is normative. Field lists marked "indicative" are fixed by the implementing task.

### D1. Packages and boundaries

| Package | May import | Must not import |
|---|---|---|
| `@sg/sim` (`packages/sim`) | `@sg/contracts` (types only) | `phaser`, DOM, Node built-ins, `@sg/content`, `@sg/game` |
| `@sg/bots` (`packages/bots`) | `@sg/sim`, `@sg/contracts` | `phaser`, DOM |
| `@sg/sim-cli` (`tools/sim`) | `@sg/sim`, `@sg/bots`, `@sg/content`, Node built-ins | `phaser`, DOM |
| `@sg/game` | `@sg/sim`, `@sg/content`, `@sg/contracts`, `phaser` | |

Content and tuning are passed into the sim as arguments, so a sweep can run modified numbers without touching files.

Enforcement is mechanical, in the style of the existing Phaser rule:

- `tools/scripts/check-boundaries.sh` gains rules for the import bans above and the D15 ban list.
- `packages/sim/tsconfig.json` sets `"lib": ["ES2024"]` and `"types": []`, so `window`, `document` and Node globals fail the type check.

### D2. Time

- `TICK_HZ = 60` and `DT = 1 / 60` seconds. 60 matches the legacy Arcade step, so ported motion matches the baseline.
- Content stays authored in seconds. `createSim` converts every duration once: `toTicks(s) = s === 0 ? 0 : max(1, round(s * 60))`.
- The sim holds no wall-clock value. Timers are integer tick counters or an entity's `ageTicks`. Movement patterns use `ageTicks * DT` as elapsed seconds.
- At baseline only five authored durations are not whole ticks, all weapon cooldowns at levels the runtime does not use yet: Pulse Laser L2 (0.22 s to 13 ticks) and L4 (0.18 s to 11), Scatter Cannon L2 (0.38 s to 23), L4 (0.32 s to 19) and L5 (0.28 s to 17). A content test flags any new one.

### D3. State

`SimState` is plain data: finite numbers, strings, booleans, `null`, arrays and plain objects. It holds no class instances, `Map`, `Set`, functions, `undefined`, `NaN` or `Infinity`. It can be cloned for search and hashed for comparison.

```ts
// Indicative shape
interface SimState {
	v: number; // SIM_VERSION that produced this state
	tick: number;
	phase: 'playing' | 'intermission' | 'draft' | 'ended';
	outcome: null | 'game-over' | 'campaign-complete';
	seeds: { layout: number; run: number };
	nextId: number;
	run: { stageIndex: number; score: number; lives: number; currency: number };
	breach: { marks: number; escapesThisWave: number };
	progress: {
		levelIndex: number;
		waveIndex: number;
		waveStartTick: number;
		spawned: number;
		alive: number;
		boss: BossState | null;
	};
	player: { x: number; y: number; fireCooldown: number; invuln: number; weaponId: string; weaponLevel: number };
	enemies: EnemyState[]; // id, def, spawnKey, x, y, vx, vy, hp, age, fireCooldown
	playerBullets: BulletState[]; // id, x, y, vx, vy, w, h, damage
	enemyBullets: BulletState[];
	pickups: PickupState[]; // id, x, y, vx, vy, type, quantity, itemId, age
	drops: { pity: number };
}
```

- Entity `id`s come from `state.nextId++`. They exist so the view can map entities to sprites. They are never used as random keys (see D5).
- Each entity array stays ordered by `id`. Dead entities are removed by stable compaction at the end of the tick.
- `cloneState` and `hashState` are implemented inside the package; `structuredClone` is a host API and is not available under the D1 `lib` setting. The hash walks keys in sorted order and hashes numbers by their IEEE 754 bits, returning 16 hex digits.

### D4. Field and coordinates

- Each playable profile fixes its logical dimensions, spawn bounds, ship bounds and start position for the run. The origin is top-left and y grows downward. The replay identifies the profile and hashes its resolved values.
- Use 800×600 as the landscape comparison profile. Clamping the ship there changes the current wide-screen behavior. Keep the legacy route available to compare access to the side gutters.
- Ship Game now targets portrait. First Contact has a 600×800 profile with matched relative opening positions and time to breach. Use the [portrait phone trial](../RESPONSIVE_GAMEPLAY.md#first-contact-phone-trial) to refine shipping bounds and touch defaults.

### D5. Randomness

The sim has no stateful generator. Every random value is a pure function of a seed and integer keys:

```ts
hash32(seed: number, domain: number, ...keys: number[]): number; // uint32
rand01(seed: number, domain: number, ...keys: number[]): number; // [0, 1)
```

Two seeds exist:

| Seed | Source | Used for |
|---|---|---|
| `layoutSeed` | `campaign.json` (a constant) | `scatter` spawn x, boss minion spawn x |
| `runSeed` | chosen per attempt | drop rolls, pickup offsets, draft offers |

- Resolve the regular campaign layout seed from versioned content. Two attempts with different run seeds place the same scheduled enemies at the same positions for a given profile. Player actions can still change which enemies live long enough to act. Run seeds vary drop rolls and future card offers. The layout seed is independent of retries, clocks, player identity and the run seed.
- In an offline tuning study, vary only the layout seed for First Contact wave 3 (six scattered drones plus a weaver). Pair the same run seeds, bot seeds, profile and policy across layout candidates. Report escapes, crossings and clear rates alongside coordinates. Use the results to recommend one campaign seed or authored positions for that group. A new global seed changes other scatter groups too, so inspect the full campaign before promoting it. No per-attempt campaign layout selector is planned.
- Keys are structural. A wave enemy is keyed by (stage, level, wave, group, index). A minion is keyed by (stage, phase, spawn slot, ordinal within the slot). Each enemy stores a `spawnKey` derived from those, and its drop roll is `rand01(runSeed, DROP, spawnKey, entryIndex)`.
- The reason for keyed randomness is paired comparison. With one shared stream, a tuning change that kills an enemy earlier shifts every later random outcome, and two variants stop being comparable seed for seed. Keyed values do not shift.
- Golden output vectors are frozen in a test. Changing the hash function is a `SIM_VERSION` bump.
- Bot noise is not sim randomness. Bots carry their own seed.

### D6. Input

```ts
type Move =
	| { mode: 'velocity'; x: number; y: number } // each axis in [-1, 1]
	| { mode: 'target'; x: number; y: number }; // absolute field position

interface TickInput {
	move: Move;
	action?: 'advance' | { pick: number };
}
```

- Keyboard and joystick adapters emit `velocity`; the ship moves at its speed stat.
- Relative touch emits `target`: ship position at touch-down plus gain times the finger delta in field units. Gain belongs to the adapter, so a recorded target already includes it.
- How the ship follows a target is a tuning rule: `player.follow` is `'uncapped'` (baseline) or `'capped'` with `player.followMaxSpeed`.
- With no touch down, the adapter emits zero velocity.
- Auto-fire is a rule, not an input. Pause is not an input; the driver stops stepping.
- `advance` leaves an intermission. `pick` is reserved for the draft phase (ADR-0002).
- `step` sanitizes input: non-finite numbers become zero and velocity axes are clamped.

### D7. API

```ts
export const SIM_VERSION: number;
export const TICK_HZ = 60;

export function createSim(config: { content: SimContent; tuning: Tuning }): Sim;
export function initialState(sim: Sim, run: { runSeed: number; stageIndex: number }): SimState;
export function step(sim: Sim, state: SimState, input: TickInput, events: SimEvent[]): void;
export function cloneState(state: SimState): SimState;
export function hashState(state: SimState): string;
```

- `Sim` holds frozen content, the resolved field profile, tuning and derived tables. The game uses the campaign layout seed from this content. The offline study supplies a separate in-memory content variant for each candidate.
- `step` mutates `state` and appends to `events`. Equal `(sim, state, input)` gives an equal next state and equal events on every supported engine.
- `step` on a state whose phase is `ended` does nothing.

### D8. Phases and tick order

| Phase | What runs | Leaves when |
|---|---|---|
| `playing` | everything | stage clear, or lives reach zero |
| `intermission` | ship movement, pickups | `advance` input; loads the next stage or ends the run |
| `draft` | nothing (reserved) | `pick` input |
| `ended` | nothing | never |

Order within one `playing` tick:

1. `tick += 1`.
2. Schedule: spawn wave enemies and boss minions due this tick; advance the boss script (warning, entry, fight, death).
3. Move the ship from input and clamp it to the field. Keep the movement segment.
4. Fire when the next-fire tick is due. A cooldown of N ticks after a shot on tick T permits the next shot on T + N.
5. Enemy decisions in array order: the movement pattern sets velocity; attack timers spawn enemy bullets.
6. Integrate enemies, bullets and pickups: `pos += vel * DT`.
7. Collide in this order: player bullets against enemies; enemy bullets against the ship; enemies against the ship; pickups against the ship.
8. Bounds: remove bullets beyond the field margin; apply the escape rule to enemies below the field.
9. Timers: invulnerability, pickup lifetime, `age += 1`.
10. Progress: wave, level, boss and stage transitions; game over.
11. Compact dead entities.

A spawn is due at tick `waveStartTick + toTicks(predelay) + toTicks(delay) + i * toTicks(interval)`. The first wave of a stage has `waveStartTick = 0`; a later wave's is the tick on which the previous wave cleared.

An entity spawned in step 2 takes part in the rest of that tick. Resolve eligible bullet hits in travel order, with entity ID breaking ties. A lethal interception on the breach tick wins. A dying or removed target cannot fire, score, breach or advance progress again.

Wave, level, boss and stage progression is one explicit state machine in `progress`. A transition can fire once.

### D9. Collisions

- Hitboxes are axis-aligned boxes centered on the entity position plus the authored offset. Overlap is strict; touching edges do not collide.
- Use relative swept AABB for a shot and a moving target, and for fast ship movement across a damaging body. Test head-on crossings, diagonal corner passes, edge-only contact, and a fast swipe through a moving bullet. A bound based on projectile height alone misses lateral motion.
- Intersections with positive duration count. Resolve initial overlap at time zero. For a non-piercing shot, take the earliest eligible hit then retire the shot.

### D10. Events

`step` reports what happened as a list of plain objects for the view, the HUD, audio and telemetry. The sim never reads events back, and they are not part of the state or its hash.

Indicative set: `enemy-spawned`, `enemy-hit`, `enemy-killed`, `enemy-escaped`, `breach-marks-changed`, `enemy-fired`, `player-fired`, `player-hit` (with `cause`: `bullet`, `contact` or `escape`), `pickup-spawned`, `pickup-collected`, `wave-started`, `wave-cleared`, `level-cleared`, `boss-warning`, `boss-started`, `boss-phase`, `boss-defeated`, `stage-cleared`, `run-ended`.

### D11. Presentation cannot change outcomes

- Flash, shake, spawn-in, death burst, pickup pop-out, banners and hit-stop are view-only.
- The view may briefly hold the impact pose or flash the struck sprite. The driver continues sampling input and stepping on schedule. Verify identical tick-stamped inputs, events and hashes with impact feedback enabled and disabled under the same frame schedule.
- Timed sequences that gate rules become tick counts in tuning: boss warning (2.0 s), boss entry (1.5 s), boss drop delay (0.8 s) and stage-clear delay (1.0 s).
- Boss entry is a scripted move from `entryPosition` to `anchorPosition` over `entrySeconds`, eased with multiplication only. The boss can be hit during entry, as at baseline.

### D12. Driver

The Phaser scene owns a fixed-timestep accumulator:

```
acc += min(frameDeltaMs, 100)
steps = 0
while acc >= 1000 / 60 and steps < 5:
    input = adapter.sample(state)
    step(sim, state, input, events)
    acc -= 1000 / 60
    steps += 1
if steps == 5 and acc >= 1000 / 60: acc %= 1000 / 60  # discard overdue wall time, retain fractional remainder
render(state, events)         # position sprites, play feedback, update HUD
```

- Input is sampled once per step. Touch targets are absolute, so catch-up steps do not apply a drag delta twice. Consume an edge-triggered action on one tick. On resume, clear accumulated pause time and stale touches.
- Gameplay objects no longer use Arcade bodies. The view keeps a map from entity `id` to sprite.
- Interpolating render positions between ticks is optional and view-only.

### D13. Replay format

The First Contact pilot implements version 1 as JSON Lines. The first record identifies the simulation and run. Run-length encoded inputs follow. Each tick has a state hash, the hashes of changed top-level state fields, and any ordered events. The last record stores the final tick, state hash and outcome. The short interception and sweep fixtures end while the run is still playing.

The header from the [idle fixture](../../packages/sim/golden/first-contact.jsonl) is:

```json
{"format":"sg-replay","version":1,"simVersion":1,"contentHash":"66573e7e18e8f8ba","fieldProfile":"landscape-baseline","breach":"life","follow":"uncapped","layoutSeed":1,"runSeed":42,"stageIndex":0}
```

`contentHash` covers resolved content and tuning. Playback compares the header with the current simulation before advancing. Each touch input stores its absolute target after gain. A one-shot action occupies exactly one tick. Record gain and device information with the phone observations.

The CLI and the Phaser scene report the first differing tick and event or state field. The three pilot recordings agree in Node, Chromium and WebKit. For longer campaign replays, D13 proposes sparse checkpoints every 600 ticks and a reference trace to diagnose the affected interval. Campaign replay work will determine how the format represents those checkpoints.

### D14. Tuning data

A `TuningSchema` in `@sg/contracts` and `packages/content/src/tuning/tuning.json` hold every number that affects outcomes and is a literal in TypeScript today. Baseline values reproduce the baseline behavior.

| Group | Keys and baseline values | Baseline source |
|---|---|---|
| `field` | `width` 800, `height` 600 | `SafeZone.ts` |
| `player` | `startX` 400, `startY` 520, `clampMargin` 12, `muzzleOffsetY` -20, `invulnerabilitySeconds` 1.6, `follow` `uncapped`, `followMaxSpeed` 300 | `GameScene.ts` |
| `escape` (legacy comparison) | `lineOffset` 20, `penalty` `life`, `respectsInvulnerability` false | `GameScene.ts:655–665` |
| `bounds` | `bulletMargin` 20 | `GameScene.ts:635–653` |
| `spawn` | `y` -20, `margin` 40, `vSpacing` 40 | `WaveManager.ts` |
| `enemyBullets` | `width` 4, `height` 8, `aimedSpeed` 200, `spreadSpeed` 180, `spreadAnglesDeg` [-20, 0, 20], `muzzleOffsetY` 10, `firstShotDelaySeconds` 0 | `EnemyAttack.ts`, `GameScene.ts:140–145` |
| `movement.sine` | `amplitude` 120, `frequency` 2 | `EnemyMovement.ts:23–29` |
| `movement.zigzag` | `periodSeconds` 1.5, `lateral` 0.8, `descent` 0.6 | `EnemyMovement.ts:31–38` |
| `movement.spiral` | `homing` 0.6, `wobbleFrequency` 6, `wobble` 0.3 | `EnemyMovement.ts:40–48` |
| `movement.strafe` | `hoverY` 120, `hoverDescent` 0.1, `strafe` 0.5, `frequency` 1.5, `edgeMargin` 40 | `EnemyMovement.ts:50–67` |
| `drops` | `pickupSize` 16, `driftSpeed` 120, `magnetRadius` 80, `magnetSpeed` 300, `lifetimeSeconds` 8, `pityThreshold` 10, `scatter` 15 | `DropManager.ts:16–21, 214` |
| `boss` | `warningSeconds` 2.0, `entrySeconds` 1.5, `dropDelaySeconds` 0.8, `stageClearDelaySeconds` 1.0, `minionMargin` 40 | `BossManager.ts` |
| `run` | `resetPerStage` true | `GameScene.ts:66–78` |

The pilot also supplies a recoverable breach profile. Trial values are three escapes per life, reset marks upon that loss, and remove one outstanding mark after a wave with zero escapes. Carry marks between waves. Track marks and escapes this wave in state, emit changes for the HUD, and test the rule on the tick of the last escape. The owners select shipping values after the comparison. Keep balance parameters in content and numerical implementation constants in the core.

### D15. Determinism scope and numeric rules

**Acceptance target.** The same `simVersion`, content hash, seeds and inputs give the same state hash at every tick on Node and Chromium (both V8) and on WebKit (JavaScriptCore).

**Allowed arithmetic.** `+ - * /`, comparisons, and `Math.abs`, `min`, `max`, `floor`, `ceil`, `round`, `trunc`, `sign`, `imul`, `sqrt`. The first four operators are exactly specified by IEEE 754. `Math.sqrt` is not pinned by the language specification, but shipping engines compile it to the correctly rounded hardware instruction; the cross-engine replay test guards that assumption.

**Banned in non-test files under `packages/sim/src`:**

- `Math.random`, `Date`, `performance`, `setTimeout`, `setInterval`, `requestAnimationFrame`
- `Math.sin`, `cos`, `tan`, `asin`, `acos`, `atan`, `atan2`, `pow`, `exp`, `log`, `log2`, `log10`, `hypot`, `cbrt` and the hyperbolic functions, and the `**` operator. ECMAScript leaves these implementation-approximated, so two engines may differ in the last bit.

`packages/sim/src/dmath.ts` supplies `dsin` and `dcos` built from the allowed set, with absolute error at most 1e-6.

**Iteration.** Arrays in index order only. No logic depends on object key order. Every sort comparator is a total order with ties broken by `id`.

### D16. Performance budgets

These are targets. Nothing is measured yet; `sim-m3-replay-cli` records the first numbers here.

- Node: a full two-stage campaign run with the oracle bot completes in at most 1 s of wall time on the development Mac.
- Browser: `step` takes at most 1 ms at the 99th percentile on the reference phone, shown in the debug overlay.
- If plain objects miss a budget, entity arrays move to typed arrays behind the same API.

### D17. Versioning

- `SIM_VERSION` increases when a change alters the outcome of an existing replay under unchanged content.
- A mechanism change (refactor, performance) must leave every golden replay hash unchanged.
- A change that bumps `SIM_VERSION` regenerates the golden replays in the same pull request and states why.

### D18. Legacy behavior: keep, change or fix

Policy: port first, tune second. The port reproduces every "keep" row with baseline numbers. Any further change to behavior is a tuning change with a sim report attached.

| Behavior at baseline | In the sim | Kind |
|---|---|---|
| An escape costs a life and ignores invulnerability | Same by default; `escape.penalty` and `escape.respectsInvulnerability` | Keep, tunable |
| Every hit costs one life; `contactDamage`, `projectileDamage`, `shields` and `fireRateMultiplier` are unused | Same | Keep; revisit in ADR-0002 |
| Invulnerability lasts 1.6 s and can end early when hits stack | 1.6 s, one counter | Keep value, fix stacking |
| Touch follow is uncapped and can jump past bullets | Uncapped and swept | Fix |
| Ship can roam the device-dependent world width | Fixed field | Change |
| Sine amplitude is `worldWidth * 0.15` (120 to 201) | 120 | Change |
| `scatter` positions are random per attempt | Keyed by `layoutSeed`, fixed for the campaign | Change |
| Fire cadence is quantized to display frames | Exact ticks | Fix |
| Hit-stop pauses physics only | View-only | Change |
| Boss HP thresholds can resolve back to phase 0 | Enter each authored phase once, even when a hit crosses a threshold | Fix |
| Minion deaths restart the boss encounter | Remove a boss minion without updating wave counts | Fix |
| Boss scores and fires during its death sequence | Boss is inert from the defeat tick | Fix |
| New shooters can fire immediately once the global clock exceeds their interval | First shot delay, including phase entry, is explicit in tuning | Make timing explicit |
| The next wave starts after the previous one clears, plus its predelay | Same | Keep |
| Score, lives and currency reset each stage | Same by default; `run.resetPerStage` | Keep, tunable |
| `strafe-hover` enemies, including bosses, keep descending at 0.1 of their speed | Same | Keep |
| Ramming a non-boss enemy destroys it with no score or drop | Same | Keep |
| The pickup pop-out tween moves the pickup 20 units | View-only; the sim pickup stays where it spawned | Change |

Parity with the baseline is behavioral, not bit-exact, because the baseline cannot be replayed.

## Options Considered

### Option A: Pure simulation core shared by the game (chosen)

| Dimension | Assessment |
|---|---|
| Complexity | High once: about 2,300 lines in eight gameplay files are rewritten against plain state |
| Cost | Largest up-front cost; lowest ongoing cost |
| Throughput | Highest; no DOM, no renderer, state can be cloned for search |
| Fidelity | Exact; the shipped game runs the same code |
| Agent fit | Best; a command returns pass or fail in seconds |

**Pros:** one implementation of the rules; reproducible runs and replays; search-based bots; rules are testable without mocks.
**Cons:** a real refactor; the view must be rebuilt on events; two engines coexist during the port.

### Option B: Headless Phaser in Node

| Dimension | Assessment |
|---|---|
| Complexity | Medium: jsdom and canvas shims, manual stepping through `headlessStep` |
| Cost | Lower up front; the 24 timer sites and 6 random sites must still be replaced before any run is reproducible |
| Throughput | Medium; scene, tween and text machinery runs on every step |
| Fidelity | High |
| Agent fit | Medium; shims are a recurring source of breakage across Phaser upgrades |

**Pros:** less code moves at first.
**Cons:** outside what Phaser documents the mode for; state cannot be cloned for search; determinism still needs most of the work in option A.

### Option C: Browser in the loop

| Dimension | Assessment |
|---|---|
| Complexity | Low: a bot input adapter and a Playwright driver |
| Cost | Lowest up front |
| Throughput | Lowest; one browser page per run |
| Fidelity | Exact for one browser |
| Agent fit | Poor for tuning; fine as an end-to-end check |

**Pros:** nothing in the game changes.
**Cons:** too slow for sweeps; not reproducible without the same time and randomness work; bots cannot search ahead.

### Option D: A separate simplified model used only for balance

| Dimension | Assessment |
|---|---|
| Complexity | Medium |
| Cost | Medium, then permanent: two rule sets to keep in step |
| Throughput | High |
| Fidelity | Unknown and drifting |
| Agent fit | Good speed, weak trust |

**Pros:** quick to start; the game is untouched.
**Cons:** every result carries the question of whether the model still matches the game.

## Trade-off Analysis

The decisive fact is that reproducibility requires replacing wall-clock timers and unseeded randomness under every option. Once time is a tick count and randomness is a keyed hash, little Phaser remains in the rules, and option A is most of the way done.

Option B keeps Phaser in the loop for no benefit that survives that work, and it gives up state cloning, which the search-based bots need.

Option C stays, in a small role: one Playwright test replays a golden file in the real page and compares the final hash with the file. That is the check that the browser and Node agree.

Option D is how a published playtesting study worked (first AIIDE reference below). This game is small enough that the fast model can be the game itself, which removes the drift question.

The First Contact pilot introduces the engine flag. M4 extends the same view to the full campaign. M5 retires the legacy path after campaign and phone acceptance.

## Consequences

**Easier**

- A gameplay change is verified by a command. Agents no longer need a browser to know whether rules still hold.
- Any run can be reproduced from a small file, including one recorded on a phone.
- Tuning is a JSON change with a before-and-after report.
- Card effects (ADR-0002) become pure functions over stats that the sim can measure.
- Presentation can be changed freely without affecting balance.

**Harder**

- Rules code must follow the numeric and iteration rules in D15. The boundary script enforces most of them.
- Effects that used to be a tween with a callback are now two pieces: a tick count in the sim and a visual in the view.
- Changing outcomes on purpose means regenerating golden replays.

**To revisit**

- Field dimensions after `owner-portrait-field`, then the touch follow model after `owner-decisions-feel`.
- The shipping breach parameters after the same-phone trial, and the first-shot delay once bots can measure it.
- The damage model and `run.resetPerStage`, in ADR-0002.
- Typed-array entity storage, only if a D16 budget is missed.

## Action Items

The [task list](../tasks.json) owns dependencies and executable checks. These are the planned gates.

1. Characterize the idle opening, test the boss regressions on the current engine, and prepare touch gain. Schema and core work can begin against the proposed contract for the isolated pilot.
2. Implement First Contact, record an opening-wave input fixture, and run that fixture through the same core in Node and the flagged Phaser view. Compare tick events and hashes in Chromium and WebKit.
3. Exercise the portrait field, touch gain and breach recovery on one phone. Record both players’ observations and preferred settings. The owner reviews the full ADR at this point.
4. After owner acceptance, extend the core and the pilot view to all 19 waves. Check phase transitions, naturally spawned minions, one defeat and one score award. Extend replay and bot tooling, measure performance and verify the campaign before cutover.
5. Run the optional offline layout study, then use paired runs for difficulty work. The follow-up card ADR starts with continuity across a stage boundary and a single draft. Agent responsibilities and evidence belong in the [delivery plan](../DELIVERY_PLAN.md#first-contact-pilot).

## References

- Phaser 4.2.1 source in `node_modules`: `src/core/Game.js` (`headlessStep`), `src/physics/arcade/World.js` (`fps`, `fixedStep`), `src/math/Between.js`.
- Phaser API documentation, `Phaser.HEADLESS`: https://docs.phaser.io/api-documentation/namespace/phaser
- "Exploring Gameplay With AI Agents", AIIDE: https://ojs.aaai.org/index.php/AIIDE/article/view/13034
- "Monte-Carlo Tree Search for Persona Based Player Modeling", AIIDE: https://ojs.aaai.org/index.php/AIIDE/article/view/12849
