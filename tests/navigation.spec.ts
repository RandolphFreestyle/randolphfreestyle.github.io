import { type BrowserContext, expect, test } from '@playwright/test';

const blockExternal = (context: BrowserContext) =>
	context.route((url) => url.hostname !== 'localhost', (route) => route.abort());

const redirectCases: Array<{
	locale: string;
	saved?: 'en' | 'zh-hans' | 'zh-hant';
	open: string;
	expected: string;
}> = [
	{ locale: 'zh-TW', open: '/', expected: '/zh-hans/' },
	{ locale: 'zh-TW', open: '/blog/roles-not-tools/', expected: '/zh-hant/blog/roles-not-tools/' },
	{ locale: 'en-US', saved: 'zh-hant', open: '/projects/', expected: '/zh-hans/projects/' },
	{ locale: 'zh-TW', saved: 'en', open: '/', expected: '/' },
	{ locale: 'zh-CN', open: '/', expected: '/zh-hans/' },
	{ locale: 'en-US', open: '/', expected: '/' },
	{ locale: 'zh-TW', open: '/?a=1#x', expected: '/zh-hans/?a=1#x' },
];

for (const { locale, saved, open, expected } of redirectCases) {
	test(`LocaleRedirect: ${locale} (saved: ${saved ?? 'none'}) opening ${open} -> ${expected}`, async ({ browser }) => {
		const context = await browser.newContext({ locale });
		await blockExternal(context);
		if (saved) {
			await context.addInitScript((value) => {
				localStorage.setItem('preferred-locale', value);
			}, saved);
		}
		const page = await context.newPage();
		await page.goto(`http://localhost:4321${open}`);
		await expect(page).toHaveURL(`http://localhost:4321${expected}`);
		await expect(page.locator('html')).not.toHaveCSS('visibility', 'hidden');
		await context.close();
	});
}

test('skip link is first focusable element in each language and moves focus to main on Enter', async ({ context, page }) => {
	await blockExternal(context);
	const cases = [
		{ path: '/', skip: 'Skip to content', nav: 'Main', langNav: 'Language' },
		{ path: '/zh-hans/', skip: '跳到正文', nav: '主导航', langNav: '语言' },
		{ path: '/zh-hant/blog/roles-not-tools/', skip: '跳到內文', nav: '主導覽', langNav: '語言' },
		{ path: '/404.html', skip: 'Skip to content', nav: 'Main', langNav: null },
	];

	for (const { path, skip, nav, langNav } of cases) {
		await page.goto(path);
		await expect(page.locator('header nav').first()).toHaveAttribute('aria-label', nav);
		if (langNav) {
			await expect(page.locator('nav.lang-switcher')).toHaveAttribute('aria-label', langNav);
		}

		await page.keyboard.press('Tab');
		const skipLink = page.locator('a.skip-link');
		await expect(skipLink).toBeFocused();
		await expect(skipLink).toHaveText(skip);
		const box = await skipLink.boundingBox();
		expect(box).not.toBeNull();
		expect(box!.width).toBeGreaterThan(20);
		expect(box!.height).toBeGreaterThan(16);

		await page.keyboard.press('Enter');
		await expect(page.locator('main')).toBeFocused();
	}
});

test('Chinese table headers on hok-analysis stay within 2 lines at 360px and 390px', async ({ context, page }) => {
	await blockExternal(context);
	await page.goto('/zh-hans/projects/hok-analysis/');

	for (const width of [360, 390]) {
		await page.setViewportSize({ width, height: 900 });
		const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
		expect(overflow, `page horizontal overflow at ${width}px`).toBeLessThanOrEqual(0);

		const headers = await page.evaluate(() => {
			return Array.from(document.querySelectorAll('.prose th'))
				.filter((th) => th.textContent?.trim())
				.map((th) => {
					const range = document.createRange();
					range.selectNodeContents(th);
					const lines = new Set(
						Array.from(range.getClientRects())
							.filter((r) => r.width > 0 && r.height > 0)
							.map((r) => Math.round(r.top / 4)),
					);
					return { text: th.textContent!.trim(), lines: lines.size };
				});
		});

		expect(headers.length).toBeGreaterThan(0);
		for (const header of headers) {
			expect(header.lines, `header "${header.text}" at ${width}px`).toBeLessThanOrEqual(2);
		}
	}
});
