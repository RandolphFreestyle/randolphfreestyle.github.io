import { type CollectionEntry, getCollection } from 'astro:content';
import {
	groupBySlug,
	htmlLangFor,
	type Locale,
	localePath,
	RELATED_KIND_LABELS,
	type Section,
	splitId,
} from '../i18n';

type AnyEntry = CollectionEntry<'blog'> | CollectionEntry<'projects'>;
type RelatedKind = 'post' | 'note' | 'project';

export interface RelatedItem {
	href: string;
	title: string;
	htmlLang: string;
	kindLabel: string;
}

interface ValidatedIndex {
	groups: Record<Section, Map<string, Partial<Record<Locale, AnyEntry>>>>;
}

let cachedIndex: Promise<ValidatedIndex> | undefined;

function entryPath(section: Section, entry: AnyEntry): string {
	return entry.filePath ?? `src/content/${section}/${entry.id}`;
}

async function buildAndValidateIndex(): Promise<ValidatedIndex> {
	const [blogEntries, projectEntries] = await Promise.all([
		getCollection('blog'),
		getCollection('projects'),
	]);

	const allEntries: Record<Section, AnyEntry[]> = {
		blog: blogEntries,
		projects: projectEntries,
	};

	const groups: Record<Section, Map<string, Partial<Record<Locale, AnyEntry>>>> = {
		blog: groupBySlug(blogEntries),
		projects: groupBySlug(projectEntries),
	};

	for (const section of ['blog', 'projects'] as const) {
		for (const entry of allEntries[section]) {
			const related = entry.data.related;
			if (related === undefined) continue;

			const { lang, slug } = splitId(entry.id);
			const sourceFile = entryPath(section, entry);

			if (lang !== 'en') {
				const defaultEntry = groups[section].get(slug)?.en;
				const defaultFile = defaultEntry
					? entryPath(section, defaultEntry)
					: `src/content/${section}/${slug}.md`;
				throw new Error(
					`related must only be defined in the default version: found in ${sourceFile}; move it to ${defaultFile}.`,
				);
			}

			const selfRef = `${section}/${slug}`;
			const seen = new Set<string>();
			for (const ref of related) {
				const match = /^(blog|projects)\/(.+)$/.exec(ref);
				if (!match || /^zh-han[st]\//.test(match[2])) {
					throw new Error(
						`${sourceFile}: invalid related entry "${ref}" (expected "<blog|projects>/<slug>" without a language prefix).`,
					);
				}
				if (seen.has(ref)) {
					throw new Error(`${sourceFile}: duplicate related entry "${ref}".`);
				}
				seen.add(ref);
				if (ref === selfRef) {
					throw new Error(`${sourceFile}: related entry "${ref}" points to itself.`);
				}
				const targetSection: Section = match[1] === 'blog' ? 'blog' : 'projects';
				const targetSlug = match[2];
				const targetGroup = groups[targetSection].get(targetSlug);
				if (!targetGroup?.en) {
					throw new Error(`${sourceFile}: related target "${ref}" does not exist.`);
				}
			}
		}
	}

	return { groups };
}

function getValidatedIndex(): Promise<ValidatedIndex> {
	if (import.meta.env.DEV) {
		return buildAndValidateIndex();
	}
	cachedIndex ??= buildAndValidateIndex();
	return cachedIndex;
}

export async function resolveRelated(
	section: Section,
	slug: string,
	pageLang: Locale,
): Promise<RelatedItem[]> {
	const { groups } = await getValidatedIndex();

	// Traditional Chinese pages do not render related items: targets have no zh-hant versions,
	// and Simplified Chinese characters may not exist in Noto Serif TC.
	if (pageLang === 'zh-hant') return [];

	const defaultEntry = groups[section].get(slug)?.en;
	const refs = defaultEntry?.data.related;
	if (!refs?.length) return [];

	const isVisible = (entry: AnyEntry) => import.meta.env.DEV || !entry.data.draft;
	const items: RelatedItem[] = [];

	for (const ref of refs) {
		const slash = ref.indexOf('/');
		const targetSection = ref.slice(0, slash) as Section;
		const targetSlug = ref.slice(slash + 1);
		const targetGroup = groups[targetSection].get(targetSlug);
		if (!targetGroup?.en) continue;

		// Skip draft targets in production builds without leaking title or link.
		if (!isVisible(targetGroup.en)) continue;

		const translated = pageLang !== 'en' ? targetGroup[pageLang] : undefined;
		const useTranslated = translated !== undefined && isVisible(translated);
		const targetEntry = useTranslated ? translated : targetGroup.en;
		const actualLang: Locale = useTranslated ? pageLang : 'en';

		const kindKey: RelatedKind =
			targetSection === 'projects'
				? 'project'
				: (targetEntry as CollectionEntry<'blog'>).data.kind === 'note'
					? 'note'
					: 'post';

		items.push({
			href: localePath(actualLang, targetSection, targetSlug),
			title: targetEntry.data.title,
			htmlLang: htmlLangFor(actualLang, targetEntry.data.title),
			kindLabel: RELATED_KIND_LABELS[pageLang][kindKey],
		});
	}

	return items;
}
