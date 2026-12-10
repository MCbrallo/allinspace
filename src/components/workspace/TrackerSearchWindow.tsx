'use client';

import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import { Search, ChevronRight } from 'lucide-react';
import { useWorkspace } from './workspaceStore';
import { useSatellites, searchCatalogue, type SatLite } from './workspaceData';
import { orbitColor } from '@/lib/orbitalUtils';
import { buildSatData } from '../space3DGlobeData';
import { FRESHNESS } from '@/lib/freshness';
import { track } from '@/lib/analytics';
import FloatingWindow from './FloatingWindow';

/**
 * TrackerSearchWindow · the Tracker tool's panel.
 *
 * Redesign · the window used to open empty, demanding a search before it
 * showed anything. It now opens on a curated board of NOTABLE satellites,
 * grouped by what they do (crewed stations, telescopes, Earth observation,
 * weather, navigation, communications), so there is always something to
 * click. Each featured entry is resolved against the LIVE active catalogue
 * by its NORAD id — nothing is hard-coded kinematically, so a featured row
 * only appears when its TLE is actually in the feed (no fabricated orbits).
 * Picking one flies the globe to its sub-point and opens its ficha, exactly
 * as a search result does.
 *
 * Typing flips the board to a name / NORAD search over the whole catalogue;
 * clearing the query returns to the featured board. The orbit-class row is
 * both a filter and a colour legend.
 *
 * Mounted from explore/page.tsx unconditionally · returns null unless
 * `activeTool === 'tracker'` so the chrome budget holds.
 */

const ORBIT_CHIPS = ['LEO', 'MEO', 'GEO', 'HEO'] as const;
type OrbitChip = (typeof ORBIT_CHIPS)[number];

const MAX_VISIBLE = 50;
const DEBOUNCE_MS = 150;

/**
 * The curated board · iconic, long-lived satellites a non-expert will
 * recognise, each keyed by its real NORAD id and grouped by mission. Order
 * within the array is the display order; categories render in first-seen
 * order. A row is shown only when its NORAD resolves in the live catalogue,
 * so the board can never claim to track something the feed does not carry.
 */
interface FeaturedSat {
    norad: number;
    label: string;
    blurb: string;
    category: string;
}

const FEATURED: FeaturedSat[] = [
    // Crewed stations
    { norad: 25544, label: 'International Space Station', category: 'Crewed stations',
      blurb: 'The largest crewed outpost in low Earth orbit.' },
    { norad: 48274, label: 'Tiangong', category: 'Crewed stations',
      blurb: 'China’s modular crewed space station.' },
    // Space telescopes
    { norad: 20580, label: 'Hubble Space Telescope', category: 'Space telescopes',
      blurb: 'NASA’s flagship optical observatory, flying since 1990.' },
    // Earth observation
    { norad: 49260, label: 'Landsat 9', category: 'Earth observation',
      blurb: 'NASA and USGS land imaging, continuing a 50 year record.' },
    { norad: 25994, label: 'Terra', category: 'Earth observation',
      blurb: 'NASA’s flagship multi-instrument Earth-observing platform.' },
    { norad: 40697, label: 'Sentinel-2A', category: 'Earth observation',
      blurb: 'ESA Copernicus high-resolution land monitoring.' },
    // Weather
    { norad: 43013, label: 'NOAA-20', category: 'Weather',
      blurb: 'US polar-orbiting weather and climate satellite.' },
    { norad: 41866, label: 'GOES-16', category: 'Weather',
      blurb: 'Geostationary weather watch over the Americas.' },
    // Navigation
    { norad: 43873, label: 'GPS III SV01', category: 'Navigation',
      blurb: 'A modern GPS navigation satellite (Vespucci).' },
    // Communications
    { norad: 42915, label: 'TDRS-13', category: 'Communications',
      blurb: 'NASA geostationary tracking and data relay satellite.' },
    { norad: 26824, label: 'Intelsat 901', category: 'Communications',
      blurb: 'GEO telecom satellite, first ever extended by a docking servicer.' },
    { norad: 44713, label: 'Starlink-1007', category: 'Communications',
      blurb: 'One of the first operational Starlink broadband satellites.' },
];

