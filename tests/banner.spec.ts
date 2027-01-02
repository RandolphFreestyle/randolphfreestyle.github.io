import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Route } from '@playwright/test';
import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';

// Each page needs about 34 font files, and the font host answers 429 when parallel tests all download them.
// The host marks them immutable, so one copy on disk serves every worker and later runs.
const fontCache = join('node_modules', '.cache', 'test-fonts');
async function serveFont(route: Route) {
	const url = route.request().url();
	const file = join(fontCache, basename(new URL(url).pathname));
	for (let attempt = 1; !existsSync(file); attempt++) {
		const response = await route.fetch({
			headers: {
				origin: 'https://randolphfreestyle.com',
				referer: 'https://randolphfreestyle.com/',
			},
			maxRetries: 2,
		});
		if (response.ok()) {
			mkdirSync(fontCache, { recursive: true });
			const partial = `${file}.${process.pid}`;
			writeFileSync(partial, await response.body());
			try {
				renameSync(partial, file);
			} catch (error) {
				// Windows refuses the rename while another worker reads the same finished file.
				if (!existsSync(file)) throw error;
			}
		} else if (response.status() === 429 && attempt < 5) await wait(attempt * 1000);
		else throw new Error(`Font host answered ${response.status()} for ${url}`);
	}
	await route.fulfill({
		path: file,
		contentType: 'font/woff2',
		headers: { 'access-control-allow-origin': '*' },
	});
}

