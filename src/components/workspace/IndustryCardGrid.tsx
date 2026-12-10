'use client';

import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
    PieChart, Pie,
} from 'recharts';
import {
    IntelCard,
    DetailOverlay,
    FactCard,
    NoteCard,
} from './profile-viz';
import { companiesForCountry, sectorBreakdown, sectorById } from '@/lib/companiesByCountry';
import { groundStationsFor } from '@/lib/groundStations';
import { activeSatellitesFor } from '@/lib/satellitesByCountry';
import {
    fetchSatcatCountry, fetchSatcatCounts, satcatProvenance, ORBIT_LABEL,
    type SatcatEntry, type SatcatPayload, type SatOrbitClass,
} from '@/lib/satcatHelpers';
import { buildSatSpotlight } from './satSpotlight';
import { useWorkspace, type SpotlightStation } from './workspaceStore';
import { orbitColor } from '@/lib/orbitalUtils';

/**
 * Industry tab · v4 card grid.
 *
 * 4 IntelCards on a 2×2 grid:
 *   1. Catalogued firms   → searchable company list
 *   2. Ground stations    → InfraExplorer 3D globe view + side panel
 *   3. Sector mix         → sector breakdown bars + dominant sector facts
 *   4. EO relevance       → hazards + services + primary use case
 *
 * The 4-card layout fits comfortably no-scroll. Each card surfaces
 * one essential industry metric; the drill-down carries the deep
 * view (full lists, charts, maps).
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
export interface IndustryCardGridProps {
    d: any;
    iso3: string;
    name: string;
    /** Open straight into one card · set when the reader arrived by clicking
     *  a compact-card tile that names that set. See PanelLayout.pendingCard. */
    initialCard?: string;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

type CardKind = 'companies' | 'sats' | 'eo';
const CARD_KINDS: readonly CardKind[] = ['companies', 'sats', 'eo'];
const asCardKind = (v?: string): CardKind | null =>
    (v && (CARD_KINDS as readonly string[]).includes(v)) ? (v as CardKind) : null;

