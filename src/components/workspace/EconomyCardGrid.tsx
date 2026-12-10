'use client';

import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
    IntelCard,
    DetailOverlay,
    FactCard,
    NoteCard,
    ComparisonBar,
} from './profile-viz';
import { budgetFor, TIER_LABEL, TIER_COLOR, fmtBudget } from '@/lib/budgetData';
import { getSpaceProfile } from '@/lib/spaceEnvironmentData';
import {
    AreaChart, Area, LineChart, Line,
    XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';

/**
 * Economy tab · v4 card grid.
 *
 * 4 IntelCards on a 2×2 grid · each card carries one angle of the
 * national space economy. Drill-downs render the rich detail
 * (line items, stacked area chart, trajectory line chart, GDP
 * comparison bars).
 *
 *   1. Annual budget   (amber)  → line items breakdown
 *   2. Sector split    (emerald) → stacked area chart 10y
 *   3. Trajectory      (violet) → line chart 10y + CAGR
 *   4. GDP share       (sky)    → comparison vs region/world
 *
 * Cards without data render disabled with the same anatomy so the
 * grid stays full across countries.
 */

const TRAJECTORY_COLOURS = {
    civil:      '#A9833C',
    defense:    '#7A1A18',
    commercial: '#1E7A43',
};

function fmtBudgetCompact(n: number): string {
    if (n >= 1e9) return `$${(n / 1e9).toFixed(n >= 1e10 ? 0 : 1)} B`;
    if (n >= 1e6) return `$${(n / 1e6).toFixed(0)} M`;
    if (n >= 1e3) return `$${(n / 1e3).toFixed(0)} K`;
    return `$${n}`;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export interface EconomyCardGridProps {
    d: any;
    iso3: string;
    name: string;
    region?: string;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

type CardKind = 'budget' | 'sector' | 'trajectory' | 'gdp';

export function EconomyCardGrid({ d, iso3, name, region }: EconomyCardGridProps) {
    const [openCard, setOpenCard] = useState<CardKind | null>(null);
    void name; void region;

    /* Data ──────────────────────────────────────────────────── */
    const budget = useMemo(() => budgetFor(iso3), [iso3]);
    const profile = useMemo(() => getSpaceProfile(iso3), [iso3]);
    const series = profile?.economy.budget_series ?? [];
    const sorted = useMemo(() => [...series].sort((a, b) => a.year - b.year), [series]);
    const hasSeries = sorted.length >= 2;
    const gdpPerCapita = d.gdp_per_capita as number | undefined;
    const gdpBlankReason = (d as { gdp_per_capita_blank_reason?: string }).gdp_per_capita_blank_reason;

    /* Latest year facts when series exists */
    const last = hasSeries ? sorted[sorted.length - 1] : null;
    const first = hasSeries ? sorted[0] : null;
    const cagr = hasSeries && first && last && first.usd > 0
        ? (Math.pow(last.usd / first.usd, 1 / (last.year - first.year)) - 1) * 100
        : null;

    /* Sector split derivation · prefer latest budget_series entry,
     * else fall back to profile.economy.sector_breakdown snapshot. */
    const splitSnapshot = last?.sector_split ?? profile?.economy.sector_breakdown ?? null;
    const dominantSplit = splitSnapshot ? (() => {
        const pairs: Array<['Civil' | 'Defense' | 'Commercial', number]> = [
            ['Civil',      splitSnapshot.civil_pct ?? 0],
            ['Defense',    splitSnapshot.defense_pct ?? 0],
            ['Commercial', splitSnapshot.commercial_pct ?? 0],
        ];
        pairs.sort((a, b) => b[1] - a[1]);
        return pairs[0];
    })() : null;

    /* A percentage nobody has published is not zero.
     *
     * The three sector cards read `?? 0` and printed a hard figure for
     * every null. The United Arab Emirates record carries defense_pct
     * null with the note "Defense spending is not separately disclosed",
     * and the dossier answered that with "Defense · 0%". China's split
     * is marked opaque with all three values null, and the dossier
     * published civil, defense and commercial as 0% each. Both are
     * invented numbers, and the second contradicts everything else the
     * China dossier says. */
    const splitMeta = profile?.economy.sector_breakdown_meta;
    const splitOpaque =
        (splitSnapshot as { split_visibility?: string } | null)?.split_visibility === 'opaque';

    /* Attribution followed the same pattern · all three cards named
     * "DoD / Space Force / NRO", the United States defence establishment,
     * on every country that reaches this panel. The real source sits in
     * the series entry or in sector_breakdown_meta and is used now. */
    const splitSrc: string | { label: string; url: string } =
        last?.detail?.source_url
            ? { label: last.detail.source_name ?? 'National appropriations', url: last.detail.source_url }
            : splitMeta?.sources?.[0]?.url
                ? { label: splitMeta.sources[0].name, url: splitMeta.sources[0].url }
                : splitMeta?.sources?.[0]?.name
                    ?? 'Source not recorded';

    /* Empty-state shortcut when no budget at all. */
    if (!budget && !hasSeries) {
        return (
            <motion.div className="pv-cardgrid pv-cardgrid-2x2"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.28 }}>
                <IntelCard accent="amber" eyebrow="Annual budget" value="—"
                    caption="No published space budget on record for this country" disabled onClick={() => {}} />
                <IntelCard accent="emerald" eyebrow="Sector split" value="—"
                    caption="Sector breakdown unavailable without a budget reference" disabled onClick={() => {}} />
                <IntelCard accent="violet" eyebrow="Trajectory" value="—"
                    caption="Time-series available for 10 leading space economies" disabled onClick={() => {}} />
                {/* GDP share · honest empty state. The earlier version showed
                  * GDP-per-capita (a single $) here, which read as if it were a
                  * space-budget share. With no published budget there is no
                  * share to derive, so we say so plainly. */}
                <IntelCard accent="sky" eyebrow="GDP share" value="—"
                    caption="No space budget on record · no GDP share to derive"
                    disabled onClick={() => {}} />
            </motion.div>
        );
    }

    return (
        <>
            <motion.div className="pv-cardgrid pv-cardgrid-2x2"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.28 }}>

                <IntelCard
                    accent="amber"
                    eyebrow={budget ? `Annual budget · ${budget.year}` : 'Annual budget'}
                    value={budget ? fmtBudget(budget.budgetUsd) : '—'}
                    caption={budget
                        ? `${TIER_LABEL[budget.tier]} · ${budget.agency || 'Agency unrecorded'}`
                        : 'No published budget on record'}
                    disabled={!budget}
                    onClick={() => setOpenCard('budget')}
                />
                <IntelCard
                    accent="emerald"
                    eyebrow="Sector split"
                    value={dominantSplit ? dominantSplit[0] : '—'}
                    caption={dominantSplit
                        ? `${dominantSplit[1].toFixed(0)}% of government space spending`
                        : 'Civil / defense / commercial split unavailable'}
                    disabled={!dominantSplit}
                    onClick={() => setOpenCard('sector')}
                />
                <IntelCard
                    accent="violet"
                    eyebrow="Trajectory"
                    value={cagr != null
                        ? `${cagr >= 0 ? '+' : ''}${cagr.toFixed(1)}%`
                        : '—'}
                    unit={cagr != null ? 'CAGR' : undefined}
                    caption={hasSeries && first && last
                        ? `${first.year}–${last.year} compound annual growth`
                        : 'Series available for 10 leading space economies'}
                    disabled={!hasSeries}
                    onClick={() => setOpenCard('trajectory')}
                />
                <IntelCard
                    accent="sky"
                    eyebrow="GDP share"
                    value={budget && budget.pctGdp > 0
                        ? `${budget.pctGdp.toFixed(budget.pctGdp < 0.1 ? 3 : 2)}%`
                        : '—'}
                    /* "gross domestic product" was the fallback when no per
                       capita figure existed, which reads as a stylistic
                       choice rather than an absence. Seven dossiers have no
                       figure and each was checked against the World Bank API
: five are not World Bank economies and
                       two have the series with no observation ever. The card
                       now says so where the number would have been. */
                    caption={budget && budget.pctGdp > 0
                        ? (gdpPerCapita
                            ? `Of national GDP · ${fmtBudget(gdpPerCapita)} per capita`
                            : (gdpBlankReason
                                ? 'Of national GDP · no per capita figure is published'
                                : 'Of national GDP'))
                        : 'OECD GBARD does not derive a GDP share'}
                    title={!gdpPerCapita && gdpBlankReason ? gdpBlankReason : undefined}
                    disabled={!budget || budget.pctGdp <= 0}
                    onClick={() => setOpenCard('gdp')}
                />
            </motion.div>

            {/* ── Drill-down overlays ─────────────────────────── */}

            {openCard === 'budget' && budget && (
                <DetailOverlay
                    iso3={iso3}
                    eyebrow="Economy · annual appropriation"
                    title={`Annual space budget · ${budget.year}`}
                    width="wide"
                    onClose={() => setOpenCard(null)}
                    source={{ label: budget.source.label, url: budget.source.url }}
                >
                    <BudgetDetail budget={budget} last={last} />
                </DetailOverlay>
            )}

            {openCard === 'sector' && dominantSplit && (
                <DetailOverlay
                    iso3={iso3}
                    eyebrow="Economy · sector composition"
                    title="Civil / defense / commercial composition"
                    width="wide"
                    onClose={() => setOpenCard(null)}
                    source={hasSeries && last?.detail?.source_url
                        ? { label: last.detail.source_name ?? 'Appropriations + Space Foundation', url: last.detail.source_url }
                        : 'Space Foundation + national appropriations'}
                >
                    <SectorSplitDetail
                        sorted={sorted}
                        splitSnapshot={splitSnapshot}
                        hasSeries={hasSeries}
                        splitSrc={splitSrc}
                        splitOpaque={splitOpaque}
                        splitNotes={splitMeta?.notes}
                    />
                </DetailOverlay>
            )}

            {openCard === 'trajectory' && hasSeries && first && last && (
                <DetailOverlay
                    iso3={iso3}
                    eyebrow="Economy · 10-year trajectory"
                    title={`Annual space budget · ${first.year} to ${last.year}`}
                    width="wide"
                    onClose={() => setOpenCard(null)}
                    source={last.detail?.source_url
                        ? { label: last.detail.source_name ?? 'Space Foundation', url: last.detail.source_url }
                        : 'Space Foundation + appropriations'}
                >
                    <TrajectoryDetail sorted={sorted} first={first} last={last} cagr={cagr} />
                </DetailOverlay>
            )}

            {openCard === 'gdp' && budget && budget.pctGdp > 0 && (
                <DetailOverlay
                    iso3={iso3}
                    eyebrow="Economy · GDP context"
                    title="Space budget as a share of national GDP"
                    width="medium"
                    onClose={() => setOpenCard(null)}
                    source={{ label: `${budget.source.label} ÷ World Bank GDP`, url: budget.source.url }}
                >
                    <GdpShareDetail budget={budget} gdpPerCapita={gdpPerCapita} />
                </DetailOverlay>
            )}
        </>
    );
}

