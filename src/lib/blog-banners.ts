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
};

const images = import.meta.glob<ImageMetadata>('../assets/banners/*.webp', {
	eager: true,
	import: 'default',
});

export function blogBanner(slug: string, lang: Locale) {
	const image = images[`../assets/banners/${slug}.webp`];
	if (!image) return null;
	const banner = banners[`blog/${slug}`];
	const copy = banner?.locales[lang];
	if (!copy?.badge || !copy.subtitle || !copy.labels?.[0] || !copy.labels[1]) {
		throw new Error(`Missing banner copy for blog/${slug} (${lang})`);
	}
	return { image, points: banner.points, ...copy };
}
