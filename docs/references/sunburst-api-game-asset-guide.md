# Sunburst API Guide for Game Assets

**Prepared:** December 3, 2026  
**Audience:** The coding and art-production agent working on this game  
**Selected image model:** Latest documented OpenAI Sunburst; currently `gpt-image-2.6-sunburst`  
**Primary deliverables:** Character references, turnarounds, expressions, gameplay sprites, animation frames, props, tiles, backgrounds, and interface artwork.

## How to use this guide

Use this as a project implementation guide. Product facts are linked to official documentation in the source register. The workflow, presets, file organization, review rules, and examples are engineering recommendations for this project, not model guarantees. Existing project decisions and the user's instructions take precedence over illustrative defaults.

The game repository has not been inspected while preparing this document. Godot 4 is the working assumption; discover the actual version, scene structure, art style, dimensions, and animation conventions before integration. Example filenames and character details below are proposed examples, not claims about files or designs already present.

## 1. Agent mission and operating rules

Build a repeatable process that produces visually consistent, usable game assets through the OpenAI API. Preserve the user's role as game designer while handling implementation and routine production decisions.

1. Read the repository instructions and inspect the existing game before introducing an asset pipeline.
2. Use the latest documented **Sunburst** model. Keep the exact selected model ID in configuration and record it for every request.
3. Establish a small art specification and a representative asset before producing a large set.
4. Reuse approved visual references for related assets. Keep the approved reference files immutable; new designs become new versions.
5. Distinguish source artwork, reference sheets, runtime frames, and engine resources.
6. Treat exact dimensions, alignment, palette constraints, naming, and packing as production requirements to verify after generation.
7. Keep API credentials in the established development secret-injection workflow. Generated game assets should work without contacting the image API during gameplay.
8. Preserve current gameplay, collision behavior, level geometry, and controls when the task is replacing artwork. Expand that scope only when the user requests it.
9. Use existing spending authorization and project limits. Make bounded batches; do not request permission again for already-authorized routine work.
10. Report which outputs passed mechanical checks, visual review, and an actual engine check. A successful API response is only the start of acceptance.

## 2. What “latest Sunburst” means

The current official model identifier is `gpt-image-2.6-sunburst`. Its model page currently lists that ID without a separate dated 2.6 snapshot. Do not construct a `sunburst-latest` alias or infer a snapshot name from a release date. [O1]

At the beginning of a production batch:

1. Check the official model page, model catalog, and changelog for the newest Sunburst release. Record the date and source URL.
2. Resolve the exact documented model ID. Never select a model by alphabetically sorting names.
3. Check model visibility with the same API project that will execute the job. The models endpoint lists available models; visibility alone does not establish that every optional feature is enabled. [O7]
4. Freeze the chosen ID and explicit settings for that batch.
5. If moving from an earlier Sunburst release, compare a small representative set: character reference, pose edit, transparent prop, and a layout-sensitive sheet. Use the project's authorized budget.
6. Adopt the verified newer Sunburst when it meets the project's requirements. Record the change. Do not silently switch to Flare or regenerate previously accepted assets merely because a model changed.

The user's instruction to use the latest Sunburst is the model-family preference. It does not require a new approval for every routine version check. It also does not imply that the alias produces identical bytes over time. Store the received files: a prompt and model name are not a substitute for an accepted asset.

GPT Image access may require API Organization Verification. Diagnose the actual project's access error and account settings; model visibility or usage tier alone is not complete evidence of feature access. [O6]

Suggested configuration fields:

```json
{
  "provider": "openai",
  "model_family_policy": "latest_documented_sunburst",
  "resolved_model_id": "gpt-image-2.6-sunburst",
  "verified_as_of": "2026-12-03",
  "api_mode": "images",
  "default_output_format": "png",
  "default_n": 1,
  "model_fallbacks": []
}
```

Do not use `chatgpt-image-latest` as an alias for Sunburst. OpenAI lists it as shut down on December 1, 2026. [O2]

## 3. API contract and implementation choices

### Choose the endpoint by the work

| Work | Endpoint | Input |
|---|---|---|
| A new design from a text brief | `POST /v1/images/generations` | Prompt and explicit output settings |
| A pose, view, variant, or correction based on existing art | `POST /v1/images/edits` | Prompt, reference images, and explicit output settings |

For this asset pipeline, use the direct Image API. It keeps each asset request explicit. A conversation-oriented application can use the Responses API, but that adds orchestration that this workflow does not need by default. [O3] [O4]

### Current 2.6 request settings

| Field | Verified contract | Project starting policy |
|---|---|---|
| `model` | `gpt-image-2.6-sunburst` | Set explicitly |
| `quality` | `low`, `medium`, `high`, `xhigh`, `max`, `auto` | Start at `medium` for exploration, `high` for a candidate final |
| `complexity` | `low`, `medium`, `high`; omitted defaults to `high` | Set explicitly; match planning effort to the task |
| `size` | Supported dimensions or `auto` | Use explicit dimensions |
| `background` | `transparent`, `opaque`, `auto` | Transparent for isolated runtime assets |
| `output_format` | PNG, WebP, JPEG; SVG/GIF with applicable support/access | PNG initially |
| `n` | Number of output images | Start with `1` |
| `input_fidelity` | Omit for 2.6 | Do not copy from older tutorials |
| `response_format` | Unsupported for GPT Image | Omit |

