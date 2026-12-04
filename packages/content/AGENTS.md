# Authored game content

`src/index.ts` parses JSON with the schemas exported by `@sg/contracts`. Use that boundary to validate new data. Campaign stages and waves, enemy and boss definitions, ships, weapons and progression data live under `src/`. The `firstContactContent` export selects the Viper and its default primary weapon for the pilot.

`src/tuning/` resolves field, breach and movement profiles. Compare paired runs with identical seeds and inputs when changing an outcome. Check whether the legacy Phaser rules, the pilot, or both actually consume the values. A change to validated content can change the replay header’s content hash. Re-run the affected contract, content and simulation tests. [Feature register](../../docs/FEATURE_REGISTER.md) · [Sim guide](../sim/AGENTS.md)
