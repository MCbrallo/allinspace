import type { Metadata } from 'next';

/**
 * Server wrapper for the client-only /profile page so it can carry
 * route metadata. Indexing is already blocked by robots.ts,
 * so only the title and canonical live here.
 */
export const metadata: Metadata = {
    title: 'Profile',
    alternates: { canonical: '/profile' },
    /* Explicit noindex. robots.txt disallowing a path is NOT
     * the same as asking for it not to be indexed: a disallowed URL can still
     * be indexed URL only, from external links, precisely because the crawler
     * is forbidden to fetch the page and therefore never sees a noindex. A
     * private account page should carry both. */
    robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
};

export default function ProfileLayout({ children }: { children: React.ReactNode }) {
    return children;
}
