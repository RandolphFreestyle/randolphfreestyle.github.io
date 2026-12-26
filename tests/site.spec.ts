import { readdirSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const pages = readdirSync('dist', { recursive: true, encoding: 'utf8' })
	.filter((file) => file.endsWith('.html'))
	.map((file) => '/' + file.replaceAll('\\', '/').replace(/(^|\/)index\.html$/, '$1'));

test.beforeEach(async ({ context }) => {
	// Keep results independent of the font CDN.
	await context.route((url) => url.hostname !== 'localhost', (route) => route.abort());
});

for (const path of pages) {
	test(path, async ({ page }) => {
		const errors: string[] = [];
		page.on('pageerror', (error) => errors.push(error.message));
		await page.goto(path);
		for (const width of [360, 390, 768, 1280]) {
			await page.setViewportSize({ width, height: 900 });
			const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
			expect.soft(overflow, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(0);
			const { violations } = await new AxeBuilder({ page }).analyze();
			expect.soft(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.html).join(' ')}`),
				`accessibility at ${width}px`).toEqual([]);
		}
		expect(errors).toEqual([]);
	});
}

test('an unknown address shows the site’s own 404 page in both languages', async ({ page }) => {
	const response = await page.goto('/no-such-page/');
	expect(response?.status()).toBe(404);
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');
	await expect(page.getByText('这个网址没有对应的页面')).toBeVisible();
	const main = page.getByRole('main');
	await expect(main.locator('a[href="/"]')).toBeVisible();
	await expect(main.locator('a[href="/zh-hans/"]')).toBeVisible();
});

for (const prefix of ['', '/zh-hans']) {
	test(`${prefix}/ always lists Roles, Not Tools, once, next to the newest posts`, async ({ page }) => {
		await page.goto(`${prefix}/`);
		const posts = page.getByRole('main').locator(`h3 a[href^="${prefix}/blog/"]`);
		const listed = await posts.evaluateAll((links) => links.map((link) => link.getAttribute('href')));
		expect(listed.filter((href) => href === `${prefix}/blog/roles-not-tools/`)).toHaveLength(1);
		await page.goto(`${prefix}/blog/`);
		const newest = await page.getByRole('main').locator('h2 a').first().getAttribute('href');
		expect(listed[0]).toBe(newest);
	});
}
