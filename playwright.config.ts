import { defineConfig } from '@playwright/test';

// Runs against the built site: `npm run build && npm test`. Uses the installed Chrome, so nothing is downloaded.
export default defineConfig({
	testDir: 'tests',
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	reporter: 'list',
	use: { baseURL: 'http://localhost:4321', channel: 'chrome', locale: 'en-US' },
	webServer: {
		// Without --ignore-lock Astro detaches when an AI agent starts it, and Playwright sees an early exit.
		command: 'npm run preview -- --port 4321 --ignore-lock',
		url: 'http://localhost:4321',
		reuseExistingServer: !process.env.CI,
	},
});
