// Read Astro's static output without reserializing it. Raw script/style contents
// must never be interpreted as markup, links or body text.
/** @type {Record<string, string>} */
const entities = {
	amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", copy: '©', nbsp: '\u00a0',
	middot: '·', bull: '•', ndash: '–', mdash: '—', hellip: '…',
	lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”',
};

/**
 * @param {string} value
 * @returns {string}
 */
export function decode(value) {
	return value.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (raw, key) => {
		if (key[0] !== '#') return Object.hasOwn(entities, key) ? entities[key] : raw;
		return String.fromCodePoint(/^#x/i.test(key) ? parseInt(key.slice(2), 16) : Number(key.slice(1)));
	});
}

/**
 * @typedef {{ text: string; name?: undefined; attrs?: undefined; raw?: undefined; markup?: undefined }
 *   | { name: string; attrs: Record<string, string>; raw?: string; markup: string; text?: undefined }} HtmlToken
 */

/**
 * @param {string} html
 * @returns {Generator<HtmlToken>}
 */
export function* tokens(html) {
	const tag = /<!--[\s\S]*?-->|<![^>]*>|<(\/?[\w:-]+)((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
	let offset = 0;
	for (let match; (match = tag.exec(html)); ) {
		if (match.index > offset) yield { text: decode(html.slice(offset, match.index)) };
		offset = tag.lastIndex;
		if (!match[1]) continue;
		const name = match[1].toLowerCase();
		const attrs = Object.create(null);
		for (const [, key, a, b, c] of match[2].matchAll(/([^\s=/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s]+)))?/g)) {
			attrs[key.toLowerCase()] = decode(a ?? b ?? c ?? '');
		}
		let raw;
		if (name === 'script' || name === 'style') {
			const close = new RegExp('</' + name + '\\s*>', 'ig');
			close.lastIndex = offset;
			const end = close.exec(html);
			if (!end) throw new Error('Unclosed ' + name);
			raw = html.slice(offset, end.index);
			offset = tag.lastIndex = close.lastIndex;
		}
		yield { name, attrs, raw, markup: match[0] };
	}
	if (offset < html.length) yield { text: decode(html.slice(offset)) };
}
