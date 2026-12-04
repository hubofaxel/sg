import { expect, test } from '@playwright/test';

test.use({ hasTouch: true });

for (const [profile, width, height] of [
	['landscape-baseline', 844, 390],
	['portrait-trial', 390, 844],
] as const) {
	test(`the live ${profile} fills the screen and keeps instruments outside the flight path`, async ({
		page,
	}) => {
		await page.setViewportSize({ width, height });
		await page.goto('/play?engine=sim');
		await expect(page.locator('main')).toHaveAttribute('data-profile', profile);
		const canvas = page.locator('[data-game-state="ready"] canvas');
		await canvas.tap();
		const hud = page.getByRole('region', { name: 'Flight instruments' });
		await expect(hud).toBeVisible();
		await expect(page.locator('.pilot-sky img')).toHaveJSProperty('complete', true);
		expect(
			await page
				.locator('.pilot-sky img')
				.evaluate((img) => (img as HTMLImageElement).naturalWidth),
		).toBeGreaterThan(0);
		expect(await page.locator('.pilot-sky').boundingBox()).toEqual({ x: 0, y: 0, width, height });
		const field = await canvas.boundingBox();
		if (!field) throw new Error('Missing active field');
		const expectedRatio = profile === 'portrait-trial' ? 600 / 800 : 800 / 600;
		expect(field.width / field.height).toBeCloseTo(expectedRatio, 2);
		for (const readout of ['score', 'wave', 'lives', 'breach']) {
			const rect = await hud.locator(`[data-flight-${readout}]`).boundingBox();
			if (!rect) throw new Error(`Missing ${readout} instrument`);
			expect(rect.x).toBeGreaterThanOrEqual(0);
			expect(rect.y).toBeGreaterThanOrEqual(0);
			expect(rect.x + rect.width).toBeLessThanOrEqual(width);
			expect(rect.y + rect.height).toBeLessThanOrEqual(height);
			const outsideField =
				rect.x + rect.width <= field.x ||
				rect.x >= field.x + field.width ||
				rect.y + rect.height <= field.y ||
				rect.y >= field.y + field.height;
			expect(outsideField, readout).toBe(true);
		}
	});
}
