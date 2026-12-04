# Repository scripts

Run the public commands from the repository root. `pnpm validate` includes the architecture checks. `check-boundaries.sh` calls the TypeScript syntax checker for sim production sources. Keep rule coverage and the documented distinction between enforced and reviewed conventions in sync.

`pnpm agents:sync` writes the Claude-specific roster. The root agent guide is maintained by hand. `pnpm map` updates the system inventory, and `pnpm awareness:check` checks freshness. Keep generation deterministic across CI and the Mac.

Use `dev-server.sh` and `dev-stop.sh` for local Vite diagnostics. `pnpm observe` serves and verifies the built Pages output with a browser and writes a runtime receipt. [Commands and developer logs](../../README.md)
