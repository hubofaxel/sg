import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from '@playwright/test';
import sirv from 'sirv';

const project = 'sg';
const root = path.resolve(import.meta.dirname, '../../..');
const output = process.argv[2] ? path.resolve(process.argv[2]) : path.join(root, 'apps/web/build');

const base = `/${(process.env.BASE_PATH ?? '/sg').replace(/^\/+|\/+$/g, '')}`;
const prefix = base === '/' ? '' : base;
const logs = path.join(root, '.dev-logs');
fs.mkdirSync(logs, { recursive: true });
const log = path.join(
	logs,
	`runtime-${new Date().toISOString().replaceAll(':', '-')}-${randomUUID().slice(0, 8)}.jsonl`,
);
const start = performance.now();
let errors = 0;
function record(kind, details = {}, failure = false) {
	if (failure) errors++;
	const event = {
		time: new Date().toISOString(),
		elapsedMs: Math.round(performance.now() - start),
		project,
		kind,
		...details,
	};
	fs.appendFileSync(log, `${JSON.stringify(event)}\n`);
	if (failure) console.error(event);
}
console.log('Runtime receipt:', log);
const serve = sirv(output, { extensions: ['html'], dev: true });
const server = http.createServer((req, res) => {
	const url = new URL(req.url, 'http://localhost');
	if (url.pathname.startsWith(`${prefix}/`)) {
		req.url = url.pathname.slice(prefix.length) + url.search;
		serve(req, res, () => {
			res.writeHead(404).end();
		});
	} else res.writeHead(404).end();
});
let browser;
try {
	assert.ok(
		fs.existsSync(path.join(output, 'index.html')),
		`Missing static index.html in ${output}`,
	);
	server.listen(0, '127.0.0.1');
	await once(server, 'listening');
	const origin = `http://127.0.0.1:${server.address().port}`;
	const entry = origin + prefix;
	record('start', { base: prefix, origin });
	browser = await chromium.launch();
	const page = await browser.newPage({
		viewport: { width: 900, height: 700 },
		serviceWorkers: 'block',
	});
	page.setDefaultTimeout(15000);
	page.on('console', (msg) => {
		record(
			'console',
			{ level: msg.type(), message: msg.text(), location: msg.location() },
			msg.type() === 'error',
		);
	});
	page.on('pageerror', (err) =>
		record('pageerror', { message: err.message, stack: err.stack }, true),
	);
	page.on('requestfailed', (req) =>
		record('requestfailed', { url: req.url(), reason: req.failure()?.errorText }, true),
	);
	page.on('response', (res) => {
		if (res.status() >= 400) record('http-error', { url: res.url(), status: res.status() }, true);
		else if (res.request().isNavigationRequest())
			record('navigation', { url: res.url(), status: res.status() });
	});

	await page.goto(`${entry}/`);
	await page.getByRole('heading', { name: 'SHIP GAME', exact: true }).waitFor();
	await page.goto(`${entry}/settings`);
	await page.getByRole('heading', { name: 'SETTINGS', exact: true }).waitFor();
	const bootStart = performance.now();
	await page.goto(`${entry}/play`);
	const game = page.locator('[data-game-state="ready"],[data-game-state="error"]');
	await game.waitFor();
	assert.equal(await game.getAttribute('data-game-state'), 'ready', 'Phaser startup failed');
	const bootMs = Math.round(performance.now() - bootStart);
	await page.locator('canvas').waitFor();
	await page.keyboard.press('Space');
	await page.getByRole('button', { name: 'Pause game', exact: true }).click();
	await page.getByText('PAUSED', { exact: true }).waitFor();
	record('game-ready', { path: '/play', bootMs });

	await page.goto(`${entry}/play?engine=sim&replay=intercept`);
	await page.locator('[data-game-state="ready"] canvas').waitFor();
	await page.keyboard.press('Space');
	const result = page.locator('[data-replay-status]');
	await result.waitFor({ timeout: 30000 });
	assert.equal(
		await result.getAttribute('data-replay-status'),
		'passed',
		(await result.getAttribute('data-replay-error')) ?? 'Pilot replay failed',
	);
	const tick = Number(await result.getAttribute('data-replay-tick'));
	const stateHash = await result.getAttribute('data-replay-hash');
	assert.ok(Number.isSafeInteger(tick) && tick > 0);
	assert.match(stateHash ?? '', /^[0-9a-f]{16}$/);
	record('pilot-replay', { fixture: 'intercept', tick, stateHash });

	assert.equal(errors, 0, 'Runtime errors were recorded');
	record('result', { status: 'passed', errors });
	console.log(`${project} passed in ${Math.round(performance.now() - start)} ms`);
} catch (err) {
	record('result', { status: 'failed', errors, message: err.message });
	console.error(err);
	process.exitCode = 1;
} finally {
	await browser?.close();
	server.closeAllConnections();
	if (server.listening) await new Promise((resolve) => server.close(resolve));
}
