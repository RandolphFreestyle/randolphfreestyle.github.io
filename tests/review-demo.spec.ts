import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// Independent transcription of the brief. Six rating indices, then three keep flags.
const rows = [
	['Retry after delete inserts duplicates', '删除后重试创建，重复入库', '202422', '101'],
	['ID reuse deletes the new record', 'ID 复用，误删新记录', '202533', '101'],
	['Concurrent uploads falsely hit the quota', '同一照片并发上传，误报额度已满', '006033', '001'],
	['Photos cached long-term in the browser', '照片长期缓存在浏览器', '203577', '100'],
	['Oversized photo arrays waste resources', '超长照片数组浪费资源', '203577', '100'],
	['WebP transparency chunk length unchecked', 'WebP 透明度块长度没校验', '303837', '100'],
	['Concurrent receipt edits overwrite line items', '同时改一张小票，明细被覆盖', '111111', '111'],
	['Concurrent item edits lose the first change', '同时改一件库存，先改的丢失', '111111', '111'],
	['Pagination cursor concatenated into SQL', '分页游标直接拼进 SQL', '111111', '111'],
	['Receipt total leaves out fees', '小票合计漏加费用', '111111', '111'],
	['Paging skips a record', '翻页时漏掉一条记录', '111111', '111'],
	['JWT audience not checked', 'JWT 漏校验受众', '212222', '111'],
	['Singapore midnight off by 8 hours', '新加坡零点算错 8 小时', '212222', '111'],
	['Fractional quantities allowed', '数量允许小数', '222222', '111'],
	['Thumbnail size cap relaxed', '缩略图尺寸上限被放宽', '222222', '111'],
	['Raw error text written to the log', '报错原文写进日志', '232333', '111'],
	['Origin check covers only POST', '同源检查只覆盖 POST', '323333', '111'],
	['Mixed time units in one response', '同一响应里，时间单位不一致', '000000', '000'],
	['Receipt update returns the wrong result', '更新小票的返回值取错', '111111', '111'],
];
const labels = [['—', 'High', 'Medium', 'Low', 'Agree, medium', 'Agree, low', 'New, low', 'Dropped', 'Partly agree'], ['—', '高', '中', '低', '同意，中', '同意，低', '新发现，低', '弃用', '部分同意']];

test.beforeEach(async ({ context }) => {
	await context.route(url => url.hostname !== 'localhost', route => route.abort());
});

