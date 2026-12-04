---
name: asset-generation
description: Produce, verify and promote Ship Game image and audio assets.
---

Read the [project asset workflow](../../../docs/asset-generation-advice.md) before generating images. It owns the art direction, Sunburst model decision, approved reference policy, batch commands and engine acceptance steps. Match the running game’s frame order, rendering scale, pivot and collision geometry.

Start each asset with a catalog entry and a concrete acceptance criterion. Choose a scoped key and an authorized output count. Supply credentials to the generation process through the operator’s reference file. Preserve the job and source, check the staged file at gameplay scale, then promote the exact candidate and validate the manifest. Sub-32-pixel effects default to Phaser drawing. [Asset contracts](../../../docs/asset-contracts.md) · [Audio and package commands](../../../tools/asset-gen/CLAUDE.md)
