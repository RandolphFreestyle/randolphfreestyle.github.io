import type { ImageMetadata } from 'astro';
import type { Locale } from '../i18n';

export const icons = {
	shield:
		'<path d="M12 2 21 5.500v6c0 5.500-4 9-9 10.500-5-1.500-9-5-9-10.500v-6z"/><path d="m8 12 3 3 5.500-6"/>',
	box: '<path d="M3 4h18v5H3zM5 9v11h14V9M9.500 13h5"/>',
	chat: '<path d="M3 4h13v9H9l-3.500 3v-3H3zM18.500 8.500H21v9h-2V20l-3-2.500h-5"/>',
	shelf:
		'<path d="M4 3v18M20 3v18M4 9h16M4 17h16M7.500 9V5.500h4V9M12.500 17v-4h4v4"/>',
	chart: '<path d="M3 21h18M6 17v-5M11 17V6M16 17v-8M21 17V4"/>',
	pen: '<path d="M4 20l1-5L16 4l4 4L9 19zM13.500 6.500l4 4"/>',
	grid: '<path d="M4 4h6.500v6.500H4zM13.500 4H20v6.500h-6.500zM4 13.500h6.500V20H4zM13.500 13.500H20V20h-6.500z"/>',
	check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
	alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16v.500"/>',
	layers: '<path d="m12 3 9 5-9 5-9-5zM3 12.500l9 5 9-5M3 17l9 5 9-5"/>',
};
type Icon = keyof typeof icons;
type Callout = { title: string } & (
	| { sub: string; pills?: never }
	| { pills: { text: string; tone: string }[]; sub?: never }
);
interface Copy {
	badge: string;
	headline: [string, string];
	subtitle: string;
	footer: string;
	callouts: Callout[];
}
interface Banner {
	icon: Icon;
	cardIcons: (Icon | null)[];
	tones: ('ink' | 'orange' | 'accent')[];
	points: [number, number][];
	locales: Partial<Record<Locale, Copy>>;
}

const subtitleSizes: Record<string, string> = {
	'29 queued · 6 hit a stop condition · 0 accidental deletes': '18.5px',
	'366 pages deleted · 6 trial pages · 0 restores on record': '19px',
	'队友选强势英雄更难赢？468 场，未发现关联': '20px',
};

