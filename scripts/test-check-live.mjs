import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';

const checkLivePath = fileURLToPath(new URL('./check-live.mjs', import.meta.url));
const slices = JSON.parse(readFileSync(new URL('./common-fonts.json', import.meta.url), 'utf8'));
const firstSlicePath = `/kinghwa/${slices[0].file}`;

function startServer(handler) {
	return new Promise((resolve, reject) => {
		const server = createServer(handler);
		server.on('error', reject);
		server.listen(0, '127.0.0.1', () => {
			const addr = server.address();
			resolve({ server, origin: `http://127.0.0.1:${addr.port}` });
		});
	});
}

function stopServer(server) {
	return new Promise((resolve) => {
		server.closeAllConnections?.();
		server.close(() => resolve());
	});
}

function runCheckLive(args) {
	return new Promise((resolve, reject) => {
		const child = spawn(process.execPath, [checkLivePath, ...args], {
			stdio: ['ignore', 'pipe', 'pipe'],
		});
		let stdout = '';
		let stderr = '';
		child.stdout.on('data', (chunk) => { stdout += chunk; });
		child.stderr.on('data', (chunk) => { stderr += chunk; });
		child.on('error', reject);
		child.on('close', (code) => resolve({ code, stdout: stdout.trim(), stderr: stderr.trim() }));
	});
}

async function runScenario(name, config, verify) {
	const counts = new Map();
	const bump = (key) => {
		const n = (counts.get(key) ?? 0) + 1;
		counts.set(key, n);
		return n;
	};

	const ext = await startServer((req, res) => {
		const key = `ext:${req.method}:${req.url}`;
		const n = bump(key);
		if (config.extHandler) return config.extHandler(req, res, n);
		if (req.url === '/ok-get-only') {
			if (req.method === 'HEAD') {
				res.writeHead(405);
				res.end();
				return;
			}
			res.writeHead(200, { 'content-type': 'text/plain' });
			res.end('ok');
			return;
		}
		res.writeHead(200, { 'content-type': 'text/plain' });
		res.end('ok');
	});

	const font = await startServer((req, res) => {
		const n = bump(`font:${req.url}:${req.headers.referer ? 'ref' : 'noref'}`);
		if (config.fontHandler) return config.fontHandler(req, res, n, site.origin);
		if (req.url !== firstSlicePath) {
			res.writeHead(404);
			res.end();
			return;
		}
		if (!req.headers.referer) {
			res.writeHead(403);
			res.end('Forbidden');
			return;
		}
		res.writeHead(200, {
			'content-type': 'font/woff2',
			'access-control-allow-origin': site.origin,
			'cache-control': 'public, max-age=31536000, immutable',
		});
		res.end('woff2');
	});

	const site = await startServer((req, res) => {
		const n = bump(`site:${req.url}`);
		if (config.siteHandler) return config.siteHandler(req, res, n, site.origin, ext.origin);

		if (req.url === '/sitemap-index.xml') {
			res.writeHead(200, { 'content-type': 'application/xml' });
			res.end(`<?xml version="1.0" encoding="UTF-8"?><sitemapindex><sitemap><loc>${site.origin}/sitemap-0.xml</loc></sitemap></sitemapindex>`);
			return;
		}
		if (req.url === '/sitemap-0.xml') {
			res.writeHead(200, { 'content-type': 'application/xml' });
			res.end(
				`<?xml version="1.0" encoding="UTF-8"?><urlset>` +
				`<url><loc>${site.origin}/</loc></url>` +
				`<url><loc>${site.origin}/zh-hans/</loc></url>` +
				`</urlset>`,
			);
			return;
		}
		if (req.url === '/') {
			res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
			res.end(`<!doctype html><html lang="en"><body><a href="${ext.origin}/ok">ok</a><a href="${ext.origin}/ok-get-only">get</a></body></html>`);
			return;
		}
		if (req.url === '/zh-hans/') {
			res.writeHead(200, {
				'content-type': 'text/html; charset=utf-8',
				'referrer-policy': 'strict-origin-when-cross-origin',
			});
			res.end(`<!doctype html><html lang="zh-Hans"><body><a href="${ext.origin}/ok">ok</a></body></html>`);
			return;
		}
		if (req.url === '/rss.xml' || req.url === '/zh-hans/rss.xml') {
			res.writeHead(200, { 'content-type': 'application/xml; charset=utf-8' });
			res.end(`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>T</title><description>D</description><link>${site.origin}/</link></channel></rss>`);
			return;
		}
		res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' });
		res.end('Not found');
	});

	try {
		const timeoutMs = config.timeoutMs ?? 2000;
		const retryDelayMs = config.retryDelayMs ?? 30;
		const result = await runCheckLive([
			'--site', site.origin,
			'--font-base', font.origin,
			'--timeout-ms', String(timeoutMs),
			'--retry-delay-ms', String(retryDelayMs),
		]);
		await verify(result, counts, { siteOrigin: site.origin, extOrigin: ext.origin, fontOrigin: font.origin });
		const outputLine = result.code === 0 ? result.stdout : result.stderr.split('\n').join(' // ');
		console.log(`PASS [${name}] (exit ${result.code}): ${outputLine}`);
	} finally {
		await Promise.all([stopServer(site.server), stopServer(font.server), stopServer(ext.server)]);
	}
}

