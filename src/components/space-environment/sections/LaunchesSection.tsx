'use client';

import { useState } from 'react';
import type { SpaceCountryProfile } from '@/lib/spaceEnvironmentTypes';
import { C, sectionWrap, Card, StatTile, BarChart, SourceLinks } from '../dossierUI';

interface Props { profile: SpaceCountryProfile; }

const titleCase = (s: string) => String(s || '').replace(/[_-]/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

const OUTCOME: Record<string, { c: string; t: string }> = {
    success: { c: '#1E9E5A', t: 'Success' },
    failure: { c: '#C2502E', t: 'Failure' },
    partial: { c: '#C8902F', t: 'Partial' },
};
const STATUS_COLOR: Record<string, string> = { active: '#1E9E5A', dev: '#C8902F', retired: C.faint, planned: '#C8902F' };

/** Launches · cadence, the per-year manifest, vehicles and sites. */
export default function LaunchesSection({ profile }: Props) {
    const lc = profile.launch;
    const series = lc.annual_series;
    const hasCadence = series.length > 0;
    const [sel, setSel] = useState(Math.max(0, series.length - 1));
    const year = series[sel];

    const chartData = series.map(a => ({
        label: String(a.year), value: a.total, display: `${a.total} launch${a.total === 1 ? '' : 'es'}`,
    }));
    const manifest = year?.manifest ?? [];

    return (
        <div style={sectionWrap}>
            <div style={{ display: 'flex', gap: 8 }}>
                <StatTile label="Launches to date" value={lc.total_historical_launches.toLocaleString()} accent />
                <StatTile label="Success rate" value={lc.success_rate_pct ? `${lc.success_rate_pct}%` : ' · '} />
                <StatTile label="Industrial standing" value={titleCase(lc.industrial_readiness)} />
            </div>

            {hasCadence ? (
                <Card label="Annual launch cadence" right={
                    <span style={{ fontSize: 9, color: C.faint }}>Click a year for its manifest</span>
                }>
                    <BarChart data={chartData} axisFmt={v => String(Math.round(v))} selected={sel} onSelect={setSel} height={138} />
                    <div style={{ marginTop: 10, paddingTop: 9, borderTop: `1px solid ${C.line}` }}>
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 7 }}>
                            <span style={{ fontSize: 13, fontWeight: 700, color: C.ink }}>{year.year}</span>
                            <span style={{ fontSize: 10.5, color: C.dim }}>
                                {year.total} launches · {year.success} success · {year.failure} failure{year.partial ? ` · ${year.partial} partial` : ''}
                            </span>
                        </div>
                        {manifest.length > 0 ? (
                            <div style={{ maxHeight: 210, overflowY: 'auto', border: `1px solid ${C.line}`, borderRadius: 8 }}>
                                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 10.5 }}>
                                    <thead>
                                        <tr style={{ position: 'sticky', top: 0, background: C.soft, zIndex: 1 }}>
                                            {['Date', 'Vehicle', 'Mission', 'Orbit', 'Outcome'].map(h => (
                                                <th key={h} style={{ textAlign: 'left', padding: '6px 9px', fontSize: 8, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: C.faint, borderBottom: `1px solid ${C.line}` }}>{h}</th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {manifest.map((m, i) => {
                                            const o = OUTCOME[m.outcome] || OUTCOME.success;
                                            return (
                                                <tr key={i} style={{ borderBottom: `1px solid #F2F1F7` }}>
                                                    <td style={{ padding: '5px 9px', color: C.dim, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{m.date}</td>
                                                    <td style={{ padding: '5px 9px', color: C.ink, fontWeight: 600, whiteSpace: 'nowrap' }}>{m.vehicle}</td>
                                                    <td style={{ padding: '5px 9px', color: C.ink }}>
                                                        {m.source_url
                                                            ? <a href={m.source_url} target="_blank" rel="noopener noreferrer" style={{ color: C.ink, textDecoration: 'none', borderBottom: `1px solid ${C.line}` }}>{m.mission}</a>
                                                            : m.mission}
                                                        {m.payload && m.payload !== m.mission && <span style={{ color: C.faint }}> · {m.payload}</span>}
                                                    </td>
                                                    <td style={{ padding: '5px 9px', color: C.dim, whiteSpace: 'nowrap' }}>{m.orbit}</td>
                                                    <td style={{ padding: '5px 9px', whiteSpace: 'nowrap' }}>
                                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: o.c, fontWeight: 600 }}>
                                                            <span style={{ width: 6, height: 6, borderRadius: '50%', background: o.c }} />{o.t}
                                                        </span>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <div>
                                <div style={{ display: 'flex', gap: 6, marginBottom: year.notes ? 8 : 0 }}>
                                    {([
                                        ['Successful', year.success, '#1E9E5A'],
                                        ['Failed', year.failure, '#C2502E'],
                                        ['Partial', year.partial, '#C8902F'],
                                    ] as [string, number, string][]).map(([t, n, c]) => (
                                        <div key={t} style={{ flex: 1, padding: '8px 10px', background: C.soft, border: `1px solid ${C.line}`, borderRadius: 8 }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                                                <span style={{ width: 7, height: 7, borderRadius: '50%', background: c }} />
                                                <span style={{ fontSize: 15, fontWeight: 700, color: C.ink }}>{n}</span>
                                            </div>
                                            <div style={{ fontSize: 8.5, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: C.faint, marginTop: 2 }}>{t}</div>
                                        </div>
                                    ))}
                                </div>
                                {year.notes && (
                                    <p style={{ margin: 0, fontSize: 10.5, lineHeight: 1.55, color: C.dim }}>{year.notes}</p>
                                )}
                                <p style={{ margin: '6px 0 0', fontSize: 9.5, color: C.faint, fontStyle: 'italic' }}>
                                    Per-launch manifest for {year.year} pending itemisation · year totals verified against the cited source.
                                </p>
                            </div>
                        )}
                    </div>
                </Card>
            ) : (
                <Card label="Launch capability">
                    <p style={{ margin: 0, fontSize: 12, color: C.dim, lineHeight: 1.55 }}>
                        No sovereign orbital launch capability. Payloads reach orbit through partner launch providers.
                    </p>
                </Card>
            )}

            {(lc.vehicles.length > 0 || lc.sites.length > 0) && (
                <div style={{ display: 'grid', gridTemplateColumns: lc.vehicles.length && lc.sites.length ? '1fr 1fr' : '1fr', gap: 8 }}>
                    {lc.vehicles.length > 0 && (
                        <Card label="Launch vehicles">
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                                {lc.vehicles.map(v => (
                                    <div key={v.name} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px', background: C.soft, border: `1px solid ${C.line}`, borderRadius: 7 }}>
                                        <span style={{ width: 6, height: 6, borderRadius: '50%', background: STATUS_COLOR[v.status] || C.faint, flexShrink: 0 }} />
                                        <span style={{ fontSize: 11.5, fontWeight: 700, color: C.ink }}>{v.name}</span>
                                        <span style={{ fontSize: 9.5, color: C.faint, flex: 1, textAlign: 'right' }}>
                                            {titleCase(v.vehicle_class)} · {v.payload_leo_kg != null ? `${(v.payload_leo_kg / 1000).toFixed(1)} t LEO` : ' · '} · {v.first_flight_year}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </Card>
                    )}
                    {lc.sites.length > 0 && (
                        <Card label="Launch sites">
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                                {lc.sites.map(s => (
                                    <div key={s.name} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px', background: C.soft, border: `1px solid ${C.line}`, borderRadius: 7 }}>
                                        <span style={{ width: 6, height: 6, borderRadius: '50%', background: s.status === 'active' ? '#1E9E5A' : C.faint, flexShrink: 0 }} />
                                        <span style={{ fontSize: 11.5, fontWeight: 700, color: C.ink }}>{s.name}</span>
                                        <span style={{ fontSize: 9.5, color: C.faint, flex: 1, textAlign: 'right' }}>
                                            {s.latitude.toFixed(1)}°, {s.longitude.toFixed(1)}°
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </Card>
                    )}
                </div>
            )}

            <SourceLinks items={lc.annual_series_meta.sources} />
        </div>
    );
}
