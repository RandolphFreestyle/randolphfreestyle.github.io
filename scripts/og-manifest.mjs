import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const output = 'src/assets/og';
export const digest = bytes => createHash('sha256').update(bytes).digest('hex');

export function fingerprint(entries) {
	const files = [
		'src/components/PostBanner.astro', 'src/components/CardIcon.astro', 'src/styles/global.css',
		'src/lib/blog-banners.ts', 'src/lib/zh-latin-fonts.ts', 'public/fonts/kinghwa-oldsong.css',
		'scripts/og-preview.astro', 'scripts/render-og.mjs', 'scripts/common-fonts.json',
		...new Set(entries.map(e => e.banner)),
	];
	const inputs = entries.map(e => [e.key, e.locale, e.entry.data.title]).sort();
	return digest(JSON.stringify([inputs, files.sort().map(file => [
		file, digest(file.endsWith('.webp') ? readFileSync(file) : readFileSync(file, 'utf8').replaceAll('\r\n', '\n')),
	])]));
}

export function verifyCards(entries, root = output) {
	try {
		const manifest = JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8'));
		if (manifest.source !== fingerprint(entries)) throw new Error('Banner sources or entries changed');
		for (const { key } of entries) {
			if (digest(readFileSync(join(root, key + '.png'))) !== manifest.images[key])
				throw new Error('Changed PNG: ' + key);
		}
	} catch (error) {
		throw new Error('OG cards missing or stale. Run npm run render:og. ' + error.message);
	}
}
