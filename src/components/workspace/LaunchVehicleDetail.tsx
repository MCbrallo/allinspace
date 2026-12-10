'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { vehicleFor } from '@/lib/launchVehicles';
import { resolveByISO3 } from '@/lib/countryRegistry';
import { useWorkspace } from './workspaceStore';

/** Slug + mission for a notable-launch chip · fetched from
 *  /api/launches-by so the GCAT launch catalogue stays server-only. */
interface NotableLaunch { id: string; mission: string }

/**
 * Launch vehicle entity surface.
 *
 * Reads from vehicleFor(id). Mirrors the SatelliteDetail / Company
 * Detail / SpaceportDetail editorial pattern: serif name, codes
 * row, chips, hairline-separated sections, definition list.
 *
 * Sections
 *   IDENTITY  · name, alt-names, country pivot chip, status chip
 *   ABSTRACT  · Wikidata one-line description
 *   PROFILE   · definition list (First flight, Retired, Height,
 *               Payload LEO, Payload GTO, Manufacturer)
 *   LINKS     · Wikipedia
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

function fmtDate(iso?: string): string | null {
    if (!iso) return null;
    const d = new Date(iso);
    if (isNaN(d.getTime())) return null;
    return d.toLocaleDateString('en-GB', { year: 'numeric', month: 'short', day: 'numeric' });
}

export default function LaunchVehicleDetail({ id }: { id: string }) {
    const { select } = useWorkspace();
    const rec = vehicleFor(id);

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
        fetch(`/api/launches-by?vehicle=${encodeURIComponent(rec.id)}&limit=8`)
            .then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
            .then(d => { if (!cancelled) setNotable(d?.launches ?? []); })
            .catch(() => { if (!cancelled) setNotableFailed(true); });
        return () => { cancelled = true; };
    }, [id, rec]);

    if (!rec) {
        return (
            <>
                <div className="ws-panel-head">
                    <p className="ws-panel-title">Launch vehicle</p>
                    <p className="ws-panel-sub">Not in catalogue</p>
                </div>
                <div className="ws-panel-body sd">
                    <p className="sd-empty">
                        No record found for id <code>{id}</code>. Re-run
                        npm run ingest:vehicles to refresh from Wikidata.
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
     * fetched above. Empty for newer / smaller vehicle families with no
     * recorded orbital or deep space flights in the GCAT catalogue. */
    const pivotToLaunch = (id: string, name: string) => () => {
        select({ type: 'launchEvent', id, name });
    };

    const statusColor =
        rec.status === 'active'   ? TONE.emerald :
        rec.status === 'retired'  ? TONE.rose :
                                    TONE.slate;
    const statusLabel =
        rec.status === 'active'   ? 'Active' :
        rec.status === 'retired'  ? 'Retired' :
                                    'Status unknown';

    return (
        <>
            <div className="ws-panel-head">
                <p className="ws-panel-title">Launch vehicle</p>
                <p className="ws-panel-sub">{rec.manufacturers && rec.manufacturers.length > 0
                    ? rec.manufacturers[0]
                    : 'Orbital launch system'}</p>
            </div>

            <div className="ws-panel-body sd">

                <header className="sd-id">
                    <h2 className="sd-name">{rec.name}</h2>
                    {rec.altNames && rec.altNames.length > 0 && (
                        <p className="sd-alt">{rec.altNames.slice(0, 3).join(' · ')}</p>
                    )}
                    <div className="sd-chips">
                        <span className="sd-chip" style={{ ['--chip' as string]: statusColor }}>
                            {statusLabel}
                        </span>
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
                        {rec.firstFlight && (
                            <span className="sd-chip" style={{ ['--chip' as string]: TONE.amber }}>
                                Since {rec.firstFlight.slice(0, 4)}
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
                        <Row term="Maker"       value={rec.manufacturers && rec.manufacturers.length > 0
                                                       ? rec.manufacturers.join(' · ')
                                                       : null}/>
                        <Row term="First"       value={fmtDate(rec.firstFlight)}/>
                        <Row term="Retired"     value={fmtDate(rec.retiredDate)}/>
                        <Row term="Height"      value={rec.heightM ? `${rec.heightM} m` : null}/>
                        <Row term="Payload LEO" value={rec.payloadLeoKg ? `${rec.payloadLeoKg.toLocaleString('en-US')} kg` : null}/>
                        <Row term="Payload GTO" value={rec.payloadGtoKg ? `${rec.payloadGtoKg.toLocaleString('en-US')} kg` : null}/>
                    </dl>
                </motion.section>

                {notableFailed && notable.length === 0 && (
                    <p className="sd-fetch-failed" role="status">
                        The launch history could not be loaded. This vehicle may well have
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

                {rec.wikipediaUrl && (
                    <nav className="sd-links" aria-label="External links">
                        <a href={rec.wikipediaUrl} target="_blank" rel="noopener noreferrer">Wikipedia ↗</a>
                    </nav>
                )}
            </div>
        </>
    );
}
