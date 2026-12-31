import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const expected = {
	'en': [
		{
			slug: 'roles-not-tools',
			title: "Roles, Not Tools: Running AI Agents on a Live Website Without Losing Control",
			badge: 'Live CMS Ops',
			subtitle: '29 queued · 6 hit a stop condition · 0 accidental deletes',
			labels: ['Planner & Reviewer · Claude', '218 → 37 pages · 1 check gap'],
		},
		{
			slug: 'backup-before-delete',
			title: "Know How You'd Restore Before You Decide What to Back Up",
			badge: 'Backup & Delete',
			subtitle: '366 pages deleted · 6 trial pages · 0 restores on record',
			labels: ['Image backup · HTTP 403', 'Trial run · 6 pages'],
		},
		{
			slug: 'review-meeting-room',
			title: "Two AIs Reviewing Code: Let Them Debate, or Aggregate Independently?",
			badge: 'Meeting Room',
			subtitle: '11/12 planted · 3 real bugs · 0 false positives',
			labels: ['3-round debate', 'Shared blind spot'],
		},
		{
			slug: 'unseen-noodles',
			title: "Shicang: Noodles I Can't See Are Noodles I Don't Have",
			badge: 'Shicang · Origin',
			subtitle: 'Cardboard box → wooden shelves on my phone',
			labels: ['Hidden in the box', 'Wooden shelves'],
		},
	],
	'zh-hans': [
		{
			slug: 'roles-not-tools',
			title: "角色，而非工具：让 AI Agent 操作线上网站而不失控",
			badge: '多 AI 线上运维',
			subtitle: '29 个任务 · 6 个曾触发停止 · 0 误删',
			labels: ['规划与审核 · Claude', '218 → 37 页 · 1 处检查漏洞'],
		},
		{
			slug: 'backup-before-delete',
			title: "先弄清怎么恢复，再决定备份什么",
			badge: '备份与试删',
			subtitle: '共删 366 页 · 先试删 6 页 · 0 次恢复记录',
			labels: ['连图片备份 · 403', '先试删 6 页'],
		},
		{
			slug: 'review-meeting-room',
			title: "两个 AI 审代码：让它们开会，还是直接汇总？",
			badge: '三轮会议室',
			subtitle: '11/12 埋点 · 3 个原代码真缺陷 · 0 误报',
			labels: ['三轮互读辩论', '共同盲区'],
		},
		{
			slug: 'unseen-noodles',
			title: "食藏：看不见的泡面，等于没有泡面",
			badge: '食藏 · 缘起',
			subtitle: '从大纸箱和地板塑料袋，搬到手机木货架上',
			labels: ['箱底盲区', '手机木质货架'],
		},
	],
};

const projectExpected = {
	'en': [
		{
			slug: "b2b-website-rectification",
			title: "Rectifying a B2B Export Website with a Multi-AI Workflow",
			status: "Archived",
			stack: "project management, AI agents, data integrity, QA",
			badge: "B2B Site Cleanup",
			subtitle: "218 → 37 pages per site · 183 approved deletions · 0 by mistake",
			labels: ["6 approved batches", "3 top-level categories"],
		},
		{
			slug: "hok-analysis",
			title: "Honor of Kings: Personal Match Data Analysis",
			status: "Active",
			stack: "TypeScript, Next.js, React, SQLite, Prisma, Recharts",
			badge: "Match Data Analysis",
			subtitle: "Do teammates' meta picks cost us wins? 468 games, no association found",
			labels: ["Hypothesis written first", "Win rates nearly flat"],
		},
		{
			slug: "pantry",
			title: "Shicang: A Home Pantry Inventory System",
			status: "Active",
			stack: "Cloudflare Workers, D1, R2, Cloudflare Access, Workers AI, Serper, PWA, JavaScript, PowerShell",
			badge: "Shicang · Cloud",
			subtitle: "Check home stock from the supermarket; last sync readable offline",
			labels: ["Checked over 4G in store", "3 storage zones at home"],
		},
	],
	'zh-hans': [
		{
			slug: "b2b-website-rectification",
			title: "用多 AI 工作流整改一个 B2B 外贸网站",
			status: "已归档",
			stack: "项目管理, AI agents, 数据完整性, QA",
			badge: "外贸网站整改",
			subtitle: "每站 218 → 37 页 · 183 条审批删除 · 0 误删",
			labels: ["分 6 批审批删除", "三个一级分类"],
		},
		{
			slug: "hok-analysis",
			title: "王者荣耀个人对局数据分析",
			status: "进行中",
			stack: "TypeScript, Next.js, React, SQLite, Prisma, Recharts",
			badge: "对局数据分析",
			subtitle: "队友选强势英雄更难赢？468 场，未发现关联",
			labels: ["先写假设，再看数据", "四组胜率几乎持平"],
		},
		{
			slug: "pantry",
			title: "食藏 · 家庭食品库存系统",
			status: "进行中",
			stack: "Cloudflare Workers, D1, R2, Cloudflare Access, Workers AI, Serper, PWA, JavaScript, PowerShell",
			badge: "食藏 · 云端版",
			subtitle: "在超市用手机查家里库存，断网也能看",
			labels: ["在超市用 4G 查", "家里的三个存储区"],
		},
	],
};

