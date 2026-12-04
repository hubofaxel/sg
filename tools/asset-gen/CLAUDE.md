# Asset generator

The catalog owns asset keys, output paths, source mode, image settings, ordered references and audio duration. The style bible and prompt templates own the visual and audio briefs. The phase field controls which catalog entries the validator expects.

For images, follow the project’s [production workflow and Viper contract](../../docs/asset-generation-advice.md). It covers the model pin, 1Password command, reference checks, jobs, finishing, review and promotion. Ship Game uses the direct images API for both fresh images and edits. Archive accepted source bytes and receipts outside the public game directory.

## Audio

Inject `ELEVENLABS_API_KEY` with the operator’s ElevenLabs reference file for an individual generation command. Effects use `eleven_text_to_sound_v3` and music uses `music_v2_5`. Prompt-based music is instrumental. The boss score uses a five-chunk composition plan.

## Local commands

Run `mise exec -- pnpm --filter @sg/asset-gen cli` with a subcommand. Use `generate --key <key>` for one asset, `staging --key <key>` to list candidates and `promote --key <key> --timestamp <candidate>` to install the reviewed file. `assemble` builds manual frame sources and `placeholder` writes development placeholders. Run these only for their intended keys. Rebuild the manifest with `pnpm asset:manifest` and check it with `pnpm asset:validate`. Ordinary builds, play and validation work offline with respect to both media providers.

[Asset registry and acceptance criteria](../../docs/asset-contracts.md) · [VFX prompt library](../../docs/vfx-prompt-library.md)
