import type { APIRoute, GetStaticPaths } from 'astro';

const FAMILIES = {
	'noto-serif-sc': 'Noto Serif SC',
	'noto-serif-tc': 'Noto Serif TC',
} as const;

type FamilySlug = keyof typeof FAMILIES;

const WOFF2_UA =
	'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';

/**
 * Strip Latin ranges (U+0000–024F) while preserving U+00B7 (middle dot)
 * and non-Latin / CJK / general punctuation ranges (e.g. U+2018–201F, U+2014, U+2026).
 */
function stripLatinFromUnicodeRange(raw: string): string | null {
	const excluded: [number, number][] = [
		[0x0000, 0x00b6],
		[0x00b8, 0x024f],
	];

	const kept: string[] = [];

	for (const token of raw.split(',')) {
		const trimmed = token.trim();
		const m = trimmed.match(/^U\+([0-9A-Fa-f]+)(?:-([0-9A-Fa-f]+))?$/i);
		if (!m) {
			if (trimmed) kept.push(trimmed);
			continue;
		}
		const start = parseInt(m[1], 16);
		const end = m[2] ? parseInt(m[2], 16) : start;

		let intervals: [number, number][] = [[start, end]];
		for (const [exStart, exEnd] of excluded) {
			const next: [number, number][] = [];
			for (const [a, b] of intervals) {
				if (b < exStart || a > exEnd) {
					next.push([a, b]);
				} else {
					if (a < exStart) next.push([a, exStart - 1]);
					if (b > exEnd) next.push([exEnd + 1, b]);
				}
			}
			intervals = next;
		}

		for (const [a, b] of intervals) {
			const fmt = (n: number) => n.toString(16).toUpperCase().padStart(4, '0');
			kept.push(a === b ? `U+${fmt(a)}` : `U+${fmt(a)}-${fmt(b)}`);
		}
	}

	return kept.length > 0 ? kept.join(', ') : null;
}

export const getStaticPaths: GetStaticPaths = () =>
	(Object.keys(FAMILIES) as FamilySlug[]).map((family) => ({ params: { family } }));

export const GET: APIRoute = async ({ params }) => {
	const slug = params.family as FamilySlug;
	const familyName = FAMILIES[slug];
	if (!familyName) {
		return new Response('Not found', { status: 404 });
	}

	const url = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(familyName)}:wght@400;700&display=swap`;
	const res = await fetch(url, { headers: { 'User-Agent': WOFF2_UA } });
	if (!res.ok) {
		throw new Error(`Failed to fetch Google Fonts CSS for ${familyName}: ${res.status} ${res.statusText}`);
	}

	const rawCss = await res.text();
	const blocks = rawCss.match(/@font-face\s*\{[^}]+\}/g) ?? [];
	if (blocks.length === 0) {
		throw new Error(`No @font-face rules returned by Google Fonts for ${familyName}`);
	}

	const processed: string[] = [];
	for (const block of blocks) {
		const urMatch = block.match(/unicode-range:\s*([^;]+);/i);
		if (!urMatch) {
			continue;
		}
		const filtered = stripLatinFromUnicodeRange(urMatch[1]);
		if (!filtered) continue;
		processed.push(block.replace(urMatch[0], `unicode-range: ${filtered};`));
	}

	if (processed.length === 0) {
		throw new Error(`All @font-face rules were stripped for ${familyName}`);
	}

	return new Response(processed.join('\n'), {
		headers: { 'Content-Type': 'text/css; charset=utf-8' },
	});
};
