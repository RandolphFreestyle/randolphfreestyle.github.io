import { GITHUB_URL, SITE_TITLE } from '../consts';

export type JsonLdKind = 'home' | 'about' | 'blog' | 'project';

export interface JsonLdInput {
	kind: JsonLdKind;
	site: URL;
	canonicalUrl: string;
	htmlLang: string;
	title?: string;
	description?: string;
	imageUrl?: string;
	publishedTime?: Date;
	modifiedTime?: Date;
}

const AUTHOR_NAME = 'Randolph';

function omitEmpty(value: unknown): unknown {
	if (value === null || value === undefined) return undefined;
	if (typeof value === 'string') return value.trim() === '' ? undefined : value;
	if (Array.isArray(value)) {
		const cleaned = value.map(omitEmpty).filter((item) => item !== undefined);
		return cleaned.length > 0 ? cleaned : undefined;
	}
	if (typeof value === 'object') {
		const out: Record<string, unknown> = {};
		for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
			const cleaned = omitEmpty(entry);
			if (cleaned !== undefined) out[key] = cleaned;
		}
		return Object.keys(out).length > 0 ? out : undefined;
	}
	return value;
}

export function buildJsonLd(input: JsonLdInput): Record<string, unknown> {
	const siteUrl = new URL('/', input.site).href;
	const personId = `${siteUrl}#person`;
	const websiteId = `${siteUrl}#website`;

	const personBase = {
		'@type': 'Person',
		'@id': personId,
		name: AUTHOR_NAME,
		url: siteUrl,
	};

	const personFull = {
		...personBase,
		sameAs: [GITHUB_URL],
	};

	let raw: Record<string, unknown>;

	if (input.kind === 'home') {
		raw = {
			'@context': 'https://schema.org',
			'@graph': [
				{
					'@type': 'WebSite',
					'@id': websiteId,
					name: SITE_TITLE,
					url: siteUrl,
					inLanguage: ['en', 'zh-Hans'],
					author: { '@id': personId },
				},
				personFull,
			],
		};
	} else if (input.kind === 'about') {
		raw = {
			'@context': 'https://schema.org',
			'@type': 'ProfilePage',
			url: input.canonicalUrl,
			inLanguage: input.htmlLang,
			isPartOf: { '@id': websiteId },
			mainEntity: personFull,
		};
	} else {
		raw = {
			'@context': 'https://schema.org',
			'@type': input.kind === 'blog' ? 'BlogPosting' : 'Article',
			headline: input.title,
			description: input.description,
			datePublished: input.publishedTime?.toISOString(),
			dateModified: input.modifiedTime?.toISOString(),
			inLanguage: input.htmlLang,
			image: input.imageUrl,
			mainEntityOfPage: input.canonicalUrl,
			isPartOf: { '@id': websiteId },
			author: personBase,
		};
	}

	return (omitEmpty(raw) as Record<string, unknown>) ?? {};
}

export function serializeJsonLd(input: JsonLdInput): string {
	return JSON.stringify(buildJsonLd(input)).replace(/</g, '\\u003c');
}
