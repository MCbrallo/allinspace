'use client';

import { useMemo, useState, type ChangeEvent } from 'react';
import { ArrowLeft, Search, ExternalLink } from 'lucide-react';
import { useWorkspace } from './workspaceStore';
import FloatingWindow from './FloatingWindow';
import { orbitColor } from '@/lib/orbitalUtils';

/**
 * SatExplorerWindow · left-anchored side panel that lists a country's
 * active satellites while the spotlight paints them on the globe.
 *
 * Mirrors the InfraExplorerWindow flow exactly · same back button,
 * same shared `infraExplorer` state in the store (with kind:'sats'),
 * so the dossier-to-globe transition feels native. The only
 * differences vs InfraExplorerWindow are: (a) reads spotlight.sats
 * instead of spotlight.stations, (b) shows orbit-class chips to
 * filter the (potentially huge) list, (c) row click flies to the
 * satellite's current sub-point.
 *
 * Lifecycle:
 *   · User clicks "Show on globe" inside the Satellites detail
 *     overlay (Industry → Active satellites).
 *   · SatellitesDetail.showOnGlobe calls `setInfraExplorer({
 *       iso3, countryName, kind: 'sats', ... })` AFTER seeding
 *     `spotlight` with the satellite TLE-propagated dots + orbits.
 *   · The store wrapper takes a snapshot of the right panel and
 *     closes the dossier modal so the globe is in full view.
 *   · This window mounts, reads spotlight.sats and renders the
 *     filterable list. Back button → setInfraExplorer(null) restores.
 */

type OrbitClass = 'LEO' | 'MEO' | 'GEO' | 'HEO' | 'UNK';

/* Orbit colours come from `@/lib/orbitalUtils` · one table, see there. */

