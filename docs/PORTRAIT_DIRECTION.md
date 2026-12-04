# Ship Game in portrait

**Owner decision · December 4, 2026.** Design Ship Game for a tall playfield and single-finger flight. After playing the revised build, the owner preferred portrait and chose to reserve landscape for a possible separate game and engine. Future encounters, art direction and difficulty work in this project start in portrait. A player using a keyboard on a wide display can fly the same tall encounter.

## What changes for the player

First Contact’s portrait profile is 600×800. On a 390×844 viewport the flight area measures 390×520 CSS pixels, with 162 pixels above and below for instruments and finger travel. The whole screen accepts a relative drag outside the controls. That arrangement gives us space to show the next threat above the ship and keep the thumb away from it. The exact amount of vertical space devoted to combat is still a design choice. [Phone layout and playtest](RESPONSIVE_GAMEPLAY.md#first-contact-phone-trial)

The current portrait profile narrows spawn margins and sine amplitude by 25% and multiplies vertical enemy travel speed by 1.3125. Those values matched the time to breach in the orientation experiment. Use them as the control for the next playtest. Judge the first row on whether the player can read it, cross to intercept, make a small correction and understand what an escape costs. A taller field alone gives no extra warning time under today’s tuning. [Portrait profile](../packages/content/src/tuning/portrait.json)

Keep the Viper’s bank poses, one-finger relative movement, auto-fire, learnable formations, distinct friendly and hostile shots, and visible breach feedback with sound off. Tune gain, follow speed, warning time and the recoverable breach rule one at a time. The owner has chosen the orientation. The final field dimensions, tuning values and wider simulation ADR are still open.

## What the landscape reference contains

The signed tag `landscape-baseline-2026-12-04` points to `b179d8f`. It contains two playable references:

| Entry at the tag | What to recover |
|---|---|
| `/play` | The legacy Phaser campaign, its 6 levels, 19 waves, Iron Sentinel and Void Reaper, the drop system and stage transitions. |
| `/play?engine=sim&profile=landscape-baseline&runSeed=42` | The 800×600 First Contact comparison with the fixed-step simulation, verified replays and the revised phone HUD. |

The portable handoff is `~/Repos/hubofaxel/landscape-baseline-2026-12-04.zip` on the shared Mac. It includes a Git bundle, the six-sample media review with its sidecars, phone screenshots and the wave-three receipt. A separate patch preserves Axel’s audio changes against `aea90fe`. They are also published on `feat/audio-polish` in [Axel’s signed audio commit](https://github.com/hubofaxel/sg/commit/7c9b577). Its README gives restore commands. The extracted bundle, tag signature, file checksums and patch base were verified locally. The signed tag and development branches are on the Ship Game remote. The workspace ZIP stays on this Mac at the owner’s request.

For a future engine, start with the authored wave/enemy/ship JSON, reviewed PNG and audio files, frame geometry, hitboxes, controls and event traces. The approved Viper includes its original, reference, three bank frames and finishing metadata. The TypeScript simulation can run directly in a compatible host. In another language, a replay is a test case for how a given formation, shot or escape should behave. Phaser scenes, Arcade bodies, tweens, browser pointer capture and Svelte screens are implementation references. A future project can make its own choices about them. [Viper production record](../tools/asset-gen/production/viper-pilot-01/README.md) · [Golden traces](../packages/sim/golden)

## Order of refinement

1. **Choose the portrait field shape on the phone.** Compare 3:4 with 9:16 under the [matched trial protocol](RESPONSIVE_GAMEPLAY.md#portrait-field-comparison), then record the owner’s choice.
2. **Make First Contact the portrait reference encounter.** Begin with the shipped Viper, all three waves and the existing run seed. Add a checked-in portrait recording and compare its events and hashes in Node, Chromium and WebKit. Keep the existing landscape goldens and profile identifiers readable. Check the launch, pause, loss, clear and retry prompts with touch and keyboard independently. Prompt wording should describe the action the player can actually take.
3. **Tune one complete phone session.** Observe thumb occlusion, re-grips, crossing room, warning time, safe-area fit and whether players understand how to recover from an escape. Vary one setting per comparison, then check the same opening and wave three. Use the device for feel and the replay for reproducibility.
4. **Prove a boss and stage transition in portrait.** Check a boss telegraph, an aimed shot and spawned minions where the thumb normally rests. Carry the lessons across the remaining campaign. The current simulation plays only the opening three waves. The legacy campaign is the reference for everything beyond them.
5. **Promote the complete portrait game coherently.** Home → Play, the ordinary play URL and the installed app must lead to the same portrait experience. Today Home opens the legacy campaign, the manifest requests landscape and the legacy route displays a rotate overlay on a portrait phone. Change those surfaces and their tests together. Check wide-screen keyboard play with the portrait field, a phone reload and install launch, and continued access to the agreed campaign content. Keep playtest controls available for developers.

The app currently persists settings locally. A save schema and progression data exist. Campaign progress persistence and offline installation each need implementation and verification.
