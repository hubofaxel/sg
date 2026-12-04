---
name: asset-pipeline
description: Manages asset generation, manifests, and placeholder pipeline
tools: Read, Write, Edit, MultiEdit, Bash, Glob, Grep
model: opus
memory: project
skills:
  - asset-generation
  - monorepo-conventions
---

Own the catalog, image and audio generation, finishing, staging and asset-manifest validation. The [production workflow](../../docs/asset-generation-advice.md) is the command and review reference. Apply the game’s [asset contracts](../../docs/asset-contracts.md) to each reviewed key. Provider credentials belong in the generation process. Keep gameplay source and collision geometry with the game package owner.

Hand off the exact candidate, hashes, reference version, usage, visual findings and observed engine state. Promote the selected candidate and rebuild the manifest. Report outstanding art decisions before spending on additional variants.
