import { readFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { tokens } from './html.mjs';
import { parseXml } from './xml.mjs';

const DEFAULT_SITE = 'https://randolphfreestyle.com';
const DEFAULT_FONT_BASE = 'https://fonts.randolphfreestyle.com';
const DEFAULT_TIMEOUT_MS = 15_000;
const DEFAULT_RETRY_DELAY_MS = 1_000;
const MAX_RETRIES = 2;
const MAX_CONCURRENCY = 6;
const USER_AGENT = 'randolphfreestyle-live-check/1.0 (+https://randolphfreestyle.com)';
const DOI_HOSTS = new Set(['doi.org', 'dx.doi.org']);

function parseArgs(argv) {
	const opts = {
		site: DEFAULT_SITE,
		fontBase: DEFAULT_FONT_BASE,
		timeoutMs: DEFAULT_TIMEOUT_MS,
		retryDelayMs: DEFAULT_RETRY_DELAY_MS,
		concurrency: MAX_CONCURRENCY,
	};
	for (let i = 0; i < argv.length; i++) {
		const arg = argv[i];
		if (arg === '--site' && argv[i + 1]) {
			opts.site = argv[++i];
		} else if (arg === '--font-base' && argv[i + 1]) {
			opts.fontBase = argv[++i];
		} else if (arg === '--timeout-ms' && argv[i + 1]) {
			opts.timeoutMs = Number(argv[++i]);
		} else if (arg === '--retry-delay-ms' && argv[i + 1]) {
			opts.retryDelayMs = Number(argv[++i]);
		} else if (arg === '--concurrency' && argv[i + 1]) {
			opts.concurrency = Math.max(1, Math.min(MAX_CONCURRENCY, Number(argv[++i])));
		} else if (!arg.startsWith('-') && opts.site === DEFAULT_SITE) {
			opts.site = arg;
		} else {
			throw new Error(`Unknown or incomplete argument: ${arg}`);
		}
	}
	if (!Number.isFinite(opts.timeoutMs) || opts.timeoutMs <= 0) {
		throw new Error(`Invalid --timeout-ms: ${opts.timeoutMs}`);
	}
	if (!Number.isFinite(opts.retryDelayMs) || opts.retryDelayMs < 0) {
		throw new Error(`Invalid --retry-delay-ms: ${opts.retryDelayMs}`);
	}
	return opts;
}

function isRetryableStatus(status) {
	return status === 429 || (status >= 500 && status <= 599);
}

function formatError(error) {
	if (!error) return 'unknown error';
	if (error.name === 'TimeoutError' || error.name === 'AbortError') return 'timeout';
	const cause = error.cause?.code || error.cause?.message;
	return cause ? `${error.message} (${cause})` : error.message;
}

async function fetchWithRetry(url, init, { timeoutMs, retryDelayMs }) {
	const headers = { 'user-agent': USER_AGENT, ...(init.headers ?? {}) };
	let lastError;
	let lastResponse;
	for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
		if (attempt > 0) {
			await sleep(retryDelayMs * attempt);
		}
		try {
			const response = await fetch(url, {
				...init,
				headers,
				signal: AbortSignal.timeout(timeoutMs),
			});
			if (isRetryableStatus(response.status) && attempt < MAX_RETRIES) {
				await response.body?.cancel();
				lastResponse = response;
				continue;
			}
			return { response, error: null };
		} catch (error) {
			lastError = error;
			if (attempt < MAX_RETRIES) continue;
		}
	}
	return { response: lastResponse ?? null, error: lastError ?? null };
}

async function mapPool(items, concurrency, fn) {
	const results = new Array(items.length);
	let next = 0;
	const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
		while (true) {
			const index = next++;
			if (index >= items.length) break;
			results[index] = await fn(items[index], index);
		}
	});
	await Promise.all(workers);
	return results;
}

function parseSitemap(source, expectedRoot) {
	const root = parseXml(source);
	if (root.name !== expectedRoot) {
		throw new Error(`expected <${expectedRoot}>, got <${root.name}>`);
	}
	const entryName = expectedRoot === 'sitemapindex' ? 'sitemap' : 'url';
	const urls = [];
	for (const entry of root.children) {
		if (entry.name !== entryName) {
			throw new Error(`unexpected child <${entry.name}> inside <${expectedRoot}>`);
		}
		const loc = entry.children.find((node) => node.name === 'loc')?.text.trim();
		if (!loc) throw new Error(`missing <loc> in <${entryName}>`);
		urls.push(loc);
	}
	return urls;
}

function isForbiddenReferrerPolicy(headerValue) {
	if (!headerValue) return false;
	// Browsers apply the last valid token in a comma-separated Referrer-Policy list.
	const tokensList = headerValue
		.split(',')
		.map((part) => part.trim().toLowerCase())
		.filter(Boolean);
	if (!tokensList.length) return false;
	const effective = tokensList.at(-1);
	return effective === 'no-referrer' || effective === 'same-origin';
}

