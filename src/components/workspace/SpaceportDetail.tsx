'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { spaceportFor } from '@/lib/spaceports';
import { resolveByISO3 } from '@/lib/countryRegistry';
import { useWorkspace } from './workspaceStore';

/** Slug + mission for a notable-launch chip · fetched from
 *  /api/launches-by so the GCAT launch catalogue stays server-only. */
interface NotableLaunch { id: string; mission: string }

/**
 * Spaceport / launch facility entity surface  / 5b.
 *
 * Mirrors SatelliteDetail and CompanyDetail's editorial style:
 * serif name, codes row, chips, hairline-separated sections,
 * definition list, no tile chrome.
 *
 * Sections
 *   IDENTITY  · name, alt-codes (KSC, CCAFS), country pivot chip
 *   ABSTRACT  · Wikidata one-line description when present
 *   PROFILE   · definition list (Country, Established, Operators)
 *   LOCATION  · lat / lng, Google Maps link
 *   LINKS     · Wikipedia
 *
 * No featured tier yet · Wikidata coverage is solid (107 spaceports,
 * 92 with Wikipedia, 91 with coords) so the long-form prose comes
 * from the Wikipedia link, not an in-app curation.
 */

const TONE = {
    sky:     '#1F3A6B',
    amber:   '#8B4F1A',
    emerald: '#1B5E3F',
    violet:  '#4A2570',
    rose:    '#7E2240',
    slate:   '#475467',
};

function Row({ term, value, empty }: {
    term: string;
    value: React.ReactNode | null | undefined;
    empty?: string;
}) {
    const isEmpty = value == null || value === '';
    if (isEmpty && !empty) return null;
    return (
        <>
            <dt>{term}</dt>
            <dd className={isEmpty ? 'sd-empty' : ''}>{isEmpty ? empty : value}</dd>
        </>
    );
}

