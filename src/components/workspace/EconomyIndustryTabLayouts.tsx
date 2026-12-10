'use client';

import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
    FactCard,
    NoteCard,
    InfraMapOverlay,
    STAGGER_CHILDREN,
    type InfraPin,
} from './profile-viz';
import { budgetFor, TIER_LABEL, TIER_COLOR, fmtBudget } from '@/lib/budgetData';
import { companiesForCountry, sectorBreakdown } from '@/lib/companiesByCountry';
import { groundStationsFor } from '@/lib/groundStations';
import { getSpaceProfile } from '@/lib/spaceEnvironmentData';
import { useCountries, iso3of } from './workspaceData';
import { geoPath, geoMercator, geoCentroid } from 'd3-geo';
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';

/**
 * Economy + Industry tab · v2 layouts.
 *
 * Replaces SpaceEconomyBlock + TrendsChart wrappers (Economy) and
 * IndustryBlock + LaunchCentresBlock + GroundStationsBlock
 * (Industry) with primitive compositions that fit in one viewport.
 *
 * The Industry · Infrastructure layout introduces the `MiniMap`
 * component (defined below) · it consumes
 * `launch_centres.centres[].latitude / longitude` AND the curated
 * ground-stations dataset to plot pins on the country outline ·
 * unlocking data that was on disk but never rendered until AP.4.
 */

const LAYOUT = {
    initial: { opacity: 0 },
    animate: { opacity: 1, transition: { staggerChildren: STAGGER_CHILDREN } },
} as const;

/* ── Economy · Space economy ──────────────────────────────────── */
export function SpaceEconomyLayoutV2({ iso3 }: { iso3: string }) {
    const b = budgetFor(iso3);
    if (!b) {
        return (
            <motion.div className="pv-rows" {...LAYOUT}>
                <div className="pv-row">
                    <p className="pv-c12 pv-empty">
                        No published annual space budget on record for this country.
                    </p>
                </div>
            </motion.div>
        );
    }
    const isOecd = b.source.label.startsWith('OECD GBARD');
    const tierColor = TIER_COLOR[b.tier];
    const sourceObj: { label: string; url: string } = { label: b.source.label, url: b.source.url };

    return (
        <motion.div className="pv-rows" {...LAYOUT}>
            {/* Row 1 · four key facts · budget / GDP share / agency / confidence */}
            <div className="pv-row">
                <FactCard
                    col={3}
                    eyebrow={`${isOecd ? 'Civil R&D allocation' : 'Annual budget'} · ${b.year}`}
                    value={fmtBudget(b.budgetUsd)}
                    caption={
                        <>
                            <span style={{ color: tierColor, fontWeight: 700 }}>
                                {TIER_LABEL[b.tier]}{b.confidence !== 'high' ? '*' : ''}
                            </span>
                            {' · published budget'}
                        </>
                    }
                    source={sourceObj}
                />
                <FactCard
                    col={3}
                    eyebrow="Share of GDP"
                    value={b.pctGdp > 0 ? b.pctGdp.toFixed(b.pctGdp < 0.1 ? 3 : 2) : '—'}
                    unit={b.pctGdp > 0 ? '%' : undefined}
                    caption={b.pctGdp > 0 ? 'Of national gross domestic product' : 'OECD GBARD does not derive a GDP share'}
                    source={b.pctGdp > 0 ? { label: `${b.source.label} ÷ World Bank GDP`, url: b.source.url } : sourceObj}
                />
                <FactCard
                    col={3}
                    eyebrow="Agency or scope"
                    value={b.agency || '—'}
                    caption={isOecd ? 'OECD-classified civil R&D' : 'Primary funding body'}
                    source={sourceObj}
                />
                <FactCard
                    col={3}
                    eyebrow="Confidence"
                    value={<span style={{ textTransform: 'capitalize' }}>{b.confidence}</span>}
                    caption={
                        b.confidence === 'high'
                            ? 'Sourced from official agency budget'
                            : b.confidence === 'medium'
                                ? 'Derived estimate · medium confidence'
                                : 'Wider margin · low confidence'
                    }
                    source={sourceObj}
                />
            </div>

            {/* Row 2 · note (when available) */}
            {b.note && (
                <div className="pv-row">
                    <NoteCard
                        col={12}
                        eyebrow="Budget note"
                        body={b.note}
                        source={sourceObj}
                        accent="emerald"
                    />
                </div>
            )}
        </motion.div>
    );
}

/* ── Economy · Trajectory ─────────────────────────────────────────
   National space budget time-series with sector split (civil /
   defense / commercial) stacked-area chart + line items breakdown
   of the latest year. Replaces the previous demographics-trend
   chart which belonged in the Profile tab, not in Economy.

   Data source: `getSpaceProfile(iso3).economy.budget_series` from
   the curated SpaceCountryProfile registry (USA, CHN, IND, JPN,
   FRA, ARE, RUS, KOR, DEU, GBR · 10 leading space economies as of
   the v3 build). Countries outside this set get a clear "data not
   available" fallback. */

