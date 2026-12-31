import fs from 'node:fs';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import satori, { type Font } from 'satori';
import sharp from 'sharp';

const CARD_WIDTH = 1200;
const CARD_HEIGHT = 630;
const TOP_BAR_HEIGHT = 8;
const CARD_BG_HEX = '#faf8f3';
const TOP_BAR_HEX = '#1f5c46';
const TITLE_COLOR = '#1c1c1c';
const TITLE_WIDTH = 1080;
const TITLE_MARGIN_X = (CARD_WIDTH - TITLE_WIDTH) / 2;
const TITLE_CANVAS_HEIGHT = 300;
const MIN_TITLE_FONT_SIZE = 40;
const MIN_TITLE_TO_DIORAMA_GAP = 24;
const BOTTOM_MARGIN = 20;
const MAX_DIORAMA_WIDTH = 920;
const DIORAMA_CROP_PAD = 8;

const BANNERS_DIR = path.resolve(process.cwd(), 'src/assets/banners');
// Match common raster extensions so opaque images dropped into src/assets/banners/
// fail the build loudly instead of silently falling back to text-only cards.
const BANNER_EXTENSIONS = ['.webp', '.png', '.jpg', '.jpeg'] as const;

interface PreparedDiorama {
	raw: Buffer;
	width: number;
	height: number;
}

const preparedDioramaCache = new Map<string, Promise<PreparedDiorama>>();

export function findBannerImage(slug: string): string | undefined {
	for (const ext of BANNER_EXTENSIONS) {
		const candidate = path.join(BANNERS_DIR, `${slug}${ext}`);
		if (fs.existsSync(candidate)) {
			return candidate;
		}
	}
	return undefined;
}

function measureVisualUnits(text: string): number {
	let units = 0;
	for (const ch of text) {
		units += ch.charCodeAt(0) > 0x2e7f ? 1 : 0.52;
	}
	return units;
}

export function getBannerTitleFontSize(title: string, isCjk: boolean): number {
	if (isCjk) {
		const units = measureVisualUnits(title);
		if (units <= 17.5) return 54;
		if (units <= 22.0) return 48;
		if (units <= 34.0) return 50;
		return 44;
	}
	if (title.length <= 42) return 54;
	if (title.length <= 62) return 52;
	if (title.length <= 82) return 48;
	return 42;
}

async function prepareDiorama(filePath: string): Promise<PreparedDiorama> {
	const fileName = path.basename(filePath);
	const meta = await sharp(filePath).metadata();
	if (!meta.hasAlpha) {
		throw new Error(
			`Banner image "${fileName}" (${filePath}) does not have an alpha channel. Share card banners require a transparent background.`,
		);
	}

	const { data, info } = await sharp(filePath)
		.ensureAlpha()
		.raw()
		.toBuffer({ resolveWithObject: true });

	const w = info.width;
	const h = info.height;
	let hasTransparency = false;
	let minX = w;
	let minY = h;
	let maxX = -1;
	let maxY = -1;

	for (let y = 0; y < h; y++) {
		const rowOffset = y * w * 4;
		for (let x = 0; x < w; x++) {
			const alpha = data[rowOffset + x * 4 + 3];
			if (alpha < 250) {
				hasTransparency = true;
			}
			if (alpha > 0) {
				if (x < minX) minX = x;
				if (x > maxX) maxX = x;
				if (y < minY) minY = y;
				if (y > maxY) maxY = y;
			}
		}
	}

	if (!hasTransparency) {
		throw new Error(
			`Banner image "${fileName}" (${filePath}) has an alpha channel but no transparent pixels. Share card banners require a transparent background.`,
		);
	}

	if (minX > maxX || minY > maxY) {
		throw new Error(
			`Banner image "${fileName}" (${filePath}) is completely transparent and contains no visible subject.`,
		);
	}

	const cx0 = Math.max(0, minX - DIORAMA_CROP_PAD);
	const cy0 = Math.max(0, minY - DIORAMA_CROP_PAD);
	const cx1 = Math.min(w - 1, maxX + DIORAMA_CROP_PAD);
	const cy1 = Math.min(h - 1, maxY + DIORAMA_CROP_PAD);
	const cw = cx1 - cx0 + 1;
	const chH = cy1 - cy0 + 1;

	const cropped = await sharp(data, { raw: { width: w, height: h, channels: 4 } })
		.extract({ left: cx0, top: cy0, width: cw, height: chH })
		.raw()
		.toBuffer();

	return { raw: cropped, width: cw, height: chH };
}

function getPreparedDiorama(filePath: string): Promise<PreparedDiorama> {
	let cached = preparedDioramaCache.get(filePath);
	if (!cached) {
		cached = prepareDiorama(filePath);
		preparedDioramaCache.set(filePath, cached);
	}
	return cached;
}

function keepShortAcronymPhrasesTogether(title: string): string {
	// Keep short acronym phrases like "AI Agent" from splitting across lines without altering text.
	return title.replace(/\b([A-Z]{2,3}) ([A-Za-z]+)/g, '$1\u00A0$2');
}