export default function SatExplorerWindow() {
    const { infraExplorer, setInfraExplorer, spotlight, setFlyTarget } = useWorkspace();
    const [query, setQuery] = useState('');
    const [orbitSel, setOrbitSel] = useState<Set<OrbitClass>>(() => new Set());

    /* All hooks must run on every render · keep early returns AFTER
     * useMemo calls so the hook order stays stable across renders. */
    const rows = spotlight?.sats ?? [];

    /* Compute orbit-class counts from the spotlight sats so the chips
     * reflect what is actually painted on the globe. */
    const orbitCounts = useMemo(() => {
        const m: Record<OrbitClass, number> = { LEO: 0, MEO: 0, GEO: 0, HEO: 0, UNK: 0 };
        for (const s of rows) {
            const k = (s.orbitType as OrbitClass) || 'UNK';
            m[k] = (m[k] ?? 0) + 1;
        }
        return (Object.entries(m) as Array<[OrbitClass, number]>)
            .filter(([, n]) => n > 0)
            .sort((a, b) => b[1] - a[1]);
    }, [rows]);

    const q = query.trim().toLowerCase();
    const filtered = useMemo(() => rows.filter(s => {
        const orbit = (s.orbitType as OrbitClass) || 'UNK';
        if (orbitSel.size && !orbitSel.has(orbit)) return false;
        if (q && !s.name.toLowerCase().includes(q)) return false;
        return true;
    }), [rows, orbitSel, q]);

    /* Only mount for satellite drill-downs · early return AFTER hooks. */
    if (!infraExplorer || infraExplorer.kind !== 'sats') return null;

    const toggleOrbit = (k: OrbitClass) => setOrbitSel(o => {
        const n = new Set(o); if (n.has(k)) n.delete(k); else n.add(k); return n;
    });

    const onBack = () => setInfraExplorer(null);
    const onRowClick = (lat: number, lng: number) => {
        setFlyTarget({ lat, lng, altitude: 1.2, duration: 900 });
    };

    return (
        <FloatingWindow
            id="sat-explorer"
            title="Active satellites"
            subtitle={infraExplorer.countryName}
            defaultSide="left"
            defaultOffset={20}
            defaultTop={80}
            defaultW={380}
            defaultH={640}
            minW={300}
            minH={360}
            resizable
            leadingAction={
                <button
                    type="button"
                    className="ws-atlas-back-btn"
                    onClick={onBack}
                    title="Back to dossier"
                    aria-label="Back to dossier"
                >
                    <ArrowLeft size={15} strokeWidth={2} />
                </button>
            }
        >
            {rows.length === 0 ? (
                <p className="ws-fw-empty">
                    No satellites resolved for this country.
                </p>
            ) : (
                <>
                    <div className="ws-atlas-search">
                        <Search size={14} strokeWidth={1.8} aria-hidden />
                        <input
                            type="text"
                            value={query}
                            placeholder="Search satellite by name…"
                            onChange={(e: ChangeEvent<HTMLInputElement>) => setQuery(e.target.value)}
                            aria-label="Search satellites"
                        />
                    </div>

                    {/* Orbit chips · filter the list by orbit class */}
                    {orbitCounts.length > 1 && (
                        <div style={{
                            display: 'flex', flexWrap: 'wrap', gap: 5,
                            padding: '6px 0',
                        }}>
                            {orbitCounts.map(([orbit, count]) => {
                                const active = orbitSel.has(orbit);
                                const color = orbitColor(orbit);
                                return (
                                    <button key={orbit} type="button"
                                        onClick={() => toggleOrbit(orbit)}
                                        style={{
                                            display: 'inline-flex', alignItems: 'center', gap: 5,
                                            padding: '3px 8px',
                                            fontFamily: 'var(--sans)', fontSize: 10, fontWeight: 700,
                                            letterSpacing: '0.04em',
                                            border: `1px solid ${active ? color : 'var(--line)'}`,
                                            background: active ? color : '#FFFFFF',
                                            color: active ? '#FFFFFF' : 'var(--ink-dim)',
                                            borderRadius: 12, cursor: 'pointer',
                                        }}>
                                        <span style={{
                                            width: 6, height: 6, borderRadius: '50%',
                                            background: active ? '#FFFFFF' : color,
                                        }} />
                                        {orbit} · {count.toLocaleString('en-US')}
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    <div className="ws-infra-count">
                        {filtered.length.toLocaleString('en-US')} of {rows.length.toLocaleString('en-US')}
                        {filtered.length === rows.length ? '' : ' shown'}
                    </div>
                    <ul className="ws-infra-list">
                        {filtered.slice(0, 500).map((s, i) => {
                            const orbit = (s.orbitType as OrbitClass) || 'UNK';
                            /* Canonical source per satellite · N2YO satellite
                             * page (the CelesTrak records.php endpoint
                             * returns JSON, not HTML; N2YO is the standard
                             * human-readable source built on the same TLE
                             * data, showing current position, orbital
                             * elements, visibility predictions and photo
                             * when available). */
                            const sourceUrl = s.norad
                                ? `https://www.n2yo.com/satellite/?s=${s.norad}`
                                : null;
                            return (
                                <li key={`${s.name}-${i}`} style={{
                                    display: 'flex', alignItems: 'stretch',
                                }}>
                                    <button
                                        type="button"
                                        className="ws-infra-row"
                                        onClick={() => onRowClick(s.lat, s.lng)}
                                        title={`Fly to ${s.name}`}
                                        style={{ flex: 1, minWidth: 0 }}
                                    >
                                        <span
                                            className="ws-infra-dot"
                                            style={{ background: orbitColor(orbit) }}
                                            aria-hidden
                                        />
                                        <span className="ws-infra-text">
                                            <span className="ws-infra-name">{s.name}</span>
                                            <span className="ws-infra-sub">
                                                {/* s.alt is compressed for globe geometry, not a
                                                    measurement · see SpotlightMarker. Printing it
                                                    as kilometres put every GEO satellite at
                                                    roughly half its real altitude. */}
                                                {orbit}
                                                {s.altKm != null
                                                    ? ` · alt ${Math.round(s.altKm).toLocaleString('en-US')} km`
                                                    : ''}
                                                {s.norad ? ` · #${s.norad}` : ''}
                                            </span>
                                        </span>
                                    </button>
                                    {sourceUrl && (
                                        <a
                                            href={sourceUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            title={`Open ${s.name} on N2YO`}
                                            aria-label={`Open ${s.name} on N2YO`}
                                            style={{
                                                display: 'inline-flex',
                                                alignItems: 'center', justifyContent: 'center',
                                                width: 28, flexShrink: 0,
                                                color: 'var(--ink-faint)',
                                                textDecoration: 'none',
                                                borderRadius: 4,
                                                transition: 'color 120ms ease, background 120ms ease',
                                            }}
                                            onMouseEnter={(e) => {
                                                e.currentTarget.style.color = '#7C5CE6';
                                                e.currentTarget.style.background = 'rgba(124,92,230,0.08)';
                                            }}
                                            onMouseLeave={(e) => {
                                                e.currentTarget.style.color = 'var(--ink-faint)';
                                                e.currentTarget.style.background = 'transparent';
                                            }}
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            <ExternalLink size={13} strokeWidth={1.8} />
                                        </a>
                                    )}
                                </li>
                            );
                        })}
                        {filtered.length > 500 && (
                            <li>
                                <p style={{
                                    padding: '8px 10px', textAlign: 'center',
                                    fontFamily: 'var(--sans)', fontSize: 10.5,
                                    fontStyle: 'italic', color: 'var(--ink-faint)',
                                }}>
                                    + {(filtered.length - 500).toLocaleString('en-US')} more · narrow filters
                                </p>
                            </li>
                        )}
                    </ul>
                    {spotlight?.label && (
                        <p className="ws-infra-source">
                            Source · {spotlight.label}
                        </p>
                    )}
                </>
            )}
        </FloatingWindow>
    );
}
