import AxeBuilder from '@axe-core/playwright';
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

const LIGHT_BG = 'rgb(250, 248, 243)';
const DARK_BG = 'rgb(22, 22, 22)';
const LIGHT_HEX = '#faf8f3';
const DARK_HEX = '#161616';

const blockExternal = (context: BrowserContext) =>
	context.route((url) => url.hostname !== 'localhost', (route) => route.abort());

const activeThemeColor = (page: Page) =>
	page.evaluate(() => {
		const metas = Array.from(document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]'));
		const matched = metas.find((m) => !m.media || window.matchMedia(m.media).matches);
		return matched?.getAttribute('content') ?? null;
	});

test.beforeEach(async ({ context }) => {
	await blockExternal(context);
});

test('follows system light/dark, persists manual choice across reloads and pages, and returns to system', async ({ page }) => {
	await page.emulateMedia({ colorScheme: 'light' });
	await page.goto('/');
	await expect(page.locator('body')).toHaveCSS('background-color', LIGHT_BG);
	expect(await activeThemeColor(page)).toBe(LIGHT_HEX);

	const group = page.getByRole('group', { name: 'Theme' });
	const systemBtn = group.getByRole('button', { name: 'System', exact: true });
	const lightBtn = group.getByRole('button', { name: 'Light', exact: true });
	const darkBtn = group.getByRole('button', { name: 'Dark', exact: true });

	await expect(systemBtn).toHaveAttribute('aria-pressed', 'true');
	await expect(lightBtn).toHaveAttribute('aria-pressed', 'false');
	await expect(darkBtn).toHaveAttribute('aria-pressed', 'false');

	// Selected button is visually distinguishable without relying on color alone (bold + underline).
	const [sysStyle, darkStyle] = await Promise.all([
		systemBtn.evaluate((el) => {
			const s = getComputedStyle(el);
			return { weight: Number(s.fontWeight), deco: s.textDecorationLine };
		}),
		darkBtn.evaluate((el) => {
			const s = getComputedStyle(el);
			return { weight: Number(s.fontWeight), deco: s.textDecorationLine };
		}),
	]);
	expect(sysStyle.weight).toBeGreaterThan(darkStyle.weight);
	expect(sysStyle.deco).toContain('underline');
	expect(darkStyle.deco).not.toContain('underline');

	// System switches to dark while in system mode -> page updates immediately.
	await page.emulateMedia({ colorScheme: 'dark' });
	await expect(page.locator('body')).toHaveCSS('background-color', DARK_BG);
	expect(await activeThemeColor(page)).toBe(DARK_HEX);

	// Manual Light overrides dark system theme.
	await lightBtn.click();
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
	await expect(page.locator('body')).toHaveCSS('background-color', LIGHT_BG);
	expect(await activeThemeColor(page)).toBe(LIGHT_HEX);
	await expect(lightBtn).toHaveAttribute('aria-pressed', 'true');
	expect(await page.evaluate(() => localStorage.getItem('theme'))).toBe('light');

	// Persists across reload and navigation to another page.
	await page.reload();
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
	await expect(page.locator('body')).toHaveCSS('background-color', LIGHT_BG);
	await expect(lightBtn).toHaveAttribute('aria-pressed', 'true');

	await page.goto('/about/');
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
	await expect(page.locator('body')).toHaveCSS('background-color', LIGHT_BG);
	await expect(page.getByRole('group', { name: 'Theme' }).getByRole('button', { name: 'Light', exact: true })).toHaveAttribute('aria-pressed', 'true');

	// Manual Dark overrides light system theme.
	await page.emulateMedia({ colorScheme: 'light' });
	await page.getByRole('group', { name: 'Theme' }).getByRole('button', { name: 'Dark', exact: true }).click();
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
	await expect(page.locator('body')).toHaveCSS('background-color', DARK_BG);
	expect(await activeThemeColor(page)).toBe(DARK_HEX);
	expect(await page.evaluate(() => localStorage.getItem('theme'))).toBe('dark');

	await page.goto('/blog/roles-not-tools/');
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
	await expect(page.locator('body')).toHaveCSS('background-color', DARK_BG);

	// Returning to System clears localStorage and tracks live system changes immediately.
	await page.getByRole('group', { name: 'Theme' }).getByRole('button', { name: 'System', exact: true }).click();
	await expect(page.locator('html')).not.toHaveAttribute('data-theme');
	expect(await page.evaluate(() => localStorage.getItem('theme'))).toBeNull();
	await expect(page.locator('body')).toHaveCSS('background-color', LIGHT_BG);
	expect(await activeThemeColor(page)).toBe(LIGHT_HEX);

	await page.emulateMedia({ colorScheme: 'dark' });
	await expect(page.locator('body')).toHaveCSS('background-color', DARK_BG);
	expect(await activeThemeColor(page)).toBe(DARK_HEX);
	await page.emulateMedia({ colorScheme: 'light' });
	await expect(page.locator('body')).toHaveCSS('background-color', LIGHT_BG);
	expect(await activeThemeColor(page)).toBe(LIGHT_HEX);
});

