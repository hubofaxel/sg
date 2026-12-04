import OpenAI, { toFile } from 'openai';
import { type AssetCatalogEntry, imageModel } from '../config/asset-catalog.js';
import { buildPrompt } from '../config/prompt-templates.js';

export function imageSettings(entry: AssetCatalogEntry) {
	return {
		model: imageModel,
		n: 1,
		size: entry.inputSize ?? '1024x1024',
		quality: entry.quality ?? 'medium',
		complexity: entry.complexity ?? 'medium',
		background: entry.background ?? 'transparent',
		output_format: entry.outputFormat ?? 'png',
	};
}

export function imagePrompt(entry: AssetCatalogEntry, roles: string[]) {
	return [buildPrompt(entry), ...roles.map((role, i) => `Image ${i + 1}: ${role}`), entry.editBrief]
		.filter(Boolean)
		.join('\n\n');
}

export function imageClient() {
	if (!process.env.OPENAI_API_KEY) throw new Error('Supply OPENAI_API_KEY through op run.');
	return new OpenAI({ apiKey: process.env.OPENAI_API_KEY, maxRetries: 0 });
}

export async function requestImage(
	client: OpenAI,
	settings: ReturnType<typeof imageSettings>,
	prompt: string,
	references: { file: string; bytes: Buffer }[],
) {
	const params = { ...settings, prompt };
	const call = references.length
		? client.images.edit({
				...params,
				image: await Promise.all(
					references.map((r) => toFile(r.bytes, r.file, { type: 'image/png' })),
				),
			})
		: client.images.generate(params);
	const { data, request_id } = await call.withResponse();
	const encoded = data.data?.[0]?.b64_json;
	if (!encoded) throw new Error(`Image response has no image bytes. Inspect request ${request_id}`);
	return {
		buffer: Buffer.from(encoded, 'base64'),
		response: {
			requestId: request_id,
			created: data.created,
			usage: data.usage ?? null,
			backendVersion: null,
			size: data.size ?? null,
			quality: data.quality ?? null,
			background: data.background ?? null,
			outputFormat: data.output_format ?? null,
		},
	};
}
