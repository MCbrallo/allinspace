'use client';

import type { SpaceCountryProfile } from '@/lib/spaceEnvironmentTypes';
import type { CSSProperties } from 'react';
import { C, sectionWrap, Card, StatTile, collectSources, type DossierSource } from '../dossierUI';

interface Props { profile: SpaceCountryProfile; }

const TIER: Record<number, { label: string; color: string }> = {
    1: { label: 'Primary', color: '#7C5CE6' },
    2: { label: 'Secondary', color: '#A99BE8' },
    3: { label: 'Dataset', color: '#A99BE8' },
    4: { label: 'Estimate', color: C.faint },
};

function SourceRows({ items }: { items: DossierSource[] }) {
    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            {items.map((s, i) => {
                const t = TIER[s.tier] || TIER[3];
                const base: CSSProperties = {
                    display: 'flex', alignItems: 'center', gap: 9,
                    padding: '7px 9px', background: C.soft,
                    border: `1px solid ${C.line}`, borderRadius: 8, textDecoration: 'none',
                };
                const row = (
                    <>
                        <span style={{ flexShrink: 0, fontSize: 7.5, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#FFFFFF', background: t.color, borderRadius: 4, padding: '2px 6px' }}>
                            {t.label}
                        </span>
                        <span style={{ flex: 1, fontSize: 11, color: C.ink, minWidth: 0 }}>{s.name}</span>
                        {s.vintage && <span style={{ fontSize: 9.5, color: C.faint, flexShrink: 0 }}>{s.vintage}</span>}
                        {s.url && <span style={{ fontSize: 10, color: C.accent, flexShrink: 0 }}>↗</span>}
                    </>
                );
                return s.url
                    ? <a key={i} href={s.url} target="_blank" rel="noopener noreferrer" style={base}>{row}</a>
                    : <div key={i} style={base}>{row}</div>;
            })}
        </div>
    );
}

/** Sources · the dossier's full, organised bibliography. */
export default function SourcesSection({ profile }: Props) {
    const { all, groups } = collectSources(profile);
    const primary = all.filter(s => s.tier === 1).length;

    return (
        <div style={sectionWrap}>
            <div style={{ display: 'flex', gap: 8 }}>
                <StatTile label="Cited sources" value={String(all.length)} accent />
                <StatTile label="Primary / official" value={String(primary)} />
                <StatTile label="Evidence completeness" value={`${profile.identity.evidence_completeness_pct}%`} />
            </div>

            <p style={{ margin: '0 2px', fontSize: 10.5, lineHeight: 1.5, color: C.dim }}>
                Every figure in this dossier traces to one of the cited sources below.
                Individual launch and mission records are linked within the Launches
                and Timeline sections.
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, alignItems: 'start' }}>
                {groups.map(g => (
                    <Card key={g.label} label={`${g.label} · ${g.items.length}`}>
                        <SourceRows items={g.items} />
                    </Card>
                ))}
            </div>
        </div>
    );
}
