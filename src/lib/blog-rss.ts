import { getCollection } from 'astro:content';
import rss from '@astrojs/rss';
import { SITE_DESCRIPTION, SITE_TITLE, ZH_HANS_RSS_TITLE } from '../consts';
import { localePath, rssPath, type SitePageLocale, sitePagePath, splitId } from '../i18n';

export async function blogRss(site: URL, lang: SitePageLocale) {
	const posts = await getCollection('blog', ({ id }) => splitId(id).lang === lang);
	const isZh = lang === 'zh-hans';
	const feedURL = new URL(rssPath(lang), site);
	return rss({
		title: isZh ? ZH_HANS_RSS_TITLE : SITE_TITLE,
		description: isZh ? 'Randolph Freestyle 的简体中文博客文章。' : SITE_DESCRIPTION,
		site: new URL(sitePagePath(lang, 'home'), site),
		xmlns: { atom: 'http://www.w3.org/2005/Atom' },
		customData: `<language>${isZh ? 'zh-cn' : 'en'}</language>
			<atom:link href="${feedURL}" rel="self" type="application/rss+xml" />`,
		items: posts.map((post) => ({
			...post.data,
			link: localePath(lang, 'blog', splitId(post.id).slug),
		})),
	});
}
