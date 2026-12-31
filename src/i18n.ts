// Language versions of blog posts and project pages.
//
// The default version of an entry sits in the collection root (blog/roles-not-tools.md).
// Translations sit in a locale subfolder (blog/zh-hans/roles-not-tools.md, id "zh-hans/roles-not-tools")
// and are served under a locale prefix (/zh-hans/blog/roles-not-tools/).
// "en" means "the default version": a few older pages (pantry, hok-analysis) are written in Chinese.

export const LOCALES = ['en', 'zh-hans', 'zh-hant'] as const;
export type Locale = (typeof LOCALES)[number];

export const CHINESE_LOCALES = ['zh-hans', 'zh-hant'] as const;
export type ChineseLocale = (typeof CHINESE_LOCALES)[number];

/** Locales that have full site pages (Home, About, Projects list, Blog list). Add 'zh-hant' here when ready. */
export const SITE_PAGE_LOCALES = ['en', 'zh-hans'] as const;
export type SitePageLocale = (typeof SITE_PAGE_LOCALES)[number];
export const SITE_PAGE_CHINESE_LOCALES = ['zh-hans'] as const;
export type SitePageChineseLocale = (typeof SITE_PAGE_CHINESE_LOCALES)[number];
export type SitePageKey = 'home' | 'about' | 'projects' | 'blog';

export const LOCALE_META: Record<Locale, { label: string; htmlLang: string; dateLocale: string }> = {
	en: { label: 'English', htmlLang: 'en', dateLocale: 'en-us' },
	'zh-hans': { label: '简体中文', htmlLang: 'zh-Hans', dateLocale: 'zh-CN' },
	'zh-hant': { label: '繁體中文', htmlLang: 'zh-Hant-TW', dateLocale: 'zh-TW' },
};

export type Section = 'blog' | 'projects';
export type Alternates = Partial<Record<Locale, string>>;

export function splitId(id: string): { lang: Locale; slug: string } {
	const [first, ...rest] = id.split('/');
	if ((CHINESE_LOCALES as readonly string[]).includes(first) && rest.length > 0) {
		return { lang: first as Locale, slug: rest.join('/') };
	}
	return { lang: 'en', slug: id };
}

export const isDefaultVersion = (entry: { id: string }) => splitId(entry.id).lang === 'en';

export function rssPath(lang: Locale): string {
	return lang === 'en' ? '/rss.xml' : '/zh-hans/rss.xml';
}

export function localePath(lang: Locale, section: Section, slug: string): string {
	return lang === 'en' ? `/${section}/${slug}/` : `/${lang}/${section}/${slug}/`;
}

export function groupBySlug<T extends { id: string }>(entries: T[]) {
	const groups = new Map<string, Partial<Record<Locale, T>>>();
	for (const entry of entries) {
		const { lang, slug } = splitId(entry.id);
		const group = groups.get(slug) ?? {};
		group[lang] = entry;
		groups.set(slug, group);
	}
	return groups;
}

/** URLs of the language versions that actually exist for one slug. */
export function alternatesFor(section: Section, slug: string, group: Partial<Record<Locale, unknown>>): Alternates {
	const urls: Alternates = {};
	for (const lang of LOCALES) {
		if (group[lang]) urls[lang] = localePath(lang, section, slug);
	}
	return urls;
}

/** html lang for a page. Default-version pages written in Chinese are marked as Chinese. */
export function htmlLangFor(lang: Locale, title: string): string {
	if (lang === 'en' && /[㐀-鿿]/.test(title)) return 'zh-Hans';
	return LOCALE_META[lang].htmlLang;
}

/** Map resolved htmlLang back to its effective Locale (for date formatting, UI labels, og:locale). */
export function localeFromHtmlLang(htmlLang: string): Locale {
	if (htmlLang === 'zh-Hans') return 'zh-hans';
	if (htmlLang === 'zh-Hant-TW') return 'zh-hant';
	return 'en';
}

export function sitePagePath(lang: SitePageLocale, page: SitePageKey): string {
	const prefix = lang === 'en' ? '' : `/${lang}`;
	if (page === 'home') return prefix ? `${prefix}/` : '/';
	return `${prefix}/${page}/`;
}

export function sitePageAlternates(page: SitePageKey): Alternates {
	const urls: Alternates = {};
	for (const lang of SITE_PAGE_LOCALES) {
		urls[lang] = sitePagePath(lang, page);
	}
	return urls;
}

/**
 * Resolve collection entries for a list page in `lang`:
 * prefer the entry translated into `lang`; fall back to the default (`en`) entry and URL.
 * Sort order is determined by the default entries so every language list matches the English order.
 */
export function resolveLocalizedEntries<T extends { id: string }>(
	entries: T[],
	section: Section,
	lang: SitePageLocale,
	sortDefault: (a: T, b: T) => number,
): Array<{ entry: T; href: string; lang: Locale }> {
	const groups = groupBySlug(entries);
	const defaults = [...groups.entries()]
		.filter(([, group]) => group.en)
		.sort(([, a], [, b]) => sortDefault(a.en!, b.en!));

	return defaults.map(([slug, group]) => {
		const translated = lang !== 'en' ? group[lang] : undefined;
		const entry = translated ?? group.en!;
		const actualLang: Locale = translated ? lang : 'en';
		return {
			entry,
			href: localePath(actualLang, section, slug),
			lang: actualLang,
		};
	});
}

export const TOC_LABELS = { en: 'Contents', 'zh-hans': '目录', 'zh-hant': '目錄' } as const;

export const KEY_FINDING_LABELS: Record<Locale, string> = {
	en: 'Key finding',
	'zh-hans': '结论',
	'zh-hant': '結論',
};

export const RELATED_LABELS: Record<SitePageLocale, string> = {
	en: 'Related',
	'zh-hans': '相关阅读',
};

export const RELATED_KIND_LABELS: Record<SitePageLocale, { post: string; note: string; project: string }> = {
	en: { post: 'Post', note: 'Note', project: 'Project' },
	'zh-hans': { post: '文章', note: '笔记', project: '项目' },
};

export const PROJECT_LABELS = {
	en: {
		source: 'Source code', demo: 'Live demo', updated: 'Updated',
		details: 'AI roles and verification', role: 'My role', verification: 'Verification',
		states: { active: 'Active', paused: 'Paused', archived: 'Archived' },
	},
	'zh-hans': {
		source: '源代码', demo: '在线演示', updated: '更新于',
		details: 'AI 分工与核验', role: '我负责', verification: '核验方式',
		states: { active: '进行中', paused: '暂停', archived: '已归档' },
	},
	'zh-hant': {
		source: '原始碼', demo: '線上展示', updated: '更新於',
		details: 'AI 分工與驗證', role: '我負責', verification: '驗證方式',
		states: { active: '進行中', paused: '暫停', archived: '已封存' },
	},
} as const;
