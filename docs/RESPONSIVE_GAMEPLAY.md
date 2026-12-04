# Responsive Gameplay Architecture

Ship Game is designed for portrait. The rendering notes below describe the legacy campaign that still opens at the ordinary Play entry. The pilot and its device checks follow. [Portrait direction and preservation reference](PORTRAIT_DIRECTION.md)

## Legacy campaign goals

- Fill modern landscape phone viewports without side letterboxing where possible.
- Keep gameplay density and authored enemy patterns consistent across aspect ratios.
- Keep HUD/menu text readable on small displays.
- Keep gameplay content visually centered and anchored predictably.

## Rendering Pipeline

1. Shell viewport
- `apps/web/src/routes/play/+page.svelte`
- `.play-page` uses `100dvw x 100dvh` and safe-area padding.

2. Canvas container
- `apps/web/src/lib/components/GameCanvas.svelte`
- `.game-container` spans full shell and centers the canvas.

3. World size computation
- `packages/game/src/systems/SafeZone.ts`
- `computeWorldSize(containerWidth, containerHeight)` keeps world height fixed at `600` and computes width by aspect ratio.
- Width is clamped to `800..1340`.

4. Phaser display scale
- `packages/game/src/mountGame.ts`
- Phaser uses `Scale.FIT` and `Scale.CENTER_BOTH` in the canvas container.
- FIT applies the final world->display scale factor.

## Coordinate Model

- Play-authoring safe zone is always `800x600`, centered in the world.
- World may be wider than `800` on ultra-wide displays; this creates horizontal gutters.
- Enemy spawn density is authored against safe-zone width, not full world width.

## HUD and Text Rules

- HUD anchors to safe-zone origin, not world origin.
  - Implementation: `packages/game/src/systems/HudManager.ts`
- HUD/menu/boss text uses text scale with a floor of `1.0` to avoid double shrink with FIT.
  - Implementation: `packages/game/src/systems/HudScale.ts`
- Dynamic text layout updates on resize for gameplay HUD and menu scene.
  - Implementations: `HudManager.ts`, `MenuScene.ts`

## Default campaign constraints

- World height remains fixed at `600` for gameplay consistency.
- Portrait play is not supported; rotate overlay is the expected UX for portrait orientation.
- Extremely wide displays are clamped by `MAX_WORLD_WIDTH` to bound authored-space drift.

## First Contact phone trial

**December 4, 2026.** The owner chose portrait after playing the revised phone build. First Contact uses a 600×800 portrait field. Its 800×600 landscape counterpart stays available for historical replay and future project reference.

For the existing 3:4 baseline open `/play?engine=sim&profile=portrait-trial&runSeed=42`. Tap the field to launch. **Trial controls** sets follow mode and breach rule on restart, applies gain live, and lets you download the completed run. Keep the phone and seed fixed when comparing settings. Record the gain with the replay, which stores the resulting movement inputs. Verify a recording with `pnpm -s sim replay <file.jsonl>`.

To serve the build on Wi-Fi, run `mise exec -- pnpm build:pages`, then `BASE_PATH=/sg mise exec -- pnpm --filter @sg/web preview --host <Mac-Wi-Fi-IP> --port 4185`. On the phone, open `http://<Mac-Wi-Fi-IP>:4185/sg/play?engine=sim&profile=portrait-trial&runSeed=42`. Ctrl-C stops the preview.

### Same-phone observations

Before the edge-to-edge presentation update, the owner preferred portrait because landscape had large empty side margins and reported that single-finger movement felt good. After the update, the owner preferred portrait again, selected it for Ship Game and flagged desktop restart instructions appearing on a phone. Device, browser, individual player settings and breach-rule preference were not reported.

### Portrait field comparison

Prepare the 3:4 baseline and a 9:16 trial. Use the same phone and browser, Viper, seed 42, formation, starting lives, gain, follow and breach rule. Match the first idle escape within one simulation tick. Record the CSS viewport, field bounds, canvas backing dimensions, device pixel ratio, safe areas and the remaining instrument and thumb space. At 390 CSS pixels wide, a width-limited 3:4 field is 520 pixels tall and 9:16 is about 693. Measure the actual fit in the browser. Inspect the Viper’s bank edges at rest and in motion on the physical screen. Arithmetic alone cannot establish perceived sharpness.

Play the opening and wave three in both fields. Record thumb occlusion, re-grips, room to cross and whether the warning is readable. Record the owner’s field selection before recording the portrait reference or tuning gameplay.

For the subsequent tuning playtest, record phone, browser, commit, run seed, gain, follow and breach rule. Watch each player intercept across the field, make a small correction, re-grip and retry after losing a flight. In portrait, compare one life per escape with the three-mark meter and clean-wave recovery. Record crossings, re-grips, escapes and what each player believed happened. Use the selected field to settle control feel and breach recovery.

## Verification Checklist

Run:

```bash
pnpm test -- packages/game/src/systems/HudScale.test.ts
pnpm test -- packages/game/src/systems/SafeZone.test.ts
pnpm check
```

Manual viewport checks:

- 4:3 (`800x600`) — no gutter; HUD at gameplay top-left.
- 16:9 (`1920x1080` equivalent) — centered safe zone with side gutters.
- 20:9 (`960x432` equivalent) — no letterbox; HUD aligned with safe-zone left edge; text readable.
- iPad landscape (`1024x768` equivalent) — centered gameplay and readable text.