/** Categories in first-seen order · drives the grouped board. */
const FEATURED_CATEGORIES: string[] = FEATURED.reduce<string[]>((acc, f) => {
    if (!acc.includes(f.category)) acc.push(f.category);
    return acc;
}, []);

/** Hex (#rrggbb) to an rgba string at alpha `a` · for the soft badge tint. */
function hexA(hex: string, a: number): string {
    const h = hex.replace('#', '');
    const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
    const n = parseInt(full, 16);
    if (!isFinite(n)) return `rgba(124,92,230,${a})`;
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

/** Epoch of a TLE line 1 (cols 19-32 · YYDDD.DDDDDDDD) in epoch ms ·
 *  null when unparsable. yy < 57 reads as 20yy per the NORAD pivot. */
function tleEpochMs(tle1: string): number | null {
    if (!tle1 || tle1.length < 32) return null;
    const yy = parseInt(tle1.substring(18, 20));
    const days = parseFloat(tle1.substring(20, 32));
    if (!isFinite(yy) || !isFinite(days) || days <= 0) return null;
    const year = yy < 57 ? 2000 + yy : 1900 + yy;
    return Date.UTC(year, 0, 1) + (days - 1) * 86400e3;
}

export default function TrackerSearchWindow() {
    const { activeTool, select, satCategory: orbitSel, setSatCategory } = useWorkspace();
    const active = activeTool === 'tracker';
    const { catalogue, failed, retry } = useSatellites(active);
    const [query, setQuery] = useState('');
    const [debounced, setDebounced] = useState('');
    /* The orbit filter lives in the store, not in this component.
     *
     * `satCategory` has been on the workspace context all along and both
     * map surfaces filter their satellites by it · WorkspaceGlobe and
     * WorkspaceFlatMap each carry a `!satCategory || s.orbitType ===
     * satCategory` predicate. Nothing ever called `setSatCategory`, so
     * the value was permanently null, both predicates were constant-true,
     * and this window filtered its own list with a private copy of the
     * same idea. Picking LEO here narrowed the list and left the map
     * showing everything.
     *
     * Same shape, single select, so it is a straight swap · and now the
     * map follows the list, which is what the filter was for. */

    /* All hooks run on every render · the tool gate early-returns AFTER
     * them so the hook order stays stable. */

    /* Debounce the raw input ~150 ms before filtering 15k records. */
    useEffect(() => {
        const t = window.setTimeout(() => setDebounced(query), DEBOUNCE_MS);
        return () => window.clearTimeout(t);
    }, [query]);

    /* Telemetry · one tracker_search per settled non-empty query. */
    useEffect(() => {
        const q = debounced.trim();
        if (!active || !q) return;
        track('tracker_search', { q });
    }, [active, debounced]);

    /* Epoch honesty · median TLE epoch age across the catalogue against
     * the shared FRESHNESS.tle threshold (7 days). Silence means fresh. */
    const epochsStale = useMemo(() => {
        if (catalogue.length === 0) return false;
        const now = Date.now();
        const ages: number[] = [];
        for (const s of catalogue) {
            const ms = tleEpochMs(s.tle1);
            if (ms !== null) ages.push(now - ms);
        }
        if (ages.length === 0) return false;
        ages.sort((a, b) => a - b);
        return ages[Math.floor(ages.length / 2)] > FRESHNESS.tle;
    }, [catalogue]);

    /* Index the catalogue by NORAD so the featured board can resolve its
     * curated ids in one pass. */
    const byNorad = useMemo(() => {
        const m = new Map<number, SatLite>();
        for (const s of catalogue) m.set(s.noradId, s);
        return m;
    }, [catalogue]);

    /* The featured board · only the curated satellites the live feed
     * actually carries, grouped by mission and filtered by the orbit chip. */
    const featuredGroups = useMemo(() => {
        const groups: { category: string; items: { feat: FeaturedSat; sat: SatLite }[] }[] = [];
        for (const category of FEATURED_CATEGORIES) {
            const items = FEATURED
                .filter(f => f.category === category)
                .map(f => {
                    const sat = byNorad.get(f.norad);
                    return sat ? { feat: f, sat } : null;
                })
                .filter((x): x is { feat: FeaturedSat; sat: SatLite } => !!x)
                .filter(x => !orbitSel || x.sat.orbitType === orbitSel);
            if (items.length) groups.push({ category, items });
        }
        return groups;
    }, [byNorad, orbitSel]);

    const q = debounced.trim();
    const matches = useMemo(() => {
        const base = searchCatalogue(catalogue, q);
        return orbitSel ? base.filter(s => s.orbitType === orbitSel) : base;
    }, [catalogue, q, orbitSel]);

    if (!active) return null;

    /* An empty catalogue is not the same thing as one still arriving. The
     * feed returning nothing used to land here as `loading === true` and
     * the window shimmered its skeleton rows for as long as you left it
     * open, saying "Loading the orbital catalogue" about a request that
     * had already failed and would never be retried. */
    const loading = catalogue.length === 0 && !failed;
    const featuredCount = featuredGroups.reduce((n, g) => n + g.items.length, 0);
    const subtitle = failed
        ? 'The orbital catalogue could not be loaded'
        : loading
        ? 'Loading the orbital catalogue'
        : `${catalogue.length.toLocaleString('en-US')} active objects · live TLE`
          + (epochsStale ? ' · epochs may be old' : '');

    /* Row / featured click · same select payload shape as the globe's
     * particle click handler. One SGP4 init per click gives live
     * kinematics · the globe flies to the sub-point and draws the orbit. */
    const onPick = (s: SatLite) => {
        const live = buildSatData(s.name, s.tle1, s.tle2, '#FFFFFF');
        if (live) {
            select({
                type: 'satellite', name: live.name, noradId: live.noradId,
                orbitType: live.orbitType, altKm: live.altKm, velocity: live.velocity,
                periodMin: live.periodMin, inclination: live.inclination,
                lat: live.lat, lng: live.lng, tle1: live.tle1, tle2: live.tle2,
            });
        } else {
            select({
                type: 'satellite', name: s.name, noradId: s.noradId,
                orbitType: s.orbitType, altKm: s.altKm,
                velocity: 0, periodMin: 0, inclination: 0,
                lat: 0, lng: 0, tle1: '', tle2: '',
            });
        }
        /* select() already emits the entity-selection telemetry from the
         * store · no extra event needed here. */
    };

    const visible = matches.slice(0, MAX_VISIBLE);

    return (
        <FloatingWindow
            id="tracker-search"
            title="Satellite tracker"
            subtitle={subtitle}
            defaultSide="right"
            defaultOffset={20}
            defaultTop={104}
            defaultW={388}
            defaultH={576}
            minW={300}
            minH={360}
            resizable
        >
            {/* Search · fixed header */}
            <div className="ws-atlas-search ws-trk-search">
                <Search size={14} strokeWidth={1.8} aria-hidden />
                <input
                    type="text"
                    value={query}
                    placeholder="Search by name or NORAD id…"
                    onChange={(e: ChangeEvent<HTMLInputElement>) => setQuery(e.target.value)}
                    aria-label="Search satellites by name or NORAD id"
                />
            </div>

            {/* Orbit class · filter + colour legend, single select. */}
            <div className="ws-trk-chips" role="group" aria-label="Filter by orbit class">
                <button
                    type="button"
                    className="ws-trk-chip"
                    data-active={orbitSel === null || undefined}
                    onClick={() => setSatCategory(null)}
                >
                    All
                </button>
                {ORBIT_CHIPS.map(o => (
                    <button
                        key={o}
                        type="button"
                        className="ws-trk-chip"
                        data-active={orbitSel === o || undefined}
                        onClick={() => setSatCategory(orbitSel === o ? null : o)}
                    >
                        <span
                            className="ws-trk-chip-dot"
                            style={{ background: orbitColor(o) }}
                            aria-hidden
                        />
                        {o}
                    </button>
                ))}
            </div>

            {failed ? (
                /* The feed answered with nothing. Say so, and offer the one
                 * action that can help · the upstream catalogue is a live
                 * third-party service and its outages are usually brief. */
                <div className="ws-trk-failed">
                    <p className="sd-fetch-failed" role="status">
                        The orbital catalogue could not be loaded. Live satellite
                        positions come from an upstream feed that is not
                        answering right now.
                    </p>
                    <button type="button" className="ws-trk-retry" onClick={retry}>
                        Try again
                    </button>
                </div>
            ) : loading ? (
                /* Catalogue still in flight · shimmer skeleton rows. */
                <div className="ws-skel-list" aria-hidden>
                    {[0, 1, 2, 3].map(i => (
                        <div key={i} className="ws-skel-row">
                            <span className="ws-skel ws-skel-dot" />
                            <span className="ws-skel-lines">
                                <span className="ws-skel ws-skel-line" />
                                <span className="ws-skel ws-skel-line is-short" />
                            </span>
                        </div>
                    ))}
                </div>
            ) : q ? (
                /* ── SEARCH RESULTS ─────────────────────────────────── */
                matches.length === 0 ? (
                    <p className="ws-fw-empty">
                        No objects match · check the spelling or try the NORAD id
                    </p>
                ) : (
                    <ul className="ws-infra-list">
                        {visible.map(s => (
                            <li key={s.id}>
                                <button
                                    type="button"
                                    className="ws-infra-row"
                                    onClick={() => onPick(s)}
                                    title={`Open ${s.name}`}
                                >
                                    <span
                                        className="ws-infra-dot"
                                        style={{ background: orbitColor(s.orbitType) }}
                                        aria-hidden
                                    />
                                    <span className="ws-infra-text">
                                        <span className="ws-infra-name">{s.name}</span>
                                        <span className="ws-infra-sub ws-trk-meta">
                                            {s.orbitType} · {Math.round(s.altKm).toLocaleString('en-US')} km · NORAD {s.noradId}
                                        </span>
                                    </span>
                                </button>
                            </li>
                        ))}
                        {matches.length > MAX_VISIBLE && (
                            <li className="ws-trk-foot-li">
                                <p className="ws-trk-foot">
                                    Showing first {MAX_VISIBLE} of {matches.length.toLocaleString('en-US')} matches · refine the search
                                </p>
                            </li>
                        )}
                    </ul>
                )
            ) : (
                /* ── FEATURED BOARD · the default view ───────────────── */
                <div className="ws-trk-scroll">
                    <p className="ws-trk-feat-intro">
                        Notable satellites, resolved live from the active catalogue. Pick one to
                        fly to it and open its orbital details.
                    </p>
                    {featuredCount === 0 ? (
                        <p className="ws-fw-empty">
                            No featured satellites match this orbit class · clear the filter.
                        </p>
                    ) : (
                        featuredGroups.map(g => (
                            <section key={g.category} className="ws-trk-group">
                                <div className="ws-trk-group-label">
                                    <span className="ws-trk-group-name">{g.category}</span>
                                    <span className="ws-trk-group-rule" aria-hidden />
                                    <span className="ws-trk-group-count">{g.items.length}</span>
                                </div>
                                <ul className="ws-trk-feat-list">
                                    {g.items.map(({ feat, sat }) => {
                                        const color = orbitColor(sat.orbitType);
                                        return (
                                            <li key={feat.norad}>
                                                <button
                                                    type="button"
                                                    className="ws-trk-feat-row"
                                                    onClick={() => onPick(sat)}
                                                    title={`Open ${feat.label}`}
                                                >
                                                    <span
                                                        className="ws-trk-feat-badge"
                                                        style={{ background: hexA(color, 0.15) }}
                                                        aria-hidden
                                                    >
                                                        <span
                                                            className="ws-trk-feat-badge-dot"
                                                            style={{ background: color }}
                                                        />
                                                    </span>
                                                    <span className="ws-trk-feat-text">
                                                        <span className="ws-trk-feat-name">{feat.label}</span>
                                                        <span className="ws-trk-feat-desc">{feat.blurb}</span>
                                                        <span className="ws-trk-feat-meta ws-trk-meta">
                                                            {sat.orbitType} · {Math.round(sat.altKm).toLocaleString('en-US')} km · NORAD {sat.noradId}
                                                        </span>
                                                    </span>
                                                    <ChevronRight className="ws-trk-feat-chev" size={15} strokeWidth={2} aria-hidden />
                                                </button>
                                            </li>
                                        );
                                    })}
                                </ul>
                            </section>
                        ))
                    )}
                    <p className="ws-trk-foot ws-trk-foot-static">
                        Or search the full catalogue of {catalogue.length.toLocaleString('en-US')} active
                        objects above · by name or NORAD id.
                    </p>
                </div>
            )}
        </FloatingWindow>
    );
}
