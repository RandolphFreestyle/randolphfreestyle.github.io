import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tokens } from './html.mjs';
import { parseXml } from './xml.mjs';

const root = process.argv[2] ?? 'dist';
const site = new URL('https://randolphfreestyle.com');
const siteOrigin = site.href;
const personId = siteOrigin + '#person';
const websiteId = siteOrigin + '#website';
const githubUrl = 'https://github.com/RandolphFreestyle';
const isoDateTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
const forbiddenPersonFields = ['email', 'alumniOf', 'affiliation', 'address', 'homeLocation', 'jobTitle', 'image'];
const kinghwa = /^https:\/\/fonts\.randolphfreestyle\.com\/kinghwa\/[a-f0-9]{64}\.woff2$/;
const files = new Set(readdirSync(root, { recursive: true, withFileTypes: true })
	.filter(entry => entry.isFile())
	.map(entry => join(entry.parentPath, entry.name).replaceAll('\\', '/').slice(root.length + 1)));
const pages = [...files].filter(file => file.endsWith('.html'));
const ids = new Map();
const errors = new Set();
const warnings = [];
const maxSlices = 12;
const read = file => readFileSync(join(root, file), 'utf8');
const fail = (file, problem) => errors.add(file + ': ' + problem);

// Resolve against the referring document or external stylesheet, never the cwd.
// Use a case-sensitive inventory even on Windows and never fetch a remote URL.
function check(file, ref, kind = 'link') {
	try {
		if (!ref.trim()) throw new Error('empty ' + kind);
		const url = new URL(ref, new URL('/' + file.replace(/(^|\/)index\.html$/, '$1'), site));
		if (url.hostname === 'fonts.randolphfreestyle.com' || kind === 'KingHwa') {
			if (!kinghwa.test(ref)) throw new Error('invalid KingHwa URL');
			return;
		}
		if (url.hostname !== site.hostname) {
			if (kind === 'sitemap' || kind === 'page') throw new Error('off-site sitemap entry');
			return;
		}
		let target = decodeURIComponent(url.pathname.slice(1));
		if (!target || target.endsWith('/')) target += 'index.html';
		else if (!files.has(target) && files.has(target + '/index.html')) target += '/index.html';
		if (!files.has(target)) throw new Error('missing ' + kind);
		if (kind === 'page' && !target.endsWith('.html')) throw new Error('expected HTML page');
		if (url.hash) {
			const id = decodeURIComponent(url.hash.slice(1));
			if (!ids.get(target)?.has(id)) throw new Error('missing id "' + id + '" in ' + target);
		}
		return target;
	} catch (error) {
		fail(file, error.message + ' → ' + ref);
	}
}

