import type { APIRoute, GetStaticPaths } from 'astro';
import { fetchNotoWoff2, getNotoFontManifest, NOTO_FAMILIES, type NotoFamilySlug, prefetchNotoFiles } from '../../../lib/noto-fonts';

export const getStaticPaths: GetStaticPaths = async () => {
	const slugs = Object.keys(NOTO_FAMILIES) as NotoFamilySlug[];
	const manifests = await Promise.all(slugs.map(async (family) => ({ family, ...(await getNotoFontManifest(family)) })));

	const allEntries: Array<{ family: NotoFamilySlug; hash: string; sourceUrl: string }> = [];
	for (const { family, files } of manifests) {
		for (const [hash, sourceUrl] of files) {
			allEntries.push({ family, hash, sourceUrl });
		}
	}

	await prefetchNotoFiles(allEntries, 24);

	return allEntries.map(({ family, hash, sourceUrl }) => ({
		params: { family, hash },
		props: { sourceUrl },
	}));
};

export const GET: APIRoute = async ({ params, props }) => {
	const hash = params.hash;
	const sourceUrl = (props as { sourceUrl?: string }).sourceUrl;
	if (!hash || !sourceUrl) {
		return new Response('Not found', { status: 404 });
	}

	const bytes = await fetchNotoWoff2(hash, sourceUrl);
	return new Response(new Uint8Array(bytes), {
		headers: {
			'Content-Type': 'font/woff2',
			'Cache-Control': 'public, max-age=31536000, immutable',
		},
	});
};
