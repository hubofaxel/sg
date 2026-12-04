import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getCatalogEntry } from '../config/asset-catalog.js';
import { composeMusic, generateSfx } from './elevenlabs-client.js';
import { editImage, editImageWithResponses, generateImage } from './openai-client.js';

function catalogFixture(key: string) {
	const entry = getCatalogEntry(key);
	if (!entry) throw new Error(`Missing catalog fixture ${key}`);
	return entry;
}

const canonical = catalogFixture('ship-viper');
const boss = catalogFixture('music-boss');
const parent = fileURLToPath(new URL('../../../../apps/web/static/icon-192.png', import.meta.url));
let captured: Request;
let response: Response;

function respondWith(body: BodyInit, contentType = 'application/json') {
	response = new Response(body, { headers: { 'content-type': contentType } });
}

describe('asset provider requests', () => {
	beforeEach(() => {
		vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
			captured = new Request(input, init);
			return response.clone();
		});
		vi.stubEnv('OPENAI_API_KEY', 'synthetic-test');
		vi.stubEnv('ELEVENLABS_API_KEY', 'synthetic-test');
	});
	afterEach(() => {
		vi.unstubAllGlobals();
		vi.unstubAllEnvs();
	});

	it.each([
		['canonical', 'gpt-image-2.6-sunburst'],
		['cheap', 'gpt-image-2.6-flare'],
	] as const)('selects the %s image model and retains alpha', async (generationTier, model) => {
		respondWith(JSON.stringify({ data: [{ b64_json: 'YQ==' }] }));
		expect((await generateImage({ ...canonical, generationTier })).buffer.toString()).toBe('a');
		expect(await captured.json()).toMatchObject({
			model,
			background: 'transparent',
			output_format: 'png',
		});
	});

	it('preserves transparency and image format when editing a sprite', async () => {
		respondWith(JSON.stringify({ data: [{ b64_json: 'YQ==' }] }));
		await editImage(canonical, parent);
		const form = await captured.formData();
		expect(form.get('model')).toBe('gpt-image-2.6-sunburst');
		expect(form.get('background')).toBe('transparent');
		expect(form.get('output_format')).toBe('png');
	});

	it('uses a mainline Responses model and selects the image model on the tool', async () => {
		respondWith(JSON.stringify({ output: [{ type: 'image_generation_call', result: 'YQ==' }] }));
		await editImageWithResponses(canonical, parent);
		expect(await captured.json()).toMatchObject({
			model: 'gpt-6.2-sol',
			tools: [{ type: 'image_generation', model: 'gpt-image-2.6-sunburst', action: 'edit' }],
		});
	});

	it('requests sound effects v3 and keeps the catalog duration', async () => {
		respondWith('audio', 'audio/mpeg');
		const entry = catalogFixture('sfx-low-health');
		await generateSfx(entry);
		expect(await captured.json()).toMatchObject({
			model_id: 'eleven_text_to_sound_v3',
			duration_seconds: entry.audioDuration,
		});
	});

	it('keeps all five boss sections and their original durations in the v2.5 plan', async () => {
		respondWith('audio', 'audio/mpeg');
		await composeMusic(boss);
		const body = await captured.json();
		expect(body.model_id).toBe('music_v2_5');
		expect(
			body.composition_plan.chunks.map((chunk: { duration_ms: number }) => chunk.duration_ms),
		).toEqual([10000, 20000, 20000, 5000, 20000]);
		expect(body.composition_plan.chunks[0].positive_styles).toContain('instrumental only');
		expect(body).not.toHaveProperty('prompt');
		expect(body).not.toHaveProperty('force_instrumental');
	});

	it('sets instrumental mode for prompt-based music', async () => {
		respondWith('audio', 'audio/mpeg');
		await composeMusic({ ...boss, compositionPlan: undefined });
		expect(await captured.json()).toMatchObject({
			model_id: 'music_v2_5',
			force_instrumental: true,
			music_length_ms: 75000,
		});
	});
});
