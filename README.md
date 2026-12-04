# Ship Game

Arcade space shooter built with SvelteKit and Phaser 4.

Web-first, pixel art, data-driven. Play in the browser, install as a PWA.

## Tech Stack

| Layer | Technology |
|---|---|
| App shell | SvelteKit + Svelte 5 |
| Game engine | Phaser 4.2 |
| Schemas | Zod 4 |
| Tooling | pnpm workspaces, Biome, Vitest |
| Asset pipeline | OpenAI (sprites) + ElevenLabs (audio) |

## Workspace

```
apps/web/          SvelteKit app — routes, UI, static serving
packages/game/     Phaser 4 runtime — scenes, systems, physics
packages/contracts/ Zod schemas — data contracts for all content
packages/content/  Level data, enemy stats, weapon tables (JSON)
packages/ui/       Reusable Svelte 5 components
tools/asset-gen/   AI asset generation pipeline
tools/scripts/     Dev server, build, and utility scripts
```

## Quick Start

```bash
mise install
mise exec -- pnpm install --frozen-lockfile
mise exec -- pnpm dev
```

Open [localhost:5173/play](http://localhost:5173/play) to play. Stop the foreground server with Ctrl-C. Before the first browser test, run `mise exec -- pnpm --filter @sg/web exec playwright install chromium`.

The [image production workflow](docs/asset-generation-advice.md) covers reference edits, Viper frame geometry and inspection in Phaser.

## Commands

| Command | Purpose |
|---|---|
| `pnpm dev` | Start dev server |
| `pnpm check` | Typecheck all packages |
| `pnpm lint` | Biome lint |
| `pnpm test` | Vitest unit tests |
| `pnpm validate` | Full quality gate (check + lint + build + test + e2e + asset validation + boundaries) |

## Build and browser diagnostics

From this checkout run `mise exec -- pnpm observe` to build for `/sg` and test the generated Pages files in Chromium. Install Chromium once with `mise exec -- pnpm --filter @sg/web exec playwright install chromium`. To inspect an existing build, run `mise exec -- pnpm smoke:pages`. It also accepts the directory of an extracted Pages artifact. The static check uses a temporary loopback port and returns a failing exit status for a browser exception, console error, failed request, HTTP error or failed assertion.

Use `mise exec -- pnpm dev` for interactive work at `http://127.0.0.1:5173` and Ctrl-C to stop it. This project’s preview defaults to 4173. Both ports are strict. Pass `--port <free-port>` for another checkout. Vite forwards browser warnings, console errors, uncaught exceptions and unhandled rejections to the dev terminal.

Each build, dev server and preview keeps its own run log under `.dev-logs/`. Follow `vite-dev.log` while editing or read `vite-build.log` for compiler output and elapsed time. The smoke command prints a timestamped JSONL path with the project name, navigation responses, browser diagnostics, timings and final result. These files are local. CI keeps its Pages diagnostics for seven days.

## Architecture

SvelteKit owns the app. Phaser owns the play surface. The boundary is one function:

```ts
import { mountGame } from '@sg/game';

const handle = mountGame(element, options);
```

No Phaser types leak outside `packages/game`. All content validates against `@sg/contracts` schemas at startup.

The [First Contact pilot plan](docs/DELIVERY_PLAN.md#first-contact-pilot) tracks the proposed shared simulation, fixed campaign formations, replay checks and same-phone playtest.

## Development

- **Node 26 LTS and pnpm 12** via mise
- **Biome** for formatting and linting (not Prettier, not ESLint)
- **Conventional commits**: `type(scope): description`
- **Trunk-based development**: short-lived feature branches, atomic PRs

See [docs/README.md](docs/README.md) for the current documentation index and active planning docs.

## License

All rights reserved.
