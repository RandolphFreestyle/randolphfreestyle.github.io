import { expect, test } from '@playwright/test';

const expectedRelated: Array<{ page: string; targets: string[] }> = [
	{
		page: 'blog/roles-not-tools',
		targets: ['blog/backup-before-delete', 'blog/review-meeting-room', 'projects/b2b-website-rectification'],
	},
	{
		page: 'blog/backup-before-delete',
		targets: ['blog/roles-not-tools', 'projects/b2b-website-rectification'],
	},
	{
		page: 'blog/review-meeting-room',
		targets: ['blog/roles-not-tools', 'projects/pantry'],
	},
	{
		page: 'blog/unseen-noodles',
		targets: ['projects/pantry', 'blog/review-meeting-room'],
	},
	{
		page: 'projects/pantry',
		targets: ['blog/unseen-noodles', 'blog/review-meeting-room'],
	},
	{
		page: 'projects/b2b-website-rectification',
		targets: ['blog/roles-not-tools', 'blog/backup-before-delete'],
	},
	{
		page: 'projects/hok-analysis',
		targets: ['blog/review-meeting-room', 'blog/roles-not-tools'],
	},
];

const locales = [
	{ prefix: '', navName: 'Related', isZh: false },
	{ prefix: '/zh-hans', navName: '相关阅读', isZh: true },
] as const;

test.beforeEach(async ({ context }) => {
	// Keep results independent of the font CDN.
	await context.route((url) => url.hostname !== 'localhost', (route) => route.abort());
});

for (const { prefix, navName, isZh } of locales) {
	test(`related links match expected targets and order on ${prefix || '/'} pages and return 200`, async ({ page }) => {
		const checkedUrls = new Set<string>();

		for (const { page: pagePath, targets } of expectedRelated) {
			const url = `${prefix}/${pagePath}/`;
			await page.goto(url);

			const nav = page.getByRole('navigation', { name: navName });
			await expect(nav, `related nav on ${url}`).toBeVisible();

			const hrefs = await nav.locator('a').evaluateAll((links) => links.map((a) => a.getAttribute('href')));
			const expectedHrefs = targets.map((target) => `${prefix}/${target}/`);
			expect(hrefs, `related targets on ${url}`).toEqual(expectedHrefs);

			if (isZh) {
				for (const href of hrefs) {
					expect(href, `zh-hans link on ${url}`).toMatch(/^\/zh-hans\//);
				}
			}

			for (const href of hrefs) {
				if (!href || checkedUrls.has(href)) continue;
				const response = await page.request.get(href);
				expect(response.status(), `GET ${href}`).toBe(200);
				checkedUrls.add(href);
			}
		}
	});
}

test('Traditional Chinese page does not render related links', async ({ page }) => {
	await page.goto('/zh-hant/blog/roles-not-tools/');
	await expect(page.locator('nav.related')).toHaveCount(0);
	await expect(page.getByRole('navigation', { name: /Related|相关阅读|相關閱讀/ })).toHaveCount(0);
});

test('related links have at least 44px touch target height at 360px width', async ({ page }) => {
	await page.setViewportSize({ width: 360, height: 900 });

	for (const { prefix, navName } of locales) {
		for (const { page: pagePath } of expectedRelated) {
			const url = `${prefix}/${pagePath}/`;
			await page.goto(url);

			const nav = page.getByRole('navigation', { name: navName });
			await expect(nav, `related nav on ${url}`).toBeVisible();

			const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
			expect(overflow, `horizontal overflow at 360px on ${url}`).toBeLessThanOrEqual(0);

			const links = nav.locator('a');
			const count = await links.count();
			expect(count, `related link count on ${url}`).toBeGreaterThan(0);

			for (let i = 0; i < count; i++) {
				const link = links.nth(i);
				const box = await link.boundingBox();
				expect(box, `boundingBox for link ${i} on ${url}`).not.toBeNull();
				expect(box!.height, `touch height for link ${i} on ${url}`).toBeGreaterThanOrEqual(44);
			}
		}
	}
});