export function IndustryCardGrid({ d, iso3, name, initialCard }: IndustryCardGridProps) {
    /* Read at mount and never again · the hint is a one-shot from a tile
     * click, and reopening a card the reader has just closed would be worse
     * than never opening it. CountryDetail latches the value before the
     * store clears it, so by the time this grid mounts the prop is stable.
     * See PanelLayout.pendingCard for why the latch is needed at all. */
    const [openCard, setOpenCard] = useState<CardKind | null>(() => asCardKind(initialCard));
    const { setInfraExplorer, setSpotlight } = useWorkspace();

    /* Data ──────────────────────────────────────────────────── */
    const companies = useMemo(() => companiesForCountry(iso3), [iso3]);
    const breakdown = useMemo(() => sectorBreakdown(iso3), [iso3]);
    const stations  = useMemo(() => groundStationsFor(iso3), [iso3]);
    const stationPins: SpotlightStation[] = useMemo(() =>
        stations
            .filter(s => typeof s.lat === 'number' && typeof s.lng === 'number')
            .map(s => ({
                name: s.name,
                operator: s.operator,
                lat: s.lat as number,
                lng: s.lng as number,
                location: s.location,
                bands: s.bands,
                sourceLabel: s.source?.label,
                sourceUrl: s.source?.url,
                kindHint: 'station' as const,
            })),
        [stations]);

    const eo = d.eo_relevance;
    const eoAvail = !!eo?.primary_use_case;

    /* Companies derived metrics */
    const withUrl = companies.filter(c => c.websiteUrl).length;
    const sectorsOf = new Set(companies.map(c => c.sectorId));
    const cityTally: Record<string, number> = {};
    for (const c of companies) {
        if (!c.locationName) continue;
        cityTally[c.locationName] = (cityTally[c.locationName] ?? 0) + 1;
    }
    const topCityEntry = Object.entries(cityTally)
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
    const topCity = topCityEntry ? topCityEntry[0] : null;

    /* Sector mix derived · kept available for any future view but no
     * longer surfaced as an IntelCard (replaced by Active satellites). */
    const sectorTotal = breakdown.reduce((s, b) => s + b.count, 0);
    const dominantSector = breakdown[0];
    void sectorTotal; void dominantSector;

    /* Active satellites · ONE source of truth, identical to the Activity
     * card and the Compact tile · the live CelesTrak SATCAT (module-cached
     * fetch, so this second caller is free). The static GCAT count is kept
     * ONLY as an offline fallback used when the live feed itself fails
     * (network down → /api/satcat serves a 'gcat-local' payload, or the
     * fetch rejects → null); it is NEVER blended into the live number while
     * loading, which previously made this card read 46 (GCAT) against the
     * header's 61 (live SATCAT) for the same country (round-5 #3). */
    const gcatCount = useMemo(() => activeSatellitesFor(iso3), [iso3]);
    const [satData, setSatData] = useState<SatcatPayload | null | undefined>(undefined);
    useEffect(() => {
        let cancelled = false;
        /* This reads byIso[iso3].count and nothing else, so it takes the
         * counts shape rather than the country slice, which for the United
         * States is 2.1 MB of records to produce one integer. */
        fetchSatcatCounts().then(s => { if (!cancelled) setSatData(s); });
        return () => { cancelled = true; };
    }, [iso3]);
    const satLoading = satData === undefined;
    const liveCensus = satData && satData.source !== 'gcat-local';
    /* Live feed is the count when present; GCAT only when the feed itself
     * fell back or failed. While loading we show nothing (em dash via the
     * card's value guard) rather than a number that would later change. */
    const satCount = satLoading
        ? 0
        : liveCensus
            ? (satData!.byIso?.[iso3]?.count ?? 0)
            : (satData?.byIso?.[iso3]?.count ?? gcatCount);
    const satCaption = satLoading
        ? 'Loading…'
        : satCount > 0
            ? `${satCount.toLocaleString('en-US')} on orbit · ${satcatProvenance(satData)}`
            : `No active payloads attributed · ${satcatProvenance(satData)}`;

    /* Globe spatial drill-down for ground stations · same pattern
     * as Capability/Sovereign launch · closes modal, paints pins,
     * mounts the side panel. */
    const enterGroundStationsExplorer = () => {
        if (stationPins.length === 0) return;
        setSpotlight({
            label: `${name} · ${stationPins.length} ground station${stationPins.length === 1 ? '' : 's'}`,
            sats: [],
            orbits: [],
            stations: stationPins,
            sourceIso3: iso3,
            kind: 'stations',
        });
        setInfraExplorer({
            iso3,
            countryName: name,
            kind: 'station',
            returnTab: 'Industry',
            returnSubTab: 'Overview',
        });
    };

    return (
        <>
            <motion.div
                className="pv-cardgrid pv-cardgrid-2x2"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.28 }}
            >
                <IntelCard
                    accent="sky"
                    eyebrow="Catalogued firms"
                    value={companies.length || '—'}
                    unit={companies.length === 1 ? 'firm' : 'firms'}
                    caption={companies.length > 0
                        ? `${sectorsOf.size} sector${sectorsOf.size === 1 ? '' : 's'} · ${withUrl} with verified website`
                        : 'No audited firms on record yet'}
                    disabled={companies.length === 0}
                    onClick={() => setOpenCard('companies')}
                />
                <IntelCard
                    accent="violet"
                    eyebrow="Ground stations"
                    value={stations.length || '—'}
                    unit={stations.length === 1 ? 'site' : 'sites'}
                    caption={stations.length > 0
                        ? `${stationPins.length} with operator-published coordinates`
                        : 'No ground stations indexed'}
                    disabled={stationPins.length === 0}
                    hint={stationPins.length > 0 ? '→ Open on globe' : '→ No coords on record'}
                    onClick={enterGroundStationsExplorer}
                />
                <IntelCard
                    accent="amber"
                    eyebrow="Active satellites"
                    value={satLoading ? '· · ·' : (satCount || '—')}
                    unit={satLoading ? undefined : (satCount === 1 ? 'payload' : 'payloads')}
                    caption={satCaption}
                    disabled={!satLoading && satCount === 0}
                    hint="→ View orbits & search"
                    onClick={() => setOpenCard('sats')}
                />
                <IntelCard
                    accent="emerald"
                    eyebrow="EO relevance"
                    value={eoAvail
                        ? <span style={{ fontSize: 16, lineHeight: 1.25 }}>{eo.primary_use_case.split('·')[0].trim().slice(0, 36)}{eo.primary_use_case.length > 36 ? '…' : ''}</span>
                        : '—'}
                    caption={eoAvail
                        ? `${(eo.recurrent_hazards ?? []).length} hazard${(eo.recurrent_hazards ?? []).length === 1 ? '' : 's'} · ${(eo.consumed_services ?? []).length} EO feed${(eo.consumed_services ?? []).length === 1 ? '' : 's'}`
                        : 'No EO use case on record'}
                    disabled={!eoAvail}
                    onClick={() => setOpenCard('eo')}
                />
            </motion.div>

            {/* ── Drill-down overlays ─────────────────────────── */}

            {openCard === 'companies' && companies.length > 0 && (
                <DetailOverlay
                    iso3={iso3}
                    eyebrow="Industry · catalogued firms"
                    title={`Aerospace companies · ${companies.length}`}
                    width="xwide"
                    onClose={() => setOpenCard(null)}
                >
                    <CompaniesDetail companies={companies} topCity={topCity} withUrl={withUrl} sectorsOf={sectorsOf.size} />
                </DetailOverlay>
            )}

            {openCard === 'sats' && satCount > 0 && (
                <DetailOverlay
                    iso3={iso3}
                    eyebrow="Industry · active satellites"
                    title={`Active payloads · ${satCount}`}
                    width="xwide"
                    onClose={() => setOpenCard(null)}
                >
                    <SatellitesDetail iso3={iso3} name={name} onClose={() => setOpenCard(null)} />
                </DetailOverlay>
            )}

            {openCard === 'eo' && eoAvail && (
                <DetailOverlay
                    iso3={iso3}
                    eyebrow="Industry · earth observation"
                    title={eo.primary_use_case}
                    width="xwide"
                    onClose={() => setOpenCard(null)}
                >
                    <EoDetail eo={eo} />
                </DetailOverlay>
            )}
        </>
    );
}

