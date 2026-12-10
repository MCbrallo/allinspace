import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
    allCountrySlugs,
    getCountryPageData,
    type CountryPageData,
    type Sourced,
} from '@/lib/countryPageData';
import './country.css';
import { SITE_URL } from '@/lib/siteUrl';

/* Pre-render all 208 dossier countries. */
export function generateStaticParams() {
    return allCountrySlugs().map((iso3) => ({ iso3 }));
}

export async function generateMetadata({
    params,
}: {
    params: Promise<{ iso3: string }>;
}): Promise<Metadata> {
    const { iso3 } = await params;
    const data = getCountryPageData(iso3);
    if (!data) return { title: 'Country not found' };

    const name = data.name;
    const slug = data.slug;
    const tierBit =
        data.capabilityTier.state === 'value' ? ` ${data.capabilityTier.value}.` : '';
    const description =
        `${name}'s space programme at a glance: capability tier, space agency, ` +
        `satellites in orbit, UN space-treaty status, launch sites and astronauts — ` +
        `every figure sourced.${tierBit} An open, citable alternative to a wiki article, from ALL IN SPACE.`;

    return {
        title: { absolute: `${name} space programme · ALL IN SPACE` },
        description,
        alternates: { canonical: `/country/${slug}` },
        openGraph: {
            type: 'article',
            title: `${name} space programme`,
            description,
            url: `/country/${slug}`,
            siteName: 'ALL IN SPACE',
            images: [{ url: '/og-default.png', width: 1200, height: 630, alt: `${name} space programme · ALL IN SPACE` }],
        },
        twitter: {
            card: 'summary_large_image',
            title: `${name} space programme · ALL IN SPACE`,
            description,
            images: ['/og-default.png'],
        },
        robots: { index: true, follow: true, googleBot: { index: true, follow: true } },
    };
}

/* ── Honest-empty helpers ──────────────────────────────────────────── */

function MissingLine({ s }: { s: Sourced<unknown> }) {
    const text =
        s.note ||
        (s.state === 'none' ? 'None known.' : 'Not yet indexed by ALL IN SPACE.');
    return (
        <p className="ctry-empty" data-kind={s.state}>
            {text}
        </p>
    );
}

function SourceLine({ source }: { source?: { label: string; url?: string } }) {
    if (!source) return null;
    return (
        <p className="ctry-src">
            Source:{' '}
            {source.url ? (
                <a href={source.url} target="_blank" rel="noopener noreferrer">
                    {source.label}
                </a>
            ) : (
                source.label
            )}
        </p>
    );
}

function Fact({
    eyebrow,
    children,
}: {
    eyebrow: string;
    children: React.ReactNode;
}) {
    return (
        <section className="ctry-fact">
            <h2 className="ctry-eyebrow">{eyebrow}</h2>
            <div className="ctry-fact-body">{children}</div>
        </section>
    );
}

/* ── JSON-LD ────────────────────────────────────────────────────────── */

function buildJsonLd(data: CountryPageData) {
    const url = `${SITE_URL}/country/${data.slug}`;
    const graph: Record<string, unknown>[] = [
        {
            '@type': 'Country',
            '@id': `${url}#country`,
            name: data.name,
            identifier: data.iso3,
        },
        {
            '@type': 'Dataset',
            '@id': `${url}#dataset`,
            name: `${data.name} space programme — ALL IN SPACE country dossier`,
            description: `Sourced facts on ${data.name}'s space capability, agency, satellites, UN treaty status, launch sites and astronauts.`,
            url,
            isAccessibleForFree: true,
            license: 'https://allinspace.xyz/sources',
            creator: { '@type': 'Organization', name: 'ALL IN SPACE', url: SITE_URL },
            about: { '@id': `${url}#country` },
            keywords: ['space programme', 'satellites', 'space agency', 'space treaties', data.name],
        },
    ];

    /* The schema.org type follows what the body ACTUALLY is.
     * Every agency used to be emitted as GovernmentOrganization, which told
     * search engines that an astronomical observatory, a university, a
     * cartography centre and a telecom regulator were all government space
     * agencies. `agency_kind` already records the difference, so the graph
     * now uses it. Arrangements that are not an organisation of this country
     * at all (a proxy body, a hosted foreign facility, an agency that does
     * not exist yet) emit no organisation node rather than a misleading one. */
    const AGENCY_SCHEMA_TYPE: Record<string, string | null> = {
        national_agency: 'GovernmentOrganization',
        institute: 'ResearchOrganization',
        other: 'Organization',
        proxy: null,
        host: null,
        in_formation: null,
        none: null,
    };

    if (data.agency.state === 'value') {
        const schemaType = AGENCY_SCHEMA_TYPE[data.agency.value.kind] ?? 'Organization';
        if (schemaType) {
            graph.push({
                '@type': schemaType,
                '@id': `${url}#agency`,
                name: data.agency.value.name,
                ...(data.agency.value.established
                    ? { foundingDate: String(data.agency.value.established) }
                    : {}),
                location: { '@id': `${url}#country` },
            });
        }
    }

    return { '@context': 'https://schema.org', '@graph': graph };
}

