import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

const versions = [
	{
		path: '/blog/roles-not-tools/', group: 'Follow a task', next: 'Next step', back: 'Back', again: 'Start again',
		first: 'Step 1 of 9', stopped: 'Still on the live page', fallback: 'Me (goal + approval)',
	},
	{
		path: '/zh-hans/blog/roles-not-tools/', group: '跟着一个任务走一遍', next: '下一步', back: '上一步', again: '从头再看',
		first: '第 1 步，共 9 步', stopped: '线上还在', fallback: '我（目标 + 审批）',
	},
];

test.beforeEach(async ({ context }) => {
	await context.route((url) => url.hostname !== 'localhost', (route) => route.abort());
});

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

for (const v of versions) {
	test(`${v.path} walks the normal run from start to finish and back`, async ({ page }) => {
		await page.goto(v.path);
		await expect(page.getByText(v.first).first()).toBeVisible();
		await expect(page.getByText(v.fallback)).toBeHidden();
		await button(page, v.next).scrollIntoViewIfNeeded();
		const top = (await button(page, v.next).boundingBox())!.y;
		for (let step = 2; step <= 9; step++) {
			await button(page, v.next).click();
			// The button must not move under the reader's finger.
			const last = button(page, step === 9 ? v.again : v.next);
			expect((await last.boundingBox())!.y).toBe(top);
		}
		await button(page, v.back).click();
		await expect(button(page, v.next)).toBeVisible();
		await button(page, v.next).click();
		await button(page, v.again).click();
		await expect(page.getByText(v.first).first()).toBeVisible();
	});

	test(`${v.path} shows where each incident surfaced, and restarts on a new route`, async ({ page }) => {
		await page.goto(v.path);
		await button(page, v.next).click();
		const routes = page.getByRole('group', { name: v.group }).getByRole('radio');
		await expect(routes).toHaveCount(6);
		await routes.nth(3).check();
		for (let step = 1; step < 4; step++) await button(page, v.next).click();
		await expect(page.getByText(v.stopped).first()).toBeVisible();
		await routes.nth(0).check();
		await expect(page.getByText(v.first).first()).toBeVisible();
	});

	// One test per route and width: together they take close to the 30 s limit even on a fast machine.
	for (const width of [360, 1280]) {
		for (let route = 0; route < 6; route++) {
			test(`${v.path} route ${route} is accessible on every step at ${width}px`, async ({ page }) => {
				await page.setViewportSize({ width, height: 900 });
				await page.goto(v.path);
				await page.getByRole('group', { name: v.group }).getByRole('radio').nth(route).check();
				for (;;) {
					const { violations } = await new AxeBuilder({ page }).include('.workflow-demo').analyze();
					expect(violations.map(({ id }) => id)).toEqual([]);
					expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
					if (await button(page, v.again).isVisible()) break;
					await button(page, v.next).click();
				}
			});
		}
	}
}

test('the whole demo works from the keyboard and announces each step', async ({ page }) => {
	await page.goto(versions[0].path);
	await page.getByRole('radio').first().focus();
	await page.keyboard.press('ArrowDown');
	await expect(page.getByRole('radio').nth(1)).toBeChecked();
	await page.keyboard.press('Tab');
	// Back stays focusable on the first step, but does nothing.
	await expect(button(page, 'Back')).toBeFocused();
	await expect(button(page, 'Back')).toHaveAttribute('aria-disabled', 'true');
	await page.keyboard.press('Enter');
	await expect(page.getByText('Step 1 of 7').first()).toBeVisible();
	await page.keyboard.press('Tab');
	await page.keyboard.press('Enter');
	await expect(page.locator('.workflow-demo [role=status]')).toContainText('Step 2 of 7');
	await expect(button(page, 'Next step')).toBeFocused();
	// A new route starts silent: no leftover step from the old one for a screen reader to find.
	await page.getByRole('radio').nth(2).check();
	await expect(page.locator('.workflow-demo [role=status]')).toBeEmpty();
});

test('a route the browser restored after a reload matches what is shown', async ({ page }) => {
	await page.addInitScript(() => {
		// Firefox checks the remembered radio while parsing and fires no change event.
		new MutationObserver((_, observer) => {
			const radio = document.querySelectorAll<HTMLInputElement>('.workflow-demo input')[2];
			if (!radio) return;
			radio.checked = true;
			observer.disconnect();
		}).observe(document, { childList: true, subtree: true });
	});
	await page.goto(versions[0].path);
	await expect(page.getByRole('radio').nth(2)).toBeChecked();
	await expect(page.getByText('Step 1 of 4').first()).toBeVisible();
});

test('without JavaScript, and on paper, the article keeps the written workflow', async ({ browser, page }) => {
	for (const v of versions) {
		const context = await browser.newContext({ javaScriptEnabled: false });
		const plain = await context.newPage();
		await plain.goto('http://localhost:4321' + v.path);
		await expect(plain.getByText(v.fallback)).toBeVisible();
		await expect(plain.getByRole('radio')).toHaveCount(0);
		await context.close();
		await page.goto(v.path);
		await page.emulateMedia({ media: 'print' });
		await expect(page.getByText(v.fallback)).toBeVisible();
		await expect(button(page, v.next)).toBeHidden();
		await page.emulateMedia({ media: 'screen' });
	}
});
