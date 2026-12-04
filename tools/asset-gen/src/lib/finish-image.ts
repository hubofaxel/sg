import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import type { AssetCatalogEntry } from '../config/asset-catalog.js';
import { digest } from './image-job.js';

import { stageAsset } from './staging.js';

// Pixel coordinates use a top-left origin. Each target box is measured on the shipped
// master at alpha >= 128. The game places the center of the full 64px cell on the body.
export const viperFrames = [
	{ pose: 'bank-left', left: 10, top: 6, width: 40, height: 41 },
	{ pose: 'neutral', left: 10, top: 3, width: 44, height: 51 },
	{ pose: 'bank-right', left: 13, top: 7, width: 40, height: 41 },
];

function bounds(data: Buffer, width: number, height: number) {
	let left = width,
		top = height,
		right = -1,
		bottom = -1;
	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			if (data[(y * width + x) * 4 + 3] < 128) continue;
			left = Math.min(left, x);
			right = Math.max(right, x);
			top = Math.min(top, y);
			bottom = Math.max(bottom, y);
		}
	}
	if (right < left) throw new Error('Empty ship frame.');
	return { left, top, width: right - left + 1, height: bottom - top + 1 };
}

export async function packViper(input: Buffer) {
	const meta = await sharp(input).metadata();
	if (meta.format !== 'png' || !meta.hasAlpha || meta.width % 3 !== 0)
		throw new Error('Viper requires a three-column transparent PNG.');
	const cell = meta.width / 3;
	const measures = [];
	const overlays = [];
	for (const [i, target] of viperFrames.entries()) {
		const { data, info } = await sharp(input)
			.extract({ left: i * cell, top: 0, width: cell, height: meta.height })
			.toColourspace('srgb')
			.ensureAlpha()
			.raw()
			.toBuffer({ resolveWithObject: true });
		const crop = bounds(data, info.width, info.height);
		if (
			!crop.left ||
			!crop.top ||
			crop.left + crop.width === cell ||
			crop.top + crop.height === meta.height
		)
			throw new Error(`Foreground crosses the boundary of ${target.pose}`);
		const scale = Math.min(target.width / crop.width, target.height / crop.height);
		const width = Math.max(1, Math.round(crop.width * scale)),
			height = Math.max(1, Math.round(crop.height * scale));
		if (width < target.width * 0.65 || height < target.height * 0.65)
			throw new Error(`Unexpected silhouette proportions for ${target.pose}`);
		const pixels = await sharp(data, { raw: info })
			.extract(crop)
			.resize(width, height, { fit: 'fill', kernel: 'nearest' })
			.raw()
			.toBuffer();
		for (let j = 0; j < pixels.length; j += 4) {
			if (pixels[j + 3] < 128) pixels.fill(0, j, j + 4);
			else pixels[j + 3] = 255;
		}
		const left = target.left + Math.floor((target.width - width) / 2),
			top = target.top + Math.floor((target.height - height) / 2);
		const png = await sharp(pixels, { raw: { width, height, channels: 4 } })
			.png()
			.toBuffer();
		overlays.push({ input: png, left: i * 64 + left, top });
		measures.push({
			pose: target.pose,
			sourceCrop: { ...crop, left: crop.left + i * cell },
			rect: [i * 64, 0, 64, 64],
			origin: [32, 32],
			placed: { left, top, width, height },
		});
	}
	const buffer = await sharp({
		create: { width: 192, height: 64, channels: 4, background: '#00000000' },
	})
		.composite(overlays)
		.png({ palette: true, colours: 16, dither: 0 })
		.toBuffer();
	// Measure the decoded shipping bytes, including each gutter and the actual palette.
	const rgba = await sharp(buffer).ensureAlpha().raw().toBuffer();
	const colors = new Set<number>();
	for (let j = 0; j < rgba.length; j += 4) {
		const a = rgba[j + 3];
		if (a !== 0 && a !== 255) throw new Error('Unexpected partial alpha in packed Viper.');
		if (!a) continue;
		const x = (j / 4) % 64,
			y = Math.floor(j / 4 / 192);
		if (x === 0 || x === 63 || y === 0 || y === 63)
			throw new Error('Viper packing lost its transparent gutter.');
		colors.add(rgba.readUInt32BE(j));
	}
	if (colors.size > 16) throw new Error('Viper palette exceeds budget.');
	const frames = await Promise.all(
		measures.map(async (f, i) => {
			const pixels = await sharp(buffer)
				.extract({ left: 64 * i, top: 0, width: 64, height: 64 })
				.ensureAlpha()
				.raw()
				.toBuffer();
			return { ...f, visibleBounds: bounds(pixels, 64, 64), sha256: digest(pixels) };
		}),
	);
	if (new Set(frames.map((f) => f.sha256)).size !== 3)
		throw new Error('Expected three distinct Viper bank states.');
	return {
		buffer,
		geometry: {
			width: 192,
			height: 64,
			frames,
			visibleColors: colors.size,
			alpha: 'binary',
			margin: 0,
			spacing: 0,
		},
	};
}