Quality affects rendered detail. Complexity affects planning. Raising both is not an automatic solution to a poorly specified asset. [O3] [O5]

### Dimensions and small sprites

For custom raster output, width and height must be multiples of 16; aspect ratio must be between 1:3 and 3:1; neither edge may exceed 3840; total pixels must be between 655,360 and 8,294,400. Common supported choices include 1024×1024 and 1536×1024. Transparent output uses PNG or WebP. [O6]

Therefore, model output dimensions and runtime sprite dimensions are separate fields. A 64×64 sprite is a local production deliverable, not a normal direct generation request. Preserve the high-resolution source and document the conversion to the final grid.

### Reference-image transport

The edit endpoint accepts up to 16 reference images. Use the appropriate field names for the transport:

| Transport | Reference input |
|---|---|
| Python SDK / multipart upload | `image=...`, including a list of files |
| Raw multipart HTTP | `image` or repeated `image[]` file parts |
| Raw JSON edit request | `images: [{"image_url": "..."}]` or entries with `file_id` |

JSON image URLs may be HTTPS URLs or base64 data URLs. Do not mix the JSON `images` field with the SDK's multipart `image` argument. [O4]

Prefer local file uploads for a local asset workflow. A reference's order must match its role in the prompt and job record.

### Receive and preserve the result

GPT Image returns encoded image bytes in `data[].b64_json`; do not expect a downloadable URL. A direct GPT Image result does not supply `revised_prompt`. Save returned usage and output settings when present, and inspect the decoded file itself. [O3]

Record the requested model ID. If no resolved backend version is returned, record that as unknown; do not invent a snapshot. Preserve the original response or the original image bytes plus response metadata before local finishing.

## 4. Inspect the project and write a short art specification

Before the first asset batch, inspect the actual project and answer the following in a compact `art-direction.md` or an existing equivalent. Fill unknowns from evidence. If a consequential design choice is missing, prepare a small concrete proposal rather than silently inventing a complete art direction.

| Decision | What to record |
|---|---|
| Intended look | Pixel art, clean vector-like art, painted sprites, or another approved style |
| Gameplay camera | Pure side view, top-down, isometric, or specified perspective |
| Scale | Base viewport, intended on-screen size, existing sprite/cell dimensions |
| Shape language | Character proportions, rounded/angular forms, outline rules |
| Color | Palette file, highlights/shadows, hazard and interaction cues |
| Lighting | Direction, softness, contrast, and whether shading is baked into art |
| Detail level | Features that remain readable at gameplay size |
| Animation | Existing states, timing, loop rules, in-place/root-motion convention |
| Integration | Scene/node structure, offsets, collision geometry, texture settings |
| Asset scope | Exact assets needed for the current milestone |

Preserve deliberate existing choices. For example, do not introduce a three-quarter character into a pure side-view game simply because the illustration looks more polished. If the game already has a functional gray-triangle spike hazard, an art pass should keep the hazard readable and aligned with its existing detection area.

Use these visual hierarchy recommendations:

- The player and immediate hazards should remain legible against the background.
- Platforms should suggest where the player can stand.
- Decorative scenery should be distinguishable from interactive objects.
- Background detail should support the scene without concealing the play area.
- Convey essential distinctions through shape, symbol, pattern, or motion as well as color. This follows Game Accessibility Guidelines' color guidance. [G6]
- Keep tutorial text, control labels, and changeable UI text in the game's text system so they can be revised independently of the artwork.

For backgrounds, decide which elements belong in separate parallax layers before generation. For modular platforms, decide whether the design needs left end, repeating middle, and right end pieces. For interface panels, decide whether edges must stretch or tile. These are asset-family design decisions; a single decorative image does not determine them.

## 5. Define each asset before generating it

Maintain a small machine-readable specification. A useful asset spec distinguishes what the model is asked to draw from what the engine must receive.

The following is an illustrative single-frame specification. The values are examples, not proposed replacements for the game's existing settings.

```json
{
  "schema_version": 1,
  "asset_id": "hero_idle_right_v001",
  "asset_kind": "sprite_frame",
  "art_direction_version": "v001",
  "character_reference_version": "hero_v001",
  "gameplay_role": "player",
  "camera": "pure_side_view_right",
  "generation": {
    "model": "gpt-image-2.6-sunburst",
    "size": "1024x1024",
    "quality": "high",
    "complexity": "medium",
    "background": "transparent",
    "output_format": "png",
    "n": 1
  },
  "runtime": {
    "canvas_px": [128, 128],
    "coordinate_system": "top_left_origin_x_right_y_down",
    "origin_px": [64, 112],
    "standing_ground_line_y": 112,
    "reference_body_height_px": 96,
    "frame_count": 1,
    "alpha_policy": "smooth_edges_allowed",
    "collision_changes": false
  },
  "references": [
    {
      "path": "art/references/hero_v001.png",
      "role": "character_identity"
    },
    {
      "path": "art/references/style_v001.png",
      "role": "rendering_style"
    }
  ],
  "preserve": [
    "approved head and body proportions",
    "costume construction and colors",
    "equipment and asymmetric features"
  ],
  "change": ["pose only"],
  "animation": null,
  "acceptance_state": "planned"
}
```