for (const [section, lang] of [
	['blog', 'en'], ['blog', 'zh-hans'],
	['projects', 'en'], ['projects', 'zh-hans'],
] as const) {
	const path = (lang === 'en' ? '/' : '/zh-hans/') + section + '/';
	const entries = section === 'blog' ? expected[lang] : projectExpected[lang];
	const htmlLang = lang === 'en' ? 'en' : 'zh-Hans';

	test(`${path} localized banners and responsive layout`, async ({ page }) => {
		await page.route(url => url.hostname !== 'localhost', route => route.abort());
		await page.goto(path);
		const rows = page.locator('[data-banner]');
		await expect(rows).toHaveCount(entries.length);
		for (const { slug, title, badge, subtitle, labels } of entries) {
			const row = rows.filter({ has: page.locator(`h2 a[href="${path}${slug}/"]`) });
			await expect(row).toHaveAttribute('lang', htmlLang);
			await expect(row.locator('a')).toHaveText(title);
			await expect(row.locator('a')).toHaveAttribute('lang', htmlLang);
			expect(await row.locator('p').evaluate(p => p.firstChild?.textContent)).toBe(subtitle);
			const project = projectExpected[lang].find(item => item.slug === slug);
			if (project) {
				await expect(row.locator('time')).toHaveText(lang === 'en' ? 'Dec 13, 2026' : '2026年12月13日');
				await expect(row.locator('.stamp div')).toHaveText(project.status);
				await expect(row.locator('small.meta')).toHaveText(project.stack);
				expect(await row.locator('small.meta').evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(14);
			}
			await expect(row.locator('.stamp span')).toHaveText(badge);
			await expect(row.locator('ul li')).toHaveText(labels);
			await expect(row.locator('img')).toHaveAttribute('alt', '');
			await expect(row.locator('img')).toHaveCSS('border-width', '0px');
			await expect(row.locator('h2')).toHaveCSS('font-family', lang === 'en' ? /^(?!.*KingHwa)/ : /KingHwa/);
		}
		expect(await rows.locator('img').evaluateAll(images => images.map(i => i.getAttribute('loading'))))
			.toEqual(entries.map((_, i) => i ? 'lazy' : 'eager'));
		for (const width of [1280, 768, 390, 360]) {
			await page.setViewportSize({ width, height: 900 });
			await page.evaluate(() => document.fonts.ready);
			expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
			const errors = await rows.evaluateAll(items => items.flatMap(item => {
				const nodes = [...item.querySelectorAll('time, .stamp div, .stamp span, h2, p, ul li, img')];
				return nodes.filter((node, i) => {
					const a = node.getBoundingClientRect();
					return parseFloat(getComputedStyle(node).fontSize) < 14 || nodes.slice(i + 1).some(other => {
						const b = other.getBoundingClientRect();
						return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
					});
				}).map(node => node.outerHTML);
			}));
			expect(errors).toEqual([]);
			await expect(rows.first().locator('svg')).toBeVisible({ visible: width >= 768 });
			expect((await page.locator('h1').boundingBox())?.x).toBe((await rows.first().boundingBox())?.x);
			if (lang === 'zh-hans') {
				// Each segment in these titles fits even at the narrowest width.
				const splits = await rows.locator('h2 a').evaluateAll(links => links.flatMap(link => {
					const text = link.firstChild as Text;
					const range = document.createRange();
					return [...text.data.matchAll(/[^，：？\s]+[，：？]?/gu)].flatMap(match => {
						range.setStart(text, match.index!);
						range.setEnd(text, match.index! + match[0].length);
						const lines = new Set([...range.getClientRects()].map(rect => Math.round(rect.top + rect.height / 2)));
						return lines.size > 1 ? [link.textContent + ' / ' + match[0]] : [];
					});
				}));
				expect(splits, width + 'px').toEqual([]);
			}
		}
	});

	for (const colorScheme of ['light', 'dark'] as const) {
		test(`${path} ${colorScheme} system, manual override, print and accessibility`, async ({ page }) => {
			await page.route(url => url.hostname !== 'localhost', route => route.abort());
			await page.emulateMedia({ colorScheme });
			await page.goto(path);
			const img = page.locator('[data-banner] img').first();
			const dark = 'brightness(0.88)';
			await expect(img).toHaveCSS('filter', colorScheme === 'dark' ? dark : 'none');
			expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
			const override = colorScheme === 'light' ? 'dark' : 'light';
			await page.locator(`[data-theme-option="${override}"]`).click();
			await expect(img).toHaveCSS('filter', override === 'dark' ? dark : 'none');
			await page.emulateMedia({ media: 'print' });
			await expect(img).toHaveCSS('filter', 'none');
			await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(250, 248, 243)');
		});
	}
}