await runScenario('all-ok', {}, (res) => {
	assert.equal(res.code, 0, res.stderr);
	assert.match(res.stdout, /^OK: 2 pages \(1 Chinese Referrer-Policy checked\), 2 RSS feeds, 404 check, font CDN \(200 \+ 403\), 2 external links verified/);
});

await runScenario(
	'page-500',
	{
		siteHandler(req, res, _n, siteOrigin) {
			if (req.url === '/broken/') {
				res.writeHead(500);
				res.end('Internal Server Error');
				return;
			}
			if (req.url === '/sitemap-index.xml') {
				res.writeHead(200, { 'content-type': 'application/xml' });
				res.end(`<?xml version="1.0" encoding="UTF-8"?><sitemapindex><sitemap><loc>${siteOrigin}/sitemap-0.xml</loc></sitemap></sitemapindex>`);
				return;
			}
			if (req.url === '/sitemap-0.xml') {
				res.writeHead(200, { 'content-type': 'application/xml' });
				res.end(`<?xml version="1.0" encoding="UTF-8"?><urlset><url><loc>${siteOrigin}/</loc></url><url><loc>${siteOrigin}/broken/</loc></url></urlset>`);
				return;
			}
			if (req.url === '/') {
				res.writeHead(200, { 'content-type': 'text/html' });
				res.end('<html lang="en"><body>ok</body></html>');
				return;
			}
			if (req.url === '/rss.xml' || req.url === '/zh-hans/rss.xml') {
				res.writeHead(200, { 'content-type': 'application/xml' });
				res.end(`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>T</title></channel></rss>`);
				return;
			}
			res.writeHead(404);
			res.end();
		},
	},
	(res, counts) => {
		assert.equal(res.code, 1);
		assert.equal(counts.get('site:/broken/'), 3, '500 should be retried twice (3 attempts total)');
		assert.match(res.stderr, /\[page\].*\/broken\/.*expected: HTTP 200.*actual: HTTP 500/);
	},
);

await runScenario(
	'external-link-404',
	{
		extHandler(req, res) {
			if (req.url === '/dead') {
				res.writeHead(404);
				res.end('Not Found');
				return;
			}
			res.writeHead(200);
			res.end('ok');
		},
		siteHandler(req, res, _n, siteOrigin, extOrigin) {
			if (req.url === '/sitemap-index.xml') {
				res.writeHead(200, { 'content-type': 'application/xml' });
				res.end(`<?xml version="1.0" encoding="UTF-8"?><sitemapindex><sitemap><loc>${siteOrigin}/sitemap-0.xml</loc></sitemap></sitemapindex>`);
				return;
			}
			if (req.url === '/sitemap-0.xml') {
				res.writeHead(200, { 'content-type': 'application/xml' });
				res.end(`<?xml version="1.0" encoding="UTF-8"?><urlset><url><loc>${siteOrigin}/post/</loc></url></urlset>`);
				return;
			}
			if (req.url === '/post/') {
				res.writeHead(200, { 'content-type': 'text/html' });
				res.end(`<html lang="en"><body><a href="${extOrigin}/dead">dead</a></body></html>`);
				return;
			}
			if (req.url === '/rss.xml' || req.url === '/zh-hans/rss.xml') {
				res.writeHead(200, { 'content-type': 'application/xml' });
				res.end(`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>T</title></channel></rss>`);
				return;
			}
			res.writeHead(404);
			res.end();
		},
	},
	(res, counts, { siteOrigin }) => {
		assert.equal(res.code, 1);
		assert.equal(counts.get('ext:HEAD:/dead'), 1, '404 must not be retried');
		assert.equal(counts.get('ext:GET:/dead') ?? 0, 0, '404 on HEAD must not retry with GET');
		assert.match(res.stderr, /\[external-link\].*\/dead.*actual: HTTP 404/);
		assert.ok(res.stderr.includes(`found on: ${siteOrigin}/post/`), res.stderr);
	},
);

