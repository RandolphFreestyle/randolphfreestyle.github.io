import type { APIRoute, GetStaticPaths } from 'astro';
import { getNotoFontManifest, NOTO_FAMILIES, type NotoFamilySlug } from '../../lib/noto-fonts';

export const getStaticPaths: GetStaticPaths = () =>
	(Object.keys(NOTO_FAMILIES) as NotoFamilySlug[]).map((family) => ({ params: { family } }));

export const GET: APIRoute = async ({ params }) => {
	const slug = params.family as NotoFamilySlug;
	if (!(slug in NOTO_FAMILIES)) {
		return new Response('Not found', { status: 404 });
	}

	const { css } = await getNotoFontManifest(slug);
	return new Response(css, {
		headers: { 'Content-Type': 'text/css; charset=utf-8' },
	});
};
