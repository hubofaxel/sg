# Ship Game

Arcade space shooter built with SvelteKit and Phaser 4.

Play the full legacy campaign in the browser or try the portrait First Contact pilot. The app has a web manifest. Offline play is pending. [Current capabilities](docs/FEATURE_REGISTER.md)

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
packages/sim/      First Contact tick rules and replay
packages/contracts/ Zod schemas — data contracts for all content
packages/content/  Level data, enemy stats, weapon tables (JSON)
packages/ui/       Reusable Svelte 5 components
tools/asset-gen/   AI asset generation pipeline
tools/scripts/     Dev server, build, and utility scripts
tools/sim/         Node recording and replay CLI
```

Read the [agent guide](AGENTS.md) for package boundaries, the [system map](docs/SYSTEM_MAP.md) for entry points, and the [feature register](docs/FEATURE_REGISTER.md) for runtime support.

## Quick Start

```bash
mise install
mise exec -- pnpm install --frozen-lockfile
mise exec -- pnpm dev
```

Open [localhost:5173/play](http://localhost:5173/play) for the campaign or [the portrait pilot](http://localhost:5173/play?engine=sim&profile=portrait-trial) for First Contact. Stop the foreground server with Ctrl-C. For the browser suite, install both engines with `mise exec -- pnpm --filter @sg/web exec playwright install chromium webkit`.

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

Each build, dev server and preview keeps its own run log under `.dev-logs/`. Follow `vite-dev.log` while editing or read `vite-build.log` for compiler output and elapsed time. The smoke command prints a timestamped JSONL path with the project name, navigation responses, browser diagnostics, timings, pilot replay tick and hash, and final result. These files are local. CI keeps its Pages diagnostics for seven days.

## Architecture

SvelteKit owns the app. Phaser owns the play surface. The boundary is one function:

```ts
import { mountGame } from '@sg/game';

const handle = mountGame(element, options);
```

No Phaser types leak outside `packages/game`. All content validates against `@sg/contracts` schemas at startup.

The three-wave First Contact pilot uses the same 60 Hz simulation in Node and Phaser. Ship Game’s design target is portrait. Open `/play?engine=sim&profile=portrait-trial&runSeed=42` for the current portrait slice. The ordinary Play entry still runs the complete legacy campaign. **Trial controls** switches between landscape and portrait, adjusts gain and lets you download a finished run. Each run uses the campaign formation seed. See the [portrait direction](docs/PORTRAIT_DIRECTION.md) and the [phone playtest](docs/RESPONSIVE_GAMEPLAY.md#first-contact-phone-trial).

From the repository root, verify a recording with `mise exec -- pnpm -s sim replay packages/sim/golden/first-contact.jsonl`. The same command accepts a recording downloaded from the trial. To check all three reference runs in both browsers, use `mise exec -- pnpm --filter @sg/web exec playwright test sim-replay --project=chromium --project=webkit`. The [delivery plan](docs/DELIVERY_PLAN.md#first-contact-pilot) describes the evidence for extending the pilot.

## Development

- **Node 26 LTS and pnpm 12** via mise
- **Biome** for formatting and linting (not Prettier, not ESLint)
- **Conventional commits**: `type(scope): description`
- **Trunk-based development**: short-lived feature branches, atomic PRs

See [docs/README.md](docs/README.md) for the current documentation index and active planning docs.

## License

All rights reserved.