Add reference file hashes when the real files exist. For an animation, add explicit frame order, timing, looping, direction/mirroring policy, and frame rectangles if packed. Define a bounding region large enough for the full motion; the visible silhouette need not occupy identical bounds in every frame.

## 6. Produce character references before animation

OpenAI recommends reusing a character reference and repeating identity constraints across images. It also documents that visual consistency and precise composition can still fail. [O5] [O6]

Use this recommended sequence:

1. **Character concept:** Set the silhouette, anatomy/proportions, face, hairstyle, costume, colors, equipment, and personality.
2. **Turnaround:** Explain the front, profile, back, and three-quarter construction. Inspect whether the views agree.
3. **Expression reference:** Show the face clearly in the expressions needed by the game.
4. **Gameplay master pose:** Establish the exact in-game camera and rendering style.
5. **Animation key poses:** Establish the extremes and contact poses for one action before generating its full sequence.
6. **Finished runtime frames:** Normalize and inspect all frames using the common production spec.

A turnaround is a design reference. An animation sheet is a temporal sequence. Keep them separate in prompts, filenames, metadata, and review.

The approved reference set should identify left/right asymmetries explicitly: which shoulder has armor, which hand holds equipment, where a pouch sits, and any hair or facial asymmetry. Decide whether mirrored artwork is acceptable for each feature. Do not assume flipping a sprite preserves intentional asymmetry.

For later edits, retain both the approved master and the current candidate where useful. Repeatedly editing only the latest candidate can make unintended changes harder to notice. Compare against the approved reference after each meaningful revision.

## 7. Prompt structure and reusable examples

Use a concise written specification with explicit reference roles. Describe the requested image, its camera and composition, what must remain fixed, and the one intended change. Keep transport settings in the API request. [O5]

Recommended prompt structure:

```text
PURPOSE
[Asset type and where it will be used.]

REFERENCES
Image 1: [identity/construction reference].
Image 2: [style/palette reference].
Image 3, if supplied: [pose/layout reference].

SUBJECT AND CHANGE
[Exactly what is being generated or changed.]

CAMERA AND COMPOSITION
[View, facing direction, framing, scale relationships, layout.]

PRESERVE
[Specific identity, costume, equipment, lighting, and style invariants.]

FINISH
[Rendering treatment, separation from background, padding, text policy.]
```

These original templates are starting briefs. Substitute the actual approved character details and use the project's spec.

### A. Turnaround

```text
Create a character construction sheet from image 1. Image 2 defines the
rendering style. Arrange four full-body views in one clear row: front,
left profile, back, and front three-quarter. Use a relaxed neutral pose,
matching body scale, neutral lighting, and a plain light-gray background.

Preserve the approved head shape, body proportions, hair, costume seams,
equipment, colors, and left/right asymmetries. Keep all four figures
fully visible, with clear space between them. Align the grounded feet
to a common baseline. Keep the front/profile/back views free of
perspective convergence. Add no scenery, captions, or decorative panels.
```

Use an opaque background for this reference sheet. Measure and inspect its views; do not treat requested alignment as a guarantee.

### B. Individual gameplay pose

```text
Image 1 defines the character's identity and construction. Image 2 defines
the approved in-game rendering style. Draw one full-body idle pose for a
2D side-view platformer, facing right in pure profile.

Preserve the approved face, proportions, costume, colors, equipment, and
outline treatment. Use the project's lighting direction. Keep the full
character and accessories inside the canvas, with empty space around
the silhouette. Use a transparent background. Add no floor, cast shadow,
text, border, or scenery. Only the pose is changing.
```

### C. Controlled correction

```text
Use image 1 as the candidate to correct and image 2 as the approved
character reference. Correct the belt buckle to match image 2.
Preserve the pose, camera, framing, body proportions, costume, colors,
lighting, and transparent background from image 1. Keep unrelated
features unchanged.
```

If pixels outside a region must remain identical, verify them and preserve them by a controlled local composite. A prompt alone does not establish that condition.

### D. Prop family

```text
Using image 1 as the approved prop style reference, create one [prop].
Match its camera angle, outline weight, light direction, material shading,
and palette treatment. Show the full object, isolated, with transparent
space on all sides. Make its main shape readable at the specified
in-game display size. Include no labels, display pedestal, or scenery.
```

Generate family members individually when exact separation matters. Produce a local contact sheet for comparison after generation.

## 8. Starting presets: Sunburst throughout

These are project recommendations, not official optimal settings.

| Task | Quality | Complexity | Typical source size | Background |
|---|---|---|---|---|
| Early design exploration | `medium` | `medium` | 1024×1024 | Opaque or transparent as appropriate |
| Approved character concept | `high` | `medium` | 1024×1536 | Opaque, plain |
| Four-view turnaround | `high` | `high` | 1536×1024 | Opaque, plain |
| Individual gameplay frame | `high` | `medium` | 1024×1024 | Transparent |
| Focused small correction | `high` | `low` | Same source size where supported | Preserve intended background |
| Detailed scene/background | `high` | `high` | 1536×864 or project ratio | Opaque |

