import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const relatedRef = z
	.string()
	.regex(
		/^(blog|projects)\/(?!zh-han[st]\/)\S+$/,
		'related entries must be "<blog|projects>/<slug>" without a language prefix',
	);
const relatedField = z.array(relatedRef).min(1).max(3).optional();

const blog = defineCollection({
	// Load Markdown and MDX files in the `src/content/blog/` directory.
	loader: glob({ base: './src/content/blog', pattern: '**/*.{md,mdx}' }),
	// Type-check frontmatter using a schema
	schema: ({ image }) =>
		z.object({
			title: z.string(),
			description: z.string(),
			kind: z.enum(['post', 'note']).default('post'),
			// Drafts show on the dev server and are left out of the built site
			draft: z.boolean().default(false),
			keyFinding: z.string().optional(),
			// Transform string to Date object
			pubDate: z.coerce.date(),
			updatedDate: z.coerce.date().optional(),
			heroImage: z.optional(image()),
			ogImage: z.optional(image()),
			related: relatedField,
		}),
});

const projects = defineCollection({
	// Each project is one Markdown/MDX file in `src/content/projects/`.
	loader: glob({ base: './src/content/projects', pattern: '**/*.{md,mdx}' }),
	schema: ({ image }) =>
		z.object({
			title: z.string(),
			description: z.string(),
			// Tech stack, e.g. ['PowerShell', 'JavaScript']
			stack: z.array(z.string()).default([]),
			// Optional project details
			status: z.enum(['active', 'paused', 'archived']).optional(),
			models: z.array(z.string()).optional(),
			aiScope: z.string().optional(),
			verification: z.string().optional(),
			role: z.string().optional(),
			period: z.string().optional(),
			// Optional links; leave out if the repo is private
			repo: z.string().url().optional(),
			demo: z.string().url().optional(),
			pubDate: z.coerce.date(),
			updatedDate: z.coerce.date().optional(),
			coverImage: image().optional(),
			coverAlt: z.string().optional(),
			coverCaption: z.string().optional(),
			heroImage: z.optional(image()),
			ogImage: z.optional(image()),
			// Lower number = shown first on /projects
			order: z.number().default(100),
			// Drafts are built locally (npm run dev) but hidden from the live site
			draft: z.boolean().default(false),
			related: relatedField,
		}),
});

export const collections = { blog, projects };
