import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const [gameUrl, outDir, candidate] = process.argv.slice(2);
if (!gameUrl || !outDir)
	throw new Error('Usage: review-viper <local Vite play URL> <output directory> [staged PNG]');
fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();
try {
	const page = await browser.newPage({
		viewport: { width: 900, height: 700 },
		serviceWorkers: 'block',
	});
	const errors = [];
	page.on('pageerror', (e) => errors.push(String(e)));
	const asset = candidate;
	let loads = 0;
	if (asset)
		await page.route('**/sprites/ships/ship-viper.png', async (route) => {
			loads++;
			await route.fulfill({ path: path.resolve(asset), contentType: 'image/png' });
		});
	const ready = page.waitForEvent('console', (m) => m.text().includes('game ready'));
	await page.goto(gameUrl);
	await ready;
	const url = await page.evaluate(() =>
		performance
			.getEntriesByType('resource')
			.map((e) => e.name)
			.find((u) => u.includes('/scenes/GameScene.ts')),
	);
	assert.ok(
		url,
		'Start the Vite development server so the loaded GameScene module can be inspected.',
	);
	// Capture the live scene on creation, then immediately restore its original method.
	await page.evaluate(async (url) => {
		const { GameScene } = await import(url);
		const create = GameScene.prototype.create;
		GameScene.prototype.create = function (...args) {
			GameScene.prototype.create = create;
			const result = create.apply(this, args);
			window.reviewScene = this;
			return result;
		};
	}, url);
	await page.keyboard.press('Space');
	await page.waitForFunction(() => window.reviewScene?.player?.body);
	await page.waitForFunction(() => window.reviewScene.cameras.main.fadeEffect.isRunning === false);
	const states = [];
	for (const [label, key, frame] of [
		['neutral', null, 1],
		['left', 'ArrowLeft', 0],
		['right', 'ArrowRight', 2],
	]) {
		if (key) await page.keyboard.down(key);
		await page.waitForFunction((n) => Number(window.reviewScene.player.frame.name) === n, frame);
		const state = await page.evaluate(() => {
			const s = window.reviewScene,
				p = s.player,
				f = p.frame,
				b = p.body;
			return {
				scene: s.sys.settings.key,
				texture: p.texture.key,
				frame: Number(f.name),
				rect: [f.cutX, f.cutY, f.cutWidth, f.cutHeight],
				origin: [p.displayOriginX, p.displayOriginY],
				body: [b.width, b.height],
				offset: [b.offset.x, b.offset.y],
				playerX: p.x,
				velocityX: b.velocity.x,
				viewport: [s.scale.width, s.scale.height],
			};
		});
		assert.equal(state.texture, 'ship-viper');
		assert.deepEqual(state.rect, [64 * frame, 0, 64, 64]);
		assert.deepEqual(state.origin, [32, 32]);
		assert.deepEqual(state.body, [24, 24]);
		assert.deepEqual(state.offset, [20, 20]);
		await page.screenshot({ path: path.join(outDir, `${label}.png`) });
		states.push(state);
		if (key) {
			await page.keyboard.up(key);
			await page.waitForFunction(() => Number(window.reviewScene.player.frame.name) === 1);
		}
	}
	if (asset) assert.equal(loads, 1);
	assert.deepEqual(errors, []);
	fs.writeFileSync(
		path.join(outDir, 'engine.json'),
		`${JSON.stringify(
			{ source: asset ? 'staging override' : 'runtime path', errors, states },
			null,
			2,
		)}\n`,
	);
	console.log(states);
} finally {
	await browser.close();
}
