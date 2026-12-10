'use client';

import { useMemo, useState, useEffect, useCallback } from 'react';
import type { RegistrySummary, SourceRecord, SourceDomain } from '@/lib/sourceRegistry';

/**
 * The registry browser.
 *
 * Three things
 * changed about how it works, not just how it looks:
 *
 *   · the eleven filter chips are gone. They were eleven identical
 *     outlined boxes · two rows on a desktop, five on a phone, before a
 *     single result · and they told you the names and the counts and
 *     nothing else. A proportional bar says the same thing in one row and
 *     also answers the question the chips could not: what is this
 *     registry actually made of. Jurisdiction and companies are most of
 *     it, and you could not see that before.
 *
 *   · the filter and the search live in the URL, so a filtered view can
 *     be linked to. On a page whose whole job is letting someone check a
 *     figure, "here is the source I mean" was not expressible.
 *
 *   · the rows carry the evidence tier, the weight, and links back into
 *     the dossiers that cite them. All three were already in the data.
 */

const DOMAIN_LABEL: Record<SourceDomain, string> = {
    dossier: 'Country dossier',
    jurisdiction: 'Jurisdiction',
    satellites: 'Satellites',
    launches: 'Launches',
    spaceports: 'Spaceports',
    vehicles: 'Launch vehicles',
    companies: 'Companies',
    groundStations: 'Ground stations',
    treaties: 'Treaties & law',
    budgets: 'Budgets',
    demographics: 'Demographics',
};

const DOMAIN_ORDER: SourceDomain[] = [
    'dossier', 'jurisdiction', 'companies', 'groundStations', 'budgets',
    'treaties', 'satellites', 'launches', 'spaceports', 'vehicles', 'demographics',
];

/** Evidence tier vocabulary · the same words SourcesTabView uses inside
 *  the workspace, so a reader meets one naming, not two. */
const TIER_LABEL: Record<number, string> = {
    1: 'Tier 1 · official',
    2: 'Tier 2 · survey',
    3: 'Tier 3 · curated',
    4: 'Tier 4 · inferred',
};

type Sort = 'weight' | 'name' | 'verified';

const PAGE = 100;

function plural(n: number, singular: string): string {
    return `${n.toLocaleString('en-US')} ${singular}${n === 1 ? '' : 's'}`;
}

function tryHost(url: string): string {
    try { return new URL(url).host.replace(/^www\./, ''); } catch { return url; }
}

/** An ISO3 code, or something that only looks like one. The dossier rows
 *  carry country codes; other domains carry company and station names,
 *  which have nowhere to link to. */
const ISO3 = /^[A-Z]{3}$/;

function SourceRow({ s, max }: { s: SourceRecord; max: number }) {
    const domain = s.domains[0];
    const pct = max > 0 ? Math.max(2, Math.round((s.cites / max) * 100)) : 0;
    const tier = s.tier;
    const isos = s.exampleEntities.filter(e => ISO3.test(e));
    const others = s.exampleEntities.filter(e => !ISO3.test(e));

    return (
        <li
            className="src-item"
            style={{ ['--cat' as string]: `var(--d-${domain})` }}
        >
            <div className="src-item-body">
                <a className="src-item-title" href={s.canonicalUrl} target="_blank" rel="noopener noreferrer">
                    {s.label}
                </a>
                <p className="src-item-meta">
                    <span className="src-item-host">{tryHost(s.canonicalUrl)}</span>
                    {s.urlCount && s.urlCount > 1 ? <span>{plural(s.urlCount, 'url')}</span> : null}
                    {s.entityCount ? <span>{plural(s.entityCount, 'dossier')}</span> : null}
                    {s.lastVerified && <span>verified {s.lastVerified}</span>}
                    {s.lastDataDate && <span>data {s.lastDataDate}</span>}
                </p>
                <div className="src-item-tags">
                    {s.domains.map(d => (
                        <span
                            key={d}
                            className="src-domain-tag"
                            style={{ ['--seg' as string]: `var(--d-${d})` }}
                        >
                            {DOMAIN_LABEL[d]}
                        </span>
                    ))}
                </div>
                {(isos.length > 0 || others.length > 0) && (
                    <div className="src-item-where">
                        <span>Cited in</span>
                        {isos.map(iso => (
                            <a key={iso} href={`/country/${iso.toLowerCase()}`}>{iso}</a>
                        ))}
                        {others.length > 0 && <span>{others.slice(0, 2).join(', ')}</span>}
                        {s.entityCount && s.entityCount > isos.length + others.length
                            ? <span>and {(s.entityCount - isos.length - others.length).toLocaleString('en-US')} more</span>
                            : null}
                    </div>
                )}
            </div>

            {tier ? (
                <span className={`src-tier src-tier-${tier >= 3 ? 3 : tier}`}>
                    {TIER_LABEL[tier] ?? `Tier ${tier}`}
                </span>
            ) : null}

            <div className="src-weight">
                <span className="src-weight-n">{s.cites.toLocaleString('en-US')}</span>
                <span className="src-weight-track" aria-hidden>
                    <span className="src-weight-fill" style={{ width: `${pct}%` }} />
                </span>
            </div>
        </li>
    );
}

