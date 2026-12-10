import type { MetadataRoute } from 'next';
import { SITE_URL, siteUrl } from '@/lib/siteUrl';

/**
 * Robots policy. Public routes are indexable, the admin tooling and
 * the profile pages are not. The legacy redirect stubs that used to
 * sit at /map, /orbital-*, /space-news etc were archived in H2 of
 * so they no longer need disallow entries.
 */
export default function robots(): MetadataRoute.Robots {
    return {
        rules: [
            {
                userAgent: '*',
                allow: ['/'],
                disallow: [
                    '/admin',
                    '/api/',
                    '/profile',
                ],
            },
        ],
        sitemap: siteUrl('/sitemap.xml'),
        host: SITE_URL,
    };
}
