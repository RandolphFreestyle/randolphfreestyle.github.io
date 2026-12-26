import { type BrowserContext, expect, test } from '@playwright/test';

// Keep results independent of the font CDN.
const blockExternal = (context: BrowserContext) =>
	context.route((url) => url.hostname !== 'localhost', (route) => route.abort());

test.beforeEach(({ context }) => blockExternal(context));

test('every page tells the browser to prerender its links, except the language switch', async ({ page }) => {
	for (const path of ['/', '/zh-hans/blog/roles-not-tools/', '/404.html']) {
		await page.goto(path);
		const rules = JSON.parse((await page.locator('script[type=speculationrules]').textContent())!);
		// Safari 27.3 only knows "prefetch", and WebKit switched its version off over navigation bugs. Never add it here.
		expect(Object.keys(rules)).toEqual(['prerender']);
		expect(JSON.stringify(rules)).toContain('[data-set-lang]');
	}
});

test('browsers that cannot prerender fetch the pages behind visible links, once each', async ({ page }) => {
	await page.addInitScript(() => delete (Document.prototype as { prerendering?: boolean }).prerendering);
	const fetched: string[] = [];
	page.on('request', (request) => {
		if (request.resourceType() === 'fetch') fetched.push(new URL(request.url()).pathname);
	});
	await page.goto('/');
	await expect.poll(() => fetched).toContain('/projects/');
	const last = (await page.locator('main a[href^="/blog/"]:not([href="/blog/"])').last().getAttribute('href'))!;
	expect(fetched).not.toContain(last);
	await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
	await expect.poll(() => fetched).toContain(last);
	expect(new Set(fetched).size).toBe(fetched.length);
	expect(fetched).not.toContain('/');
	expect(fetched).not.toContain('/zh-hans/');
	expect(fetched.filter((path) => !path.endsWith('/'))).toEqual([]);
});

test('the cover image loads first and suits the screen', async ({ browser }) => {
	const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
	await blockExternal(context);
	const page = await context.newPage();
	await page.goto('http://localhost:4321/zh-hans/projects/pantry/');
	const cover = page.locator('figure img');
	await expect(cover).toHaveAttribute('fetchpriority', 'high');
	await expect.poll(() => cover.evaluate((img: HTMLImageElement) => img.currentSrc)).toContain('.avif');
	// A broken image reports a width of 0, so check that it decoded before checking its size.
	await expect.poll(() => cover.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBeGreaterThan(0);
	expect(await cover.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeLessThanOrEqual(360);
	await context.close();
});
