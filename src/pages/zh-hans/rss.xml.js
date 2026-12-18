import { blogRss } from '../../lib/blog-rss';

export function GET(context) {
	return blogRss(context.site, 'zh-hans');
}
