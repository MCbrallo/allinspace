import Link from 'next/link';
import { collectSources } from '@/lib/sourceRegistry';
import { SourcesBrowser } from './SourcesBrowser';
import './sources.css';

export const metadata = {
    title: 'Sources',
    description: 'Open registry of the primary sources cited across ALL IN SPACE.',
    alternates: { canonical: '/sources' },
    /* Declared per route. Without it this page inherited the root
     * layout's social card, whose `url` is the homepage, so the shared link
     * announced an og:url that contradicted this page's own canonical. */
    openGraph: {
        title: 'Sources · ALL IN SPACE',
        description: 'Open registry of the primary sources cited across ALL IN SPACE.',
        url: '/sources',
        images: ['/og-default.png'],
    },
};


/**
 * Licence notices.
 *
 * Citing a source is not the same as honouring its licence. Several upstream
 * datasets attach conditions beyond attribution, and the only
 * place any of them appeared was one sentence on the terms page that named
 * "SatNOGS (CC BY-SA)" without a version, without a link to the licence, and
 * without the share-alike notice that licence requires. So the notices live
 * here, next to the registry, one row per dataset, saying what the licence is,
 * what we changed, and what that obliges us to do.
 *
 * Only datasets that carry a formal licence are listed. Most official
 * statistics (UNOOSA, OECD, national agencies) are cited per figure in the
 * registry above and carry no separate licence text to reproduce.
 */
const LICENCES: {
    name: string; url: string; licence: string; licenceUrl: string;
    changes: string; obligation?: string;
}[] = [
    {
        name: 'SatNOGS Network',
        url: 'https://network.satnogs.org/stations/',
        licence: 'CC BY-SA 4.0',
        licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
        changes: 'Station records were filtered to those with a usable position, '
            + 'normalised to this platform’s schema, assigned an ISO country code and merged '
            + 'with curated operator records. Placeholder coordinates were removed.',
        obligation: 'Share alike · the ground station records derived from SatNOGS are made '
            + 'available under CC BY-SA 4.0, the same licence, and may be reused on those terms.',
    },
    {
        name: 'GCAT · General Catalog of Artificial Space Objects, Jonathan McDowell',
        url: 'https://planet4589.org/space/gcat',
        licence: 'CC BY 4.0',
        licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
        changes: 'Objects were aggregated by owner state and operational status to produce '
            + 'per-country satellite counts.',
    },
    {
        name: 'Wikidata',
        url: 'https://www.wikidata.org',
        licence: 'CC0 1.0 · public domain dedication',
        licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
        changes: 'Selected items were queried and reshaped into ground station and treaty records.',
    },
    {
        name: 'Universe Today',
        url: 'https://www.universetoday.com',
        licence: 'CC BY 4.0',
        licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
        changes: 'Headlines and links only, shown in the briefing feed and linked back to the original.',
    },
    {
        name: 'UK Space Agency · GOV.UK',
        url: 'https://www.gov.uk/government/organisations/uk-space-agency',
        licence: 'Open Government Licence v3.0',
        licenceUrl: 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/',
        changes: 'Headlines and links only, shown in the briefing feed.',
    },
    {
        name: 'NASA · including GIBS imagery and agency newsrooms',
        url: 'https://www.nasa.gov',
        licence: 'Not copyrighted · US Government work',
        licenceUrl: 'https://www.nasa.gov/nasa-brand-center/images-and-media/',
        changes: 'Imagery is displayed as a map overlay at the published resolution; headlines link back.',
        obligation: 'NASA does not endorse this platform and its logo is not used.',
    },
    {
        name: 'Esri World Imagery basemap',
        url: 'https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9',
        licence: 'Esri terms of use · attribution required',
        licenceUrl: 'https://www.esri.com/en-us/legal/terms/full-master-agreement',
        changes: 'Tiles are displayed unmodified. Credit to Esri, Maxar and Earthstar Geographics '
            + 'is shown on the map itself.',
    },
];

function Licences() {
    return (
        <section className="src-section src-lic" aria-labelledby="src-lic-h">
            <h2 id="src-lic-h" className="src-section-h">Licences</h2>
            <p className="src-section-lead">
                Some of the datasets above carry conditions beyond citation. Each one is listed
                here with its licence, what we changed, and anything the licence obliges us to do
                in return. Datasets not listed are official statistics cited per figure with no
                separate licence text.
            </p>
            <ul className="src-lic-list">
                {LICENCES.map(l => (
                    <li key={l.name} className="src-lic-item">
                        <p className="src-lic-name">
                            <a href={l.url} target="_blank" rel="noopener noreferrer">{l.name}</a>
                            <span className="src-lic-badge">
                                <a href={l.licenceUrl} target="_blank" rel="noopener noreferrer">{l.licence}</a>
                            </span>
                        </p>
                        <p className="src-lic-changes"><span>Changes</span> {l.changes}</p>
                        {l.obligation && (
                            <p className="src-lic-oblig"><span>Obligation</span> {l.obligation}</p>
                        )}
                    </li>
                ))}
            </ul>
        </section>
    );
}

