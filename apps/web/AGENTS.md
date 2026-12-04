# Web shell

Use Svelte 5 runes and Tailwind 4 for DOM UI. Home opens the legacy campaign. The play route reads pilot options through `src/lib/trial.ts`. `GameCanvas.svelte` creates and destroys the game through the public `@sg/game` mount, receives metrics, errors and replay results, and feeds the overlay components. Keep Phaser inside its game package.

The settings store validates the `sg-settings` localStorage entry, supplies defaults and listens for changes from other tabs. A save contract exists, but the app currently persists only settings. The manifest and legacy rotate overlay still describe the landscape campaign. Check any launch change against the portrait pilot, the legacy entry point and the Pages base path.

For a player interaction, check player-visible text and its destination using touch and keyboard. Keep phone-facing specs in the WebKit project’s test selection. Run `pnpm observe` from the root for built Pages assets and browser diagnostics. [Feature register](../../docs/FEATURE_REGISTER.md) · [Branding](../../docs/branding.md)