export async function finishImageJob(
	entry: AssetCatalogEntry,
	job: { dir: string; buffer: Buffer; requestKey: string },
) {
	const input = await sharp(job.buffer).metadata();
	const expected = entry.inputSize ?? '1024x1024';
	if (
		`${input.width}x${input.height}` !== expected ||
		input.format !== (entry.outputFormat ?? 'png') ||
		((entry.background ?? 'transparent') === 'transparent' && !input.hasAlpha)
	)
		throw new Error(`Archived source does not match its requested image settings: ${job.dir}`);
	let buffer = job.buffer;
	let geometry: unknown = null;
	if (entry.key === 'ship-viper') {
		const packed = await packViper(buffer);
		buffer = packed.buffer;
		geometry = packed.geometry;
	} else if (entry.kind === 'sprite-sheet') {
		const frameCount = entry.frameCount ?? 1;
		const frameWidth = entry.frameWidth ?? 32;
		const frameHeight = entry.frameHeight ?? 32;
		if (entry.frameOrder === 'grid')
			throw new Error('Define the grid layout before finishing this sheet.');
		const horizontal = entry.frameOrder === 'horizontal';
		const width = frameWidth * (horizontal ? frameCount : 1);
		const height = frameHeight * (horizontal ? 1 : frameCount);
		const overlays = [];
		for (let i = 0; i < frameCount; i++) {
			const extent = horizontal ? input.width : input.height;
			const start = Math.round((extent * i) / frameCount);
			const end = Math.round((extent * (i + 1)) / frameCount);
			const source = {
				left: horizontal ? start : 0,
				top: horizontal ? 0 : start,
				width: horizontal ? end - start : input.width,
				height: horizontal ? input.height : end - start,
			};
			const frame = await sharp(job.buffer)
				.extract(source)
				.resize(frameWidth, frameHeight, {
					fit: 'contain',
					kernel: 'nearest',
					background: '#00000000',
				})
				.png()
				.toBuffer();
			overlays.push({
				input: frame,
				left: horizontal ? i * frameWidth : 0,
				top: horizontal ? 0 : i * frameHeight,
			});
		}
		buffer = await sharp({ create: { width, height, channels: 4, background: '#00000000' } })
			.composite(overlays)
			.png()
			.toBuffer();
		geometry = { frameWidth, frameHeight, frameCount, order: entry.frameOrder };
	}
	const dir = stageAsset(entry, buffer, path.basename(entry.outputPath), job);
	const output = await sharp(buffer).metadata();
	fs.writeFileSync(
		path.join(dir, 'finishing.json'),
		`${JSON.stringify(
			{
				requestKey: job.requestKey,
				source: {
					sha256: digest(job.buffer),
					width: input.width,
					height: input.height,
					alpha: input.hasAlpha,
					format: input.format,
				},
				runtime: { sha256: digest(buffer), width: output.width, height: output.height },
				geometry,
				sharp: sharp.versions.sharp,
				vips: sharp.versions.vips,
			},
			null,
			2,
		)}\n`,
	);
	return dir;
}
