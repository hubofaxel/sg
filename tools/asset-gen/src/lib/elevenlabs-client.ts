// ---------------------------------------------------------------------------
// ElevenLabs client — SFX generation and music composition
// ---------------------------------------------------------------------------

import fs from 'node:fs';
import path from 'node:path';
import { ElevenLabsClient } from '@elevenlabs/elevenlabs-js';
import { type AssetCatalogEntry, musicModel, soundEffectModel } from '../config/asset-catalog.js';
import { buildAudioPrompt } from '../config/prompt-templates.js';

let client: ElevenLabsClient | undefined;

function getClient(): ElevenLabsClient {
	if (!client) {
		const apiKey = process.env.ELEVENLABS_API_KEY;
		if (!apiKey) {
			throw new Error('ELEVENLABS_API_KEY environment variable is required');
		}
		client = new ElevenLabsClient({ apiKey });
	}
	return client;
}

export interface AudioResult {
	buffer: Buffer;
	format: string;
}

async function streamToBuffer(stream: ReadableStream<Uint8Array>): Promise<Buffer> {
	const reader = stream.getReader();
	const chunks: Uint8Array[] = [];
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		if (value) chunks.push(value);
	}
	return Buffer.concat(chunks);
}

/** Generate a sound effect via ElevenLabs text-to-sound-effects */
export async function generateSfx(entry: AssetCatalogEntry): Promise<AudioResult> {
	const el = getClient();
	const prompt = buildAudioPrompt(entry);

	const response = await el.textToSoundEffects.convert({
		modelId: soundEffectModel,
		outputFormat: entry.audioFormat === 'ogg' ? 'opus_48000_128' : 'mp3_44100_128',
		text: prompt,
		durationSeconds: entry.audioDuration,
	});

	const buffer = await streamToBuffer(response);
	return { buffer, format: entry.audioFormat ?? 'mp3' };
}

/** Compose music via ElevenLabs music API */
export async function composeMusic(entry: AssetCatalogEntry): Promise<AudioResult> {
	const el = getClient();

	const input = entry.compositionPlan
		? { compositionPlan: entry.compositionPlan }
		: {
				prompt: buildAudioPrompt(entry),
				musicLengthMs: entry.musicLengthMs ?? 120_000,
				forceInstrumental: true,
			};
	const response = await el.music.compose({
		...input,
		modelId: musicModel,
		outputFormat: entry.audioFormat === 'ogg' ? 'opus_48000_128' : 'mp3_48000_128',
	});

	const buffer = await streamToBuffer(response);
	return { buffer, format: entry.audioFormat ?? 'mp3' };
}

/** Save audio result to disk with the correct extension */
export function writeAudioFile(outputDir: string, basePath: string, result: AudioResult): string {
	const ext = `.${result.format}`;
	const fullPath = path.join(outputDir, `${basePath}${ext}`);
	fs.mkdirSync(path.dirname(fullPath), { recursive: true });
	fs.writeFileSync(fullPath, result.buffer);
	return fullPath;
}