export default function SpaceportDetail({ id }: { id: string }) {
    const { select } = useWorkspace();
    const rec = spaceportFor(id);

    // Payload · notable launches come from /api/launches-by
    // (GCAT launch catalogue is server-only). Hook runs unconditionally
    // so order stays stable across the not-found early return below.
    const [notable, setNotable] = useState<NotableLaunch[]>([]);
    /* A failed request was indistinguishable from an empty result:
     * the section just did not render, so a network problem read as
     * "this has no launch history". */
    const [notableFailed, setNotableFailed] = useState(false);
    useEffect(() => {
        let cancelled = false;
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setNotable([]);
        setNotableFailed(false);
        if (!rec) return;
        fetch(`/api/launches-by?spaceport=${encodeURIComponent(rec.id)}&limit=8`)
            .then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
            .then(d => { if (!cancelled) setNotable(d?.launches ?? []); })
            .catch(() => { if (!cancelled) setNotableFailed(true); });
        return () => { cancelled = true; };
    }, [id, rec]);

    if (!rec) {
        return (
            <>
                <div className="ws-panel-head">
                    <p className="ws-panel-title">Spaceport</p>
                    <p className="ws-panel-sub">Not in catalogue</p>
                </div>
                <div className="ws-panel-body sd">
                    <p className="sd-empty">
                        No record found for id <code>{id}</code>. Re-run
                        npm run ingest:spaceports to refresh from Wikidata.
                    </p>
                </div>
            </>
        );
    }

    const country = rec.country ? resolveByISO3(rec.country) : null;
    const iso2 = country?.iso2.toLowerCase() ?? '';
    const pivotToCountry = () => {
        if (!country || !rec.country) return;
        select({ type: 'country', iso3: rec.country, name: country.name });
    };
    /* Notable launches · up to 8 chips that pivot into LaunchDetail,
     * fetched above (keyed by spaceport slug; the route also accepts the
     * legacy GCAT site code). Empty when no catalogue row joins. */
    const pivotToLaunch = (id: string, name: string) => () => {
        select({ type: 'launchEvent', id, name });
    };

    return (
        <>
            <div className="ws-panel-head">
                <p className="ws-panel-title">Spaceport</p>
                <p className="ws-panel-sub">Launch facility</p>
            </div>

            <div className="ws-panel-body sd">

                <header className="sd-id">
                    <h2 className="sd-name">{rec.name}</h2>
                    {rec.altNames && rec.altNames.length > 0 && (
                        <p className="sd-alt">{rec.altNames.slice(0, 3).join(' · ')}</p>
                    )}
                    <div className="sd-chips">
                        {country && (
                            <button
                                type="button"
                                className="sd-chip sd-chip-pivot"
                                onClick={pivotToCountry}
                                title={`Open ${country.name}`}
                                style={{ ['--chip' as string]: TONE.sky }}
                            >
                                {iso2 && (
                                    /* eslint-disable-next-line @next/next/no-img-element */
                                    <img className="sd-chip-flag"
                                        src={`https://flagcdn.com/w20/${iso2}.png`}
                                        srcSet={`https://flagcdn.com/w40/${iso2}.png 2x`}
                                        alt="" loading="lazy" decoding="async" />
                                )}
                                {country.name}
                            </button>
                        )}
                        {rec.establishedYear && (
                            <span className="sd-chip" style={{ ['--chip' as string]: TONE.amber }}>
                                Since {rec.establishedYear}
                            </span>
                        )}
                    </div>
                </header>

                {rec.description && (
                    <p className="sd-abstract">{rec.description}</p>
                )}

                <motion.section
                    className="sd-section"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                >
                    <h3 className="sd-h" style={{ color: TONE.violet }}>Profile</h3>
                    <dl className="sd-dl">
                        <Row term="Country" value={country?.name}/>
                        <Row term="Founded" value={rec.establishedYear}/>
                        <Row
                            term="Operator"
                            empty="Not catalogued"
                            value={rec.operators && rec.operators.length > 0
                                ? rec.operators.slice(0, 3).join(' · ')
                                : null}
                        />
                    </dl>
                </motion.section>

                {rec.lat != null && rec.lng != null && (
                    <motion.section
                        className="sd-section"
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.08, duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                    >
                        <h3 className="sd-h" style={{ color: TONE.rose }}>Location</h3>
                        <dl className="sd-dl">
                            <Row term="Latitude"  value={`${rec.lat.toFixed(4)}°`}/>
                            <Row term="Longitude" value={`${rec.lng.toFixed(4)}°`}/>
                        </dl>
                    </motion.section>
                )}

                {notableFailed && notable.length === 0 && (
                    <p className="sd-fetch-failed" role="status">
                        The launch history could not be loaded. This spaceport may well have
                        flown; the list is missing because the request failed.
                    </p>
                )}

                {notable.length > 0 && (
                    <motion.section
                        className="sd-related"
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.12, duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                    >
                        <h3 className="sd-h" style={{ color: TONE.slate }}>Notable launches</h3>
                        <div className="sd-related-list">
                            {notable.map(l => (
                                <button
                                    key={l.id}
                                    type="button"
                                    className="sd-related-chip"
                                    onClick={pivotToLaunch(l.id, l.mission)}
                                    title={`Open ${l.mission}`}
                                >
                                    {l.mission}
                                </button>
                            ))}
                        </div>
                    </motion.section>
                )}

                {(rec.wikipediaUrl || (rec.lat != null && rec.lng != null)) && (
                    <nav className="sd-links" aria-label="External links">
                        {rec.wikipediaUrl && (
                            <a href={rec.wikipediaUrl} target="_blank" rel="noopener noreferrer">Wikipedia ↗</a>
                        )}
                        {rec.lat != null && rec.lng != null && (
                            <a href={`https://www.openstreetmap.org/?mlat=${rec.lat}&mlon=${rec.lng}&zoom=11`}
                               target="_blank" rel="noopener noreferrer">OpenStreetMap ↗</a>
                        )}
                    </nav>
                )}
            </div>
        </>
    );
}