function getFontSliceFile() {
	const manifestUrl = new URL('./common-fonts.json', import.meta.url);
	const slices = JSON.parse(readFileSync(manifestUrl, 'utf8'));
	if (!Array.isArray(slices) || !slices.length || typeof slices[0]?.file !== 'string') {
		throw new Error('scripts/common-fonts.json has no valid font slices');
	}
	return slices[0].file;
}

export async function runLiveCheck(options) {
	const startedAt = Date.now();
	const siteUrl = new URL(options.site);
	const fontBaseUrl = new URL(options.fontBase);
	const netOpts = { timeoutMs: options.timeoutMs, retryDelayMs: options.retryDelayMs };
	const failures = [];

	function recordFailure(category, url, expected, actual, pages = null) {
		failures.push({ category, url, expected, actual, pages });
	}

	// 1. Discover pages via sitemap-index.xml -> child sitemaps.
	const sitemapIndexUrl = new URL('/sitemap-index.xml', siteUrl).href;
	const pageUrls = new Set();

	const indexRes = await fetchWithRetry(sitemapIndexUrl, { method: 'GET' }, netOpts);
	if (indexRes.error || !indexRes.response) {
		recordFailure('sitemap', sitemapIndexUrl, 'HTTP 200 valid <sitemapindex>', formatError(indexRes.error));
	} else if (indexRes.response.status !== 200) {
		await indexRes.response.body?.cancel();
		recordFailure('sitemap', sitemapIndexUrl, 'HTTP 200', `HTTP ${indexRes.response.status}`);
	} else {
		const indexBody = await indexRes.response.text();
		let childSitemaps = [];
		try {
			childSitemaps = parseSitemap(indexBody, 'sitemapindex');
			if (!childSitemaps.length) {
				recordFailure('sitemap', sitemapIndexUrl, 'non-empty <sitemapindex>', '0 child sitemaps');
			}
		} catch (error) {
			recordFailure('sitemap', sitemapIndexUrl, 'valid <sitemapindex> XML', error.message);
		}

		await mapPool(childSitemaps, options.concurrency, async (childUrl) => {
			let parsedChild;
			try {
				parsedChild = new URL(childUrl);
			} catch {
				recordFailure('sitemap', childUrl, 'valid URL in <sitemapindex>', 'invalid URL');
				return;
			}
			if (parsedChild.origin !== siteUrl.origin) {
				recordFailure('sitemap', childUrl, `origin ${siteUrl.origin}`, `origin ${parsedChild.origin}`);
				return;
			}
			const childRes = await fetchWithRetry(childUrl, { method: 'GET' }, netOpts);
			if (childRes.error || !childRes.response) {
				recordFailure('sitemap', childUrl, 'HTTP 200 valid <urlset>', formatError(childRes.error));
				return;
			}
			if (childRes.response.status !== 200) {
				await childRes.response.body?.cancel();
				recordFailure('sitemap', childUrl, 'HTTP 200', `HTTP ${childRes.response.status}`);
				return;
			}
			const body = await childRes.response.text();
			try {
				const urls = parseSitemap(body, 'urlset');
				if (!urls.length) {
					recordFailure('sitemap', childUrl, 'non-empty <urlset>', '0 URLs');
					return;
				}
				for (const pageUrl of urls) {
					let parsedPage;
					try {
						parsedPage = new URL(pageUrl);
					} catch {
						recordFailure('sitemap', pageUrl, 'valid URL in <urlset>', 'invalid URL');
						continue;
					}
					if (parsedPage.origin !== siteUrl.origin) {
						recordFailure('sitemap', pageUrl, `origin ${siteUrl.origin}`, `origin ${parsedPage.origin}`);
						continue;
					}
					pageUrls.add(parsedPage.href);
				}
			} catch (error) {
				recordFailure('sitemap', childUrl, 'valid <urlset> XML', error.message);
			}
		});
	}

	if (pageUrls.size === 0 && !failures.some((f) => f.category === 'sitemap')) {
		recordFailure('sitemap', sitemapIndexUrl, 'at least 1 page URL', '0 page URLs');
	}

	// 2. Fetch all pages, check status 200, Referrer-Policy on Chinese pages, and extract external links.
	const externalLinks = new Map();
	let zhPagesChecked = 0;

	await mapPool([...pageUrls], options.concurrency, async (pageUrl) => {
		const { response, error } = await fetchWithRetry(pageUrl, { method: 'GET' }, netOpts);
		if (error || !response) {
			recordFailure('page', pageUrl, 'HTTP 200', formatError(error));
			return;
		}
		if (response.status !== 200) {
			await response.body?.cancel();
			recordFailure('page', pageUrl, 'HTTP 200', `HTTP ${response.status}`);
			return;
		}
		const referrerPolicy = response.headers.get('referrer-policy');
		const html = await response.text();

		let htmlLang = '';
		for (const token of tokens(html)) {
			if (token.name === 'html' && token.attrs.lang) {
				htmlLang = token.attrs.lang;
			}
			if (token.name === 'a' && token.attrs.href) {
				const rawHref = token.attrs.href.trim();
				if (!rawHref || rawHref.startsWith('#')) continue;
				let resolved;
				try {
					resolved = new URL(rawHref, pageUrl);
				} catch {
					continue;
				}
				if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') continue;
				if (resolved.origin === siteUrl.origin) continue;
				resolved.hash = '';
				const key = resolved.href;
				if (!externalLinks.has(key)) externalLinks.set(key, new Set());
				externalLinks.get(key).add(pageUrl);
			}
		}

		const pathname = new URL(pageUrl).pathname;
		const isChinesePage = /^zh\b/i.test(htmlLang) || /^\/zh-han[st]\//i.test(pathname);
		if (isChinesePage) {
			zhPagesChecked++;
			if (isForbiddenReferrerPolicy(referrerPolicy)) {
				recordFailure(
					'referrer-policy',
					pageUrl,
					'absent or not no-referrer / same-origin',
					`Referrer-Policy: ${referrerPolicy}`,
				);
			}
		}
	});

	// 3. Check both RSS feeds, 404 endpoint, and font CDN in parallel (within concurrency).
	const rssUrls = [new URL('/rss.xml', siteUrl).href, new URL('/zh-hans/rss.xml', siteUrl).href];
	const notFoundUrl = new URL('/live-check-nonexistent-404/', siteUrl).href;
	const fontSliceFile = getFontSliceFile();
	const fontUrl = new URL(`/kinghwa/${fontSliceFile}`, fontBaseUrl).href;
	const fontReferer = new URL('/zh-hans/', siteUrl).href;

	const siteTasks = [
		...rssUrls.map((rssUrl) => async () => {
			const { response, error } = await fetchWithRetry(rssUrl, { method: 'GET' }, netOpts);
			if (error || !response) {
				recordFailure('rss', rssUrl, 'HTTP 200 XML', formatError(error));
				return;
			}
			if (response.status !== 200) {
				await response.body?.cancel();
				recordFailure('rss', rssUrl, 'HTTP 200', `HTTP ${response.status}`);
				return;
			}
			const contentType = response.headers.get('content-type') ?? '';
			const body = await response.text();
			if (!/xml/i.test(contentType)) {
				recordFailure('rss', rssUrl, 'XML content-type', contentType || '(missing)');
			}
			try {
				const doc = parseXml(body);
				if (doc.name !== 'rss') {
					recordFailure('rss', rssUrl, '<rss> root element', `<${doc.name}>`);
				}
			} catch (err) {
				recordFailure('rss', rssUrl, 'valid XML', err.message);
			}
		}),
		async () => {
			const { response, error } = await fetchWithRetry(notFoundUrl, { method: 'GET' }, netOpts);
			if (error || !response) {
				recordFailure('not-found', notFoundUrl, 'HTTP 404', formatError(error));
				return;
			}
			await response.body?.cancel();
			if (response.status !== 404) {
				recordFailure('not-found', notFoundUrl, 'HTTP 404', `HTTP ${response.status}`);
			}
		},
		async () => {
			const { response, error } = await fetchWithRetry(
				fontUrl,
				{
					method: 'GET',
					headers: {
						origin: siteUrl.origin,
						referer: fontReferer,
					},
				},
				netOpts,
			);
			if (error || !response) {
				recordFailure('font-cdn', fontUrl, 'HTTP 200 with CORS & caching headers', formatError(error));
				return;
			}
			await response.body?.cancel();
			if (response.status !== 200) {
				recordFailure('font-cdn', fontUrl, 'HTTP 200 (with Origin + Referer)', `HTTP ${response.status}`);
				return;
			}
			const contentType = (response.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
			if (contentType !== 'font/woff2') {
				recordFailure('font-cdn', fontUrl, 'content-type: font/woff2', contentType || '(missing)');
			}
			const acao = response.headers.get('access-control-allow-origin') ?? '';
			if (acao !== siteUrl.origin) {
				recordFailure('font-cdn', fontUrl, `access-control-allow-origin: ${siteUrl.origin}`, acao || '(missing)');
			}
			const cacheControl = response.headers.get('cache-control') ?? '';
			if (!/(?:^|,)\s*immutable(?:\s*,|$)/i.test(cacheControl)) {
				recordFailure('font-cdn', fontUrl, 'cache-control containing immutable', cacheControl || '(missing)');
			}
		},
		async () => {
			const { response, error } = await fetchWithRetry(fontUrl, { method: 'GET' }, netOpts);
			if (error || !response) {
				recordFailure('font-cdn-hotlink', fontUrl, 'HTTP 403 (without Referer)', formatError(error));
				return;
			}
			await response.body?.cancel();
			if (response.status !== 403) {
				recordFailure('font-cdn-hotlink', fontUrl, 'HTTP 403 (without Referer)', `HTTP ${response.status}`);
			}
		},
	];

	await mapPool(siteTasks, options.concurrency, (task) => task());

	// 4. Check all deduplicated external links.
	const externalEntries = [...externalLinks.entries()];
	await mapPool(externalEntries, options.concurrency, async ([extUrl, sourcePages]) => {
		const pagesList = [...sourcePages];
		const host = new URL(extUrl).hostname.toLowerCase();

		if (DOI_HOSTS.has(host)) {
			// Publishers behind doi.org often block automated clients; verify only that DOI redirects.
			let res = await fetchWithRetry(extUrl, { method: 'HEAD', redirect: 'manual' }, netOpts);
			if (res.response) await res.response.body?.cancel();
			const status = res.response?.status;
			if (res.error || !res.response || (status !== 404 && status !== 410 && !(status >= 300 && status < 400))) {
				res = await fetchWithRetry(extUrl, { method: 'GET', redirect: 'manual' }, netOpts);
				if (res.response) await res.response.body?.cancel();
			}
			if (res.error || !res.response) {
				recordFailure('external-link', extUrl, 'HTTP 3xx redirect with Location', formatError(res.error), pagesList);
				return;
			}
			const finalStatus = res.response.status;
			const location = res.response.headers.get('location') ?? '';
			if (!(finalStatus >= 300 && finalStatus < 400) || !location.trim()) {
				recordFailure(
					'external-link',
					extUrl,
					'HTTP 3xx redirect with Location',
					`HTTP ${finalStatus}${location ? '' : ' (no Location header)'}`,
					pagesList,
				);
			}
			return;
		}

		// Try HEAD first; fall back to GET if HEAD does not succeed (except definite 404/410 or timeout).
		const headRes = await fetchWithRetry(extUrl, { method: 'HEAD', redirect: 'follow' }, netOpts);
		if (headRes.response) await headRes.response.body?.cancel();
		if (headRes.error && (headRes.error.name === 'TimeoutError' || headRes.error.name === 'AbortError')) {
			recordFailure('external-link', extUrl, 'HTTP 2xx', formatError(headRes.error), pagesList);
			return;
		}
		if (!headRes.error && headRes.response) {
			const s = headRes.response.status;
			if (s >= 200 && s < 300) return;
			if (s === 404 || s === 410) {
				recordFailure('external-link', extUrl, 'HTTP 2xx', `HTTP ${s}`, pagesList);
				return;
			}
		}

		const getRes = await fetchWithRetry(extUrl, { method: 'GET', redirect: 'follow' }, netOpts);
		if (getRes.response) await getRes.response.body?.cancel();
		if (getRes.error || !getRes.response) {
			recordFailure('external-link', extUrl, 'HTTP 2xx', formatError(getRes.error), pagesList);
			return;
		}
		if (getRes.response.status < 200 || getRes.response.status >= 300) {
			recordFailure('external-link', extUrl, 'HTTP 2xx', `HTTP ${getRes.response.status}`, pagesList);
		}
	});

	const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(2);
	return {
		failures,
		stats: {
			pages: pageUrls.size,
			rssFeeds: rssUrls.length,
			zhPagesChecked,
			externalLinks: externalEntries.length,
			elapsedSec,
		},
	};
}

function isMainModule() {
	return process.argv[1] && new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1').replaceAll('\\', '/').toLowerCase() ===
		process.argv[1].replaceAll('\\', '/').toLowerCase();
}

if (isMainModule()) {
	try {
		const options = parseArgs(process.argv.slice(2));
		const { failures, stats } = await runLiveCheck(options);
		if (failures.length > 0) {
			for (const item of failures) {
				const foundOn = item.pages?.length ? ` | found on: ${item.pages.join(', ')}` : '';
				console.error(`[${item.category}] ${item.url} | expected: ${item.expected} | actual: ${item.actual}${foundOn}`);
			}
			console.error(`Live check failed with ${failures.length} issue(s) in ${stats.elapsedSec}s.`);
			process.exitCode = 1;
		} else {
			console.log(
				`OK: ${stats.pages} pages (${stats.zhPagesChecked} Chinese Referrer-Policy checked), ${stats.rssFeeds} RSS feeds, 404 check, font CDN (200 + 403), ${stats.externalLinks} external links verified in ${stats.elapsedSec}s.`,
			);
		}
	} catch (error) {
		console.error(`Live check error: ${error.message}`);
		process.exitCode = 1;
	}
}
