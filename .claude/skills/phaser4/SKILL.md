---
name: phaser4
description: Phaser runtime conventions for the legacy campaign and the First Contact pilot.
---

## Phaser runtime

The exact engine version is pinned by `packages/game/package.json` (currently 4.2.1). Read the installed types alongside the working scene when using an unfamiliar API. Keep Phaser inside the game package. Use `src/types.ts` and the public entry point for the mount contract. [Game runtime guide](../../../packages/game/AGENTS.md)

## Scene and input lifecycle

- Install listeners in scene setup and remove them on shutdown. When the Svelte shell unmounts, destroy the game handle. Check a second mount for duplicate listeners, physics bodies or leaked resources.
- Read size from the active scene. The legacy campaign computes an adaptive world and centered safe zone. Pilot fields retain their selected dimensions on rotation.
- Watch the conversion between CSS pixels, rendered canvas bounds and world coordinates. Relative drag reads DOM pointer events, tracks the active pointer and clears held input on pause or cancellation. Use the package's existing adapters.
- Runtime setting updates use the Phaser registry. Trace the actual keys in `mountGame.ts` and the subscribing system before adding settings.
- Keep visual-only effects in the pilot view. Route outcomes, hit detection and seeded layout through the sim. Verify rendering through a real browser and compare replay results to Node when behavior changes.