/* ─────────────────────────────────────────────────────────────────
   Drill-down body components
   ───────────────────────────────────────────────────────────────── */

/* eslint-disable @typescript-eslint/no-explicit-any */
function BudgetDetail({ budget, last }: { budget: any; last: any }) {
    const tierColor = TIER_COLOR[budget.tier as keyof typeof TIER_COLOR] ?? '#7C5CE6';
    const lineItems = last?.detail?.line_items ?? [];
    const maxItemAmount = lineItems.length > 0
        ? Math.max(...lineItems.map((li: any) => li.amount_usd))
        : 1;
    const palette = ['#1F3A6B', '#A9833C', '#7A1A18', '#1E7A43', '#7C5CE6', '#C2502E'];

    return (
        <div className="pv-rows">
            <div className="pv-row">
                <FactCard col={3} eyebrow="Total" value={fmtBudget(budget.budgetUsd)}
                    caption={`${budget.year} budget · published`} />
                <FactCard col={3} eyebrow="Spender tier"
                    value={<span style={{ color: tierColor }}>{TIER_LABEL[budget.tier as keyof typeof TIER_LABEL]}</span>}
                    caption={`Confidence · ${budget.confidence}`} />
                <FactCard col={3} eyebrow="GDP share"
                    value={budget.pctGdp > 0 ? `${budget.pctGdp.toFixed(budget.pctGdp < 0.1 ? 3 : 2)}%` : '—'}
                    caption={budget.pctGdp > 0 ? 'Of national GDP' : 'OECD does not derive'} />
                <FactCard col={3} eyebrow="Trend"
                    value={budget.trend ? budget.trend.charAt(0).toUpperCase() + budget.trend.slice(1) : '—'}
                    caption="Year-over-year direction" />
            </div>

            {lineItems.length > 0 && (
                <div className="pv-row">
                    <div className="pv-c12">
                        <p className="pv-bulletlist-title">{last.year} agency allocation</p>
                        <div className="pv-agencybar-list">
                            {lineItems.map((li: any, i: number) => (
                                <div key={li.category} className="pv-agencybar-row">
                                    <span className="pv-agencybar-label" title={li.category}>{li.category}</span>
                                    <div className="pv-agencybar-track">
                                        <div className="pv-agencybar-fill"
                                            style={{ width: `${(li.amount_usd / maxItemAmount) * 100}%`,
                                                background: palette[i % palette.length] }} />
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
                    </div>
                </div>
            )}

            {budget.note && (
                <div className="pv-row">
                    <NoteCard col={12} eyebrow="Budget note" body={budget.note}
                        source={{ label: budget.source.label, url: budget.source.url }} accent="emerald" />
                </div>
            )}
        </div>
    );
}

function SectorSplitDetail({ sorted, splitSnapshot, hasSeries, splitSrc, splitOpaque, splitNotes }: {
    sorted: any[];
    splitSnapshot: { civil_pct?: number | null; defense_pct?: number | null; commercial_pct?: number | null } | null;
    hasSeries: boolean;
    splitSrc: string | { label: string; url: string };
    splitOpaque: boolean;
    splitNotes?: string;
}) {
    const pctText = (v: number | null | undefined) =>
        v == null ? 'Not disclosed' : `${v.toFixed(0)}%`;

    /* Build absolute-USD chart data when budget_series exists. */
    const chartData = sorted.map(b => {
        const ss = b.sector_split ?? { civil_pct: 0, defense_pct: 0, commercial_pct: 0 };
        const total = b.usd;
        return {
            year: b.year,
            civil:      ((ss.civil_pct ?? 0) / 100) * total,
            defense:    ((ss.defense_pct ?? 0) / 100) * total,
            commercial: ((ss.commercial_pct ?? 0) / 100) * total,
        };
    });
    const sectorActive = {
        civil:      chartData.some(d => d.civil > 0),
        defense:    chartData.some(d => d.defense > 0),
        commercial: chartData.some(d => d.commercial > 0),
    };

    return (
        <div className="pv-rows">
            {splitOpaque && (
                <div className="pv-row">
                    <p className="pv-c12 pv-note-source">
                        This country does not publish a civil, defence and commercial breakdown of its
                        space spending. Any share shown below is what the cited source states; the rest
                        is recorded as not disclosed rather than estimated.
                    </p>
                </div>
            )}
            <div className="pv-row">
                <FactCard col={4} eyebrow="Civil" value={pctText(splitSnapshot?.civil_pct)}
                    caption="Civilian space agencies and research"
                    source={splitSrc} />
                <FactCard col={4} eyebrow="Defense" value={pctText(splitSnapshot?.defense_pct)}
                    caption="Military and intelligence space spending"
                    source={splitSrc} />
                <FactCard col={4} eyebrow="Commercial" value={pctText(splitSnapshot?.commercial_pct)}
                    caption="Government subsidy to commercial activity"
                    source={splitSrc} />
            </div>
            {splitNotes && (
                <div className="pv-row">
                    <p className="pv-c12 pv-note-source">{splitNotes}</p>
                </div>
            )}

            {hasSeries && chartData.length >= 2 && (
                <div className="pv-row">
                    <div className="pv-c12">
                        <p className="pv-bulletlist-title">Composition over the decade</p>
                        <div style={{ width: '100%', height: 360, marginTop: 8 }}>
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={chartData} margin={{ top: 6, right: 6, left: -8, bottom: 0 }}>
                                    <defs>
                                        <linearGradient id="pv-eco-civil" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="0%" stopColor={TRAJECTORY_COLOURS.civil} stopOpacity={0.85} />
                                            <stop offset="100%" stopColor={TRAJECTORY_COLOURS.civil} stopOpacity={0.55} />
                                        </linearGradient>
                                        <linearGradient id="pv-eco-defense" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="0%" stopColor={TRAJECTORY_COLOURS.defense} stopOpacity={0.85} />
                                            <stop offset="100%" stopColor={TRAJECTORY_COLOURS.defense} stopOpacity={0.55} />
                                        </linearGradient>
                                        <linearGradient id="pv-eco-commercial" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="0%" stopColor={TRAJECTORY_COLOURS.commercial} stopOpacity={0.85} />
                                            <stop offset="100%" stopColor={TRAJECTORY_COLOURS.commercial} stopOpacity={0.55} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E3E6EC" />
                                    <XAxis dataKey="year" axisLine={false} tickLine={false}
                                        tick={{ fontSize: 10, fill: '#98A0AF' }} dy={6} />
                                    <YAxis axisLine={false} tickLine={false}
                                        tick={{ fontSize: 10, fill: '#98A0AF' }}
                                        tickFormatter={fmtBudgetCompact} width={56} />
                                    <Tooltip contentStyle={{ background: '#fff', border: '1px solid #E3E6EC',
                                        borderRadius: 8, fontSize: 11, padding: '8px 12px' }}
                                        labelStyle={{ color: '#0B1A33', fontWeight: 700, marginBottom: 4 }}
                                        formatter={v => fmtBudgetCompact(Number(v))} />
                                    <Legend iconType="circle" iconSize={8}
                                        wrapperStyle={{ fontSize: 11, paddingTop: 6 }} />
                                    {sectorActive.civil && (
                                        <Area type="monotone" dataKey="civil" name="Civil" stackId="1"
                                            stroke={TRAJECTORY_COLOURS.civil} strokeWidth={1.4}
                                            fill="url(#pv-eco-civil)" />
                                    )}
                                    {sectorActive.defense && (
                                        <Area type="monotone" dataKey="defense" name="Defense" stackId="1"
                                            stroke={TRAJECTORY_COLOURS.defense} strokeWidth={1.4}
                                            fill="url(#pv-eco-defense)" />
                                    )}
                                    {sectorActive.commercial && (
                                        <Area type="monotone" dataKey="commercial" name="Commercial" stackId="1"
                                            stroke={TRAJECTORY_COLOURS.commercial} strokeWidth={1.4}
                                            fill="url(#pv-eco-commercial)" />
                                    )}
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

function TrajectoryDetail({ sorted, first, last, cagr }: {
    sorted: any[]; first: any; last: any; cagr: number | null;
}) {
    const chartData = sorted.map(b => ({ year: b.year, total: b.usd }));

    return (
        <div className="pv-rows">
            <div className="pv-row">
                <FactCard col={3} eyebrow={`First · ${first.year}`} value={fmtBudget(first.usd)}
                    caption="Series start point" />
                <FactCard col={3} eyebrow={`Latest · ${last.year}`} value={fmtBudget(last.usd)}
                    caption="Most recent appropriation" />
                <FactCard col={3} eyebrow="CAGR"
                    value={cagr != null ? `${cagr >= 0 ? '+' : ''}${cagr.toFixed(1)}%` : '—'}
                    caption="Compound annual growth rate" />
                <FactCard col={3} eyebrow="Range"
                    value={`×${(last.usd / first.usd).toFixed(2)}`}
                    caption={`${last.year - first.year + 1} annual points`} />
            </div>

            <div className="pv-row">
                <div className="pv-c12">
                    <p className="pv-bulletlist-title">Total annual budget · {first.year}–{last.year}</p>
                    <div style={{ width: '100%', height: 360, marginTop: 8 }}>
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={chartData} margin={{ top: 6, right: 12, left: -8, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E3E6EC" />
                                <XAxis dataKey="year" axisLine={false} tickLine={false}
                                    tick={{ fontSize: 10, fill: '#98A0AF' }} dy={6} />
                                <YAxis axisLine={false} tickLine={false}
                                    tick={{ fontSize: 10, fill: '#98A0AF' }}
                                    tickFormatter={fmtBudgetCompact} width={56} />
                                <Tooltip contentStyle={{ background: '#fff', border: '1px solid #E3E6EC',
                                    borderRadius: 8, fontSize: 11, padding: '8px 12px' }}
                                    labelStyle={{ color: '#0B1A33', fontWeight: 700, marginBottom: 4 }}
                                    formatter={v => fmtBudgetCompact(Number(v))} />
                                <Line type="monotone" dataKey="total" name="Annual budget"
                                    stroke="#7C5CE6" strokeWidth={2.4} dot={{ r: 3, fill: '#7C5CE6' }}
                                    activeDot={{ r: 5 }} />
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </div>

            {last.detail?.notes && (
                <div className="pv-row">
                    <NoteCard col={12} eyebrow={`${last.year} notes`} body={last.detail.notes}
                        source={last.detail.source_url
                            ? { label: last.detail.source_name ?? 'Source', url: last.detail.source_url }
                            : last.detail.source_name ?? 'Source'}
                        accent="violet" />
                </div>
            )}
        </div>
    );
}

function GdpShareDetail({ budget, gdpPerCapita }: { budget: any; gdpPerCapita?: number }) {
    return (
        <div className="pv-rows">
            <div className="pv-row">
                <FactCard col={4} eyebrow="Space budget" value={fmtBudget(budget.budgetUsd)}
                    caption={`${budget.year} appropriation`} />
                <FactCard col={4} eyebrow="GDP share"
                    value={`${budget.pctGdp.toFixed(budget.pctGdp < 0.1 ? 3 : 2)}%`}
                    caption="Of national gross domestic product"
                    source={{ label: `${budget.source.label} ÷ World Bank GDP`, url: budget.source.url }} />
                <FactCard col={4} eyebrow="GDP per capita"
                    value={gdpPerCapita ? fmtBudget(gdpPerCapita) : '—'}
                    caption={gdpPerCapita ? 'World Bank · current USD' : 'GDP per capita not on record'}
                    source={gdpPerCapita ? 'World Bank Open Data' : undefined} />
            </div>
            <div className="pv-row">
                <ComparisonBar
                    col={12}
                    eyebrow="Space spending intensity · % of GDP"
                    unit="%"
                    country={{ label: 'Country', value: budget.pctGdp }}
                    region={{ label: 'OECD median', value: 0.05 }}
                    world={{ label: 'World leaders', value: 0.26 }}
                    precision={3}
                    source="Space Foundation + OECD GBARD aggregated · context only"
                />
            </div>
        </div>
    );
}
/* eslint-enable @typescript-eslint/no-explicit-any */
