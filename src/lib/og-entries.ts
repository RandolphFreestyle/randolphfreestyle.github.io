import { getCollection } from 'astro:content';
import { htmlLangFor, localeFromHtmlLang, splitId, type Section } from '../i18n';
import { getBlogPosts } from './blog-posts';
import { existsSync } from 'node:fs';

export async function ogEntries() {
	const [posts, projects] = await Promise.all([
		getBlogPosts(),
		getCollection('projects', ({ data }) => import.meta.env.DEV || !data.draft),
	]);
	function describe(section: Section, entry: (typeof posts | typeof projects)[number]) {
		const { lang, slug } = splitId(entry.id);
		const htmlLang = htmlLangFor(lang, entry.data.title);
		const key = `${section}/${entry.id}`;
		const asset = `src/assets/banners/${slug}.webp`;
		const banner = existsSync(asset) ? asset : undefined;
		return { entry, section, slug, key, htmlLang, locale: localeFromHtmlLang(htmlLang), banner };
	}
	return [...posts.map(e => describe('blog', e)), ...projects.map(e => describe('projects', e))];
}
