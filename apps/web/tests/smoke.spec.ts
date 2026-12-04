import { expect, test } from '@playwright/test';

test.describe('home page', () => {
	test('loads at root URL', async ({ page }) => {
		await page.goto('/');
		await expect(page).toHaveTitle(/.*/);
		expect(page.url()).toContain('/');
	});

	test('renders SHIP GAME heading', async ({ page }) => {
		await page.goto('/');
		await expect(page.locator('h1')).toHaveText('SHIP GAME');
	});

	test('has navigation links', async ({ page }) => {
		await page.goto('/');
		await expect(page.locator('a[href="/play"]')).toBeVisible();
		await expect(page.locator('a[href="/settings"]')).toBeVisible();
	});
});

test.describe('play page', () => {
	test('navigates to /play', async ({ page }) => {
		await page.goto('/play');
		expect(page.url()).toContain('/play');
	});

	test('has correct page title', async ({ page }) => {
		await page.goto('/play');
		await expect(page).toHaveTitle('Play — Ship Game');
	});

	test('finishes loading the game and its assets', async ({ page }) => {
		await page.goto('/play');
		await expect(page.locator('[data-game-state="ready"] canvas')).toBeVisible();
	});

	test('exposes fatal preload errors to players and diagnostics', async ({ page }) => {
		await page.route('**/assets/asset-manifest.json', (route) => route.fulfill({ json: {} }));
		const error = page.waitForEvent(
			'console',
			(message) =>
				message.type() === 'error' && message.text().includes('Asset manifest validation failed'),
		);
		await Promise.all([page.goto('/play'), error]);
		await expect(page.locator('[data-game-state="error"]')).toBeAttached();
		await expect(page.getByRole('alert')).toContainText('Ship Game couldn’t load');
	});
});

test.describe('settings page', () => {
	test('navigates to /settings', async ({ page }) => {
		await page.goto('/settings');
		await expect(page.locator('h1')).toHaveText('SETTINGS');
	});

	test('has volume controls', async ({ page }) => {
		await page.goto('/settings');
		await expect(page.locator('input[type="range"]').first()).toBeVisible();
	});
});
