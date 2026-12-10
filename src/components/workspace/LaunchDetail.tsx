'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import type { LaunchRecord } from '@/lib/launchTypes';
import { vehicleFor } from '@/lib/launchVehicles';
import { spaceportFor } from '@/lib/spaceports';
import { useWorkspace } from './workspaceStore';

/**
 * Launch entity surface.
 *
 * One launch event per record. Reads from launchFor(id) which merges
 * the featured curation over the GCAT catalogue tier.
 *
 * Sections
 *   IDENTITY    · serif mission name, alt names, status chip, category
 *                 chip, tier badge
 *   ABSTRACT    · editorial paragraph (featured only)
 *   PROFILE     · date, vehicle pivot, site pivot, operator
 *   PAYLOADS    · NORAD chip cloud (links to SatelliteDetail)
 *   SOURCES     · per-record citations
 *
 * Visual language mirrors LaunchVehicleDetail and SpaceportDetail.
 * Strict copy policy · no em dashes, middle dot only.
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
    const hasTime = iso.length > 10;
    if (hasTime) {
        return d.toLocaleString('en-GB', {
            year: 'numeric', month: 'short', day: 'numeric',
            hour: '2-digit', minute: '2-digit', timeZone: 'UTC', timeZoneName: 'short',
        });
    }
    return d.toLocaleDateString('en-GB', { year: 'numeric', month: 'short', day: 'numeric' });
}

const STATUS_LABEL: Record<string, string> = {
    success: 'Success',
    partial: 'Partial',
    failure: 'Failure',
    unknown: 'Status unknown',
};

const CATEGORY_LABEL: Record<string, string> = {
    orbital:    'Orbital',
    deep_space: 'Deep space',
    suborbital: 'Suborbital',
    test:       'Test',
};

function statusColor(status: string): string {
    if (status === 'success') return TONE.emerald;
    if (status === 'partial') return TONE.amber;
    if (status === 'failure') return TONE.rose;
    return TONE.slate;
}

function tierBadge(t: { featured: boolean; gcat: boolean }): { label: string; color: string } {
    if (t.featured) return { label: 'Featured', color: TONE.emerald };
    if (t.gcat)     return { label: 'Catalogue', color: TONE.sky };
    return { label: 'Live only', color: TONE.slate };
}

export default function LaunchDetail({ id }: { id: string }) {
    const { select } = useWorkspace();
    // Payload · fetch the merged launch record from /api/launch/[id]
    // (the 2.92 MB GCAT launch catalogue is server-only) rather than
    // resolving it from a bundled import.
    const [rec, setRec] = useState<LaunchRecord | null>(null);
    const [tiers, setTiers] = useState<{ featured: boolean; gcat: boolean }>({ featured: false, gcat: false });
    const [loading, setLoading] = useState(true);
    useEffect(() => {
        let cancelled = false;
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setLoading(true);
        setRec(null);
        fetch(`/api/launch/${encodeURIComponent(id)}`)
            .then(r => (r.ok ? r.json() : null))
            .then(d => {
                if (cancelled) return;
                setRec(d?.record ?? null);
                setTiers(d?.tiers ?? { featured: false, gcat: false });
                setLoading(false);
            })
            .catch(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [id]);

    if (!rec) {
        return (
            <>
                <div className="ws-panel-head">
                    <p className="ws-panel-title">Launch</p>
                    <p className="ws-panel-sub">{loading ? 'Loading' : 'Not in catalogue'}</p>
                </div>
                <div className="ws-panel-body sd">
                    <p className="sd-empty">
                        {loading ? 'Loading launch record…' : (
                            <>No record found for id <code>{id}</code>. Re-run
                            npm run ingest:gcat-launches to refresh from GCAT.</>
                        )}
                    </p>
                </div>
            </>
        );
    }

    const badge = tierBadge(tiers);
    const sCol = statusColor(rec.status);
    const sLabel = STATUS_LABEL[rec.status] || rec.status;
    const cat = rec.category ? CATEGORY_LABEL[rec.category] : null;

    // Pivot resolution · the vehicle and site fields may carry a slug
    // we can navigate to. Validate against the catalogues before
    // wiring the click so a stale id from the JSON doesn't 404 the
    // panel after navigation.
    const vehicle = rec.vehicleId ? vehicleFor(rec.vehicleId) : null;
    const spaceport = rec.siteId ? spaceportFor(rec.siteId) : null;

    const pivotToVehicle = () => {
        if (!vehicle) return;
        select({ type: 'launchVehicle', id: vehicle.id, name: vehicle.name });
    };
    const pivotToSpaceport = () => {
        if (!spaceport) return;
        select({ type: 'spaceport', id: spaceport.id, name: spaceport.name });
    };

    /** Pivot from a payload NORAD chip into the SatelliteDetail
     *  ficha. The catalogue carries only the NORAD id, so we pass
     *  placeholder kinematics · the live propagator and SATCAT
     *  helpers fill in the rest within a frame. Same pattern as the
     *  related-satellites chips inside SatelliteDetail. */
    const pivotToSatellite = (norad: string) => () => {
        select({
            type: 'satellite',
            name: `NORAD ${norad}`,
            noradId: Number(norad),
            orbitType: 'LEO',
            altKm: 0, velocity: 0, periodMin: 0, inclination: 0,
            lat: 0, lng: 0, tle1: '', tle2: '',
        });
    };

    return (
        <>
            <div className="ws-panel-head">
                <p className="ws-panel-title">Launch</p>
                <p className="ws-panel-sub">{rec.launchTag} · GCAT event</p>
            </div>

            <div className="ws-panel-body sd">

                <header className="sd-id">
                    <h2 className="sd-name">{rec.mission}</h2>
                    {rec.altNames && rec.altNames.length > 0 && (
                        <p className="sd-alt">{rec.altNames.slice(0, 3).join(' · ')}</p>
                    )}
                    <div className="sd-codes">
                        <span>TAG <b>{rec.launchTag}</b></span>
                        {rec.date && <span>DATE <b>{rec.date.slice(0, 10)}</b></span>}
                    </div>
                    <div className="sd-chips">
                        <span className="sd-chip" style={{ ['--chip' as string]: sCol }}>
                            {sLabel}
                        </span>
                        {cat && (
                            <span className="sd-chip" style={{ ['--chip' as string]: TONE.violet }}>
                                {cat}
                            </span>
                        )}
                        <span className="sd-chip" style={{ ['--chip' as string]: badge.color }}>
                            {badge.label}
                        </span>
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
                    <h3 className="sd-h" style={{ color: TONE.amber }}>Launch</h3>
                    <dl className="sd-dl">
                        <Row term="Date" value={fmtDate(rec.date)} empty="Date unknown"/>
                        <Row term="Vehicle" empty="Not catalogued" value={
                            rec.vehicleName
                                ? (vehicle
                                    ? <button
                                        type="button"
                                        className="sd-entity-link"
                                        onClick={pivotToVehicle}
                                        title={`Open ${vehicle.name} dossier`}
                                    >{rec.vehicleName}</button>
                                    : <span>{rec.vehicleName}</span>)
                                : null
                        }/>
                        <Row term="From" empty="Site unknown" value={
                            (rec.siteName || rec.siteCode)
                                ? (spaceport
                                    ? <button
                                        type="button"
                                        className="sd-entity-link"
                                        onClick={pivotToSpaceport}
                                        title={`Open ${spaceport.name} dossier`}
                                    >{rec.siteName || rec.siteCode}</button>
                                    : <span>{rec.siteName || rec.siteCode}</span>)
                                : null
                        }/>
                        <Row term="Operator" empty="Not catalogued" value={rec.operator}/>
                    </dl>
                </motion.section>

                {rec.payloadNorads && rec.payloadNorads.length > 0 && (
                    <motion.section
                        className="sd-related"
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.10, duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                    >
                        <h3 className="sd-h" style={{ color: TONE.slate }}>Payloads</h3>
                        <div className="sd-related-list">
                            {rec.payloadNorads.slice(0, 12).map(norad => (
                                <button
                                    key={norad}
                                    type="button"
                                    className="sd-related-chip"
                                    onClick={pivotToSatellite(norad)}
                                    title={`Open NORAD ${norad}`}
                                >
                                    NORAD {norad}
                                </button>
                            ))}
                            {rec.payloadNorads.length > 12 && (
                                <span className="sd-empty"
                                      style={{ fontStyle: 'italic', alignSelf: 'center', marginLeft: 6 }}>
                                    and {rec.payloadNorads.length - 12} more
                                </span>
                            )}
                        </div>
                    </motion.section>
                )}

                {rec.sources && rec.sources.length > 0 && (
                    <nav className="sd-links" aria-label="External launch sources">
                        {rec.sources.map((src, i) => (
                            <a key={i} href={src.url} target="_blank" rel="noopener noreferrer">
                                {src.label} ↗
                            </a>
                        ))}
                    </nav>
                )}
            </div>
        </>
    );
}