// Line width in em including icon and padding, English then Chinese.
const measures: Record<string, [number, number]> = {
	'blog/roles-not-tools': [5.4, 5.4],
	'blog/backup-before-delete': [8.7, 6.4],
	'blog/review-meeting-room': [7.6, 8.4],
	'blog/unseen-noodles': [7.6, 6.1],
	'blog/preregistered-hok-test': [7.0, 6.4],
	'projects/pantry': [6.9, 7.4],
	'projects/hok-analysis': [7.8, 7.4],
	'projects/b2b-website-rectification': [8.15, 7.4],
};
const banners: Record<string, Banner> = {
	'blog/roles-not-tools': {
		icon: 'shield',
		points: [
			[289, 327],
			[527, 342],
			[421, 294],
			[895, 454],
		],
		tones: ['orange', 'ink', 'ink', 'accent'],
		cardIcons: [null, null, null, 'check'],
		locales: {
			'zh-hans': {
				headline: ['角色，', '而非工具'],
				badge: '多 AI 线上运维',
				subtitle: '29 个任务 · 6 个曾触发停止 · 0 误删',
				footer: '人工审批 · 文件存状态 · 六周实录',
				callouts: [
					{
						title: '规划与审核 · Claude',
						sub: '写任务 · 停止规则 · 查文件 diff',
					},
					{
						title: '后台执行 · GPT (Codex)',
						pills: [
							{ text: '24/29 完成', tone: 'green' },
							{ text: '6 个曾触发停止', tone: 'orange' },
						],
					},
					{ title: '状态存在文件里', sub: 'AGENTS.md · JSON 备份' },
					{
						title: '218 → 37 页 · 1 处检查漏洞',
						sub: '线上抽查 · 曾改到不可见字段',
					},
				],
			},
			'zh-hant': {
				headline: ['角色，', '而非工具'],
				badge: '多 AI 正式維運',
				subtitle: '29 個任務 · 6 個曾觸發停止 · 0 誤刪',
				footer: '人工核准 · 檔案存狀態 · 六週實錄',
				callouts: [
					{
						title: '規劃與審核 · Claude',
						sub: '寫任務 · 停止規則 · 查檔案 diff',
					},
					{
						title: '後台執行 · GPT (Codex)',
						pills: [
							{ text: '24/29 完成', tone: 'green' },
							{ text: '6 個曾觸發停止', tone: 'orange' },
						],
					},
					{ title: '狀態存在檔案裡', sub: 'AGENTS.md · JSON 備份' },
					{
						title: '218 → 37 頁 · 1 處檢查漏洞',
						sub: '正式抽查 · 曾改到不可見欄位',
					},
				],
			},
			en: {
				headline: ['Roles,', 'Not Tools'],
				badge: 'Live CMS Ops',
				subtitle: '29 queued · 6 hit a stop condition · 0 accidental deletes',
				footer: 'Human-approved · File-backed state · 6 weeks',
				callouts: [
					{
						title: 'Planner & Reviewer · Claude',
						sub: 'tasks · stop rules · file diff',
					},
					{
						title: 'Executor · GPT (Codex)',
						pills: [
							{ text: '24/29 DONE', tone: 'green' },
							{ text: '6 HIT A STOP', tone: 'orange' },
						],
					},
					{ title: 'State on disk', sub: 'AGENTS.md · JSON backups' },
					{
						title: '218 → 37 pages · 1 check gap',
						sub: 'verified live · hidden field missed',
					},
				],
			},
		},
	},
	'blog/backup-before-delete': {
		icon: 'box',
		points: [
			[572, 219],
			[813, 390],
			[400, 485],
			[947, 482],
		],
		tones: ['orange', 'ink', 'ink', 'accent'],
		cardIcons: [null, null, null, 'alert'],
		locales: {
			'zh-hans': {
				headline: ['先弄清恢复，', '再决定备份'],
				badge: '备份与试删',
				subtitle: '共删 366 页 · 先试删 6 页 · 0 次恢复记录',
				footer: '每页均存文字 JSON · 图片遇 403 放弃',
				callouts: [
					{ title: '连图片备份 · 403', sub: '5 种做法试了一天，放弃' },
					{
						title: '先试删 6 页',
						pills: [
							{ text: '已存文字', tone: 'green' },
							{ text: '进已删除栏', tone: 'orange' },
						],
					},
					{ title: '只存文字 JSON', sub: '166 页当晚存完' },
					{ title: '删完 366 页 · 1 个大漏洞', sub: '没有一次真正恢复的记录' },
				],
			},
			en: {
				headline: ['Plan the restore', 'before the backup'],
				badge: 'Backup & Delete',
				subtitle: '366 pages deleted · 6 trial pages · 0 restores on record',
				footer: 'Text JSON backed up · Images skipped after 403',
				callouts: [
					{
						title: 'Image backup · HTTP 403',
						sub: '5 attempts over ~1 day · stopped',
					},
					{
						title: 'Trial run · 6 pages',
						pills: [
							{ text: 'TEXT SAVED', tone: 'green' },
							{ text: 'IN DELETED LIST', tone: 'orange' },
						],
					},
					{
						title: 'Text JSON first',
						sub: '166 pages · finished that evening',
					},
					{
						title: '366 deleted · 1 big hole',
						sub: 'no real restore on record',
					},
				],
			},
		},
	},
	'blog/review-meeting-room': {
		icon: 'chat',
		points: [
			[634, 379],
			[860, 203],
			[525, 487],
			[868, 444],
		],
		tones: ['ink', 'orange', 'ink', 'accent'],
		cardIcons: [null, null, null, 'check'],
		locales: {
			'zh-hans': {
				headline: ['两个 AI 审代码', '开会还是汇总？'],
				badge: '三轮会议室',
				subtitle: '11/12 埋点 · 3 个原代码真缺陷 · 0 误报',
				footer: 'GPT + Gemini · 3 轮讨论 · 墙钟约 22 分钟',
				callouts: [
					{ title: '三轮互读辩论', sub: '独立审查 · 举证反驳 · 修订' },
					{ title: '共同盲区', sub: 'serverTime 毫秒 vs expiresAt 秒' },
					{ title: '2 条误报归零', sub: '第 3 轮双方弃用 · 0 次放弃真缺陷' },
					{ title: '留下 3 个原代码真缺陷', sub: '并集 2 个 · 交集 0 个' },
				],
			},
			en: {
				headline: ['Two AI reviewers:', 'meet or merge?'],
				badge: 'Meeting Room',
				subtitle: '11/12 planted · 3 real bugs · 0 false positives',
				footer: 'GPT + Gemini · 3 rounds · ~22 min wall clock',
				callouts: [
					{ title: '3-round debate', sub: 'read · challenge · revise' },
					{
						title: 'Shared blind spot',
						sub: 'serverTime (ms) vs expiresAt (s)',
					},
					{
						title: '2 false positives cut',
						sub: 'dropped in round 3 · 0 real bugs lost',
					},
					{ title: '3 real bugs kept', sub: 'union 2 · intersection 0' },
				],
			},
		},
	},
	'blog/unseen-noodles': {
		icon: 'shelf',
		points: [
			[351, 268],
			[878, 236],
			[454, 446],
			[936, 356],
		],
		tones: ['orange', 'accent', 'ink', 'accent'],
		cardIcons: [null, null, null, 'alert'],
		locales: {
			'zh-hans': {
				headline: ['看不见的泡面', '等于没有'],
				badge: '食藏 · 缘起',
				subtitle: '从大纸箱和地板塑料袋，搬到手机木货架上',
				footer: '还剩一道考验 · 记得自己点开看',
				callouts: [
					{ title: '箱底盲区', sub: '最早放进去的压在最底下过期' },
					{
						title: '手机木质货架',
						pills: [
							{ text: '一眼可见', tone: 'green' },
							{ text: '剩余天数', tone: 'neutral' },
						],
					},
					{ title: '塑料袋盖住的水果', sub: '空调一吹盖上就忘了吃' },
					{ title: '牛油果 · 已过期 1 天', sub: '示例数据 · 每件标明剩余天数' },
				],
			},
			en: {
				headline: ["Noodles I can't see", "I don't have"],
				badge: 'Shicang · Origin',
				subtitle: 'Cardboard box → wooden shelves on my phone',
				footer: 'Still has one test to pass · remember to open it',
				callouts: [
					{
						title: 'Hidden in the box',
						sub: 'bottom packets forgotten & expired',
					},
					{
						title: 'Wooden shelves',
						pills: [
							{ text: 'VISIBLE', tone: 'green' },
							{ text: 'DAYS LEFT', tone: 'neutral' },
						],
					},
					{ title: 'Fruit under floor bags', sub: 'blown over by the AC' },
					{
						title: 'Avocado · Expired 1 day',
						sub: 'sample data · days left on each item',
					},
				],
			},
		},
	},
	'blog/preregistered-hok-test': {
		icon: 'alert',
		points: [
			[450, 290],
			[862, 209],
			[495, 533],
			[825, 509],
		],
		tones: ['orange', 'ink', 'ink', 'accent'],
		cardIcons: [null, null, null, 'alert'],
		locales: {
			'zh-hans': {
				headline: ['规则写死了，', '还是出偏差'],
				badge: '预注册检验',
				subtitle: '2 项假设都没通过 · 4 处偏差有据可查',
				footer: '我提假设 · Claude 设计和复算 · GPT 跑检验',
				callouts: [
					{ title: '名单错了一个字', sub: 'p 值 0.61 → 0.91 · 结论不变' },
					{ title: '数据比规则早 38 秒', sub: '先导完才定稿 · 无外部时间戳' },
					{ title: '从“我”变成 5 位朋友', sub: '468 场 · 我自己 0 场' },
					{ title: '张飞的结果漏写了', sub: '20 / 29 场 · p = 0.16' },
				],
			},
			en: {
				headline: ['Rules locked,', 'still four slips'],
				badge: 'Pre-registered',
				subtitle: '2 hypotheses, 0 held up · 4 deviations on record',
				footer: 'My hypotheses · Claude designed · GPT ran it',
				callouts: [
					{
						title: 'One wrong character',
						sub: 'p 0.61 → 0.91 · same verdict',
					},
					{
						title: 'Data came in 38 s early',
						sub: 'imported before the rules were final',
					},
					{
						title: 'From me to five friends',
						sub: '468 games · 0 of my own',
					},
					{
						title: 'Zhang Fei left out',
						sub: '20 of 29 games · p = 0.16',
					},
				],
			},
		},
	},
	'projects/pantry': {
		icon: 'shelf',
		points: [
			[522, 301],
			[890, 288],
			[612, 412],
			[1066, 384],
		],
		tones: ['orange', 'ink', 'ink', 'accent'],
		cardIcons: [null, null, null, 'check'],
		locales: {
			'zh-hans': {
				headline: ['食藏', '家庭食品库存'],
				badge: '食藏 · 云端版',
				subtitle: '在超市用手机查家里库存，断网也能看',
				footer: 'Cloudflare 免费额度 · 离线只读 · 中英双语',
				callouts: [
					{ title: '在超市用 4G 查', sub: '登录后看线上最新数据' },
					{ title: '三个存储区', sub: '常温 · 冷藏 · 冷冻' },
					{ title: '没登录，拿不到数据', sub: '22 种匿名请求全被拦下' },
					{ title: '备份真的还原过', sub: '139 行数据 · 70 张照片一致' },
				],
			},
			en: {
				headline: ['Shicang', 'Home Pantry'],
				badge: 'Shicang · Cloud',
				subtitle: 'Check home stock in store, even offline',
				footer: 'Cloudflare free tier · Read-only offline · Bilingual',
				callouts: [
					{
						title: 'Checked over 4G in store',
						sub: 'signed in · latest online data',
					},
					{
						title: '3 storage zones',
						sub: 'room temperature · fridge · freezer',
					},
					{
						title: 'No sign-in, no data',
						sub: '22 kinds of anonymous request blocked',
					},
					{
						title: 'Backup restored and checked',
						sub: '139 rows · 70 photos matched',
					},
				],
			},
		},
	},
	'projects/hok-analysis': {
		icon: 'chart',
		points: [
			[367, 252],
			[941, 224],
			[512, 518],
			[742, 595],
		],
		tones: ['orange', 'ink', 'ink', 'accent'],
		cardIcons: [null, null, null, 'check'],
		locales: {
			'zh-hans': {
				headline: ['王者荣耀', '个人对局分析'],
				badge: '对局数据分析',
				subtitle: '队友选强势英雄更难赢？468 场，未发现关联',
				footer: '基于开源看板 · 新增巅峰赛分析 · 数字独立复算',
				callouts: [
					{ title: '先写假设，再看数据', sub: '预注册 · 22 个强势英雄' },
					{ title: '四组胜率几乎持平', sub: '57.2% – 59.5%' },
					{ title: '468 场游走对局', sub: '5 位朋友 · 本赛季巅峰赛' },
					{ title: '未发现关联', sub: 'p = 0.91 · OR 1.01（0.84–1.22）' },
				],
			},
			en: {
				headline: ['Honor of Kings', 'My Match Data'],
				badge: 'Match Data Analysis',
				subtitle: 'Meta picks vs wins: 468 games, no link found',
				footer: 'Open-source base · Numbers recomputed',
				callouts: [
					{
						title: 'Hypothesis written first',
						sub: 'pre-registered · 22 meta heroes',
					},
					{ title: 'Win rates nearly flat', sub: '57.2% – 59.5%' },
					{ title: '468 roaming games', sub: '5 friends · Peak Tournament' },
					{
						title: 'No association found',
						sub: 'p = 0.91 · OR 1.01 (0.84–1.22)',
					},
				],
			},
		},
	},
	'projects/b2b-website-rectification': {
		icon: 'box',
		points: [
			[346, 224],
			[910, 323],
			[286, 416],
			[746, 563],
		],
		tones: ['orange', 'ink', 'ink', 'accent'],
		cardIcons: [null, null, null, 'check'],
		locales: {
			'zh-hans': {
				headline: ['多 AI 工作流', '整改外贸网站'],
				badge: '外贸网站整改',
				subtitle: '每站 218 → 37 页 · 0 误删',
				footer: '人来审批 · AI 执行 · 对照前后数据审核',
				callouts: [
					{ title: '每站 218 条 listing', sub: '重复 · 编造参数 · 无证声明' },
					{ title: '留下 37 个产品页', sub: '三个一级分类' },
					{ title: '分 6 批审批删除', sub: '每站 183 条 · 0 误删' },
					{ title: '中英文两个站', sub: '72 个页面品牌字段统一' },
				],
			},
			en: {
				headline: ['Multi-AI workflow', 'B2B site cleanup'],
				badge: 'B2B Site Cleanup',
				subtitle: '218 → 37 pages per site · 0 deleted by mistake',
				footer: 'Human-approved · AI-executed · Before/after review',
				callouts: [
					{ title: '218 listings per site', sub: 'duplicates · made-up specs' },
					{ title: '37 product pages', sub: '3 top-level categories' },
					{ title: '6 approved batches', sub: '183 per site · 0 by mistake' },
					{
						title: 'English and Chinese sites',
						sub: 'brand field unified on 72 pages',
					},
				],
			},
		},
	},
};