test('applies saved theme before body exists (before first paint, no FOUC)', async ({ page }) => {
	await page.addInitScript(() => {
		localStorage.setItem('theme', 'dark');
		const log: Array<{ value: string; hasBody: boolean }> = [];
		const orig = Element.prototype.setAttribute;
		Element.prototype.setAttribute = function (name: string, value: string) {
			if (this === document.documentElement && name === 'data-theme') {
				log.push({ value, hasBody: Boolean(document.body) });
			}
			return orig.call(this, name, value);
		};
		(window as unknown as { __themeSetLog?: typeof log }).__themeSetLog = log;
	});

	await page.emulateMedia({ colorScheme: 'light' });
	await page.goto('/');

	const log = await page.evaluate(() => (window as unknown as { __themeSetLog?: Array<{ value: string; hasBody: boolean }> }).__themeSetLog ?? []);
	expect(log.length).toBeGreaterThan(0);
	expect(log[0]).toEqual({ value: 'dark', hasBody: false });
	await expect(page.locator('body')).toHaveCSS('background-color', DARK_BG);
});

test('syncs across tabs (storage event), bfcache/pageshow, and prerenderingchange', async ({ context }) => {
	const pageA = await context.newPage();
	const pageB = await context.newPage();
	await pageA.emulateMedia({ colorScheme: 'light' });
	await pageB.emulateMedia({ colorScheme: 'light' });

	await pageA.goto('/');
	await pageB.goto('/about/');

	// Change in Tab A -> Tab B updates via storage event.
	await pageA.getByRole('group', { name: 'Theme' }).getByRole('button', { name: 'Dark', exact: true }).click();
	await expect(pageB.locator('html')).toHaveAttribute('data-theme', 'dark');
	await expect(pageB.locator('body')).toHaveCSS('background-color', DARK_BG);
	await expect(pageB.getByRole('group', { name: 'Theme' }).getByRole('button', { name: 'Dark', exact: true })).toHaveAttribute('aria-pressed', 'true');
	expect(await activeThemeColor(pageB)).toBe(DARK_HEX);

	// Reset in Tab A -> Tab B returns to system.
	await pageA.getByRole('group', { name: 'Theme' }).getByRole('button', { name: 'System', exact: true }).click();
	await expect(pageB.locator('html')).not.toHaveAttribute('data-theme');
	await expect(pageB.locator('body')).toHaveCSS('background-color', LIGHT_BG);
	await expect(pageB.getByRole('group', { name: 'Theme' }).getByRole('button', { name: 'System', exact: true })).toHaveAttribute('aria-pressed', 'true');

	// Simulate bfcache restore via pageshow after storage changed elsewhere.
	await pageA.evaluate(() => localStorage.setItem('theme', 'dark'));
	await pageA.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
	await expect(pageA.locator('html')).toHaveAttribute('data-theme', 'dark');
	await expect(pageA.getByRole('group', { name: 'Theme' }).getByRole('button', { name: 'Dark', exact: true })).toHaveAttribute('aria-pressed', 'true');

	// Simulate prerendered page activation via prerenderingchange.
	await pageA.evaluate(() => localStorage.setItem('theme', 'light'));
	await pageA.evaluate(() => document.dispatchEvent(new Event('prerenderingchange')));
	await expect(pageA.locator('html')).toHaveAttribute('data-theme', 'light');
	await expect(pageA.getByRole('group', { name: 'Theme' }).getByRole('button', { name: 'Light', exact: true })).toHaveAttribute('aria-pressed', 'true');
	expect(await activeThemeColor(pageA)).toBe(LIGHT_HEX);
});

