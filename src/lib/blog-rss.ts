import rss from '@astrojs/rss';
import { SITE_DESCRIPTION, SITE_TITLE, ZH_HANS_RSS_DESCRIPTION, ZH_HANS_RSS_TITLE } from '../consts';
import {
	groupBySlug,
	htmlLangFor,
	KEY_FINDING_LABELS,
	LOCALE_META,
	localeFromHtmlLang,
	localePath,
	rssPath,
	type SitePageLocale,
	sitePagePath,
	splitId,
} from '../i18n';
import { getBlogPosts } from './blog-posts';
import { renderBlogPostHtml } from './rss-render';
import { sanitizeRssHtml } from './rss-sanitize';

export async function blogRss(site: URL, lang: SitePageLocale) {
	const groups = groupBySlug(await getBlogPosts());
	const matched = [];
	for (const group of groups.values()) {
		const post = group[lang] ?? group.en;
		if (!post) continue;

		// A Chinese-only post lives at the default URL, even in the Chinese feed.
		const { lang: version, slug } = splitId(post.id);
		const htmlLang = htmlLangFor(version, post.data.title);
		if (htmlLang !== LOCALE_META[lang].htmlLang) continue;
		matched.push({ post, version, slug, htmlLang });
	}
	matched.sort((a, b) => b.post.data.pubDate.valueOf() - a.post.data.pubDate.valueOf());

	const items = await Promise.all(
		matched.map(async ({ post, version, slug, htmlLang }) => {
			const link = localePath(version, 'blog', slug);
			const articleUrl = new URL(link, site);
			const effectiveLang = localeFromHtmlLang(htmlLang);
			const rawHtml = await renderBlogPostHtml(post);
			const content = sanitizeRssHtml(rawHtml, articleUrl, {
				keyFinding: post.data.keyFinding,
				keyFindingLabel: KEY_FINDING_LABELS[effectiveLang],
			});
			return { ...post.data, link, content };
		}),
	);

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
