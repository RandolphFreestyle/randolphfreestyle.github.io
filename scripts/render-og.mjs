import { build } from 'astro';
import { chromium } from '@playwright/test';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import sharp from 'sharp';
import { digest, output } from './og-manifest.mjs';

// Runs in Chrome after the production font subsets have been inlined.
async function layout() {
	const $ = selector => document.querySelector(selector);
	const img = $('picture img');
	await img.decode();
	await document.fonts.ready;
	const lang = document.documentElement.lang;
	const expected = lang === 'en' ? ['EB Garamond', 'Crimson Pro']
		: [lang === 'zh-Hans' ? 'KingHwa OldSong' : 'Noto Serif TC'];
	const faces = [...document.fonts];
	for (const family of expected) {
		if (!faces.some(f => f.status === 'loaded' && !f.family.includes('fallback') && f.family.includes(family)))
			throw new Error('Missing web font: ' + family);
	}
	if (faces.some(f => f.status === 'error')) throw new Error('Font load failed');

	function fit(el, size, min, step, max = 440) {
		for (; size >= min; size -= step) {
			el.style.fontSize = size + 'px';
			if (el.offsetWidth <= max) return;
		}
		throw new Error('Text too wide: ' + el.innerText);
	}
	fit($('.headline'), lang === 'en' ? 84 : 78, 24, 1);
	fit($('.subtitle'), 23, 16, 0.5);
	fit($('.footnote'), 18, 15, 0.5, 406);
	const box = $('.banner').getBoundingClientRect();
	const svg = $('.leaders').getBoundingClientRect();
	const image = img.getBoundingClientRect();
	const cards = [...document.querySelectorAll('.callout')];
	const points = JSON.parse(document.body.dataset.points);
	if (cards.length !== 4 || points.length !== 4 || image.width !== 930 || box.height !== 630 || box.width !== 1200)
		throw new Error('Unexpected banner geometry');
	const rects = [...cards, $('.headline'), $('.subtitle'), $('.footnote')].map(el => el.getBoundingClientRect());
	for (const [i, r] of rects.entries()) {
		if (!r.width || r.left < box.left || r.right > box.right || r.top < box.top || r.bottom > box.bottom ||
			rects.slice(0, i).some(b => b.left < r.right && b.right > r.left && b.top < r.bottom && b.bottom > r.top))
			throw new Error('Clipped or overlapping text: ' + i);
	}
	// Both endpoints are relative to the SVG, whose origin is below the green border.
	points.forEach(([px, py], i) => {
		const r = rects[i];
		const x = image.left - svg.left + px * image.width / 1280;
		const y = image.top - svg.top + py * image.width / 1280;
		const sx = Math.max(r.left - svg.left + 22, Math.min(x, r.right - svg.left - 22));
		const sy = (i < 2 ? r.bottom : r.top) - svg.top;
		const group = $('.leaders').children[i];
		group.querySelector('path').setAttribute('d', `M${sx} ${sy}v${i < 2 ? 14 : -14}H${x}V${y}`);
		for (const dot of group.querySelectorAll('circle')) {
			dot.setAttribute('cx', x);
			dot.setAttribute('cy', y);
		}
	});
	return document.body.dataset.source;
}