test('handles throwing localStorage and unrecognized stored values gracefully', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (err) => errors.push(err.message));

	// Unrecognized value in localStorage -> treated as system.
	await page.addInitScript(() => {
		localStorage.setItem('theme', 'sepia');
	});
	await page.emulateMedia({ colorScheme: 'dark' });
	await page.goto('/');
	await expect(page.locator('html')).not.toHaveAttribute('data-theme');
	await expect(page.locator('body')).toHaveCSS('background-color', DARK_BG);
	await expect(page.getByRole('group', { name: 'Theme' }).getByRole('button', { name: 'System', exact: true })).toHaveAttribute('aria-pressed', 'true');
	expect(errors).toEqual([]);
});

test('still switches theme on the current page when localStorage throws', async ({ browser }) => {
	const context = await browser.newContext({ colorScheme: 'light' });
	await blockExternal(context);
	await context.addInitScript(() => {
		const fail = () => { throw new DOMException('Blocked', 'SecurityError'); };
		Object.defineProperty(window, 'localStorage', {
			value: { getItem: fail, setItem: fail, removeItem: fail, clear: fail, key: fail, length: 0 },
			configurable: true,
		});
	});
	const page = await context.newPage();
	const errors: string[] = [];
	page.on('pageerror', (err) => errors.push(err.message));

	await page.goto('/');
	await expect(page.locator('body')).toHaveCSS('background-color', LIGHT_BG);
	await page.getByRole('group', { name: 'Theme' }).getByRole('button', { name: 'Dark', exact: true }).click();
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
	await expect(page.locator('body')).toHaveCSS('background-color', DARK_BG);
	await expect(page.getByRole('group', { name: 'Theme' }).getByRole('button', { name: 'Dark', exact: true })).toHaveAttribute('aria-pressed', 'true');
	expect(errors).toEqual([]);
	await context.close();
});

test('without JavaScript, follows system theme and hides the switcher', async ({ browser }) => {
	for (const [scheme, expectedBg, expectedHex] of [
		['light', LIGHT_BG, LIGHT_HEX],
		['dark', DARK_BG, DARK_HEX],
	] as const) {
		const context = await browser.newContext({ javaScriptEnabled: false, colorScheme: scheme });
		await blockExternal(context);
		const page = await context.newPage();
		await page.goto('http://localhost:4321/');
		await expect(page.locator('body')).toHaveCSS('background-color', expectedBg);
		expect(await activeThemeColor(page)).toBe(expectedHex);
		await expect(page.locator('.theme-switcher')).toBeHidden();
		await expect(page.getByRole('group', { name: 'Theme' })).toHaveCount(0);
		await context.close();
	}
});

test('print media stays light even in dark mode and removes image dimming', async ({ page }) => {
	await page.emulateMedia({ colorScheme: 'dark' });
	await page.goto('/zh-hans/projects/pantry/');
	await page.getByRole('group', { name: '主题' }).getByRole('button', { name: '暗', exact: true }).click();

	await expect(page.locator('body')).toHaveCSS('background-color', DARK_BG);
	await expect(page.locator('figure img')).toHaveCSS('filter', /brightness\(0\.88\)/);

	await page.emulateMedia({ media: 'print', colorScheme: 'dark' });
	await expect(page.locator('body')).toHaveCSS('background-color', LIGHT_BG);
	await expect(page.locator('figure img')).toHaveCSS('filter', 'none');
	await page.emulateMedia({ media: 'screen', colorScheme: 'dark' });
});

