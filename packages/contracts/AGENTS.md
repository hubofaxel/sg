# Game contracts

Define Zod schemas and inferred TypeScript types together. Export public definitions from `src/index.ts`. This package defines data shared by content, simulation and UI. Keep Phaser objects, browser state and rendering outside it.

When changing a contract, check positive and invalid inputs, defaults, existing JSON and its runtime consumers. Pay particular attention to saved settings and old replay configurations when changing tuning. Save data carries a version and migration path. A valid schema alone does not mean the feature is playable. [Feature register](../../docs/FEATURE_REGISTER.md)
