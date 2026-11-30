import { load } from 'cheerio';
import type { Context } from 'hono';
import pMap from 'p-map';

import type { DataItem, Route } from '@/types';
import cache from '@/utils/cache';
import ofetch from '@/utils/ofetch';
import { getRouteLimit } from '@/utils/route-limit';
import parser from '@/utils/rss-parser';
import { parseDate } from '@/utils/time';

const rootUrl = 'https://www.sarvam.ai';

export const route: Route = {
    path: '/blogs',
    categories: ['programming'],
    example: '/sarvam/blogs',
    radar: [
        {
            source: ['www.sarvam.ai/blogs', 'www.sarvam.ai'],
        },
    ],
    name: 'Blog',
    description: 'Full-text articles from the Sarvam AI blog.',
    maintainers: ['xixipangma'],
    handler,
    url: 'www.sarvam.ai/blogs',
};

async function handler(ctx: Context) {
    const feedUrl = `${rootUrl}/rss.xml`;
    const feed = await parser.parseURL(feedUrl);
    const limit = getRouteLimit(ctx, 10);

    const list = (feed.items || []).filter((item) => item.link).slice(0, limit);

    const items = await pMap(
        list,
        (item) =>
            cache.tryGet(item.link!, async (): Promise<DataItem> => {
                const response = await ofetch(item.link!, { responseType: 'text' });
                const $ = load(response);

                const body = $('article > section').eq(1);
                const content = body.length ? body : $('article').first();

                content.find('aside, script, style, noscript, button[aria-label^="Copy link"]').remove();
                content.find('astro-island').each((_, el) => {
                    $(el).removeAttr('props component-url renderer-url opts uid prefix ssr client');
                });
                content.find('img').each((_, el) => {
                    const $el = $(el);
                    $el.removeAttr('srcset sizes');
                    const src = $el.attr('src');
                    if (src && src.startsWith('/')) {
                        $el.attr('src', `${rootUrl}${src}`);
                    }
                });

                const description = content.html() || item.content || item.summary;
                const image = item.enclosure?.url || $('meta[property="og:image"]').attr('content');

                return {
                    title: item.title ?? $('h1').first().text().trim(),
                    link: item.link!,
                    pubDate: item.pubDate ? parseDate(item.pubDate) : undefined,
                    description,
                    image,
                    enclosure_url: item.enclosure?.url,
                    enclosure_type: item.enclosure?.type || (item.enclosure?.url ? 'image/jpeg' : undefined),
                };
            }),
        { concurrency: 5 }
    );

    return {
        title: feed.title || 'Sarvam AI Blog',
        link: `${rootUrl}/blogs`,
        description: feed.description || 'Builds and breakthroughs, product launches, research, and lessons from building AI for India.',
        item: items,
    };
}
