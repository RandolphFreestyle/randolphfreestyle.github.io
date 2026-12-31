// @ts-check

import { satteri } from '@astrojs/markdown-satteri';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { defineConfig, fontProviders } from 'astro/config';
import { zhFonts } from './scripts/zh-fonts.mjs';

/** Wrap every Markdown-generated <table> in <div class="table-wrap"> for horizontal scrolling on narrow viewports.
 *  It takes focus so the arrow keys can scroll it too, like Astro's code blocks.
 *  @type {NonNullable<import('@astrojs/markdown-satteri').SatteriProcessorOptions['hastPlugins']>[number]} */
const wrapTablesPlugin = {
	name: 'wrap-tables',
	element: {
		filter: ['table'],
		visit(node) {
			return {
				type: 'element',
				tagName: 'div',
				properties: { className: ['table-wrap'], tabIndex: 0 },
				children: [node],
			};
		},
	},
};

// https://astro.build/config
export default defineConfig({
	site: 'https://randolphfreestyle.com',
	trailingSlash: 'always',
	// Under 3 KB compressed on the largest page: cheaper than another round trip before the first paint.
	build: { inlineStylesheets: 'always' },
	markdown: {
		processor: satteri({
			hastPlugins: [wrapTablesPlugin],
		}),
	},
	integrations: [mdx(), sitemap(), zhFonts],
	fonts: [
		{
			provider: fontProviders.google(),
			name: 'EB Garamond',
			cssVariable: '--font-heading',
			weights: [500, 600, 700],
			styles: ['normal'],
			subsets: ['latin', 'latin-ext'],
			fallbacks: ['serif'],
		},
		{
			provider: fontProviders.google(),
			name: 'Crimson Pro',
			cssVariable: '--font-body',
			weights: [400, 700],
			styles: ['normal', 'italic'],
			subsets: ['latin', 'latin-ext'],
			fallbacks: ['serif'],
		},
	],
});