await runScenario(
	'503-then-recovers',
	{
		siteHandler(req, res, n, siteOrigin, extOrigin) {
			if (req.url === '/flaky/') {
				if (n === 1) {
					res.writeHead(503);
					res.end('Unavailable');
					return;
				}
				res.writeHead(200, { 'content-type': 'text/html' });
				res.end(`<html lang="en"><body><a href="${extOrigin}/ok">ok</a></body></html>`);
				return;
			}
			if (req.url === '/sitemap-index.xml') {
				res.writeHead(200, { 'content-type': 'application/xml' });
				res.end(`<?xml version="1.0" encoding="UTF-8"?><sitemapindex><sitemap><loc>${siteOrigin}/sitemap-0.xml</loc></sitemap></sitemapindex>`);
				return;
			}
			if (req.url === '/sitemap-0.xml') {
				res.writeHead(200, { 'content-type': 'application/xml' });
				res.end(`<?xml version="1.0" encoding="UTF-8"?><urlset><url><loc>${siteOrigin}/flaky/</loc></url></urlset>`);
				return;
			}
			if (req.url === '/rss.xml' || req.url === '/zh-hans/rss.xml') {
				res.writeHead(200, { 'content-type': 'application/xml' });
				res.end(`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>T</title></channel></rss>`);
				return;
			}
			res.writeHead(404);
			res.end();
		},
	},
	(res, counts) => {
		assert.equal(res.code, 0, res.stderr);
		assert.equal(counts.get('site:/flaky/'), 2, '503 should recover on retry');
	},
);

await runScenario(
	'timeout',
	{
		timeoutMs: 250,
		retryDelayMs: 20,
		siteHandler(req, res, _n, siteOrigin) {
			if (req.url === '/slow/') {
				// Intentionally hang longer than timeoutMs.
				setTimeout(() => {
					if (!res.writableEnded) {
						res.writeHead(200);
						res.end('late');
					}
				}, 1500).unref();
				return;
			}
			if (req.url === '/sitemap-index.xml') {
				res.writeHead(200, { 'content-type': 'application/xml' });
				res.end(`<?xml version="1.0" encoding="UTF-8"?><sitemapindex><sitemap><loc>${siteOrigin}/sitemap-0.xml</loc></sitemap></sitemapindex>`);
				return;
			}
			if (req.url === '/sitemap-0.xml') {
				res.writeHead(200, { 'content-type': 'application/xml' });
				res.end(`<?xml version="1.0" encoding="UTF-8"?><urlset><url><loc>${siteOrigin}/slow/</loc></url></urlset>`);
				return;
			}
			if (req.url === '/rss.xml' || req.url === '/zh-hans/rss.xml') {
				res.writeHead(200, { 'content-type': 'application/xml' });
				res.end(`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>T</title></channel></rss>`);
				return;
			}
			res.writeHead(404);
			res.end();
		},
	},
	(res, counts) => {
		assert.equal(res.code, 1);
		assert.equal(counts.get('site:/slow/'), 3, 'timeout should retry twice (3 attempts total)');
		assert.match(res.stderr, /\[page\].*\/slow\/.*actual: timeout/);
	},
);

await runScenario(
	'empty-sitemap',
	{
		siteHandler(req, res, _n, siteOrigin) {
			if (req.url === '/sitemap-index.xml') {
				res.writeHead(200, { 'content-type': 'application/xml' });
				res.end(`<?xml version="1.0" encoding="UTF-8"?><sitemapindex><sitemap><loc>${siteOrigin}/sitemap-0.xml</loc></sitemap></sitemapindex>`);
				return;
			}
			if (req.url === '/sitemap-0.xml') {
				res.writeHead(200, { 'content-type': 'application/xml' });
				res.end(`<?xml version="1.0" encoding="UTF-8"?><urlset></urlset>`);
				return;
			}
			if (req.url === '/rss.xml' || req.url === '/zh-hans/rss.xml') {
				res.writeHead(200, { 'content-type': 'application/xml' });
				res.end(`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>T</title></channel></rss>`);
				return;
			}
			res.writeHead(404);
			res.end();
		},
	},
	(res) => {
		assert.equal(res.code, 1);
		assert.match(res.stderr, /\[sitemap\].*sitemap-0\.xml.*0 URLs/);
	},
);

await runScenario(
	'font-no-referer-200',
	{
		fontHandler(_req, res, _n, siteOrigin) {
			res.writeHead(200, {
				'content-type': 'font/woff2',
				'access-control-allow-origin': siteOrigin,
				'cache-control': 'public, max-age=31536000, immutable',
			});
			res.end('woff2');
		},
	},
	(res) => {
		assert.equal(res.code, 1);
		assert.match(res.stderr, /\[font-cdn-hotlink\].*expected: HTTP 403.*actual: HTTP 200/);
	},
);