export default function SourcesPage() {
    const registry = collectSources();
    const t = registry.byTier;
    return (
        <main className="src-page">
            <div className="src-wrap">
                <header className="src-hero">
                    <Link href="/explore" className="a-back src-back" aria-label="Back to the workspace">
                        <span className="a-back-arrow" aria-hidden><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5" /><path d="m12 19-7-7 7-7" /></svg></span>
                        <span>Back to the workspace</span>
                    </Link>
                    <h1 className="src-title">Sources</h1>
                    <p className="src-lead">
                        Every figure across ALL IN SPACE carries a primary source. This is the open
                        registry of those sources: who published it, how many records rest on it,
                        how strong the evidence is, and which dossiers cite it. Open a row to read
                        the original.
                    </p>

                    {/* One figure, and what it is made of.

                        This was four numbers of equal weight, two of them totals
                        and two a hand-picked pair of domains, so Companies (741)
                        and Ground stations (139) were missing from a summary of
                        the registry while Country dossier sat there reading 3.
                        The composition is the bar below. The tier roll-up answers
                        the question a registry exists for, which is not how much
                        but how good, and it has been in the data all along. */}
                    <div className="src-summary">
                        <span className="src-summary-n">{registry.totalSources.toLocaleString('en-US')}</span>
                        <span className="src-summary-l">
                            primary sources
                            <span className="src-summary-roll">
                                {t.tier1.toLocaleString('en-US')} official
                                {' · '}{t.tier2.toLocaleString('en-US')} survey
                                {' · '}{t.tier3plus.toLocaleString('en-US')} curated
                                {t.untiered > 0 ? ` · ${t.untiered.toLocaleString('en-US')} not tiered` : ''}
                                {' · '}{registry.totalCites.toLocaleString('en-US')} cited records
                            </span>
                        </span>
                        <span className="src-summary-built">Registry built {registry.generatedAt}</span>
                    </div>
                </header>

                <SourcesBrowser registry={registry} />

                {/* Own research, apart and labelled.

                    The dossier corpus cites this platform's own research passes
                    over a thousand times. That is a real part of where the
                    dossiers come from, so removing it would be dishonest. It is
                    also not a primary source, and since the list sorts by weight
                    it would otherwise open a page headed "primary sources" with
                    us. Shown, named, counted, and kept out of the figure above. */}
                {registry.selfResearch.length > 0 && (
                    <section className="src-section src-self" aria-labelledby="src-self-h">
                        <h2 id="src-self-h" className="src-section-h">Our own research</h2>
                        <p className="src-section-lead">
                            {registry.selfResearchCites.toLocaleString('en-US')} citations in the country
                            dossiers point at research passes we ran ourselves rather than at an outside
                            publisher. They are listed here, and they are not part of the
                            {' '}{registry.totalSources.toLocaleString('en-US')} above.
                        </p>
                        <ul className="src-list">
                            {registry.selfResearch.map(s => (
                                <li key={s.url} className="src-item" style={{ ['--cat' as string]: 'var(--gold)' }}>
                                    <div className="src-item-body">
                                        <a className="src-item-title" href={s.canonicalUrl} target="_blank" rel="noreferrer">
                                            {s.label}
                                        </a>
                                        <p className="src-item-meta">
                                            <span className="src-item-host">{s.url.replace(/^https?:\/\//, '').split('/')[0]}</span>
                                            {s.entityCount ? <span>{s.entityCount.toLocaleString('en-US')} dossiers</span> : null}
                                        </p>
                                    </div>
                                    <div className="src-weight">
                                        <span className="src-weight-n">{s.cites.toLocaleString('en-US')}</span>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    </section>
                )}

                <Licences />

                <footer className="src-foot">
                    <p>
                        Methodology and confidence ratings are documented on the{' '}
                        <Link href="/methodology">methodology page</Link>. Every dataset above carries its
                        primary source; gaps are marked openly and never filled with invented data.
                        Country dossier figures are current as of June 2026, while the live feeds
                        (launches, satellites, news) update continuously.
                    </p>
                    <p className="src-foot-links">
                        <Link href="/country">Country dossiers</Link>
                        <span aria-hidden>·</span>
                        <Link href="/privacy">Privacy</Link>
                        <span aria-hidden>·</span>
                        <Link href="/terms">Terms</Link>
                        <span aria-hidden>·</span>
                        <Link href="/cookies">Cookies</Link>
                    </p>
                </footer>
            </div>
        </main>
    );
}