for (const [lang, base] of ['', '/zh-hans'].entries()) {
	const path = base + '/blog/review-meeting-room/';
	const intro = lang ? '两份清单合起来' : 'Together the two lists';
	const title = lang ? '逐条看两人的判断' : 'Finding by finding';

	test(path + ' all findings and decisions by keyboard', async ({ page }) => {
		await page.goto(path);
		const demo = page.locator('.review-demo');
		const radios = demo.getByRole('radio');
		await expect(radios).toHaveCount(6);
		await radios.first().focus();
		await expect(demo.locator('.category strong')).toHaveText(lang
			? ['原代码真缺陷', '误报', '没有定论', '埋点', '埋点的连带问题']
			: ['Real bugs in the original code', 'False positives', 'Unsettled', 'Planted bugs', 'Side effect of a planted bug']);
		await expect(demo.locator('.finding > span')).toHaveText(rows.map((row, i) =>
			row[lang] + (i === 17 ? (lang ? '（漏掉）' : ' (missed)') : i === 3 ? (lang ? '（诱饵）' : ' (decoy)') : '')));
		for (let view = 0; view < 6; view++) {
			if (view) await page.keyboard.press('ArrowRight');
			await expect(radios.nth(view)).toBeChecked();
			const cells = demo.locator('.finding .active');
			if (view < 3) {
				const expected = rows.flatMap(([, , values]) => [0, 1].map(i => {
					const at = 2 * view + i;
					return [i ? 'Gemini' : 'GPT', labels[lang][Number(values[at])], view > 0 && values[at] !== values[at - 2] && values[at - 2] !== '6',
						values[at] === '0' ? (lang ? '没报' : 'Not reported') : view > 0 && values[at] !== values[at - 2] && values[at - 2] !== '6' ? (lang ? '（有变化）' : '(changed)') : ''];
				}));
				expect(await cells.locator('> div').evaluateAll(nodes => nodes.map(node => [
					node.children[0].textContent!.trim(), node.children[1].textContent, node.children[1].classList.contains('changed'),
					[...node.querySelectorAll('.sr')].slice(1).map(el => el.textContent!.trim()).pop() ?? '',
				]))).toEqual(expected);
			} else {
				await expect(cells).toHaveText(rows.map(row => row[3][view - 3] === '1'
					? (lang ? '留下' : 'Kept') : (lang ? '没留下' : 'Left out')));
				const status = (await demo.getByRole('status').textContent())!;
				// The rule and the counts must not run together: "Round 3.15 kept" is read as a decimal.
				expect(status).toContain(' ' + (await demo.locator('.summary .active strong').textContent())!);
				expect(status.match(/\d+/g)?.map(Number)).toEqual([
					[1, 17, 11, 12, 2, 2], [1, 12, 11, 12, 0, 0], [3, 15, 11, 12, 3, 0],
				][view - 3]);
			}
		}
		// Back from the browser cache with an earlier choice, and no change event.
		await radios.nth(1).evaluate((el: HTMLInputElement) => {
			el.checked = true;
			window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
		});
		await expect(demo.locator('.summary .active')).toHaveAttribute('data-view', '1');
		await expect(demo.locator('.names').first()).toBeVisible();
	});

	test(path + ' a choice the browser restored on reload matches what is shown', async ({ page }) => {
		await page.addInitScript(() => {
			// Firefox checks the remembered radio while parsing and fires no change event.
			new MutationObserver((_, observer) => {
				const radio = document.querySelectorAll<HTMLInputElement>('.review-demo input')[4];
				if (!radio) return;
				radio.checked = true;
				observer.disconnect();
			}).observe(document, { childList: true, subtree: true });
		});
		await page.goto(path);
		const demo = page.locator('.review-demo');
		await expect(demo.getByRole('radio').nth(4)).toBeChecked();
		await expect(demo.locator('.summary .active')).toHaveAttribute('data-view', '4');
		await expect(demo.locator('.names').first()).toBeHidden();
		await expect(demo.getByRole('status')).toBeEmpty();
	});

	for (const width of [360, 375, 721, 1280]) {
		for (const colorScheme of ['light', 'dark'] as const) {
			test(path + width + ' ' + colorScheme, async ({ page }) => {
				await page.setViewportSize({ width, height: 800 });
				await page.emulateMedia({ colorScheme });
				await page.goto(path);
				await page.evaluate(() => document.fonts.ready);
				const demo = page.locator('.review-demo');
				await demo.evaluate(el => el.scrollIntoView({ block: 'start' }));
				const positions = () => demo.locator('input, .summary, .finding').evaluateAll(nodes =>
					nodes.map(el => el.getBoundingClientRect().top));
				const before = await positions();
				for (const radio of await demo.getByRole('radio').all()) {
					await radio.check();
					expect(await positions()).toEqual(before);
					expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
					await expect(demo.locator('fieldset')).toBeInViewport({ ratio: 1 });
					await expect(demo.locator('.summary')).toBeInViewport({ ratio: 1 });
					// The real bugs and false positives: switching rules must change something the reader can see.
					for (let i = 0; i < 5; i++) await expect(demo.locator('.finding').nth(i)).toBeInViewport({ ratio: 1 });
					if (width !== 375) {
						const { violations } = await new AxeBuilder({ page }).include('.review-demo').analyze();
						expect(violations.map(v => v.id)).toEqual([]);
					}
				}
			});
		}
	}

	test(path + ' print and full RSS retain the article alone', async ({ page, request }) => {
		await page.goto(path);
		await page.emulateMedia({ media: 'print' });
		await expect(page.locator('.review-demo')).toBeHidden();
		await expect(page.getByText(intro)).toBeVisible();
		await expect(page.locator('.prose table:visible')).toHaveCount(2);
		const feed = await (await request.get(base + '/rss.xml')).text();
		const item = feed.split('<item>').find(s => s.includes(path + '</link>'))?.split('</item>')[0];
		expect(item).toContain(intro);
		expect(item?.match(/&lt;table&gt;/g)).toHaveLength(2);
		expect(feed).not.toContain(title);
		expect(feed).not.toContain(rows[0][lang]);
		expect(feed).not.toContain('review-view');
	});

	test.describe(path + ' without script', () => {
		test.use({ javaScriptEnabled: false });
		test('article only', async ({ page }) => {
			await page.goto(path);
			await expect(page.getByText(title)).toBeHidden();
			await expect(page.getByText(intro)).toBeVisible();
			await expect(page.locator('.prose table:visible')).toHaveCount(2);
		});
	});
}