If a four-view sheet is too cramped, enlarge it within the supported limits or produce fewer views at a time. Use the accepted master references to keep the separate views consistent.

Change one variable when diagnosing a failure. Raise quality for insufficient visual detail. Reconsider complexity and the brief for layout or relationship failures. Increase `xhigh`/`max` only when the observed result justifies their cost; tiny runtime sprites often benefit more from simpler shapes and careful finishing.

## 9. Make animation geometry explicit

Keep frame canvas size, character scale, and the image-space origin consistent across a compatible animation set. Define the coordinate system: top-left canvas origin, positive x right, positive y down.

For grounded standing poses, record a ground line. For jumping, crouching, recoil, and airborne poses, preserve the intended character root; do not force every frame's feet onto the standing baseline. The pose may intentionally move relative to that root.

Recommended animation rules:

- Generate in-place motion when game code controls movement, unless the existing animation system specifies root motion.
- Specify the action, frame order, contact poses, loop behavior, and timing before requesting a sequence.
- Keep body scale fixed. Avoid separately scaling every frame to fill its cell.
- Preserve transparent margins or record trim offsets. Independently cropping frames can shift the apparent origin.
- Check equipment, facial features, limb continuity, and shadow behavior across the sequence.
- Test both directions. Mirroring may be acceptable for symmetric art and unsuitable for an intentionally asymmetric character.
- Pack measured frames locally. Do not infer exact frame rectangles from decorative borders drawn by the model.

For example, eight final frames of 128×128 packed in four columns and two rows occupy 512×256 before padding. This is a deterministic packing calculation, not a reason to request that small sheet directly from the model.

Godot's documented `AnimatedSprite2D` workflow accepts individual image frames or sprite-sheet regions through a `SpriteFrames` resource. [G2]

For an untransformed, unflipped sprite with frame dimensions `(W,H)` and desired image-space origin `(ox,oy)`, the offset derived from centered drawing is `(W/2-ox, H/2-oy)`; uncentered drawing uses `(-ox,-oy)`. Verify this against the actual scene, parent transforms, and facing behavior. Godot documents the corresponding `centered` and `offset` properties. [G3]

Use the logical frame canvas and its recorded origin in that equation. If atlas packing trims transparent margins, restore the trim offset or equivalent atlas margin before applying the rule; the packed visible rectangle alone is insufficient.

## 10. Runtime finishing and inspection

Preserve original image bytes. Write finished derivatives to separate paths and record the transformations. Use deterministic local operations for exact canvas dimensions, frame extraction, packing, naming, and palette constraints.

### Transparency

Validate decoded pixels. A preview that looks transparent may contain an opaque checkerboard or a painted background.

- Verify the actual format, dimensions, and alpha data.
- For isolated sprites, require visible foreground and the expected transparent exterior; reject an all-transparent output.
- Inspect against black, white, and a representative game background.
- Check extremities, thin lines, disconnected debris, and unexpected shadows.
- Preserve intentionally smooth partial alpha for painted assets. Use a separate explicit alpha policy for pixel art.
- Keep straight/premultiplied alpha handling consistent with the rendering material.

### Pixel art

Choose the final grid, palette, outline treatment, and alpha policy first. Generate a design that can survive that grid, then finish at the actual runtime resolution. Nearest-neighbor sampling is a resizing choice; it does not by itself turn arbitrary painted artwork into coherent pixel art.

Review pixel clusters, outlines, stray colors, facial readability, and frame-to-frame stability at 1× and the game's display scale. If the palette must be exact, check and enforce the final pixel values locally; named or hexadecimal colors in a prompt do not prove palette compliance.

Check integer display scale where appropriate, drawing positions aligned to the intended pixel grid, and the existing camera/snap behavior. Nearest filtering alone does not resolve subpixel placement. Inspect the project before changing global snapping settings; Godot specifically documents centered sprites landing between pixels. [G3]

### Smooth painted sprites

Use a documented resampling method, inspect transparent edges after reduction, and compare the final result at gameplay size. Do not retain details that only look good when zoomed into the source image.

### Seamless textures and terrain

Inspect a repeated 3×3 preview, including the corner joins. Repeating an image does not make it seamless. Check prominent repeated motifs as well as the literal edges.

For a terrain tile set, enumerate the required connectivity, edges, corners, interiors, and transitions before generation. For an atlas, store exact regions, padding/extrusion where needed, ordering, and trim metadata. Verify neighboring-frame bleed using the actual filtering and camera scale. Godot's `AtlasTexture` exposes region/margin controls and `filter_clip`; use them deliberately. [G5]

## 11. Godot integration

Use documentation for the installed Godot version. The current stable documentation confirms PNG/WebP support; SVG normally rasterizes during import and has renderer limitations. It also describes `DPITexture`, which may not apply to an older project. In Godot 4, texture filtering/repeating are configured through `CanvasItem` and project defaults. [G1]

Recommended starting profiles, subject to the existing project:

