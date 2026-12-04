// ---------------------------------------------------------------------------
// generate command — generate assets via AI APIs, write to staging
// Assets land in .work/staging/<key>/<timestamp>/ for review before promotion.
// ---------------------------------------------------------------------------

import path from 'node:path';
import { ASSET_CATALOG, type AssetCatalogEntry, getCatalogEntry } from '../config/asset-catalog.js';
import { composeMusic, generateSfx } from '../lib/elevenlabs-client.js';
import { finishImageJob } from '../lib/finish-image.js';
import { obtainImage } from '../lib/image-job.js';
import { stageAsset } from '../lib/staging.js';

function resolveFilename(entry: AssetCatalogEntry): string {
	const base = path.basename(entry.outputPath);
	if (entry.kind === 'audio') {
		return `${base}.${entry.audioFormat ?? 'mp3'}`;
	}
	return base;
}

async function generateOne(entry: AssetCatalogEntry, batch: string): Promise<string | null> {
	console.log(`Generating: ${entry.key} (${entry.sourceMode})`);
	const filename = resolveFilename(entry);

	switch (entry.sourceMode) {
		case 'placeholder':
		case 'manual': {
			console.log(`  SKIP: ${entry.key} — sourceMode is ${entry.sourceMode}`);
			return null;
		}

		case 'openai-generate':
		case 'openai-edit': {
			const job = await obtainImage(entry, batch);
			const dir = await finishImageJob(entry, job);
			console.log(`  Original and API receipt: ${job.dir}`);
			console.log(`  STAGED: ${dir}`);
			return dir;
		}

		case 'elevenlabs-sfx': {
			const sfxResult = await generateSfx(entry);
			const dir = stageAsset(entry, sfxResult.buffer, filename);
			console.log(`  STAGED: ${dir}`);
			return dir;
		}

		case 'elevenlabs-music': {
			const musicResult = await composeMusic(entry);
			const dir = stageAsset(entry, musicResult.buffer, filename);
			console.log(`  STAGED: ${dir}`);
			return dir;
		}

		default:
			throw new Error(`Unknown sourceMode: ${entry.sourceMode}`);
	}
}

export async function generateAll(batch: string): Promise<void> {
	const generatable: Set<string> = new Set([
		'openai-generate',
		'openai-edit',
		'elevenlabs-sfx',
		'elevenlabs-music',
	]);
	const entries = ASSET_CATALOG.filter((e) => generatable.has(e.sourceMode));
	console.log(`Generating ${entries.length} assets to staging...\n`);

	const staged: string[] = [];
	for (const entry of entries) {
		const dir = await generateOne(entry, batch);
		if (dir) staged.push(dir);
	}

	console.log(`\n${staged.length} asset(s) staged for review.`);
	console.log('Run `pnpm --filter @sg/asset-gen cli staging` to list candidates.');
	console.log('Run `pnpm --filter @sg/asset-gen cli promote --key <key>` to promote.');
}

export async function generateKey(key: string, batch: string): Promise<void> {
	const entry = getCatalogEntry(key);
	if (!entry) {
		throw new Error(`Unknown asset key: ${key}`);
	}
	const dir = await generateOne(entry, batch);
	if (dir) {
		console.log(`\nStaged to: ${dir}`);
		console.log(`Promote with: pnpm --filter @sg/asset-gen cli promote --key ${key}`);
	}
}