const images = import.meta.glob<ImageMetadata>('../assets/banners/*.webp', {
	eager: true,
	import: 'default',
});

const textWidth = (text: string, cjk: number, latin: number) =>
	[...text].reduce((sum, ch) => sum + (ch > '\u2e7f' ? cjk : latin), 0);

export function getBanner(
	section: 'blog' | 'projects',
	slug: string,
	lang: Locale,
) {
	const image = images[`../assets/banners/${slug}.webp`];
	if (!image) return null;
	const banner = banners[`${section}/${slug}`];
	const copy = banner?.locales[lang];
	const measure = measures[`${section}/${slug}`]?.[lang === 'en' ? 0 : 1];
	if (
		!measure ||
		!copy?.badge ||
		!copy.subtitle ||
		!copy.footer ||
		!copy.headline?.[0] ||
		!copy.headline[1] ||
		copy.callouts?.length !== 4 ||
		copy.callouts.some(
			(c) =>
				!c.title ||
				!(c.sub || (c.pills?.length && c.pills.every((p) => p.text))),
		)
	) {
		throw new Error(`Missing banner copy for ${section}/${slug} (${lang})`);
	}
	// Desktop image is 850px wide at (412,-30) in a 1158px card. Labels keep one
	// fixed edge and are never narrower than the estimate, whatever font is used.
	const lines = banner.points.map(([px, py], i) => {
		const x = 412 + (px * 850) / 1280,
			y = -30 + (py * 850) / 1280;
		const { title, sub = '' } = copy.callouts[i];
		const width = 31 + Math.max(textWidth(title, 18, 7.5), textWidth(sub, 14, 7.5));
		const left = i % 2 ? 1134 - width : i === 0 ? 476 : 440;
		const sx = Math.max(left + 12, Math.min(left + width - 12, x));
		const sy = i < 2 ? (copy.callouts[i].pills ? 92 : 85) : 378;
		return { x, y, width, path: `M${sx} ${sy}v${i < 2 ? 14 : -14}H${x}V${y}` };
	});
	return {
		image,
		points: banner.points,
		measure,
		subtitleSize: subtitleSizes[copy.subtitle],
		lines,
		icon: banner.icon,
		cardIcons: banner.cardIcons,
		tones: banner.tones,
		...copy,
	};
}