export function SourcesBrowser({ registry }: { registry: RegistrySummary }) {
    const [q, setQ] = useState('');
    const [activeDomains, setActiveDomains] = useState<Set<SourceDomain>>(new Set());
    const [sort, setSort] = useState<Sort>('weight');
    const [shown, setShown] = useState(PAGE);

    /* Read the opening state out of the URL, once. A filtered registry is
     * the natural thing to send someone ("this is where that number comes
     * from") and there was no way to express it.
     *
     * In an effect, and not in a lazy initialiser, because this page is
     * prerendered: the server has no `window`, so reading the query during
     * render would make the server and the client disagree on the first
     * paint. Reading it after mount costs one extra render on the small
     * number of visits that arrive with a query, and keeps the page
     * static for everyone else · which matters, because it is public and
     * crawlable. */
    useEffect(() => {
        const p = new URLSearchParams(window.location.search);
        const term = p.get('q');
        const doms = p.get('domain');
        const so = p.get('sort');
        // eslint-disable-next-line react-hooks/set-state-in-effect
        if (term) setQ(term);
        if (doms) {
            const wanted = doms.split(',').filter(d => d in DOMAIN_LABEL) as SourceDomain[];
            if (wanted.length) setActiveDomains(new Set(wanted));
        }
        if (so === 'name' || so === 'verified') setSort(so);
    }, []);

    /* And write it back. `replaceState`, not push · this is a view, not a
     * step in a journey, and it should not fill the back button. */
    useEffect(() => {
        const p = new URLSearchParams();
        if (q.trim()) p.set('q', q.trim());
        if (activeDomains.size) p.set('domain', [...activeDomains].join(','));
        if (sort !== 'weight') p.set('sort', sort);
        const qs = p.toString();
        window.history.replaceState(null, '', qs ? `?${qs}` : window.location.pathname);
    }, [q, activeDomains, sort]);

    const filtered = useMemo(() => {
        const term = q.trim().toLowerCase();
        const rows = registry.sources.filter(s => {
            if (term
                && !s.label.toLowerCase().includes(term)
                && !s.url.includes(term)
                && !tryHost(s.canonicalUrl).toLowerCase().includes(term)) return false;
            if (activeDomains.size && !s.domains.some(d => activeDomains.has(d))) return false;
            return true;
        });
        if (sort === 'name') return [...rows].sort((a, b) => a.label.localeCompare(b.label));
        if (sort === 'verified') {
            /* Most recently verified first, and anything with no
             * verification date last rather than pretending to a position
             * it has not earned. */
            return [...rows].sort((a, b) => (b.lastVerified ?? '').localeCompare(a.lastVerified ?? ''));
        }
        return rows;
    }, [q, activeDomains, sort, registry.sources]);

    /* The bar is proportional to the whole registry, never to the filter ·
     * a composition that redraws itself as you filter stops being a
     * composition.
     *
     * The count line reads `registry.totalSources`, NOT the sum of
     * `byDomain`: a source cited by two domains appears in both counts, so
     * the sum came out at 3,112 against a registry of 3,064. Two numbers
     * for one thing, on the page whose job is being exact. */
    const max = filtered.length ? Math.max(...filtered.map(s => s.cites)) : 0;

    const toggleDomain = useCallback((d: SourceDomain) => {
        setShown(PAGE);
        setActiveDomains(prev => {
            const next = new Set(prev);
            if (next.has(d)) next.delete(d); else next.add(d);
            return next;
        });
    }, []);

    return (
        <section className="src-browser">
            <div className="src-comp" data-filtering={activeDomains.size > 0 ? 'true' : undefined}>
                <span className="src-comp-eyebrow">What the registry is made of</span>
                <div className="src-comp-bar" role="group" aria-label="Filter by domain">
                    {DOMAIN_ORDER.map(d => {
                        const n = registry.byDomain[d];
                        if (!n) return null;
                        const on = activeDomains.has(d);
                        return (
                            <button
                                key={d}
                                type="button"
                                className="src-comp-seg"
                                data-on={on ? 'true' : undefined}
                                onClick={() => toggleDomain(d)}
                                aria-pressed={on}
                                title={`${DOMAIN_LABEL[d]} · ${n.toLocaleString('en-US')} sources`}
                                aria-label={`${DOMAIN_LABEL[d]}, ${n} sources`}
                                style={{
                                    flexGrow: n,
                                    flexBasis: 0,
                                    ['--seg' as string]: `var(--d-${d})`,
                                }}
                            />
                        );
                    })}
                </div>
                <ul className="src-comp-key">
                    {DOMAIN_ORDER.map(d => {
                        const n = registry.byDomain[d];
                        if (!n) return null;
                        const on = activeDomains.has(d);
                        return (
                            <li key={d}>
                                <button
                                    type="button"
                                    className="src-comp-keybtn"
                                    data-on={on ? 'true' : undefined}
                                    aria-pressed={on}
                                    onClick={() => toggleDomain(d)}
                                    style={{ ['--seg' as string]: `var(--d-${d})` }}
                                >
                                    <i aria-hidden />
                                    {DOMAIN_LABEL[d]}
                                    <span className="src-comp-keyn">{n.toLocaleString('en-US')}</span>
                                </button>
                            </li>
                        );
                    })}
                    {activeDomains.size > 0 && (
                        <li>
                            <button type="button" className="src-comp-clear"
                                onClick={() => { setActiveDomains(new Set()); setShown(PAGE); }}>
                                Clear filter
                            </button>
                        </li>
                    )}
                </ul>
            </div>

            <div className="src-controls">
                <label className="src-search-wrap">
                    <span className="src-search-icon" aria-hidden>
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                            strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="11" cy="11" r="7" /><path d="m20 20-3.6-3.6" />
                        </svg>
                    </span>
                    <input
                        type="search"
                        className="src-search"
                        placeholder="Search a publisher or a domain"
                        value={q}
                        onChange={e => { setQ(e.target.value); setShown(PAGE); }}
                        aria-label="Search sources"
                    />
                </label>
                <div className="src-sort" role="group" aria-label="Sort">
                    {([
                        ['weight', 'Most cited'],
                        ['name', 'A to Z'],
                        ['verified', 'Recently verified'],
                    ] as [Sort, string][]).map(([k, label]) => (
                        <button
                            key={k}
                            type="button"
                            className="src-sort-btn"
                            data-on={sort === k ? 'true' : undefined}
                            aria-pressed={sort === k}
                            onClick={() => { setSort(k); setShown(PAGE); }}
                        >
                            {label}
                        </button>
                    ))}
                </div>
                <p className="src-count">
                    Showing <strong>{Math.min(shown, filtered.length).toLocaleString('en-US')}</strong>
                    {' of '}{filtered.length.toLocaleString('en-US')}
                    {filtered.length !== registry.totalSources
                        ? ` · ${registry.totalSources.toLocaleString('en-US')} in the registry`
                        : ''}
                </p>
            </div>

            {filtered.length === 0 ? (
                <div className="src-empty">
                    <p className="src-empty-title">Nothing matches that</p>
                    <p className="src-empty-sub">
                        No source in the registry matches the current search and filter.
                    </p>
                </div>
            ) : (
                <>
                    <ul className="src-list">
                        {filtered.slice(0, shown).map(s => <SourceRow key={s.url} s={s} max={max} />)}
                    </ul>
                    {filtered.length > shown && (
                        <button type="button" className="src-more" onClick={() => setShown(n => n + PAGE)}>
                            Show {Math.min(PAGE, filtered.length - shown).toLocaleString('en-US')} more
                            <span className="src-more-rest">
                                {(filtered.length - shown).toLocaleString('en-US')} left
                            </span>
                        </button>
                    )}
                </>
            )}
        </section>
    );
}
