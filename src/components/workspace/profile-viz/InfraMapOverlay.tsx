'use client';

import { useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { geoPath, geoMercator } from 'd3-geo';
import { useCountries, iso3of } from '../workspaceData';
import { useFocusTrap } from '@/lib/useFocusTrap';

/**
 * InfraMapOverlay · modal that shows a country's infrastructure pins
 * (ground stations, launch centres, or any geolocated assets) on an
 * enlarged country outline.
 *
 * Opened when the user clicks an interactive FactCard like
 * "Indexed ground stations · 16 sites". Closes on backdrop click,
 * ESC, or the X button. ARIA dialog semantics so screen readers
 * pick it up as a modal.
 */

export interface InfraPin {
    lat: number;
    lng: number;
    label: string;
    /** Categorical kind drives the dot colour · "launch" gold,
     *  "station" violet, "any" navy. */
    kind?: 'launch' | 'station' | 'any';
    /** Optional second line on the legend list (eg operator). */
    sub?: string;
    /** Optional URL · turns the legend list entry into a link to
     *  the operator / facility's official page. */
    url?: string;
}

export interface InfraMapOverlayProps {
    iso3: string;
    title: string;
    pins: InfraPin[];
    source?: string | { label: string; url: string };
    onClose: () => void;
}

const PIN_COLOR: Record<NonNullable<InfraPin['kind']>, string> = {
    launch:  '#D88A2E',
    station: '#7C5CE6',
    any:     '#1F3A6B',
};

export function InfraMapOverlay({ iso3, title, pins, source, onClose }: InfraMapOverlayProps) {
    /* Focus stays inside while this is open, and returns to whatever
     * opened it on close · the half most often left out. */
    const trapRef = useFocusTrap<HTMLDivElement>(true, onClose);
    /* ESC closes the overlay · standard dialog behaviour. */
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);

    const countries = useCountries();
    const feature = useMemo(
        () => countries.find(f => iso3of(f.properties) === iso3) ?? null,
        [countries, iso3],
    );

    const w = 920;
    const h = 480;

    const path = useMemo(() => {
        if (!feature) return null;
        try {
            const proj = geoMercator().fitExtent([[16, 16], [w - 16, h - 16]], feature as never);
            const pathFn = geoPath(proj);
            return { d: pathFn(feature as never), proj };
        } catch {
            return null;
        }
    }, [feature]);

    const projectedPins = useMemo(() => {
        if (!path) return [];
        return pins
            .map(p => {
                const xy = path.proj([p.lng, p.lat]);
                if (!xy) return null;
                return { ...p, x: xy[0], y: xy[1] };
            })
            .filter((p): p is NonNullable<typeof p> => p !== null);
    }, [path, pins]);

    return (
        <AnimatePresence>
            {/* Same as the tour: aria-modal claimed the page behind was
                inert while Tab walked straight into it. This one did not
                even close on Escape. */}
            <motion.div
                ref={trapRef}
                className="pv-infra-overlay"
                role="dialog"
                aria-modal="true"
                aria-label={title}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
            >
                <button
                    className="pv-infra-backdrop"
                    type="button"
                    aria-label="Close map"
                    onClick={onClose}
                />
                <motion.div
                    className="pv-infra-card"
                    initial={{ opacity: 0, scale: 0.96, y: 8 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.97, y: 6 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                >
                    <div className="pv-infra-head">
                        <div>
                            <p className="pv-infra-eyebrow">{iso3} · Infrastructure</p>
                            <h2 className="pv-infra-title">{title}</h2>
                        </div>
                        <button
                            type="button"
                            className="pv-infra-close"
                            onClick={onClose}
                            aria-label="Close"
                        >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
                                stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"
                                aria-hidden>
                                <path d="M18 6L6 18M6 6l12 12" />
                            </svg>
                        </button>
                    </div>

                    <div className="pv-infra-body">
                        <div className="pv-infra-mapwrap">
                            {path && path.d ? (
                                <svg
                                    width="100%"
                                    height={h}
                                    viewBox={`0 0 ${w} ${h}`}
                                    role="img"
                                    aria-label={`${iso3} · ${title}`}
                                    className="pv-infra-svg"
                                >
                                    <defs>
                                        <linearGradient id="pv-infra-fill" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="0%" stopColor="rgba(124,92,230,0.10)" />
                                            <stop offset="100%" stopColor="rgba(124,92,230,0.03)" />
                                        </linearGradient>
                                    </defs>
                                    <path
                                        d={path.d}
                                        fill="url(#pv-infra-fill)"
                                        stroke="rgba(38,28,74,0.40)"
                                        strokeWidth={1.2}
                                        strokeLinejoin="round"
                                    />
                                    {projectedPins.map((p, i) => {
                                        const kind = p.kind ?? 'any';
                                        const color = PIN_COLOR[kind];
                                        return (
                                            <g key={i} aria-label={`${kind} · ${p.label}`}>
                                                <circle
                                                    cx={p.x}
                                                    cy={p.y}
                                                    r={kind === 'launch' ? 11 : 8}
                                                    fill={color}
                                                    opacity={0.18}
                                                />
                                                <circle
                                                    cx={p.x}
                                                    cy={p.y}
                                                    r={kind === 'launch' ? 5 : 4}
                                                    fill={color}
                                                    stroke="#FFFFFF"
                                                    strokeWidth={1.2}
                                                />
                                            </g>
                                        );
                                    })}
                                </svg>
                            ) : (
                                <p className="pv-empty">Country outline not available.</p>
                            )}
                        </div>

                        <div className="pv-infra-list">
                            <p className="pv-infra-list-eyebrow">{pins.length} {pins.length === 1 ? 'location' : 'locations'}</p>
                            <ol className="pv-infra-list-items">
                                {pins.map((p, i) => {
                                    const kind = p.kind ?? 'any';
                                    const labelNode = p.url ? (
                                        <a href={p.url} target="_blank" rel="noopener noreferrer">
                                            {p.label}
                                        </a>
                                    ) : (
                                        <span>{p.label}</span>
                                    );
                                    return (
                                        <li key={i}>
                                            <span
                                                className="pv-infra-list-marker"
                                                style={{ background: PIN_COLOR[kind] }}
                                                aria-hidden
                                            />
                                            <div className="pv-infra-list-text">
                                                <p className="pv-infra-list-name">{labelNode}</p>
                                                {p.sub && <p className="pv-infra-list-sub">{p.sub}</p>}
                                            </div>
                                        </li>
                                    );
                                })}
                            </ol>
                            {source && (
                                <p className="pv-infra-list-source">
                                    {typeof source === 'string' ? source : (
                                        <a
                                            href={source.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="pv-src-link"
                                        >
                                            {source.label}
                                        </a>
                                    )}
                                </p>
                            )}
                        </div>
                    </div>
                </motion.div>
            </motion.div>
        </AnimatePresence>
    );
}
