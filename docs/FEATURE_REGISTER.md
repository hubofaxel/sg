# Ship Game feature register

This register describes the code in this checkout. **Shipped** means the feature is wired on the named play path. **Partial** identifies the part a player can use. **Schema-only** covers rules or data awaiting a gameplay consumer. Mark a removed capability **retired** and point to its replacement or recovery tag. Check deployment separately when reporting what the public site serves.

| Capability | State | What a player can do | Evidence |
| --- | --- | --- | --- |
| Campaign and bosses | Shipped on ordinary Play | Home opens the legacy campaign. Two stages contain six levels and 19 waves, with Iron Sentinel and Void Reaper as bosses. | [Home link](../apps/web/src/routes/+page.svelte), [campaign](../packages/content/src/waves/campaign.json), [boss encounter test](../apps/web/tests/boss-encounter.spec.ts) |
| Portrait First Contact | Partial | Open `/play?engine=sim&profile=portrait-trial` to fly the three opening waves with a 600×800 trial field. The simulation reads the first level and supports its linear and sine movement, contact and aimed shots. Later waves, bosses and pickups run on the legacy path. | [Route parser](../apps/web/src/lib/trial.ts), [encounter selection](../packages/sim/src/encounter.ts), [phone trial test](../apps/web/tests/phone-trial.spec.ts) |
| Formations and replays | Partial | Replay the pilot with a fixed campaign layout seed. Live pilot downloads contain the field and run seed. Three bundled recordings use landscape. The legacy wave spawner uses its own randomness. | [Pilot layout](../packages/sim/src/encounter.ts), [bundled recordings](../packages/game/src/pilot/replay.ts), [legacy spawner](../packages/game/src/systems/WaveManager.ts) |
| Touch and keyboard | Shipped | Fly with one-finger relative motion or the keyboard. Trial controls compare gain, follow, and breach settings. Play prompts identify the available action for the primary pointer. | [Input adapter](../packages/game/src/systems/RelativeTouchInput.ts), [trial controls](../apps/web/src/lib/components/TrialControls.svelte), [field prompt](../packages/game/src/systems/fieldPrompt.ts) |
| Settings | Shipped | Edit settings and retain them between visits in localStorage under `sg-settings`. Inspect the mount and scene code to see which controls affect play. | [Settings store](../apps/web/src/lib/stores/settings.svelte.ts), [mount options](../packages/game/src/mountGame.ts) |
| Saving progress | Schema-only | Save versioning, migrations and run/stage statistics exist as contracts. There is no player-facing save, load or resume-progress flow. | [Save schema and helpers](../packages/contracts/src/save/save.schema.ts), [contract wiring](SYSTEM_MAP.md#contract-wiring) |
| Shop, XP, unlocks and endless mode | Schema-only | Shop item definitions and parsed XP/endless configuration are available to implementers. Neither play path offers a shop, XP progression or an endless run. | [Economy contracts](../packages/contracts/src/economy/economy.schema.ts), [progression data](../packages/content/src/progression/progression.json), [content loader](../packages/content/src/index.ts) |
| Ship upgrades and shields | Schema-only | Viper data defines upgrade costs, shield values and a fire-rate multiplier. No purchase or equip action applies them during play. | [Ship definition](../packages/content/src/ships/starter.json), [ship contracts](../packages/contracts/src/ship/ship.schema.ts) |
| Weapons and damage | Partial | Both play paths fire level 1 of the Viper’s Pulse Laser. Four five-level weapons are authored. Shots can damage enemies. Incoming contact and bullet hits use a one-life penalty after invulnerability checks, even when a projectile carries a damage value. | [Weapon data](../packages/content/src/weapons/primary.json), [campaign firing and damage](../packages/game/src/scenes/GameScene.ts), [pilot firing and damage](../packages/sim/src/step.ts) |
| Pickups and currency | Partial | Campaign enemies and bosses can drop currency, upgrade tokens and recipes. Collection updates run currency for currency pickups. Tokens and recipes have no inventory or crafting consumer. | [Drop collection](../packages/game/src/systems/DropManager.ts), [collection callback](../packages/game/src/scenes/GameScene.ts) |
| Install and offline | Partial | The web app links a fullscreen, landscape manifest with icons. Offline play has no service worker implementation. Portrait install launch remains a delivery task. | [App head](../apps/web/src/app.html), [manifest](../apps/web/static/manifest.webmanifest), [portrait delivery direction](PORTRAIT_DIRECTION.md) |
| Shared UI library | Partial | Five components are exported for reuse. The web app currently uses its own Svelte components. | [UI exports](../packages/ui/src/index.ts), [app components](../apps/web/src/lib/components) |
| Music and sound | Partial | Both play paths use stage music and combat cues. Five preloaded keys have no playback references in production source or campaign content. They are `music-boss`, `sfx-explosion-small`, `sfx-explosion-large`, `sfx-menu-select`, `sfx-menu-confirm`. | [Runtime manifest](../apps/web/static/assets/asset-manifest.json), [legacy playback](../packages/game/src/scenes/GameScene.ts), [pilot playback](../packages/game/src/pilot/PilotFieldView.ts) |

## Recheck a row

Run these commands from the repository root. The first two searches currently have no matches. For data-driven keys, include the content directory in the search because a scene can pass a key through a variable.

```sh
rg -n -g '!*.test.ts' 'createNewSave|migrateSave|SaveGameSchema|ShopItemSchema|experienceTable|endlessModeConfig|@sg/ui' apps/web/src packages/game/src packages/sim/src
rg -n -g '!*.test.ts' 'music-boss|sfx-explosion-(small|large)|sfx-menu-(select|confirm)' apps/web/src packages/game/src packages/sim/src packages/content/src
rg -n 'WEAPON_LEVEL|content\.weapon\.levels\[0\]|collectPickup|takeDamage' packages/game/src/scenes/GameScene.ts packages/game/src/systems/DropManager.ts packages/sim/src/step.ts
pnpm --filter @sg/web exec playwright test phone-trial boss-encounter sim-replay
```

When a capability changes status, update its row with the runtime consumer and its verification in the same change. Use the [generated system map](SYSTEM_MAP.md) for the complete route, package, schema, and manifest inventory.