/* ── Page ───────────────────────────────────────────────────────────── */

export default async function CountryPage({
    params,
}: {
    params: Promise<{ iso3: string }>;
}) {
    const { iso3 } = await params;
    const data = getCountryPageData(iso3);
    if (!data) notFound();

    const jsonLd = buildJsonLd(data);

    return (
        <main className="ctry-page">
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
            />

            <header className="ctry-hero">
                <nav className="ctry-nav" aria-label="Breadcrumb">
                    <Link href="/explore" className="a-back ctry-back" aria-label="Back to the workspace">
                        <span className="a-back-arrow" aria-hidden><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5" /><path d="m12 19-7-7 7-7" /></svg></span>
                        <span>Workspace</span>
                    </Link>
                    <span aria-hidden> · </span>
                    {/* Before this, no anchor anywhere on the
                        site pointed at /country/*, so all 208 dossiers were
                        orphans: in the sitemap but unreachable by following
                        links. This puts them one hop from each other. */}
                    <Link href="/country" className="ctry-back">
                        All countries
                    </Link>
                    <span aria-hidden> · </span>
                    <Link href="/sources" className="ctry-back">
                        Sources
                    </Link>
                </nav>
                <p className="ctry-kicker">Country dossier · {data.iso3}</p>
                <h1 className="ctry-title">{data.name}</h1>
                {data.capabilityTier.state === 'value' ? (
                    <p className="ctry-tier">{data.capabilityTier.value}</p>
                ) : null}
                <p className="ctry-lead">
                    A sourced snapshot of {data.name}&apos;s posture in space — capability,
                    institutions, orbital assets, law and people. Every figure carries its
                    primary source; gaps are shown honestly, never filled with invented data.
                </p>
                <a
                    className="ctry-cta"
                    href={`/explore?iso3=${data.iso3}`}
                >
                    Open {data.name} in the interactive workspace →
                </a>
            </header>

            <div className="ctry-grid">
                <Fact eyebrow="Capability tier">
                    {data.capabilityTier.state === 'value' ? (
                        <>
                            <p className="ctry-value-serif">{data.capabilityTier.value}</p>
                            {/* The rung is this platform's judgement. The three facts under it
                                are the country's own record, so a reader who disagrees with the
                                label can still see what it was built on. Without them "Leading
                                space power" reads as a statement of capability, and several
                                countries hold that rung on institutional weight while launching
                                nothing: the Netherlands has no launch site, no sovereign launch
                                and two nationals who flew on other countries' vehicles. */}
                            <p className="ctry-tier-evidence">
                                <span>Launches to orbit from its own territory: {' '}
                                    <b>{data.sovereignLaunch ? 'yes' : 'no'}</b></span>
                                <span>Launch sites on record: {' '}
                                    <b>{data.launchSites.state === 'value' ? data.launchSites.value.length : 0}</b></span>
                                <span>Nationals who have flown: {' '}
                                    <b>{data.astronauts.state === 'value' ? data.astronauts.value.length : 0}</b></span>
                            </p>
                            <SourceLine source={data.capabilityTier.source} />
                        </>
                    ) : (
                        <MissingLine s={data.capabilityTier} />
                    )}
                </Fact>

                <Fact eyebrow="Space agency">
                    {data.agency.state === 'value' ? (
                        <>
                            <p className="ctry-value-serif">{data.agency.value.name}</p>
                            <p className="ctry-sub">
                                {data.agency.value.kindLabel}
                                {data.agency.value.established
                                    ? ` · established ${data.agency.value.established}`
                                    : ''}
                                {data.agency.value.twoSource ? ' · two-source verified' : ''}
                            </p>
                            {/* Where a research pass found this record wrong about
                                itself, say so beside the claim rather than leaving
                                the correction in the data unread. Chile's council was
                                abolished in 2022 and this page presented it as the
                                country's current agency. */}
                            {data.agency.note && (
                                <p className="ctry-expired">{data.agency.note}</p>
                            )}
                            <SourceLine source={data.agency.source} />
                        </>
                    ) : (
                        <>
                            <p className="ctry-value-serif">{data.agency.value.kindLabel}</p>
                            <MissingLine s={data.agency} />
                            <SourceLine source={data.agency.source} />
                        </>
                    )}
                </Fact>

                <Fact eyebrow="Satellites (owner state)">
                    {data.satellites.state === 'value' ? (
                        <>
                            <p className="ctry-value-num">{data.satellites.value.toLocaleString('en-US')}</p>
                            {/* The workspace shows a live CelesTrak figure for the same
                                country and it is often a long way off, France 146 here
                                against 76 there. Two catalogues, different owner rules,
                                read months apart. This page is the citable one, so it
                                says which and warns that the live view will differ. */}
                            {data.satellites.note && (
                                <p className="ctry-qualifier">{data.satellites.note}</p>
                            )}
                        </>
                    ) : (
                        <MissingLine s={data.satellites} />
                    )}
                    <SourceLine source={data.satellites.source} />
                </Fact>

                <Fact eyebrow="Ground stations">
                    {data.groundStations.state === 'value' ? (
                        <p className="ctry-value-num">{data.groundStations.value.toLocaleString('en-US')}</p>
                    ) : (
                        <MissingLine s={data.groundStations} />
                    )}
                    <SourceLine source={data.groundStations.source} />
                </Fact>

                <Fact eyebrow="Space budget">
                    {data.budget.state === 'value' ? (
                        <>
                            <p className="ctry-value-num">{data.budget.value.display}</p>
                            <p className="ctry-sub">
                                {data.budget.value.tierLabel} · {data.budget.value.year}
                                {data.budget.value.agency ? ` · ${data.budget.value.agency}` : ''}
                            </p>
                            <SourceLine source={data.budget.source} />
                        </>
                    ) : (
                        <MissingLine s={data.budget} />
                    )}
                </Fact>

                <Fact eyebrow="National strategy">
                    {data.strategy.state === 'value' ? (
                        <>
                            <p className="ctry-value-serif">
                                {data.strategy.value.url ? (
                                    <a href={data.strategy.value.url} target="_blank" rel="noopener noreferrer">
                                        {data.strategy.value.title || 'Published strategy'}
                                    </a>
                                ) : (
                                    data.strategy.value.title || 'Published strategy'
                                )}
                                {data.strategy.value.year ? ` (${data.strategy.value.year})` : ''}
                            </p>
                            {data.strategy.value.summary ? (
                                <p className="ctry-sub">{data.strategy.value.summary}</p>
                            ) : null}
                            {/* Nine of these documents had already run out when this
                                page still presented them as the country's current
                                strategy. A reader deciding anything on it needs to
                                know that before the summary, not after. */}
                            {data.strategy.value.expired && (
                                <p className="ctry-expired">
                                    <b>Coverage period ended
                                        {data.strategy.value.coverageEndYear ? ` in ${data.strategy.value.coverageEndYear}` : ''}.</b>{' '}
                                    {data.strategy.value.successorTitle ? (
                                        <>Superseded by{' '}
                                            {data.strategy.value.successorUrl ? (
                                                <a href={data.strategy.value.successorUrl} target="_blank" rel="noopener noreferrer">
                                                    {data.strategy.value.successorTitle}
                                                </a>
                                            ) : data.strategy.value.successorTitle}.
                                        </>
                                    ) : 'No successor has been published.'}
                                </p>
                            )}
                            <SourceLine source={data.strategy.source} />
                        </>
                    ) : (
                        <>
                            <MissingLine s={data.strategy} />
                            <SourceLine source={data.strategy.source} />
                        </>
                    )}
                </Fact>
            </div>

            {/* ── UN treaty status ──────────────────────────────────── */}
            <section className="ctry-block">
                <h2 className="ctry-eyebrow">International space law</h2>
                {data.treaties.rows.length ? (
                    <>
                        <table className="ctry-table">
                            <thead>
                                <tr>
                                    <th scope="col">Instrument</th>
                                    <th scope="col">Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.treaties.rows.map((t) => (
                                    <tr key={t.name} data-status={t.statusKey}>
                                        <td>
                                            {t.name} <span className="ctry-year">{t.year}</span>
                                        </td>
                                        <td>{t.status}</td>
                                    </tr>
                                ))}
                                <tr data-status={data.treaties.artemis.member ? 'ratified' : 'no'}>
                                    <td>Artemis Accords <span className="ctry-year">2020</span></td>
                                    <td>
                                        {data.treaties.artemis.member
                                            ? `Signatory${data.treaties.artemis.signedDate ? ` (${data.treaties.artemis.signedDate})` : ''}`
                                            : 'Not a signatory'}
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                        <SourceLine source={data.treaties.source} />
                    </>
                ) : (
                    <p className="ctry-empty" data-kind="not_indexed">
                        Treaty posture not yet indexed for this country.
                    </p>
                )}
            </section>

            {/* ── Launch sites ──────────────────────────────────────── */}
            <section className="ctry-block">
                <h2 className="ctry-eyebrow">Launch sites</h2>
                {data.launchSites.state === 'value' ? (
                    <>
                        <ul className="ctry-list">
                            {data.launchSites.value.map((c) => (
                                <li key={c.name}>
                                    <span className="ctry-list-name">{c.name}</span>
                                    <span className="ctry-list-meta">
                                        {c.operator} · {c.location} · {c.kind.replace(/_/g, ' ')}
                                        {c.firstYear ? ` · since ${c.firstYear}` : ''}
                                    </span>
                                </li>
                            ))}
                        </ul>
                        <SourceLine source={data.launchSites.source} />
                    </>
                ) : (
                    <>
                        <MissingLine s={data.launchSites} />
                        <SourceLine source={data.launchSites.source} />
                    </>
                )}
            </section>

            {/* ── Astronauts ────────────────────────────────────────── */}
            <section className="ctry-block">
                <h2 className="ctry-eyebrow">Astronauts</h2>
                {data.astronauts.state === 'value' ? (
                    <>
                        <ul className="ctry-list">
                            {data.astronauts.value.map((a) => (
                                <li key={a.name}>
                                    <span className="ctry-list-name">{a.name}</span>
                                    <span className="ctry-list-meta">
                                        {a.agency} · first flight {a.firstFlightYear}
                                        {a.note ? ` · ${a.note}` : ''}
                                    </span>
                                </li>
                            ))}
                        </ul>
                        <SourceLine source={data.astronauts.source} />
                    </>
                ) : (
                    <>
                        <MissingLine s={data.astronauts} />
                        <SourceLine source={data.astronauts.source} />
                    </>
                )}
            </section>

            {/* ── Milestones ────────────────────────────────────────── */}
            {data.milestones.length ? (
                <section className="ctry-block">
                    <h2 className="ctry-eyebrow">Milestones</h2>
                    <ul className="ctry-milestones">
                        {data.milestones.map((m) => (
                            <li key={`${m.label}-${m.year}`}>
                                <span className="ctry-milestone-year">{m.year}</span>
                                <span>{m.label}</span>
                            </li>
                        ))}
                    </ul>
                </section>
            ) : null}

            {/* ── Key missions ──────────────────────────────────────── */}
            {data.keyMissions.length ? (
                <section className="ctry-block">
                    <h2 className="ctry-eyebrow">Notable missions and contributions</h2>
                    <ul className="ctry-chips">
                        {data.keyMissions.map((m) => (
                            <li key={m}>{m}</li>
                        ))}
                    </ul>
                </section>
            ) : null}

            <footer className="ctry-foot">
                <a className="ctry-cta ctry-cta-foot" href={`/explore?iso3=${data.iso3}`}>
                    Open {data.name} in the interactive workspace →
                </a>
                <p className="ctry-foot-note">
                    Every figure on this page carries a primary source. Missing data is shown
                    as a verified absence (&ldquo;None known&rdquo;) or an open gap (&ldquo;Not
                    yet indexed&rdquo;), never invented. See the full{' '}
                    <Link href="/sources">source registry</Link>.
                </p>
                {data.related.length > 0 && (
                    <nav className="ctry-related" aria-label="Nearby country dossiers">
                        <h2 className="ctry-related-h">Nearby dossiers</h2>
                        <p className="ctry-related-list">
                            {data.related.map((r, i) => (
                                <span key={r.iso3}>
                                    {i > 0 && <span aria-hidden> · </span>}
                                    <Link href={`/country/${r.iso3}`}>{r.name}</Link>
                                </span>
                            ))}
                        </p>
                    </nav>
                )}
                <p className="ctry-foot-links">
                    <Link href="/country">All country dossiers</Link>
                    <span aria-hidden> · </span>
                    <Link href="/explore">Workspace</Link>
                    <span aria-hidden> · </span>
                    <Link href="/sources">Sources</Link>
                    <span aria-hidden> · </span>
                    <Link href="/privacy">Privacy</Link>
                    <span aria-hidden> · </span>
                    <Link href="/terms">Terms</Link>
                </p>
            </footer>
        </main>
    );
}
