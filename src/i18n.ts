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
