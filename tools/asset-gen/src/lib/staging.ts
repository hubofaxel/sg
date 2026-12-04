// ---------------------------------------------------------------------------
// Staging — write generated assets to .work/staging/ for review before promotion
// ---------------------------------------------------------------------------

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
	type AssetCatalogEntry,
	imageModel,
	musicModel,
	soundEffectModel,
} from '../config/asset-catalog.js';

const WORK_ROOT = path.resolve(import.meta.dirname, '../../.work');
const STAGING_ROOT = path.join(WORK_ROOT, 'staging');

export interface StagingMetadata {
	key: string;
	promptTemplateId: string | undefined;
	sourceMode: string;
	model: string | undefined;
	quality: string | undefined;
	inputSize: string | undefined;
	background: string | undefined;
	audioDuration: number | undefined;
	musicLengthMs: number | undefined;
	filename: string;
	sha256: string;
	bytes: number;
	createdAt: string;
	accepted: boolean;
	reviewerNote: string;
	imageJob?: { path: string; requestKey: string };
}

export interface StagingCandidate {
	key: string;
	timestamp: string;
	dir: string;
	metadata: StagingMetadata;
	filePath: string;
}

/** Write a generated asset to staging with metadata. Returns the staging directory. */
export function stageAsset(
	entry: AssetCatalogEntry,
	buffer: Buffer,
	filename: string,
	job?: { dir: string; requestKey: string },
): string {
	const timestamp = `${new Date().toISOString().replace(/[:.]/g, '-')}-${crypto.randomUUID().slice(0, 8)}`;
	const dir = path.join(STAGING_ROOT, entry.key, timestamp);
	fs.mkdirSync(path.dirname(dir), { recursive: true });
	fs.mkdirSync(dir);

	const filePath = path.join(dir, filename);
	fs.writeFileSync(filePath, buffer);

	const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');

	const metadata: StagingMetadata = {
		key: entry.key,
		imageJob: job ? { path: path.relative(dir, job.dir), requestKey: job.requestKey } : undefined,
		promptTemplateId: entry.promptId,
		sourceMode: entry.sourceMode,
		model:
			entry.sourceMode === 'elevenlabs-music'
				? musicModel
				: entry.sourceMode === 'elevenlabs-sfx'
					? soundEffectModel
					: imageModel,
		quality: entry.quality,
		inputSize: entry.inputSize,
		background: entry.background,
		audioDuration: entry.audioDuration,
		musicLengthMs: entry.musicLengthMs,
		filename,
		sha256,
		bytes: buffer.length,
		createdAt: new Date().toISOString(),
		accepted: false,
		reviewerNote: '',
	};

	fs.writeFileSync(path.join(dir, 'metadata.json'), `${JSON.stringify(metadata, null, '\t')}\n`);

	return dir;
}

/** List all staging candidates, optionally filtered by key. */
export function listStagingCandidates(filterKey?: string): StagingCandidate[] {
	if (!fs.existsSync(STAGING_ROOT)) return [];

	const candidates: StagingCandidate[] = [];
	const keyDirs = fs.readdirSync(STAGING_ROOT);

	for (const key of keyDirs) {
		if (filterKey && key !== filterKey) continue;

		const keyDir = path.join(STAGING_ROOT, key);
		if (!fs.statSync(keyDir).isDirectory()) continue;

		const timestamps = fs.readdirSync(keyDir).sort();
		for (const ts of timestamps) {
			const dir = path.join(keyDir, ts);
			if (!fs.statSync(dir).isDirectory()) continue;

			const metaPath = path.join(dir, 'metadata.json');
			if (!fs.existsSync(metaPath)) continue;

			const metadata: StagingMetadata = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
			const filePath = path.join(dir, metadata.filename);

			candidates.push({ key, timestamp: ts, dir, metadata, filePath });
		}
	}

	return candidates;
}