const TRAJECTORY_COLOURS = {
    civil:      '#A9833C', // gold · civil agency programmes
    defense:    '#7A1A18', // deep rust · military / intelligence space
    commercial: '#1E7A43', // green · commercial-incentive lines
};
const TRAJECTORY_LINE_PALETTE = ['#1F3A6B', '#A9833C', '#7A1A18', '#1E7A43', '#7C5CE6', '#C2502E'];

function fmtBudgetCompact(n: number): string {
    if (n >= 1e9) return `$${(n / 1e9).toFixed(n >= 1e10 ? 0 : 1)} B`;
    if (n >= 1e6) return `$${(n / 1e6).toFixed(0)} M`;
    if (n >= 1e3) return `$${(n / 1e3).toFixed(0)} K`;
    return `$${n}`;
}

export function TrajectoryLayoutV2({ iso3 }: { iso3: string; children?: React.ReactNode }) {
    const profile = useMemo(() => getSpaceProfile(iso3), [iso3]);
    const series = profile?.economy.budget_series ?? [];

    /* Fallback · countries without a curated budget_series fall
     * here. Honest about the data gap, points at Space economy
     * for whatever single-year figure is on record. */
    if (series.length < 2) {
        return (
            <motion.div className="pv-rows" {...LAYOUT}>
                <div className="pv-row">
                    <NoteCard
                        col={12}
                        eyebrow="Budget time-series unavailable"
                        body={
                            'Detailed annual space-budget history with sector and line-item breakdown is currently maintained for the ten leading space economies (USA, CHN, IND, JPN, FRA, ARE, RUS, KOR, DEU, GBR). For countries outside this set, see the Space economy sub-tab for the latest single-year figure on record.'
                        }
                        source={{ label: 'ALL IN SPACE · space environment registry', url: 'https://allinspace.xyz' }}
                        accent="slate"
                    />
                </div>
            </motion.div>
        );
    }

    const sorted = [...series].sort((a, b) => a.year - b.year);
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    const years = last.year - first.year;
    const cagr = first.usd > 0 && years > 0
        ? (Math.pow(last.usd / first.usd, 1 / years) - 1) * 100
        : 0;

    /* Detect dominant sector from the latest year · sector_split
     * is technically optional on the type so we coalesce safely.
     * Zero-share sectors are excluded so eg "Commercial · 0%" never
     * surfaces as the "dominant" pick when the other shares are
     * also missing. */
    const split = last.sector_split ?? { civil_pct: 0, defense_pct: 0, commercial_pct: 0 };
    const dominantPair: Array<['Civil' | 'Defense' | 'Commercial', number]> = ([
        ['Civil', split.civil_pct ?? 0],
        ['Defense', split.defense_pct ?? 0],
        ['Commercial', split.commercial_pct ?? 0],
    ] as Array<['Civil' | 'Defense' | 'Commercial', number]>)
        .filter(([, v]) => v > 0);
    dominantPair.sort((a, b) => b[1] - a[1]);
    const dominantSector = dominantPair[0] ?? (['Civil', 0] as const);

    /* Chart data · absolute amounts per sector per year, so the
     * stacked area reflects real $ rather than %. */
    const chartData = sorted.map(b => {
        const total = b.usd;
        const ss = b.sector_split ?? { civil_pct: 0, defense_pct: 0, commercial_pct: 0 };
        const civilPct = ss.civil_pct ?? 0;
        const defensePct = ss.defense_pct ?? 0;
        const commercialPct = ss.commercial_pct ?? 0;
        return {
            year: b.year,
            civil: (civilPct / 100) * total,
            defense: (defensePct / 100) * total,
            commercial: (commercialPct / 100) * total,
            total,
        };
    });

    /* Drop sectors that are zero across the entire series · the
     * `commercial_pct` field exists in the schema for governments
     * that subsidise commercial activity directly, but most of the
     * curated countries (USA, etc.) keep it at 0 because the
     * private market is not government budget. Showing an invisible
     * "Commercial · $0" line in the legend + tooltip was noise. */
    const sectorActive = {
        civil:      chartData.some(d => d.civil > 0),
        defense:    chartData.some(d => d.defense > 0),
        commercial: chartData.some(d => d.commercial > 0),
    };

    /* Line items from the latest year · these are the agency-level
     * allocations (NASA, DoD, NRO, NOAA for USA). Used to render
     * the breakdown bar list at the bottom. */
    const lineItems = last.detail?.line_items ?? [];
    const maxLineAmount = lineItems.length > 0 ? Math.max(...lineItems.map(li => li.amount_usd)) : 1;

    return (
        <motion.div className="pv-rows" {...LAYOUT}>
            {/* Row 1 · 4 headline facts · latest budget, first
                year, CAGR, dominant sector */}
            <div className="pv-row">
                <FactCard
                    col={3}
                    eyebrow={`Latest budget · ${last.year}`}
                    value={fmtBudget(last.usd)}
                    caption="National government space spending"
                    source={last.detail?.source_url
                        ? { label: last.detail.source_name ?? 'Appropriations + Space Foundation', url: last.detail.source_url }
                        : 'Appropriations + Space Foundation'}
                />
                <FactCard
                    col={3}
                    eyebrow={`First year · ${first.year}`}
                    value={fmtBudget(first.usd)}
                    caption={`Series start · ${years + 1} annual points`}
                    source={first.detail?.source_url
                        ? { label: first.detail.source_name ?? 'Appropriations + Space Foundation', url: first.detail.source_url }
                        : 'Appropriations + Space Foundation'}
                />
                <FactCard
                    col={3}
                    eyebrow={`CAGR · ${first.year}–${last.year}`}
                    value={`${cagr >= 0 ? '+' : ''}${cagr.toFixed(1)}%`}
                    caption="Compound annual growth rate"
                />
                <FactCard
                    col={3}
                    eyebrow={`Dominant sector · ${last.year}`}
                    value={dominantSector[0]}
                    caption={`${dominantSector[1].toFixed(0)}% of total budget`}
                />
            </div>

            {/* Row 2 · stacked area chart · civil + defense +
                commercial spending stacked over the years. Reveals
                composition shifts over time (eg US defense climbing
                from 52% in 2016 to 65% in 2026). */}
            <div className="pv-row">
                <div className="pv-c12">
                    <p className="pv-bulletlist-title">Budget by sector · {first.year}–{last.year}</p>
                    <div className="pv-trajectory-chartwrap" style={{ width: '100%', height: 280, marginTop: 8 }}>
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={chartData} margin={{ top: 6, right: 6, left: -8, bottom: 0 }}>
                                <defs>
                                    <linearGradient id="pv-traj-civil" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0%" stopColor={TRAJECTORY_COLOURS.civil} stopOpacity={0.85} />
                                        <stop offset="100%" stopColor={TRAJECTORY_COLOURS.civil} stopOpacity={0.55} />
                                    </linearGradient>
                                    <linearGradient id="pv-traj-defense" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0%" stopColor={TRAJECTORY_COLOURS.defense} stopOpacity={0.85} />
                                        <stop offset="100%" stopColor={TRAJECTORY_COLOURS.defense} stopOpacity={0.55} />
                                    </linearGradient>
                                    <linearGradient id="pv-traj-commercial" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0%" stopColor={TRAJECTORY_COLOURS.commercial} stopOpacity={0.85} />
                                        <stop offset="100%" stopColor={TRAJECTORY_COLOURS.commercial} stopOpacity={0.55} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E3E6EC" />
                                <XAxis
                                    dataKey="year"
                                    axisLine={false}
                                    tickLine={false}
                                    tick={{ fontSize: 10, fill: '#98A0AF' }}
                                    dy={6}
                                />
                                <YAxis
                                    axisLine={false}
                                    tickLine={false}
                                    tick={{ fontSize: 10, fill: '#98A0AF' }}
                                    tickFormatter={fmtBudgetCompact}
                                    width={56}
                                />
                                <Tooltip
                                    contentStyle={{
                                        background: '#fff',
                                        border: '1px solid #E3E6EC',
                                        borderRadius: 8,
                                        fontSize: 11,
                                        padding: '8px 12px',
                                    }}
                                    labelStyle={{ color: '#0B1A33', fontWeight: 700, marginBottom: 4 }}
                                    formatter={(value) => fmtBudgetCompact(Number(value))}
                                />
                                <Legend
                                    iconType="circle"
                                    iconSize={8}
                                    wrapperStyle={{ fontSize: 11, paddingTop: 6 }}
                                />
                                {sectorActive.civil && (
                                    <Area
                                        type="monotone"
                                        dataKey="civil"
                                        name="Civil"
                                        stackId="1"
                                        stroke={TRAJECTORY_COLOURS.civil}
                                        strokeWidth={1.4}
                                        fill="url(#pv-traj-civil)"
                                    />
                                )}
                                {sectorActive.defense && (
                                    <Area
                                        type="monotone"
                                        dataKey="defense"
                                        name="Defense"
                                        stackId="1"
                                        stroke={TRAJECTORY_COLOURS.defense}
                                        strokeWidth={1.4}
                                        fill="url(#pv-traj-defense)"
                                    />
                                )}
                                {sectorActive.commercial && (
                                    <Area
                                        type="monotone"
                                        dataKey="commercial"
                                        name="Commercial"
                                        stackId="1"
                                        stroke={TRAJECTORY_COLOURS.commercial}
                                        strokeWidth={1.4}
                                        fill="url(#pv-traj-commercial)"
                                    />
                                )}
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                    <p className="pv-bulletlist-source">
                        {last.detail?.source_url ? (
                            <a
                                href={last.detail.source_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="pv-src-link"
                            >
                                {last.detail.source_name ?? 'Space Foundation + Appropriations'}
                            </a>
                        ) : (last.detail?.source_name ?? 'Space Foundation + Appropriations')}
                    </p>
                </div>
            </div>

            {/* Row 3 · latest-year line items as horizontal bars.
                Each row: agency category + bar coloured per item +
                absolute USD + % share. Mirrors the agency-bar
                aesthetic from People for visual consistency. */}
            {lineItems.length > 0 && (
                <div className="pv-row">
                    <div className="pv-c12">
                        <p className="pv-bulletlist-title">{last.year} allocation · agency breakdown</p>
                        <div className="pv-agencybar-list">
                            {lineItems.map((li, i) => (
                                <div key={li.category} className="pv-agencybar-row">
                                    <span className="pv-agencybar-label" title={li.category}>{li.category}</span>
                                    <div className="pv-agencybar-track">
                                        <div
                                            className="pv-agencybar-fill"
                                            style={{
                                                width: `${(li.amount_usd / maxLineAmount) * 100}%`,
                                                background: TRAJECTORY_LINE_PALETTE[i % TRAJECTORY_LINE_PALETTE.length],
                                            }}
                                        />
                                    </div>
                                    <span className="pv-agencybar-count">
                                        {fmtBudget(li.amount_usd)}
                                        {li.share_pct != null && (
                                            <span style={{ color: 'var(--ink-faint)', fontWeight: 500 }}>
                                                {' · '}{li.share_pct.toFixed(1)}%
                                            </span>
                                        )}
                                    </span>
                                </div>
                            ))}
                        </div>
                        {last.detail?.notes && (
                            <p style={{
                                margin: '12px 0 0',
                                fontFamily: 'var(--sans)',
                                fontSize: 11.5,
                                lineHeight: 1.55,
                                color: 'var(--ink-dim)',
                            }}>
                                {last.detail.notes}
                            </p>
                        )}
                        <p className="pv-bulletlist-source">
                            {last.detail?.source_url ? (
                                <a
                                    href={last.detail.source_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="pv-src-link"
                                >
                                    {last.detail.source_name ?? 'Appropriations + Space Foundation'}
                                </a>
                            ) : (last.detail?.source_name ?? 'Appropriations + Space Foundation')}
                        </p>
                    </div>
                </div>
            )}
        </motion.div>
    );
}

/* ── Industry · Sector mix ────────────────────────────────────── */
export function SectorMixLayoutV2({ iso3 }: { iso3: string }) {
    const breakdown = useMemo(() => sectorBreakdown(iso3), [iso3]);
    const total = breakdown.reduce((s, b) => s + b.count, 0);

    if (breakdown.length === 0) {
        return (
            <motion.div className="pv-rows" {...LAYOUT}>
                <div className="pv-row">
                    <p className="pv-c12 pv-empty">No catalogued aerospace sectors for this country.</p>
                </div>
            </motion.div>
        );
    }

    const dominant = breakdown[0];
    const dominantPct = total > 0 ? (dominant.count / total) * 100 : 0;
    const maxCount = Math.max(...breakdown.map(b => b.count));
    const registrySource = { label: 'ALL IN SPACE companies registry', url: '#' };

    return (
        <motion.div className="pv-rows" {...LAYOUT}>
            {/* Row 1 · 3 facts · firms / sectors / dominant */}
            <div className="pv-row">
                <FactCard
                    col={4}
                    eyebrow="Catalogued firms"
                    value={total}
                    unit={total === 1 ? 'firm' : 'firms'}
                    caption="In the ALL IN SPACE registry"
                    source={registrySource}
                />
                <FactCard
                    col={4}
                    eyebrow="Sectors represented"
                    value={breakdown.length}
                    unit={breakdown.length === 1 ? 'sector' : 'sectors'}
                    caption="Distinct aerospace verticals"
                    source={registrySource}
                />
                <FactCard
                    col={4}
                    eyebrow="Dominant sector"
                    value={dominant.sector.label}
                    caption={`${dominant.count} firms · ${dominantPct.toFixed(0)}% of total`}
                    source={registrySource}
                />
            </div>

            {/* Row 2 · sector breakdown as horizontal bar list */}
            <div className="pv-row">
                <div className="pv-c12">
                    <p className="pv-bulletlist-title">Sector breakdown</p>
                    <div className="pv-agencybar-list">
                        {breakdown.map(b => {
                            const pct = total > 0 ? (b.count / total) * 100 : 0;
                            return (
                                <div key={b.sector.label} className="pv-agencybar-row">
                                    <span className="pv-agencybar-label" title={b.sector.label}>{b.sector.label}</span>
                                    <div className="pv-agencybar-track">
                                        <div
                                            className="pv-agencybar-fill"
                                            style={{
                                                width: `${(b.count / maxCount) * 100}%`,
                                                background: b.sector.color,
                                            }}
                                        />
                                    </div>
                                    <span className="pv-agencybar-count">
                                        {b.count} <span style={{ color: 'var(--ink-faint)', fontWeight: 500 }}>· {pct.toFixed(0)}%</span>
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                    <p className="pv-bulletlist-source">ALL IN SPACE companies registry</p>
                </div>
            </div>
        </motion.div>
    );
}

/* ── Industry · Companies ─────────────────────────────────────── */
export function CompaniesLayoutV2({ iso3 }: { iso3: string }) {
    const companies = useMemo(() => companiesForCountry(iso3), [iso3]);
    if (companies.length === 0) {
        return (
            <motion.div className="pv-rows" {...LAYOUT}>
                <div className="pv-row">
                    <p className="pv-c12 pv-empty">No catalogued aerospace companies for this country yet.</p>
                </div>
            </motion.div>
        );
    }

    const withUrl = companies.filter(c => c.websiteUrl).length;
    const sectorsOf = new Set(companies.map(c => c.sectorId));
    /* Top city · group companies by locationName and pick the most
     * frequent. Tie-broken alphabetically for determinism. */
    const cityTally: Record<string, number> = {};
    for (const c of companies) {
        if (!c.locationName) continue;
        cityTally[c.locationName] = (cityTally[c.locationName] ?? 0) + 1;
    }
    const topCityEntry = Object.entries(cityTally)
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
    const topCity = topCityEntry ? topCityEntry[0] : '—';
    const topCityCount = topCityEntry ? topCityEntry[1] : 0;

    const registrySource = 'ALL IN SPACE companies registry';

    return (
        <motion.div className="pv-rows" {...LAYOUT}>
            {/* Row 1 · 4 facts · total / with URL / sectors / top city */}
            <div className="pv-row">
                <FactCard
                    col={3}
                    eyebrow="Catalogued firms"
                    value={companies.length}
                    unit={companies.length === 1 ? 'firm' : 'firms'}
                    caption="Audited national companies"
                    source={registrySource}
                />
                <FactCard
                    col={3}
                    eyebrow="With official URL"
                    value={withUrl}
                    unit={`of ${companies.length}`}
                    caption={`${((withUrl / companies.length) * 100).toFixed(0)}% have a verified website`}
                    source={registrySource}
                />
                <FactCard
                    col={3}
                    eyebrow="Sectors covered"
                    value={sectorsOf.size}
                    unit={sectorsOf.size === 1 ? 'vertical' : 'verticals'}
                    caption="Distinct aerospace activities"
                    source={registrySource}
                />
                <FactCard
                    col={3}
                    eyebrow="Top city"
                    value={topCity}
                    caption={topCityCount > 0 ? `${topCityCount} firm${topCityCount === 1 ? '' : 's'} headquartered here` : 'Largest cluster of firms'}
                    source={registrySource}
                />
            </div>

            {/* Row 2 · full company list as a bulletlist · scrolls
                internally if longer than ~60vh so the modal stays
                no-scroll. Each row: serif name + sans details + link. */}
            <div className="pv-row">
                <div className="pv-c12 pv-bulletlist pv-bulletlist-scroll">
                    <p className="pv-bulletlist-title">All catalogued firms · {companies.length}</p>
                    <ul className="pv-bulletlist-items">
                        {companies.map((c, i) => {
                            const detail = [c.locationName, c.foundedYear ? `est. ${c.foundedYear}` : null]
                                .filter(Boolean).join(' · ');
                            return (
                                <li key={c.id ?? i}>
                                    <span className="pv-bulletlist-marker" aria-hidden />
                                    <span className="pv-bulletlist-label">
                                        {c.websiteUrl ? (
                                            <a
                                                href={c.websiteUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                style={{ color: 'inherit', textDecoration: 'none', borderBottom: '1px dashed transparent', transition: 'border-color 140ms ease, color 140ms ease' }}
                                                onMouseEnter={e => { e.currentTarget.style.color = 'var(--gold)'; e.currentTarget.style.borderBottomColor = 'var(--gold)'; }}
                                                onMouseLeave={e => { e.currentTarget.style.color = 'inherit'; e.currentTarget.style.borderBottomColor = 'transparent'; }}
                                            >
                                                {c.name}
                                            </a>
                                        ) : c.name}
                                        {detail && (
                                            <span style={{
                                                marginLeft: 8,
                                                fontFamily: 'var(--sans)',
                                                fontSize: 11,
                                                fontWeight: 500,
                                                color: 'var(--ink-faint)',
                                            }}>
                                                · {detail}
                                            </span>
                                        )}
                                    </span>
                                </li>
                            );
                        })}
                    </ul>
                    <p className="pv-bulletlist-source">ALL IN SPACE companies registry</p>
                </div>
            </div>
        </motion.div>
    );
}

/* ── Industry · Infrastructure (MiniMap + tiles) ──────────────── */

interface LaunchCentreLite {
    name?: string;
    operator?: string;
    location?: string;
    latitude?: number;
    longitude?: number;
    first_launch_year?: number;
    kind?: string;
    note?: string;
    source?: { label?: string; url?: string };
}

export function InfrastructureLayoutV2({
    iso3,
    launchCentres,
    sovereign,
}: {
    iso3: string;
    launchCentres: LaunchCentreLite[];
    sovereign: boolean;
}) {
    const stations = useMemo(() => groundStationsFor(iso3), [iso3]);

    /* Build pin sets for the map overlay · each pin carries an
     * operator sub line + (where available) the source URL so the
     * legend list links out to the official page for that asset. */
    const launchPins: InfraPin[] = launchCentres
        .filter(c => typeof c.latitude === 'number' && typeof c.longitude === 'number')
        .map(c => ({
            lat: c.latitude!,
            lng: c.longitude!,
            label: c.name ?? 'Launch centre',
            kind: 'launch',
            sub: [c.operator, c.location, c.first_launch_year ? `est. ${c.first_launch_year}` : null]
                .filter(Boolean).join(' · '),
            url: c.source?.url,
        }));

    const stationPins: InfraPin[] = stations
        .filter((s): s is typeof s & { lat: number; lng: number } =>
            typeof s.lat === 'number' && typeof s.lng === 'number')
        .map(s => {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const sAny = s as any;
            return {
                lat: s.lat,
                lng: s.lng,
                label: s.name,
                kind: 'station' as const,
                sub: [sAny.operator, sAny.network, sAny.location].filter(Boolean).join(' · ') || undefined,
                url: sAny.url ?? sAny.source?.url,
            };
        });

    const allPins: InfraPin[] = [...launchPins, ...stationPins];

    /* Overlay state · drives the InfraMapOverlay modal. null when
     * closed, otherwise carries the title + pin set + source. */
    const [overlay, setOverlay] = useState<{ title: string; pins: InfraPin[]; source?: string | { label: string; url: string } } | null>(null);

    return (
        <>
            <motion.div className="pv-rows" {...LAYOUT}>
                {/* Row 1 · four facts · sovereign launch + counts of
                    centres / stations / mapped pads. Two of them
                    are clickable: clicking opens the map overlay
                    with the corresponding pin set. */}
                <div className="pv-row">
                    <FactCard
                        col={3}
                        eyebrow="Sovereign launch"
                        value={sovereign ? 'Yes' : 'No'}
                        caption={sovereign
                            ? 'Domestic orbital launch capability confirmed'
                            : 'Depends on foreign launchers'}
                        source={{ label: 'GCAT McDowell + UNOOSA', url: 'https://planet4589.org/space/gcat/' }}
                    />
                    <FactCard
                        col={3}
                        eyebrow="Launch centres indexed"
                        value={launchCentres.length}
                        unit={launchCentres.length === 1 ? 'centre' : 'centres'}
                        caption={launchPins.length > 0 ? 'Click to view on map' : 'No coordinates on record'}
                        source={{ label: 'UNOOSA + ESA + FAA AST', url: 'https://www.unoosa.org/' }}
                        onClick={launchPins.length > 0
                            ? () => setOverlay({
                                title: `Launch centres · ${launchPins.length}`,
                                pins: launchPins,
                                source: { label: 'UNOOSA + FAA AST + national agency rosters', url: 'https://www.faa.gov/space/launches_reentries' },
                            })
                            : undefined}
                        onClickHint={launchPins.length > 0 ? 'View on map' : undefined}
                    />
                    <FactCard
                        col={3}
                        eyebrow="Ground stations indexed"
                        value={stations.length}
                        unit={stations.length === 1 ? 'site' : 'sites'}
                        caption={stationPins.length > 0 ? 'Click to view on map' : 'No georeferenced sites on record'}
                        source={{ label: 'Operator filings + SatNOGS', url: 'https://network.satnogs.org/stations/' }}
                        onClick={stationPins.length > 0
                            ? () => setOverlay({
                                title: `Ground stations · ${stationPins.length}`,
                                pins: stationPins,
                                source: { label: 'Operator filings (KSAT, SSC, AWS, ESTRACK, DSN) + SatNOGS', url: 'https://network.satnogs.org/stations/' },
                            })
                            : undefined}
                        onClickHint={stationPins.length > 0 ? 'View on map' : undefined}
                    />
                    <FactCard
                        col={3}
                        eyebrow="Mapped pads"
                        value={launchPins.length}
                        unit={launchPins.length === 1 ? 'pad' : 'pads'}
                        caption="With operator-published coordinates"
                        source={{ label: 'FAA AST + operator filings', url: 'https://www.faa.gov/space/launches_reentries' }}
                    />
                </div>

                {/* Row 2 · inline mini-map (always visible) showing
                    everything · launch centres in gold, ground
                    stations in violet. The FactCard clicks above
                    open the larger overlay with only one pin set. */}
                {allPins.length > 0 && (
                    <div className="pv-row">
                        <div className="pv-c12">
                            <MiniMap iso3={iso3} pins={[...launchPins, ...stationPins].map(p => ({
                                lat: p.lat, lng: p.lng, label: p.label,
                                kind: p.kind === 'launch' ? 'launch' : 'station' as const,
                            }))} />
                        </div>
                    </div>
                )}

                {/* Row 3 · operator notes from the dossier (launch
                    centres have a `note` field with context that
                    usually contains useful operational details). */}
                {launchCentres.some(c => c.note) && (
                    <div className="pv-row">
                        <div className="pv-c12 pv-bulletlist">
                            <p className="pv-bulletlist-title">Launch centre notes</p>
                            <ul className="pv-bulletlist-items">
                                {launchCentres
                                    .filter(c => c.note)
                                    .map((c, i) => (
                                        <li key={i}>
                                            <span className="pv-bulletlist-marker" style={{ background: '#D88A2E' }} aria-hidden />
                                            <span className="pv-bulletlist-label">
                                                <strong style={{ color: 'var(--navy)' }}>{c.name}</strong>
                                                <span style={{ marginLeft: 8, fontWeight: 500, color: 'var(--ink-dim)' }}>
                                                    · {c.note}
                                                </span>
                                            </span>
                                        </li>
                                    ))}
                            </ul>
                            <p className="pv-bulletlist-source">National agency rosters</p>
                        </div>
                    </div>
                )}
            </motion.div>
            {overlay && (
                <InfraMapOverlay
                    iso3={iso3}
                    title={overlay.title}
                    pins={overlay.pins}
                    source={overlay.source}
                    onClose={() => setOverlay(null)}
                />
            )}
        </>
    );
}

/* ── Industry · EO relevance ──────────────────────────────────── */
export interface EoRelevanceData {
    primary_use_case?: string;
    recurrent_hazards?: string[];
    consumed_services?: string[];
    note?: string;
    confidence?: string;
    source?: { title?: string; publisher?: string; url?: string };
}

export function EoRelevanceLayoutV2({ eo }: { eo?: EoRelevanceData }) {
    if (!eo) {
        return (
            <motion.div className="pv-rows" {...LAYOUT}>
                <div className="pv-row">
                    <p className="pv-c12 pv-empty">No Earth-observation relevance data on record.</p>
                </div>
            </motion.div>
        );
    }
    const hazards = eo.recurrent_hazards ?? [];
    const services = eo.consumed_services ?? [];
    const sourceObj: { label: string; url: string } | string = eo.source?.url
        ? { label: eo.source.publisher ?? eo.source.title ?? 'EO source', url: eo.source.url }
        : (eo.source?.publisher ?? 'UN-SPIDER + Copernicus + national agencies');

    return (
        <motion.div className="pv-rows" {...LAYOUT}>
            {/* Row 1 · primary use case as a wide FactCard */}
            {eo.primary_use_case && (
                <div className="pv-row">
                    <FactCard
                        col={8}
                        eyebrow="Primary EO use case"
                        value={<span style={{ fontSize: 20, lineHeight: 1.3 }}>{eo.primary_use_case}</span>}
                        caption="National Earth-observation priority as recorded by UN-SPIDER and partner agencies"
                        source={sourceObj}
                    />
                    <FactCard
                        col={2}
                        eyebrow="Hazards"
                        value={hazards.length}
                        unit={hazards.length === 1 ? 'class' : 'classes'}
                        caption="Recurrent national hazards"
                    />
                    <FactCard
                        col={2}
                        eyebrow="Services"
                        value={services.length}
                        unit={services.length === 1 ? 'feed' : 'feeds'}
                        caption="EO services consumed"
                    />
                </div>
            )}

            {/* Row 2 · hazards + services side by side as bulletlists */}
            {(hazards.length > 0 || services.length > 0) && (
                <div className="pv-row">
                    {hazards.length > 0 && (
                        <div className="pv-bulletlist pv-c6">
                            <p className="pv-bulletlist-title">Recurrent hazards</p>
                            <ul className="pv-bulletlist-items">
                                {hazards.map((h, i) => (
                                    <li key={i}>
                                        <span className="pv-bulletlist-marker" style={{ background: '#C2502E' }} aria-hidden />
                                        <span className="pv-bulletlist-label">{h}</span>
                                    </li>
                                ))}
                            </ul>
                            <p className="pv-bulletlist-source">UN-SPIDER + national disaster registries</p>
                        </div>
                    )}
                    {services.length > 0 && (
                        <div className={`pv-bulletlist pv-c${hazards.length > 0 ? 6 : 12}${hazards.length > 0 ? ' pv-divide-l' : ''}`}>
                            <p className="pv-bulletlist-title">Consumed EO services</p>
                            <ul className="pv-bulletlist-items">
                                {services.map((s, i) => (
                                    <li key={i}>
                                        <span className="pv-bulletlist-marker" style={{ background: '#1E7A43' }} aria-hidden />
                                        <span className="pv-bulletlist-label">{s}</span>
                                    </li>
                                ))}
                            </ul>
                            <p className="pv-bulletlist-source">Copernicus + agency open-data portals</p>
                        </div>
                    )}
                </div>
            )}

            {/* Row 3 · editorial note */}
            {eo.note && (
                <div className="pv-row">
                    <NoteCard
                        col={12}
                        eyebrow="Operational note"
                        body={eo.note}
                        source={sourceObj}
                        accent="emerald"
                    />
                </div>
            )}
        </motion.div>
    );
}

/* ── MiniMap · country outline + pins from launch_centres +
 *   ground_stations. The country outline comes from the GeoJSON
 *   the workspace already loads (useCountries); we project to a
 *   Mercator fit to the country's bounding box so the outline
 *   fills the available width. Pins are color-coded by kind. */
function MiniMap({
    iso3,
    pins,
}: {
    iso3: string;
    pins: Array<{ lat: number; lng: number; label: string; kind: 'launch' | 'station' }>;
}) {
    const countries = useCountries();
    const feature = useMemo(
        () => countries.find(f => iso3of(f.properties) === iso3) ?? null,
        [countries, iso3],
    );

    const w = 540;
    const h = 240;

    const path = useMemo(() => {
        if (!feature) return null;
        try {
            /* Fit the projection to the country geometry · padded so
             * pins near the edge don't clip the SVG. */
            const proj = geoMercator().fitExtent([[8, 8], [w - 8, h - 8]], feature as never);
            const pathFn = geoPath(proj);
            return { d: pathFn(feature as never), proj };
        } catch {
            return null;
        }
    }, [feature, w, h]);

    if (!path || !path.d) {
        return (
            <div className="pv-card">
                <p className="pv-label">Infrastructure map</p>
                <p className="pv-empty">Country outline not available for this iso3.</p>
            </div>
        );
    }

    /* Centroid for the empty-pins fallback message. */
    const centroid = feature ? geoCentroid(feature as never) : null;
    void centroid;

    const projectedPins = pins
        .map(p => {
            const xy = path.proj([p.lng, p.lat]);
            if (!xy) return null;
            return { ...p, x: xy[0], y: xy[1] };
        })
        .filter((p): p is NonNullable<typeof p> => p !== null);

    return (
        <div className="pv-card pv-minimap">
            <p className="pv-label">Infrastructure on national territory</p>
            <svg
                width="100%"
                height={h}
                viewBox={`0 0 ${w} ${h}`}
                role="img"
                aria-label={`${iso3} · launch centres and ground stations`}
                className="pv-minimap-svg"
            >
                <defs>
                    <linearGradient id="pv-mm-fill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="rgba(124,92,230,0.10)" />
                        <stop offset="100%" stopColor="rgba(124,92,230,0.03)" />
                    </linearGradient>
                </defs>
                <path
                    d={path.d}
                    fill="url(#pv-mm-fill)"
                    stroke="rgba(38,28,74,0.35)"
                    strokeWidth={1}
                    strokeLinejoin="round"
                />
                {projectedPins.map((p, i) => (
                    <g key={i} aria-label={`${p.kind} · ${p.label}`}>
                        {/* Soft halo · slightly larger than the dot for visibility */}
                        <circle
                            cx={p.x}
                            cy={p.y}
                            r={p.kind === 'launch' ? 7 : 4.5}
                            fill={p.kind === 'launch' ? 'rgba(216,138,46,0.18)' : 'rgba(124,92,230,0.18)'}
                        />
                        <circle
                            cx={p.x}
                            cy={p.y}
                            r={p.kind === 'launch' ? 3.2 : 2.4}
                            fill={p.kind === 'launch' ? '#D88A2E' : '#7C5CE6'}
                            stroke="#FFFFFF"
                            strokeWidth={0.9}
                        />
                    </g>
                ))}
            </svg>
            <div className="pv-minimap-legend">
                <span>
                    <i style={{ background: '#D88A2E' }} aria-hidden />
                    Launch centres · {projectedPins.filter(p => p.kind === 'launch').length}
                </span>
                <span>
                    <i style={{ background: '#7C5CE6' }} aria-hidden />
                    Ground stations · {projectedPins.filter(p => p.kind === 'station').length}
                </span>
            </div>
            <p className="pv-source">
                Coordinates: dossier launch_centres + curated ground stations + SatNOGS · projection Mercator, country outline Natural Earth
            </p>
        </div>
    );
}

/* Legacy `TrajectoryLayoutV2(points)` sparkline removed · the v3
   layout above (defined further up in this file) is now the only
   exported variant. It consumes the real World-Bank temporal
   series via `getRealTemporalHistory(iso3)` and pairs FactCards
   for each metric with the recharts line chart passed in as
   children. */
