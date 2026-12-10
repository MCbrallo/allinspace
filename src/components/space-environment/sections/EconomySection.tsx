'use client';

import { useState } from 'react';
import type { SpaceCountryProfile } from '@/lib/spaceEnvironmentTypes';
import { C, sectionWrap, Card, StatTile, BarList, BarChart, StackBar, SourceLinks } from '../dossierUI';

interface Props { profile: SpaceCountryProfile; }

function usd(v: number): string {
    if (v >= 1e12) return `$${(v / 1e12).toFixed(2)}T`;
    if (v >= 1e9) return `$${(v / 1e9).toFixed(1)}B`;
    if (v >= 1e6) return `$${(v / 1e6).toFixed(0)}M`;
    return `$${v.toLocaleString()}`;
}

/** Economy · budget, its trajectory, and the funding breakdown per year. */
export default function EconomySection({ profile }: Props) {
    const eco = profile.economy;
    const series = eco.budget_series;
    const [sel, setSel] = useState(series.length - 1);
    const year = series[sel];

    const chartData = series.map(e => ({
        label: String(e.year),
        value: e.usd / 1e9,
        display: usd(e.usd),
    }));

    const latestSplit = [...series].reverse().find(e => e.sector_split);
    const split = latestSplit?.sector_split ?? eco.sector_breakdown;
    const parts = [
        { label: 'Civil', pct: split.civil_pct ?? 0, color: C.accent },
        { label: 'Defense', pct: split.defense_pct ?? 0, color: '#2D2A4A' },
        { label: 'Commercial', pct: split.commercial_pct ?? 0, color: '#B3A8E8' },
    ];
    const hasSplit = parts.some(p => p.pct > 0);
    const items = year.detail?.line_items ?? [];

    const sources = [
        ...eco.annual_budget_usd_meta.sources,
        ...eco.sector_breakdown_meta.sources,
        ...eco.human_capital_meta.sources,
    ];

    return (
        <div style={sectionWrap}>
            <div style={{ display: 'flex', gap: 8 }}>
                <StatTile label="Annual space budget" value={usd(eco.annual_budget_usd)} accent />
                <StatTile label="Share of GDP" value={`${eco.budget_pct_gdp}%`} />
                <StatTile label="Sector workforce" value={eco.human_capital.total_workforce ? eco.human_capital.total_workforce.toLocaleString() : ' · '} />
            </div>

            <Card label="Budget trajectory · US$ billions" right={
                <span style={{ fontSize: 9, color: C.faint }}>Click a year for its breakdown</span>
            }>
                <BarChart
                    data={chartData}
                    axisFmt={v => `$${v >= 10 ? v.toFixed(0) : v.toFixed(1)}B`}
                    selected={sel}
                    onSelect={setSel}
                />
                {/* Selected-year breakdown */}
                <div style={{ marginTop: 10, paddingTop: 10, borderTop: `1px solid ${C.line}` }}>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 6 }}>
                        <span style={{ fontSize: 13, fontWeight: 700, color: C.ink }}>{year.year}</span>
                        <span style={{ fontSize: 13, fontWeight: 700, color: C.accent }}>{usd(year.usd)}</span>
                        {year.detail?.source_url && (
                            <a href={year.detail.source_url} target="_blank" rel="noopener noreferrer"
                                style={{ marginLeft: 'auto', fontSize: 9.5, color: C.accent, textDecoration: 'none', borderBottom: `1px solid ${C.accentSoft}` }}>
                                {year.detail.source_name} ↗
                            </a>
                        )}
                    </div>
                    {year.detail?.notes && (
                        <p style={{ margin: '0 0 8px', fontSize: 10.5, lineHeight: 1.5, color: C.dim }}>{year.detail.notes}</p>
                    )}
                    {items.length > 0 ? (
                        <BarList share rows={items.map(it => ({ label: it.category, value: it.amount_usd, display: usd(it.amount_usd) }))} />
                    ) : (
                        <p style={{ margin: 0, fontSize: 10, color: C.faint, fontStyle: 'italic' }}>
                            No itemised official breakdown published for this year.
                        </p>
                    )}
                </div>
            </Card>

            {hasSplit && (
                <Card label={`How the budget splits${latestSplit ? ` · ${latestSplit.year}` : ''}`}>
                    <StackBar parts={parts} />
                </Card>
            )}

            <SourceLinks items={sources} />
        </div>
    );
}
