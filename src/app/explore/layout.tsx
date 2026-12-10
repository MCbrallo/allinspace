import type { Metadata } from 'next';

/**
 * Per-route metadata for /explore. The page itself is a client component
 * so it cannot export `metadata`; this layout supplies it server side.
 */
export const metadata: Metadata = {
    title: 'Explore',
    description: 'The ALL IN SPACE workspace: live satellites by orbit class, the global space industry by country, jurisdiction scoring, government budgets, briefings and Earth observation overlays on one interactive globe.',
    alternates: { canonical: '/explore' },
    /* `images` is load-bearing on BOTH blocks. Declaring an
     * openGraph or twitter object here REPLACES the root layout's block rather
     * than merging with it, so omitting images left this route with no
     * og:image at all. Since the domain root 307s to /explore, that meant
     * every share of allinspace.xyz previewed as an imageless card, on the one
     * page the site most wants shared. */
    openGraph: {
        title: 'Explore · ALL IN SPACE',
        description: 'Live satellites, the global space industry, country capability and Earth observation overlays on one interactive globe.',
        url: '/explore',
        images: ['/og-default.png'],
    },
    twitter: {
        card: 'summary_large_image',
        title: 'Explore · ALL IN SPACE',
        description: 'Live satellites, the global space industry, country capability and Earth observation overlays on one interactive globe.',
        images: ['/og-default.png'],
    },
};

export default function ExploreLayout({ children }: { children: React.ReactNode }) {
    return children;
}