| Asset | Starting import/render approach |
|---|---|
| Pixel art sprite | Lossless compression, nearest filtering; no mipmaps for fixed-scale use unless testing shows a reason |
| Smooth sprite | Lossless first, linear filtering; evaluate mipmaps when frequently reduced |
| Large background | Choose compression and mipmaps based on actual size, zoom, quality, and memory needs |
| SVG interface art | Verify renderer support and rasterization scale; retain editable source |

Godot recommends lossless compression for pixel art. Its image import guide explains mipmaps and alpha-border handling. Apply changes to the relevant assets; do not rewrite project-wide rendering settings just to accommodate one image. [G1]

When installing new artwork:

1. Use the existing scene architecture and animation names where possible.
2. Preserve stable asset paths or update references deliberately.
3. Inspect parent transforms, sprite offsets, scaling, and facing behavior.
4. Keep visual and collision changes separately identifiable.
5. Verify player-ground contact, platform surfaces, and hazard readability in a test scene.
6. Inspect the actual game at its intended window sizes and camera behavior.

`CollisionShape2D` independently defines a shape for its collision-object parent. Use **Debug → Visible Collision Shapes** to inspect alignment. [G4]

For an art replacement, retain existing collision dimensions, layers/masks, movement behavior, jump behavior, spawn rules, and hazard behavior. Do not derive a new collider automatically from decorative alpha edges. If the artwork makes the current collider misleading, identify the mismatch and fix it within the authorized scope.

## 12. SVG and GIF are optional additions

Start with PNG for the core pipeline. Add another format when its benefit is clear and the account's feature access has been checked.

**SVG:** The API can produce static vector output through a reference-image and authoring process; project access is required. SVG edits take raster input. Use `n=1`; streaming/partial images and custom compression are not supported for SVG. Record separate authoring usage where returned. [O6]

Use SVG for suitable symbols, emblems, and simple interface illustrations. Inspect its shape structure and rendering in the actual engine. A vector illustration does not supply a character rig or a 3D model.

Godot's SVG renderer requires text to be converted to paths; otherwise it may not appear. Keep changeable interface text in Godot's text system. [G1]

**GIF:** The edit API documents 2–16 frames and requires access to the model's GIF preview. GIF does not support masks, streaming/partial images, or custom compression. [O4]

Treat a generated GIF as an animation preview or a source for extraction. Prefer composited full PNG frames or a packed PNG atlas plus timing metadata for the game. Respect frame disposal and timing during extraction. Godot's ordinary image import documentation does not establish direct animated GIF import into `AnimatedSprite2D`. [G1] [G2]

The documentation currently differs on the maximum GIF frame-duration value. Verify that value against the live endpoint before depending on it. This does not affect the recommended PNG workflow.

## 13. File organization and provenance

Adapt this organization to the repository. Keep bulky working files outside the exported game content where practical.

| Proposed location | Contents |
|---|---|
| `art/art-direction.md` | Current visual rules and the evidence for inherited decisions |
| `art/specs/` | Asset specifications and animation definitions |
| `art/references/` | Approved character/style references, versioned |
| `art/prompts/` | Exact prompts or templates plus resolved substitutions |
| `art/jobs/<job-id>/` | Request metadata, attempt records, original outputs, usage |
| `art/reviews/` | Contact sheets, animation previews, acceptance notes |
| `assets/...` | Only the accepted runtime assets intended for the game |

Keep a compact manifest for every accepted asset. Distinguish requested values, measured values, and judgments.

| Record | Required information |
|---|---|
| Identity | Asset ID, version, asset kind, owning family/character |
| Request | Exact model ID, endpoint, timestamp, settings, exact resolved prompt |
| References | Ordered file identifiers, roles, file hashes, source/permission information where relevant |
| Response | Server request ID if available, local attempt ID, usage, returned settings |
| Output | Original image hash and path, measured dimensions/format/alpha |
| Finishing | Crop/rescale/packing/palette operations and their tool versions |
| Runtime | Final canvas, origin, frame rectangles, durations, loop and mirror rules |
| Review | Mechanical checks, visual findings, engine check, accepted/rejected decision and reason |
| Cost | Known charge/estimate, unknown usage when unavailable, pricing basis date |

Use a hash of the resolved prompt, settings, ordered reference hashes, and model selection as a local duplicate-work key. It identifies equivalent requests in your queue; it does not make image generation deterministic or establish server-side idempotency.

Keep accepted originals and outputs, even when a prompt appears reproducible. Store real evidence for a review: an inspected preview path, a recorded check, or an engine screenshot. If no engine check ran, say so.

## 14. Budget, credentials, and failure handling

### Credentials and scope

Use the user's existing managed secret injection, including the established `op run`/Touch ID workflow if that is the repository's convention. Do not ask the user to paste an API key into chat, print the secret, commit it, or package it into the game. OpenAI recommends environment variables or secret management for keys. [O11]

Use an existing authorized API project and its limits. Do not create credentials, change billing, or expand spending as an incidental part of an art job.

### Cost controls