async function renderTitleLayer(
	title: string,
	fontFamily: string,
	fontSize: number,
	isCjk: boolean,
	fonts: Font[],
): Promise<{ png: Buffer; minY: number; maxY: number }> {
	const displayTitle = keepShortAcronymPhrasesTogether(title);
	const tree = {
		type: 'div',
		props: {
			style: {
				width: CARD_WIDTH,
				height: TITLE_CANVAS_HEIGHT,
				display: 'flex',
				justifyContent: 'center',
				alignItems: 'flex-start',
				paddingTop: 12,
				fontFamily,
			},
			children: [
				{
					type: 'div',
					props: {
						style: {
							width: TITLE_WIDTH,
							marginLeft: TITLE_MARGIN_X,
							marginRight: TITLE_MARGIN_X,
							display: 'flex',
							justifyContent: 'center',
							textAlign: 'center',
							textWrap: 'balance',
							fontSize,
							fontWeight: 700,
							lineHeight: isCjk ? 1.28 : 1.18,
							color: TITLE_COLOR,
						},
						children: displayTitle,
					},
				},
			],
		},
	};

	const svg = await satori(tree as Parameters<typeof satori>[0], {
		width: CARD_WIDTH,
		height: TITLE_CANVAS_HEIGHT,
		fonts,
	});
	const png = Buffer.from(
		new Resvg(svg, { fitTo: { mode: 'width', value: CARD_WIDTH } }).render().asPng(),
	);

	const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
	let minY = info.height;
	let maxY = 0;
	for (let y = 0; y < info.height; y++) {
		const rowOffset = y * info.width * 4;
		for (let x = 0; x < info.width; x++) {
			if (data[rowOffset + x * 4 + 3] > 8) {
				if (y < minY) minY = y;
				if (y > maxY) maxY = y;
				break;
			}
		}
	}
	if (minY > maxY) {
		minY = 0;
		maxY = Math.round(fontSize * 1.2);
	}

	return { png, minY, maxY };
}

export interface BannerCardInput {
	title: string;
	bannerPath: string;
	fontFamily: string;
	isCjk: boolean;
	fonts: Font[];
}

export async function renderBannerOgCard({
	title,
	bannerPath,
	fontFamily,
	isCjk,
	fonts,
}: BannerCardInput): Promise<Uint8Array> {
	let fontSize = Math.max(MIN_TITLE_FONT_SIZE, getBannerTitleFontSize(title, isCjk));
	let rendered = await renderTitleLayer(title, fontFamily, fontSize, isCjk, fonts);
	let textHeight = rendered.maxY - rendered.minY + 1;

	while (textHeight > 180 && fontSize > MIN_TITLE_FONT_SIZE) {
		fontSize = Math.max(MIN_TITLE_FONT_SIZE, fontSize - 4);
		rendered = await renderTitleLayer(title, fontFamily, fontSize, isCjk, fonts);
		textHeight = rendered.maxY - rendered.minY + 1;
	}

	const titleTopMargin = textHeight < 80 ? 44 : 34;
	const titleTopY = TOP_BAR_HEIGHT + titleTopMargin;
	const dioramaAreaTop = titleTopY + textHeight + MIN_TITLE_TO_DIORAMA_GAP;
	const dioramaAreaBottom = CARD_HEIGHT - BOTTOM_MARGIN;
	const availH = Math.max(120, dioramaAreaBottom - dioramaAreaTop);

	const prepared = await getPreparedDiorama(bannerPath);
	const resizedDiorama = await sharp(prepared.raw, {
		raw: { width: prepared.width, height: prepared.height, channels: 4 },
	})
		.resize({
			width: MAX_DIORAMA_WIDTH,
			height: availH,
			fit: 'inside',
			kernel: sharp.kernel.lanczos2,
		})
		.png()
		.toBuffer({ resolveWithObject: true });

	const dioLeft = Math.round((CARD_WIDTH - resizedDiorama.info.width) / 2);
	const dioTop = dioramaAreaTop + Math.round((availH - resizedDiorama.info.height) / 2);

	const titleCrop = await sharp(rendered.png)
		.extract({
			left: 0,
			top: rendered.minY,
			width: CARD_WIDTH,
			height: textHeight,
		})
		.png()
		.toBuffer();

	const topBar = await sharp({
		create: {
			width: CARD_WIDTH,
			height: TOP_BAR_HEIGHT,
			channels: 3,
			background: TOP_BAR_HEX,
		},
	})
		.png()
		.toBuffer();

	const output = await sharp({
		create: {
			width: CARD_WIDTH,
			height: CARD_HEIGHT,
			channels: 3,
			background: CARD_BG_HEX,
		},
	})
		.composite([
			{ input: resizedDiorama.data, left: dioLeft, top: dioTop },
			{ input: topBar, left: 0, top: 0 },
			{ input: titleCrop, left: 0, top: titleTopY },
		])
		.removeAlpha()
		.png({ compressionLevel: 9, adaptiveFiltering: true })
		.toBuffer();

	return new Uint8Array(output);
}