/* ─────────────────────────────────────────────────────────────────
   Drill-down body components
   ───────────────────────────────────────────────────────────────── */

/* Tight row paddings shared by all Industry overlays. */
const firstRowStyle = { padding: '0 0 10px' } as const;
const lastRowStyle  = { padding: '10px 0 0' } as const;

/* Favicon helper · Google's S2 favicons service · returns a 64px
 * icon for any domain. We swap in a sector-coloured initial bubble
 * when there's no website or the URL fails to parse. */
function faviconFor(websiteUrl: string | undefined): string | null {
    if (!websiteUrl) return null;
    try {
        const u = new URL(websiteUrl);
        return `https://www.google.com/s2/favicons?domain=${u.hostname}&sz=64`;
    } catch {
        return null;
    }
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function CompanyRow({ c, sectorColor }: { c: any; sectorColor: string }) {
    const favicon = faviconFor(c.websiteUrl);
    const initial = (c.name?.[0] ?? '?').toUpperCase();
    const meta = [c.locationName, c.foundedYear ? `est. ${c.foundedYear}` : null]
        .filter(Boolean).join(' · ');
    const inner = (
        <>
            <span className="ws-company-logo" aria-hidden>
                {favicon ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={favicon} alt="" width={18} height={18} loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
                ) : (
                    <span style={{
                        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                        width: 18, height: 18, borderRadius: 4,
                        background: sectorColor, color: '#fff',
                        fontSize: 10, fontWeight: 700,
                    }}>{initial}</span>
                )}
            </span>
            <span className="ws-company-text">
                <strong className="ws-company-name">{c.name}</strong>
                {meta && <span className="ws-company-meta">{meta}</span>}
            </span>
        </>
    );
    return c.websiteUrl ? (
        <a href={c.websiteUrl} target="_blank" rel="noopener noreferrer"
            className="ws-company-row ws-company-row-link" title={c.description ?? c.name}>
            {inner}
        </a>
    ) : (
        <div className="ws-company-row" title={c.description ?? c.name}>
            {inner}
        </div>
    );
}