await runScenario(
	'font-missing-cors',
	{
		fontHandler(req, res) {
			if (!req.headers.referer) {
				res.writeHead(403);
				res.end();
				return;
			}
			res.writeHead(200, {
				'content-type': 'font/woff2',
				'cache-control': 'public, max-age=31536000, immutable',
			});
			res.end('woff2');
		},
	},
	(res) => {
		assert.equal(res.code, 1);
		assert.match(res.stderr, /\[font-cdn\].*access-control-allow-origin.*actual: \(missing\)/);
	},
);

await runScenario(
	'referrer-policy-no-referrer',
	{
		siteHandler(req, res, _n, siteOrigin, extOrigin) {
			if (req.url === '/zh-hans/') {
				res.writeHead(200, {
					'content-type': 'text/html; charset=utf-8',
					'referrer-policy': 'no-referrer',
				});
				res.end(`<!doctype html><html lang="zh-Hans"><body><a href="${extOrigin}/ok">ok</a></body></html>`);
				return;
			}
			if (req.url === '/sitemap-index.xml') {
				res.writeHead(200, { 'content-type': 'application/xml' });
				res.end(`<?xml version="1.0" encoding="UTF-8"?><sitemapindex><sitemap><loc>${siteOrigin}/sitemap-0.xml</loc></sitemap></sitemapindex>`);
				return;
			}
			if (req.url === '/sitemap-0.xml') {
				res.writeHead(200, { 'content-type': 'application/xml' });
				res.end(`<?xml version="1.0" encoding="UTF-8"?><urlset><url><loc>${siteOrigin}/zh-hans/</loc></url></urlset>`);
				return;
			}
			if (req.url === '/rss.xml' || req.url === '/zh-hans/rss.xml') {
				res.writeHead(200, { 'content-type': 'application/xml' });
				res.end(`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>T</title></channel></rss>`);
				return;
			}
			res.writeHead(404);
			res.end();
		},
	},
	(res) => {
		assert.equal(res.code, 1);
		assert.match(res.stderr, /\[referrer-policy\].*\/zh-hans\/.*Referrer-Policy: no-referrer/);
	},
);

await runScenario(
	'multiple-failures-all-reported',
	{
		extHandler(req, res) {
			if (req.url === '/gone') {
				res.writeHead(410);
				res.end('Gone');
				return;
			}
			res.writeHead(200);
			res.end('ok');
		},
		fontHandler(_req, res) {
			res.writeHead(200, { 'content-type': 'text/plain' });
			res.end('wrong');
		},
		siteHandler(req, res, _n, siteOrigin, extOrigin) {
			if (req.url === '/sitemap-index.xml') {
				res.writeHead(200, { 'content-type': 'application/xml' });
				res.end(`<?xml version="1.0" encoding="UTF-8"?><sitemapindex><sitemap><loc>${siteOrigin}/sitemap-0.xml</loc></sitemap></sitemapindex>`);
				return;
			}
			if (req.url === '/sitemap-0.xml') {
				res.writeHead(200, { 'content-type': 'application/xml' });
				res.end(`<?xml version="1.0" encoding="UTF-8"?><urlset><url><loc>${siteOrigin}/zh-hans/</loc></url><url><loc>${siteOrigin}/bad/</loc></url></urlset>`);
				return;
			}
			if (req.url === '/zh-hans/') {
				res.writeHead(200, {
					'content-type': 'text/html; charset=utf-8',
					'referrer-policy': 'same-origin',
				});
				res.end(`<html lang="zh-Hans"><body><a href="${extOrigin}/gone">gone</a></body></html>`);
				return;
			}
			if (req.url === '/bad/') {
				res.writeHead(500);
				res.end('err');
				return;
			}
			if (req.url === '/rss.xml' || req.url === '/zh-hans/rss.xml') {
				res.writeHead(200, { 'content-type': 'application/xml' });
				res.end(`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>T</title></channel></rss>`);
				return;
			}
			res.writeHead(404);
			res.end();
		},
	},
	(res, counts) => {
		assert.equal(res.code, 1);
		assert.equal(counts.get('ext:HEAD:/gone'), 1, '410 must not be retried');
		assert.match(res.stderr, /\[page\].*\/bad\//);
		assert.match(res.stderr, /\[referrer-policy\].*same-origin/);
		assert.match(res.stderr, /\[external-link\].*\/gone.*HTTP 410/);
		assert.match(res.stderr, /\[font-cdn\].*content-type/);
		assert.match(res.stderr, /\[font-cdn-hotlink\].*HTTP 200/);
	},
);

console.log('All 10 live-check scenarios passed.');
