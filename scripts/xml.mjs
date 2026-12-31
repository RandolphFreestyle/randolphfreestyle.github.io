import { decode } from './html.mjs';

// Small, strict reader for the site's generated RSS and sitemap XML. Accept
// quoted attributes, comments, CDATA and predefined entities, never a DTD.
export function parseXml(source) {
	const doc = { children: [] };
	const stack = [doc];
	const part = /<\?xml\s+[^?]*\?>|<!--(?:[^-]|-(?!-))*-->|<!\[CDATA\[[\s\S]*?\]\]>|<\/[\w:.-]+\s*>|<[\w:.-]+(?:\s+[\w:.-]+\s*=\s*(?:"[^"<]*"|'[^'<]*'))*\s*\/?>|[^<]+/y;
	function invalid(pos) {
		throw new Error('invalid XML at offset ' + pos);
	}
	function unescape(value, pos) {
		if (/&(?!(?:amp|lt|gt|apos|quot|#\d+|#x[\da-fA-F]+);)/.test(value)) invalid(pos);
		const decoded = decode(value);
		if (/[\x00-\x08\x0b\x0c\x0e-\x1f\uD800-\uDFFF\uFFFE\uFFFF]/u.test(decoded)) invalid(pos);
		return decoded;
	}
	while (part.lastIndex < source.length) {
		const pos = part.lastIndex;
		const tag = part.exec(source)?.[0];
		if (!tag) invalid(pos);
		const parent = stack.at(-1);
		if (tag.startsWith('<?xml')) {
			if (pos || !/^<\?xml\s+version=["']1\.0["'](?:\s+encoding=["']utf-8["'])?\s*\?>$/i.test(tag)) invalid(pos);
		} else if (tag.startsWith('<!--')) {
			continue;
		} else if (tag.startsWith('<![CDATA[')) {
			if (parent === doc) invalid(pos);
			parent.text += tag.slice(9, -3);
		} else if (tag.startsWith('</')) {
			if (parent === doc || stack.pop().name !== tag.slice(2, -1).trim()) invalid(pos);
		} else if (tag.startsWith('<')) {
			const name = tag.match(/^<([a-z_:][\w:.-]*)/i)?.[1];
			if (!name) invalid(pos);
			const attrs = new Set();
			for (const [, key, value] of tag.matchAll(/\s+([\w:.-]+)\s*=\s*("[^"]*"|'[^']*')/g)) {
				if (!/^[a-z_:]/i.test(key) || attrs.has(key)) invalid(pos);
				attrs.add(key);
				unescape(value, pos);
			}
			const node = { name, children: [], text: '' };
			parent.children.push(node);
			if (!tag.endsWith('/>')) stack.push(node);
		} else {
			if (tag.includes(']]>') || (parent === doc && tag.trim())) invalid(pos);
			if (parent !== doc) parent.text += unescape(tag, pos);
		}
	}
	if (stack.length !== 1 || doc.children.length !== 1) invalid(source.length);
	return doc.children[0];
}