function CompaniesDetail({ companies, topCity, withUrl, sectorsOf }: {
    companies: any[];
    topCity: string | null;
    withUrl: number;
    sectorsOf: number;
}) {
    /* Group companies by sectorId, preserving the breakdown's
     * descending-by-count order so the dominant vertical reads first. */
    const grouped = (() => {
        const bySector = new Map<string, any[]>();
        for (const c of companies) {
            const k = c.sectorId ?? 'other';
            if (!bySector.has(k)) bySector.set(k, []);
            bySector.get(k)!.push(c);
        }
        const orderedIds = [...bySector.keys()]
            .sort((a, b) => (bySector.get(b)!.length - bySector.get(a)!.length));
        return orderedIds.map(id => {
            const sector = sectorById(id) ?? { id, label: id, color: '#7C5CE6' };
            const list = bySector.get(id)!.sort((a, b) => a.name.localeCompare(b.name));
            return { sector, list };
        });
    })();

    return (
        <div className="pv-rows">
            <div className="pv-row" style={firstRowStyle}>
                <FactCard col={3} eyebrow="Total firms" value={companies.length}
                    unit={companies.length === 1 ? 'firm' : 'firms'}
                    caption="Audited national companies"
                    source="ALL IN SPACE companies registry" />
                <FactCard col={3} eyebrow="Sectors" value={sectorsOf}
                    unit={sectorsOf === 1 ? 'vertical' : 'verticals'}
                    caption="Distinct space verticals represented"
                    source="ALL IN SPACE sector taxonomy" />
                <FactCard col={3} eyebrow="Verified URL" value={withUrl}
                    unit="firms"
                    caption={`${((withUrl / Math.max(1, companies.length)) * 100).toFixed(0)}% with operator-published website`}
                    source="Companies registry" />
                <FactCard col={3} eyebrow="Top city" value={topCity ?? '—'}
                    caption={topCity ? 'Largest urban cluster' : 'No cluster identified'}
                    source="Companies registry · locationName" />
            </div>
            <div className="pv-row" style={lastRowStyle}>
                <div className="pv-c12" style={{ minWidth: 0 }}>
                    {grouped.map(({ sector, list }) => (
                        <section key={sector.id} className="ws-company-section">
                            <header className="ws-company-section-head">
                                <span className="ws-company-section-dot"
                                    style={{ background: sector.color }} aria-hidden />
                                <h4 className="ws-company-section-label">{sector.label}</h4>
                                <span className="ws-company-section-count">
                                    {list.length} firm{list.length === 1 ? '' : 's'}
                                </span>
                            </header>
                            <div className="ws-company-grid">
                                {list.map((c, i) => (
                                    <CompanyRow
                                        key={c.id ?? `${sector.id}-${i}`}
                                        c={c}
                                        sectorColor={sector.color}
                                    />
                                ))}
                            </div>
                        </section>
                    ))}
                </div>
            </div>
        </div>
    );
}

/* ──────────────────────────────────────────────────────────────────
   SatellitesDetail · orbit distribution chart + filterable list
   ──────────────────────────────────────────────────────────────────
   Left column · recharts PieChart by orbit class with brand colours.
   Right column · search input + orbit filter chips + scrollable list
     of satellites + "Show on globe" button that paints the spotlight.
   The list scrolls internally so the overlay body stays no-scroll. */

/* Orbit colours come from `@/lib/orbitalUtils` · one table, see there. */

/* SatellitesDetail · rewritten from scratch using the same pv-rows /
 * pv-row / pv-c* primitives as all other overlays. No custom CSS, no
 * flex chains. Layout:
 *   Row 1 · 4 FactCards · stats
 *   Row 2 · col=5 chart  +  col=7 search/list/footer
 * The list has a fixed max-height so it scrolls internally. */
