import fs from 'node:fs';
import path from 'node:path';
import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection } from 'astro:content';
import { Resvg } from '@resvg/resvg-js';
import satori, { type Font } from 'satori';
import { SITE_DESCRIPTION, SITE_TITLE, ZH_HANS_SITE_DESCRIPTION } from '../../consts';
import { htmlLangFor, splitId } from '../../i18n';
import { getBlogPosts } from '../../lib/blog-posts';
import { findBannerImage, renderBannerOgCard } from '../../lib/og-banner';

const TTF_UA =
	'Mozilla/5.0 (Macintosh; U; Intel Mac OS X 10_6_8; de-at) AppleWebKit/533.21.1 (KHTML, like Gecko) Version/5.0.5 Safari/533.21.1';

const OG_FONTS_DIR = path.resolve(process.cwd(), 'src/assets/og-fonts');

function loadLocalFont(filename: string): Buffer {
	const filePath = path.join(OG_FONTS_DIR, filename);
	if (!fs.existsSync(filePath)) {
		throw new Error(`Missing required OG font file: ${filePath}`);
	}
	return fs.readFileSync(filePath);
}

const ebGaramondRegular = loadLocalFont('EBGaramond-Regular.ttf');
const ebGaramondBold = loadLocalFont('EBGaramond-Bold.ttf');

const cjkFontCache = new Map<string, ArrayBuffer>();

