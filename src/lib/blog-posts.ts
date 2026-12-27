import { getCollection } from 'astro:content';

// Every page, feed and share image lists posts through here, so a draft shows only on the dev server.
export const getBlogPosts = () => getCollection('blog', ({ data }) => import.meta.env.DEV || !data.draft);
