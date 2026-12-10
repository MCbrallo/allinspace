import type { Metadata } from 'next';
import Link from 'next/link';
import { allCountrySlugs, countryName } from '@/lib/countryPageData';
import { getAllCountriesByRegion } from '@/lib/countryRegistry';
import './[iso3]/country.css';

/**
 * Index of the 208 country dossiers.
 *
 * Why this page exists. The platform generates 208 server rendered dossier
 * pages and lists them in the sitemap, but without this page not one HTML
 * anchor anywhere on the site pointed at /country/*. Every one of them would be an
 * orphan: reachable only by guessing the URL or by finding it in the sitemap.
 * The country rail inside /explore is a client component, so its entries are
 * not links a crawler can follow, and no other surface linked out either.
 *
 * That wasted the single largest body of content the project has, and it is
 * the layer the master plan calls the citability layer: the thing that makes
 * a jurisdiction score or a capability tier linkable from outside. An index
 * fixes it with one page, gives the dossiers an internal hub, and gives a
 * reader a way to browse them that does not require the WebGL workspace to
 * load first.
 */

export const metadata: Metadata = {
    title: 'Country dossiers',
    description:
        'Sourced space programme dossiers for 208 countries and territories: capability tier, national space body, satellites, launch sites, UN treaty status and astronauts.',
    alternates: { canonical: '/country' },
    openGraph: {
        title: 'Country dossiers · ALL IN SPACE',
        description: 'Sourced space programme dossiers for 208 countries and territories.',
        url: '/country',
        images: ['/og-default.png'],
    },
};

export default function CountryIndexPage() {
    /* Only the countries that actually have a dossier page, grouped the same
     * way the rest of the product groups them. */
    const covered = new Set(allCountrySlugs().map(s => s.toUpperCase()));
    const byRegion = getAllCountriesByRegion(covered);
    const regions = Object.entries(byRegion).filter(([, list]) => list.length > 0);
    const total = covered.size;

    return (
        <main className="ctry-page">
            <header className="ctry-head">
                <p className="ctry-eyebrow">Country dossiers</p>
                <h1 className="ctry-title">{total} countries and territories</h1>
                <p className="ctry-lede">
                    Every dossier carries the same sourced sections: capability tier, the national
                    body responsible for space, satellites attributed to the country, launch sites,
                    UN treaty status and astronauts. Each figure links its own source, and a gap is
                    shown as a gap rather than filled in.
                </p>
            </header>

            {regions.map(([region, list]) => (
                <section key={region} className="ctry-index-region">
                    <h2 className="ctry-index-region-name">
                        {region}
                        <span className="ctry-index-count">{list.length}</span>
                    </h2>
                    <ul className="ctry-index-list">
                        {list
                            .slice()
                            .sort((a, b) => a.name.localeCompare(b.name))
                            .map(entry => (
                                <li key={entry.iso3}>
                                    <Link href={`/country/${entry.iso3.toLowerCase()}`}>
                                        {countryName(entry.iso3) || entry.name}
                                    </Link>
                                </li>
                            ))}
                    </ul>
                </section>
            ))}

            <footer className="ctry-index-foot">
                <p>
                    Prefer the map? <Link href="/explore">Open the workspace</Link> to see the same
                    data as a globe, or read{' '}
                    <Link href="/methodology">how the scoring works</Link> and the{' '}
                    <Link href="/sources">full source registry</Link>.
                </p>
            </footer>
        </main>
    );
}
