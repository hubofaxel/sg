# Reusable Svelte components

Export reusable components from `src/index.ts`. Use Svelte 5 runes and keep game rules and Phaser imports outside this package. The web app currently implements its own player UI. Check actual imports in `apps/web/src/` before assuming a change here reaches a player. Run `pnpm --filter @sg/ui check` for component changes.