function archiveImage(candidate: StagingCandidate) {
	const job = candidate.metadata.imageJob;
	if (!job) return;
	const source = path.resolve(candidate.dir, job.path);
	const request = JSON.parse(fs.readFileSync(path.join(source, 'request.json'), 'utf8'));
	const response = JSON.parse(fs.readFileSync(path.join(source, 'response.json'), 'utf8'));
	const finishing = JSON.parse(fs.readFileSync(path.join(candidate.dir, 'finishing.json'), 'utf8'));
	const hash = (data: Buffer) => crypto.createHash('sha256').update(data).digest('hex');
	const originalName = `original.${request.settings.output_format}`;
	const original = fs.readFileSync(path.join(source, originalName));
	if (
		request.requestKey !== job.requestKey ||
		request.asset !== candidate.key ||
		finishing.requestKey !== job.requestKey ||
		hash(original) !== response.sha256 ||
		finishing.source.sha256 !== response.sha256 ||
		finishing.runtime.sha256 !== candidate.metadata.sha256
	)
		throw new Error('Image provenance mismatch.');
	const root = path.resolve(WORK_ROOT, '../production', request.batch);
	const dest = path.join(
		root,
		`${candidate.key}-${job.requestKey}-${candidate.metadata.sha256.slice(0, 12)}`,
	);
	fs.mkdirSync(root, { recursive: true });
	const sourcePin = path.join(source, '../batch.json');
	const pin = path.join(root, 'batch.json');
	if (!fs.existsSync(pin)) {
		try {
			fs.copyFileSync(sourcePin, pin, fs.constants.COPYFILE_EXCL);
		} catch (err) {
			if ((err as NodeJS.ErrnoException).code !== 'EEXIST') throw err;
		}
	}
	if (JSON.parse(fs.readFileSync(pin, 'utf8')).model !== request.settings.model)
		throw new Error('Archived batch pin differs from this request.');
	const files = new Map<string, Buffer>([[originalName, original]]);
	for (const file of ['request.json', 'response.json'])
		files.set(file, fs.readFileSync(path.join(source, file)));

	files.set('finishing.json', fs.readFileSync(path.join(candidate.dir, 'finishing.json')));
	for (const [i, ref] of request.references.entries()) {
		const name = `input-${i + 1}.png`;
		const bytes = fs.readFileSync(path.join(source, name));
		if (hash(bytes) !== ref.sha256) throw new Error('Archived reference hash mismatch.');
		files.set(name, bytes);
	}
	if (fs.existsSync(dest)) {
		for (const [file, bytes] of files)
			if (!bytes.equals(fs.readFileSync(path.join(dest, file))))
				throw new Error('Existing production archive differs.');
		return;
	}
	const tmp = fs.mkdtempSync(path.join(root, '.pending-'));
	try {
		for (const [name, bytes] of files)
			fs.writeFileSync(path.join(tmp, name), bytes, { flag: 'wx' });
		fs.renameSync(tmp, dest);
	} finally {
		fs.rmSync(tmp, { recursive: true, force: true });
	}
}

export function acceptCandidate(candidate: StagingCandidate, runtimePath: string): void {
	const bytes = fs.readFileSync(candidate.filePath);
	if (crypto.createHash('sha256').update(bytes).digest('hex') !== candidate.metadata.sha256)
		throw new Error('Staged bytes differ from review metadata.');
	archiveImage(candidate);
	fs.mkdirSync(path.dirname(runtimePath), { recursive: true });
	const temp = `${runtimePath}.${crypto.randomUUID()}.tmp`;
	fs.writeFileSync(temp, bytes, { flag: 'wx' });
	fs.renameSync(temp, runtimePath);
	candidate.metadata.accepted = true;
	candidate.metadata.reviewerNote = `Promoted to ${candidate.key}`;
	const meta = path.join(candidate.dir, 'metadata.json');
	const recording = `${meta}.${crypto.randomUUID()}.tmp`;
	fs.writeFileSync(recording, `${JSON.stringify(candidate.metadata, null, '\t')}\n`);
	fs.renameSync(recording, meta);
}

export { STAGING_ROOT };