async function fetchCjkSubsetFont(
	family: 'Noto Serif SC' | 'Noto Serif TC',
	weight: 400 | 700,
	text: string,
	includeEllipsis = false,
): Promise<ArrayBuffer> {
	const extra = includeEllipsis ? ['…'] : [];
	const uniqueChars = Array.from(new Set([...text].filter((ch) => ch.charCodeAt(0) > 0x7f).concat(extra)))
		.sort()
		.join('');
	const cacheKey = `${family}::${weight}::${uniqueChars}`;
	const cached = cjkFontCache.get(cacheKey);
	if (cached) return cached;

	const cssUrl = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}:wght@${weight}&text=${encodeURIComponent(uniqueChars)}`;
	const cssRes = await fetch(cssUrl, { headers: { 'User-Agent': TTF_UA } });
	if (!cssRes.ok) {
		throw new Error(`Failed to fetch Google Fonts CSS for ${family} (${weight}): ${cssRes.status} ${cssRes.statusText}`);
	}

	const css = await cssRes.text();
	const match = css.match(/url\((https?:\/\/[^)]+)\)\s*format\(['"]?([^'")]+)['"]?\)/i);
	if (!match) {
		throw new Error(`Could not extract font URL from Google Fonts CSS for ${family} (${weight})`);
	}

	const [, fontUrl, format] = match;
	if (format.toLowerCase() === 'woff2') {
		throw new Error(`Google Fonts returned unsupported woff2 format for ${family}; satori requires ttf/otf/woff`);
	}

	const fontRes = await fetch(fontUrl);
	if (!fontRes.ok) {
		throw new Error(`Failed to download ${family} (${weight}) subset font: ${fontRes.status} ${fontRes.statusText}`);
	}

	const buffer = await fontRes.arrayBuffer();
	if (buffer.byteLength === 0) {
		throw new Error(`Downloaded empty font buffer for ${family} (${weight})`);
	}

	cjkFontCache.set(cacheKey, buffer);
	return buffer;
}

function formatCardDate(date: Date | undefined, htmlLang: string): string {
	if (!date) return '';
	if (htmlLang === 'zh-Hans' || htmlLang === 'zh-Hant-TW') {
		return `${date.getUTCFullYear()}年${date.getUTCMonth() + 1}月${date.getUTCDate()}日`;
	}
	return date.toLocaleDateString('en-US', {
		year: 'numeric',
		month: 'short',
		day: 'numeric',
		timeZone: 'UTC',
	});
}

interface CardProps {
	title: string;
	subtitle?: string;
	date?: Date;
	htmlLang: string;
	isDefault?: boolean;
	bannerSlug?: string;
}

export const getStaticPaths: GetStaticPaths = async () => {
	const [blogEntries, projectEntries] = await Promise.all([
		getBlogPosts(),
		getCollection('projects', ({ data }) => import.meta.env.DEV || !data.draft),
	]);

	const blogPaths = blogEntries.map((entry) => {
		const { lang, slug } = splitId(entry.id);
		return {
			params: { path: `blog/${entry.id}` },
			props: {
				title: entry.data.title,
				date: entry.data.pubDate,
				htmlLang: htmlLangFor(lang, entry.data.title),
				bannerSlug: slug,
			} satisfies CardProps,
		};
	});

	const projectPaths = projectEntries.map((entry) => {
		const { lang } = splitId(entry.id);
		return {
			params: { path: `projects/${entry.id}` },
			props: {
				title: entry.data.title,
				date: entry.data.pubDate,
				htmlLang: htmlLangFor(lang, entry.data.title),
			} satisfies CardProps,
		};
	});

	const defaultPath = {
		params: { path: 'default' },
		props: {
			title: SITE_TITLE,
			subtitle: SITE_DESCRIPTION,
			htmlLang: 'en',
			isDefault: true,
		} satisfies CardProps,
	};

	const zhHansDefaultPath = {
		params: { path: 'zh-hans/default' },
		props: {
			title: SITE_TITLE,
			subtitle: ZH_HANS_SITE_DESCRIPTION,
			htmlLang: 'zh-Hans',
			isDefault: true,
		} satisfies CardProps,
	};

	return [...blogPaths, ...projectPaths, defaultPath, zhHansDefaultPath];
};

export const GET: APIRoute = async ({ props }) => {
	const { title, subtitle, date, htmlLang, isDefault, bannerSlug } = props as CardProps;
	const bannerPath = bannerSlug ? findBannerImage(bannerSlug) : undefined;
	const dateText = formatCardDate(date, htmlLang);
	const regularText = [subtitle, dateText].filter(Boolean).join('');
	const hasNonAsciiTitle = /[^\u0000-\u007F]/.test(title);
	const hasNonAsciiRegular = !bannerPath && /[^\u0000-\u007F]/.test(regularText);
	const isCjk = htmlLang === 'zh-Hans' || htmlLang === 'zh-Hant-TW' || hasNonAsciiTitle;
	const cjkFamily: 'Noto Serif SC' | 'Noto Serif TC' =
		htmlLang === 'zh-Hant-TW' ? 'Noto Serif TC' : 'Noto Serif SC';

	const fonts: Font[] = [
		{
			name: 'EB Garamond',
			data: ebGaramondRegular,
			weight: 400,
			style: 'normal',
		},
		{
			name: 'EB Garamond',
			data: ebGaramondBold,
			weight: 700,
			style: 'normal',
		},
	];

	if (hasNonAsciiTitle) {
		const cjkBoldData = await fetchCjkSubsetFont(cjkFamily, 700, title, !bannerPath);
		fonts.push({
			name: cjkFamily,
			data: cjkBoldData,
			weight: 700,
			style: 'normal',
		});
	}

	if (hasNonAsciiRegular) {
		const cjkRegularData = await fetchCjkSubsetFont(cjkFamily, 400, regularText, Boolean(subtitle));
		fonts.push({
			name: cjkFamily,
			data: cjkRegularData,
			weight: 400,
			style: 'normal',
		});
	}

	const fontFamily = hasNonAsciiTitle || hasNonAsciiRegular ? `"${cjkFamily}", "EB Garamond"` : '"EB Garamond"';

	if (bannerPath) {
		const pngData = await renderBannerOgCard({
			title,
			bannerPath,
			fontFamily,
			isCjk,
			fonts,
		});
		return new Response(new Uint8Array(pngData), {
			headers: {
				'Content-Type': 'image/png',
			},
		});
	}

	let titleFontSize = isCjk ? 54 : 58;
	if (isDefault) {
		titleFontSize = 68;
	} else if (!isCjk && title.length > 60) {
		titleFontSize = 52;
	} else if (isCjk && title.length > 26) {
		titleFontSize = 52;
	}

	const tree = {
		type: 'div',
		props: {
			style: {
				width: 1200,
				height: 630,
				display: 'flex',
				flexDirection: 'column',
				backgroundColor: '#faf8f3',
				color: '#1c1c1c',
				fontFamily,
			},
			children: [
				{
					type: 'div',
					props: {
						style: {
							width: 1200,
							height: 8,
							backgroundColor: '#1f5c46',
						},
					},
				},
				{
					type: 'div',
					props: {
						style: {
							width: 1040,
							height: 510,
							marginTop: 56,
							marginLeft: 80,
							display: 'flex',
							flexDirection: 'column',
							justifyContent: 'space-between',
						},
						children: [
							isDefault
								? {
										type: 'div',
										props: {
											style: {
												width: 56,
												height: 4,
												backgroundColor: '#1f5c46',
											},
										},
									}
								: {
										type: 'div',
										props: {
											style: {
												display: 'flex',
												alignItems: 'center',
												width: 1040,
												fontSize: 30,
												fontWeight: 700,
												color: '#1c1c1c',
												letterSpacing: '0.01em',
											},
											children: SITE_TITLE,
										},
									},
							{
								type: 'div',
								props: {
									style: {
										display: 'flex',
										flexDirection: 'column',
										width: 1040,
									},
									children: [
										{
											type: 'div',
											props: {
												style: {
													display: 'block',
													width: 1040,
													maxHeight: Math.round(titleFontSize * (isCjk ? 1.38 : 1.24) * 3.15),
													fontSize: titleFontSize,
													fontWeight: 700,
													lineHeight: isDefault ? 1.15 : isCjk ? 1.38 : 1.24,
													color: '#1c1c1c',
													overflow: 'hidden',
													textOverflow: 'ellipsis',
													lineClamp: 3,
													wordBreak: 'break-word',
												},
												children: title,
											},
										},
										...(subtitle
											? [
													{
														type: 'div',
														props: {
															style: {
																display: 'block',
																width: 1040,
																marginTop: 24,
																fontSize: 30,
																fontWeight: 400,
																lineHeight: 1.45,
																color: '#1c1c1c',
																overflow: 'hidden',
																textOverflow: 'ellipsis',
																lineClamp: 3,
																wordBreak: 'break-word',
															},
															children: subtitle,
														},
													},
												]
											: []),
									],
								},
							},
							{
								type: 'div',
								props: {
									style: {
										display: 'flex',
										justifyContent: 'space-between',
										alignItems: 'center',
										width: 1040,
										borderTop: '1px solid #dad7cd',
										paddingTop: 22,
										fontSize: 26,
										fontWeight: 400,
										color: '#5b605d',
									},
									children: [
										{
											type: 'div',
											props: {
												style: { display: 'flex' },
												children: 'randolphfreestyle.com',
											},
										},
										...(dateText
											? [
													{
														type: 'div',
														props: {
															style: { display: 'flex' },
															children: dateText,
														},
													},
												]
											: []),
									],
								},
							},
						],
					},
				},
			],
		},
	};

	const svg = await satori(tree as Parameters<typeof satori>[0], {
		width: 1200,
		height: 630,
		fonts,
	});

	const resvg = new Resvg(svg, {
		fitTo: {
			mode: 'width',
			value: 1200,
		},
	});
	const pngData = resvg.render().asPng();

	return new Response(new Uint8Array(pngData), {
		headers: {
			'Content-Type': 'image/png',
		},
	});
};
