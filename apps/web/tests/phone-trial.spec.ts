import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

test.use({ hasTouch: true, viewport: { width: 667, height: 375 } });

test('the same phone can restart First Contact with the other field and matched settings', async ({
	page,
}) => {
	await page.goto('/play?engine=sim&runSeed=73');
	const canvas = page.locator('[data-game-state="ready"] canvas');
	await expect(canvas).toHaveAttribute('width', '800');
	await expect(canvas).toHaveAttribute('height', '600');
	await page.getByRole('button', { name: 'Trial controls', exact: true }).tap();
	await page.getByLabel('Field', { exact: true }).selectOption('portrait-trial');
	await page.getByLabel('Follow', { exact: true }).selectOption('capped');
	await page.getByLabel('Breach rule', { exact: true }).selectOption('meter');
	const gain = page.getByRole('slider', { name: 'Touch gain' });
	await expect(gain).toBeEnabled();
	await gain.press('ArrowRight');
	await expect(gain).toHaveValue('1.05');
	await page.getByRole('button', { name: 'Restart trial' }).tap();
	await expect(page).toHaveURL(/profile=portrait-trial/);
	await page.setViewportSize({ width: 375, height: 667 });
	await expect(canvas).toHaveAttribute('width', '600');
	await expect(canvas).toHaveAttribute('height', '800');
	await expect(page.getByText('Rotate your device')).toHaveCount(0);
	await page.getByRole('button', { name: 'Trial controls', exact: true }).tap();
	await expect(page.getByLabel('Field', { exact: true })).toHaveValue('portrait-trial');
	await expect(page.getByLabel('Follow', { exact: true })).toHaveValue('capped');
	await expect(page.getByLabel('Breach rule', { exact: true })).toHaveValue('meter');
	await expect(page.getByLabel('Run seed')).toHaveValue('73');
	await expect(gain).toHaveValue('1.05');
	await page.getByRole('button', { name: 'Hide trial controls' }).tap();
	await page.getByRole('button', { name: 'Pause game' }).tap();
	const resume = page.getByRole('button', { name: 'Resume game' }).last();
	await expect(resume).toHaveText('RESUME');
	await resume.tap();
	await page.getByRole('button', { name: 'Mute audio' }).tap();
	await expect(page.getByRole('button', { name: 'Unmute audio' })).toBeVisible();
});

test('a completed live trial exposes observer counts and a downloadable replay', async ({
	page,
}) => {
	await page.goto('/play?engine=sim&profile=portrait-trial&runSeed=0');
	await page.setViewportSize({ width: 375, height: 667 });
	const canvas = page.locator('[data-game-state="ready"] canvas');
	await expect(canvas).toBeVisible();
	await canvas.tap();
	await page.getByRole('button', { name: 'Trial controls', exact: true }).tap();
	const downloadLink = page.getByRole('link', { name: 'Download replay' });
	await expect(downloadLink).toBeVisible({ timeout: 20000 });
	await expect(page.locator('[data-trial-crossings]')).toHaveText('0');
	await expect(page.locator('[data-trial-regrips]')).toHaveText('0');
	await expect(page.locator('[data-trial-escapes]')).toHaveText('3');
	const downloading = page.waitForEvent('download');
	await downloadLink.click();
	const download = await downloading;
	expect(download.suggestedFilename()).toBe('first-contact-portrait-trial-0.jsonl');
	const path = await download.path();
	if (!path) throw new Error('Playwright download is missing its local path');
	const lines = (await readFile(path, 'utf8')).trim().split('\n');
	expect(JSON.parse(lines[0])).toMatchObject({
		format: 'sg-replay',
		fieldProfile: 'portrait-trial',
		runSeed: 0,
		breach: 'life',
		follow: 'uncapped',
	});
	const end = JSON.parse(lines.at(-1) ?? '');
	expect(end).toMatchObject({ end: true, outcome: 'game-over' });
	const verification = execFileSync(
		process.execPath,
		['--import', 'tsx', 'tools/sim/src/index.ts', 'replay', path],
		{
			cwd: fileURLToPath(new URL('../../../', import.meta.url)),
			encoding: 'utf8',
		},
	);
	expect(JSON.parse(verification)).toMatchObject({
		status: 'passed',
		tick: end.t,
		stateHash: end.h,
		outcome: end.outcome,
	});
	await page.getByRole('button', { name: 'Hide trial controls' }).tap();
	const result = page.getByRole('status').filter({ hasText: 'Flight over' });
	await expect(result).toContainText('Tap the field to fly again.');
	await expect(result).not.toContainText(/space|click/i);
	await canvas.tap();
	await expect(page.locator('[data-flight-lives]')).toHaveAttribute('data-flight-lives', '3');
});