Standard Sunburst rates currently list $5/million text-input tokens, $1.25/million cached text-input tokens, $8/million image-input tokens, $2/million cached image-input tokens, and $30/million image-output tokens. Recheck the selected processing mode and current pricing before estimating a new batch. [O8]

Use actual returned usage where available. Avoid treating all inputs as one token category or subtracting guessed cache savings. Label an estimate as an estimate. Include failed/uncertain attempts in the ledger rather than reporting missing usage as zero cost.

Recommended implementation defaults:

- One output per initial request.
- A queue with bounded concurrency, configured against actual account/model limits.
- A finite number of creative revisions per asset; three is a reasonable initial project default if the existing budget permits it.
- A batch ceiling and a known stopping condition.
- Reuse accepted art and locally repair deterministic formatting problems before buying another generation.
- Compare cost per accepted asset, including retries and cleanup, rather than only cost per request.

Do not invent a dollar allowance. Use the user's current authorization. If a spending decision is genuinely missing, first finish the asset spec, finite batch proposal, and request settings so the decision is concrete. There is no need for image-by-image permission within an already authorized batch.

### Retries and unknown outcomes

The official Python SDK defaults to two retries for eligible failures and a ten-minute timeout. Make retry behavior explicit when implementing a controller. [O9]

| Outcome | Recommended handling |
|---|---|
| Temporary rate limit/overload | Treat a valid `Retry-After` as a minimum delay; otherwise use bounded exponential backoff with jitter. Defer if the delay exceeds the retry window. [O10] |
| Authentication, access, quota, billing, invalid parameter | Diagnose the cause; do not repeatedly resend the same failing request |
| Timeout/lost connection after submission | Record an unknown outcome; do not assume the server did no work or incurred no cost |
| Success received, local file write failed | Recover from the saved response/bytes; do not regenerate to solve a local I/O failure |
| Valid image with a visual defect | Record the defect; choose a targeted revision, deterministic repair, or rejection |

If the application owns retries, start the SDK with `max_retries=0` and implement a bounded outer policy. This is a project design choice. Rate limits and retry guidance are account- and error-dependent. [O9] [O10]

Log the server `x-request-id` when returned. A client request ID is diagnostic correlation, not proof of server-side deduplication. The documentation reviewed for this guide does not establish an Image API idempotency guarantee. [O12]

## 15. Minimal Python API examples

These examples illustrate current request fields. They are not a complete queue, budget controller, or acceptance pipeline. They were syntax-checked while preparing the guide; no paid API calls were made. Use a released SDK that supports these fields, verify its installed signatures, and pin the tested version in the project lockfile. The current official SDK source exposes `complexity` directly on image generation and edit methods. [O13]

The example reads the API key from the normal environment supplied by the project's secret manager. Call it only inside an authorized image job. It preserves the response before decoding so later local work can recover without another API request.

```python
import base64
import hashlib
import json
import uuid
from pathlib import Path

from openai import OpenAI

MODEL = "gpt-image-2.6-sunburst"


def generate_one(prompt: str, jobs_root: Path) -> Path:
    # Project choice: the surrounding runner owns retries and budgets.
    client = OpenAI(max_retries=0, timeout=600.0)
    attempt_id = str(uuid.uuid4())
    job_dir = jobs_root / attempt_id
    job_dir.mkdir(parents=True, exist_ok=False)

    request = {
        "model": MODEL,
        "prompt": prompt,
        "n": 1,
        "size": "1024x1024",
        "quality": "high",
        "complexity": "medium",
        "background": "transparent",
        "output_format": "png",
    }
    (job_dir / "request.json").write_text(
        json.dumps(request, indent=2), encoding="utf-8"
    )

    result = client.images.generate(
        **request,
        extra_headers={"X-Client-Request-Id": attempt_id},
    )
    # Preserve diagnostic metadata before fallible decoding or image writes.
    metadata = {
        "requested_model": MODEL,
        "resolved_backend_snapshot": None,
        "attempt_id": attempt_id,
        "request_id": getattr(result, "_request_id", None),
        "usage": result.usage.model_dump() if result.usage else None,
        "acceptance_state": "response_received_unreviewed",
    }
    (job_dir / "metadata.json").write_text(
        json.dumps(metadata, indent=2), encoding="utf-8"
    )
    # This file contains image data; retain locally, do not dump to chat/logs.
    (job_dir / "response.json").write_text(
        result.model_dump_json(), encoding="utf-8"
    )
    if not result.data or not result.data[0].b64_json:
        raise RuntimeError("Image response has no image bytes.")

    image_bytes = base64.b64decode(result.data[0].b64_json, validate=True)
    candidate = job_dir / "original.png"
    candidate.write_bytes(image_bytes)
    metadata["sha256"] = hashlib.sha256(image_bytes).hexdigest()
    metadata["acceptance_state"] = "unreviewed"
    (job_dir / "metadata.json").write_text(
        json.dumps(metadata, indent=2), encoding="utf-8"
    )
    return candidate
```

For an edit, use the same job/recording structure but call `images.edit` with actual reference files. This standalone function illustrates the SDK multipart form:

