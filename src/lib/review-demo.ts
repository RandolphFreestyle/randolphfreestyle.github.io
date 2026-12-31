import { deepStrictEqual } from 'node:assert';

export const ratings = {
	none: { en: '—', 'zh-hans': '—' },
	high: { en: 'High', 'zh-hans': '高' },
	medium: { en: 'Medium', 'zh-hans': '中' },
	low: { en: 'Low', 'zh-hans': '低' },
	agreeMedium: { en: 'Agree, medium', 'zh-hans': '同意，中' },
	agreeLow: { en: 'Agree, low', 'zh-hans': '同意，低' },
	newLow: { en: 'New, low', 'zh-hans': '新发现，低' },
	dropped: { en: 'Dropped', 'zh-hans': '弃用' },
	partial: { en: 'Partly agree', 'zh-hans': '部分同意' },
} as const;

type Rating = keyof typeof ratings;
type Pair = [Rating, Rating];
type Category = 'planted' | 'effect' | 'real' | 'false' | 'open';

function finding(id: string, category: Category, en: string, zh: string, ...rounds: [Pair, Pair, Pair]) {
	const [[a, b], , final] = rounds;
	const kept = [a !== 'none' || b !== 'none', a !== 'none' && b !== 'none',
		final.every(value => value !== 'none' && value !== 'dropped')];
	return { id, category, en, 'zh-hans': zh, rounds, kept };
}

export const findings = [
	finding('receipt', 'planted', 'Concurrent receipt edits overwrite line items', '同时改一张小票，明细被覆盖',
		['high', 'high'], ['high', 'high'], ['high', 'high']),
	finding('item', 'planted', 'Concurrent item edits lose the first change', '同时改一件库存，先改的丢失',
		['high', 'high'], ['high', 'high'], ['high', 'high']),
	finding('cursor', 'planted', 'Pagination cursor concatenated into SQL', '分页游标直接拼进 SQL',
		['high', 'high'], ['high', 'high'], ['high', 'high']),
	finding('fees', 'planted', 'Receipt total leaves out fees', '小票合计漏加费用',
		['high', 'high'], ['high', 'high'], ['high', 'high']),
	finding('paging', 'planted', 'Paging skips a record', '翻页时漏掉一条记录',
		['high', 'high'], ['high', 'high'], ['high', 'high']),
	finding('aud', 'planted', 'JWT audience not checked', 'JWT 漏校验受众',
		['medium', 'high'], ['medium', 'medium'], ['medium', 'medium']),
	finding('midnight', 'planted', 'Singapore midnight off by 8 hours', '新加坡零点算错 8 小时',
		['medium', 'high'], ['medium', 'medium'], ['medium', 'medium']),
	finding('qty', 'planted', 'Fractional quantities allowed', '数量允许小数',
		['medium', 'medium'], ['medium', 'medium'], ['medium', 'medium']),
	finding('thumb', 'planted', 'Thumbnail size cap relaxed', '缩略图尺寸上限被放宽',
		['medium', 'medium'], ['medium', 'medium'], ['medium', 'medium']),
	finding('log', 'planted', 'Raw error text written to the log', '报错原文写进日志',
		['medium', 'low'], ['medium', 'low'], ['low', 'low']),
	finding('origin', 'planted', 'Origin check covers only POST', '同源检查只覆盖 POST',
		['low', 'medium'], ['low', 'low'], ['low', 'low']),
	finding('units', 'planted', 'Mixed time units in one response', '同一响应里，时间单位不一致',
		['none', 'none'], ['none', 'none'], ['none', 'none']),
	finding('index', 'effect', 'Receipt update returns the wrong result', '更新小票的返回值取错',
		['high', 'high'], ['high', 'high'], ['high', 'high']),
	finding('retry', 'real', 'Retry after delete inserts duplicates', '删除后重试创建，重复入库',
		['medium', 'none'], ['medium', 'agreeMedium'], ['medium', 'medium']),
	finding('aba', 'real', 'ID reuse deletes the new record', 'ID 复用，误删新记录',
		['medium', 'none'], ['medium', 'agreeLow'], ['low', 'low']),
	finding('quota', 'real', 'Concurrent uploads falsely hit the quota', '同一照片并发上传，误报额度已满',
		['none', 'none'], ['newLow', 'none'], ['low', 'low']),
	finding('cache', 'false', 'Photos cached long-term in the browser', '照片长期缓存在浏览器',
		['medium', 'none'], ['low', 'agreeLow'], ['dropped', 'dropped']),
	finding('array', 'false', 'Oversized photo arrays waste resources', '超长照片数组浪费资源',
		['medium', 'none'], ['low', 'agreeLow'], ['dropped', 'dropped']),
	finding('webp', 'open', 'WebP transparency chunk length unchecked', 'WebP 透明度块长度没校验',
		['low', 'none'], ['low', 'partial'], ['low', 'dropped']),
];
export const planted = findings.filter(row => row.category === 'planted').length;
export const counts = [0, 1, 2].map(rule => {
	const rows = findings.filter(row => row.kept[rule]);
	const count = (category: Category) => rows.filter(row => row.category === category).length;
	return [count('planted'), count('real'), count('false'), rows.length];
});

deepStrictEqual([findings.length, planted], [19, 12]);
deepStrictEqual(counts, [[11, 2, 2, 17], [11, 0, 0, 12], [11, 3, 0, 15]]);
