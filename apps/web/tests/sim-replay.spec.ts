import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

for (const [name, file] of [
	['idle', 'first-contact'],
	['intercept', 'intercept'],
	['sweep', 'sweep'],
] as const) {
	test(`First Contact replays the Node ${name} trace`, async ({ page }) => {
		test.setTimeout(90000);
		const text = readFileSync(
			new URL(`../../../packages/sim/golden/${file}.jsonl`, import.meta.url),
			'utf8',
		);
		const end = JSON.parse(text.trimEnd().split('\n').at(-1) ?? '');
		await page.goto(`/play?engine=sim&replay=${name}`);
		await expect(page.locator('[data-game-state="ready"] canvas')).toBeVisible();
		await page.keyboard.press('Space');
		const result = page.locator('[data-replay-status]');
		await expect(result).toHaveAttribute('data-replay-status', /^(passed|failed)$/, {
			timeout: 65000,
		});
		expect(await result.getAttribute('data-replay-error')).toBeFalsy();
		await expect(result).toHaveAttribute('data-replay-status', 'passed');
		await expect(result).toHaveAttribute('data-replay-tick', String(end.t));
		await expect(result).toHaveAttribute('data-replay-hash', end.h);
		if (name === 'idle') {
			await expect(page.getByText('Click or press Space to watch again.')).toBeVisible();
			await page.keyboard.press('Space');
			await expect(page.locator('[data-flight-lives]')).toHaveAttribute('data-flight-lives', '3');
		}
	});
}