```python
from pathlib import Path

from openai import OpenAI


def request_pose(hero_path: Path, style_path: Path, prompt: str):
    client = OpenAI(max_retries=0, timeout=600.0)
    with hero_path.open("rb") as hero, style_path.open("rb") as style:
        return client.images.edit(
            model="gpt-image-2.6-sunburst",
            image=[
                (hero_path.name, hero, "image/png"),
                (style_path.name, style, "image/png"),
            ],
            prompt=prompt,
            n=1,
            size="1024x1024",
            quality="high",
            complexity="medium",
            background="transparent",
            output_format="png",
        )
```

These edit inputs must actually be PNG files; do not set a MIME type based only on a filename. The production wrapper should persist the reference hashes and request record before submission, handle errors without losing job state, save the response immediately, and perform all acceptance checks before integration.

Avoid copying legacy `input_fidelity`, `response_format`, `style`, or an undocumented seed parameter into these requests. API parameters are not interchangeable across model generations.

## 16. Minimal implementation backlog

Keep the first implementation proportional to the project. A command-line runner, a JSON manifest, and a small preview scene are enough for an initial pipeline.

| Step | Deliverable | Completion evidence |
|---|---|---|
| 1. Discover | Existing engine, art, assets, authorization, and integration conventions | Short inventory with unknowns identified |
| 2. Specify | Art direction and one representative asset spec | Concrete fields and actual reference paths |
| 3. Implement adapter | Explicit Sunburst generation/edit calls with durable job records | Offline parameter/recording checks; live status clearly distinguished |
| 4. Produce pilot | One character or prop candidate within authorized spend | Original output, request metadata, usage |
| 5. Finish | Runtime image(s), measured layout, preview | Dimensions/alpha checked and visually inspected |
| 6. Integrate | Asset in the existing game or isolated preview scene | Actual rendering, facing, timing, and collision alignment checked |
| 7. Expand | Small coherent asset family | Per-asset accepted versions and a family comparison sheet |

A useful platformer pilot is one player reference, a gameplay idle pose, one platform treatment, and one spike treatment. Add a short animation only after the static art works at gameplay size. This is a proposed pilot scope; use the real milestone rather than expanding work automatically.

Useful checks for the implementation address concrete failure modes: no secret logging, correct endpoint/field mapping, failed saves do not trigger regeneration, duplicate queue entries reuse completed results, actual image dimensions/alpha are checked, and engine references resolve. Do not build a large testing framework just to validate one reversible art edit.

## 17. Acceptance checklist

### Mechanical

- [ ] The output decodes in the expected format and has measured dimensions.
- [ ] Transparency matches the asset kind; foreground is nonempty.
- [ ] No required extremities or accessories are clipped.
- [ ] Final canvas, origin, frame count, frame order, and timing match the spec.
- [ ] Atlas regions/padding and any trim offsets are recorded accurately.
- [ ] Paths, reference hashes, output hashes, and request metadata are present.
- [ ] API credentials and unrelated working files are excluded from the game package.

### Visual

- [ ] Identity, costume, equipment, and asymmetries match the approved reference.
- [ ] Camera, scale, lighting, outlines, and palette treatment match the asset family.
- [ ] The asset reads clearly at the actual display size.
- [ ] Animation has no unintended scale changes, root drift, disappearing parts, or broken loop.
- [ ] Tileable material has been inspected in repetition and at joins.
- [ ] Hazards and interactive elements remain understandable without color alone.

### Engine

- [ ] The asset imports in the actual Godot version with intended texture settings.
- [ ] The existing scene, animation, and path references work.
- [ ] Ground contact, facing, camera movement, and relevant window sizes have been inspected.
- [ ] The visual shape and collision behavior agree at gameplay scale.
- [ ] Any untested item is explicitly recorded as untested.

Promote a candidate only when the checks relevant to its intended use pass. Keep rejected candidates separate from accepted runtime assets. Do not let the next generation overwrite the currently accepted version.

## 18. Completion report format

Return a concise report with:

1. **Delivered:** Asset IDs, accepted versions, paths, previews, and engine resources changed.
2. **Design choices:** Decisions inherited from the project and new decisions made within scope.
3. **Model and settings:** Resolved Sunburst ID, verification date, and settings used.
4. **Evidence:** Mechanical results, visual findings, actual engine checks, remaining defects.
5. **Usage:** Request counts, accepted/rejected candidates, known token usage, estimated/actual cost and unknowns.
6. **Next work:** The smallest concrete step needed for the current game milestone.

Do not describe an asset as game-ready solely because generation, decoding, or import succeeded. State the actual degree of verification.

## 19. Ready-to-relay instruction

> Use this guide to implement our Sunburst API asset workflow in the existing game project. Start by inspecting the repository and its current Godot version, scenes, assets, and instructions. Use the latest documented Sunburst model, currently `gpt-image-2.6-sunburst`, and record the exact selected ID. Establish the art direction and one concrete asset spec from the existing project, then build a small reusable generation/edit workflow with reference images, durable job records, and PNG output. Preserve approved character identity and the project's camera, scale, palette, and animation conventions. Finish and verify exact frame geometry locally, then inspect the result in the game. Keep existing gameplay and collision behavior unless the assigned task includes changing them. Use our established secret injection and existing spending authorization. Proceed through already-authorized routine work, and identify only genuinely missing design or spending decisions. Begin with a small representative asset set and report the delivered files, evidence, usage, and remaining limitations.

