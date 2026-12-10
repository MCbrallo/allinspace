'use client';

import type { ReactNode, CSSProperties } from 'react';
import type { SpaceCountryProfile, SourceRef } from '@/lib/spaceEnvironmentTypes';

/**
 * Shared building blocks for the Full Programme Dossier · a compact,
 * professional card and chart system tuned to fit each section on one
 * screen, with proper axes and click interactions.
 */

export const C = {
    ink: '#211F33', dim: '#5E5B74', faint: '#9794A8',
    line: '#E6E4EF', accent: '#7C5CE6', accentSoft: 'rgba(124,92,230,0.30)',
    navy: '#1A1830', panel: '#FFFFFF', soft: '#F7F6FB', track: '#ECEAF4',
};

export const sectionWrap: CSSProperties = {
    padding: '12px 0 4px',
    display: 'flex', flexDirection: 'column', gap: 8,
    fontFamily: 'Inter, sans-serif',
};

const labelStyle: CSSProperties = {
    fontSize: 8.5, fontWeight: 700, letterSpacing: '0.14em',
    textTransform: 'uppercase', color: C.faint,
};

/** White card with a small uppercase label and an optional right slot. */
export function Card({ label, right, children, pad = 12 }: {
    label: string; right?: ReactNode; children: ReactNode; pad?: number;
}) {
    return (
        <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 11, padding: `${pad}px ${pad + 1}px` }}>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={labelStyle}>{label}</span>
                {right}
            </div>
            {children}
        </div>
    );
}

/** Compact key-metric tile. */
export function StatTile({ label, value, sub, accent }: {
    label: string; value: string; sub?: string; accent?: boolean;
}) {
    return (
        <div style={{
            flex: 1, minWidth: 0,
            background: accent ? 'rgba(124,92,230,0.07)' : C.panel,
            border: `1px solid ${accent ? 'rgba(124,92,230,0.22)' : C.line}`,
            borderRadius: 10, padding: '9px 12px',
        }}>
            <div style={{ fontSize: 18, fontWeight: 700, color: C.ink, lineHeight: 1.1, fontVariantNumeric: 'tabular-nums' }}>{value}</div>
            <div style={{ ...labelStyle, marginTop: 3 }}>{label}</div>
            {sub && <div style={{ fontSize: 9.5, color: C.faint, marginTop: 2, lineHeight: 1.3 }}>{sub}</div>}
        </div>
    );
}

export interface BarRow { label: string; value: number; display?: string; color?: string; }

/**
 * Horizontal bar list. With `share`, bars are scaled to the sum of all
 * rows (so they read as a share of the whole, and the largest is never
 * a full bar); otherwise they scale to the largest value.
 */
export function BarList({ rows, color = C.accent, share }: { rows: BarRow[]; color?: string; share?: boolean }) {
    const sum = rows.reduce((a, r) => a + r.value, 0);
    const denom = share ? Math.max(1, sum) : Math.max(1, ...rows.map(r => r.value));
    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {rows.map(r => {
                const pct = sum > 0 ? Math.round((r.value / sum) * 100) : 0;
                return (
                    <div key={r.label} style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                        <span style={{ width: 124, flexShrink: 0, fontSize: 10.5, color: C.dim, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.label}</span>
                        <span style={{ flex: 1, height: 7, background: C.track, borderRadius: 4, overflow: 'hidden' }}>
                            <span style={{ display: 'block', height: '100%', width: `${Math.max(2, (r.value / denom) * 100)}%`, background: r.color || color, borderRadius: 4 }} />
                        </span>
                        {share && (
                            <span style={{ width: 30, flexShrink: 0, textAlign: 'right', fontSize: 9.5, color: C.faint, fontVariantNumeric: 'tabular-nums' }}>{pct}%</span>
                        )}
                        <span style={{ width: 56, flexShrink: 0, textAlign: 'right', fontSize: 11, fontWeight: 700, color: C.ink, fontVariantNumeric: 'tabular-nums' }}>
                            {r.display ?? r.value.toLocaleString()}
                        </span>
                    </div>
                );
            })}
        </div>
    );
}

