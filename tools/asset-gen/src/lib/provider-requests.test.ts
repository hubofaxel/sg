import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getCatalogEntry } from '../config/asset-catalog.js';
import { composeMusic, generateSfx } from './elevenlabs-client.js';
import { packViper } from './finish-image.js';
import { obtainImage } from './image-job.js';
import { imageClient, imagePrompt, imageSettings, requestImage } from './openai-client.js';

function catalogFixture(key: string) {
	const entry = getCatalogEntry(key);
	if (!entry) throw new Error(`Missing catalog fixture ${key}`);
	return entry;
}

const canonical = catalogFixture('ship-viper');
const boss = catalogFixture('music-boss');
const reference = fs.readFileSync(new URL('../../references/viper-v1.png', import.meta.url));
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

	it('pins Sunburst for a fresh image and records usage', async () => {
		respondWith(JSON.stringify({ data: [{ b64_json: 'YQ==' }], usage: { total_tokens: 12 } }));
		const result = await requestImage(
			imageClient(),
			imageSettings(canonical),
			'synthetic prompt',
			[],
		);
		expect(result.buffer.toString()).toBe('a');
		expect(result.response.usage?.total_tokens).toBe(12);
		expect(captured.url).toMatch(/images\/generations$/);
		expect(await captured.json()).toMatchObject({
			model: 'gpt-image-2.6-sunburst',
			n: 1,
			quality: 'medium',
			complexity: 'medium',
			size: '1536x1024',
			background: 'transparent',
			output_format: 'png',
		});
	});
	it('sends ordered file bytes and reference roles through the edit endpoint', async () => {
		respondWith(JSON.stringify({ data: [{ b64_json: 'YQ==' }] }));
		const prompt = imagePrompt(canonical, ['identity', 'pose']);
		await requestImage(imageClient(), imageSettings(canonical), prompt, [
			{ file: 'master.png', bytes: reference },
			{ file: 'pose.png', bytes: reference },
		]);
		expect(captured.url).toMatch(/images\/edits$/);
		const form = await captured.formData();
		expect(String(form.get('prompt')).replaceAll('\r\n', '\n')).toBe(prompt);
		expect(prompt).toContain('Image 1: identity\n\nImage 2: pose');
		expect(form.getAll('image[]').map((f) => (f as File).name)).toEqual(['master.png', 'pose.png']);
		expect(form.has('input_fidelity')).toBe(false);
	});
	it('resumes a completed request offline and rejects a changed batch pin or reference', async () => {
		const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sg-image-test-'));
		try {
			const calls = vi.fn(async (input: RequestInfo | URL) => {
				const url = String(input);
				const body = url.includes('/models/')
					? { id: 'gpt-image-2.6-sunburst' }
					: { data: [{ b64_json: reference.toString('base64') }], usage: { total_tokens: 123 } };
				return Response.json(body, { headers: { 'x-request-id': 'test-request' } });
			});
			vi.stubGlobal('fetch', calls);
			const job = await obtainImage(canonical, 'test', dir);
			expect(fs.readFileSync(path.join(job.dir, 'original.png'))).toEqual(reference);
			expect(
				JSON.parse(fs.readFileSync(path.join(job.dir, 'response.json'), 'utf8')),
			).toMatchObject({ requestId: 'test-request', usage: { total_tokens: 123 } });
			expect((await obtainImage(canonical, 'test', dir)).requestKey).toBe(job.requestKey);
			expect(
				calls.mock.calls.filter(([input]) => String(input).includes('api.openai.com/')),
			).toHaveLength(2);
			fs.writeFileSync(path.join(dir, 'test/batch.json'), JSON.stringify({ model: 'other' }));
			await expect(obtainImage(canonical, 'test', dir)).rejects.toThrow('Batch model');
			await expect(
				obtainImage(
					{
						...canonical,
						references: [{ file: 'viper-v1.png', role: 'identity', sha256: 'mismatch' }],
					},
					'other',
					dir,
				),
			).rejects.toThrow('reference changed');
			expect(
				calls.mock.calls.filter(([input]) => String(input).includes('api.openai.com/')),
			).toHaveLength(2);
		} finally {
			fs.rmSync(dir, { recursive: true, force: true });
		}
	});
	it('retains a failed attempt and never repeats an ambiguous paid call', async () => {
		const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sg-image-failure-'));
		const post = vi.fn(
			() => new Response('{}', { status: 503, headers: { 'x-request-id': 'test-failure' } }),
		);
		vi.stubGlobal('fetch', async (input: RequestInfo | URL) => {
			if (String(input).endsWith('/images/edits')) return post();
			return Response.json({ id: 'gpt-image-2.6-sunburst' });
		});
		try {
			await expect(obtainImage(canonical, 'interrupted', root)).rejects.toThrow('No retry');
			await expect(obtainImage(canonical, 'interrupted', root)).rejects.toThrow(
				'attempt already exists',
			);
			expect(post).toHaveBeenCalledTimes(1);
			const job = fs
				.readdirSync(path.join(root, 'interrupted'))
				.find((name) => name.startsWith('ship-viper-'));
			expect(
				JSON.parse(
					fs.readFileSync(path.join(root, 'interrupted', String(job), 'failure.json'), 'utf8'),
				),
			).toMatchObject({
				phase: 'image-request',
				status: 503,
				requestId: 'test-failure',
				usage: null,
			});
		} finally {
			fs.rmSync(root, { recursive: true, force: true });
		}
	});

	it('packs the approved ship with a common pivot and transparent gutters', async () => {
		const { geometry } = await packViper(reference);
		expect(geometry.frames.map((f) => f.rect)).toEqual([
			[0, 0, 64, 64],
			[64, 0, 64, 64],
			[128, 0, 64, 64],
		]);
		expect(geometry.frames.every((f) => f.origin[0] === 32 && f.origin[1] === 32)).toBe(true);
		expect(geometry.visibleColors).toBeLessThanOrEqual(16);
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
