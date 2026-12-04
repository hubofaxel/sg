import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { build } from 'vite';

let fixture: string;

test.beforeAll(async () => {
	const entry = fileURLToPath(
		new URL('../../../packages/game/tests/boss-encounter.fixture.ts', import.meta.url),
	);
	const output = await build({
		configFile: false,
		logLevel: 'error',
		build: { lib: { entry, formats: ['es'] }, write: false, minify: false },
	});
	const chunks = Array.isArray(output) ? output[0] : output;
	if (!('output' in chunks) || chunks.output[0]?.type !== 'chunk')
		throw new Error('Missing encounter fixture');
	fixture = chunks.output[0].code;
});

for (const [stage, name, speeds, minionScore, bossScore] of [
	[0, 'Iron Sentinel', [40, 52, 64], 10, 500],
	[1, 'Void Reaper', [60, 84, 108], 25, 1000],
] as const) {
	test(`${name} advances phases, fields minions and clears exactly once`, async ({ page }) => {
		await page.route('**/boss-fixture.html', (route) =>
			route.fulfill({
				contentType: 'text/html',
				body: '<!doctype html><title>Boss encounter</title>',
			}),
		);
		await page.route('**/boss-fixture.js', (route) =>
			route.fulfill({ contentType: 'text/javascript', body: fixture }),
		);
		await page.goto('/boss-fixture.html');
		const result = await page.evaluate(async (stageIndex) => {
			const fixtureUrl = '/boss-fixture.js';
			return (await import(fixtureUrl)).runBossEncounter(stageIndex);
		}, stage);
		expect(result).toEqual({
			phaseSpeeds: speeds,
			managers: 1,
			scores: [10, 10 + minionScore, 10 + minionScore + bossScore],
			clears: 1,
			bodyEnabledAtDefeat: false,
			firedWhileDying: false,
		});
	});
}