async function capture(browser, dir, key) {
	const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' });
	try {
		const failures = [];
		page.on('requestfailed', req => failures.push(req.url()));
		page.on('response', res => { if (!res.ok()) failures.push(res.url()); });
		// Serve the temporary build in memory. Use the original WebP, avoiding a second lossy encode.
		await page.route('https://randolphfreestyle.com/**', route => {
			const req = route.request();
			const url = new URL(req.url());
			if (req.resourceType() === 'image' && url.pathname.startsWith('/_astro/'))
				return route.fulfill({ path: 'src/assets/banners/' + key.split('/').at(-1) + '.webp', contentType: 'image/webp' });
			return route.fulfill({ path: join(dir, url.pathname, url.pathname.endsWith('/') ? 'index.html' : '') });
		});
		await page.goto('https://randolphfreestyle.com/og-preview/' + key + '/');
		const source = await page.evaluate(layout);
		// Verify Chrome actually painted the headline and subtitle with downloaded faces.
		const session = await page.context().newCDPSession(page);
		await session.send('DOM.enable');
		await session.send('CSS.enable');
		const { root } = await session.send('DOM.getDocument');
		for (const selector of ['.headline > div', '.subtitle']) {
			const { nodeId } = await session.send('DOM.querySelector', { nodeId: root.nodeId, selector });
			const { fonts } = await session.send('CSS.getPlatformFontsForNode', { nodeId });
			if (!fonts.some(f => f.isCustomFont && f.glyphCount > 0))
				throw new Error('No web font painted in ' + selector);
		}
		const raw = await page.locator('.banner').screenshot({ animations: 'disabled' });
		if (failures.length) throw new Error('Resource failed: ' + failures.join(', '));
		const png = await sharp(raw).png({ palette: true, colours: 256, dither: 0.7, effort: 10 }).toBuffer();
		const { width, height } = await sharp(png).metadata();
		if (width !== 1200 || height !== 630 || png.length > 400000) throw new Error('Invalid PNG dimensions or size');
		console.log(key, png.length, digest(png));
		return { source, png };
	} catch (cause) {
		throw new Error('Failed rendering ' + key, { cause });
	} finally {
		await page.close();
	}
}

async function render(temp) {
	const dir = join(temp, 'site');
	process.env.ZH_COMMON_FONTS = '1';
	await build({
		outDir: dir, force: true,
		vite: { define: { __OG_PREVIEW__: 'true' } },
		integrations: [{
			name: 'og-preview',
			hooks: { 'astro:config:setup'({ injectRoute }) {
				injectRoute({ pattern: '/og-preview/[...key]', entrypoint: './scripts/og-preview.astro' });
			} },
		}],
	});
	const keys = readdirSync(join(dir, 'og-preview'), { recursive: true })
		.map(file => file.replaceAll('\\', '/')).filter(file => file.endsWith('/index.html'))
		.map(file => file.slice(0, -11)).sort();
	if (!keys.length) throw new Error('No banner previews');
	if (process.argv.includes('--check-preview')) return console.log('Preview entries:', keys);
	const stage = join(temp, 'cards');
	const manifest = { images: {} };
	const tiles = [];
	const browser = await chromium.launch({ channel: 'chrome', args: ['--force-color-profile=srgb'] });
	try {
		for (const [i, key] of keys.entries()) {
			const { source, png } = await capture(browser, dir, key);
			manifest.source ??= source;
			if (!source || source !== manifest.source) throw new Error('Inconsistent preview inputs');
			const file = join(stage, key + '.png');
			mkdirSync(dirname(file), { recursive: true });
			writeFileSync(file, png);
			manifest.images[key] = digest(png);
			tiles.push({ input: await sharp(png).resize(600).png().toBuffer(), left: i % 3 * 610, top: Math.floor(i / 3) * 325 });
		}
	} finally {
		await browser.close();
	}
	writeFileSync(join(stage, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
	const overview = '.astro/og-overview.png';
	await sharp({ create: { width: 1820, height: Math.ceil(keys.length / 3) * 325 - 10, channels: 3, background: '#ddd' } })
		.composite(tiles).png().toFile(join(temp, 'overview.png'));

	const backup = join(temp, 'previous');
	if (existsSync(output)) renameSync(output, backup);
	try {
		renameSync(stage, output);
		renameSync(join(temp, 'overview.png'), overview);
	} catch (error) {
		if (existsSync(output)) renameSync(output, stage);
		if (existsSync(backup)) renameSync(backup, output);
		throw error;
	}
}

mkdirSync('.astro', { recursive: true });
const temp = mkdtempSync('.astro/og-');
try {
	await render(temp);
} finally {
	rmSync(temp, { recursive: true, force: true });
}
