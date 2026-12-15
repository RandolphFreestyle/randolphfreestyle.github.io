import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const NOTO_FAMILIES = {
	'noto-serif-sc': 'Noto Serif SC',
	'noto-serif-tc': 'Noto Serif TC',
} as const;

export type NotoFamilySlug = keyof typeof NOTO_FAMILIES;

const WOFF2_UA =
	'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';

const CACHE_DIR = path.resolve(process.cwd(), 'node_modules/.astro/noto-cache');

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

export interface NotoFontManifest {
	css: string;
	files: Map<string, string>;
}

const manifestCache = new Map<NotoFamilySlug, Promise<NotoFontManifest>>();

export function getNotoFontManifest(slug: NotoFamilySlug): Promise<NotoFontManifest> {
	const existing = manifestCache.get(slug);
	if (existing) return existing;

	const promise = (async () => {
		const familyName = NOTO_FAMILIES[slug];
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

		const files = new Map<string, string>();
		const processed: string[] = [];

		for (const block of blocks) {
			const urMatch = block.match(/unicode-range:\s*([^;]+);/i);
			if (!urMatch) continue;
			const filtered = stripLatinFromUnicodeRange(urMatch[1]);
			if (!filtered) continue;

			const srcMatch = block.match(/src:\s*url\((https?:\/\/[^)]+)\)\s*format\(['"]?woff2['"]?\);/i);
			if (!srcMatch) {
				throw new Error(`Missing woff2 src URL in @font-face block for ${familyName}`);
			}

			const sourceUrl = srcMatch[1];
			const hash = crypto.createHash('sha256').update(sourceUrl).digest('hex').slice(0, 16);
			files.set(hash, sourceUrl);

			const rewritten = block
				.replace(urMatch[0], `unicode-range: ${filtered};`)
				.replace(srcMatch[0], `src: url(/fonts/${slug}/${hash}.woff2) format('woff2');`);
			processed.push(rewritten);
		}

		if (processed.length === 0) {
			throw new Error(`All @font-face rules were stripped for ${familyName}`);
		}

		const css = processed.join('\n');
		if (css.includes('fonts.gstatic.com')) {
			throw new Error(`External fonts.gstatic.com URL leaked in rewritten CSS for ${familyName}`);
		}

		return { css, files };
	})();

	manifestCache.set(slug, promise);
	return promise;
}

export async function fetchNotoWoff2(hash: string, sourceUrl: string): Promise<Uint8Array> {
	fs.mkdirSync(CACHE_DIR, { recursive: true });
	const cachePath = path.join(CACHE_DIR, `${hash}.woff2`);
	if (fs.existsSync(cachePath)) {
		return new Uint8Array(fs.readFileSync(cachePath));
	}

	const res = await fetch(sourceUrl);
	if (!res.ok) {
		throw new Error(`Failed to download Noto woff2 (${sourceUrl}): ${res.status} ${res.statusText}`);
	}

	const bytes = new Uint8Array(await res.arrayBuffer());
	if (bytes.byteLength === 0) {
		throw new Error(`Downloaded empty woff2 file from ${sourceUrl}`);
	}

	fs.writeFileSync(cachePath, bytes);
	return bytes;
}

export async function prefetchNotoFiles(
	entries: Array<{ hash: string; sourceUrl: string }>,
	concurrency = 24,
): Promise<void> {
	const queue = [...entries];
	const workers = Array.from({ length: Math.min(concurrency, queue.length) }, async () => {
		while (queue.length > 0) {
			const item = queue.shift();
			if (!item) break;
			await fetchNotoWoff2(item.hash, item.sourceUrl);
		}
	});
	await Promise.all(workers);
}