const expected: Array<{
	path: string;
	title: string;
	description: string;
	day?: number;
	date?: string;
	status: string;
	points: [number, number][];
	headline: [string, string];
	badge: string;
	subtitle: string;
	footer: string;
	labels: string[][];
}> = [
	{
		path: '/blog/preregistered-hok-test/',
		title: 'My First Pre-Registered Test Still Had Four Deviations',
		description:
			'I ran a pre-registered test on my Honor of Kings Peak Tournament data. Neither hypothesis held up. Even after locking down the rules beforehand, four deviations still crept in, and the written record is why I could see them.',
		date: '2027-01-02',
		status: '',
		points: [
			[450, 290],
			[862, 209],
			[495, 533],
			[825, 509],
		],
		headline: ['Rules locked,', 'still four slips'],
		badge: 'Pre-registered',
		subtitle: '2 hypotheses, 0 held up · 4 deviations on record',
		footer: 'My hypotheses · Claude designed · GPT ran it',
		labels: [
			['One wrong character', 'p 0.61 → 0.91 · same verdict'],
			['Data came in 38 s early', 'imported before the rules were final'],
			['From me to five friends', '468 games · 0 of my own'],
			['Zhang Fei left out', '20 of 29 games · p = 0.16'],
		],
	},
	{
		path: '/zh-hans/blog/preregistered-hok-test/',
		title: '第一次做预注册检验，还是出了四处偏差',
		description:
			'给王者荣耀巅峰赛分析做了一次预注册检验，两项假设都没有通过。把规则提前写死之后，过程里还是出了四处偏差，也正因为写了规则，这些偏差才被看见。',
		date: '2027-01-02',
		status: '',
		points: [
			[450, 290],
			[862, 209],
			[495, 533],
			[825, 509],
		],
		headline: ['规则写死了，', '还是出偏差'],
		badge: '预注册检验',
		subtitle: '2 项假设都没通过 · 4 处偏差有据可查',
		footer: '我提假设 · Claude 设计和复算 · GPT 跑检验',
		labels: [
			['名单错了一个字', 'p 值 0.61 → 0.91 · 结论不变'],
			['数据比规则早 38 秒', '先导完才定稿 · 无外部时间戳'],
			['从“我”变成 5 位朋友', '468 场 · 我自己 0 场'],
			['张飞的结果漏写了', '20 / 29 场 · p = 0.16'],
		],
	},
	{
		path: '/blog/roles-not-tools/',
		title:
			'Roles, Not Tools: Running AI Agents on a Live Website Without Losing Control',
		description:
			"A human-supervised multi-agent workflow I designed and ran for six weeks to clean up a manufacturer's bilingual corporate website. What worked, what broke, and what I'd automate next.",
		day: 15,
		status: '',
		points: [
			[289, 327],
			[527, 342],
			[421, 294],
			[895, 454],
		],
		headline: ['Roles,', 'Not Tools'],
		badge: 'Live CMS Ops',
		subtitle: '29 queued · 6 hit a stop condition · 0 accidental deletes',
		footer: 'Human-approved · File-backed state · 6 weeks',
		labels: [
			['Planner & Reviewer · Claude', 'tasks · stop rules · file diff'],
			['Executor · GPT (Codex)', '24/29 DONE', '6 HIT A STOP'],
			['State on disk', 'AGENTS.md · JSON backups'],
			['218 → 37 pages · 1 check gap', 'verified live · hidden field missed'],
		],
	},
	{
		path: '/zh-hans/blog/roles-not-tools/',
		title: '角色，而非工具：让 AI Agent 操作线上网站而不失控',
		description:
			'我设计并运行了六周的一套人工监督多 agent 工作流，用来清理一家制造商的中英双语企业网站。哪些有效，哪些出了问题，下一步想自动化什么。',
		day: 15,
		status: '',
		points: [
			[289, 327],
			[527, 342],
			[421, 294],
			[895, 454],
		],
		headline: ['角色，', '而非工具'],
		badge: '多 AI 线上运维',
		subtitle: '29 个任务 · 6 个曾触发停止 · 0 误删',
		footer: '人工审批 · 文件存状态 · 六周实录',
		labels: [
			['规划与审核 · Claude', '写任务 · 停止规则 · 查文件 diff'],
			['后台执行 · GPT (Codex)', '24/29 完成', '6 个曾触发停止'],
			['状态存在文件里', 'AGENTS.md · JSON 备份'],
			['218 → 37 页 · 1 处检查漏洞', '线上抽查 · 曾改到不可见字段'],
		],
	},
	{
		path: '/blog/backup-before-delete/',
		title: "Know How You'd Restore Before You Decide What to Back Up",
		description:
			'Before deleting 366 product pages in batches, I wanted to back up every page with its images. After about a day of trying I saved only the text, then deleted 6 pages first to see where they went.',
		day: 26,
		status: '',
		points: [
			[572, 219],
			[813, 390],
			[400, 485],
			[947, 482],
		],
		headline: ['Plan the restore', 'before the backup'],
		badge: 'Backup & Delete',
		subtitle: '366 pages deleted · 6 trial pages · 0 restores on record',
		footer: 'Text JSON backed up · Images skipped after 403',
		labels: [
			['Image backup · HTTP 403', '5 attempts over ~1 day · stopped'],
			['Trial run · 6 pages', 'TEXT SAVED', 'IN DELETED LIST'],
			['Text JSON first', '166 pages · finished that evening'],
			['366 deleted · 1 big hole', 'no real restore on record'],
		],
	},
	{
		path: '/zh-hans/blog/backup-before-delete/',
		title: '先弄清怎么恢复，再决定备份什么',
		description:
			'分批删除 366 个产品页之前，我原本想把每一页连图片一起备份。试了大约一天，最后只存了文字资料，再试删 6 页，看删掉的页面去了哪里。',
		day: 26,
		status: '',
		points: [
			[572, 219],
			[813, 390],
			[400, 485],
			[947, 482],
		],
		headline: ['先弄清恢复，', '再决定备份'],
		badge: '备份与试删',
		subtitle: '共删 366 页 · 先试删 6 页 · 0 次恢复记录',
		footer: '每页均存文字 JSON · 图片遇 403 放弃',
		labels: [
			['连图片备份 · 403', '5 种做法试了一天，放弃'],
			['先试删 6 页', '已存文字', '进已删除栏'],
			['只存文字 JSON', '166 页当晚存完'],
			['删完 366 页 · 1 个大漏洞', '没有一次真正恢复的记录'],
		],
	},
	{
		path: '/blog/review-meeting-room/',
		title:
			'Two AIs Reviewing Code: Let Them Debate, or Aggregate Independently?',
		description:
			'A controlled experiment comparing mechanical aggregation against a three-round multi-agent review room on a real Cloudflare Workers backend with 12 planted bugs and 3 decoys.',
		day: 17,
		status: '',
		points: [
			[634, 379],
			[860, 203],
			[525, 487],
			[868, 444],
		],
		headline: ['Two AI reviewers:', 'meet or merge?'],
		badge: 'Meeting Room',
		subtitle: '11/12 planted · 3 real bugs · 0 false positives',
		footer: 'GPT + Gemini · 3 rounds · ~22 min wall clock',
		labels: [
			['3-round debate', 'read · challenge · revise'],
			['Shared blind spot', 'serverTime (ms) vs expiresAt (s)'],
			['2 false positives cut', 'dropped in round 3 · 0 real bugs lost'],
			['3 real bugs kept', 'union 2 · intersection 0'],
		],
	},
	{
		path: '/zh-hans/blog/review-meeting-room/',
		title: '两个 AI 审代码：让它们开会，还是直接汇总？',
		description:
			'一次对照实验：在埋入 12 个 bug 和 3 个诱饵的真实 Cloudflare Workers 后端快照上，比较机械汇总与三轮多 agent 代码审查「会议室」的效果。',
		day: 17,
		status: '',
		points: [
			[634, 379],
			[860, 203],
			[525, 487],
			[868, 444],
		],
		headline: ['两个 AI 审代码', '开会还是汇总？'],
		badge: '三轮会议室',
		subtitle: '11/12 埋点 · 3 个原代码真缺陷 · 0 误报',
		footer: 'GPT + Gemini · 3 轮讨论 · 墙钟约 22 分钟',
		labels: [
			['三轮互读辩论', '独立审查 · 举证反驳 · 修订'],
			['共同盲区', 'serverTime 毫秒 vs expiresAt 秒'],
			['2 条误报归零', '第 3 轮双方弃用 · 0 次放弃真缺陷'],
			['留下 3 个原代码真缺陷', '并集 2 个 · 交集 0 个'],
		],
	},
	{
		path: '/blog/unseen-noodles/',
		title: "Shicang: Noodles I Can't See Are Noodles I Don't Have",
		description:
			'I kept a box of instant noodles, forgot what was at the bottom, and most of it expired. That is why I built Shicang, and why it still has a test to pass.',
		day: 25,
		status: '',
		points: [
			[351, 268],
			[878, 236],
			[454, 446],
			[936, 356],
		],
		headline: ["Noodles I can't see", "I don't have"],
		badge: 'Shicang · Origin',
		subtitle: 'Cardboard box → wooden shelves on my phone',
		footer: 'Still has one test to pass · remember to open it',
		labels: [
			['Hidden in the box', 'bottom packets forgotten & expired'],
			['Wooden shelves', 'VISIBLE', 'DAYS LEFT'],
			['Fruit under floor bags', 'blown over by the AC'],
			['Avocado · Expired 1 day', 'sample data · days left on each item'],
		],
	},
	{
		path: '/zh-hans/blog/unseen-noodles/',
		title: '食藏：看不见的泡面，等于没有泡面',
		description:
			'一箱泡面压在纸箱里，我看不见，就想不起来吃，最后大部分过期了。这是我做食藏的原因，以及它还没通过的考试。',
		day: 25,
		status: '',
		points: [
			[351, 268],
			[878, 236],
			[454, 446],
			[936, 356],
		],
		headline: ['看不见的泡面', '等于没有'],
		badge: '食藏 · 缘起',
		subtitle: '从大纸箱和地板塑料袋，搬到手机木货架上',
		footer: '还剩一道考验 · 记得自己点开看',
		labels: [
			['箱底盲区', '最早放进去的压在最底下过期'],
			['手机木质货架', '一眼可见', '剩余天数'],
			['塑料袋盖住的水果', '空调一吹盖上就忘了吃'],
			['牛油果 · 已过期 1 天', '示例数据 · 每件标明剩余天数'],
		],
	},
	{
		path: '/projects/pantry/',
		title: 'Shicang: A Home Pantry Inventory System',
		description:
			'Moved from a double-click, LAN-only single-file app to a cloud PWA on Cloudflare: I can check what is at home from the supermarket over 4G, and nobody who is not signed in gets any data.',
		day: 13,
		status: 'Active',
		points: [
			[522, 301],
			[890, 288],
			[612, 412],
			[1066, 384],
		],
		headline: ['Shicang', 'Home Pantry'],
		badge: 'Shicang · Cloud',
		subtitle: 'Check home stock in store, even offline',
		footer: 'Cloudflare free tier · Read-only offline · Bilingual',
		labels: [
			['Checked over 4G in store', 'signed in · latest online data'],
			['3 storage zones', 'room temperature · fridge · freezer'],
			['No sign-in, no data', '22 kinds of anonymous request blocked'],
			['Backup restored and checked', '139 rows · 70 photos matched'],
		],
	},
	{
		path: '/zh-hans/projects/pantry/',
		title: '食藏 · 家庭食品库存系统',
		description:
			'从双击即可运行的局域网单文件应用，迁移到 Cloudflare 上的云端 PWA：手机在超市用 4G 也能查家里库存，未登录拿不到任何数据。',
		day: 13,
		status: '进行中',
		points: [
			[522, 301],
			[890, 288],
			[612, 412],
			[1066, 384],
		],
		headline: ['食藏', '家庭食品库存'],
		badge: '食藏 · 云端版',
		subtitle: '在超市用手机查家里库存，断网也能看',
		footer: 'Cloudflare 免费额度 · 离线只读 · 中英双语',
		labels: [
			['在超市用 4G 查', '登录后看线上最新数据'],
			['三个存储区', '常温 · 冷藏 · 冷冻'],
			['没登录，拿不到数据', '22 种匿名请求全被拦下'],
			['备份真的还原过', '139 行数据 · 70 张照片一致'],
		],
	},
	{
		path: '/projects/hok-analysis/',
		title: 'Honor of Kings: Personal Match Data Analysis',
		description:
			'I added a Peak Tournament analysis module to an open-source match dashboard, then tested a hunch that we win less when teammates pick meta heroes. A pre-registered test on 468 games from five friends found no association (p = 0.91).',
		day: 13,
		status: 'Active',
		points: [
			[367, 252],
			[941, 224],
			[512, 518],
			[742, 595],
		],
		headline: ['Honor of Kings', 'My Match Data'],
		badge: 'Match Data Analysis',
		subtitle: 'Meta picks vs wins: 468 games, no link found',
		footer: 'Open-source base · Numbers recomputed',
		labels: [
			['Hypothesis written first', 'pre-registered · 22 meta heroes'],
			['Win rates nearly flat', '57.2% – 59.5%'],
			['468 roaming games', '5 friends · Peak Tournament'],
			['No association found', 'p = 0.91 · OR 1.01 (0.84–1.22)'],
		],
	},
	{
		path: '/zh-hans/projects/hok-analysis/',
		title: '王者荣耀个人对局数据分析',
		description:
			'我在开源战绩看板上新增了巅峰赛分析系统，并检验了一个直觉：队友选版本强势英雄，我们反而不太赢。用 5 位朋友的 468 场对局做预注册检验，没有发现关联（p = 0.91）。',
		day: 13,
		status: '进行中',
		points: [
			[367, 252],
			[941, 224],
			[512, 518],
			[742, 595],
		],
		headline: ['王者荣耀', '个人对局分析'],
		badge: '对局数据分析',
		subtitle: '队友选强势英雄更难赢？468 场，未发现关联',
		footer: '基于开源看板 · 新增巅峰赛分析 · 数字独立复算',
		labels: [
			['先写假设，再看数据', '预注册 · 22 个强势英雄'],
			['四组胜率几乎持平', '57.2% – 59.5%'],
			['468 场游走对局', '5 位朋友 · 本赛季巅峰赛'],
			['未发现关联', 'p = 0.91 · OR 1.01（0.84–1.22）'],
		],
	},
	{
		path: '/projects/b2b-website-rectification/',
		title: 'Rectifying a B2B Export Website with a Multi-AI Workflow',
		description:
			"I led the cleanup of an OEM manufacturer's English and Chinese product sites, cutting each from 218 listings to 37 product pages with nothing deleted by mistake. AI agents planned, executed and reviewed the work, with the closest review on deletions, large batches and public wording.",
		day: 13,
		status: 'Archived',
		points: [
			[346, 224],
			[910, 323],
			[286, 416],
			[746, 563],
		],
		headline: ['Multi-AI workflow', 'B2B site cleanup'],
		badge: 'B2B Site Cleanup',
		subtitle: '218 → 37 pages per site · 0 deleted by mistake',
		footer: 'Human-approved · AI-executed · Before/after review',
		labels: [
			['218 listings per site', 'duplicates · made-up specs'],
			['37 product pages', '3 top-level categories'],
			['6 approved batches', '183 per site · 0 by mistake'],
			['English and Chinese sites', 'brand field unified on 72 pages'],
		],
	},
	{
		path: '/zh-hans/projects/b2b-website-rectification/',
		title: '用多 AI 工作流整改一个 B2B 外贸网站',
		description:
			'我负责清理一家 OEM 制造商的中英文产品网站，每个站从 218 条 listing 精简到 37 个产品页，没有误删。规划、执行和审核由 AI agent 分工完成，删除、大批量改动和对外文案重点审核。',
		day: 13,
		status: '已归档',
		points: [
			[346, 224],
			[910, 323],
			[286, 416],
			[746, 563],
		],
		headline: ['多 AI 工作流', '整改外贸网站'],
		badge: '外贸网站整改',
		subtitle: '每站 218 → 37 页 · 0 误删',
		footer: '人来审批 · AI 执行 · 对照前后数据审核',
		labels: [
			['每站 218 条 listing', '重复 · 编造参数 · 无证声明'],
			['留下 37 个产品页', '三个一级分类'],
			['分 6 批审批删除', '每站 183 条 · 0 误删'],
			['中英文两个站', '72 个页面品牌字段统一'],
		],
	},
];