## 20. Source register and verification notes

Official documentation was checked on December 3, 2026. These are live pages and may change. The agent should record the actual engine and SDK versions used. No paid API generation, account-specific feature test, or inspection of the user's game repository occurred while preparing this guide.

Some generic API schema descriptions still list retired image models or older-family wording. Use the dedicated Sunburst model page, the 2.6 prompting section, and current deprecation notices together. A parameter appearing in a general SDK signature does not prove it is supported by every image model.

### OpenAI sources

- **[O1] Sunburst model and current identifier:** [Official source](https://developers.openai.com/api/docs/models/gpt-image-2.6-sunburst)
- **[O2] Retired alias and deprecations:** [Official source](https://developers.openai.com/api/docs/models/chatgpt-image-latest) and [Official source](https://developers.openai.com/api/docs/deprecations)
- **[O3] Image generation request/response reference:** [Official source](https://developers.openai.com/api/reference/resources/images/methods/generate)
- **[O4] Image edit reference and optional GIF access:** [Official source](https://developers.openai.com/api/reference/resources/images/methods/edit)
- **[O5] Current 2.6 prompting and parameter guidance:** [Official source](https://developers.openai.com/api/docs/guides/image-prompting)
- **[O6] Output dimensions, formats, limitations, SVG/GIF:** [Official source](https://developers.openai.com/api/docs/guides/image-generation)
- **[O7] Available models:** [Official source](https://developers.openai.com/api/reference/resources/models/methods/list)
- **[O8] Current pricing:** [Official source](https://developers.openai.com/api/docs/pricing)
- **[O9] Official Python SDK, retries, timeouts, request IDs:** [Official source](https://github.com/openai/openai-python/blob/main/README.md)
- **[O10] Rate limits:** [Official source](https://developers.openai.com/api/docs/guides/rate-limits)
- **[O11] Production and credential guidance:** [Official source](https://developers.openai.com/api/docs/guides/production-best-practices)
- **[O12] Request IDs and API compatibility:** [Official source](https://developers.openai.com/api/reference/overview)
- **[O13] Current SDK image methods:** [Official source](https://github.com/openai/openai-python/blob/main/src/openai/resources/images.py)
- **[O14] Release checks:** [Official source](https://developers.openai.com/api/docs/changelog) and [Official source](https://developers.openai.com/api/docs/models)

### Godot and game accessibility sources

- **[G1] Image import, compression, filtering, mipmaps, and SVG:** [Official source](https://docs.godotengine.org/en/stable/tutorials/assets_pipeline/importing_images.html)
- **[G2] Sprite animation workflow:** [Official source](https://docs.godotengine.org/en/stable/tutorials/2d/2d_sprite_animation.html)
- **[G3] AnimatedSprite2D properties:** [Official source](https://docs.godotengine.org/en/stable/classes/class_animatedsprite2d.html)
- **[G4] CollisionShape2D and collision visualization:** [Official source](https://docs.godotengine.org/en/stable/classes/class_collisionshape2d.html)
- **[G5] AtlasTexture regions, margins, and clipping:** [Official source](https://docs.godotengine.org/en/stable/classes/class_atlastexture.html)
- **[G6] Game Accessibility Guidelines, color-independent information:** [Official source](https://gameaccessibilityguidelines.com/ensure-no-essential-information-is-conveyed-by-a-fixed-colour-alone/)

[O1]: https://developers.openai.com/api/docs/models/gpt-image-2.6-sunburst
[O2]: https://developers.openai.com/api/docs/models/chatgpt-image-latest
[O3]: https://developers.openai.com/api/reference/resources/images/methods/generate
[O4]: https://developers.openai.com/api/reference/resources/images/methods/edit
[O5]: https://developers.openai.com/api/docs/guides/image-prompting
[O6]: https://developers.openai.com/api/docs/guides/image-generation
[O7]: https://developers.openai.com/api/reference/resources/models/methods/list
[O8]: https://developers.openai.com/api/docs/pricing
[O9]: https://github.com/openai/openai-python/blob/main/README.md
[O10]: https://developers.openai.com/api/docs/guides/rate-limits
[O11]: https://developers.openai.com/api/docs/guides/production-best-practices
[O12]: https://developers.openai.com/api/reference/overview
[O13]: https://github.com/openai/openai-python/blob/main/src/openai/resources/images.py
[O14]: https://developers.openai.com/api/docs/changelog
[G1]: https://docs.godotengine.org/en/stable/tutorials/assets_pipeline/importing_images.html
[G2]: https://docs.godotengine.org/en/stable/tutorials/2d/2d_sprite_animation.html
[G3]: https://docs.godotengine.org/en/stable/classes/class_animatedsprite2d.html
[G4]: https://docs.godotengine.org/en/stable/classes/class_collisionshape2d.html
[G5]: https://docs.godotengine.org/en/stable/classes/class_atlastexture.html
[G6]: https://gameaccessibilityguidelines.com/ensure-no-essential-information-is-conveyed-by-a-fixed-colour-alone/
