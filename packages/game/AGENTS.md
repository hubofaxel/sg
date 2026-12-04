# Phaser runtime

`mountGame` and the types in `src/index.ts` form the shell boundary. Keep Phaser imports inside this package, use manifest keys for assets, and release timers, listeners and renderers when a scene exits or the game unmounts.

Boot → Preload → Menu leads to either `GameScene` or `SimGameScene` depending on the mount options. The legacy scene runs waves, Arcade collisions, drops, bosses and stage transitions through `src/systems/`. It resets lives and score at a new stage. Stage-clear input starts the next stage or returns to the menu after the final one. The legacy safe zone is centered in a 600-unit-high world with a default width range of 800–1340.

On the pilot path, a drag passes from `RelativeTouchInput` through `SimGameScene.sample()` to a tick input. `FixedStepClock` advances the shared sim. Ordered events and state feed `PilotFieldView`, the HUD event bus and a replay recorder or verifier. Keep collisions and scores in the sim, with rendering, feedback and device input here. Use `fieldPrompt` for launch, outcome and replay actions. Check their wording when the input actually becomes available.

Run the nearby system and pilot tests and exercise both engines for shared menu or preload changes. The browser replay checks compare against the same recordings as Node. [Simulation guide](../sim/AGENTS.md) · [Phone trial](../../docs/RESPONSIVE_GAMEPLAY.md)