for (const [section, lang] of [
	['blog', 'en'],
	['blog', 'zh-hans'],
	['projects', 'en'],
	['projects', 'zh-hans'],
] as const) {
	const path = (lang === 'en' ? '/' : '/zh-hans/') + section + '/';
	const entries = expected.filter((e) => e.path.startsWith(path));
	const htmlLang = lang === 'en' ? 'en' : 'zh-Hans';
	test(path + ' localized cards and full-card links', async ({ page }) => {
		await page.route(
			(url) => url.hostname !== 'localhost',
			(r) => r.abort(),
		);
		await page.goto(path);
		const rows = page.locator('[data-banner]');
		await expect(rows).toHaveCount(entries.length);
		expect(
			await rows
				.locator('img')
				.evaluateAll((images) => images.map((i) => i.getAttribute('loading'))),
		).toEqual(entries.map((_, i) => (i ? 'lazy' : 'eager')));
		for (const e of entries) {
			const row = rows.filter({ has: page.locator(`h2 a[href="${e.path}"]`) });
			await expect(row).toHaveAttribute('lang', htmlLang);
			await expect(row.locator('a')).toHaveCount(1);
			await expect(row.locator('a')).toHaveText(e.title);
			await expect(row.locator('a')).toHaveAttribute('lang', htmlLang);
			await expect(row.locator('h2')).toHaveCSS(
				'font-family',
				lang === 'en' ? /^(?!.*KingHwa)/ : /KingHwa/,
			);
			await expect(row.locator('.headline')).toHaveAttribute(
				'aria-hidden',
				'true',
			);
			await expect(row.locator('.headline div')).toHaveText(e.headline);
			await expect(row.locator('.category span')).toHaveText([
				e.badge,
				...(e.status ? ['· ' + e.status] : []),
			]);
			await expect(row.locator('.active')).toHaveCount(
				['Active', '进行中'].includes(e.status) ? 1 : 0,
			);
			await expect(row.locator('small')).toHaveCount(0);
			await expect(row.locator('.subtitle')).toHaveText(e.subtitle);
			await expect(row.locator('.footnote')).toHaveText(e.footer);
			await expect(row.locator('.callout')).toHaveCount(4);
			for (const [i, label] of e.labels.entries())
				await expect(
					row.locator('.callout').nth(i).locator('strong,em,i'),
				).toHaveText(label);
			const dateIso = e.date ?? `2026-12-${e.day}`;
			const [year, month, day] = dateIso.split('-').map(Number);
			const months = [
				'Jan',
				'Feb',
				'Mar',
				'Apr',
				'May',
				'Jun',
				'Jul',
				'Aug',
				'Sep',
				'Oct',
				'Nov',
				'Dec',
			];
			const date =
				lang === 'en'
					? `${months[month - 1]} ${day}, ${year}`
					: `${year}年${month}月${day}日`;
			await expect(row.locator('time')).toHaveAttribute(
				'datetime',
				`${dateIso}T00:00:00.000Z`,
			);
			await expect(row.locator('time')).toHaveText(date);
			await expect(row.locator('p')).toHaveText(date + ' · ' + e.description);
			const img = row.locator('img');
			await expect(img).toHaveAttribute('alt', '');
			await expect(img).toHaveAttribute('srcset', /1280w/);
			await expect(img).toHaveCSS('border-width', '0px');
			await row.locator('a').focus();
			await expect(row).toHaveCSS('outline-style', 'solid');
			await row.click({ position: { x: 18, y: 18 } });
			await expect(page).toHaveURL(e.path);
			await page.goBack();
		}
	});
	for (const blocked of [false, true])
		test(path + ' geometry, fonts blocked: ' + blocked, async ({ page }) => {
			await page.route('**/*', (r) =>
				(r.request().resourceType() === 'font' && blocked) ||
				!['localhost', 'fonts.randolphfreestyle.com'].includes(
					new URL(r.request().url()).hostname,
				)
					? r.abort()
					: r.continue(),
			);
			// The font host only serves the live origin, so without this Chinese text is measured in a fallback font.
			if (!blocked)
				await page.route('https://fonts.randolphfreestyle.com/**', serveFont);
			await page.goto(path);
			if (!blocked && lang !== 'en')
				expect(
					await page.evaluate(async () => {
						await document.fonts.ready;
						const faces = [...document.fonts].filter((f) =>
							f.family.includes('KingHwa'),
						);
						return [
							faces.some((f) => f.status === 'loaded'),
							faces.some((f) => f.status === 'error'),
						];
					}),
				).toEqual([true, false]);
			for (const width of [
				1440, 1280, 1235, 1220, 1219, 820, 768, 760, 759, 390, 360,
			]) {
				await page.setViewportSize({ width, height: 900 });
				const errors = await page.evaluate(async (entries) => {
					document.body.getBoundingClientRect();
					await document.fonts.ready;
					const errors: string[] = [];
					if (document.documentElement.scrollWidth > innerWidth)
						errors.push('overflow');
					const desktop = innerWidth >= 1220;
					for (const card of document.querySelectorAll<HTMLElement>(
						'[data-banner]',
					)) {
						const q = (selector: string) =>
							card.querySelector<HTMLElement>(selector)!;
						const box = card.getBoundingClientRect();
						const href = q('a').getAttribute('href');
						const fail = (reason: string) => errors.push(href + ' ' + reason);
						if (
							box.left !==
							document.querySelector('h1')!.getBoundingClientRect().left
						)
							fail('alignment');
						if (
							q('.leaders').checkVisibility() !== desktop ||
							q('.footnote').checkVisibility() !== desktop
						)
							fail('desktop details');
						const labels = [...card.querySelectorAll('.callout')].map((el) =>
							el.getBoundingClientRect(),
						);
						if (
							!desktop &&
							(labels[0].top < q('p').getBoundingClientRect().bottom ||
								(labels[0].top === labels[1].top) !== innerWidth >= 760)
						)
							fail('columns');
						const nodes = [
							...card.querySelectorAll(
								'.headline div,.subtitle,.category,h2,p,.callout,.footnote',
							),
						].filter((n) => n.checkVisibility());
						for (const [i, n] of nodes.entries()) {
							const a = n.getBoundingClientRect();
							if (
								a.left < box.left ||
								a.right > box.right ||
								a.top < box.top ||
								a.bottom > box.bottom ||
								n.scrollWidth > n.clientWidth + 1
							)
								fail('overflow ' + n.className);
							for (const other of nodes.slice(i + 1)) {
								const b = other.getBoundingClientRect();
								if (
									a.left < b.right &&
									b.left < a.right &&
									a.top < b.bottom &&
									b.top < a.bottom
								)
									fail(n.className + ' overlaps ' + other.className);
							}
						}
						for (const n of card.querySelectorAll('*'))
							if (
								n.checkVisibility() &&
								[...n.childNodes].some(
									(t) => t.nodeType === 3 && t.textContent?.trim(),
								) &&
								parseFloat(getComputedStyle(n).fontSize) < 14
							)
								fail('small ' + n.className);
						for (const n of card.querySelectorAll(
							'.headline div,h2 a,.subtitle',
						)) {
							const range = document.createRange();
							range.selectNodeContents(n);
							if (
								n.closest('.headline') &&
								n.clientHeight > parseFloat(getComputedStyle(n).fontSize) * 1.5
							)
								fail('headline wrapped');
							if (!card.lang.startsWith('zh')) continue;
							const walk = document.createTreeWalker(n, NodeFilter.SHOW_TEXT);
							const chars: { node: Node; index: number }[] = [];
							while (walk.nextNode())
								for (let i = 0; i < walk.currentNode.textContent!.length; i++)
									chars.push({ node: walk.currentNode, index: i });
							for (const m of n.textContent!.matchAll(
								/[^，：？·\s]+[，：？]?/gu,
							)) {
								const start = chars[m.index!],
									end = chars[m.index! + m[0].length - 1];
								range.setStart(start.node, start.index);
								range.setEnd(end.node, end.index + 1);
								if (
									range.getBoundingClientRect().height >
									parseFloat(getComputedStyle(n).fontSize) * 1.6
								)
									fail('split ' + m[0]);
							}
						}
						if (!desktop) continue;
						const img = q('img').getBoundingClientRect();
						const lines =
							card.querySelectorAll<SVGPathElement>('.leaders path');
						if (lines.length !== 4) fail('line count');
						entries
							.find((e) => e.path === href)!
							.points.forEach(([x, y], i) => {
								const line = lines[i],
									matrix = line.getScreenCTM()!;
								const a = line.getPointAtLength(0).matrixTransform(matrix),
									b = line
										.getPointAtLength(line.getTotalLength())
										.matrixTransform(matrix);
								const label = labels[i];
								if (
									Math.abs(a.y - (i < 2 ? label.bottom : label.top)) > 3 ||
									a.x < label.left ||
									a.x > label.right
								)
									fail('start ' + i + ' ' + a.y + ' ' + label.bottom);
								if (
									Math.hypot(
										b.x - img.left - (x * img.width) / 1280,
										b.y - img.top - (y * img.height) / 800,
									) > 3
								)
									fail('end ' + i);
							});
					}
					return errors;
				}, entries);
				expect.soft(errors, width + 'px').toEqual([]);
			}
			// On phones the whole diorama fits inside its card.
			for (const width of [360, 390, 430]) {
				await page.setViewportSize({ width, height: 900 });
				const clipped = await page
					.locator('[data-banner]')
					.evaluateAll((cards) =>
						Promise.all(
							cards.map(async (card) => {
								const img = card.querySelector('img')!;
								img.loading = 'eager';
								// Resizing can swap the responsive source, which rejects a decode in progress.
								let src: string;
								do {
									src = img.currentSrc;
									await img.decode().catch((error) => {
										if (src === img.currentSrc) throw error;
									});
								} while (src !== img.currentSrc);
								const canvas = document.createElement('canvas');
								const w = (canvas.width = img.naturalWidth);
								const h = (canvas.height = img.naturalHeight);
								const context = canvas.getContext('2d')!;
								context.drawImage(img, 0, 0);
								const { data } = context.getImageData(0, 0, w, h);
								let first = w,
									last = 0;
								for (let i = 3; i < data.length; i += 4)
									if (data[i] > 128) {
										const x = ((i - 3) / 4) % w;
										first = Math.min(first, x);
										last = Math.max(last, x + 1);
									}
								const box = card.getBoundingClientRect(),
									r = img.getBoundingClientRect();
								return first < last &&
									r.left + (first * r.width) / w >= box.left &&
									r.left + (last * r.width) / w <= box.right
									? ''
									: card.querySelector('a')!.pathname;
							}),
						),
					);
				expect.soft(clipped.filter(Boolean), width + 'px clipped').toEqual([]);
			}
			// Without Chinese fonts glyphs can be much narrower. Lines must still start on their labels.
			await page.setViewportSize({ width: 1440, height: 900 });
			await page.addStyleTag({ content: '.callout { letter-spacing: -4px }' });
			const loose = await page.locator('[data-banner]').evaluateAll(cards => cards.flatMap(card => {
				const labels = [...card.querySelectorAll('.callout')].map(label => label.getBoundingClientRect());
				return [...card.querySelectorAll<SVGPathElement>('.leaders path')].flatMap((line, i) => {
					const { x } = line.getPointAtLength(0).matrixTransform(line.getScreenCTM()!);
					return x < labels[i].left || x > labels[i].right ? [card.querySelector('a')!.pathname + ' ' + i] : [];
				});
			}));
			expect(loose).toEqual([]);
		});
	for (const colorScheme of ['light', 'dark'] as const) {
		test(`${path} ${colorScheme} system, manual override, print and accessibility`, async ({
			page,
		}) => {
			await page.route(
				(url) => url.hostname !== 'localhost',
				(route) => route.abort(),
			);
			await page.emulateMedia({ colorScheme });
			await page.goto(path);
			const img = page.locator('[data-banner] img').first();
			const dark = 'brightness(0.88)';
			await expect(img).toHaveCSS(
				'filter',
				colorScheme === 'dark' ? dark : 'none',
			);
			expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
			const override = colorScheme === 'light' ? 'dark' : 'light';
			await page.locator(`[data-theme-option="${override}"]`).click();
			await expect(img).toHaveCSS(
				'filter',
				override === 'dark' ? dark : 'none',
			);
			await page.emulateMedia({ media: 'print' });
			await expect(img).toHaveCSS('filter', 'none');
			await expect(page.locator('body')).toHaveCSS(
				'background-color',
				'rgb(250, 248, 243)',
			);
		});
	}
}
