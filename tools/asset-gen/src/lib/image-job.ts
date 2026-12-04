import { createHash, randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import OpenAI from 'openai';
import {
	type AssetCatalogEntry,
	getCatalogEntry,
	imageModel,
	modelReview,
} from '../config/asset-catalog.js';
import { ASSETS_ROOT } from './manifest-builder.js';
import { imageClient, imagePrompt, imageSettings, requestImage } from './openai-client.js';

const packageRoot = path.resolve(import.meta.dirname, '../..');
export const digest = (bytes: Buffer | string) => createHash('sha256').update(bytes).digest('hex');

function writeJson(file: string, record: unknown) {
	const tmp = `${file}.${randomUUID()}.tmp`;
	fs.writeFileSync(tmp, `${JSON.stringify(record, null, 2)}\n`, { flag: 'wx' });
	fs.renameSync(tmp, file);
}

function jobReferences(entry: AssetCatalogEntry) {
	if (entry.sourceMode !== 'openai-edit') return [];
	const refs = (entry.references ?? []).map((ref) => {
		const bytes = fs.readFileSync(path.join(packageRoot, 'references', ref.file));
		if (digest(bytes) !== ref.sha256) throw new Error(`Approved reference changed: ${ref.file}`);
		return { ...ref, bytes };
	});
	if (!refs.length && entry.parentKey) {
		const parent = getCatalogEntry(entry.parentKey);
		if (!parent) throw new Error(`Unknown parent ${entry.parentKey}`);
		const bytes = fs.readFileSync(path.join(ASSETS_ROOT, parent.outputPath));
		refs.push({
			file: path.basename(parent.outputPath),
			role: `Promoted parent ${parent.key}`,
			sha256: digest(bytes),
			bytes,
		});
	}
	if (!refs.length || refs.length > 16)
		throw new Error('An edit needs 1–16 approved reference images.');
	return refs;
}

function readOriginal(dir: string, filename: string, requestKey: string) {
	const receipt = path.join(dir, 'response.json');
	if (!fs.existsSync(receipt))
		throw new Error(
			`An attempt already exists. Inspect its record before authorizing another request: ${dir}`,
		);
	const buffer = fs.readFileSync(path.join(dir, filename));
	if (digest(buffer) !== JSON.parse(fs.readFileSync(receipt, 'utf8')).sha256)
		throw new Error('Archived original failed its hash check.');
	return { dir, buffer, requestKey };
}

export async function obtainImage(
	entry: AssetCatalogEntry,
	batch: string,
	root = path.join(packageRoot, '.work/batches'),
	productionRoot = path.join(packageRoot, 'production'),
) {
	if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(batch)) throw new Error('Invalid batch name.');
	const batchDir = path.join(root, batch);
	fs.mkdirSync(batchDir, { recursive: true });
	const batchFile = path.join(batchDir, 'batch.json');
	// Publish a complete immutable record even if two processes start together.
	const temp = path.join(batchDir, `${randomUUID()}.tmp`);
	writeJson(temp, { batch, model: imageModel, modelReview });
	try {
		fs.linkSync(temp, batchFile);
	} catch (err) {
		if ((err as NodeJS.ErrnoException).code !== 'EEXIST') throw err;
	} finally {
		fs.unlinkSync(temp);
	}
	if (JSON.parse(fs.readFileSync(batchFile, 'utf8')).model !== imageModel)
		throw new Error('Batch model differs from the project pin. Select a new batch.');
	const refs = jobReferences(entry);
	const settings = imageSettings(entry);
	const prompt = imagePrompt(
		entry,
		refs.map((r) => r.role),
	);
	const endpoint = refs.length ? '/v1/images/edits' : '/v1/images/generations';
	const request = {
		asset: entry.key,
		endpoint,
		settings,
		prompt,
		references: refs.map(({ file, role, sha256 }) => ({ file, role, sha256 })),
	};
	const requestKey = digest(JSON.stringify(request));
	const folder = `${entry.key}-${requestKey}`;
	const dir = path.join(batchDir, folder);
	const originalName = `original.${settings.output_format}`;
	const original = path.join(dir, originalName);
	const receipt = path.join(dir, 'response.json');
	const publishedBatch = path.join(productionRoot, batch);
	if (fs.existsSync(publishedBatch)) {
		const archivedPin = JSON.parse(
			fs.readFileSync(path.join(publishedBatch, 'batch.json'), 'utf8'),
		);
		if (archivedPin.model !== settings.model)
			throw new Error('Batch model differs from the accepted batch.');
		const archived = fs.readdirSync(publishedBatch).find((name) => name.startsWith(`${folder}-`));
		if (archived)
			return readOriginal(path.join(publishedBatch, archived), originalName, requestKey);
	}
	try {
		fs.mkdirSync(dir);
	} catch (err) {
		if ((err as NodeJS.ErrnoException).code !== 'EEXIST') throw err;
		return readOriginal(dir, originalName, requestKey);
	}
	writeJson(path.join(dir, 'request.json'), {
		batch,
		requestKey,
		startedAt: new Date().toISOString(),
		...request,
	});
	for (const [i, ref] of refs.entries()) {
		fs.writeFileSync(path.join(dir, `input-${i + 1}.png`), ref.bytes, { flag: 'wx' });
	}
	let phase = 'model-visibility';
	try {
		const client = imageClient();
		const visible = await client.models.retrieve(settings.model);
		if (visible.id !== settings.model) throw new Error('Model visibility mismatch.');
		phase = 'image-request';
		const result = await requestImage(client, settings, prompt, refs);
		fs.writeFileSync(original, result.buffer, { flag: 'wx' });
		writeJson(receipt, {
			...result.response,
			finishedAt: new Date().toISOString(),
			sha256: digest(result.buffer),
			bytes: result.buffer.length,
			chargeUSD: null,
		});
		return { dir, buffer: result.buffer, requestKey };
	} catch (err) {
		const api = err instanceof OpenAI.APIError ? err : undefined;
		writeJson(path.join(dir, 'failure.json'), {
			phase,
			status: api?.status ?? null,
			requestId: api?.requestID ?? null,
			usage: null,
			finishedAt: new Date().toISOString(),
		});
		throw new Error(
			phase +
				' failed; see ' +
				dir +
				' (HTTP ' +
				(api?.status ?? 'unknown') +
				'). No retry issued.',
		);
	}
}