test('code blocks show a visible boundary in dark mode and none in light mode', async ({ page }) => {
	await page.emulateMedia({ colorScheme: 'light' });
	await page.goto('/blog/roles-not-tools/');
	await expect(page.locator('pre').first()).toHaveCSS('box-shadow', /rgba\(0, 0, 0, 0\)/);

	await page.emulateMedia({ colorScheme: 'dark' });
	await expect(page.locator('pre').first()).toHaveCSS('box-shadow', /rgb\(53, 52, 50\)/);
});

test('footer switcher works from keyboard in each language and meets 44px touch height without 360px overflow', async ({ page }) => {
	const locales = [
		{ path: '/', group: 'Theme', options: ['System', 'Light', 'Dark'] },
		{ path: '/zh-hans/', group: '主题', options: ['自动', '明', '暗'] },
		{ path: '/zh-hant/blog/roles-not-tools/', group: '主題', options: ['跟隨系統', '淺色', '深色'] },
	];

	await page.setViewportSize({ width: 360, height: 900 });
	for (const { path, group: groupName, options } of locales) {
		await page.goto(path);
		const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
		expect(overflow, `horizontal overflow at 360px on ${path}`).toBeLessThanOrEqual(0);

		const group = page.getByRole('group', { name: groupName });
		await expect(group).toBeVisible();
		for (const label of options) {
			const btn = group.getByRole('button', { name: label, exact: true });
			await expect(btn).toBeVisible();
			const box = await btn.boundingBox();
			expect(box, `boundingBox for ${label} on ${path}`).not.toBeNull();
			expect(box!.height, `touch height for ${label} on ${path}`).toBeGreaterThanOrEqual(44);
			expect(box!.width, `touch width for ${label} on ${path}`).toBeGreaterThanOrEqual(44);
		}

		// Keyboard activation via focus + Enter.
		const darkBtn = group.getByRole('button', { name: options[2], exact: true });
		await darkBtn.focus();
		await page.keyboard.press('Enter');
		await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
		await expect(darkBtn).toHaveAttribute('aria-pressed', 'true');

		// Return to system before next locale check.
		const systemBtn = group.getByRole('button', { name: options[0], exact: true });
		await systemBtn.focus();
		await page.keyboard.press('Space');
		await expect(page.locator('html')).not.toHaveAttribute('data-theme');
		await expect(systemBtn).toHaveAttribute('aria-pressed', 'true');
	}
});

const darkAxePages = [
	'/',
	'/zh-hans/',
	'/blog/',
	'/zh-hans/blog/',
	'/blog/roles-not-tools/',
	'/zh-hans/blog/roles-not-tools/',
	'/zh-hant/blog/roles-not-tools/',
	'/projects/pantry/',
	'/zh-hans/projects/pantry/',
	'/projects/b2b-website-rectification/',
	'/zh-hans/projects/b2b-website-rectification/',
	'/projects/hok-analysis/',
	'/zh-hans/projects/hok-analysis/',
	'/about/',
	'/zh-hans/about/',
	'/404.html',
];

for (const path of darkAxePages) {
	test(`dark mode accessibility: ${path}`, async ({ page }) => {
		const errors: string[] = [];
		page.on('pageerror', (err) => errors.push(err.message));
		await page.emulateMedia({ colorScheme: 'dark' });
		await page.goto(path);
		await expect(page.locator('body')).toHaveCSS('background-color', DARK_BG);

		for (const width of [360, 1280]) {
			await page.setViewportSize({ width, height: 900 });
			const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
			expect.soft(overflow, `dark horizontal overflow at ${width}px on ${path}`).toBeLessThanOrEqual(0);
			const { violations } = await new AxeBuilder({ page }).analyze();
			expect.soft(
				violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.html).join(' ')}`),
				`dark accessibility at ${width}px on ${path}`,
			).toEqual([]);
		}
		expect(errors).toEqual([]);
	});
}
