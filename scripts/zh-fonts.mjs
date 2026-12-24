import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tokens } from './html.mjs';

const king = 'kinghwa-oldsong';
const sc = 'noto-serif-sc';
const tc = 'noto-serif-tc';
const manifest = new URL('./common-fonts.json', import.meta.url);

function commonCss() {
	const slices = JSON.parse(readFileSync(manifest, 'utf8'));
	return slices.map(({ file, unicodeRange }) => {
		if (!/^[a-f0-9]{64}\.woff2$/.test(file)) throw new Error('Invalid common font file ' + file);
		return '@font-face{font-family:"KingHwa OldSong";src:url("https://fonts.randolphfreestyle.com/kinghwa/' +
			file + '") format("woff2");font-style:normal;font-weight:400;font-display:swap;unicode-range:' +
			unicodeRange + ';}';
	}).join('\n');
}

function parseSheet(css) {
	const rules = [];
	const weights = new Map();
	const rest = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@font-face\s*\{[^{}]+\}/g, rule => {
		const weight = rule.match(/font-weight:\s*(400|700)\s*;/)?.[1];
		const ranges = rule.match(/unicode-range:\s*([^;]+);/)?.[1];
		if (!weight || !ranges || !/src:\s*url\([^)]+\)/.test(rule)) {
			throw new Error('Invalid @font-face ' + rule.slice(0, 120));
		}
		if (!weights.has(weight)) weights.set(weight, new Map());
		const index = weights.get(weight);
		for (const token of ranges.split(',')) {
			const match = /^U\+([\da-f]{1,6})(?:-([\da-f]{1,6}))?$/i.exec(token.trim());
			if (!match) throw new Error('Invalid unicode-range ' + token);
			const start = parseInt(match[1], 16);
			const end = parseInt(match[2] ?? match[1], 16);
			if (end < start || end > 0x10ffff) throw new Error('Invalid interval ' + token);
			// Last declaration wins for overlapping ranges of the same weight.
			for (let n = start; n <= end; n++) index.set(n, rule);
		}
		rules.push(rule);
		return '';
	});
	if (rest.trim() || !rules.length) throw new Error('Unrecognized font stylesheet');
	return { rules, weights };
}

function pageInfo(html) {
	const chars = new Set();
	const links = new Map();
	let lang, body = false;
	for (const { name, text, attrs, markup } of tokens(html)) {
		if (name === 'html') lang = attrs.lang;
		if (name === 'link' && attrs.rel === 'stylesheet') links.set(attrs.href, markup);
		if (name === 'body') body = true;
		if (name === '/body') break;
		if (body) {
			// Both font families exclude Latin through U+024F except the middle dot.
			for (const ch of text ?? attrs.alt ?? '') {
				if (ch === '·' || ch.codePointAt(0) > 0x24f) chars.add(ch);
			}
		}
	}
	return { lang, links, chars };
}

function inlinePage(html, { lang, links, chars }, load) {
	const names = lang === 'zh-Hans' ? [king, sc] : [tc];
	const sheets = names.map(load);
	const selected = new Set();
	const primary = lang === 'zh-Hans' && sheets[0].weights.get('400');
	const fallback = sheets.at(-1).weights;
	for (const ch of chars) {
		const n = ch.codePointAt(0);
		const face = primary && primary.get(n);
		if (face) {
			selected.add(face);
			continue;
		}
		for (const weight of ['400', '700']) {
			const rule = fallback.get(weight)?.get(n);
			if (rule) selected.add(rule);
			else if (/\p{Script=Han}/u.test(ch)) {
				throw new Error('Missing ' + ch + ' U+' + n.toString(16).toUpperCase() + ' weight ' + weight);
			}
		}
	}
	for (const [i, name] of names.entries()) {
		const href = '/fonts/' + name + '.css';
		const link = links.get(href);
		if (!link) throw new Error('Missing stylesheet link ' + href);
		let css = sheets[i].rules.filter(rule => selected.has(rule)).join('\n');
		// Without a web face, an installed Noto Serif SC would take over Latin
		// (including ©) ahead of the site's scaled Crimson / Garamond faces.
		if (name === sc && !css) css = ':root:lang(zh-Hans){--font-zh-hans:"KingHwa OldSong"}';
		html = html.replace(link, () => css ? '<style>' + css + '</style>' : '');
	}
	return html;
}

// Shared with the offline generator. Never count Traditional Chinese or Latin-only pages.
export function simplifiedPages(root) {
	const coverage = parseSheet(readFileSync(join(root, 'fonts', king + '.css'), 'utf8')).weights.get('400');
	const pages = [];
	for (const file of readdirSync(root, { recursive: true }).sort()) {
		if (!file.endsWith('.html')) continue;
		const { lang, chars } = pageInfo(readFileSync(join(root, file), 'utf8'));
		if (lang === 'zh-Hans') pages.push([...chars].map(ch => ch.codePointAt(0)).filter(n => coverage.has(n)));
	}
	return pages;
}

export function inlineFonts(root, useCommon = process.env.ZH_COMMON_FONTS === '1') {
	const cache = new Map();
	function load(name) {
		if (!cache.has(name)) {
			try {
				const css = readFileSync(join(root, 'fonts', name + '.css'), 'utf8');
				// Append for last-declaration priority, leaving the old ranges intact for new text.
				const original = parseSheet(css);
				cache.set(name, useCommon && name === king ? parseSheet(css + '\n' + commonCss()) : original);
			} catch (error) {
				throw new Error(name + '.css: ' + error.message);
			}
		}
		return cache.get(name);
	}
	let count = 0;
	for (const file of readdirSync(root, { recursive: true })) {
		if (!file.endsWith('.html')) continue;
		const path = join(root, file);
		const html = readFileSync(path, 'utf8');
		try {
			const info = pageInfo(html);
			if (!['zh-Hans', 'zh-Hant-TW'].includes(info.lang)) continue;
			writeFileSync(path, inlinePage(html, info, load));
			count++;
		} catch (error) {
			throw new Error(file + ': ' + error.message);
		}
	}
	return count;
}

/** @type {import('astro').AstroIntegration} */
export const zhFonts = {
	name: 'zh-fonts',
	hooks: {
		'astro:build:done'({ dir, logger }) {
			logger.info('Inlined fonts on ' + inlineFonts(fileURLToPath(dir)) + ' Chinese pages');
		},
	},
};