/** A donut chart with a legend · for compositions where one slice dominates. */
export function Donut({ segments, height = 132 }: {
    segments: { label: string; value: number; color: string }[];
    height?: number;
}) {
    const total = segments.reduce((a, s) => a + s.value, 0);
    const cx = 66, cy = 66, rO = 56, rI = 35;
    let a = -Math.PI / 2;
    const arcs = segments.filter(s => s.value > 0).map(s => {
        const frac = total > 0 ? s.value / total : 0;
        const a1 = a, a2 = a + frac * Math.PI * 2;
        a = a2;
        const pt = (r: number, ang: number) => [cx + r * Math.cos(ang), cy + r * Math.sin(ang)];
        const large = a2 - a1 > Math.PI ? 1 : 0;
        const [x1, y1] = pt(rO, a1), [x2, y2] = pt(rO, a2 - 0.001);
        const [x3, y3] = pt(rI, a2 - 0.001), [x4, y4] = pt(rI, a1);
        return { s, d: `M${x1} ${y1}A${rO} ${rO} 0 ${large} 1 ${x2} ${y2}L${x3} ${y3}A${rI} ${rI} 0 ${large} 0 ${x4} ${y4}Z` };
    });
    return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, height, fontFamily: 'Inter, sans-serif' }}>
            <svg width={height} height={height} viewBox="0 0 132 132" style={{ flexShrink: 0 }}>
                {arcs.map(({ s, d }) => <path key={s.label} d={d} fill={s.color} />)}
                <text x={cx} y={cy - 2} textAnchor="middle" fontSize="20" fontWeight="700" fill={C.ink}>{total.toLocaleString()}</text>
                <text x={cx} y={cy + 13} textAnchor="middle" fontSize="8" letterSpacing="0.1em" fill={C.faint}>TOTAL</text>
            </svg>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
                {segments.map(s => {
                    const pct = total > 0 ? Math.round((s.value / total) * 100) : 0;
                    return (
                        <div key={s.label} style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                            <span style={{ width: 9, height: 9, borderRadius: 3, background: s.color, flexShrink: 0 }} />
                            <span style={{ flex: 1, fontSize: 11, color: C.dim, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.label}</span>
                            <span style={{ fontSize: 11, fontWeight: 700, color: C.ink, fontVariantNumeric: 'tabular-nums' }}>{s.value.toLocaleString()}</span>
                            <span style={{ width: 32, textAlign: 'right', fontSize: 9.5, color: C.faint, fontVariantNumeric: 'tabular-nums' }}>{pct}%</span>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

function niceMax(v: number): number {
    if (v <= 0) return 1;
    const exp = Math.floor(Math.log10(v));
    const base = Math.pow(10, exp);
    const n = v / base;
    const nice = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
    return nice * base;
}

export interface ChartPoint { label: string; value: number; display: string; }

/**
 * A proper bar chart · gridded Y axis, labelled X axis, and clickable
 * bars. The selected bar is highlighted and its value floats above it.
 */
export function BarChart({ data, height = 156, axisFmt, selected, onSelect }: {
    data: ChartPoint[];
    height?: number;
    axisFmt: (v: number) => string;
    selected: number;
    onSelect: (i: number) => void;
}) {
    const max = niceMax(Math.max(1, ...data.map(d => d.value)));
    const ticks = [0, 0.25, 0.5, 0.75, 1].map(f => f * max);
    const AXIS_W = 42, BASE_H = 17, plotH = height - BASE_H - 8;

    return (
        <div style={{ position: 'relative', height, fontFamily: 'Inter, sans-serif' }}>
            {/* gridlines + Y ticks */}
            {ticks.map((t, i) => {
                const y = 8 + plotH * (1 - t / max);
                return (
                    <div key={i} style={{ position: 'absolute', left: 0, right: 4, top: y }}>
                        <span style={{ position: 'absolute', left: 0, top: -6, width: AXIS_W - 8, textAlign: 'right', fontSize: 8.5, color: C.faint, fontVariantNumeric: 'tabular-nums' }}>
                            {axisFmt(t)}
                        </span>
                        <div style={{ position: 'absolute', left: AXIS_W, right: 0, borderTop: `1px solid ${i === 0 ? C.line : '#F0EFF5'}` }} />
                    </div>
                );
            })}
            {/* bars */}
            <div style={{ position: 'absolute', left: AXIS_W, right: 4, top: 8, height: plotH, display: 'flex', alignItems: 'flex-end', gap: 4 }}>
                {data.map((d, i) => {
                    const on = i === selected;
                    return (
                        <button
                            key={d.label}
                            onClick={() => onSelect(i)}
                            title={`${d.label} · ${d.display}`}
                            style={{
                                flex: 1, minWidth: 0, height: '100%', padding: 0, border: 0,
                                background: 'transparent', cursor: 'pointer',
                                display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'center',
                            }}
                        >
                            {on && (
                                <span style={{ fontSize: 9, fontWeight: 700, color: C.accent, marginBottom: 2, whiteSpace: 'nowrap' }}>{d.display}</span>
                            )}
                            <span style={{
                                width: '100%', maxWidth: 46,
                                height: `${Math.max(2, (d.value / max) * 100)}%`,
                                background: on ? C.accent : C.accentSoft,
                                borderRadius: '3px 3px 0 0',
                                transition: 'background 140ms ease',
                            }} />
                        </button>
                    );
                })}
            </div>
            {/* X labels */}
            <div style={{ position: 'absolute', left: AXIS_W, right: 4, bottom: 0, height: BASE_H, display: 'flex', gap: 4, alignItems: 'center' }}>
                {data.map((d, i) => (
                    <span key={d.label} style={{ flex: 1, textAlign: 'center', fontSize: 8.5, fontWeight: i === selected ? 700 : 500, color: i === selected ? C.ink : C.faint }}>
                        {d.label}
                    </span>
                ))}
            </div>
        </div>
    );
}

/** Thin stacked bar · for sector splits. */
export function StackBar({ parts }: { parts: { label: string; pct: number; color: string }[] }) {
    const shown = parts.filter(p => p.pct > 0);
    return (
        <div>
            <div style={{ display: 'flex', height: 11, borderRadius: 6, overflow: 'hidden', background: C.track }}>
                {shown.map(p => <div key={p.label} style={{ width: `${p.pct}%`, background: p.color }} />)}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '3px 14px', marginTop: 7 }}>
                {shown.map(p => (
                    <span key={p.label} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 10.5, color: C.dim }}>
                        <span style={{ width: 8, height: 8, borderRadius: 2, background: p.color }} />
                        {p.label} <b style={{ color: C.ink, fontWeight: 700 }}>{p.pct}%</b>
                    </span>
                ))}
            </div>
        </div>
    );
}

export interface Cite { name: string; url?: string; }

export interface DossierSource { name: string; url?: string; tier: number; vintage?: string; }
export interface SourceGroup { label: string; items: DossierSource[]; }

function dedupeSources(items: DossierSource[]): DossierSource[] {
    const seen = new Set<string>();
    return items.filter(s => {
        const k = s.url || s.name;
        if (!s.name || seen.has(k)) return false;
        seen.add(k);
        return true;
    });
}

/**
 * The single source of truth for a dossier's cited sources · used by both
 * the Overview metric and the Sources tab so their counts always agree.
 */
export function collectSources(profile: SpaceCountryProfile): { all: DossierSource[]; groups: SourceGroup[] } {
    const ref = (s: SourceRef): DossierSource => ({ name: s.name, url: s.url, tier: s.tier, vintage: s.vintage });
    const eco = profile.economy;
    const oa = profile.orbital_assets;

    const groups: SourceGroup[] = [
        {
            label: 'Economy & budget', items: dedupeSources([
                ...eco.annual_budget_usd_meta.sources.map(ref),
                ...eco.sector_breakdown_meta.sources.map(ref),
                ...eco.human_capital_meta.sources.map(ref),
                ...eco.budget_series
                    .filter(b => b.detail?.source_url)
                    .map(b => ({ name: b.detail!.source_name, url: b.detail!.source_url, tier: 1 })),
            ]),
        },
        { label: 'Orbital assets', items: dedupeSources([...oa.total_active_meta.sources.map(ref), ...oa.registered_meta.sources.map(ref)]) },
        { label: 'Launch record', items: dedupeSources(profile.launch.annual_series_meta.sources.map(ref)) },
        { label: 'Agencies', items: dedupeSources(profile.identity.agencies.map(a => ({ name: `${a.acronym} · ${a.name} (official site)`, url: a.website, tier: 1 }))) },
        {
            label: 'International cooperation', items: dedupeSources(
                (profile.international_programs?.flagship_contributions ?? []).map(c => ({ name: `${c.program} · ${c.role}`, url: c.source_url, tier: 1 })),
            ),
        },
    ].filter(g => g.items.length > 0);

    const all = dedupeSources(groups.flatMap(g => g.items));
    return { all, groups };
}

/** A cited-sources footer · every claim traceable to a linked source. */
export function SourceLinks({ items }: { items: Cite[] }) {
    const seen = new Set<string>();
    const uniq = items.filter(s => s?.name && !seen.has(s.name) && seen.add(s.name));
    if (uniq.length === 0) return null;
    return (
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '4px 8px', padding: '2px 3px', fontFamily: 'Inter, sans-serif' }}>
            <span style={{ ...labelStyle, fontSize: 8 }}>Sources</span>
            {uniq.map((s, i) => (
                s.url ? (
                    <a key={i} href={s.url} target="_blank" rel="noopener noreferrer"
                        style={{ fontSize: 9.5, color: C.accent, textDecoration: 'none', borderBottom: `1px solid ${C.accentSoft}` }}>
                        {s.name} ↗
                    </a>
                ) : (
                    <span key={i} style={{ fontSize: 9.5, color: C.faint }}>{s.name}</span>
                )
            ))}
        </div>
    );
}
