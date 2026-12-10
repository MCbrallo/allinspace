'use client';

import type { SpaceCountryProfile } from '@/lib/spaceEnvironmentTypes';
import { ExternalLink } from 'lucide-react';
import { C, sectionWrap, Card, StatTile, collectSources } from '../dossierUI';

interface Props { profile: SpaceCountryProfile; }

function fmtBudget(usd: number): string {
    if (usd >= 1e9) return `$${(usd / 1e9).toFixed(1)}B`;
    if (usd >= 1e6) return `$${(usd / 1e6).toFixed(0)}M`;
    return `$${usd.toLocaleString()}`;
}

const MATURITY: Record<string, { bg: string; fg: string }> = {
    superpower: { bg: C.navy, fg: '#FFFFFF' },
    major: { bg: C.accent, fg: '#FFFFFF' },
    emerging: { bg: 'rgba(124,92,230,0.12)', fg: C.accent },
    developing: { bg: 'rgba(124,92,230,0.12)', fg: C.accent },
    established: { bg: 'rgba(124,92,230,0.12)', fg: C.accent },
};

/** Overview · the country intelligence dashboard, read at a glance. */
export default function OverviewSection({ profile }: Props) {
    const id = profile.identity;
    const ec = profile.economy;
    const evColor = id.evidence_completeness_pct >= 80 ? C.accent
        : id.evidence_completeness_pct >= 55 ? '#C8902F' : '#C2502E';
    const mat = MATURITY[id.maturity_tag] || MATURITY.emerging;
    // Counts come from the same aggregation the Sources tab uses, so the
    // figures on both screens always agree.
    const cited = collectSources(profile).all;
    const officialCount = cited.filter(s => s.tier === 1).length;

    return (
        <div style={sectionWrap}>
            {/* Identity strip */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, background: C.panel, border: `1px solid ${C.line}`, borderRadius: 11, padding: '12px 14px' }}>
                <span style={{ width: 50, height: 36, borderRadius: 4, overflow: 'hidden', border: `1px solid ${C.line}`, flexShrink: 0, boxShadow: '0 1px 4px rgba(20,16,40,0.12)' }}>
                    <img src={`https://flagcdn.com/w160/${id.iso_alpha2.toLowerCase()}.png`} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                </span>
                <div style={{ minWidth: 0 }}>
                    <h2 style={{ margin: 0, fontFamily: 'Newsreader, Georgia, serif', fontSize: 19, fontWeight: 600, color: C.ink, lineHeight: 1.15 }}>{id.country_name}</h2>
                    <div style={{ fontSize: 10, color: C.faint, letterSpacing: '0.05em', marginTop: 2 }}>{id.iso_alpha3} · {id.region}</div>
                </div>
                <span style={{ padding: '4px 10px', borderRadius: 999, background: mat.bg, color: mat.fg, fontSize: 9, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                    {id.maturity_tag}
                </span>
                <div style={{ marginLeft: 'auto', width: 190, flexShrink: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                        <span style={{ fontSize: 8.5, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: C.faint }}>Evidence completeness</span>
                        <span style={{ fontSize: 10.5, fontWeight: 700, color: C.ink }}>{id.evidence_completeness_pct}%</span>
                    </div>
                    <div style={{ height: 5, borderRadius: 3, background: C.track, overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${id.evidence_completeness_pct}%`, background: evColor, borderRadius: 3 }} />
                    </div>
                </div>
            </div>

            {/* Key metrics */}
            <div style={{ display: 'flex', gap: 8 }}>
                <StatTile label="Cited sources" value={String(cited.length)} />
                <StatTile label="Official" value={String(officialCount)} />
                <StatTile label="Annual budget" value={fmtBudget(ec.annual_budget_usd)} accent />
                <StatTile label="Workforce" value={ec.human_capital.total_workforce ? ec.human_capital.total_workforce.toLocaleString() : ' · '} />
                <StatTile label="Updated" value={id.last_updated} />
            </div>

            {/* Summary + capabilities */}
            <Card label="Country summary">
                <p style={{ margin: 0, fontFamily: 'Newsreader, Georgia, serif', fontSize: 13, lineHeight: 1.55, color: '#3A3850' }}>{id.summary}</p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 9, paddingTop: 9, borderTop: `1px solid ${C.line}` }}>
                    {id.quick_tags.map(t => (
                        <span key={t} style={{ padding: '3px 8px', borderRadius: 999, background: 'rgba(124,92,230,0.08)', border: '1px solid rgba(124,92,230,0.22)', color: C.accent, fontSize: 9.5, fontWeight: 600 }}>{t}</span>
                    ))}
                </div>
            </Card>

            {/* Governance + cooperation */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <Card label="Space governance">
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {id.agencies.map(a => (
                            <a key={a.acronym} href={a.website} target="_blank" rel="noopener noreferrer"
                                style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 9px', background: C.soft, border: `1px solid ${C.line}`, borderRadius: 8, textDecoration: 'none' }}>
                                <div style={{ minWidth: 0, flex: 1 }}>
                                    <div style={{ fontSize: 12, fontWeight: 700, color: C.ink }}>{a.acronym}</div>
                                    <div style={{ fontSize: 10, color: C.dim, marginTop: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.name}</div>
                                </div>
                                <span style={{ fontSize: 9, color: C.faint }}>Est. {a.founded_year}</span>
                                <span style={{ fontSize: 8.5, fontWeight: 600, color: C.dim, textTransform: 'capitalize', padding: '2px 6px', background: C.track, borderRadius: 4 }}>{a.type.replace('_', ' ')}</span>
                                <ExternalLink size={10} color={C.faint} />
                            </a>
                        ))}
                    </div>
                </Card>
                <Card label="International cooperation">
                    {profile.international_programs ? (
                        <>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 8 }}>
                                {profile.international_programs.memberships.map(m => (
                                    <span key={m} style={{ padding: '3px 8px', borderRadius: 999, background: C.navy, color: '#FFFFFF', fontSize: 9, fontWeight: 600 }}>{m}</span>
                                ))}
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                                {profile.international_programs.flagship_contributions.slice(0, 3).map(c => (
                                    <a key={c.program} href={c.source_url} target="_blank" rel="noopener noreferrer"
                                        style={{ display: 'block', padding: '6px 9px', background: C.soft, border: `1px solid ${C.line}`, borderRadius: 8, textDecoration: 'none' }}>
                                        <div style={{ fontSize: 11, fontWeight: 700, color: C.ink }}>{c.program}</div>
                                        <div style={{ fontSize: 10, color: C.dim, marginTop: 1, lineHeight: 1.4 }}>{c.role}</div>
                                    </a>
                                ))}
                            </div>
                        </>
                    ) : <p style={{ fontSize: 11, color: C.faint, margin: 0 }}>No cooperation record indexed.</p>}
                </Card>
            </div>
        </div>
    );
}
