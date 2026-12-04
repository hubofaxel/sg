# Viper art review

Accepted for the local Ship Game feature branch on December 3, 2026 (Alaska time). One reference-based Sunburst edit produced three poses. The artist’s change was a crisper outline and larger silver-white highlights. The dark delta hull, blue wing edges, green cockpit, cyan exhaust and existing banking directions remain recognizable at gameplay scale. The neutral silhouette measures 43×51 visible pixels. The bank poses each measure 37×41.

| Check | Observed result |
| --- | --- |
| Generation | One `gpt-image-2.6-sunburst` edit, one 1536×1024 transparent PNG, medium quality and complexity, zero retries |
| Usage | 487 text-input tokens, 48 image-input tokens and 1,132 image-output tokens. Total 1,667. The API returned no dollar charge or backend snapshot. |
| Runtime | 1,621-byte indexed PNG, 192×64, three horizontal 64×64 cells, 15 visible colors plus transparency, binary alpha, clear gutters |
| Engine | Loaded by the normal manifest at `/play`. In an 800×600 Phaser world, neutral and both movement directions selected the expected frames. Each had a (32, 32) pivot and a 24×24 body with an offset of (20, 20). |
| Reproduction | Running the same batch with the API key removed picked up the accepted original and reproduced the runtime SHA-256 `0bff31bf51a0a84137c832470e36c26130c884f747e302ae96ffb013d3afb052`. |

[Shipped reference before the edit](../../references/viper-v1.png) · [Provider original](ship-viper-4f82eb6604b0232ae4da21225b723e0f63aa1e76e2bf37c8ca22e317826fb839-0bff31bf51a0/original.png) · [Exact request](ship-viper-4f82eb6604b0232ae4da21225b723e0f63aa1e76e2bf37c8ca22e317826fb839-0bff31bf51a0/request.json) · [Provider usage](ship-viper-4f82eb6604b0232ae4da21225b723e0f63aa1e76e2bf37c8ca22e317826fb839-0bff31bf51a0/response.json) · [Packing measurements](ship-viper-4f82eb6604b0232ae4da21225b723e0f63aa1e76e2bf37c8ca22e317826fb839-0bff31bf51a0/finishing.json) · [Engine measurements](engine.json)

[Left bank](left.png) · [Neutral](neutral.png) · [Right bank](right.png)
