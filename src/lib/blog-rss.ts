import { getCollection } from 'astro:content';
import rss from '@astrojs/rss';
import { SITE_DESCRIPTION, SITE_TITLE, ZH_HANS_RSS_DESCRIPTION, ZH_HANS_RSS_TITLE } from '../consts';
import {
	groupBySlug,
	htmlLangFor,
	LOCALE_META,
	localePath,
	rssPath,
	type SitePageLocale,
	sitePagePath,
	splitId,
} from '../i18n';

export async function blogRss(site: URL, lang: SitePageLocale) {
	const groups = groupBySlug(await getCollection('blog'));
	const items = [];
	for (const group of groups.values()) {
		const post = group[lang] ?? group.en;
		if (!post) continue;

		// A Chinese-only post lives at the default URL, even in the Chinese feed.
		const { lang: version, slug } = splitId(post.id);
		if (htmlLangFor(version, post.data.title) !== LOCALE_META[lang].htmlLang) continue;
		items.push({ ...post.data, link: localePath(version, 'blog', slug) });
	}
	items.sort((a, b) => b.pubDate.valueOf() - a.pubDate.valueOf());

	const isZh = lang === 'zh-hans';
	const feedURL = new URL(rssPath(lang), site);
	return rss({
		title: isZh ? ZH_HANS_RSS_TITLE : SITE_TITLE,
		description: isZh ? ZH_HANS_RSS_DESCRIPTION : SITE_DESCRIPTION,
		site: new URL(sitePagePath(lang, 'home'), site),
		xmlns: { atom: 'http://www.w3.org/2005/Atom' },
		customData: `<language>${isZh ? 'zh-cn' : 'en'}</language>
			<atom:link href="${feedURL}" rel="self" type="application/rss+xml" />`,
		items,
	});
}
