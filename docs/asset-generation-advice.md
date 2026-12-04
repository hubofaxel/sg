# Producing Ship Game images

Use the direct OpenAI Image API with the catalog’s exact Sunburst model. Original images, prompts and receipts belong in the asset tools package. Phaser loads the reviewed PNG and manifest offline.

## Viper art direction and specification

The shipped player sheet is the identity master. The Viper has a pointed delta hull, swept wings, blue and silver-white panels, a green canopy and one cyan exhaust. Keep the camera directly overhead and light the hull from the upper left. At gameplay size, preserve the nose, wing tips, cockpit and exhaust as distinct shapes against the dark starfield. The requested change for the pilot was to clarify the outline and group the highlights. [Versioned reference](../tools/asset-gen/references/viper-v1.png) · [Catalog and resolved settings](../tools/asset-gen/src/config/asset-catalog.ts)

| Property | Viper contract |
| --- | --- |
| API | One direct reference edit, 1536×1024 PNG, transparent, medium quality and complexity |
| Packed sheet | 192×64, three 64×64 cells in one row, zero margin and spacing |
| Coordinates | Top-left pixel origin, x right and y down. The Phaser pivot is (32, 32) in each cell. |
| Frame states | Index 0 bank-left, 1 neutral, 2 bank-right. Horizontal velocity selects the frame outside a ±20 px/s dead zone. No timed loop, interpolation or runtime mirroring. |
| Visible size | Measured master envelopes are 40×41, 44×51 and 40×41. Place each pose around its master’s visible center and fit without stretching. |
| Palette and alpha | Shared sheet palette of at most 16 colors including transparent. Binary alpha and transparent gutters at the cell edges. |
| Engine | Boot → Preload → Menu → GameScene. Phaser’s pixel-art renderer draws the player over the scrolling background. Its centered Arcade body measures 24×24 with a (20, 20) offset inside the frame. |

The first accepted batch includes source art, usage, packing measurements and three in-game views. [Viper pilot review](../tools/asset-gen/production/viper-pilot-01/README.md)

## Run a batch

1. Check the current Sunburst ID against the model catalog and changelog. Review the project pin and date in the catalog. Each named batch freezes its model in `batch.json`. Use a new batch for a model change. [OpenAI model](https://developers.openai.com/api/docs/models/gpt-image-2.6-sunburst) · [Changelog](https://developers.openai.com/api/docs/changelog)
2. Choose one catalog key and record its art brief, size, quality, complexity, and authorized number of outputs. Use text generation for new designs. For variants, set `openai-edit` and supply ordered reference filenames, roles and SHA-256 hashes in the catalog. Version a new approved master under `tools/asset-gen/references/` when the design changes.
3. From the repository root, use the operator’s 1Password references. The following example requests one image in a named batch. A successful identical job in that batch reuses its saved response, including in a fresh checkout of a promoted batch. A previous incomplete attempt requires inspection before any fresh paid request.

```sh
op run --account my.1password.com \
  --env-file "$HOME/Repos/hubofaxel/.asset-credentials/openai.env" -- \
  mise exec -- pnpm --filter @sg/asset-gen cli generate --key ship-viper --batch viper-pilot-01
```

4. Inspect `.work/batches/<batch>/<job>/` inside the asset package for the exact prompt, ordered input copies, settings, request ID, usage, SHA-256 and original provider bytes. Each new job submits one output with SDK retries disabled. The local request hash prevents duplicate submissions of the same job. A failed request has a phase and status receipt. Investigate unknown completion before creating another batch.
5. Inspect the candidate PNG and `finishing.json` under `.work/staging/<key>/<candidate>/`. For Viper, the finisher measures alpha bounds within each source third, fits each silhouette into its reference envelope with nearest sampling, and quantizes after packing. It decodes the final PNG to check distinct frames, binary alpha, colors and clear gutters. Confirm identity, pose direction, lighting and readability by eye. Other asset families need their own geometry contracts before adopting this finishing profile.
6. Preview the exact staged PNG via a browser request override on its normal local asset URL. Launch the game, exercise both banks and neutral, and compare pivot and body with the spec. With a local Vite server running, execute the review command below to capture each bank, the texture rectangles and the Arcade body. Omit the optional staged PNG to inspect the installed runtime file. Select the exact reviewed candidate for promotion. The command archives the original and receipts under `tools/asset-gen/production/<batch>/` and installs the runtime PNG. Then run the game through its normal asset URL.

```sh
mise exec -- node apps/web/scripts/review-viper.mjs http://localhost:5173/play /tmp/viper-review [staged-png]
mise exec -- pnpm --filter @sg/asset-gen cli staging --key ship-viper
mise exec -- pnpm --filter @sg/asset-gen cli promote --key ship-viper --timestamp <reviewed-candidate>
mise exec -- pnpm asset:manifest
mise exec -- pnpm validate
```

Keep the approved reference, archive and runtime PNG together in the change. Include the engine observations and billed usage when available. The token receipt and a dollar invoice are separate records. For wider project recommendations see the supplied guide. [Project asset contracts](asset-contracts.md) · [Supplied Sunburst guide](references/sunburst-api-game-asset-guide.md)
