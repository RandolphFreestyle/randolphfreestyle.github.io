// Isolated wrapper around Astro's experimental Container API for rendering
// Markdown and MDX collection entries outside a page route (used by RSS feeds).
import { loadRenderers } from 'astro:container';
import { getContainerRenderer as getMdxRenderer } from '@astrojs/mdx/container-renderer';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { type CollectionEntry, render } from 'astro:content';

let containerPromise: Promise<AstroContainer> | undefined;

function getContainer(): Promise<AstroContainer> {
	containerPromise ??= loadRenderers([getMdxRenderer()]).then((renderers) =>
		AstroContainer.create({ renderers }),
	);
	return containerPromise;
}

export async function renderBlogPostHtml(post: CollectionEntry<'blog'>): Promise<string> {
	const [{ Content }, container] = await Promise.all([render(post), getContainer()]);
	return container.renderToString(Content);
}
