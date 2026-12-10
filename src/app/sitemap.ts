import type { MetadataRoute } from 'next';
import { allCountrySlugs } from '@/lib/countryPageData';
import { SITE_URL } from '@/lib/siteUrl';

/**
 * Sitemap for ALL IN SPACE. Lists live, indexable routes only.
 * Redirect stubs (/, /about, /jurisdiction/tool push to /explore) and
 * admin pages are excluded on purpose: a sitemap entry that 307s tells
 * crawlers the sitemap is unreliable. /methodology is now a real page.
 */
export default function sitemap(): MetadataRoute.Sitemap {
    const lastModified = new Date();

    // The 208 server-rendered, crawlable country dossier pages.
    const countryRoutes: MetadataRoute.Sitemap = allCountrySlugs().map((slug) => ({
        url: `${SITE_URL}/country/${slug}`,
        lastModified,
        changeFrequency: 'monthly',
        priority: 0.6,
    }));

    return [
        {
            url: `${SITE_URL}/explore`,
            lastModified,
            changeFrequency: 'daily',
            priority: 1.0,
        },
        {
            // The hub for the 208 dossiers · added with the index page.
            url: `${SITE_URL}/country`,
            lastModified,
            changeFrequency: 'monthly',
            priority: 0.8,
        },
        {
            url: `${SITE_URL}/jurisdiction`,
            lastModified,
            changeFrequency: 'weekly',
            priority: 0.7,
        },
        {
            url: `${SITE_URL}/methodology`,
            lastModified,
            changeFrequency: 'monthly',
            priority: 0.6,
        },
        {
            url: `${SITE_URL}/sources`,
            lastModified,
            changeFrequency: 'monthly',
            priority: 0.5,
        },
        {
            url: `${SITE_URL}/privacy`,
            lastModified,
            changeFrequency: 'yearly',
            priority: 0.2,
        },
        {
            url: `${SITE_URL}/terms`,
            lastModified,
            changeFrequency: 'yearly',
            priority: 0.2,
        },
        {
            url: `${SITE_URL}/cookies`,
            lastModified,
            changeFrequency: 'yearly',
            priority: 0.2,
        },
        ...countryRoutes,
    ];
}
