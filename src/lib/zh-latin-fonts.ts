import { type CssVariable, fontData } from 'astro:assets';

/**
 * Standard Google Fonts unicode ranges for the subsets configured in astro.config.mjs.
 * Keeping these aligned with the subsets prevents Chinese pages from eagerly downloading
 * latin-ext woff2 files when only basic Latin / ASCII digits appear on the page.
 */
const SUBSET_UNICODE_RANGE: Record<string, string> = {
	latin:
		'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
	'latin-ext':
		'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF',
};

interface ZhLatinAliasConfig {
	sourceVar: CssVariable;
	aliasFamily: string;
	aliasVar: string;
	sizeAdjust: string;
}

/**
 * Optical scale factors for Latin fallback faces paired with Noto Serif SC/TC on Chinese pages.
 * Reuses the exact self-hosted woff2 URLs emitted by Astro's Fonts API (no duplicate files).
 */
const ZH_LATIN_ALIASES: readonly ZhLatinAliasConfig[] = [
	{
		sourceVar: '--font-heading',
		aliasFamily: 'EB Garamond ZH',
		aliasVar: '--font-heading-zh',
		sizeAdjust: '112%',
	},
	{
		sourceVar: '--font-body',
		aliasFamily: 'Crimson Pro ZH',
		aliasVar: '--font-body-zh',
		sizeAdjust: '120%',
	},
];

function buildAliasRules(config: ZhLatinAliasConfig): string {
	const faces = fontData[config.sourceVar] ?? [];
	const rules: string[] = [];

	for (const face of faces) {
		const srcValue = face.src
			.map((s) => {
				let part = `url("${s.url}")`;
				if (s.format) part += ` format("${s.format}")`;
				if (s.tech) part += ` tech(${s.tech})`;
				return part;
			})
			.join(',');
		if (!srcValue) continue;

		const declarations = [
			`font-family:"${config.aliasFamily}"`,
			`src:${srcValue}`,
			'font-display:swap',
		];
		if (face.weight) declarations.push(`font-weight:${face.weight}`);
		if (face.style) declarations.push(`font-style:${face.style}`);
		const unicodeRange = face.subset ? SUBSET_UNICODE_RANGE[face.subset] : undefined;
		if (unicodeRange) declarations.push(`unicode-range:${unicodeRange}`);
		declarations.push(`size-adjust:${config.sizeAdjust}`);

		rules.push(`@font-face{${declarations.join(';')};}`);
	}

	return rules.join('');
}

let cachedCss: string | null = null;

export function getZhLatinFontCss(): string {
	if (cachedCss !== null) return cachedCss;

	const faceRules = ZH_LATIN_ALIASES.map(buildAliasRules).join('');
	const varDecls = ZH_LATIN_ALIASES.map((a) => `${a.aliasVar}:"${a.aliasFamily}"`).join(';');
	cachedCss = `${faceRules}:root{${varDecls};}`;
	return cachedCss;
}
