import { tokens } from '../../scripts/html.mjs';

const VOID_TAGS = new Set([
	'area',
	'base',
	'br',
	'col',
	'embed',
	'hr',
	'img',
	'input',
	'link',
	'meta',
	'param',
	'source',
	'track',
	'wbr',
]);

// <script> and <style> are already consumed as a single token by tokens().
const SKIP_SUBTREE_TAGS = new Set(['svg', 'iframe']);
const FORBIDDEN_ATTRS = new Set(['class', 'style', 'tabindex', 'hidden']);
const URL_ATTRS = new Set(['href', 'src', 'poster', 'xlink:href']);
const SRCSET_ATTRS = new Set(['srcset', 'imagesrcset']);

function escapeText(value: string): string {
	return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function escapeAttr(value: string): string {
	return escapeText(value).replaceAll('"', '&quot;');
}

function absolutizeUrl(value: string, baseUrl: URL): string {
	const trimmed = value.trim();
	if (!trimmed) return trimmed;
	return new URL(trimmed, baseUrl).href;
}

function absolutizeSrcset(value: string, baseUrl: URL): string {
	const parts: string[] = [];
	let rest = value.trim();
	while (rest) {
		const urlMatch = rest.match(/^\S+/);
		if (!urlMatch) break;
		const rawUrl = urlMatch[0];
		const cleanUrl = rawUrl.replace(/,+$/, '');
		rest = rest.slice(rawUrl.length);
		let descriptor = '';
		if (!rawUrl.endsWith(',')) {
			const descMatch = rest.match(/^[^,]*/);
			if (descMatch) {
				descriptor = descMatch[0].trim();
				rest = rest.slice(descMatch[0].length);
			}
			if (rest.startsWith(',')) rest = rest.slice(1);
		}
		rest = rest.trimStart();
		const absUrl = absolutizeUrl(cleanUrl, baseUrl);
		parts.push(descriptor ? `${absUrl} ${descriptor}` : absUrl);
	}
	return parts.join(', ');
}

function isForbiddenAttr(key: string): boolean {
	return FORBIDDEN_ATTRS.has(key) || key.startsWith('data-') || key.startsWith('on');
}

function hasClass(attrs: Record<string, string>, target: string): boolean {
	const cls = attrs.class;
	if (!cls) return false;
	return cls.trim().split(/\s+/).includes(target);
}

export interface SanitizeRssOptions {
	keyFinding?: string;
	keyFindingLabel?: string;
}

export function sanitizeRssHtml(html: string, articleUrl: URL, options: SanitizeRssOptions = {}): string {
	const out: string[] = [];

	if (options.keyFinding && options.keyFindingLabel) {
		out.push(`<p><strong>${escapeText(options.keyFindingLabel)}</strong> ${escapeText(options.keyFinding)}</p>\n`);
	}

	let skipTag: string | null = null;
	let skipDepth = 0;
	const spanKeptStack: boolean[] = [];

	for (const token of tokens(html)) {
		if (token.text !== undefined) {
			if (!skipTag) out.push(escapeText(token.text));
			continue;
		}

		const { name, attrs, markup } = token;

		if (skipTag) {
			if (name === '/' + skipTag) {
				skipDepth--;
				if (skipDepth === 0) skipTag = null;
			} else if (name === skipTag && !VOID_TAGS.has(name) && !markup.endsWith('/>')) {
				skipDepth++;
			}
			continue;
		}

		// tokens() already consumed the full <script>...</script> or <style>...</style> block.
		if (name === 'script' || name === 'style') continue;

		// Drop forbidden subtrees (<svg>, <iframe>, and interactive .demo blocks).
		if (!name.startsWith('/') && (SKIP_SUBTREE_TAGS.has(name) || hasClass(attrs, 'demo'))) {
			if (!VOID_TAGS.has(name) && !markup.endsWith('/>')) {
				skipTag = name;
				skipDepth = 1;
			}
			continue;
		}

		// Closing tag
		if (name.startsWith('/')) {
			const tagName = name.slice(1);
			if (VOID_TAGS.has(tagName)) continue;
			if (tagName === 'span') {
				const kept = spanKeptStack.pop();
				if (kept) out.push('</span>');
				continue;
			}
			out.push(`</${tagName}>`);
			continue;
		}

		// Opening tag: filter and rewrite attributes.
		const keptAttrs: string[] = [];
		for (const [key, rawValue] of Object.entries(attrs)) {
			if (isForbiddenAttr(key)) continue;
			let value = rawValue;
			if (URL_ATTRS.has(key)) {
				value = absolutizeUrl(value, articleUrl);
			} else if (SRCSET_ATTRS.has(key)) {
				value = absolutizeSrcset(value, articleUrl);
			}
			keptAttrs.push(`${key}="${escapeAttr(value)}"`);
		}

		// Unwrap bare <span> tags left over after stripping syntax-highlighting classes/styles.
		if (name === 'span') {
			if (keptAttrs.length === 0) {
				spanKeptStack.push(false);
				continue;
			}
			spanKeptStack.push(true);
		}

		const attrText = keptAttrs.length > 0 ? ' ' + keptAttrs.join(' ') : '';
		out.push(`<${name}${attrText}>`);
	}

	return out.join('').trim();
}
