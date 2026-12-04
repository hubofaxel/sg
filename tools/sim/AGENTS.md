# Simulation CLI

Run from the repository root with the pinned Node toolchain.

- `pnpm -s sim record idle /tmp/ship-idle.jsonl` creates a landscape First Contact reference. The supported scenarios are `idle`, `intercept`, and `sweep`. The current recorder uses run seed 42, uncapped follow and the life penalty.
- `pnpm -s sim replay packages/sim/golden/first-contact.jsonl` prints a machine-readable result. Playback resolves the field, follow mode, breach and seed from the recording and verifies it against the same simulation used in the browser. A mismatch exits nonzero.
- Use a completed phone trial's downloaded JSONL to verify a portrait run. Named replay scenarios in the game currently load the checked-in goldens. Capture the new portrait reference after the owner selects the field shape.

Keep filesystem access, scenario selection and output here. Put gameplay behavior in the simulation. [Sim guide](../../packages/sim/AGENTS.md)
