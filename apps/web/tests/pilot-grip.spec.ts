import { expect, test } from '@playwright/test';

test.use({ hasTouch: true, viewport: { width: 844, height: 390 } });

test('both landscape gutters accept a grip and trial buttons do not count as grips', async ({
	page,
}) => {
	await page.goto('/play?engine=sim&profile=landscape-baseline');
	const canvas = page.locator('[data-game-state="ready"] canvas');
	await canvas.tap();
	const controls = page.getByRole('button', { name: 'Trial controls', exact: true });
	await controls.tap();
	await expect(page.locator('[data-trial-regrips]')).toHaveText('0');
	await page.getByRole('button', { name: 'Hide trial controls' }).tap();
	const field = await canvas.boundingBox();
	if (!field || field.x <= 0) throw new Error('Expected a centered field with landscape gutters');
	const y = field.y + field.height / 2;
	const left = field.x / 2;
	const viewport = page.viewportSize();
	if (!viewport) throw new Error('Expected the phone viewport');
	const right = (field.x + field.width + viewport.width) / 2;
	await page.touchscreen.tap(left, y);
	await page.touchscreen.tap(right, y);
	await controls.tap();
	await expect(page.locator('[data-trial-regrips]')).toHaveText('1');
});

test('shared trial link opens in portrait and keeps the chosen field through rotation', async ({
	page,
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/play?engine=sim&runSeed=42');
	const canvas = page.locator('[data-game-state="ready"] canvas');
	await expect(canvas).toHaveAttribute('width', '600');
	await expect(canvas).toHaveAttribute('height', '800');
	await canvas.tap();
	await page.getByRole('button', { name: 'Trial controls', exact: true }).tap();
	await expect(page.locator('[data-trial-regrips]')).toHaveText('0');
	await page.setViewportSize({ width: 844, height: 390 });
	await expect(canvas).toHaveAttribute('width', '600');
	await expect(canvas).toHaveAttribute('height', '800');
	await expect(page.getByLabel('Field', { exact: true })).toHaveValue('portrait-trial');
});
