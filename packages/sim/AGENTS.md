# Deterministic First Contact rules

The Node CLI and Phaser pilot drive the same `step(sim, state, input, events)`. It mutates the state for one 60 Hz tick and emits ordered events. `createSim` receives resolved content and tuning. `initialState` receives the run seed. The current encounter supports the opening three waves only.

Keep host APIs, Phaser and runtime dependencies out of production sim modules. Use the existing keyed random and deterministic math helpers. Preserve event order, stable entity IDs and the separation between layout and run seeds. Review hard-coded outcome values against authored tuning. The compiler and syntax checker enforce the mechanical subset of these rules.

Live inputs and replay inputs use the same tick interface. Replay headers bind the sim version, content hash, settings, seeds and field profile. Recorders capture inputs and results. Cursors verify the events and state during playback. Investigate the first differing tick before changing an expected result. Preserve historical fixtures when extending the supported field profiles.

Run `pnpm --filter @sg/sim check`, the tests alongside `src/`, and replay a golden through the CLI and browser view. Record intentional rules or replay compatibility changes with the matching fixture and rationale. [CLI](../../tools/sim/AGENTS.md) · [Simulation ADR](../../docs/adr/0001-deterministic-sim-core.md)