function SatellitesDetail({ iso3, name, onClose }: { iso3: string; name: string; onClose: () => void }) {
    const { spotlight, setSpotlight, setInfraExplorer } = useWorkspace();
    const [data, setData] = useState<SatcatPayload | null | undefined>(undefined);
    const [query, setQuery] = useState('');
    const [orbitSel, setOrbitSel] = useState<Set<SatOrbitClass>>(() => new Set());
    const [sel, setSel] = useState<Set<string>>(() => new Set());
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        let cancelled = false;
        /* One country · the orbit distribution is built from this country's
         * own fleet, not from the whole census. */
        fetchSatcatCountry(iso3).then(d => { if (!cancelled) setData(d); });
        return () => { cancelled = true; };
    }, [iso3]);

    const stat = data?.byIso?.[iso3];
    const allSats: SatcatEntry[] = stat?.sats ?? [];

    const orbitDist = useMemo(() => {
        const counts: Record<SatOrbitClass, number> = { LEO: 0, MEO: 0, GEO: 0, HEO: 0, UNK: 0 };
        for (const s of allSats) counts[s.orbit] = (counts[s.orbit] ?? 0) + 1;
        return (Object.entries(counts) as Array<[SatOrbitClass, number]>)
            .filter(([, n]) => n > 0)
            .sort((a, b) => b[1] - a[1])
            .map(([orbit, count]) => ({ orbit, count, color: orbitColor(orbit) }));
    }, [allSats]);
    const total = allSats.length;

    const needle = query.trim().toLowerCase();
    const filtered = useMemo(() => allSats.filter(s => {
        if (orbitSel.size && !orbitSel.has(s.orbit)) return false;
        if (needle && !s.name.toLowerCase().includes(needle) && !String(s.norad).includes(needle)) return false;
        return true;
    }), [allSats, orbitSel, needle]);

    if (data === undefined) {
        return <p className="pv-empty" style={{ padding: 20 }}>Loading SATCAT catalogue…</p>;
    }
    if (!stat || allSats.length === 0) {
        return <p className="pv-empty" style={{ padding: 20 }}>No active payloads attributed to this country in the catalogue.</p>;
    }

    const toggleOrbit = (k: SatOrbitClass) => setOrbitSel(o => {
        const n = new Set(o); if (n.has(k)) n.delete(k); else n.add(k); return n;
    });
    const toggleSat = (norad: string) => setSel(o => {
        const n = new Set(o); if (n.has(norad)) n.delete(norad); else n.add(norad); return n;
    });

    const onGlobe = spotlight?.kind === 'sats' && spotlight.sourceIso3 === iso3;
    const mode: 'show' | 'update' | 'remove' =
        onGlobe && sel.size === 0 ? 'remove' : onGlobe ? 'update' : 'show';
    const showOnGlobe = async () => {
        if (busy) return;
        if (mode === 'remove') { setSpotlight(null); setInfraExplorer(null); return; }
        const toShow = sel.size > 0 ? [...sel] : filtered.map(s => s.norad);
        if (toShow.length === 0) return;
        setBusy(true);
        try {
            /* Label AFTER resolution, from what was actually resolved
             *. The label used to be built from `toShow.length`,
             * the requested count, and passed in before any TLE lookup ran.
             * Resolution routinely drops satellites with no current element
             * set in the live CelesTrak feed, so the chip announced "Russia ·
             * 1,714 satellites" over a painted set of 548, and the side panel
             * repeated the same wrong number in its footer. The user was told
             * a count the globe was not showing.
             *
             * The label is now the resolved count, and when the two differ it
             * says so rather than quietly rounding the difference away. */
            const spot = await buildSatSpotlight(toShow, '', iso3);
            const shown = spot.sats.length;
            const asked = toShow.length;
            spot.label = shown === asked
                ? `${name} · ${shown} satellite${shown === 1 ? '' : 's'}`
                : `${name} · ${shown} of ${asked} satellites with a current element set`;
            setSpotlight(spot);
            /* Same pattern as Ground stations / Launch centres ·
             *  closes the country dossier and opens the left-anchored
             *  side panel listing the satellites. CountryListRail
             *  hides while infraExplorer is active. */
            setInfraExplorer({
                iso3,
                countryName: name,
                kind: 'sats',
                returnTab: 'Industry',
                returnSubTab: 'Overview',
            });
            onClose();
        } finally { setBusy(false); }
    };
    const btnLabel = busy
        ? 'Building orbits…'
        : mode === 'remove' ? 'Remove from globe'
        : `Show ${sel.size > 0 ? sel.size : filtered.length} on globe`;

    return (
        <div className="pv-rows">
            {/* Chart + search/list · single row, no stats above */}
            <div className="pv-row">
                {/* LEFT col=5 · donut chart + legend · vertically centred
                 *  so it aligns with the middle of the list pane rather
                 *  than sticking to the top of the row. */}
                <div className="pv-c5" style={{ minWidth: 0, alignSelf: 'start' }}>
                    <p className="pv-bulletlist-title" style={{ marginBottom: 32 }}>
                        Distribution by orbit class
                    </p>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                        <div style={{ position: 'relative', width: 200, height: 200, flexShrink: 0 }}>
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
                                    <Pie data={orbitDist} dataKey="count" nameKey="orbit"
                                        cx="50%" cy="50%" innerRadius={46} outerRadius={88}
                                        paddingAngle={1.5} stroke="#FFFFFF" strokeWidth={1.5}>
                                        {orbitDist.map((d, i) => <Cell key={i} fill={d.color} />)}
                                    </Pie>
                                    <Tooltip
                                        contentStyle={{
                                            background: '#FFFFFF', border: '1px solid #E3E6EC',
                                            borderRadius: 4, fontSize: 11, padding: '6px 10px',
                                        }}
                                        formatter={(v) => {
                                            const n = Number(v);
                                            const pct = ((n / Math.max(1, total)) * 100).toFixed(0);
                                            return [`${n} sat${n === 1 ? '' : 's'} · ${pct}%`, ''];
                                        }}
                                    />
                                </PieChart>
                            </ResponsiveContainer>
                            <div style={{
                                position: 'absolute', inset: 0,
                                display: 'flex', flexDirection: 'column',
                                alignItems: 'center', justifyContent: 'center',
                                pointerEvents: 'none',
                            }}>
                                <span style={{
                                    fontFamily: 'var(--serif)', fontSize: 22, fontWeight: 500,
                                    color: 'var(--navy)', fontVariantNumeric: 'tabular-nums',
                                }}>{total.toLocaleString('en-US')}</span>
                                <span style={{
                                    fontSize: 9, fontWeight: 700, letterSpacing: '0.12em',
                                    textTransform: 'uppercase', color: 'var(--ink-faint)',
                                    marginTop: 2,
                                }}>payloads</span>
                            </div>
                        </div>
                        <ul style={{ listStyle: 'none', margin: 0, padding: 0, flex: 1, minWidth: 0 }}>
                            {orbitDist.map(o => {
                                const pct = (o.count / total) * 100;
                                return (
                                    <li key={o.orbit} style={{
                                        display: 'flex', alignItems: 'center', gap: 8,
                                        padding: '5px 0',
                                        borderBottom: '1px solid rgba(227,230,236,0.6)',
                                        fontFamily: 'var(--sans)', fontSize: 11.5,
                                    }}>
                                        <span style={{
                                            width: 10, height: 10, borderRadius: 2,
                                            background: o.color, flexShrink: 0,
                                        }} />
                                        <span style={{ flex: 1, minWidth: 0 }}>
                                            <strong style={{ color: 'var(--navy)' }}>{o.orbit}</strong>
                                            <span style={{ color: 'var(--ink-faint)', marginLeft: 4, fontSize: 10 }}>
                                                {ORBIT_LABEL[o.orbit]}
                                            </span>
                                        </span>
                                        <span style={{
                                            fontVariantNumeric: 'tabular-nums',
                                            color: 'var(--ink-dim)', fontWeight: 600,
                                        }}>
                                            {o.count.toLocaleString('en-US')}
                                            <span style={{ color: 'var(--ink-faint)', fontWeight: 500, marginLeft: 2 }}>
                                                · {pct.toFixed(pct < 1 ? 1 : 0)}%
                                            </span>
                                        </span>
                                    </li>
                                );
                            })}
                        </ul>
                    </div>
                </div>

                {/* RIGHT col=7 · search + filters + list + footer */}
                <div className="pv-c7 pv-divide-l" style={{ minWidth: 0 }}>
                    <p className="pv-bulletlist-title" style={{ marginBottom: 8 }}>
                        Catalogue search
                        <span style={{ color: 'var(--ink-faint)', marginLeft: 8, fontWeight: 500, fontSize: 10 }}>
                            · {filtered.length.toLocaleString('en-US')} of {total.toLocaleString('en-US')} match
                            {sel.size > 0 ? ` · ${sel.size} selected` : ''}
                        </span>
                    </p>

                    {/* Search input */}
                    <input
                        type="text"
                        value={query}
                        placeholder="Filter by name or NORAD id…"
                        onChange={e => setQuery(e.target.value)}
                        aria-label="Filter satellites"
                        style={{
                            width: '100%',
                            padding: '8px 12px',
                            fontFamily: 'var(--sans)', fontSize: 12,
                            border: '1px solid var(--line)', borderRadius: 6,
                            background: '#FFFFFF', color: 'var(--ink)',
                            marginBottom: 8, boxSizing: 'border-box',
                        }}
                    />

                    {/* Orbit chips */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                        {orbitDist.map(o => {
                            const active = orbitSel.has(o.orbit);
                            return (
                                <button key={o.orbit} type="button"
                                    onClick={() => toggleOrbit(o.orbit)}
                                    style={{
                                        display: 'inline-flex', alignItems: 'center', gap: 6,
                                        padding: '4px 10px',
                                        fontFamily: 'var(--sans)', fontSize: 10.5, fontWeight: 700,
                                        letterSpacing: '0.04em',
                                        border: `1px solid ${active ? o.color : 'var(--line)'}`,
                                        background: active ? o.color : '#FFFFFF',
                                        color: active ? '#FFFFFF' : 'var(--ink-dim)',
                                        borderRadius: 14, cursor: 'pointer',
                                    }}>
                                    <span style={{
                                        width: 7, height: 7, borderRadius: '50%',
                                        background: active ? '#FFFFFF' : o.color,
                                    }} />
                                    {o.orbit} · {o.count.toLocaleString('en-US')}
                                </button>
                            );
                        })}
                    </div>

                    {/* Satellite list · fixed max-height, scrolls internally */}
                    <div style={{
                        maxHeight: 200, overflowY: 'auto',
                        border: '1px solid var(--line)', borderRadius: 6,
                        background: '#FCFCFE', padding: 4,
                    }}>
                        {filtered.slice(0, 500).map(s => {
                            const active = sel.has(s.norad);
                            const year = s.launch ? s.launch.slice(0, 4) : '—';
                            return (
                                <button key={s.norad} type="button"
                                    onClick={() => toggleSat(s.norad)}
                                    style={{
                                        width: '100%',
                                        display: 'flex', alignItems: 'center', gap: 10,
                                        padding: '6px 10px',
                                        background: active ? 'rgba(124,92,230,0.10)' : 'transparent',
                                        border: 0, borderRadius: 4,
                                        cursor: 'pointer', textAlign: 'left',
                                        fontFamily: 'var(--sans)', color: 'var(--ink)',
                                    }}>
                                    <span style={{
                                        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                                        width: 36, height: 20, borderRadius: 3,
                                        background: orbitColor(s.orbit),
                                        color: '#FFFFFF', fontSize: 9, fontWeight: 700,
                                        letterSpacing: '0.06em', flexShrink: 0,
                                    }}>{s.orbit}</span>
                                    <span style={{ flex: 1, minWidth: 0 }}>
                                        <strong style={{
                                            fontSize: 12, color: 'var(--navy)', display: 'block',
                                            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                                        }}>{s.name}</strong>
                                        <span style={{
                                            fontSize: 10.5, color: 'var(--ink-faint)',
                                            fontVariantNumeric: 'tabular-nums',
                                        }}>Launched {year} · NORAD #{s.norad}</span>
                                    </span>
                                    {active && (
                                        <span style={{ color: '#7C5CE6', fontSize: 14, fontWeight: 800 }}>✓</span>
                                    )}
                                </button>
                            );
                        })}
                        {filtered.length > 500 && (
                            <p style={{ textAlign: 'center', padding: 8, fontSize: 10.5,
                                fontStyle: 'italic', color: 'var(--ink-faint)' }}>
                                + {(filtered.length - 500).toLocaleString('en-US')} more · narrow filters to see them
                            </p>
                        )}
                        {filtered.length === 0 && (
                            <p style={{ textAlign: 'center', padding: 16, fontSize: 11,
                                color: 'var(--ink-faint)' }}>
                                No payloads match the current filters.
                            </p>
                        )}
                    </div>

                    {/* Footer · Show on globe */}
                    <div style={{
                        display: 'flex', alignItems: 'center', gap: 10,
                        marginTop: 12, paddingTop: 12,
                        borderTop: '1px solid var(--line)',
                    }}>
                        {sel.size > 0 && (
                            <button type="button" onClick={() => setSel(new Set())}
                                style={{
                                    padding: '6px 10px', fontSize: 10.5,
                                    background: 'transparent', border: '1px dashed var(--line)',
                                    color: 'var(--ink-faint)', borderRadius: 4, cursor: 'pointer',
                                }}>
                                Clear selection
                            </button>
                        )}
                        <span style={{ flex: 1 }} />
                        <button type="button" onClick={showOnGlobe}
                            disabled={busy || (filtered.length === 0 && mode !== 'remove')}
                            style={{
                                padding: '10px 22px',
                                fontSize: 11.5, fontWeight: 800,
                                textTransform: 'uppercase', letterSpacing: '0.08em',
                                border: 0,
                                background: mode === 'remove' ? '#9F3F22' : '#7C5CE6',
                                color: '#FFFFFF',
                                borderRadius: 6,
                                cursor: busy ? 'wait' : 'pointer',
                                opacity: (busy || (filtered.length === 0 && mode !== 'remove')) ? 0.5 : 1,
                            }}>
                            → {btnLabel}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}


function EoDetail({ eo }: { eo: any }) {
    const hazards = eo.recurrent_hazards ?? [];
    const services = eo.consumed_services ?? [];
    const useCase = eo.primary_use_case as string | undefined;
    /* Use case displayed verbatim in the first card; we shorten only
     * if extremely long to keep the row balanced with the other
     * three numeric cards. */
    const useCaseShort = useCase
        ? (useCase.length > 60 ? useCase.slice(0, 58).trim() + '…' : useCase)
        : '—';
    const confidence = eo.confidence as string | undefined;
    const noteRow = eo.note ? 1 : 0;
    void noteRow;
    return (
        <div className="pv-rows">
            <div className="pv-row" style={firstRowStyle}>
                <FactCard col={3} eyebrow="Primary use case"
                    value={<span style={{ fontSize: 14, lineHeight: 1.3 }}>{useCaseShort}</span>}
                    caption="National Earth-observation priority"
                    source={eo.source?.url
                        ? { label: eo.source.publisher ?? eo.source.title ?? 'EO source', url: eo.source.url }
                        : 'UN-SPIDER + Copernicus'} />
                <FactCard col={3} eyebrow="Hazards" value={hazards.length}
                    unit={hazards.length === 1 ? 'class' : 'classes'}
                    caption="Recurrent national hazards"
                    source="UN-SPIDER hazard taxonomy" />
                <FactCard col={3} eyebrow="EO services" value={services.length}
                    unit={services.length === 1 ? 'feed' : 'feeds'}
                    caption="External EO services consumed"
                    source="Copernicus + national agency rosters" />
                <FactCard col={3} eyebrow="Data confidence"
                    value={confidence
                        ? confidence.charAt(0).toUpperCase() + confidence.slice(1)
                        : '—'}
                    caption={confidence ? 'Per dossier audit grade' : 'Not on record'}
                    source="Dossier confidence flag" />
            </div>
            {(hazards.length > 0 || services.length > 0) && (
                <div className="pv-row" style={lastRowStyle}>
                    {hazards.length > 0 && (
                        <div className={services.length > 0 ? 'pv-c6' : 'pv-c12'}>
                            <p className="pv-bulletlist-title" style={{ marginBottom: 6 }}>
                                Recurrent hazards
                                <span style={{ color: 'var(--ink-faint)', marginLeft: 8, fontWeight: 500, fontSize: 10 }}>
                                    · {hazards.length}
                                </span>
                            </p>
                            <ul className="pv-bulletlist-items">
                                {hazards.map((h: string, i: number) => (
                                    <li key={i} style={{ padding: '2px 0' }}>
                                        <span className="pv-bulletlist-marker" style={{ background: '#C2502E' }} aria-hidden />
                                        <span className="pv-bulletlist-label" style={{ fontSize: 11.5 }}>{h}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                    {services.length > 0 && (
                        <div className={hazards.length > 0 ? 'pv-c6 pv-divide-l' : 'pv-c12'}>
                            <p className="pv-bulletlist-title" style={{ marginBottom: 6 }}>
                                Consumed EO services
                                <span style={{ color: 'var(--ink-faint)', marginLeft: 8, fontWeight: 500, fontSize: 10 }}>
                                    · {services.length}
                                </span>
                            </p>
                            <ul className="pv-bulletlist-items">
                                {services.map((s: string, i: number) => (
                                    <li key={i} style={{ padding: '2px 0' }}>
                                        <span className="pv-bulletlist-marker" style={{ background: '#1E7A43' }} aria-hidden />
                                        <span className="pv-bulletlist-label" style={{ fontSize: 11.5 }}>{s}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </div>
            )}
            {eo.note && (
                <div className="pv-row" style={{ padding: '14px 0 0' }}>
                    <NoteCard col={12} eyebrow="Operational note" body={eo.note}
                        source={eo.source?.publisher ?? 'Dossier'} accent="emerald" />
                </div>
            )}
        </div>
    );
}
/* eslint-enable @typescript-eslint/no-explicit-any */
