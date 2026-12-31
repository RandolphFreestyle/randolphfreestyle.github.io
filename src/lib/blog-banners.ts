import type { ImageMetadata } from 'astro';
import type { Locale } from '../i18n';

interface Copy {
	badge: string;
	subtitle: string;
	labels: [string, string];
}

interface Banner {
	// Anchor positions in the original 1280 × 800 image.
	points: [[number, number], [number, number]];
	locales: Partial<Record<Locale, Copy>>;
}

const banners: Record<string, Banner> = {
	'blog/roles-not-tools': {
		points: [[289, 327], [895, 454]],
		locales: {
			'en': {
				badge: 'Live CMS Ops',
				subtitle: '29 queued · 6 hit a stop condition · 0 accidental deletes',
				labels: ['Planner & Reviewer · Claude', '218 → 37 pages · 1 check gap'],
			},
			'zh-hans': {
				badge: '多 AI 线上运维',
				subtitle: '29 个任务 · 6 个曾触发停止 · 0 误删',
				labels: ['规划与审核 · Claude', '218 → 37 页 · 1 处检查漏洞'],
			},
			'zh-hant': {
				badge: '多 AI 正式維運',
				subtitle: '29 個任務 · 6 個曾觸發停止 · 0 誤刪',
				labels: ['規劃與審核 · Claude', '218 → 37 頁 · 1 處檢查漏洞'],
			},
		},
	},
	'blog/backup-before-delete': {
		points: [[572, 219], [813, 390]],
		locales: {
			'en': {
				badge: 'Backup & Delete',
				subtitle: '366 pages deleted · 6 trial pages · 0 restores on record',
				labels: ['Image backup · HTTP 403', 'Trial run · 6 pages'],
			},
			'zh-hans': {
				badge: '备份与试删',
				subtitle: '共删 366 页 · 先试删 6 页 · 0 次恢复记录',
				labels: ['连图片备份 · 403', '先试删 6 页'],
			},
		},
	},
	'blog/review-meeting-room': {
		points: [[634, 379], [860, 203]],
		locales: {
			'en': {
				badge: 'Meeting Room',
				subtitle: '11/12 planted · 3 real bugs · 0 false positives',
				labels: ['3-round debate', 'Shared blind spot'],
			},
			'zh-hans': {
				badge: '三轮会议室',
				subtitle: '11/12 埋点 · 3 个原代码真缺陷 · 0 误报',
				labels: ['三轮互读辩论', '共同盲区'],
			},
		},
	},
	'blog/unseen-noodles': {
		points: [[351, 268], [878, 236]],
		locales: {
			'en': {
				badge: 'Shicang · Origin',
				subtitle: 'Cardboard box → wooden shelves on my phone',
				labels: ['Hidden in the box', 'Wooden shelves'],
			},
			'zh-hans': {
				badge: '食藏 · 缘起',
				subtitle: '从大纸箱和地板塑料袋，搬到手机木货架上',
				labels: ['箱底盲区', '手机木质货架'],
			},
		},
	},
	'projects/b2b-website-rectification': {
		points: [[346, 224], [910, 323]],
		locales: {
			'zh-hans': {
				badge: "外贸网站整改",
				subtitle: "每站 218 → 37 页 · 183 条审批删除 · 0 误删",
				labels: ["分 6 批审批删除", "三个一级分类"],
			},
			'en': {
				badge: "B2B Site Cleanup",
				subtitle: "218 → 37 pages per site · 183 approved deletions · 0 by mistake",
				labels: ["6 approved batches", "3 top-level categories"],
			},
		},
	},
	'projects/hok-analysis': {
		points: [[367, 252], [941, 224]],
		locales: {
			'zh-hans': {
				badge: "对局数据分析",
				subtitle: "队友选强势英雄更难赢？468 场，未发现关联",
				labels: ["先写假设，再看数据", "四组胜率几乎持平"],
			},
			'en': {
				badge: "Match Data Analysis",
				subtitle: "Do teammates' meta picks cost us wins? 468 games, no association found",
				labels: ["Hypothesis written first", "Win rates nearly flat"],
			},
		},
	},
	'projects/pantry': {
		points: [[522, 301], [890, 288]],
		locales: {
			'zh-hans': {
				badge: "食藏 · 云端版",
				subtitle: "在超市用手机查家里库存，断网也能看",
				labels: ["在超市用 4G 查", "家里的三个存储区"],
			},
			'en': {
				badge: "Shicang · Cloud",
				subtitle: "Check home stock from the supermarket; last sync readable offline",
				labels: ["Checked over 4G in store", "3 storage zones at home"],
			},
		},
	},
};

const images = import.meta.glob<ImageMetadata>('../assets/banners/*.webp', {
	eager: true,
	import: 'default',
});

export function getBanner(section: 'blog' | 'projects', slug: string, lang: Locale) {
	const image = images[`../assets/banners/${slug}.webp`];
	if (!image) return null;
	const banner = banners[`${section}/${slug}`];
	const copy = banner?.locales[lang];
	if (!copy?.badge || !copy.subtitle || !copy.labels?.[0] || !copy.labels[1]) {
		throw new Error(`Missing banner copy for ${section}/${slug} (${lang})`);
	}
	return { image, points: banner.points, ...copy };
}
