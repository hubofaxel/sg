import { defineConfig } from '@playwright/test';

export default defineConfig({
	testDir: 'tests',
	webServer: {
		command:
			process.env.SG_PREBUILT === '1' ? 'pnpm run preview' : 'pnpm run build && pnpm run preview',
		url: 'http://127.0.0.1:4173/',
		stdout: 'pipe',
		stderr: 'pipe',
		reuseExistingServer: false,
	},
	use: {
		baseURL: 'http://127.0.0.1:4173',
		trace: 'retain-on-failure',
		screenshot: 'only-on-failure',
	},
	projects: [
		{ name: 'chromium', use: { browserName: 'chromium' } },
		{
			name: 'webkit',
			testMatch: ['**/sim-replay.spec.ts', '**/pilot-fit.spec.ts', '**/pilot-grip.spec.ts'],
			use: { browserName: 'webkit' },
		},
	],
});