function checkCss(file, css) {
	const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
	for (const [, body] of clean.matchAll(/@font-face\s*\{([^}]*)\}/gi)) {
		if (!/font-family:\s*["']?KingHwa OldSong/i.test(body)) continue;
		const src = body.match(/src:\s*url\(\s*["']?([^"')\s]+)/i)?.[1];
		check(file, src ?? '', 'KingHwa');
	}
	for (const [, , ref] of clean.matchAll(/(?:url\(\s*|@import\s+)(["']?)([^'")\s]+)\1/gi)) {
		check(file, ref, 'CSS resource');
	}
}

// A srcset URL can itself contain commas, especially a data URI.
function checkSrcset(file, value) {
	let rest = value.trim();
	while (rest) {
		const url = rest.match(/^\S+/)[0];
		check(file, url.replace(/,+$/, ''), 'srcset');
		rest = rest.slice(url.length);
		if (!url.endsWith(',')) rest = rest.replace(/^[^,]*,?/, '');
		rest = rest.trimStart();
	}
}

function expectedJsonLdKind(file) {
	if (/^(?:zh-han[st]\/)?index\.html$/.test(file)) return 'home';
	if (/^(?:zh-han[st]\/)?about\/index\.html$/.test(file)) return 'about';
	if (/^(?:zh-han[st]\/)?blog\/.+\/index\.html$/.test(file)) return 'blog';
	if (/^(?:zh-han[st]\/)?projects\/.+\/index\.html$/.test(file)) return 'project';
	return 'none';
}

function checkJsonLdValues(file, value, path) {
	if (value === null || (typeof value === 'string' && !value.trim())) {
		fail(file, 'JSON-LD field ' + path + ' must not be null or empty');
		return;
	}
	if (Array.isArray(value)) {
		if (!value.length) fail(file, 'JSON-LD field ' + path + ' must not be an empty array');
		for (let i = 0; i < value.length; i++) checkJsonLdValues(file, value[i], path + '[' + i + ']');
		return;
	}
	if (typeof value === 'object') {
		for (const [key, entry] of Object.entries(value)) {
			const nextPath = path + '.' + key;
			checkJsonLdValues(file, entry, nextPath);
			if (['url', 'image', 'mainEntityOfPage', '@id'].includes(key) && typeof entry === 'string') {
				if (!entry.startsWith(siteOrigin)) {
					fail(file, 'JSON-LD field ' + nextPath + ' must start with ' + siteOrigin + ', got "' + entry + '"');
				}
			}
			if (key === 'sameAs') {
				const urls = Array.isArray(entry) ? entry : [entry];
				for (const item of urls) {
					if (item !== githubUrl) {
						fail(file, 'JSON-LD field ' + nextPath + ' must only contain ' + githubUrl + ', got "' + item + '"');
					}
				}
			}
		}
	}
}

function checkPersonNode(file, person, path, requireSameAs) {
	if (!person || typeof person !== 'object' || Array.isArray(person)) {
		fail(file, 'JSON-LD field ' + path + ' must be a Person object');
		return;
	}
	if (person['@type'] !== 'Person') fail(file, 'JSON-LD field ' + path + '.@type expected "Person", got "' + person['@type'] + '"');
	if (person['@id'] !== personId) fail(file, 'JSON-LD field ' + path + '.@id expected "' + personId + '", got "' + person['@id'] + '"');
	if (person.name !== 'Randolph') fail(file, 'JSON-LD field ' + path + '.name expected "Randolph", got "' + person.name + '"');
	if (person.url !== siteOrigin) fail(file, 'JSON-LD field ' + path + '.url expected "' + siteOrigin + '", got "' + person.url + '"');
	for (const forbidden of forbiddenPersonFields) {
		if (forbidden in person) fail(file, 'JSON-LD field ' + path + '.' + forbidden + ' is forbidden on Person');
	}
	if (requireSameAs) {
		if (!Array.isArray(person.sameAs) || person.sameAs.length !== 1 || person.sameAs[0] !== githubUrl) {
			fail(file, 'JSON-LD field ' + path + '.sameAs expected ["' + githubUrl + '"]');
		}
	}
}

function inspectJsonLd(file, { htmlLang, canonical, ogImage, h1, jsonLdScripts }) {
	const expected = expectedJsonLdKind(file);
	if (expected === 'none') {
		if (jsonLdScripts.length > 0) {
			fail(file, 'expected no JSON-LD on ' + file + ', got ' + jsonLdScripts.length);
		}
		return;
	}
	if (jsonLdScripts.length !== 1) {
		fail(file, 'expected exactly 1 JSON-LD script, got ' + jsonLdScripts.length);
		return;
	}
	const { raw, inHead } = jsonLdScripts[0];
	if (!inHead) fail(file, 'JSON-LD script must be inside <head>');
	if (raw.includes('<')) fail(file, 'JSON-LD script contains unescaped "<"');

	let data;
	try {
		data = JSON.parse(raw);
	} catch (error) {
		fail(file, 'JSON-LD parse error: ' + error.message);
		return;
	}
	if (!data || typeof data !== 'object' || Array.isArray(data)) {
		fail(file, 'JSON-LD root must be a JSON object');
		return;
	}
	if (data['@context'] !== 'https://schema.org') {
		fail(file, 'JSON-LD field @context expected "https://schema.org", got "' + data['@context'] + '"');
	}
	checkJsonLdValues(file, data, '$');

	if (expected === 'home') {
		if (!Array.isArray(data['@graph'])) {
			fail(file, 'JSON-LD field @graph must be an array on home page');
			return;
		}
		const websites = data['@graph'].filter(node => node && node['@type'] === 'WebSite');
		const persons = data['@graph'].filter(node => node && node['@type'] === 'Person');
		if (websites.length !== 1) fail(file, 'JSON-LD @graph expected 1 WebSite, got ' + websites.length);
		if (persons.length !== 1) fail(file, 'JSON-LD @graph expected 1 Person, got ' + persons.length);
		if (websites.length === 1) {
			const ws = websites[0];
			if (ws['@id'] !== websiteId) fail(file, 'JSON-LD WebSite.@id expected "' + websiteId + '", got "' + ws['@id'] + '"');
			if (ws.name !== 'Randolph Freestyle') fail(file, 'JSON-LD WebSite.name expected "Randolph Freestyle", got "' + ws.name + '"');
			if (ws.url !== siteOrigin) fail(file, 'JSON-LD WebSite.url expected "' + siteOrigin + '", got "' + ws.url + '"');
			if (!Array.isArray(ws.inLanguage) || ws.inLanguage.length !== 2 || ws.inLanguage[0] !== 'en' || ws.inLanguage[1] !== 'zh-Hans') {
				fail(file, 'JSON-LD WebSite.inLanguage expected ["en", "zh-Hans"]');
			}
		}
		if (persons.length === 1) checkPersonNode(file, persons[0], '@graph[Person]', true);
		return;
	}

	if (expected === 'about') {
		if (data['@type'] !== 'ProfilePage') {
			fail(file, 'JSON-LD field @type expected "ProfilePage", got "' + data['@type'] + '"');
		}
		checkPersonNode(file, data.mainEntity, 'mainEntity', true);
		if (data.url !== undefined && data.url !== canonical) {
			fail(file, 'JSON-LD field url ("' + data.url + '") does not match canonical ("' + canonical + '")');
		}
		if (data.inLanguage !== undefined && data.inLanguage !== htmlLang) {
			fail(file, 'JSON-LD field inLanguage ("' + data.inLanguage + '") does not match <html lang> ("' + htmlLang + '")');
		}
		return;
	}

	const expectedType = expected === 'blog' ? 'BlogPosting' : 'Article';
	if (data['@type'] !== expectedType) {
		fail(file, 'JSON-LD field @type expected "' + expectedType + '", got "' + data['@type'] + '"');
	}
	for (const field of ['headline', 'description', 'datePublished', 'inLanguage', 'image', 'mainEntityOfPage']) {
		if (typeof data[field] !== 'string' || !data[field].trim()) {
			fail(file, 'JSON-LD missing required field ' + field);
		}
	}
	if (typeof data.datePublished === 'string' && !isoDateTime.test(data.datePublished)) {
		fail(file, 'JSON-LD field datePublished must be ISO 8601 with timezone, got "' + data.datePublished + '"');
	}
	if ('dateModified' in data && (typeof data.dateModified !== 'string' || !isoDateTime.test(data.dateModified))) {
		fail(file, 'JSON-LD field dateModified must be ISO 8601 with timezone, got "' + data.dateModified + '"');
	}
	if (data.mainEntityOfPage !== canonical) {
		fail(file, 'JSON-LD field mainEntityOfPage ("' + data.mainEntityOfPage + '") does not match canonical ("' + canonical + '")');
	}
	if (data.image !== ogImage) {
		fail(file, 'JSON-LD field image ("' + data.image + '") does not match og:image ("' + ogImage + '")');
	}
	if (data.headline !== h1) {
		fail(file, 'JSON-LD field headline ("' + data.headline + '") does not match <h1> ("' + h1 + '")');
	}
	if (data.inLanguage !== htmlLang) {
		fail(file, 'JSON-LD field inLanguage ("' + data.inLanguage + '") does not match <html lang> ("' + htmlLang + '")');
	}
	checkPersonNode(file, data.author, 'author', false);
}

function inspectPage(file) {
	let headings = 0;
	let inTitle = false;
	let inH1 = false;
	let inHead = false;
	let title = '';
	let h1 = '';
	let htmlLang = '';
	let canonical = '';
	let ogImage = '';
	const jsonLdScripts = [];
	for (const { name, text, attrs, raw } of tokens(read(file))) {
		if (name === 'head') inHead = true;
		if (name === '/head') inHead = false;
		if (name === 'h1') {
			headings++;
			inH1 = true;
		}
		if (name === '/h1') inH1 = false;
		if (inH1 && text) h1 += text;
		if (name === 'title') inTitle = true;
		if (name === '/title') inTitle = false;
		if (inTitle && text) title += text;
		if (!attrs) continue;
		if (name === 'html' && attrs.lang) htmlLang = attrs.lang;
		if (name === 'link' && attrs.rel === 'canonical' && attrs.href) canonical = attrs.href;
		if (name === 'meta' && attrs.property === 'og:image' && attrs.content) ogImage = attrs.content;
		if (name === 'script' && attrs.type?.trim().toLowerCase() === 'application/ld+json') {
			jsonLdScripts.push({ raw: raw ?? '', inHead });
		}
		if (name === 'style') checkCss(file, raw);
		if (attrs.style) checkCss(file, attrs.style);
		for (const key of ['href', 'src', 'poster', 'xlink:href']) {
			if (!(key in attrs)) continue;
			if (key === 'href' && ['preconnect', 'dns-prefetch'].includes(attrs.rel)) continue;
			check(file, attrs[key], name + ' ' + key);
		}
		if (name === 'img' && !('src' in attrs || 'srcset' in attrs)) fail(file, 'img without source');
		for (const key of ['srcset', 'imagesrcset']) {
			if (key in attrs) checkSrcset(file, attrs[key]);
		}
		if (name === 'meta' && ['og:image', 'twitter:image'].includes(attrs.property ?? attrs.name)) {
			check(file, attrs.content ?? '', 'social image');
		}
	}
	// New text falls back to the large original slices, so nothing breaks, but the page slowly gets heavier.
	const slices = new Set(read(file).match(/fonts\.randolphfreestyle\.com\/kinghwa\/[a-f0-9]{64}/g)).size;
	if (slices > maxSlices) warnings.push(file + ' downloads up to ' + slices + ' KingHwa slices');
	if (headings !== 1) fail(file, 'expected one h1, got ' + headings);
	if (!title.trim()) fail(file, 'missing or empty title');
	inspectJsonLd(file, { htmlLang, canonical, ogImage, h1: h1.trim(), jsonLdScripts });
}

function xml(file, expected) {
	if (!files.has(file)) throw new Error('missing XML file');
	const doc = parseXml(read(file));
	if (doc.name !== expected) throw new Error('expected <' + expected + '>');
	return doc.children;
}

function inspectSitemap(file, index) {
	try {
		const entries = xml(file, index ? 'sitemapindex' : 'urlset');
		if (!entries.length) fail(file, 'empty sitemap');
		for (const entry of entries) {
			const loc = entry.children.find(node => node.name === 'loc')?.text.trim();
			if (!loc || entry.name !== (index ? 'sitemap' : 'url')) {
				fail(file, 'invalid sitemap entry');
				continue;
			}
			const target = check(file, loc, index ? 'sitemap' : 'page');
			if (index && target) inspectSitemap(target, false);
		}
	} catch (error) {
		fail(file, error.message);
	}
}

const forbiddenRssTags = new Set(['script', 'style', 'svg', 'iframe']);
const forbiddenRssAttrs = new Set(['class', 'style', 'tabindex', 'hidden']);
const voidHtmlTags = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
const headingTags = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']);

function hasHtmlClass(attrs, target) {
	return Boolean(attrs?.class && attrs.class.trim().split(/\s+/).includes(target));
}

function summarizeHtmlFragment(html) {
	const headings = [];
	let tables = 0;
	let codeBlocks = 0;
	let images = 0;
	let inHeading = null;
	let headingText = '';
	let plainText = '';
	for (const { name, text } of tokens(html)) {
		if (text !== undefined) {
			plainText += text;
			if (inHeading) headingText += text;
			continue;
		}
		if (headingTags.has(name)) {
			inHeading = name;
			headingText = '';
		} else if (inHeading && name === '/' + inHeading) {
			headings.push(headingText.replace(/\s+/g, ' ').trim());
			inHeading = null;
		} else if (name === 'table') {
			tables++;
		} else if (name === 'pre') {
			codeBlocks++;
		} else if (name === 'img') {
			images++;
		}
	}
	return {
		headings,
		tables,
		codeBlocks,
		images,
		plainText: plainText.replace(/\s+/g, ' ').trim(),
	};
}

function summarizePageProse(pageHtml) {
	let inProse = false;
	let proseDepth = 0;
	let skipTag = null;
	let skipDepth = 0;
	let inKeyFinding = false;
	let keyFindingText = '';
	const headings = [];
	let tables = 0;
	let codeBlocks = 0;
	let images = 0;
	let inHeading = null;
	let headingText = '';
	let plainText = '';

	for (const { name, text, attrs, markup } of tokens(pageHtml)) {
		if (text !== undefined) {
			if (inKeyFinding) keyFindingText += text;
			if (inProse && !skipTag) {
				plainText += text;
				if (inHeading) headingText += text;
			}
			continue;
		}

		if (!inProse && name === 'p' && hasHtmlClass(attrs, 'key-finding')) {
			inKeyFinding = true;
			keyFindingText = '';
			continue;
		}
		if (inKeyFinding && name === '/p') {
			inKeyFinding = false;
			continue;
		}

		if (!inProse) {
			if (name === 'div' && hasHtmlClass(attrs, 'prose')) {
				inProse = true;
				proseDepth = 1;
			}
			continue;
		}

		if (name === 'div' && !markup.endsWith('/>')) proseDepth++;
		else if (name === '/div') {
			proseDepth--;
			if (proseDepth === 0) {
				inProse = false;
				skipTag = null;
				skipDepth = 0;
				continue;
			}
		}

		if (skipTag) {
			if (name === '/' + skipTag) {
				skipDepth--;
				if (skipDepth === 0) skipTag = null;
			} else if (name === skipTag && !voidHtmlTags.has(name) && !markup.endsWith('/>')) {
				skipDepth++;
			}
			continue;
		}

		if (name === 'script' || name === 'style') continue;
		if (!name.startsWith('/') && (forbiddenRssTags.has(name) || hasHtmlClass(attrs, 'demo'))) {
			if (!voidHtmlTags.has(name) && !markup.endsWith('/>')) {
				skipTag = name;
				skipDepth = 1;
			}
			continue;
		}

		if (headingTags.has(name)) {
			inHeading = name;
			headingText = '';
		} else if (inHeading && name === '/' + inHeading) {
			headings.push(headingText.replace(/\s+/g, ' ').trim());
			inHeading = null;
		} else if (name === 'table') {
			tables++;
		} else if (name === 'pre') {
			codeBlocks++;
		} else if (name === 'img') {
			images++;
		}
	}

	return {
		headings,
		tables,
		codeBlocks,
		images,
		plainText: plainText.replace(/\s+/g, ' ').trim(),
		keyFindingText: keyFindingText.replace(/\s+/g, ' ').trim(),
	};
}

function checkRssUrl(file, itemLabel, kind, value) {
	const trimmed = value.trim();
	if (!trimmed.startsWith('https://')) {
		fail(file, itemLabel + ': ' + kind + ' must be an absolute https:// URL → ' + value);
		return;
	}
	check(file + ' (' + itemLabel + ')', trimmed, kind);
}

function checkRssSrcset(file, itemLabel, value) {
	let rest = value.trim();
	while (rest) {
		const url = rest.match(/^\S+/)[0];
		checkRssUrl(file, itemLabel, 'RSS srcset', url.replace(/,+$/, ''));
		rest = rest.slice(url.length);
		if (!url.endsWith(',')) rest = rest.replace(/^[^,]*,?/, '');
		rest = rest.trimStart();
	}
}

function inspectFeed(file) {
	try {
		const channels = xml(file, 'rss');
		if (channels.length !== 1 || channels[0].name !== 'channel') throw new Error('expected one RSS channel');
		const fields = channels[0].children;
		for (const name of ['title', 'description', 'link']) {
			if (!fields.some(field => field.name === name && field.text.trim())) fail(file, 'missing channel ' + name);
		}
		for (const field of fields) {
			if (field.name === 'link') check(file, field.text.trim(), 'RSS link');
		}
		const items = fields.filter(field => field.name === 'item');
		if (!items.length) fail(file, 'RSS feed has no items');

		for (const [index, item] of items.entries()) {
			const link = item.children.find(node => node.name === 'link')?.text.trim() ?? '';
			const title = item.children.find(node => node.name === 'title')?.text.trim() ?? '';
			const itemLabel = link || title || 'item #' + (index + 1);
			if (!link) fail(file, itemLabel + ': missing item link');
			const pageFile = link ? check(file, link, 'RSS link') : undefined;

			const contentNodes = item.children.filter(node => node.name === 'content:encoded');
			if (contentNodes.length !== 1 || !contentNodes[0].text.trim()) {
				fail(file, itemLabel + ': missing or empty <content:encoded>');
				continue;
			}
			const contentHtml = contentNodes[0].text;
			let tokenList;
			try {
				tokenList = [...tokens(contentHtml)];
			} catch (error) {
				fail(file, itemLabel + ': invalid HTML in <content:encoded>: ' + error.message);
				continue;
			}

			for (const { name, attrs } of tokenList) {
				if (!name) continue;
				const bareName = name.startsWith('/') ? name.slice(1) : name;
				if (forbiddenRssTags.has(bareName)) {
					fail(file, itemLabel + ': forbidden tag <' + bareName + '> in <content:encoded>');
				}
				if (name.startsWith('/') || !attrs) continue;
				for (const key of Object.keys(attrs)) {
					if (forbiddenRssAttrs.has(key) || key.startsWith('data-') || key.startsWith('on')) {
						fail(file, itemLabel + ': forbidden attribute "' + key + '" on <' + name + '> in <content:encoded>');
					}
				}
				for (const key of ['href', 'src', 'poster', 'xlink:href']) {
					if (key in attrs) checkRssUrl(file, itemLabel, 'RSS ' + name + ' ' + key, attrs[key]);
				}
				if (name === 'img' && !('src' in attrs || 'srcset' in attrs)) {
					fail(file, itemLabel + ': img without source in <content:encoded>');
				}
				for (const key of ['srcset', 'imagesrcset']) {
					if (key in attrs) checkRssSrcset(file, itemLabel, attrs[key]);
				}
			}

			const rssSummary = summarizeHtmlFragment(contentHtml);
			if (rssSummary.plainText.length < 200) {
				fail(file, itemLabel + ': <content:encoded> text is too short (' + rssSummary.plainText.length + ' chars)');
			}

			if (pageFile && files.has(pageFile)) {
				const pageSummary = summarizePageProse(read(pageFile));
				if (pageSummary.keyFindingText && !rssSummary.plainText.startsWith(pageSummary.keyFindingText)) {
					fail(file, itemLabel + ': <content:encoded> must start with keyFinding from ' + pageFile);
				}
				if (JSON.stringify(rssSummary.headings) !== JSON.stringify(pageSummary.headings)) {
					fail(file, itemLabel + ': headings mismatch vs ' + pageFile +
						' (rss=' + JSON.stringify(rssSummary.headings) + ', page=' + JSON.stringify(pageSummary.headings) + ')');
				}
				if (rssSummary.tables !== pageSummary.tables) {
					fail(file, itemLabel + ': table count mismatch vs ' + pageFile +
						' (rss=' + rssSummary.tables + ', page=' + pageSummary.tables + ')');
				}
				if (rssSummary.codeBlocks !== pageSummary.codeBlocks) {
					fail(file, itemLabel + ': code block count mismatch vs ' + pageFile +
						' (rss=' + rssSummary.codeBlocks + ', page=' + pageSummary.codeBlocks + ')');
				}
				if (rssSummary.images !== pageSummary.images) {
					fail(file, itemLabel + ': image count mismatch vs ' + pageFile +
						' (rss=' + rssSummary.images + ', page=' + pageSummary.images + ')');
				}
				const expectedText = ((pageSummary.keyFindingText ? pageSummary.keyFindingText + ' ' : '') + pageSummary.plainText)
					.replace(/\s+/g, ' ')
					.trim();
				if (rssSummary.plainText !== expectedText) {
					fail(file, itemLabel + ': <content:encoded> text mismatch vs ' + pageFile +
						' (rss=' + rssSummary.plainText.length + ', page=' + expectedText.length + ')');
				}
			}
		}
	} catch (error) {
		fail(file, error.message);
	}
}

// Versions of one post are grouped by path, so they must agree on kind and
// share a default version. Neither mistake breaks the build.
function inspectBlog() {
	const dir = 'src/content/blog';
	const kinds = new Map();
	for (const path of readdirSync(dir, { recursive: true })) {
		if (!/\.mdx?$/.test(path)) continue;
		const front = readFileSync(join(dir, path), 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '';
		const kind = front.match(/^kind:\s*["']?(\w+)/m)?.[1] ?? 'post';
		kinds.set(path.replaceAll('\\', '/').replace(/\.mdx?$/, ''), kind);
	}
	for (const [id, kind] of kinds) {
		const slug = id.replace(/^zh-han[st]\//, '');
		if (slug === id) continue;
		const original = kinds.get(slug);
		if (!original) fail(dir + '/' + id, 'no default version, move it to ' + dir + '/ if it has one language');
		else if (original !== kind) fail(dir + '/' + id, 'kind is ' + kind + ' but the default version is ' + original);
	}
}

// A draft that reaches the built site is published, wherever it leaks.
function inspectDrafts() {
	for (const section of ['blog', 'projects']) {
		const dir = 'src/content/' + section;
		for (const path of readdirSync(dir, { recursive: true })) {
			if (!/\.mdx?$/.test(path)) continue;
			const front = readFileSync(join(dir, path), 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '';
			if (!/^draft:\s*true\b/m.test(front)) continue;
			const [, lang = '', slug] = path.replaceAll('\\', '/').match(/^(zh-han[st]\/)?(.+)\.mdx?$/);
			for (const file of [lang + section + '/' + slug + '/index.html', 'og/' + section + '/' + lang + slug + '.png']) {
				if (files.has(file)) fail(file, 'draft was published');
			}
		}
	}
}

// Collect targets before following cross-page anchors.
for (const file of files) {
	if (!/\.(html|svg)$/.test(file)) continue;
	const anchors = new Set();
	for (const { attrs } of tokens(read(file))) if (attrs?.id) anchors.add(attrs.id);
	ids.set(file, anchors);
}
if (!pages.length) fail(root, 'no HTML pages');
for (const file of pages) inspectPage(file);
for (const file of files) if (file.endsWith('.css')) checkCss(file, read(file));
inspectSitemap('sitemap-index.xml', true);
for (const file of ['rss.xml', 'zh-hans/rss.xml']) inspectFeed(file);
inspectBlog();
inspectDrafts();

if (warnings.length) {
	// GitHub Actions shows ::warning:: lines on the run page. This never blocks a deploy.
	console.log('::warning::Chinese pages are getting heavy: ' + warnings.join('; ') +
		'. Run scripts/build-common-fonts, then upload the new slices.');
}
if (errors.size) {
	for (const error of errors) console.error(error);
	process.exitCode = 1;
} else {
	console.log('Checked ' + pages.length + ' HTML pages, local resources, anchors, sitemap and 2 RSS feeds.');
}
